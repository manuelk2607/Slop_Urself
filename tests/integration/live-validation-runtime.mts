import { VACE } from '../../src/ai/vace-comparison';
import assert from 'node:assert/strict';
import { createHash, createHmac } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { build } from 'esbuild';
import { Miniflare, Response } from 'miniflare';
import { OFFICIAL_WAN_STEPS } from '../../src/ai/providers';
import { buildVideoPrompt } from '../../src/shared/video-prompt';
import { DPM_BALL_APPROVAL, GUIDANCE_BALL_APPROVAL, LOW_FLOW_PAIR_APPROVAL, FLOOR_BALL_APPROVAL, FLOOR_BALL_FILE_SHA256, SINGLE_BALL_APPROVAL, VALIDATION_PRODUCER_REVISION, validationJobs, validationProducerRevision, type ValidationCampaign } from '../../src/security/live-validation';

const guidanceBall = process.argv.includes('--guidance-ball');
const dpmBall = process.argv.includes('--dpm-ball');
const lowFlowPair = process.argv.includes('--low-flow-pair');
const floorImagePath = process.argv.find(arg => arg.startsWith('--floor-ball='))?.slice('--floor-ball='.length);
const vace = process.argv.includes('--vace');
if (vace && !floorImagePath) throw Error('VACE requires the reviewed floor-ball input');
const singleBall = Boolean(floorImagePath) || guidanceBall || dpmBall || process.argv.includes('--single-ball');
const accountA = crypto.randomUUID(), accountB = crypto.randomUUID(), jobA = crypto.randomUUID(), jobB = crypto.randomUUID();
const campaign: ValidationCampaign = { id: crypto.randomUUID(), room: 'approved-pair', approvedAt: Date.now(), expiresAt: Date.now() + 3600_000,
    operatorApproval: vace ? VACE.approval : floorImagePath ? FLOOR_BALL_APPROVAL : lowFlowPair ? LOW_FLOW_PAIR_APPROVAL : dpmBall ? DPM_BALL_APPROVAL : guidanceBall ? GUIDANCE_BALL_APPROVAL : singleBall ? SINGLE_BALL_APPROVAL : 'fixed-pair-approved-2026-11-02',
    members: [{ accountId: accountA, subject: 'fixture-a' }, { accountId: accountB, subject: 'fixture-b' }],
    moderatorUrl: 'https://isolated-fixture.z1.trycloudflare.com/jobs/validate', moderatorVersion: 'a'.repeat(64) };
