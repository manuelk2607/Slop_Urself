"""Real Gradio/FastAPI HTTP contract; all identity/model/GPU calls are fixtures."""
import hashlib
import importlib.util
import os
from pathlib import Path
import sys
import tempfile
import time
import types
import unittest
from unittest.mock import patch
from official import INFERENCE_STEPS
from test_official import SECRET,permit

AVAILABLE=importlib.util.find_spec('gradio') is not None


@unittest.skipUnless(AVAILABLE,'Install the pinned adapter CPU test dependencies; no models are required')
class AdapterTests(unittest.TestCase):
    def test_quota_probe_is_bounded_and_one_shot_while_video_remains_blocked(self):
        import app
        import base64
        import gradio
        import hmac
        import json
        from fastapi.testclient import TestClient

        calls=[]
        class FakeZeroGPUMiddleware:
            def __init__(self, app): self.app=app
            async def __call__(self, scope, receive, send): await self.app(scope,receive,send)
        def register(**options):
            def registered(fn):
                def allocate():
                    calls.append((fn.__name__,options))
                    return True
                return allocate
            return registered
        mount=gradio.mount_gradio_app
        def mount_with_sdk(app,*args,**kwargs):
            app.add_middleware(FakeZeroGPUMiddleware)
            return mount(app,*args,**kwargs)

        with tempfile.TemporaryDirectory() as root, patch.dict(os.environ,{
                'SPACE_ID':app.PUBLIC_VALIDATION_SPACE,'SYSTEM':'spaces','WAN_VALIDATION_ONLY':'yes',
                'WAN_VALIDATION_SUBJECTS':'account-a,account-b','WAN_PREPARATION_ONLY':'yes','WAN_PRODUCER_SECRET':SECRET,
                'WAN_ENABLE_MODEL_LOADING':'yes','SPACE_HOST':'fixture.hf.space','GRADIO_ANALYTICS_ENABLED':'False',
                'WAN_OUTPUT_DIR':root+'/private','WAN_JOB_DB':root+'/jobs.sqlite','GRADIO_TEMP_DIR':root+'/uploads',
            }), patch.dict(sys.modules,{'spaces':types.SimpleNamespace(GPU=register),
                'spaces.zero':types.SimpleNamespace(ZeroGPUMiddleware=FakeZeroGPUMiddleware)}), \
                patch.object(gradio,'mount_gradio_app',side_effect=mount_with_sdk), patch.object(app,'load_pipeline'), \
                patch.object(app,'runtime_gpu_budget',side_effect=lambda limit=120:(80,120) if limit==120 else (3,4)), \
                patch.object(app,'personal_hub_json') as hub, patch.object(app,'scheduler_proxy_token') as scheduler:
            hub.side_effect=lambda token,path,limit: (
                {'id':token.removeprefix('Bearer '),'type':'user','isPro':False} if path.endswith('whoami-v2')
                else {'base':300,'current':300,'overquotaUsed':False,'runs':{'remaining':10}})
            api,ready=app.build_app()
            self.assertFalse(ready)
            route='/identity/quota-probe'
            with TestClient(api) as client:
                probe=client.get(route).json()
                self.assertEqual(probe['quotaSeconds'],4)
                self.assertFalse(client.get('/healthz').json()['generationAvailable'])
                self.assertEqual(client.post('/gradio_api/upload').status_code,503)
                self.assertEqual(client.post(route).status_code,403)
                def headers(subject,slot,actor='opaque-fixture',expires=None,challenge=None,method='POST'):
                    bearer='Bearer '+subject
                    fingerprint=hashlib.sha256(bearer.encode()).hexdigest()
                    grant=f"{challenge or probe['challenge']}.{expires or int(time.time())+60}.{slot}"
                    signature=hmac.new(SECRET.encode(),f'zero-gpu-quota-probe-v2:{method}:{grant}.{fingerprint}'.encode(),'sha256').hexdigest()
                    payload=base64.urlsafe_b64encode(json.dumps({'user':actor}).encode()).decode().rstrip('=')
                    return {'x-hf-authorization':bearer,'x-slop-hf-authorization':bearer,
                        'x-slop-quota-probe':f'{grant}.{signature}','x-ip-token':f'e30.{payload}.Zml4dHVyZQ'}
                a=headers('account-a','A')
                scheduler.return_value=a['x-ip-token']
                preflight=headers('account-a','A',method='GET')
                self.assertEqual(client.get(route,headers=preflight).json(),{'ready':True,'gpuCalls':0})
                self.assertEqual(client.get(route,headers={**preflight,'x-hf-authorization':'Bearer account-b'}).json()['error'],'hf_authorization_header')
                self.assertEqual(client.get(route,headers=a).status_code,403)
                self.assertEqual(client.post(route,headers=preflight).status_code,403)
                fallback=preflight.copy()
                fallback['authorization']=fallback.pop('x-hf-authorization')
                self.assertEqual(client.get(route,headers=fallback).status_code,200)
                for bad in ({**a,'x-hf-authorization':'Bearer account-b'}, {**a,'x-slop-quota-probe':a['x-slop-quota-probe'][:-1]},
                    headers('account-c','A'),headers('account-a','A',actor='anonymous'),
                    headers('account-a','A',expires=int(time.time())-5),headers('account-a','A',challenge='7'*32)):
                    self.assertEqual(client.post(route,headers=bad).status_code,403)
                self.assertEqual(client.post(route,headers=a,content=b'a').status_code,403)
                scheduler.return_value=None
                self.assertEqual(client.post(route,headers=a).status_code,403)
                scheduler.return_value=a['x-ip-token']
                with patch.object(app,'require_free_gpu_quota',side_effect=ValueError):
                    self.assertEqual(client.post(route,headers=a).status_code,403)
                self.assertEqual(calls,[])
                self.assertEqual(client.post(route,headers=a).json(),{'jobId':probe['challenge']+'.A','allocated':True,'quotaSeconds':4})
                self.assertEqual(client.post(route,headers=a).status_code,403)
                self.assertEqual(client.post(route,headers=headers('account-a','B')).status_code,403)
                self.assertEqual(client.post(route,headers=headers('account-b','A')).status_code,403)
                self.assertEqual(client.post(route,headers=headers('account-b','B')).status_code,200)
                self.assertEqual(calls,[('measure_allocation',{'duration':3,'size':'large'})]*2)

    def test_read_only_observation_compares_two_accounts_and_anonymous_without_returning_claims(self):
        import app
        import base64
        import hmac
        import json
        from fastapi.testclient import TestClient

        now = int(time.time())
        nonce = '71' * 16

        def proof(index, expiry=now + 120):
            message = f'{nonce}.{expiry}.{index}'
            signature = hmac.new(SECRET.encode(), ('zero-gpu-observation-v1:permit:' + message).encode(), 'sha256').hexdigest()
            return message + '.' + signature

        def proxy(actor, network):
            payload = json.dumps({'user': actor, 'ip': network, 'exp': now + 120}).encode()
            return 'e30.' + base64.urlsafe_b64encode(payload).decode().rstrip('=') + '.Zml4dHVyZQ'

        actors = ['fixture-anonymous', 'fixture-actor-a', 'fixture-actor-b', 'fixture-actor-a', 'fixture-actor-b', 'fixture-anonymous']
        accounts = [None, 'account-a', 'account-b', 'account-a', 'account-b', None]
        networks = ['fixture-network'] * 6
        env = {'SPACE_ID': app.PUBLIC_VALIDATION_SPACE, 'WAN_VALIDATION_ONLY': 'yes', 'WAN_VALIDATION_SUBJECTS': 'account-a,account-b',
               'WAN_PREPARATION_ONLY': 'yes', 'WAN_ENABLE_MODEL_LOADING': 'no', 'WAN_PRODUCER_SECRET': SECRET, 'GRADIO_ANALYTICS_ENABLED': 'False'}
        with tempfile.TemporaryDirectory() as root, patch.dict(os.environ, {**env, 'WAN_OUTPUT_DIR': root+'/private',
                'WAN_JOB_DB': root+'/jobs.sqlite', 'GRADIO_TEMP_DIR': root+'/uploads'}), patch.object(app, 'infer') as infer, \
                patch.object(app, 'claim_on_game') as claim, patch.object(app, 'personal_hub_json') as hub:
            hub.side_effect = lambda token, path, limit: dict(id=token.removeprefix('Bearer '), type='user', isPro=False)
            for shared in (False, True):
                api, ready = app.build_app()
                self.assertFalse(ready)
                with TestClient(api) as client:
                    path = '/identity/observation'
                    self.assertEqual(client.get(path).status_code, 403)
                    self.assertEqual(client.get(path, headers={'x-slop-proxy-probe': proof(0, now - 1)}).status_code, 403)
                    self.assertEqual(client.get(path, headers={'x-slop-proxy-probe': proof(5)}).status_code, 403)
                    self.assertEqual(client.get(path, headers={'x-slop-proxy-probe': proof(0), 'authorization': 'Bearer account-a'}).status_code, 403)
                    for index, (account, actor, network) in enumerate(zip(accounts, actors, networks)):
                        if shared and index in (2, 4):
                            actor, network = actors[0], 'another-network'
                        headers = {'x-slop-proxy-probe': proof(index), 'x-ip-token': proxy(actor, network)}
                        if account:
                            headers['x-slop-hf-authorization'] = 'Bearer ' + account
                        result = client.get(path, headers=headers)
                        self.assertEqual(result.status_code, 200)
                        self.assertEqual(result.headers['cache-control'], 'no-store')
                        self.assertNotIn(actor, result.text)
                        self.assertNotIn(network, result.text)
                        self.assertNotIn(account or 'account-a', result.text)
                        self.assertEqual(result.json()['samples'], index + 1)
                    self.assertEqual(result.json(), {'samples':6, 'sameNetwork':not shared, 'personalContextObserved':True,
                        'anonymousContextObserved':True, 'distinctAccounts':True, 'personalContextStable':True,
                        'accountsUseDifferentContexts':True, 'differsFromAnonymous':not shared, 'billingVerified':False, 'gpuCalls':0})
                    self.assertEqual(client.get(path, headers={'x-slop-proxy-probe': proof(0)}).status_code, 403)
            infer.assert_not_called()
            claim.assert_not_called()

    def test_native_browser_preflight_uses_oauth_session_and_gradio_queue_without_gpu(self):
        import app
        import base64
        import json
        import gradio.oauth as oauth
        from gradio.context import LocalContext
        from fastapi.testclient import TestClient
        from itsdangerous import TimestampSigner

        def proxy(user, expires):
            payload=json.dumps({'user':user,'exp':expires}).encode()
            return 'e30.'+base64.urlsafe_b64encode(payload).decode().rstrip('=')+'.Zml4dHVyZQ'

        env={'SYSTEM':'spaces','SPACE_ID':app.PUBLIC_VALIDATION_SPACE,
            'WAN_VALIDATION_ONLY':'yes','WAN_VALIDATION_SUBJECTS':'account-a,account-b',
            'WAN_PREPARATION_ONLY':'yes','WAN_ENABLE_MODEL_LOADING':'no','WAN_PRODUCER_SECRET':SECRET,
            'OAUTH_CLIENT_ID':'fixture-client','OAUTH_CLIENT_SECRET':'fixture-secret',
            'OAUTH_SCOPES':'openid profile','OPENID_PROVIDER_URL':'https://huggingface.co',
            'GRADIO_ANALYTICS_ENABLED':'False'}
        oauth_env={key:env[key] for key in ('OAUTH_CLIENT_ID','OAUTH_CLIENT_SECRET','OAUTH_SCOPES','OPENID_PROVIDER_URL')}
        with tempfile.TemporaryDirectory() as root,patch.dict(os.environ,{**env,'WAN_OUTPUT_DIR':root+'/private',
                'WAN_JOB_DB':root+'/jobs.sqlite','GRADIO_TEMP_DIR':root+'/uploads'}),patch.multiple(oauth,**oauth_env),patch.object(app,'infer') as infer,patch.object(app,'claim_on_game') as claim,patch.object(app,'scheduler_proxy_token',side_effect=lambda:LocalContext.request.get().headers.get('x-ip-token')) as scheduler:
            api,ready=app.build_app()
            self.assertFalse(ready)
            self.assertIsNone(api.state._controlled_gpu_function)
            with TestClient(api,base_url='https://fixture.hf.space') as client:
                self.assertTrue(client.get('/healthz').json()['browserPreflightAvailable'])
                self.assertFalse(client.get('/healthz').json()['generationAvailable'])
                config=client.get('/config').json()
                functions={item['api_name']:item['id'] for item in config['dependencies']}
                index=functions['check_hf_context']
                producer=functions['generate_video']
                route='/gradio_api/queue/join'
                def check(session, token=None):
                    headers={'x-ip-token':token} if token else {}
                    result=client.post(route,json={'fn_index':index,'data':[],'session_hash':session},headers=headers)
                    self.assertEqual(result.status_code,200)
                    events=client.get('/gradio_api/queue/data',params={'session_hash':session}).text
                    self.assertNotIn(token or 'fixture-secret',events)
                    for line in events.splitlines():
                        if line.startswith('data: '):
                            event=json.loads(line[6:])
                            if event['msg']=='process_completed':
                                self.assertTrue(event['success'])
                                return event['output']['data'][0]
                    self.fail('Missing completed Gradio preflight')

                now=int(time.time())
                token=proxy('account-a',now+300)
                self.assertFalse(check('anonymous',token)['approvedProfile'])
                profile={'sub':'account-a','preferred_username':'canonical-a','name':'Fixture Name',
                    'profile':'https://huggingface.co/canonical-a','picture':'https://example.test/avatar'}
                signed=TimestampSigner(hashlib.sha256(b'fixture-secret-v4').hexdigest()).sign(base64.b64encode(
                    json.dumps({'oauth_info':{'userinfo':profile,'expires_at':now+300}}).encode()))
                client.cookies.set('session',signed.decode())
                missing=check('no-proxy')
                self.assertTrue(missing['approvedProfile'])
                self.assertFalse(missing['gradioContextRetained'])
                expected=check('matching',token)
                self.assertEqual(expected,{'approvedProfile':True,'proxyTokenReceived':True,'gradioContextRetained':True,
                    'schedulerContextRetained':True,'proxySubjectMatches':True,'proxyActorRelation':'exact-profile',
                    'billingVerified':False,'gpuCalls':0})
                self.assertTrue(check('matching-name',proxy('canonical-a',now+300))['proxySubjectMatches'])
                self.assertFalse(check('foreign',proxy('account-b',now+300))['proxySubjectMatches'])
                self.assertEqual(check('expired',proxy('account-a',now-1))['proxyActorRelation'],'invalid-or-expired')
                scheduler.side_effect=None
                scheduler.return_value=None
                self.assertFalse(check('scheduler-absent',token)['schedulerContextRetained'])
                self.assertEqual(client.post(route,json={'fn_index':producer,'data':[],'session_hash':'no-gpu'}).status_code,401)
                self.assertEqual(client.post('/gradio_api/run/check_hf_context',json={'fn_index':producer,'data':[]}).status_code,404)
                self.assertEqual(client.post(route,json={'fn_index':index,'data':['unexpected'],'session_hash':'no-input'}).status_code,401)
            infer.assert_not_called();claim.assert_not_called()

    def test_canonical_proxy_user_must_resolve_to_the_same_fresh_hf_identity(self):
        import app,base64,json
        import gradio as gr
        def proxy(user):return 'e30.'+base64.urlsafe_b64encode(json.dumps({'exp':int(time.time())+600,'user':user}).encode()).decode().rstrip('=')+'.Zml4dHVyZQ'
        request=gr.Request(headers={'x-slop-hf-authorization':'Bearer fixture-only','x-ip-token':proxy('canonical-a')})
        with patch.object(app,'hf_subject',return_value={'id':'account-a','name':'canonical-a'}) as identity:
            self.assertEqual(app.verified_proxy_payload(request,'account-a')[1],'canonical-name')
            identity.assert_called_with('Bearer fixture-only',include_username=True)
            with self.assertRaises(ValueError):app.verified_proxy_payload(gr.Request(headers={**request.headers,'x-ip-token':proxy('canonical-b')}),'account-a')
        with patch.object(app,'hf_subject',return_value={'id':'foreign-account','name':'canonical-a'}):
            with self.assertRaises(ValueError):app.verified_proxy_payload(request,'account-a')
        with patch.object(app,'hf_subject',side_effect=ValueError('HF unavailable')):
            with self.assertRaises(ValueError):app.verified_proxy_payload(request,'account-a')

    def test_read_only_identity_diagnostics_and_application_header_do_not_weaken_proxy_binding(self):
        import app,base64,json,io
        from contextlib import redirect_stdout
        from fastapi.testclient import TestClient
        import gradio as gr
        from gradio.context import LocalContext
        def proxy(subject):return 'e30.'+base64.urlsafe_b64encode(json.dumps({'exp':int(time.time())+600,'sub':subject}).encode()).decode().rstrip('=')+'.Zml4dHVyZQ'
        with tempfile.TemporaryDirectory() as root,patch.dict(os.environ,{'WAN_PRODUCER_SECRET':SECRET,'WAN_OUTPUT_DIR':root+'/private','WAN_JOB_DB':root+'/jobs.sqlite','GRADIO_TEMP_DIR':root+'/uploads','WAN_ENABLE_MODEL_LOADING':'no','GRADIO_ANALYTICS_ENABLED':'False'}),patch.object(app,'hf_subject',return_value='account-a') as identity,patch.object(app,'infer') as infer:
            api,_=app.build_app();logs=io.StringIO()
            with TestClient(api) as client,redirect_stdout(logs):
                self.assertEqual(client.get('/identity').json()['error'],'personal_authorization_unavailable')
                identity.assert_not_called()
                headers={'x-slop-hf-authorization':'Bearer private-fixture-never-log','x-ip-token':proxy('account-a')}
                result=client.get('/identity',headers=headers)
                self.assertEqual(result.status_code,200);self.assertTrue(result.json()['proxySubjectMatches'])
                self.assertFalse(result.json()['billingVerified']);self.assertEqual(result.json()['gpuCalls'],0)
                identity.assert_called_with('Bearer private-fixture-never-log')
                self.assertEqual(client.get('/identity',headers={**headers,'authorization':'Bearer other-fixture'}).status_code,403)
                self.assertEqual(client.get('/identity',headers={'x-slop-hf-authorization':headers['x-slop-hf-authorization']}).json()['error'],'personal_proxy_context_unavailable')
                self.assertFalse(client.get('/identity',headers={**headers,'x-ip-token':proxy('account-b')}).json()['proxySubjectMatches'])
                infer.assert_not_called()
            self.assertNotIn('private-fixture-never-log',logs.getvalue());self.assertNotIn(headers['x-ip-token'],logs.getvalue())
            request=gr.Request(headers=headers);context=LocalContext.request.set(request)
            try:
                app.require_personal_gpu_context(request,'account-a')
                with self.assertRaises(ValueError):app.require_personal_gpu_context(request,'account-b')
                with self.assertRaises(ValueError):app.require_personal_gpu_context(gr.Request(headers={**headers,'x-slop-hf-authorization':'Bearer other-fixture'}),'account-a')
                with patch.dict(os.environ,{'SYSTEM':'spaces'}),patch.object(app,'scheduler_proxy_token',return_value=None) as scheduler:
                    with self.assertRaisesRegex(ValueError,'scheduler context'):
                        app.require_personal_gpu_context(request,'account-a')
                    scheduler.return_value=headers['x-ip-token']
                    app.require_personal_gpu_context(request,'account-a')
            finally:LocalContext.request.reset(context)

    def test_preparation_registers_for_zerogpu_startup_but_never_routes_or_calls_gpu(self):
        import app
        import prepare_official
        import gradio as gr
        from fastapi.testclient import TestClient
        registrations=[]
        def register(**kwargs):
            registrations.append(kwargs)
            return lambda fn:lambda *args,**kw:self.fail('Preparation must never call the registered GPU function')
        spaces=types.SimpleNamespace(GPU=register)
        with tempfile.TemporaryDirectory() as root,patch.dict(os.environ,{'WAN_PRODUCER_SECRET':SECRET,'WAN_OUTPUT_DIR':root+'/private','WAN_JOB_DB':root+'/jobs.sqlite','GRADIO_TEMP_DIR':root+'/uploads','WAN_ENABLE_MODEL_LOADING':'yes','WAN_PREPARE_PUBLIC_WEIGHTS':'yes','WAN_PREPARATION_ONLY':'yes','SPACE_HOST':'fixture.hf.space','GRADIO_ANALYTICS_ENABLED':'False'}),patch.dict(sys.modules,{'spaces':spaces}),patch.object(app,'load_pipeline',return_value=object()) as load,patch.object(prepare_official,'prepare_on_space') as prepare:
            api,ready=app.build_app();self.assertFalse(ready)
            self.assertEqual(registrations,[{'duration':120,'size':'large'}])
            prepare.assert_called_once();load.assert_called_once()
            mounted=next(route.app for route in api.routes if hasattr(route,'app') and hasattr(route.app,'get_blocks'))
            function=next(f.fn for f in mounted.get_blocks().fns.values() if f.api_name=='generate_video')
            with self.assertRaises(gr.Error):function({},'The ball bounces.',1,INFERENCE_STEPS,5,'invalid',gr.Request())
            with TestClient(api) as client:
                health=client.get('/healthz').json()
                self.assertTrue(health['modelLoaded']);self.assertTrue(health['preparationOnly'])
                self.assertFalse(health['generationAvailable']);self.assertNotIn('slop_model',client.get('/config').json())
                self.assertEqual(health['recipe'],{'inferenceScheduler':'DPMSolverMultistepScheduler',
                    'inferenceFlowShift':3,'guidanceScale':6.5,'steps':36,'frames':121,'fps':24})
                self.assertEqual(health['gpuBudget'],{'decoratorSeconds':120,'quotaSeconds':120,'size':'large'})

    def test_expired_public_window_hides_readiness_and_rejects_before_identity_or_gpu(self):
        import app,uuid
        import gradio as gr
        from fastapi.testclient import TestClient
        spaces=types.SimpleNamespace(GPU=lambda **kwargs:lambda fn:fn)
        with tempfile.TemporaryDirectory() as root,patch.dict(os.environ,{'SPACE_ID':app.PUBLIC_VALIDATION_SPACE,'WAN_VALIDATION_ONLY':'yes',
            'WAN_VALIDATION_SUBJECTS':'account-a,account-b','WAN_VALIDATION_CAMPAIGN_ID':str(uuid.uuid4()),
            'WAN_VALIDATION_EXPIRES_AT':str(int(time.time())+600),'WAN_PREPARATION_ONLY':'no','WAN_PRODUCER_SECRET':SECRET,
            'WAN_OUTPUT_DIR':root+'/private','WAN_JOB_DB':root+'/jobs.sqlite','GRADIO_TEMP_DIR':root+'/uploads',
            'WAN_ENABLE_MODEL_LOADING':'yes','SPACE_HOST':'fixture.hf.space','GRADIO_ANALYTICS_ENABLED':'False'}),patch.dict(sys.modules,{'spaces':spaces}),patch.object(app,'load_pipeline',return_value=object()),patch.object(app,'infer') as infer,patch.object(app,'hf_subject') as identity:
            api,ready=app.build_app();self.assertTrue(ready)
            mounted=next(route.app for route in api.routes if hasattr(route,'app') and hasattr(route.app,'get_blocks'))
            function=next(f.fn for f in mounted.get_blocks().fns.values() if f.api_name=='generate_video')
            with TestClient(api) as client:
                self.assertTrue(client.get('/healthz').json()['generationAvailable'])
                with patch.object(app,'runtime_gpu_budget',return_value=(80,120)):
                    health=client.get('/healthz').json()
                    self.assertFalse(health['generationAvailable']);self.assertIsNone(health['gpuBudget'])
                    self.assertEqual(client.post('/gradio_api/upload').status_code,503)
                    with self.assertRaises(gr.Error):function({},'The ball bounces.',1,INFERENCE_STEPS,5,'invalid',gr.Request())
                    infer.assert_not_called();identity.assert_not_called()
                with patch.dict(os.environ,{'WAN_VALIDATION_EXPIRES_AT':'1'}):
                    self.assertFalse(client.get('/healthz').json()['generationAvailable'])
                    self.assertNotIn('slop_model',client.get('/config').json())
                    result=client.post('/gradio_api/upload',headers={'authorization':'Bearer fixture'},files={'files':('a.png',b'fixture','image/png')})
                    self.assertEqual(result.status_code,503)
                    self.assertFalse(any((Path(root)/'uploads').iterdir()))
                    with self.assertRaises(gr.Error):function({},'The ball bounces.',1,INFERENCE_STEPS,5,'invalid',gr.Request())
                    infer.assert_not_called();identity.assert_not_called()

    def test_disabled_http_adapter_has_schema_but_never_advertises_a_loaded_model(self):
        import app
        from fastapi.testclient import TestClient
        with tempfile.TemporaryDirectory() as root,patch.dict(os.environ,{'WAN_PRODUCER_SECRET':SECRET,'WAN_OUTPUT_DIR':root+'/private','WAN_JOB_DB':root+'/jobs.sqlite','GRADIO_TEMP_DIR':root+'/uploads','WAN_ENABLE_MODEL_LOADING':'no','GRADIO_ANALYTICS_ENABLED':'False'}):
            api,ready=app.build_app()
            with TestClient(api) as client:
                self.assertFalse(ready);self.assertNotIn('slop_model',client.get('/config').json())
                mounted=next(route.app for route in api.routes if hasattr(route,'app') and hasattr(route.app,'get_blocks'))
                self.assertFalse(mounted.get_blocks().ssr_mode)
                info=client.get('/gradio_api/info').json()['named_endpoints']['/generate_video']['parameters']
                self.assertEqual([p['parameter_name'] for p in info],['input_image','prompt','seed','steps','duration_seconds','permit'])
                self.assertEqual(client.get('/gradio_api/file=/etc/passwd').status_code,404)
                self.assertEqual(client.post('/gradio_api/call/generate_video',json={}).status_code,404)
                self.assertEqual(client.post('/gradio_api/upload',files={'files':('a.png',b'fixture','image/png')}).status_code,503)
                self.assertFalse(any((Path(root)/'uploads').iterdir()))

    def test_http_upload_requires_matching_proxy_before_gradio_writes_images(self):
        import app,base64,json
        from fastapi.testclient import TestClient
        spaces=types.SimpleNamespace(GPU=lambda **kwargs:lambda fn:fn)
        with tempfile.TemporaryDirectory() as root,patch.dict(os.environ,{'WAN_PRODUCER_SECRET':SECRET,'WAN_OUTPUT_DIR':root+'/private',
                'WAN_JOB_DB':root+'/jobs.sqlite','GRADIO_TEMP_DIR':root+'/uploads','WAN_ENABLE_MODEL_LOADING':'yes',
                'SPACE_HOST':'fixture.hf.space','GRADIO_ANALYTICS_ENABLED':'False'}),patch.dict(sys.modules,{'spaces':spaces}),\
                patch.object(app,'load_pipeline',return_value=object()),patch.object(app,'hf_subject',return_value='account-a'),patch.object(app,'infer') as infer:
            api,ready=app.build_app()
            self.assertTrue(ready)
            upload_root=Path(root)/'uploads'
            files={'files':('input.png',b'fixture image','image/png')}
            def headers(actor):
                payload=base64.urlsafe_b64encode(json.dumps({'sub':actor,'exp':int(time.time())+30}).encode()).decode().rstrip('=')
                return {'x-slop-hf-authorization':'Bearer fixture','x-ip-token':'e30.'+payload+'.Zml4dHVyZQ'}
            with TestClient(api) as client:
                path='/gradio_api/upload'
                self.assertEqual(client.post(path,files=files,headers=headers('account-b')).status_code,401)
                self.assertFalse(any(upload_root.iterdir()))
                accepted=client.post(path,files=files,headers=headers('account-a'))
                self.assertEqual(accepted.status_code,200)
                uploaded=Path(accepted.json()[0])
                self.assertTrue(uploaded.is_relative_to(upload_root.resolve()))
                self.assertEqual(uploaded.read_bytes(),b'fixture image')
                self.assertEqual(client.get('/gradio_api/file='+str(uploaded)).status_code,404)
                infer.assert_not_called()

    def test_startup_and_idle_sweep_recover_prior_private_media_without_gpu(self):
        import app,sqlite3,uuid
        from contextlib import closing
        from fastapi.testclient import TestClient
        with tempfile.TemporaryDirectory() as root,patch.dict(os.environ,{'WAN_PRODUCER_SECRET':SECRET,'WAN_OUTPUT_DIR':root+'/private',
                'WAN_JOB_DB':root+'/jobs.sqlite','GRADIO_TEMP_DIR':root+'/uploads','WAN_ENABLE_MODEL_LOADING':'no',
                'GRADIO_ANALYTICS_ENABLED':'False'}),patch.object(app,'MEDIA_SWEEP_SECONDS',0.05),patch.object(app,'infer') as infer:
            api,ready=app.build_app()
            self.assertFalse(ready)
            upload=Path(root)/'uploads'; cache=upload/('a'*64); cache.mkdir()
            outside=Path(root)/'unrelated'; outside.write_bytes(b'outside')
            link=cache/'symlink.png'; link.symlink_to(outside)
            orphan=Path(root)/'private'/(str(uuid.uuid4())+'.mp4')
            stale=cache/'old.png'; partial=upload/'tmpa_b12345'; new=cache/'new.png'
            old=time.time()-app.MEDIA_TTL_SECONDS-10
            job_id=str(uuid.uuid4()); completed=Path(root)/'private'/(job_id+'.mp4')
            completed.write_bytes(b'fresh file of expired job')
            with closing(sqlite3.connect(root+'/jobs.sqlite')) as db,db:
                db.execute('INSERT INTO jobs VALUES (?,?,?,?,?)',(job_id,'account-a','complete',str(completed),old))
            for path in [orphan,stale,partial,outside]:
                path.write_bytes(b'fixture');os.utime(path,(old,old))
            new.write_bytes(b'current')
            with TestClient(api):
                for path in [completed,orphan,stale,partial]:self.assertFalse(path.exists())
                with closing(sqlite3.connect(root+'/jobs.sqlite')) as db:
                    self.assertEqual(db.execute('SELECT status,file FROM jobs WHERE id=?',(job_id,)).fetchone(),('complete',None))
                self.assertTrue(new.is_file());self.assertTrue(link.is_symlink());self.assertTrue(outside.is_file())
                os.utime(new,(old,old))
                deadline=time.monotonic()+2
                while new.exists() and time.monotonic()<deadline:time.sleep(0.01)
                self.assertFalse(new.exists())
                infer.assert_not_called()

    def test_waiting_public_job_with_depleted_budget_never_claims_or_allocates(self):
        import app
        import gradio as gr
        from PIL import Image
        from uuid import uuid4

        spaces=types.SimpleNamespace(GPU=lambda **kwargs:lambda fn:fn)
        with tempfile.TemporaryDirectory() as root:
            env={'SPACE_ID':app.PUBLIC_VALIDATION_SPACE,'WAN_VALIDATION_ONLY':'yes',
                'WAN_VALIDATION_SUBJECTS':'account-a,account-b','WAN_VALIDATION_CAMPAIGN_ID':str(uuid4()),
                'WAN_VALIDATION_EXPIRES_AT':str(int(time.time())+600),'WAN_PREPARATION_ONLY':'no',
                'WAN_PRODUCER_SECRET':SECRET,'WAN_OUTPUT_DIR':root+'/private','WAN_JOB_DB':root+'/jobs.sqlite',
                'GRADIO_TEMP_DIR':root+'/uploads','WAN_ENABLE_MODEL_LOADING':'yes','SPACE_HOST':'fixture.hf.space',
                'GRADIO_ANALYTICS_ENABLED':'False'}
            upload=Path(root)/'uploads'
            upload.mkdir()
            image=upload/'image.png'
            Image.new('RGB',(640,640),'yellow').save(image)
            token,body=permit(imageSha256=hashlib.sha256(image.read_bytes()).hexdigest())
            request=gr.Request(headers={'x-slop-hf-authorization':'Bearer personal-fixture'})
            with (patch.dict(os.environ,env),patch.dict(sys.modules,{'spaces':spaces}),
                    patch.object(app,'load_pipeline',return_value=object()),
                    patch.object(app,'hf_subject',return_value='account-a') as identity,
                    patch.object(app,'require_personal_gpu_context',return_value=body['id']),
                    patch.object(app,'require_free_gpu_quota',side_effect=ValueError('Exhausted')) as quota,
                    patch.object(app.JobLedger,'reserve') as reserve,
                    patch.object(app,'claim_on_game') as claim,patch.object(app,'infer') as infer):
                api,ready=app.build_app()
                self.assertTrue(ready)
                mounted=next(route.app for route in api.routes if hasattr(route.app,'get_blocks'))
                generate=next(f.fn for f in mounted.get_blocks().fns.values() if f.api_name=='generate_video')
                with self.assertRaises(gr.Error):
                    generate({'path':str(image),'mime_type':'image/png'},'The ball bounces.',12,INFERENCE_STEPS,5,token,request)
                identity.assert_called_once_with('Bearer personal-fixture',require_free_account=True)
                quota.assert_called_once_with('Bearer personal-fixture',120)
                reserve.assert_not_called()
                claim.assert_not_called()
                infer.assert_not_called()
                self.assertFalse(image.exists())

    def test_scoped_signed_transport_blocks_swaps_and_anonymous_context_before_upload(self):
        import app,base64,hmac,io,json,uuid
        import gradio as gr
        import imageio_ffmpeg
        from fastapi.testclient import TestClient
        from gradio.context import LocalContext
        from PIL import Image

        campaign,job=str(uuid.uuid4()),str(uuid.uuid4())
        expires=int(time.time())+105
        bearer='Bearer personal-fixture-a'
        fingerprint=hashlib.sha256(bearer.encode()).hexdigest()
        prefix=f'{campaign}.{job}.{expires}'
        signature=hmac.new(SECRET.encode(),f'wan-validation-transport-v1:{prefix}.account-a.{fingerprint}'.encode(),hashlib.sha256).hexdigest()
        def actor(user,**claims):
            payload=json.dumps({'user':user,'exp':expires,**claims}).encode()
            return 'e30.'+base64.urlsafe_b64encode(payload).decode().rstrip('=')+'.Zml4dHVyZQ'
        headers={'authorization':bearer,'x-slop-hf-authorization':bearer,'x-ip-token':actor('opaque-provider-actor'),
                 'x-slop-wan-transport':f'{prefix}.{signature}'}
        spaces=types.SimpleNamespace(GPU=lambda **kwargs:lambda fn:fn)
        with tempfile.TemporaryDirectory() as root:
            env={'SPACE_ID':app.PUBLIC_VALIDATION_SPACE,'WAN_VALIDATION_ONLY':'yes','WAN_VALIDATION_SUBJECTS':'account-a,account-b',
                 'WAN_VALIDATION_CAMPAIGN_ID':campaign,'WAN_VALIDATION_EXPIRES_AT':str(expires),'WAN_PREPARATION_ONLY':'no',
                 'WAN_PRODUCER_SECRET':SECRET,'WAN_OUTPUT_DIR':root+'/private','WAN_JOB_DB':root+'/jobs.sqlite',
                 'GRADIO_TEMP_DIR':root+'/uploads','WAN_ENABLE_MODEL_LOADING':'yes','SPACE_HOST':'fixture.hf.space'}
            with (patch.dict(os.environ,env),patch.dict(sys.modules,{'spaces':spaces}),
                  patch.object(app,'load_pipeline',return_value=object()),patch.object(app,'hf_subject',side_effect=lambda auth,**kw:
                      {'id':'account-a','name':'canonical-a'} if kw.get('include_username') else ('account-a' if auth==bearer else 'account-b')),
                  patch.object(app,'require_free_gpu_quota') as quota,patch.object(app,'claim_on_game') as claim,
                  patch.object(app,'infer',return_value=[Image.new('RGB',(512,512),'yellow')]*121) as infer,
                  patch.object(app,'print',create=True) as diagnostic):
                api,ready=app.build_app()
                self.assertTrue(ready)
                invalid=[{'x-slop-wan-transport':''},{'authorization':'Bearer foreign'}, {'x-hf-authorization':'Bearer foreign'},
                         {'authorization':'Bearer foreign','x-slop-hf-authorization':'Bearer foreign'},
                         {'cookie':'provider-session=foreign'}, {'x-ip-token':actor('anonymous')},
                         {'x-ip-token':actor('opaque-provider-actor',sub='account-b')}, {'x-ip-token':actor('account-b')},
                         {'x-slop-wan-transport':headers['x-slop-wan-transport'].replace(job,str(uuid.uuid4()))}]
                with TestClient(api) as client:
                    proof=client.get('/identity',headers=headers).json()
                    self.assertTrue(proof['personalIdentityVerified']);self.assertTrue(proof['testTransportVerified'])
                    self.assertFalse(proof['proxySubjectMatches']);self.assertEqual(proof['gpuCalls'],0)
                    pixels=io.BytesIO();Image.new('RGB',(640,640),'yellow').save(pixels,format='PNG');image=pixels.getvalue()
                    files={'files':('input.png',image,'image/png')}
                    for changed in invalid:
                        self.assertEqual(client.post('/gradio_api/upload',headers={**headers,**changed},files=files).status_code,401)
                    self.assertFalse(any((Path(root)/'uploads').iterdir()))
                    uploaded=client.post('/gradio_api/upload',headers=headers,files=files)
                    self.assertEqual(uploaded.status_code,200)
                    token,_=permit(id=job,imageSha256=hashlib.sha256(image).hexdigest())
                    dependency=next(d['id'] for d in client.get('/config').json()['dependencies'] if d['api_name']=='generate_video')
                    session=str(uuid.uuid4())
                    image_value={'path':uploaded.json()[0],'orig_name':'input.png','mime_type':'image/png'}
                    data=[image_value,'The ball bounces.',12,INFERENCE_STEPS,5,token]
                    payload={'fn_index':dependency,'session_hash':session,'data':data}
                    self.assertEqual(client.post('/gradio_api/queue/join',headers={**headers,'x-slop-wan-transport':''},json=payload).status_code,401)
                    old_session=str(uuid.uuid4())
                    tagged_image={**image_value,'meta':{'_type':'gradio.FileData'}}
                    legacy={**payload,'session_hash':old_session,'data':[tagged_image,*data[1:]]}
                    self.assertEqual(client.post('/gradio_api/queue/join',headers=headers,json=legacy).status_code,200)
                    result=client.get('/gradio_api/queue/data',params={'session_hash':old_session})
                    events=[json.loads(line[6:]) for line in result.text.splitlines() if line.startswith('data: ')]
                    self.assertTrue(any(event.get('msg')=='process_completed' and event.get('success') is False
                                        and 'no GPU request' in event.get('output',{}).get('error','') for event in events),events)
                    diagnostic.assert_any_call(
                        json.dumps({'event':'validation_video_rejected','stage':'uploaded_image','gpuCalls':0}),flush=True)
                    claim.assert_not_called();infer.assert_not_called()
                    queued=client.post('/gradio_api/queue/join',headers=headers,json=payload)
                    self.assertEqual(queued.status_code,200)
                    result=client.get('/gradio_api/queue/data',params={'session_hash':session})
                    events=[json.loads(line[6:]) for line in result.text.splitlines() if line.startswith('data: ')]
                    self.assertTrue(any(event.get('msg')=='process_completed' and event.get('success') for event in events),events)
                    quota.assert_called_once_with(bearer,120);claim.assert_called_once_with(token);infer.assert_called_once()
                    self.assertFalse(Path(uploaded.json()[0]).exists())
                    clip=str(Path(root)/'private'/(job+'.mp4'))
                    frame_count,duration=imageio_ffmpeg.count_frames_and_secs(clip)
                    self.assertEqual(frame_count,121)
                    self.assertGreaterEqual(duration,5)
                    video=imageio_ffmpeg.read_frames(clip)
                    try:
                        metadata=next(video)
                        self.assertEqual((metadata['size'],metadata['fps'],metadata['codec']),((512,512),24,'h264'))
                    finally:
                        video.close()
                request=gr.Request(headers=headers);context=LocalContext.request.set(request)
                try:
                    with patch.dict(os.environ,{'SYSTEM':'spaces'}),patch.object(app,'scheduler_proxy_token',return_value=headers['x-ip-token']) as scheduler:
                        self.assertEqual(app.require_personal_gpu_context(request,'account-a',SECRET),job)
                        scheduler.return_value=actor('another-context')
                        with self.assertRaisesRegex(ValueError,'scheduler context'):
                            app.require_personal_gpu_context(request,'account-a',SECRET)
                finally:LocalContext.request.reset(context)
                claim.assert_called_once_with(token);infer.assert_called_once()

    def test_real_http_private_media_range_and_durable_replay_fence_with_synthetic_encoder(self):
        import app
        import gradio as gr
        from fastapi.testclient import TestClient
        from PIL import Image
        from jobs import media_capability
        calls=[]
        def fake_infer(*args):
            calls.append('fixture-inference');return [Image.new('RGB',(512,512),'yellow')]*121
        spaces=types.SimpleNamespace(GPU=lambda **kwargs:lambda fn:fn)
        with tempfile.TemporaryDirectory() as root,patch.dict(os.environ,{'WAN_PRODUCER_SECRET':SECRET,'WAN_OUTPUT_DIR':root+'/private','WAN_JOB_DB':root+'/jobs.sqlite','GRADIO_TEMP_DIR':root+'/uploads','WAN_ENABLE_MODEL_LOADING':'yes','SPACE_HOST':'fixture.hf.space','GRADIO_ANALYTICS_ENABLED':'False'}),patch.dict(sys.modules,{'spaces':spaces}),patch.object(app,'load_pipeline',return_value=object()),patch.object(app,'infer',side_effect=fake_infer),patch.object(app,'hf_subject',return_value='account-a'),patch.object(app,'claim_on_game') as claim:
            upload=Path(root)/'uploads';upload.mkdir();image=upload/'image.png';Image.new('RGB',(640,640),'yellow').save(image)
            digest=hashlib.sha256(image.read_bytes()).hexdigest();token,body=permit(imageSha256=digest)
            api,ready=app.build_app()
            mounted=next(route.app for route in api.routes if hasattr(route,'app') and hasattr(route.app,'get_blocks'))
            function=next(f.fn for f in mounted.get_blocks().fns.values() if f.api_name=='generate_video')
            args=({'path':str(image),'mime_type':'image/png'},'The ball bounces.',12,INFERENCE_STEPS,5)
            with self.assertRaises(gr.Error):function(*args,'invalid',gr.Request(headers={'authorization':'Bearer fixture'}))
            self.assertTrue(image.exists());self.assertEqual(calls,[])
            from gradio.context import LocalContext
            import base64,json
            proxy='e30.'+base64.urlsafe_b64encode(json.dumps({'exp':int(time.time())+600,'sub':'account-a'}).encode()).decode().rstrip('=')+'.Zml4dHVyZQ'
            request=gr.Request(headers={'authorization':'Bearer fixture','x-ip-token':proxy})
            context=LocalContext.request.set(request)
            try:result=function(*args,token,request)
            finally:LocalContext.request.reset(context)
            self.assertEqual(calls,['fixture-inference']);self.assertFalse(image.exists())
            self.assertEqual(claim.call_count,1)
            Image.new('RGB',(640,640),'yellow').save(image)
            with self.assertRaises(gr.Error):function(*args,token,gr.Request(headers={'authorization':'Bearer fixture'}))
            self.assertEqual(calls,['fixture-inference'])
            from urllib.parse import urlsplit
            url=urlsplit(result['url'])
            with TestClient(api) as client:
                self.assertTrue(ready)
                self.assertEqual(client.get('/config').json()['slop_model']['revision'],app.manifest()['revision'])
                valid=client.get(url.path+'?'+url.query,headers={'range':'bytes=0-63'})
                self.assertEqual(valid.status_code,206);self.assertEqual(valid.content[4:8],b'ftyp')
                self.assertEqual(client.get(url.path).status_code,404)
                self.assertEqual(client.get(url.path+'?expires=1&access=invalid').status_code,404)
                self.assertEqual(valid.headers['cache-control'],'no-store')


