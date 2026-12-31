"""Controlled Gradio/ZeroGPU adapter. Disabled until explicit model loading.

The public game remains blocked independently. No owner HF token is accepted.
CPU validation, personal HF identity and the signed moderated-input permit run
before the private @spaces.GPU function. Unknown jobs are never resubmitted.
"""
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import sqlite3
import threading
import time
import uuid
from contextlib import asynccontextmanager
from datetime import timedelta
from urllib.request import Request
from urllib.parse import urlencode
from official import manifest, parameters, load_pipeline, infer
from producer import write_video
from jobs import (JobLedger, MEDIA_TTL_SECONDS, ProxyObservation, prune_orphan_videos, prune_upload_cache, validate_permit,
                  media_capability, validate_media_capability, validation_window, validate_proxy_token,
                  proxy_user_format, proxy_actor_relation)

PUBLIC_VALIDATION_SPACE='Manuel2607/SlopUrself-Wan22-Validated'
CONTROLLED_SPACES={'Manuel2607/SlopUrself-Wan22-GPU-Test',PUBLIC_VALIDATION_SPACE}
GPU_QUOTA_LIMIT_SECONDS = 120
QUOTA_PROBE_LIMIT_SECONDS = 5
GPU_SIZE = 'large'
MEDIA_SWEEP_SECONDS = 60


def personal_authorization(request):
    # HF's edge authenticates the normal header. A separate, explicitly named
    # application header lets the controlled app verify the same credential if
    # the edge consumes Authorization. Neither identity nor quota is inferred
    # from this header: whoami and the proxy-subject check remain mandatory.
    values=[request.headers.get(key) for key in ('authorization','x-slop-hf-authorization')]
    present=[value for value in values if value is not None]
    if not present or len(set(present))!=1 or not present[0].startswith('Bearer ') or len(present[0])>4096 or re.search(r'[\r\n]',present[0]):
        raise ValueError('Missing or conflicting personal authorization')
    return present[0]


def validation_subjects():
    enabled=os.environ.get('WAN_VALIDATION_ONLY')=='yes'
    if os.environ.get('SPACE_ID')==PUBLIC_VALIDATION_SPACE and not enabled:
        raise ValueError('The public validation copy requires an explicit two-account restriction')
    if not enabled:return frozenset()
    subjects=os.environ.get('WAN_VALIDATION_SUBJECTS','').split(',')
    if len(subjects)!=2 or len(set(subjects))!=2 or any(not re.fullmatch(r'[A-Za-z0-9_-]{1,128}',s) for s in subjects):
        raise ValueError('Exactly two fixed validation subjects are required')
    return frozenset(subjects)


def personal_hub_json(authorization, path, limit):
    if not isinstance(authorization,str) or not authorization.startswith('Bearer ') or len(authorization)>4096 or re.search(r'[\r\n]',authorization):
        raise ValueError('Personal HF authorization required')
    # No redirect can receive a personal credential. Never fall back to HF_TOKEN.
    import urllib.request
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None
    request = Request('https://huggingface.co'+path, headers={'Authorization':authorization})
    with urllib.request.build_opener(NoRedirect()).open(request,timeout=10) as response:
        body = response.read(limit+1)
    if len(body)>limit:
        raise ValueError('Oversized HF response')
    data=json.loads(body)
    if not isinstance(data,dict):
        raise ValueError('Invalid HF response')
    return data


def hf_subject(authorization,*,include_username=False,require_free_account=False):
    identity=personal_hub_json(authorization,'/api/whoami-v2',65_536)
    subject=identity.get('id')
    if not isinstance(subject,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,128}',subject):
        raise ValueError('Invalid personal identity')
    allowed=validation_subjects()
    if allowed and subject not in allowed:raise ValueError('This HF account is not part of the approved validation')
    if os.environ.get('SPACE_ID')==PUBLIC_VALIDATION_SPACE and os.environ.get('WAN_PREPARATION_ONLY')!='yes' and not validation_window():
        raise ValueError('The bounded validation window is not active')
    if require_free_account and (identity.get('type')!='user' or identity.get('isPro') is not False):
        raise ValueError('A personal free HF account is required')
    if include_username:
        name=identity.get('name')
        if not isinstance(name,str) or not re.fullmatch(r'[A-Za-z0-9_-]{1,128}',name):
            raise ValueError('Canonical personal HF name unavailable')
        return {'id':subject,'name':name}
    return subject


