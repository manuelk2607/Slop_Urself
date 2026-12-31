import base64
import copy
import hashlib
import hmac
import json
import os
from pathlib import Path
import tempfile
import time
import unittest
import uuid
from unittest.mock import patch
import official
from jobs import JobLedger, validate_permit, media_capability, validate_media_capability
from jobs import validation_window
from jobs import validate_proxy_token, proxy_user_format, proxy_actor_relation
from app import (input_path, hf_subject, validation_subjects, PUBLIC_VALIDATION_SPACE, personal_authorization,
                 require_free_gpu_quota, budgeted_gpu_duration, runtime_gpu_budget)

SECRET='cpu-test-producer-key-not-for-production-1234'


def permit(**overrides):
    body={'id':str(uuid.uuid4()),'modelId':official.MODEL_ID,'modelRevision':official.MODEL_REVISION,
        'subject':'account-a','imageSha256':'a'*64,'promptSha256':hashlib.sha256(b'The ball bounces.').hexdigest(),
        'seed':12,'steps':official.INFERENCE_STEPS,'expiresAt':int(time.time())+120,**overrides}
    payload=base64.urlsafe_b64encode(json.dumps(body).encode()).decode().rstrip('=')
    return payload+'.'+hmac.new(SECRET.encode(),payload.encode(),hashlib.sha256).hexdigest(),body