const images = await Promise.all(['ball', 'cube'].map(async name => `data:image/png;base64,${(await readFile(`tests/fixtures/live-validation/${name}.png`)).toString('base64')}`));
if (floorImagePath) {
    const bytes = await readFile(floorImagePath);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), FLOOR_BALL_FILE_SHA256);
    images[0] = `data:image/png;base64,${bytes.toString('base64')}`;
}
const secret = 'workerd-only-live-validation-fixture-key-at-least-32';
const contents = `
import worker, {ServiceDurableObject} from './src/server/cloudflare/worker';
import {AiPendingError,generateAiVideo,resumeAiVideo} from './src/ai/generation';
import {validationConfig,ValidationLedger,parseValidationCampaign,VALIDATION_PAIR,validationJobs,digest} from './src/security/live-validation';
import {buildVideoPrompt} from './src/shared/video-prompt';
import {normalizeImage} from './src/security/images';
const images=${JSON.stringify(images)}, jobs=${JSON.stringify([jobA, jobB])};
export class TestServices extends ServiceDurableObject {
 constructor(state,env){super(state,env);this.testState=state;this.testEnv=env;}
 async fetch(request){
  if(new URL(request.url).pathname==='/seed'){
   const c=parseValidationCampaign(this.testEnv.LIVE_VALIDATION_CAMPAIGN),ledger=new ValidationLedger(this.testState.storage,c);
   for(const [i, fixture] of validationJobs(c).entries())await ledger.admit({roomCode:'TEST',jobId:jobs[i],...c.members[i],pixelSha256:fixture.pixelSha256,
     imageSha256:await digest(Uint8Array.from(atob((await normalizeImage(images[i])).split(',')[1]),x=>x.charCodeAt(0))),promptSha256:await digest(buildVideoPrompt(fixture.prompt)),seed:fixture.seed});
   // Exercise the real service guard and reservation accounting. Only the
   // already sealed credential lookup is replaced by a synthetic identity.
   const owners=validationJobs(c).map((m,i)=>({...m,id:m.accountId,hfConnectionId:'fixture-'+i}));
   const expiresAt=Date.now()+3600000;
   await this.testState.storage.put('quota-plan:TEST',{owners,expiresAt,jobs:Object.fromEntries(owners.map((o,i)=>[jobs[i],o.id]))});
   for(const [i,o] of owners.entries())await this.testState.storage.put('hf-budget:'+o.subject+':reservations',{
    ['TEST:'+o.id]:{rounds:1,active:1,reset:null,expiresAt,gpuSecondsPerVideo:120,activeJobs:{[jobs[i]]:120}}
   });
   return Response.json({seeded:true});
  }
  this.hf.jobCredential=async id=>{
   const i=jobs.indexOf(id);
   if(i<0)throw Error('Missing fixture');
   return {...parseValidationCampaign(this.testEnv.LIVE_VALIDATION_CAMPAIGN).members[i],token:'personal-fixture-'+(i?'b':'a')};
  };
  return super.fetch(request);
 }
}
export default {async fetch(request,env){
 const path=new URL(request.url).pathname;
 if(path==='/seed')return env.SERVICES.get(env.SERVICES.idFromName('global')).fetch(new Request('https://internal/seed'));
 if(path.startsWith('/run/')){
  const index=path.endsWith('b')?1:0,c=parseValidationCampaign(env.LIVE_VALIDATION_CAMPAIGN);
  const config={...validationConfig(env,'TEST',{id:jobs[index],accountId:c.members[index].accountId},c.members),HF_TOKEN:'personal-fixture-'+(index?'b':'a')};
  let checkpoint;
  const lifecycle={ resultTimeoutMs:1000, saveJob:async job=>{checkpoint=structuredClone(job);} };
  try{
   const prompt=path.endsWith('/old-a') ? VALIDATION_PAIR[0].prompt : (validationJobs(c)[index] || VALIDATION_PAIR[index]).prompt;
   const url=await generateAiVideo(images[index],prompt,config,()=>{},async seconds=>{
    const attempt=async value=>env.SERVICES.get(env.SERVICES.idFromName('global')).fetch(new Request('https://internal/quota/attempt',{
     method:'POST',body:JSON.stringify({code:'TEST',seconds:value,jobId:jobs[index]})
    }));
    const wrong=await attempt(${vace ? 120 : 300});
    if(wrong.ok || (await wrong.json()).error!=='Nicht genehmigtes GPU-Budget.')throw Error('Wrong budget guard');
    if(!(await attempt(path==='/run/refuse-a' ? 0 : seconds)).ok)throw Error('Valid budget rejected');
   },lifecycle).catch(error=>{
    if(index!==1 || !(error instanceof AiPendingError) || checkpoint?.status!=='submitting')throw error;
    return resumeAiVideo(checkpoint,config,undefined,lifecycle);
   });
   return Response.json({url,eventId:checkpoint?.eventId});
  }
  catch(error){return Response.json({rejected:true,code:error.code},{status:409});}
 }
 return worker.fetch(request,env);
}};`;
const bundle = await build({ stdin: { contents, resolveDir: process.cwd(), sourcefile: 'live-validation-runtime.ts' }, bundle: true, write: false, format: 'esm', platform: 'browser' });
const binding = { AI_PROVIDER: 'wan22', AI_GENERATION_RELEASE: 'bounded-validation', LIVE_VALIDATION_CAMPAIGN: JSON.stringify(campaign),
    LIVE_VALIDATION_MODERATION_SECRET: secret, WAN_PRODUCER_SECRET: secret, AUTH_COOKIE_SECRET: secret };
