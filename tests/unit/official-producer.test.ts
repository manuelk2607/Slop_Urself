import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {officialPermit,OFFICIAL_WAN_MODEL,requireOfficialRecipe,requireControlledWan} from '../../src/ai/official-producer';
import {providerGpuSeconds,providerSteps,qualityConfig,parseProviderChain} from '../../src/ai/providers';
import {buildProviderValues,generateAiVideo} from '../../src/ai/generation';
import {testImage} from '../support/images';
import {testModerationConfig,moderationFixture} from '../support/moderation-fixture';
import {verifyWanParameters,ProviderTrustError} from '../../src/ai/provider-trust';
test('official provider is explicit, has a different recipe and cannot inherit old economy/fallback modes',()=>{
    const config={AI_PROVIDER_CHAIN:'wan22-official'};
    assert.equal(providerSteps('wan22-official'),12);assert.equal(providerGpuSeconds('wan22-official',config),120);
    assert.equal(providerGpuSeconds('wan22-official',{...config,LTX_DURATION:'8'}),Infinity);
    assert.deepEqual(parseProviderChain('wan22-official'),['wan22-official']);
    for(const q of ['auto','quality','economy'] as const)assert.equal(qualityConfig(config,q).AI_PROVIDER_CHAIN,'wan22-official');
    const lock=JSON.parse(readFileSync('wan-service/official-model-lock.json','utf8'));
    assert.deepEqual(OFFICIAL_WAN_MODEL,{id:lock.id,revision:lock.revision});
    assert.throws(()=>requireOfficialRecipe({}));
    assert.throws(()=>requireOfficialRecipe({WAN_MODEL_ID:lock.id,WAN_MODEL_REVISION:'main',WAN_PRODUCER_SECRET:'a'.repeat(32)}));
    const values=buildProviderValues('wan22-official','The ball bounces.',null,config);
    assert.deepEqual(Object.keys(values),['input_image','prompt','seed','steps','duration_seconds','permit']);
    assert.equal(values.steps,lock.steps);assert.equal(values.duration_seconds,5);
    const parameters = Object.keys(values).map(parameter_name => ({ parameter_name }));
    assert.doesNotThrow(() => verifyWanParameters(parameters, values));
    for (const omitted of ['seed', 'permit']) {
        assert.throws(() => verifyWanParameters(parameters.filter(p => p.parameter_name !== omitted), values), ProviderTrustError);
    }
});
test('actual Worker-compatible permit verifies in Python and is bound to personal identity and exact input',async()=>{
    const key='isolated-cross-runtime-fixture-secret-at-least-32',image=new Uint8Array([1,2,3]);
    const token=await officialPermit(key,'account-a',image,'The ball bounces.',12);
    // Credentials are synthetic. No network, model loading or GPU invocation.
    const result=execFileSync('python3',['-c',`import sys,json,hashlib;sys.path.insert(0,'wan-service');from jobs import validate_permit;d=json.loads(sys.stdin.read());print(validate_permit(d['token'],d['secret'],'account-a',hashlib.sha256(bytes([1,2,3])).hexdigest(),'The ball bounces.',12))`],{input:JSON.stringify({token,secret:key}),encoding:'utf8'}).trim();
    assert.match(result,/^[a-f0-9-]{36}$/);
    const payload=JSON.parse(Buffer.from(token.split('.')[0],'base64url').toString());assert.equal(payload.subject,'account-a');assert.equal(payload.steps,12);
    await assert.rejects(officialPermit('short','account-a',image,'benign',12));
    assert.notEqual(token,await officialPermit(key,'account-b',image,'The ball bounces.',12));
});
test('official recipe refuses a mixed chain before quota, upload or a generation request',async()=>{
    const original=globalThis.fetch;let external=0;
    globalThis.fetch=async(input,init)=>{const fixture=moderationFixture(input,init);if(fixture)return fixture;external++;throw new Error('No external calls permitted');};
    try{
        await assert.rejects(generateAiVideo(`data:image/png;base64,${testImage(640,640).toString('base64')}`,'The ball bounces.',{
            ...testModerationConfig,AI_PROVIDER:'wan22-official',AI_PROVIDER_CHAIN:'wan22-official,wan22',WAN_SPACE_ID:'fixture/official',WAN_SPACE_REVISION:'a'.repeat(40),
            WAN_MODEL_ID:OFFICIAL_WAN_MODEL.id,WAN_MODEL_REVISION:OFFICIAL_WAN_MODEL.revision,WAN_PRODUCER_SECRET:'a'.repeat(32),HF_TOKEN:'fixture-personal-token'}));
        assert.equal(external,0);
    }finally{globalThis.fetch=original;}
});
test('a configured Wan checkpoint is insufficient without an explicitly controlled Space and exclusive official chain', () => {
    const config = { AI_PROVIDER_CHAIN: 'wan22-official', WAN_SPACE_ID: 'Manuel2607/SlopUrself-Wan22-GPU-Test',
        WAN_SPACE_REVISION: 'a'.repeat(40), WAN_MODEL_ID: OFFICIAL_WAN_MODEL.id, WAN_MODEL_REVISION: OFFICIAL_WAN_MODEL.revision,
        WAN_PRODUCER_SECRET: 'isolated-controlled-space-test-secret' };
    assert.equal(requireControlledWan(config), 'https://manuel2607-slopurself-wan22-gpu-test.hf.space');
    for (const change of [{ WAN_SPACE_ID: 'someone/Wan' }, { AI_PROVIDER_CHAIN: 'wan22-official,wan22' },
        { AI_PROVIDER_CHAIN: 'wan22-fast' }, { AI_PROVIDER_CHAIN: undefined }, { WAN_SPACE_REVISION: 'main' }]) {
        assert.throws(() => requireControlledWan({ ...config, ...change }));
    }
});