if __name__=='__main__':unittest.main()

@unittest.skipUnless(AVAILABLE, "Pinned adapter dependencies required")
class PrivatePreparationTests(unittest.TestCase):
    def test_vace_health_reports_only_the_loaded_model_without_gpu_access(self):
        import app
        import gradio
        from fastapi.testclient import TestClient
        import vace_floor_ball as vace
        from unittest.mock import Mock

        class Middleware:
            def __init__(self, app): self.app = app
            async def __call__(self, scope, receive, send): await self.app(scope, receive, send)

        mount = gradio.mount_gradio_app
        def attach(server, *args, **kwargs):
            server.add_middleware(Middleware)
            return mount(server, *args, **kwargs)

        gpu = Mock()
        sdk = types.SimpleNamespace(GPU=lambda **kw: lambda fn: gpu)
        with tempfile.TemporaryDirectory() as root, patch.dict(os.environ, {
            'SYSTEM': 'spaces', 'SPACE_ID': 'Manuel2607/SlopUrself-Wan22-GPU-Test',
            'SPACE_HOST': 'manuel2607-slopurself-wan22-gpu-test.hf.space',
            'WAN_VACE_PREPARE_DIGEST': vace.REVIEWED_DIGEST, 'WAN_ENABLE_MODEL_LOADING': 'yes',
            'WAN_PREPARATION_ONLY': 'yes', 'WAN_PREPARE_PUBLIC_WEIGHTS': 'yes',
            'WAN_PRODUCER_SECRET': SECRET, 'GRADIO_ANALYTICS_ENABLED': 'False',
            'WAN_OUTPUT_DIR': root+'/private', 'WAN_JOB_DB': root+'/db', 'GRADIO_TEMP_DIR': root+'/upload'
        }), patch.dict(sys.modules, {'spaces': sdk, 'spaces.zero': types.SimpleNamespace(ZeroGPUMiddleware=Middleware)}), \
                patch.object(gradio, 'mount_gradio_app', side_effect=attach), \
                patch.object(app, 'runtime_gpu_budget', return_value=(80,120)), \
                patch('prepare_official._download_locked') as download, patch.object(vace, 'load_local_model') as load:
            api, ready = app.build_app()
            self.assertFalse(ready)
            with TestClient(api) as client:
                body = client.get('/healthz').json()
                self.assertEqual(body['revision'], vace.REVISION)
                self.assertEqual(body['recipe']['steps'], 10)
                self.assertTrue(body['modelLoaded'] and body['preparationOnly'])
                self.assertFalse(body['generationAvailable'])
            os.environ['WAN_PREPARATION_ONLY'] = 'no'
            with self.assertRaisesRegex(ValueError, "cannot accept"):
                app.build_app()
            gpu.assert_not_called()
            download.assert_called_once()
            load.assert_called_once_with(Path('/tmp/slop-wan-vace-snapshot'), device='cuda')

    @unittest.skipUnless(os.environ.get("SLOP_VACE_REVIEWED_FIXTURE"), "Reviewed image required")
    def test_comparison_requires_exact_permit_and_one_shot_game_claim_before_gpu(self):
        import app
        import gradio as gr
        import vace_floor_ball as vace
        from PIL import Image
        from uuid import uuid4

        campaign, job = str(uuid4()), str(uuid4())
        signed = dict(id=job, campaign=campaign, modelId=vace.MODEL, modelRevision=vace.REVISION,
                      conditioningSha256=vace.REVIEWED_DIGEST, seed=1, steps=10,
                      pixelSha256=vace.PIXEL_HASH, imageSha256=vace.FIXTURE_HASH, promptSha256=hashlib.sha256(vace.PROMPT.encode()).hexdigest())
        token = permit(**signed)[0]
        events = []
        def simulate(pipe, args, *, runtime_seconds):
            self.assertEqual(runtime_seconds, 120)
            self.assertEqual(vace.conditioning_digest(args), vace.REVIEWED_DIGEST)
            events.append("allocate")
            return [Image.new("RGB", vace.SIZE, "yellow")] * 81

        with tempfile.TemporaryDirectory() as root, patch.dict(os.environ, {
            "SPACE_ID":app.PUBLIC_VALIDATION_SPACE, "SPACE_HOST":"fixture.hf.space",
            "WAN_VALIDATION_ONLY":"yes", "WAN_VALIDATION_SUBJECTS":"account-a,account-b",
            "WAN_VALIDATION_CAMPAIGN_ID":campaign, "WAN_VALIDATION_EXPIRES_AT":str(int(time.time())+600),
            "WAN_ENABLE_MODEL_LOADING":"yes", "WAN_PREPARATION_ONLY":"no", "WAN_PRODUCER_SECRET":SECRET,
            "WAN_OUTPUT_DIR":root+'/private', "WAN_JOB_DB":root+'/jobs.sqlite', "GRADIO_TEMP_DIR":root+'/uploads',
            "GRADIO_ANALYTICS_ENABLED":"False"
        }), patch.dict(sys.modules, {"spaces":types.SimpleNamespace(GPU=lambda **kw:lambda fn:fn)}), \
                patch.object(app, "__file__", root+"/app.py"), patch("prepare_official.prepare_vace_comparison"), \
                patch.object(vace, "load_local_model"), patch.object(vace, "infer_conditioned", side_effect=simulate), \
                patch.object(app, "hf_subject", return_value="account-a"), \
                patch.object(app, "require_personal_gpu_context", return_value=job), \
                patch.object(app, "require_free_gpu_quota", side_effect=lambda *a, **kw:events.append(kw.get("full_balance"))), \
                patch.object(app, "claim_on_game", side_effect=lambda t:events.append("claim")):
            (Path(root)/"vace-comparison.sha256").write_text(vace.REVIEWED_DIGEST)
            api, ready = app.build_app()
            self.assertTrue(ready)
            mounted = next(route.app for route in api.routes if hasattr(route.app, "get_blocks"))
            generate = next(f.fn for f in mounted.get_blocks().fns.values() if f.api_name=="generate_video")
            def submit(key):
                file = Path(root)/"uploads"/"input.png"
                file.write_bytes(Path(os.environ["SLOP_VACE_REVIEWED_FIXTURE"]).read_bytes())
                return generate({"path":str(file),"mime_type":"image/png"}, vace.PROMPT, 1, 10, 5, key,
                                gr.Request(headers={"x-slop-hf-authorization":"Bearer personal-fixture"}))
            with self.assertRaises(gr.Error):
                submit(permit(**{**signed, "campaign":str(uuid4())})[0])
            self.assertEqual(events, [])
            self.assertIn(job, submit(token)["url"])
            self.assertEqual(events, [True, "claim", "allocate"])
            with self.assertRaises(gr.Error):
                submit(token)
            self.assertEqual(events, [True, "claim", "allocate", True])