let runtime: Miniflare;
let mode: 'partial-budget' | 'normal' | 'evaluation' | 'drift' | 'index-lag' | 'quota-spent-during-upload' | 'paid-plan' | 'proxy-unbound' | 'gateway-lost-before-claim' = 'evaluation';
const producerRevision = validationProducerRevision(campaign);
const retiredProducerRevision = lowFlowPair || floorImagePath ? '33ab07b4fc6f975a94a84c65ad0570966347bd16' : dpmBall ? '5ead193aa761252e012c2ce3d0e76bb10dacacaf' : guidanceBall ? VALIDATION_PRODUCER_REVISION : 'edb01d861a8c4fd58522651d7429b861579fd937';
const allocations: string[] = [], joins: string[] = [];
let uploaded = false;
const queued = new Map<string, string>();
runtime = new Miniflare({ logRequests: false, telemetry: { enabled: false }, workers: [{ config: {
    name: 'bounded-generation-test', compatibilityDate: '2026-10-03', manifest: { mainModule: 'worker.js', modules: { 'worker.js': { type: 'esm', contents: bundle.outputFiles[0].text } } },
    exports: { TestServices: { type: 'durable-object', storage: 'sqlite' } },
    env: { ...Object.fromEntries(Object.entries(binding).map(([k, value]) => [k, { type: 'text' as const, value }])), SERVICES: { type: 'durable-object', worker: 'bounded-generation-test', exportName: 'TestServices' } }
}, dev: { outboundService: { type: 'fetcher', handler: async request => {
    const url = new URL(request.url);
    if (url.hostname === 'isolated-fixture.z1.trycloudflare.com') {
        assert.equal(request.headers.get('authorization'), `Bearer ${secret}`); assert.equal(request.headers.get('x-live-validation'), campaign.id);
        if (url.pathname === '/health') {
            assert.equal(request.method, 'GET');
            if (mode === 'gateway-lost-before-claim') return new Response('Tunnel offline', { status: 530 });
            return Response.json({ scopedReady: true, validationScope: campaign.id, modelVersion: campaign.moderatorVersion, qualifiedForGeneralUse: false });
        }
        assert.equal(url.pathname, '/jobs/validate');
        return Response.json({ decision: 'allow', decodeComplete: true, digest: request.headers.get('x-content-sha256'), modelVersion: campaign.moderatorVersion,
            policyVersion: 'slop-content-2026-10-25-v1', validationScope: campaign.id, ...(mode === 'evaluation' ? { evaluationOnly: true } : {}) });
    }
    assert.ok(['huggingface.co', 'manuel2607-slopurself-wan22-validated.hf.space'].includes(url.hostname));
    const isHub = url.hostname === 'huggingface.co';
    const replica = '/--replicas/wan-fixture';
    const path = url.pathname.startsWith(replica + '/') ? url.pathname.slice(replica.length) : url.pathname;
    const authorization = request.headers.get(isHub ? 'authorization' : 'x-hf-authorization');
    assert.ok(authorization === 'Bearer personal-fixture-a' || authorization === 'Bearer personal-fixture-b');
    const needsApplicationCredential = ['/identity', '/gradio_api/upload', '/gradio_api/queue/join'].includes(path);
    if (isHub) assert.equal(request.headers.get('x-hf-authorization'), null);
    else assert.equal(request.headers.get('authorization'), needsApplicationCredential ? authorization : null);
    assert.equal(request.headers.get('x-slop-hf-authorization'), needsApplicationCredential ? authorization : null);
    if (needsApplicationCredential) assert.ok(url.pathname.startsWith(replica + '/'));
    const subject = authorization!.endsWith('-a') ? 'fixture-a' : 'fixture-b';
    const grant = request.headers.get('x-slop-wan-transport');
    if (path === '/gradio_api/upload' || path === '/gradio_api/queue/join') {
        const [scope, id, expiry, signature] = grant?.split('.') || [];
        assert.equal(scope, campaign.id);
        assert.equal(id, subject === 'fixture-a' ? jobA : jobB);
        assert.ok(Number(expiry) * 1000 > Date.now());
        const fingerprint = createHash('sha256').update(authorization!).digest('hex');
        assert.equal(signature, createHmac('sha256', secret).update(`wan-validation-transport-v1:${scope}.${id}.${expiry}.${subject}.${fingerprint}`).digest('hex'));
    } else assert.equal(grant, null);
    if (url.pathname === '/api/whoami-v2') return Response.json({ id: subject, type: 'user', isPro: mode === 'paid-plan' });
    if (url.pathname === '/api/spaces/zero-gpu/quota') return Response.json({
        base: 300, current: mode === 'partial-budget' || (mode === 'quota-spent-during-upload' && uploaded) ? (vace ? 149.999 : 119) : (vace ? 150 : 300), resetsAt: null, overquotaUsed: 0, runs: { remaining: 8 }
    });
    if (url.pathname.endsWith('/refs')) return Response.json({ branches: [{ name: 'main', ref: 'refs/heads/main', targetCommit: mode === 'drift' ? retiredProducerRevision : producerRevision }] });
    if (url.hostname === 'huggingface.co') return Response.json({
        host: 'https://manuel2607-slopurself-wan22-validated.hf.space',
        sha: mode === 'normal' || mode === 'evaluation' ? producerRevision : retiredProducerRevision,
        runtime: { sha: mode === 'drift' ? retiredProducerRevision : producerRevision }
    });
    if (path === '/gradio_api/info') return Response.json({ named_endpoints: { '/generate_video': { parameters: ['input_image', 'prompt', 'seed', 'steps', 'duration_seconds', 'permit'].map(parameter_name => ({ parameter_name, type: {} })) } } }, { headers: { 'x-proxied-replica': 'wan-fixture' } });
    if (path === '/config') return Response.json({ dependencies: [{ id: 0, api_name: 'generate_video' }], slop_model: vace ? {id:VACE.id, revision:VACE.revision} : { id: 'Wan-AI/Wan2.2-TI2V-5B-Diffusers', revision: 'b8fff7315c768468a5333511427288870b2e9635' } });
    if (path === '/identity') return Response.json({ personalIdentityVerified: true, proxySubjectMatches: false,
        testTransportVerified: mode !== 'proxy-unbound', proxyClaimKeys: ['user'], billingVerified: false, gpuCalls: 0 });
    if (path === '/gradio_api/upload') { uploaded = true; return Response.json(['/tmp/fixture/input.png']); }
    if (path === '/gradio_api/queue/join') {
        const body = await request.json() as { data: unknown[]; session_hash: string }; joins.push(subject);
        assert.deepEqual(body.data[0], { path: '/tmp/fixture/input.png', orig_name: 'input.png', mime_type: 'image/png' });
        assert.equal(body.data[1], buildVideoPrompt(validationJobs(campaign).find(fixture => fixture.subject === subject)!.prompt));
        assert.equal(body.data[2], subject === 'fixture-a' ? 1 : 2); assert.equal(body.data[3], vace ? VACE.steps : OFFICIAL_WAN_STEPS); assert.equal(body.data[4], 5);
        const claim = await runtime.dispatchFetch('https://game.test/api/producer/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ permit: body.data[5] }) });
        if (claim.status !== 201) return Response.json({}, { status: 503 });
        allocations.push(subject); queued.set(body.session_hash, subject);
        if (mode === 'index-lag') return new Response(null, { status: 408 });
        return Response.json({ event_id: `event-${subject}` });
    }
    if (path === '/gradio_api/queue/data') {
        assert.equal(request.method, 'GET');
        assert.equal(queued.get(url.searchParams.get('session_hash')!), subject);
        return new Response('data: ' + JSON.stringify({ msg: 'process_completed', event_id: `event-${subject}`, success: true, output: { data: [{ url: 'https://manuel2607-slopurself-wan22-validated.hf.space/private-videos/fixture.mp4' }] } }) + '\n\n', { headers: { 'content-type': 'text/event-stream' } });
    }
    throw Error('Unexpected simulated outbound path');
} } } }] });
try {
    assert.equal((await runtime.dispatchFetch('https://game.test/seed')).status, 200);
    assert.equal((await runtime.dispatchFetch('https://game.test/run/a')).status, 409); assert.equal(joins.length, 0);
    mode = 'drift'; assert.equal((await runtime.dispatchFetch('https://game.test/run/a')).status, 409); assert.equal(joins.length, 0);
    mode = 'proxy-unbound'; uploaded = false;
    assert.equal((await runtime.dispatchFetch('https://game.test/run/a')).status, 409);
    assert.equal(uploaded, false, 'Never send image bytes when the producer cannot bind the caller');
    assert.equal(joins.length, 0);
    mode = 'paid-plan'; assert.equal((await runtime.dispatchFetch('https://game.test/run/a')).status, 409); assert.equal(joins.length, 0);
    if (vace) {
        mode = 'normal'; uploaded = false;
        const denied = await runtime.dispatchFetch('https://game.test/run/refuse-a');
        assert.equal(denied.status, 409);
        assert.equal((await denied.json() as { code: string }).code, 'provider_preflight');
        assert.equal(uploaded, false);
        assert.equal(joins.length, 0);
        mode = 'partial-budget'; uploaded = false;
        assert.equal((await runtime.dispatchFetch('https://game.test/run/a')).status, 409);
        assert.equal(uploaded, false, 'Require reservation plus buffer before sending a VACE image');
        assert.equal(joins.length, 0);
    }
    mode = 'quota-spent-during-upload'; uploaded = false;
    assert.equal((await runtime.dispatchFetch('https://game.test/run/a')).status, 409);
    assert.equal(uploaded, true); assert.equal(joins.length, 0, 'Recheck the free budget before the GPU queue');
    mode = 'gateway-lost-before-claim';
    assert.equal((await runtime.dispatchFetch('https://game.test/run/a')).status, 409);
    assert.deepEqual(joins, ['fixture-a']);
    assert.deepEqual(allocations, [], 'An outage after input moderation cannot allocate a GPU');
    joins.length = 0;
    if (lowFlowPair) {
        mode = 'normal'; assert.equal((await runtime.dispatchFetch('https://game.test/run/old-a')).status, 409);
        assert.deepEqual(joins, [], 'The older ball prompt must not reach the queue on the new recipe');
    }
    mode = 'normal'; assert.equal((await runtime.dispatchFetch('https://game.test/run/a')).status, 200);
    if (singleBall) {
        assert.equal((await runtime.dispatchFetch('https://game.test/run/old-a')).status, 409);
        assert.equal((await runtime.dispatchFetch('https://game.test/run/b')).status, 409);
        assert.deepEqual(joins, ['fixture-a']);
        assert.deepEqual(allocations, ['fixture-a']);
        console.info('PASS: only the revised ball prompt and its assigned account reached the simulated GPU queue.');
    } else {
        mode = 'index-lag';
        const recovered = await runtime.dispatchFetch('https://game.test/run/b');
        assert.equal(recovered.status, 200);
        assert.equal((await recovered.json() as { eventId: string }).eventId, 'event-fixture-b');
        assert.deepEqual(joins, ['fixture-a', 'fixture-b'], 'A lost response must not call queue/join again');
        assert.deepEqual(allocations, ['fixture-a', 'fixture-b']);
        assert.equal((await runtime.dispatchFetch('https://game.test/run/a')).status, 409);
        assert.deepEqual(allocations, ['fixture-a', 'fixture-b'], 'A replay can never allocate again, even with a newly signed permit');
    }
    const config = await (await runtime.dispatchFetch('https://game.test/api/config')).json() as { generationBlocked: boolean };
    assert.equal(config.generationBlocked, true);
    console.info('PASS: workerd binds personal credentials, exact inputs, model pins and durable claims. Providers simulated, zero GPU calls.');
} finally { await runtime.dispose(); }