test('official generation without a test campaign rechecks the free account after upload before queueing', async t => {
    const config = { ...testModerationConfig, AI_PROVIDER: 'wan22-official', AI_PROVIDER_CHAIN: 'wan22-official',
        WAN_SPACE_ID: 'Manuel2607/SlopUrself-Wan22-GPU-Test', WAN_SPACE_REVISION: 'a'.repeat(40),
        WAN_MODEL_ID: OFFICIAL_WAN_MODEL.id, WAN_MODEL_REVISION: OFFICIAL_WAN_MODEL.revision,
        WAN_PRODUCER_SECRET: 'isolated-controlled-space-test-secret', HF_TOKEN: 'personal-fixture' };
    const image = 'data:image/png;base64,' + testImage(640,640).toString('base64');
    const host = requireControlledWan(config);
    let mode = '', uploads = 0, joins = 0, reads = 0, identities = 0;
    t.mock.method(globalThis, 'fetch', async (input: string, init?: RequestInit) => {
        const fixture = moderationFixture(input, init);
        if (fixture) return fixture;
        const path = new URL(input).pathname;
        if (path === '/api/whoami-v2') {
            identities++;
            return Response.json({ id: uploads && mode === 'switch' ? 'other' : 'author', type: 'user', isPro: mode === 'paid' });
        }
        if (path === '/api/spaces/zero-gpu/quota') {
            reads++;
            return Response.json({ base: 300, current: uploads && mode === 'spent' ? 119 : 300,
                resetsAt: null, runs: { remaining: 1 }, overquotaUsed: mode === 'over' ? 1 : 0 });
        }
        if (path.startsWith('/api/spaces/')) return Response.json({ host, sha: config.WAN_SPACE_REVISION, runtime: { sha: config.WAN_SPACE_REVISION } });
        if (path === '/gradio_api/info') return Response.json({ named_endpoints: { '/generate_video': {
            parameters: ['input_image', 'prompt', 'seed', 'steps', 'duration_seconds', 'permit'].map(parameter_name => ({ parameter_name, type: {} })) } } });
        if (path === '/config') return Response.json({ dependencies: [{ id: 1, api_name: 'generate_video' }], slop_model: OFFICIAL_WAN_MODEL });
        if (path === '/identity') return Response.json({ personalIdentityVerified:true, proxySubjectMatches:true,
            proxyClaimKeys:['sub'], billingVerified:false, gpuCalls:0 });
        if (path === '/gradio_api/upload') { uploads++; return Response.json(['/tmp/fixture.png']); }
        if (path === '/gradio_api/queue/join') joins++;
        throw new Error('Unexpected request');
    });
    for (mode of ['paid','over','switch','spent']) {
        uploads = reads = identities = 0;
        await assert.rejects(generateAiVideo(image, 'The ball bounces.', config));
        assert.equal(joins, 0);
        assert.equal(uploads, ['switch','spent'].includes(mode) ? 1 : 0, mode);
        assert.equal(identities, uploads + 1);
        assert.equal(reads, mode === 'paid' ? 0 : mode === 'spent' ? 2 : 1);
    }
});