def budgeted_gpu_duration(charge, limit=GPU_QUOTA_LIMIT_SECONDS):
    # spaces 0.52.1 multiplies large-GPU duration by a driver-dependent
    # factor before rounding the value sent to the scheduler.
    multiplier = charge(timedelta(seconds=1), GPU_SIZE)
    if type(multiplier) not in (int,float) or multiplier not in (1,1.5):
        raise ValueError('Unreviewed ZeroGPU duration factor')
    runtime = int(limit // multiplier)
    billed = round(charge(timedelta(seconds=runtime), GPU_SIZE))
    if not 0 < runtime <= billed <= limit or billed!=round(runtime*multiplier):
        raise ValueError('ZeroGPU request exceeds its quota limit')
    return runtime,billed


def runtime_gpu_budget(limit=GPU_QUOTA_LIMIT_SECONDS):
    if os.environ.get('SYSTEM')!='spaces':
        return limit,limit
    from spaces.zero import default_gpu_size, zerogpu_mode_enabled
    from spaces.zero.client import get_duration_seconds
    # The pinned SDK can retry the same task after a queue disconnect without
    # its original size argument. Its default must also remain a large GPU.
    if not zerogpu_mode_enabled() or default_gpu_size() not in (None,GPU_SIZE):
        raise ValueError('The ZeroGPU default may exceed the approved large-GPU budget')
    return budgeted_gpu_duration(get_duration_seconds,limit)


def require_free_gpu_quota(authorization, required_seconds, *, full_balance=False):
    if type(required_seconds) is not int or not 1<=required_seconds<=GPU_QUOTA_LIMIT_SECONDS:
        raise ValueError('No verified ZeroGPU reservation size')
    quota=personal_hub_json(authorization,'/api/spaces/zero-gpu/quota',16_384)
    current=quota.get('current')
    overquota=quota.get('overquotaUsed')
    runs=quota.get('runs')
    remaining=runs.get('remaining') if isinstance(runs,dict) else None
    if (quota.get('base')!=300 or type(current) not in (int,float)
            or not required_seconds<=current<=300 or (full_balance and current!=300)
            or not (overquota is False or type(overquota) in (int,float) and overquota==0)
            or type(remaining) is not int or remaining<1):
        raise ValueError('No verified free ZeroGPU allowance for this job')


def input_path(value, upload_root):
    if not isinstance(value,dict) or set(value)-{'path','orig_name','mime_type','meta'} or value.get('mime_type')!='image/png' or not isinstance(value.get('path'),str):
        raise ValueError('Uploaded PNG FileData required')
    raw=Path(value['path'])
    if raw.is_symlink():
        raise ValueError('Symlink input')
    root=Path(upload_root).resolve(); path=raw.resolve(strict=True)
    if root not in path.parents or not path.is_file() or path.stat().st_size>10*1024*1024:
        raise ValueError('Invalid upload path')
    return path


class ProxyBindingError(ValueError):
    def __init__(self, code, relation=None):
        super().__init__(code)
        self.relation=relation


def verified_proxy_payload(request,subject):
    token=request.headers.get('x-ip-token')
    payload=validate_proxy_token(token)
    try:
        validate_proxy_token(token,subject=subject)
        return payload,'subject-id'
    except ValueError:
        if not isinstance(payload.get('user'),str):raise ProxyBindingError('actor_schema_unknown') from None
        try:identity=hf_subject(personal_authorization(request),include_username=True)
        except Exception:raise ProxyBindingError('identity_lookup_unavailable') from None
        if not isinstance(identity,dict) or identity.get('id')!=subject:
            raise ProxyBindingError('identity_changed')
        try:validate_proxy_token(token,subject=subject,verified_username=identity['name'])
        except ValueError:raise ProxyBindingError('actor_mismatch',proxy_actor_relation(payload,subject,identity['name'])) from None
        return payload,'canonical-name'


def validation_edge_token(request,authorization,subject):
    # On the two-account test Space the Worker sends the same bearer to HF's
    # documented proxy and to our app. Do not infer identity from JWT strings.
    if (request.headers.get('authorization')!=authorization
            or request.headers.get('x-slop-hf-authorization')!=authorization
            or request.headers.get('x-hf-authorization',authorization)!=authorization
            or request.headers.get('cookie')):
        raise ValueError('Personal proxy and application credentials differ')
    token=request.headers.get('x-ip-token')
    payload=validate_proxy_token(token)
    if 'exp' not in payload or proxy_user_format(payload) not in {'hex-id','uuid','other-string'}:
        raise ValueError('No authenticated ZeroGPU context')
    if any(key in payload and payload[key]!=subject for key in ('sub','userId','user_id')):
        raise ValueError('Conflicting ZeroGPU subject claim')
    if payload['user']!=subject and payload['user'] in validation_subjects():
        raise ValueError('Another approved account appears as the ZeroGPU actor')
    return token


def validation_transport_job(request,authorization,subject,secret):
    token=validation_edge_token(request,authorization,subject)
    grant=request.headers.get('x-slop-wan-transport','')
    match=re.fullmatch(r'([a-f0-9-]{36})\.([a-f0-9-]{36})\.([0-9]{10})\.([a-f0-9]{64})',grant)
    if not match or not validation_window():raise ValueError('No active signed test transport')
    campaign,job,expires,proof=match.groups()
    if campaign!=os.environ.get('WAN_VALIDATION_CAMPAIGN_ID') or str(uuid.UUID(job))!=job or not time.time()<int(expires)<=time.time()+120:
        raise ValueError('Wrong test transport scope')
    fingerprint=hashlib.sha256(authorization.encode()).hexdigest()
    message=f'wan-validation-transport-v1:{campaign}.{job}.{expires}.{subject}.{fingerprint}'
    expected=hmac.new(secret.encode(),message.encode(),hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected,proof):raise ValueError('Wrong test transport signature')
    return token,job


def require_personal_gpu_context(request,subject,validation_secret=None):
    # Gradio and the pinned scheduler maintain separate per-request contexts.
    from gradio.context import LocalContext
    actual=LocalContext.request.get(None)
    if actual is None or personal_authorization(actual)!=personal_authorization(request) or actual.headers.get('x-ip-token')!=request.headers.get('x-ip-token'):
        raise ValueError('Personal Gradio context missing or changed; no GPU request')
    if validation_secret is None:
        verified_proxy_payload(actual,subject)
        job=None
    else:
        if actual.headers.get('x-slop-wan-transport')!=request.headers.get('x-slop-wan-transport'):
            raise ValueError('Personal transport changed before allocation')
        _,job=validation_transport_job(actual,personal_authorization(actual),subject,validation_secret)
    if os.environ.get('SYSTEM')=='spaces' and scheduler_proxy_token()!=actual.headers.get('x-ip-token'):
        raise ValueError('Personal scheduler context missing or changed; no GPU request')
    return job


def scheduler_proxy_token():
    from spaces.zero import context
    return context.get().headers.get('x-ip-token')


class QuotaProbe:
    """Two signed, bodyless, one-shot allocations for the approved test subjects."""

    def __init__(self, secret, budget, allocate):
        self.secret = secret.encode()
        self.budget = budget
        self.allocate = allocate
        self.challenge = uuid.uuid4().hex
        self.lock = threading.Lock()
        self.used_subjects = set()
        self.used_slots = set()

    def authorize(self, request):
        authorization = personal_authorization(request)
        proof = request.headers.get('x-slop-quota-probe', '')
        match = re.fullmatch(r'([a-f0-9]{32})\.([0-9]{10})\.([AB])\.([a-f0-9]{64})', proof)
        if not match:
            raise ValueError('Signed test grant required')
        challenge, expires, slot, signature = match.groups()
        fingerprint = hashlib.sha256(authorization.encode()).hexdigest()
        payload = f'zero-gpu-quota-probe-v2:{request.method}:{challenge}.{expires}.{slot}.{fingerprint}'
        expected = hmac.new(self.secret, payload.encode(), 'sha256').hexdigest()
        if challenge != self.challenge or not time.time() < int(expires) <= time.time()+120 or not hmac.compare_digest(expected,signature):
            raise ValueError('Test grant rejected')
        return authorization,challenge,int(expires),slot

    def inspect(self, request, grant):
        authorization=grant[0]
        edge = [request.headers.get(key) for key in ('authorization','x-hf-authorization')]
        forwarded = [credential for credential in edge if credential is not None]
        if not forwarded or set(forwarded) != {authorization} or request.headers.get('cookie'):
            raise ProxyBindingError('hf_authorization_header')
        if request.headers.get('content-length', '0') != '0' or request.headers.get('transfer-encoding'):
            raise ProxyBindingError('request_body')
        try:
            subject = hf_subject(authorization,require_free_account=True)
        except Exception:
            raise ProxyBindingError('free_account') from None
        proxy_token = request.headers.get('x-ip-token')
        try:
            proxy_payload = validate_proxy_token(proxy_token)
        except ValueError:
            raise ProxyBindingError('proxy_token') from None
        if proxy_user_format(proxy_payload) in {'anonymous-label','role-label','credential-like','other','empty'}:
            raise ProxyBindingError('proxy_actor')
        try:
            scheduler_token = scheduler_proxy_token()
        except Exception:
            raise ProxyBindingError('scheduler_context') from None
        if scheduler_token != proxy_token:
            raise ProxyBindingError('scheduler_context')
        try:
            require_free_gpu_quota(authorization,self.budget[1])
        except Exception:
            raise ProxyBindingError('free_quota') from None
        return subject

    def run(self, request, grant):
        subject=self.inspect(request,grant)
        _,challenge,expires,slot=grant
        with self.lock:
            if (subject in self.used_subjects or slot in self.used_slots or time.time() >= expires
                    or runtime_gpu_budget(QUOTA_PROBE_LIMIT_SECONDS) != self.budget):
                raise ProxyBindingError('grant_consumed_expired_or_budget_changed')
            self.used_subjects.add(subject)
            self.used_slots.add(slot)
        # This is an empirical billing probe for the two consenting accounts.
        # Its opaque scheduler actor cannot authorize the normal video path.
        job = {'jobId':f'{challenge}.{slot}','quotaSeconds':self.budget[1]}
        print(json.dumps({'event':'quota_probe_dispatched',**job}),flush=True)
        try:
            if self.allocate() is not True:
                raise RuntimeError('GPU probe was not confirmed')
        except Exception:
            print(json.dumps({'event':'quota_probe_unknown',**job}),flush=True)
            raise RuntimeError('GPU probe was not confirmed') from None
        print(json.dumps({'event':'quota_probe_allocated',**job}),flush=True)
        return {**job,'allocated':True}


def browser_context_evidence(request, actual_request, scheduler_token, profile):
    """Redacted native Gradio preflight. This result never authorizes inference."""
    subject = profile.get('sub') if profile else None
    username = profile.get('preferred_username') if profile else None
    allowed = validation_subjects()
    approved = bool(isinstance(subject, str) and subject in allowed
        and isinstance(username, str) and re.fullmatch(r'[A-Za-z0-9_-]{1,128}', username))
    token = request.headers.get('x-ip-token') if request is not None else None
    retained = bool(token and actual_request is not None and actual_request.headers.get('x-ip-token') == token)
    result = {
        'approvedProfile': approved,
        'proxyTokenReceived': bool(token),
        'gradioContextRetained': retained,
        'schedulerContextRetained': bool(retained and scheduler_token == token),
        'proxySubjectMatches': False,
        'proxyActorRelation': None,
        'billingVerified': False,
        'gpuCalls': 0,
    }
    if not approved or not retained:
        return result
    try:
        payload = validate_proxy_token(token)
    except ValueError:
        result['proxyActorRelation'] = 'invalid-or-expired'
        return result
    try:
        validate_proxy_token(token, subject=subject, verified_username=username)
    except ValueError:
        result['proxyActorRelation'] = proxy_actor_relation(payload, subject, username)
    else:
        result['proxySubjectMatches'] = True
        result['proxyActorRelation'] = 'exact-profile'
    return result


def claim_on_game(permit):
    # A second, durable one-shot fence survives a free Space rebuild (its local
    # SQLite/temporary disk is not assumed durable). No HF token leaves HF here.
    import urllib.request
    class NoRedirect(urllib.request.HTTPRedirectHandler):
        def redirect_request(self, req, fp, code, msg, headers, newurl):
            return None
    request=Request('https://slopurself.maki26.workers.dev/api/producer/claim',
        method='POST',headers={'content-type':'application/json','user-agent':'SlopUrself-Wan-Producer/1.0'},
        data=json.dumps({'permit':permit}).encode())
    with urllib.request.build_opener(NoRedirect()).open(request,timeout=10) as response:
        if response.status!=201 or response.read(4096)!=b'{"claimed":true}':
            raise ValueError('Durable producer claim was not acknowledged')


def build_app():
    import anyio
    import gradio as gr
    from fastapi import FastAPI, Request as HttpRequest, HTTPException
    from fastapi.responses import FileResponse, JSONResponse
    from PIL import Image
    if any(os.environ.get(k) for k in ('HF_TOKEN','HF_ACCESS_TOKEN')):
        raise ValueError('Remove operator HF tokens from the producer environment')
    secret=os.environ.get('WAN_PRODUCER_SECRET','')
    if len(secret)<32:
        raise ValueError('A dedicated producer secret is required')
    validation_subjects()
    lock=manifest()
    upload_root=Path(os.environ.get('GRADIO_TEMP_DIR','/tmp/slop-wan/uploads')).resolve()
    os.environ['GRADIO_TEMP_DIR']=str(upload_root)
    output_root=Path(os.environ.get('WAN_OUTPUT_DIR','/tmp/slop-wan/private')).resolve()
    if upload_root.is_relative_to(output_root) or output_root.is_relative_to(upload_root):
        raise ValueError('Use separate private upload and output roots')
    upload_root.mkdir(parents=True,exist_ok=True,mode=0o700)
    output_root.mkdir(parents=True,exist_ok=True,mode=0o700)
    ledger=JobLedger(os.environ.get('WAN_JOB_DB','/tmp/slop-wan/jobs.sqlite'))
    gpu=None;registered_gpu=None;gpu_budget=None;model_loaded=False;quota_probe=None
    preparation_only=os.environ.get('WAN_PREPARATION_ONLY')=='yes'
    browser_preflight=(
        os.environ.get('SPACE_ID')==PUBLIC_VALIDATION_SPACE
        and os.environ.get('SYSTEM')=='spaces'
        and preparation_only
        and all(os.environ.get(key) for key in ('OAUTH_CLIENT_ID','OAUTH_CLIENT_SECRET','OAUTH_SCOPES','OPENID_PROVIDER_URL'))
        and set(os.environ['OAUTH_SCOPES'].split())=={'openid','profile'}
        and os.environ['OPENID_PROVIDER_URL']=='https://huggingface.co'
    )
    if os.environ.get('SPACE_ID')==PUBLIC_VALIDATION_SPACE and not preparation_only and not validation_window():
        raise ValueError('A finite approved validation window is required before activation')
    # Only the explicit public comparison package contains this marker.
    comparison=Path(__file__).with_name('vace-comparison.sha256')
    vace_public=comparison.exists()
    vace_prepare='WAN_VACE_PREPARE_DIGEST' in os.environ
    if vace_public:
        import vace_floor_ball as vace
        if (vace_prepare or comparison.read_text().strip()!=vace.REVIEWED_DIGEST
                or os.environ.get('SPACE_ID')!=PUBLIC_VALIDATION_SPACE
                or os.environ.get('WAN_ENABLE_MODEL_LOADING')!='yes'):
            raise ValueError('Invalid comparison package or Space')
    if vace_prepare and (not preparation_only or os.environ.get('WAN_ENABLE_MODEL_LOADING')!='yes'):
        raise ValueError('VACE cannot accept generation requests')
    if os.environ.get('WAN_ENABLE_MODEL_LOADING')=='yes':
        if not re.fullmatch(r'[a-z0-9-]+\.hf\.space',os.environ.get('SPACE_HOST','')):
            raise ValueError('Expected explicit HF Space host before model loading')
        import spaces
        reservation = vace.RESERVATION if vace_public else GPU_QUOTA_LIMIT_SECONDS
        gpu_budget=runtime_gpu_budget(reservation)
        directory=os.environ.get('WAN_MODEL_DIRECTORY','models/official')
        if vace_prepare or vace_public:
            from prepare_official import prepare_vace_on_space, prepare_vace_comparison
            import vace_floor_ball as vace
            directory=prepare_vace_comparison() if vace_public else prepare_vace_on_space()
            lock=dict(vace.model_lock(), inferenceScheduler='UniPCMultistepScheduler',
                      inferenceFlowShift=3.0, guidanceScale=vace.GUIDANCE,
                      steps=vace.STEPS, frames=vace.FRAMES, fps=vace.FPS)
        elif os.environ.get('WAN_PREPARE_PUBLIC_WEIGHTS')=='yes':
            from prepare_official import prepare_on_space
            prepare_on_space(directory)
        print(json.dumps({'event':'native_model_initializing','revision':lock['revision'],'gpuCalls':0}),flush=True)
        pipe=vace.load_local_model(directory, device='cuda') if vace_prepare or vace_public else load_pipeline(directory)
        model_loaded=True
        print(json.dumps({'event':'native_model_initialized','revision':lock['revision'],
            'preparationOnly':preparation_only,'gpuCalls':0}),flush=True)
        # ZeroGPU rejects startup without a registered GPU function. Definition
        # alone allocates nothing. Preparation never routes a request to it.
        @spaces.GPU(duration=gpu_budget[0],size=GPU_SIZE)
        def allocate(image,prompt,seed,steps,duration_seconds):
            if vace_prepare:
                raise ValueError('Preparation only')
            if vace_public:
                if preparation_only or not validation_window():
                    raise ValueError('Expired VACE comparison')
                return vace.infer_conditioned(pipe,image,runtime_seconds=gpu_budget[0])
            return infer(pipe,image,prompt,seed,steps,duration_seconds)
        registered_gpu=allocate
        if not preparation_only:gpu=allocate
        if preparation_only and os.environ.get('SYSTEM')=='spaces' and os.environ.get('SPACE_ID')==PUBLIC_VALIDATION_SPACE:
            probe_budget=runtime_gpu_budget(QUOTA_PROBE_LIMIT_SECONDS)

            @spaces.GPU(duration=probe_budget[0],size=GPU_SIZE)
            def measure_allocation():
                import torch
                torch.ones(1,device='cuda').add_(1)
                torch.cuda.synchronize()
                time.sleep(1)
                return True

            quota_probe=QuotaProbe(secret,probe_budget,measure_allocation)
    def verified_gpu_budget():
        try:
            if gpu_budget is not None and runtime_gpu_budget(reservation)==gpu_budget:
                return gpu_budget
        except (ValueError,TypeError,ImportError,ArithmeticError):
            pass
        return None

    def generation_available():
        return (gpu is not None and verified_gpu_budget() is not None
                and (os.environ.get('SPACE_ID')!=PUBLIC_VALIDATION_SPACE or validation_window()))
    # Typed request must be injected by Gradio rather than becoming an API input.
    def generate_video(input_image: dict, prompt: str, seed: int, steps: int, duration_seconds: float, permit: str, request: gr.Request):
        if preparation_only or not generation_available():
            raise gr.Error('Producer not ready; no GPU request started')
        path=None;authorized_input=False
        bounded_test=os.environ.get('SPACE_ID')==PUBLIC_VALIDATION_SPACE
        stage='personal_credential'
        try:
            authorization=personal_authorization(request)
            stage='hf_identity'
            subject=hf_subject(authorization,require_free_account=bounded_test)
            stage='scheduler_context'
            transport_job=require_personal_gpu_context(request,subject,secret) if bounded_test else require_personal_gpu_context(request,subject)
            stage='uploaded_image'
            path=input_path(input_image,upload_root)
            data=path.read_bytes()
            if data[:8]!=b'\x89PNG\r\n\x1a\n':
                raise ValueError('Expected PNG signature')
            Image.MAX_IMAGE_PIXELS=832*832
            with Image.open(path) as decoded:
                if decoded.format!='PNG' or getattr(decoded,'n_frames',1)!=1:
                    raise ValueError('Expected one decoded PNG')
                if vace_public:
                    if decoded.size!=(640,640) or steps!=vace.STEPS or duration_seconds!=5:
                        raise ValueError('Unapproved VACE parameters')
                else:
                    profile=parameters(prompt,*decoded.size,seed,steps,duration_seconds)
                    decoded.load(); image=decoded.convert('RGB')
            stage='moderated_permit'
            if vace_public:
                job_id=vace.validate_vace_permit(permit,secret,subject,os.environ.get('WAN_VALIDATION_CAMPAIGN_ID'),
                    transport_job,hashlib.sha256(data).hexdigest(),prompt,seed)
                image,_=vace.reviewed_arguments(data)
            else:
                job_id=validate_permit(permit,secret,subject,hashlib.sha256(data).hexdigest(),prompt,seed)
            if bounded_test and transport_job!=job_id:raise ValueError('Signed transport and moderated input disagree')
            authorized_input=True
            if bounded_test:
                # The Worker checked before queueing. The caller's budget may
                # have changed while waiting for this Gradio function to run.
                stage='free_quota'
                if vace_public:
                    require_free_gpu_quota(authorization,GPU_QUOTA_LIMIT_SECONDS,full_balance=True)
                else:
                    require_free_gpu_quota(authorization,GPU_QUOTA_LIMIT_SECONDS)
                if not validation_window():raise ValueError('Validation window expired before claiming')
            stage='local_claim'
            ledger.prune(output_root);ledger.reserve(job_id,subject)
            stage='durable_claim'
            claim_on_game(permit)
            stage='allocation_readiness'
            if not generation_available():raise ValueError('Validation window or quota budget changed before allocation')
        except Exception:
            if bounded_test:
                # Only a fixed stage label. Never log exception details, inputs or credentials.
                print(json.dumps({'event':'validation_video_rejected','stage':stage,'gpuCalls':0}),flush=True)
            if stage=='durable_claim':
                raise gr.Error('Game claim not acknowledged; no GPU request started') from None
            raise gr.Error('Producer authorization or input validation failed; no GPU request started') from None
        finally:
            if authorized_input and path is not None:
                path.unlink(missing_ok=True)
        video=output_root/(job_id+'.mp4')
        stage='allocation_or_inference'
        try:
            frames=gpu(image,prompt,seed,steps,duration_seconds)
            stage='encode'
            if vace_public:
                vace.encode_frames(frames,video)
            else:
                write_video(frames,video,expected_frames=profile['num_frames'],fps=lock['fps'],
                    expected_size=(profile['width'],profile['height']))
            if video.stat().st_size>15*1024*1024:
                video.unlink(missing_ok=True);raise ValueError('Oversized output')
            stage='private_result'
            ledger.complete(job_id,subject,video)
            host=os.environ.get('SPACE_HOST','')
            if not re.fullmatch(r'[a-z0-9-]+\.hf\.space',host):
                raise ValueError('Expected explicit HF Space host')
            expires=int(time.time())+600
            query=urlencode({'expires':expires,'access':media_capability(job_id,expires,secret)})
            return {'url':f'https://{host}/private-videos/{job_id}.mp4?{query}'}
        except Exception as error:
            if bounded_test:
                category = 'timeout' if isinstance(error, TimeoutError) else 'memory' if isinstance(error, MemoryError) else 'other'
                print(json.dumps({'event':'validation_output_failed','stage':stage,'category':category}),flush=True)
            # The durable reserved fence remains even on timeout/lost result.
            try:video.unlink(missing_ok=True)
            except OSError:print('{"event":"private_media_cleanup_failed"}',flush=True)
            raise gr.Error('Video request failed or status unknown; do not submit it again') from None
    def check_hf_context(request: gr.Request, profile: gr.OAuthProfile | None):
        from gradio.context import LocalContext
        return browser_context_evidence(request, LocalContext.request.get(None), scheduler_proxy_token(), profile)

    browser_functions=()
    with gr.Blocks(delete_cache=(MEDIA_SWEEP_SECONDS, MEDIA_TTL_SECONDS)) as demo:
        gr.Markdown('Controlled Wan producer. The game provides moderation, personal authorization and signed requests.')
        fields=[gr.JSON(label='Uploaded image'),gr.Textbox(label='Exact moderated prompt'),gr.Number(value=1,precision=0,label='Seed'),
            gr.Number(value=lock['steps'],precision=0,label='Steps'),gr.Number(value=5,label='Seconds'),gr.Textbox(label='Signed permit')]
        gr.Button('Generate authorized request').click(generate_video,inputs=fields,outputs=gr.JSON(),api_name='generate_video',concurrency_limit=1)
        if browser_preflight:
            gr.Markdown('Open this Space on huggingface.co, sign in, then check the browser context. This uses no GPU.')
            login=gr.LoginButton()
            gr.Button('Check ZeroGPU context').click(
                check_hf_context, inputs=[], outputs=gr.JSON(label='Redacted result'),
                api_name='check_hf_context', concurrency_limit=1, api_visibility='undocumented',
            )
            browser_functions=(check_hf_context,login._check_login_status)
    browser_indices={index for index,fn in demo.fns.items() if fn.fn in browser_functions}
    if gpu is not None:
        demo.config['slop_model']={'id':lock['id'],'revision':lock['revision']}
    demo.queue(max_size=4,default_concurrency_limit=1)

    async def sweep_private_media():
        for sweep in (ledger.prune, prune_orphan_videos):
            try:await anyio.to_thread.run_sync(sweep, output_root)
            except (OSError, sqlite3.Error):print('{"event":"private_media_cleanup_failed"}',flush=True)
        # Gradio moves completed uploads into the digest directory synchronously
        # on this loop. Sweep here so a new upload cannot replace a checked path
        # between the age check and the unlink.
        try:
            prune_upload_cache(upload_root)
            demo.upload_file_set.difference_update(path for path in tuple(demo.upload_file_set) if not Path(path).exists())
        except OSError:
            print('{"event":"private_media_cleanup_failed"}',flush=True)

    async def maintain_private_media():
        while True:
            await anyio.sleep(MEDIA_SWEEP_SECONDS)
            await sweep_private_media()

    @asynccontextmanager
    async def lifespan(_app):
        try:
            await sweep_private_media()
            async with anyio.create_task_group() as tasks:
                tasks.start_soon(maintain_private_media)
                try:yield
                finally:tasks.cancel_scope.cancel()
        finally:
            ledger.close()
    app=FastAPI(lifespan=lifespan)
    # Retain initialized tensors on the controlled host even while the private
    # function is disconnected from every preparation-mode API/queue path.
    app.state._controlled_gpu_function=registered_gpu
    if preparation_only and os.environ.get('SPACE_ID')==PUBLIC_VALIDATION_SPACE:
        observations = ProxyObservation(secret)

        @app.get('/identity/observation')
        def observe_proxy(request: HttpRequest):
            stage = 'permit'
            try:
                grant = observations.authorize(request.headers.get('x-slop-proxy-probe'))
                anonymous = grant[2] in (0, 5)
                stage = 'account'
                if anonymous and any(request.headers.get(key) for key in ('authorization', 'x-hf-authorization', 'x-slop-hf-authorization', 'cookie')):
                    raise ValueError('Expected anonymous control')
                subject = None if anonymous else hf_subject(personal_authorization(request), require_free_account=True)
                try:
                    payload = validate_proxy_token(request.headers.get('x-ip-token'))
                except ValueError:
                    payload = {}
                stage = 'sequence'
                return JSONResponse(observations.record(grant, payload, subject), headers={'cache-control':'no-store'})
            except Exception:
                return JSONResponse({'error':'observation_rejected', 'stage':stage, 'gpuCalls':0}, status_code=403, headers={'cache-control':'no-store'})

    if quota_probe is not None:
        @app.get('/identity/quota-probe')
        def quota_challenge(request: HttpRequest):
            if request.headers.get('x-slop-quota-probe'):
                try:
                    quota_probe.inspect(request,quota_probe.authorize(request))
                    return JSONResponse({'ready':True,'gpuCalls':0},headers={'cache-control':'no-store'})
                except ProxyBindingError as error:
                    return JSONResponse({'error':str(error),'gpuCalls':0},status_code=403,headers={'cache-control':'no-store'})
                except ValueError:
                    return JSONResponse({'error':'quota_probe_rejected','gpuCalls':0},status_code=403,headers={'cache-control':'no-store'})
            return JSONResponse({'challenge':quota_probe.challenge,'quotaSeconds':quota_probe.budget[1]},
                headers={'cache-control':'no-store'})

        @app.post('/identity/quota-probe')
        def measure_quota(request: HttpRequest):
            try:
                return JSONResponse(quota_probe.run(request,quota_probe.authorize(request)),headers={'cache-control':'no-store'})
            except ProxyBindingError as error:
                return JSONResponse({'error':str(error),'gpuCalls':0},status_code=403,headers={'cache-control':'no-store'})
            except ValueError:
                return JSONResponse({'error':'quota_probe_rejected'},status_code=403,headers={'cache-control':'no-store'})
            except Exception:
                return JSONResponse({'error':'quota_probe_unknown'},status_code=503,headers={'cache-control':'no-store'})

    @app.get('/healthz')
    def health():
        budget=verified_gpu_budget()
        return JSONResponse({'modelLoaded':model_loaded,'preparationOnly':preparation_only,
            'generationAvailable':generation_available(),'browserPreflightAvailable':browser_preflight,
            'gpuBudget': {'decoratorSeconds':budget[0],'quotaSeconds':budget[1],'size':GPU_SIZE} if budget else None,
            'recipe': {key:lock[key] for key in ('inferenceScheduler','inferenceFlowShift','guidanceScale','steps','frames','fps')} if model_loaded else None,
            'revision':lock['revision'] if model_loaded else None},
            headers={'cache-control':'no-store'})
    @app.get('/identity')
    def identity_probe(request: HttpRequest):
        # Free, read-only preflight. No proxy JWT, claims or credentials leave
        # this host. Presence/binding is not an external billing receipt.
        received={'authorizationReceived':bool(request.headers.get('authorization')),
            'applicationAuthorizationReceived':bool(request.headers.get('x-slop-hf-authorization')),
            'proxyTokenReceived':bool(request.headers.get('x-ip-token'))}
        stage='personal_authorization_unavailable'
        try:
            authorization=personal_authorization(request)
            stage='personal_identity_unavailable'
            subject=hf_subject(authorization)
            stage='personal_proxy_context_unavailable'
            payload=validate_proxy_token(request.headers.get('x-ip-token'))
            failure=None;relation=None;transport_verified=False
            if os.environ.get('SPACE_ID')==PUBLIC_VALIDATION_SPACE:
                try:validation_edge_token(request,authorization,subject);transport_verified=True
                except ValueError:pass
            try:_,binding=verified_proxy_payload(request,subject);bound=True
            except ProxyBindingError as error:bound=False;binding='unverified';failure=str(error);relation=error.relation
            except Exception:bound=False;binding='unverified';failure='context_unavailable'
            keys=[k for k in payload if re.fullmatch(r'[A-Za-z0-9_]{1,64}',k)][:20]
            user=payload.get('user')
            print(json.dumps({'event':'identity_preflight','proxySubjectMatches':bound,'proxyClaimKeys':keys,
                'proxyUserScalarMatchesSubject':isinstance(user,str) and user==subject,
                'proxyUserType':'string' if isinstance(user,str) else 'object' if isinstance(user,dict) else 'other',
                'proxyBinding':binding,
                'proxyUserFormat':proxy_user_format(payload),'proxyBindingFailure':failure,'proxyActorRelation':relation,
                **received,'gpuCalls':0}),flush=True)
            return JSONResponse({'personalIdentityVerified':True,'proxySubjectMatches':bound,'proxyClaimKeys':keys,
                'proxyUserFormat':proxy_user_format(payload),'proxyBindingFailure':failure,'proxyActorRelation':relation,
                **({'testTransportVerified':transport_verified} if os.environ.get('SPACE_ID')==PUBLIC_VALIDATION_SPACE else {}),
                'billingVerified':False,'gpuCalls':0},headers={'cache-control':'no-store'})
        except Exception:
            print(json.dumps({'event':'identity_preflight_rejected','code':stage,**received,'gpuCalls':0}),flush=True)
            return JSONResponse({'error':stage,'gpuCalls':0},status_code=403,headers={'cache-control':'no-store'})
    @app.get('/config')
    def pinned_config():
        # Gradio rebuilds its config during queue/mount setup. Inject the
        # verified identity at response time, never from an unverified env var.
        config=dict(demo.config)
        config.pop('slop_model',None)
        if generation_available():
            config['slop_model']={'id':lock['id'],'revision':lock['revision']}
        return JSONResponse(config,headers={'cache-control':'no-store'})
    @app.middleware('http')
    async def private_boundary(request: HttpRequest,call_next):
        from starlette.concurrency import run_in_threadpool
        path=request.url.path
        if '/file=' in path or path.startswith('/file/') or '/stream/' in path:
            return JSONResponse({'error':'not_found'},status_code=404)
        if path.endswith('/upload') or path.endswith('/queue/join'):
            if path.endswith('/upload') and not generation_available():
                return JSONResponse({'error':'generation_unavailable'},status_code=503)
            try:
                if request.headers.get('content-length') and int(request.headers['content-length'])>11*1024*1024:
                    raise ValueError('Oversized upload')
                if path.endswith('/queue/join'):
                    parts=[];size=0
                    async for chunk in request.stream():
                        size+=len(chunk)
                        if size>32768:raise ValueError('Oversized queue request')
                        parts.append(chunk)
                    request._body=b''.join(parts)
                    payload=json.loads(request._body)
                    data=payload.get('data') if isinstance(payload,dict) else None
                    if (path=='/gradio_api/queue/join' and data==[]
                            and type(payload.get('fn_index')) is int and payload['fn_index'] in browser_indices):
                        # Only the zero-input preflight and login status callbacks.
                        # Its profile comes from Gradio's HF OAuth session.
                        return await call_next(request)
                    if not isinstance(data,list) or len(data)!=6:raise ValueError('Invalid queue payload')
                if not generation_available():
                    return JSONResponse({'error':'generation_unavailable'},status_code=503)
                bounded_test=os.environ.get('SPACE_ID')==PUBLIC_VALIDATION_SPACE
                authorization=personal_authorization(request)
                subject=await run_in_threadpool(hf_subject,authorization,require_free_account=bounded_test)
                if bounded_test:validation_transport_job(request,authorization,subject,secret)
                if path.endswith('/queue/join'):
                    input_path(data[0],upload_root)
                elif not bounded_test:
                    # Check before Gradio reads or stores multipart data.
                    await run_in_threadpool(verified_proxy_payload,request,subject)
            except Exception:
                return JSONResponse({'error':'unauthorized'},status_code=401)
        if request.method=='POST' and any(marker in path for marker in ('/call/','/run/','/api/')):
            return JSONResponse({'error':'not_found'},status_code=404)
        return await call_next(request)
    @app.get('/private-videos/{job_id}.mp4')
    def private_video(job_id:str,expires:int=0,access:str=''):
        if not validate_media_capability(job_id,expires,access,secret):
            raise HTTPException(status_code=404)
        ledger.prune(output_root)
        path=ledger.completed_file(job_id)
        if path is None or path.is_symlink() or path.parent.resolve()!=output_root.resolve() or not path.is_file():
            raise HTTPException(status_code=404)
        return FileResponse(path,media_type='video/mp4',headers={'cache-control':'no-store','x-content-type-options':'nosniff'})
    # Gradio's Space-default SSR Node server otherwise takes port7860 before
    # our protected ASGI server. This is an API producer, not the public site.
    mounted=gr.mount_gradio_app(app,demo,path='/',max_file_size='10mb',blocked_paths=[str(output_root)],
        ssr_mode=False,mcp_server=False,run_history=False)
    if model_loaded and os.environ.get('SYSTEM')=='spaces' and os.environ.get('SPACE_ID') in CONTROLLED_SPACES:
        # spaces 0.52 initializes via the outer ASGI lifespan. Launching a
        # separate Gradio server would run ZeroGPU startup a second time.
        from spaces.zero import ZeroGPUMiddleware
        if not any(item.cls is ZeroGPUMiddleware for item in mounted.user_middleware):
            raise RuntimeError('Expected native ZeroGPU startup middleware')
    return mounted,gpu is not None


if __name__=='__main__':
    import uvicorn
    app,ready=build_app()
    print(json.dumps({'event':'producer_start','modelReady':ready,'gpuCalls':0}))
    # Signed download URLs and request credentials must never enter access logs.
    uvicorn.run(app,host='0.0.0.0',port=int(os.environ.get('PORT','7860')),access_log=False)