class OfficialTests(unittest.TestCase):
    def test_game_callback_identifies_producer_and_requires_exact_acknowledgement(self):
        from app import claim_on_game
        with patch('urllib.request.build_opener') as build:
            send = build.return_value.open
            reply = send.return_value.__enter__.return_value
            reply.status = 201
            reply.read.return_value = b'{"claimed":true}'
            claim_on_game('fixture')
            request = send.call_args.args[0]
            self.assertEqual(request.full_url, 'https://slopurself.maki26.workers.dev/api/producer/claim')
            self.assertEqual(request.get_header('User-agent'), 'SlopUrself-Wan-Producer/1.0')
            self.assertEqual(json.loads(request.data), {'permit':'fixture'})
            self.assertFalse(request.has_header('Authorization'))
            for status, body in [(403,b'error code: 1010'), (201,b'{}'), (200,b'{"claimed":true}')]:
                reply.status, reply.read.return_value = status, body
                with self.assertRaises(ValueError):
                    claim_on_game('fixture')
            self.assertEqual(send.call_count,4)

    def test_proxy_actor_relation_is_finite_and_does_not_authorize_prefixes_or_fuzzy_names(self):
        def token(user):return 'e30.'+base64.urlsafe_b64encode(json.dumps({'user':user}).encode()).decode().rstrip('=')+'.Zml4dHVyZQ'
        for value,relation in [('canonical-a','case-only-name'),('user:account-a','namespaced-subject'),
            ('user:Canonical-A','namespaced-name'),('owner:account-a','contains-subject'),
            ('prefixCanonical-Aextra','contains-name'),('unrelated-private-value','opaque-unrelated')]:
            self.assertEqual(proxy_actor_relation({'user':value},'account-a','Canonical-A'),relation)
            with self.assertRaises(ValueError):validate_proxy_token(token(value),subject='account-a',verified_username='Canonical-A')

    def test_proxy_user_diagnostics_reveal_only_structural_categories(self):
        for value,kind in [('', 'empty'),('None','anonymous-label'),('pro','role-label'),
            ('hf_private-fixture-never-output','credential-like'),('a'*24,'hex-id'),
            (str(uuid.uuid4()),'uuid'),('{"id":"private-account"}','json-object'),
            ('["private-account"]','json-array'),({'id':'private-account'},'object'),
            ('private-account','other-string'),(None,'other')]:
            self.assertEqual(proxy_user_format({'user':value}),kind)

    def test_personal_application_transport_never_accepts_conflicting_or_missing_credentials(self):
        from types import SimpleNamespace
        for headers in [{'authorization':'Bearer personal-a'}, {'x-slop-hf-authorization':'Bearer personal-a'},
            {'authorization':'Bearer personal-a','x-slop-hf-authorization':'Bearer personal-a'}]:
            self.assertEqual(personal_authorization(SimpleNamespace(headers=headers)),'Bearer personal-a')
        for headers in [{},{'authorization':'Bearer personal-a','x-slop-hf-authorization':'Bearer personal-b'},
            {'x-slop-hf-authorization':'Basic invalid'}, {'x-slop-hf-authorization':'Bearer bad\r\nheader'},
            {'authorization':'Bearer personal-a','x-slop-hf-authorization':''}]:
            with self.assertRaises(ValueError):personal_authorization(SimpleNamespace(headers=headers))

    def test_proxy_context_rejects_sdk_missing_invalid_error_and_expired_fallback_paths(self):
        def token(payload):return 'e30.'+base64.urlsafe_b64encode(json.dumps(payload).encode()).decode().rstrip('=')+'.Zml4dHVyZQ'
        validate_proxy_token(token({'exp':int(time.time())+600}))
        validate_proxy_token(token({'user':{'id':'account-a'}}),subject='account-a')
        validate_proxy_token(token({'user':'account-a'}),subject='account-a')
        validate_proxy_token(token({'user':'canonical-a'}),subject='account-a',verified_username='canonical-a')
        for payload in [{'user':'canonical-b'},{'sub':'account-b','user':'canonical-a'},{'userId':'account-b','user':'canonical-a'}]:
            with self.assertRaises(ValueError):validate_proxy_token(token(payload),subject='account-a',verified_username='canonical-a')
        for payload in [{},{'sub':'account-b'},{'exp':int(time.time())+600},{'spaceOwnerId':'account-a'},
            {'context':['account-a']},{'user':'account-b'},{'user':'unverified-username'},
            {'sub':'account-b','user':'account-a'},{'sub':'account-b','user':{'id':'account-a'}},{'exp':float('nan'),'sub':'account-a'}]:
            with self.assertRaises(ValueError):validate_proxy_token(token(payload),subject='account-a')
        for value in [None,'', 'not-a-token','e30.bm90LWpzb24.Zml4dHVyZQ',token({'error':'not-authenticated'}),token({'exp':int(time.time())-1}),token({'exp':'unknown'})]:
            with self.assertRaises(ValueError):validate_proxy_token(value)
    def test_live_window_expires_and_never_allows_private_unbounded_or_other_subject_sets(self):
        now = 1800000000  # one clock for both sides of the six-hour boundary
        flags={'SPACE_ID':PUBLIC_VALIDATION_SPACE,'WAN_VALIDATION_ONLY':'yes','WAN_VALIDATION_SUBJECTS':'account-a,account-b',
            'WAN_VALIDATION_CAMPAIGN_ID':str(uuid.uuid4()),'WAN_VALIDATION_EXPIRES_AT':str(now+21600)}
        with patch.dict(os.environ,flags,clear=True):self.assertTrue(validation_window(now))
        for change in [{'SPACE_ID':'Manuel2607/SlopUrself-Wan22-GPU-Test'},{'WAN_VALIDATION_ONLY':''},
            {'WAN_VALIDATION_SUBJECTS':'account-a,account-a'},{'WAN_VALIDATION_CAMPAIGN_ID':'not-approved'},
            {'WAN_VALIDATION_EXPIRES_AT':str(now)},{'WAN_VALIDATION_EXPIRES_AT':str(now+21601)}]:
            with patch.dict(os.environ,{**flags,**change},clear=True):self.assertFalse(validation_window(now))

    def test_public_validation_copy_fails_closed_without_exactly_two_subjects(self):
        with patch.dict(os.environ,{'SPACE_ID':PUBLIC_VALIDATION_SPACE,'WAN_VALIDATION_ONLY':''},clear=True):
            with self.assertRaises(ValueError):validation_subjects()
        for subjects in ['', 'account-a','account-a,account-a','account-a,account-b,account-c','account-a,https://bad']:
            with patch.dict(os.environ,{'SPACE_ID':PUBLIC_VALIDATION_SPACE,'WAN_VALIDATION_ONLY':'yes','WAN_VALIDATION_SUBJECTS':subjects},clear=True):
                with self.assertRaises(ValueError):validation_subjects()
        with patch.dict(os.environ,{'SPACE_ID':PUBLIC_VALIDATION_SPACE,'WAN_VALIDATION_ONLY':'yes','WAN_VALIDATION_SUBJECTS':'account-a,account-b'},clear=True):
            self.assertEqual(validation_subjects(),frozenset(['account-a','account-b']))

    def test_public_validation_checks_verified_identity_not_supplied_account_name(self):
        from unittest.mock import MagicMock
        opener=MagicMock()
        response=opener.open.return_value.__enter__.return_value
        with patch.dict(os.environ,{'SPACE_ID':PUBLIC_VALIDATION_SPACE,'WAN_PREPARATION_ONLY':'yes','WAN_VALIDATION_ONLY':'yes','WAN_VALIDATION_SUBJECTS':'account-a,account-b'},clear=True),patch('urllib.request.build_opener',return_value=opener):
            for subject in ['account-a','account-b']:
                response.read.return_value=json.dumps({'id':subject}).encode()
                self.assertEqual(hf_subject('Bearer personal-test-access'),subject)
            response.read.return_value=json.dumps({'id':'foreign-account','name':'account-a'}).encode()
            with self.assertRaises(ValueError):hf_subject('Bearer personal-test-access')
            self.assertEqual(opener.open.call_args.args[0].full_url,'https://huggingface.co/api/whoami-v2')

    def test_validation_budget_uses_same_personal_hub_credential_and_fails_closed(self):
        from unittest.mock import MagicMock
        token='Bearer fixture-personal'
        opener=MagicMock()
        response=opener.open.return_value.__enter__.return_value
        profile={'id':'account-a','type':'user','isPro':False}
        quota={'base':300,'current':120,'runs':{'remaining':1},'overquotaUsed':0}
        with patch('urllib.request.build_opener',return_value=opener) as build:
            response.read.return_value=json.dumps(profile).encode()
            self.assertEqual(hf_subject(token,require_free_account=True),'account-a')
            for change in ({'isPro':True},{'isPro':None},{'type':'org'}):
                response.read.return_value=json.dumps({**profile,**change}).encode()
                with self.assertRaises(ValueError):hf_subject(token,require_free_account=True)
            for change in ({},{'overquotaUsed':False}):
                response.read.return_value=json.dumps({**quota,**change}).encode()
                require_free_gpu_quota(token,120)
            for change in ({'current':119},{'current':301},{'current':float('nan')},{'base':150},
                    {'runs':{'remaining':0}},{'runs':{'remaining':True}},{'runs':None},
                    {'overquotaUsed':None},{'overquotaUsed':True},{'overquotaUsed':1}):
                response.read.return_value=json.dumps({**quota,**change}).encode()
                with self.assertRaises(ValueError):require_free_gpu_quota(token,120)
            for current in (150, 236.465502, 251.04, 300):
                response.read.return_value=json.dumps({**quota,'current':current}).encode()
                require_free_gpu_quota(token,120,vace_margin=True)
            for current in (0, 120, 149.999, 301):
                response.read.return_value=json.dumps({**quota,'current':current}).encode()
                with self.assertRaises(ValueError):require_free_gpu_quota(token,120,vace_margin=True)
            for value in (0,121,True,None):
                with self.assertRaises(ValueError):require_free_gpu_quota(token,value)
            request=opener.open.call_args.args[0]
            self.assertEqual(request.full_url,'https://huggingface.co/api/spaces/zero-gpu/quota')
            self.assertEqual(request.get_header('Authorization'),token)
            self.assertIsNone(build.call_args.args[0].redirect_request(None,None,None,None,None,'https://elsewhere.test/'))

    def test_quota_budget_preserves_the_limit_after_sdk_hardware_scaling(self):
        def sdk(factor):
            def cost(duration, size):
                self.assertEqual(size,'large')
                return duration.seconds * factor
            return cost
        self.assertEqual(budgeted_gpu_duration(sdk(1)),(120,120))
        self.assertEqual(budgeted_gpu_duration(sdk(1.5)),(80,120))
        self.assertEqual(budgeted_gpu_duration(sdk(1.5),5),(3,4))
        for value in (0,2,float('nan'),float('inf')):
            with self.assertRaises(ValueError):budgeted_gpu_duration(sdk(value))
        with self.assertRaises(ValueError):budgeted_gpu_duration(lambda duration,size:1.5 if duration.seconds==1 else 180)

    def test_native_quota_support_rejects_non_zerogpu_and_an_expensive_retry_default(self):
        import sys
        from types import SimpleNamespace
        zero=SimpleNamespace(default_gpu_size=lambda:None,zerogpu_mode_enabled=lambda:True)
        client=SimpleNamespace(get_duration_seconds=lambda duration,size:duration.seconds*1.5)
        with patch.dict(os.environ,{'SYSTEM':'spaces'}),patch.dict(sys.modules,{'spaces.zero':zero,'spaces.zero.client':client}):
            self.assertEqual(runtime_gpu_budget(),(80,120))
            zero.default_gpu_size=lambda:'xlarge'
            with self.assertRaises(ValueError):runtime_gpu_budget()
            zero.default_gpu_size=lambda:None
            zero.zerogpu_mode_enabled=lambda:False
            with self.assertRaises(ValueError):runtime_gpu_budget()

    def test_official_manifest_has_license_exact_recipe_and_complete_artifacts(self):
        lock=official.manifest()
        self.assertEqual(sum(f['bytes'] for f in lock['files']),34201418400)
        self.assertEqual(lock['declaredLicense'],'apache-2.0')
        self.assertEqual(lock['inferenceScheduler'], 'DPMSolverMultistepScheduler')
        self.assertEqual(lock['flowShift'], 5)
        self.assertEqual(lock['inferenceFlowShift'], 3)
        for change in [lambda d:d.update(inferencePipeline='WanPipeline'),lambda d:d.update(inferenceScheduler='UniPCMultistepScheduler'),lambda d:d.update(steps=4),lambda d:d.update(negativePrompt=''),lambda d:d.update(vaeDtype='bfloat16'),lambda d:d.update(denoiserDtype='float32'),lambda d:d.update(inferenceFlowShift=5),lambda d:d.update(flowShift=3),lambda d:d.update(inferenceSizes=[[640,640]]),lambda d:d.update(revision='main'),lambda d:d['files'][0].update(path='../escape.json'),lambda d:d['files'].append(d['files'][0])]:
            bad=copy.deepcopy(lock);change(bad)
            with tempfile.TemporaryDirectory() as directory:
                path=Path(directory)/'lock.json';path.write_text(json.dumps(bad))
                with self.assertRaises(ValueError):official.manifest(path)

    def test_alternate_sampler_uses_pinned_flow_prediction_and_no_dynamic_shift(self):
        import sys
        from types import SimpleNamespace
        from unittest.mock import Mock
        scheduler = Mock()
        with patch.dict(sys.modules, {'diffusers': SimpleNamespace(DPMSolverMultistepScheduler=scheduler)}):
            self.assertIs(official.create_inference_scheduler(), scheduler.return_value)
        scheduler.assert_called_once_with(num_train_timesteps=1000, prediction_type='flow_prediction',
            algorithm_type='dpmsolver++', solver_order=2, solver_type='midpoint', use_flow_sigmas=True,
            flow_shift=3.0, final_sigmas_type='zero', use_dynamic_shifting=False)

    def test_ti2v_inference_requires_image_support_before_allocation(self):
        from types import SimpleNamespace
        class TextOnly:
            config = SimpleNamespace(expand_timesteps=True)
            def __call__(self, prompt, **kwargs):
                raise AssertionError('No inference during validation')
        class ImagePipeline(TextOnly):
            def __call__(self, image, prompt, width, height, num_frames, num_inference_steps,
                         guidance_scale, negative_prompt, generator, output_type):
                raise AssertionError('No inference during validation')
        with self.assertRaises(ValueError):
            official.validate_image_pipeline(TextOnly())
        pipe = ImagePipeline()
        official.validate_image_pipeline(pipe)
        pipe.config = SimpleNamespace(expand_timesteps=False)
        with self.assertRaises(ValueError):
            official.validate_image_pipeline(pipe)

    def test_official_profile_is_not_silently_four_steps_or_shorter_video(self):
        args=official.parameters('The ball bounces.',640,640,12)
        self.assertEqual((args['num_frames'],args['num_inference_steps']),(121,36))
        self.assertEqual(args['guidance_scale'], 6.5)
        self.assertEqual(args['negative_prompt'], official.NEGATIVE_PROMPT)
        for source,target in [((640,640),(512,512)),((832,624),(640,480)),((624,832),(480,640))]:
            params=official.parameters('The ball bounces.',*source,12)
            self.assertEqual((params['width'],params['height']),target)
        for steps,duration in [(4,5),(8,5),(12,5),(20,5),(28,5),(36,2),(50,5),(True,5)]:
            with self.assertRaises(ValueError):official.parameters('The ball bounces.',640,640,12,steps,duration)
        with tempfile.TemporaryDirectory() as directory:
            with self.assertRaises(ValueError):official.load_pipeline(directory)
            former_recipe = Path(directory) / 'former.json'
            former_recipe.write_text(json.dumps({**official.manifest(), 'guidanceScale': 5}))
            with self.assertRaisesRegex(ValueError, 'recipe drift'):
                official.manifest(former_recipe)
        with patch.dict(os.environ,{'MODEL_ID':'unreviewed/model'}):
            with self.assertRaises(ValueError):official.load_pipeline('.')

    def test_inference_uses_locked_motion_profile_and_rejects_mismatched_frames(self):
        import sys
        from types import SimpleNamespace
        from unittest.mock import Mock
        resized = SimpleNamespace(size=(512,512))
        source = SimpleNamespace(size=(640,640), resize=Mock(return_value=resized))
        generator = Mock()
        pil = SimpleNamespace(Image=SimpleNamespace(Resampling=SimpleNamespace(LANCZOS=1)))
        torch = SimpleNamespace(Generator=Mock(return_value=generator))
        pipe = Mock(return_value=SimpleNamespace(frames=[[resized]*121]))
        with patch.dict(sys.modules, {'torch':torch,'PIL':pil}):
            self.assertEqual(len(official.infer(pipe,source,'The ball bounces.',12,36,5)),121)
            source.resize.assert_called_once_with((512,512),resample=1)
            generator.manual_seed.assert_called_once_with(12)
            self.assertIs(pipe.call_args.kwargs['image'],resized)
            self.assertEqual(pipe.call_args.kwargs['prompt'],'The ball bounces.')
            self.assertEqual(pipe.call_args.kwargs['guidance_scale'],6.5)
            self.assertEqual(pipe.call_args.kwargs['negative_prompt'],official.NEGATIVE_PROMPT)
            pipe.return_value.frames = [[source]*121]
            with self.assertRaises(ValueError):
                official.infer(pipe,source,'The ball bounces.',12,36,5)

    def test_pipeline_loads_verified_local_vae_without_rounding_its_weights(self):
        import sys
        from types import SimpleNamespace
        from unittest.mock import Mock

        dtype = SimpleNamespace(float32=object(), bfloat16=object())
        vae = SimpleNamespace(dtype=dtype.float32, enable_tiling=Mock())
        class DPMSolverMultistepScheduler:
            pass
        scheduler = DPMSolverMultistepScheduler()
        scheduler.config = SimpleNamespace(flow_shift=3.0)
        pipe = SimpleNamespace(vae=vae, scheduler=scheduler, transformer=SimpleNamespace(dtype=dtype.bfloat16), to=Mock())
        diffusers = SimpleNamespace(
            DPMSolverMultistepScheduler=Mock(return_value=scheduler),
            AutoencoderKLWan=SimpleNamespace(from_pretrained=Mock(return_value=vae)),
            WanImageToVideoPipeline=SimpleNamespace(from_pretrained=Mock(return_value=pipe)),
        )
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory)
            with patch.dict(sys.modules, {'torch':dtype,'diffusers':diffusers}), \
                    patch.object(official,'verify_directory',return_value=path), patch.object(official,'validate_image_pipeline'):
                self.assertIs(official.load_pipeline(path),pipe)
                local = dict(local_files_only=True,use_safetensors=True,low_cpu_mem_usage=True,token=False)
                diffusers.AutoencoderKLWan.from_pretrained.assert_called_once_with(
                    directory,subfolder='vae',torch_dtype=dtype.float32,**local)
                diffusers.WanImageToVideoPipeline.from_pretrained.assert_called_once_with(
                    directory,vae=vae,scheduler=scheduler,torch_dtype=dtype.bfloat16,**local)
                pipe.to.assert_called_once_with('cuda')
                vae.enable_tiling.assert_called_once()
                pipe.scheduler = object()
                with self.assertRaisesRegex(ValueError,'Inference scheduler drift'):
                    official.load_pipeline(path)
                pipe.scheduler = scheduler
                scheduler.config.flow_shift = 5.0
                with self.assertRaisesRegex(ValueError,'Inference scheduler drift'):
                    official.load_pipeline(path)
                scheduler.config.flow_shift = 3.0
                vae.dtype = dtype.bfloat16
                with self.assertRaisesRegex(ValueError,'Inference precision drift'):
                    official.load_pipeline(path)

    def test_unlisted_canonical_weights_cannot_override_the_locked_shard_index(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory);(root/'transformer').mkdir();(root/'scheduler').mkdir()
            index={'_class_name':'WanPipeline','expand_timesteps':True,'boundary_ratio':None,
                'scheduler':['diffusers','UniPCMultistepScheduler'],'text_encoder':['transformers','UMT5EncoderModel'],
                'tokenizer':['transformers','T5TokenizerFast'],'transformer':['diffusers','WanTransformer3DModel'],
                'transformer_2':[None,None],'vae':['diffusers','AutoencoderKLWan']}
            contents={'model_index.json':json.dumps(index),'scheduler/scheduler_config.json':json.dumps({'_class_name':'UniPCMultistepScheduler','flow_shift':5,
                'num_train_timesteps':1000,'prediction_type':'flow_prediction','use_flow_sigmas':True}),
                'transformer/shard.safetensors':'cpu fixture, not actual weights'}
            lock={'files':[]}
            for name,text in contents.items():
                (root/name).write_text(text);lock['files'].append({'path':name,'bytes':len(text.encode()),'sha256':hashlib.sha256(text.encode()).hexdigest()})
            self.assertEqual(official.verify_directory(root,lock),root.resolve())
            (root/'transformer/diffusion_pytorch_model.safetensors').write_text('unreviewed canonical override')
            with self.assertRaises(ValueError):official.verify_directory(root,lock)

    def test_permit_binds_subject_image_exact_prompt_seed_model_time_and_signature(self):
        token,body=permit()
        self.assertEqual(validate_permit(token,SECRET,'account-a','a'*64,'The ball bounces.',12),body['id'])
        for subject,digest,prompt,seed in [('account-b','a'*64,'The ball bounces.',12),('account-a','b'*64,'The ball bounces.',12),('account-a','a'*64,'Different action.',12),('account-a','a'*64,'The ball bounces.',13)]:
            with self.assertRaises(ValueError):validate_permit(token,SECRET,subject,digest,prompt,seed)
        for value in [token+'x',permit(expiresAt=int(time.time())-1)[0],permit(expiresAt=int(time.time())+900)[0],permit(modelRevision='b'*40)[0],permit(steps=12)[0]]:
            with self.assertRaises(ValueError):validate_permit(value,SECRET,'account-a','a'*64,'The ball bounces.',12)

    def test_durable_one_shot_fence_survives_uncertain_result_reopen_and_other_account(self):
        with tempfile.TemporaryDirectory() as directory:
            path=str(Path(directory)/'jobs.sqlite');job=str(uuid.uuid4())
            a=JobLedger(path);a.reserve(job,'account-a');a.close();b=JobLedger(path)
            with self.assertRaises(ValueError):b.reserve(job,'account-a')
            with self.assertRaises(ValueError):b.reserve(job,'account-b')
            with self.assertRaises(ValueError):b.complete(job,'account-b','foreign.mp4')
            b.complete(job,'account-a',Path(directory)/(job+'.mp4'))
            self.assertTrue(b.owns_file(Path(directory)/(job+'.mp4'),'account-a'))
            self.assertFalse(b.owns_file(Path(directory)/(job+'.mp4'),'account-b'))
            b.close()

    def test_private_media_capability_expires_and_cannot_select_a_different_job(self):
        job=str(uuid.uuid4());expires=int(time.time())+600;sig=media_capability(job,expires,SECRET)
        self.assertTrue(validate_media_capability(job,expires,sig,SECRET))
        self.assertFalse(validate_media_capability(str(uuid.uuid4()),expires,sig,SECRET))
        self.assertFalse(validate_media_capability(job,expires,sig,SECRET,now=expires+1))
        self.assertFalse(validate_media_capability('../escape',expires,sig,SECRET))

    def test_upload_boundary_prevents_remote_urls_external_files_and_deletion_targets(self):
        with tempfile.TemporaryDirectory() as directory:
            root=Path(directory)/'uploads';root.mkdir();path=root/'image.png';path.write_bytes(b'fixture')
            value={'path':str(path),'mime_type':'image/png'};self.assertEqual(input_path(value,root),path.resolve())
            for v in [{**value,'url':'http://internal/private'},{'path':str(root.parent/'private'),'mime_type':'image/png'}, {**value,'mime_type':'video/mp4'}]:
                with self.assertRaises((ValueError,FileNotFoundError)):input_path(v,root)
            self.assertTrue(path.exists())
            path.unlink();path.symlink_to(root.parent/'outside')
            with self.assertRaises(ValueError):input_path(value,root)
        for token in [None,'','hf_secret','Bearer a\r\nb']:
            with self.assertRaises(ValueError):hf_subject(token)


if __name__=='__main__':unittest.main()
