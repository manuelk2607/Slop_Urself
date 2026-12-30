import { StoredModerationJournal } from '../../src/security/moderation-journal';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';
import { DPM_BALL_APPROVAL, GUIDANCE_BALL_APPROVAL, LOW_FLOW_PAIR_APPROVAL, FLOOR_BALL, FLOOR_BALL_APPROVAL, SINGLE_BALL, SINGLE_BALL_APPROVAL, VALIDATION_PAIR, parseValidationCampaign, validationConfig, validationScope, validationInput, validationJobs, ValidationLedger, digest, type ValidationCampaign } from '../../src/security/live-validation';
import { VALIDATION_PRODUCER_REVISION } from '../../src/security/live-validation';
import { HfConnections } from '../../src/auth/huggingface';
import { ArchiveReservations } from '../../src/storage/reservations';
import { archiveVideo } from '../../src/storage/archive';
import { generationSafetyReady, blockedGenerationCapacity, moderateOutput, type ModerationConfig } from '../../src/security/moderation';
import { officialPermit } from '../../src/ai/official-producer';
import { verifyProducerPermit, producerClaimResponse } from '../../src/security/producer-claims';
import worker, { ServiceDurableObject } from '../../src/server/cloudflare/worker';
import { buildVideoPrompt } from '../../src/shared/video-prompt';
const secret = 'isolated-validation-fixture-secret-only-at-least-32';
const campaign = (): ValidationCampaign => ({ id: crypto.randomUUID(), room: 'TEST', approvedAt: Date.now(), expiresAt: Date.now() + 3600_000,
    operatorApproval: 'fixed-pair-approved-2026-11-02', moderatorUrl: 'https://isolated-fixture.trycloudflare.com/jobs/validate', moderatorVersion: 'a'.repeat(64),
    members: [{ accountId: crypto.randomUUID(), subject: 'fixture-a' }, { accountId: crypto.randomUUID(), subject: 'fixture-b' }] });
const env = (c: ValidationCampaign): ModerationConfig & { WAN_PRODUCER_SECRET: string } => ({ AI_PROVIDER: 'wan22',
    AI_GENERATION_RELEASE: 'bounded-validation', LIVE_VALIDATION_CAMPAIGN: JSON.stringify(c),
    MODERATION_SECRET: 'distinct-production-credential-for-isolation-test', LIVE_VALIDATION_MODERATION_SECRET: secret, WAN_PRODUCER_SECRET: secret });
const store = () => { const data = new Map<string, unknown>(); return { data, get: async <T>(k: string) => structuredClone(data.get(k)) as T | undefined, put: async (k: string, v: unknown) => { data.set(k, structuredClone(v)); } }; };
test('only the exact server-configured room receives an expiring branded scope; the public release stays blocked', () => {
    const c = campaign(), base = env(c), scoped = validationConfig(base, 'TEST');
    assert.equal(scoped.AI_GENERATION_RELEASE, 'bounded-validation'); assert.ok(validationScope(scoped));
    assert.doesNotThrow(() => generationSafetyReady(scoped));
    assert.equal(scoped.MODERATION_SECRET, secret);
    const noTestSecret = validationConfig({ ...base, LIVE_VALIDATION_MODERATION_SECRET: undefined }, 'TEST');
    assert.equal(noTestSecret.MODERATION_SECRET, undefined);
    assert.throws(() => generationSafetyReady(noTestSecret));
    assert.throws(() => generationSafetyReady(base));
    const production = { ...base, AI_GENERATION_RELEASE: 'blocked' };
    assert.equal(validationConfig(production, c.room), production, 'Ordinary deployments ignore even a valid retained campaign secret');
    assert.notEqual(production.MODERATION_SECRET, secret);
    assert.throws(() => generationSafetyReady(production));
    assert.throws(() => generationSafetyReady({ ...base, liveValidation: { campaign: c } }));
    assert.equal(validationConfig(base, 'NOPE'), base);
    assert.equal(blockedGenerationCapacity(base, 2)?.aiRoundLimit, 0);
    assert.equal(validationScope(scoped, c.expiresAt), undefined);
    for (const change of [{ members: [c.members[0], c.members[0]] }, { expiresAt: Date.now() - 1 }, { expiresAt: c.approvedAt + 7 * 3600_000 },
        { operatorApproval: 'not-reviewed' }, { moderatorUrl: 'https://evil.test/jobs/validate' }, { moderatorUrl: c.moderatorUrl + '?token=bad' }])
        assert.equal(parseValidationCampaign(JSON.stringify({ ...c, ...change })), undefined);
});
test('accepts Cloudflare Quick Tunnels in the observed zone and rejects other destinations', () => {
    const c = campaign();
    const target = 'https://isolated-fixture.z1.trycloudflare.com/jobs/validate';
    const parse = (moderatorUrl: string) => parseValidationCampaign(JSON.stringify({ ...c, moderatorUrl }));
    assert.equal(parse(target)?.moderatorUrl, target);
    for (const invalid of [target.replace('.z1.', '.z2.'), target.replace('.z1.', '.preview.z1.'),
        target.replace('trycloudflare.com', 'trycloudflare.com.example.org'), target.replace('https:', 'http:'),
        target.replace('/jobs/validate', ':444/jobs/validate'), target.replace('/jobs/validate', '/health'),
        target.replace('https://', 'https://operator@'), target + '#section']) {
        assert.equal(parse(invalid), undefined, invalid);
    }
});
test('the exact decoded synthetic pixels, submitted prompt and profile are independently bound', async () => {
    const c = campaign(), config = validationConfig(env(c), c.room);
    const a = `data:image/png;base64,${(await readFile('tests/fixtures/live-validation/ball.png')).toString('base64')}`;
    const b = `data:image/png;base64,${(await readFile('tests/fixtures/live-validation/cube.png')).toString('base64')}`;
    assert.equal((await validationInput(config, c.members[0].accountId, a, VALIDATION_PAIR[0].prompt))?.seed, 1);
    await assert.rejects(validationInput(config, c.members[0].accountId, b, VALIDATION_PAIR[0].prompt));
    await assert.rejects(validationInput(config, c.members[1].accountId, a, VALIDATION_PAIR[0].prompt));
    await assert.rejects(validationInput(config, c.members[0].accountId, a, 'A different animation.'));
    await assert.rejects(validationInput(config, crypto.randomUUID(), a, VALIDATION_PAIR[0].prompt));
    const pixels = await sharp(await readFile('tests/fixtures/live-validation/ball.png')).ensureAlpha().raw().toBuffer();
    const reshaped = await sharp(pixels, { raw: { width: 512, height: 800, channels: 4 } }).png().toBuffer();
    await assert.rejects(validationInput(config, c.members[0].accountId, `data:image/png;base64,${reshaped.toString('base64')}`, VALIDATION_PAIR[0].prompt));
});
test('the permanent two-slot fence survives recreation, permit expiry and a new job UUID', async () => {
    const c = campaign(), storage = store(), ledger = new ValidationLedger(storage, c);
    const value = { jobId: crypto.randomUUID(), ...c.members[0], pixelSha256: VALIDATION_PAIR[0].pixelSha256,
        imageSha256: 'b'.repeat(64), promptSha256: await digest(buildVideoPrompt(VALIDATION_PAIR[0].prompt)), seed: 1 };
    await ledger.admit(value); await ledger.admit(value);
    await assert.rejects(ledger.admit({ ...value, jobId: crypto.randomUUID() }));
    await assert.rejects(ledger.admit({ ...value, subject: c.members[1].subject }));
    await assert.rejects(ledger.admit({ ...value, pixelSha256: 'f'.repeat(64) }));
    const rotated: ValidationCampaign = { ...c, members: [{ ...c.members[0], accountId: crypto.randomUUID() }, c.members[1]] };
    await assert.rejects(new ValidationLedger(storage, rotated).admit({ ...value, accountId: rotated.members[0].accountId, jobId: crypto.randomUUID() }));
    const claim = { id: value.jobId, subject: value.subject, imageSha256: value.imageSha256, promptSha256: value.promptSha256, seed: value.seed };
    await assert.rejects(ledger.claim({ ...claim, imageSha256: 'c'.repeat(64) }));
    await ledger.claim(claim);
    await assert.rejects(new ValidationLedger(storage, c).claim(claim));
    assert.equal((await ledger.context(value.jobId)).claimed, true);
    assert.doesNotMatch(JSON.stringify([...storage.data]), /Bearer|base64|yellow|hf_/);
});
test('the two personal jobs must be admitted in the same automatically selected room', async () => {
    const c: ValidationCampaign = { ...campaign(), room: 'approved-pair' };
    const storage = store(), ledger = new ValidationLedger(storage, c);
    const [first, second] = await Promise.all(validationJobs(c).map(async job => ({
        accountId: job.accountId, subject: job.subject, jobId: crypto.randomUUID(), roomCode: 'AB12',
        pixelSha256: job.pixelSha256, promptSha256: await digest(buildVideoPrompt(job.prompt)),
        seed: job.seed, imageSha256: 'b'.repeat(64),
    })));
    await ledger.admit(first);
    const restarted = new ValidationLedger(storage, c);
    await assert.rejects(restarted.admit({ ...second, roomCode: 'CD34' }), /selben Prüfraum/);
    assert.equal((await restarted.entries()).length, 1);
    await restarted.admit(second);
    assert.equal((await restarted.entries()).length, 2);
    assert.equal((await restarted.context(second.jobId, 'AB12')).accountId, second.accountId);
    await assert.rejects(restarted.context(second.jobId, 'CD34'));
});
test('the revised ball approval permits only its precise prompt and one job by the first account', async () => {
    const c = { ...campaign(), room: 'approved-pair', operatorApproval: SINGLE_BALL_APPROVAL } as const;
    const [creator, viewer] = c.members;
    const config = validationConfig(env(c), 'AB12', undefined, [creator, viewer]);
    const ball = `data:image/png;base64,${(await readFile('tests/fixtures/live-validation/ball.png')).toString('base64')}`;
    const cube = `data:image/png;base64,${(await readFile('tests/fixtures/live-validation/cube.png')).toString('base64')}`;
    assert.ok(validationScope(config));
    assert.equal((await validationInput(config, creator.accountId, ball, SINGLE_BALL.prompt))?.seed, 1);
    await assert.rejects(validationInput(config, creator.accountId, ball, VALIDATION_PAIR[0].prompt));
    await assert.rejects(validationInput(config, viewer.accountId, cube, VALIDATION_PAIR[1].prompt));
    await assert.rejects(validationInput(config, viewer.accountId, ball, SINGLE_BALL.prompt));
    const storage = store(), ledger = new ValidationLedger(storage, c);
    const value = { ...creator, roomCode: 'AB12', jobId: crypto.randomUUID(), pixelSha256: SINGLE_BALL.pixelSha256,
        imageSha256: 'b'.repeat(64), promptSha256: await digest(buildVideoPrompt(SINGLE_BALL.prompt)), seed: SINGLE_BALL.seed };
    await assert.rejects(ledger.admit({ ...value, ...viewer }));
    await assert.rejects(ledger.admit({ ...value, promptSha256: await digest(buildVideoPrompt(VALIDATION_PAIR[0].prompt)) }));
    await ledger.admit(value);
    await ledger.claim({ id: value.jobId, subject: value.subject, imageSha256: value.imageSha256, promptSha256: value.promptSha256, seed: value.seed });
    const restart = new ValidationLedger(storage, c);
    await assert.rejects(restart.admit({ ...value, jobId: crypto.randomUUID(), roomCode: 'CD34' }));
    assert.equal((await restart.entries()).length, 1);
    assert.equal((await restart.context(value.jobId)).claimed, true);
});
test('higher guidance requires its own one-job approval and exact producer revision', () => {
    const baseline: ValidationCampaign = { ...campaign(), operatorApproval: SINGLE_BALL_APPROVAL };
    const reversed: ValidationCampaign = { ...baseline, operatorApproval: GUIDANCE_BALL_APPROVAL,
        members: [baseline.members[1], baseline.members[0]] };
    const pinned = validationConfig(env(reversed), reversed.room);
    assert.ok('WAN_SPACE_REVISION' in pinned);
    assert.equal(pinned.WAN_SPACE_REVISION, '5ead193aa761252e012c2ce3d0e76bb10dacacaf');
    const prior = validationConfig(env(baseline), baseline.room);
    assert.ok('WAN_SPACE_REVISION' in prior);
    assert.equal(prior.WAN_SPACE_REVISION, VALIDATION_PRODUCER_REVISION);
    assert.deepEqual(validationJobs(reversed), [{ ...reversed.members[0], ...SINGLE_BALL }]);
});
test('the DPM++ comparison pins the reviewed Space and only authorizes the same creator fixture', () => {
    const c: ValidationCampaign = { ...campaign(), room: 'approved-pair', operatorApproval: DPM_BALL_APPROVAL };
    const config = validationConfig(env(c), 'AB12', undefined, c.members);
    assert.ok('WAN_SPACE_REVISION' in config);
    assert.equal(config.WAN_SPACE_REVISION, '33ab07b4fc6f975a94a84c65ad0570966347bd16');
    assert.deepEqual(validationJobs(c), [{ ...c.members[0], ...SINGLE_BALL }]);
    assert.equal(validationScope(validationConfig(env(c), 'AB12', undefined, [c.members[0]])), undefined);
});
test('the new two-account comparison pins the hosted revision and binds exact fixtures to opposite creators', () => {
    const c: ValidationCampaign = { ...campaign(), room: 'approved-pair', operatorApproval: LOW_FLOW_PAIR_APPROVAL };
    assert.ok(parseValidationCampaign(JSON.stringify(c)));
    assert.equal(parseValidationCampaign(JSON.stringify({ ...c, room: 'AB12' })), undefined);
    const config = validationConfig(env(c), 'AB12', undefined, c.members);
    assert.ok('WAN_SPACE_REVISION' in config);
    assert.equal(config.WAN_SPACE_REVISION, '2efa97b36a4e9824934eb7b751e0d5e8eb970f07');
    assert.deepEqual(validationJobs(c), [{ ...c.members[0], ...SINGLE_BALL }, { ...c.members[1], ...VALIDATION_PAIR[1] }]);
});
test('the 36-step comparison has a new approval and pinned runtime with one exact creator fixture', async () => {
    const c: ValidationCampaign = { ...campaign(), room: 'approved-pair', operatorApproval: FLOOR_BALL_APPROVAL };
    assert.ok(parseValidationCampaign(JSON.stringify(c)));
    assert.equal(parseValidationCampaign(JSON.stringify({ ...c, room: 'AB12' })), undefined);
    const config = validationConfig(env(c), 'AB12', undefined, c.members);
    assert.ok('WAN_SPACE_REVISION' in config);
    assert.equal(config.WAN_SPACE_REVISION, 'e8a9814099e2bd366085d54c179a2400a86c9079');
    assert.equal(parseValidationCampaign(JSON.stringify({ ...c, operatorApproval: 'fixed-floor-ball-dpm-flow3-approved-2026-12-28' })), undefined);
    assert.deepEqual(validationJobs(c), [{ ...c.members[0], ...FLOOR_BALL }]);
    const previousImage = `data:image/png;base64,${(await readFile('tests/fixtures/live-validation/ball.png')).toString('base64')}`;
    await assert.rejects(validationInput(config, c.members[0].accountId, previousImage, FLOOR_BALL.prompt), /bestätigten Bilder/);
    await assert.rejects(validationInput(config, c.members[1].accountId, previousImage, FLOOR_BALL.prompt), /kein Generierungsauftrag/);
});
test('real HTTP/Services claims require durable admission, personal scope and a reachable moderator', async t => {
    const c = campaign(), base = env(c), storage = store(), id = crypto.randomUUID(), bytes = new Uint8Array([1, 2]);
    const prompt = buildVideoPrompt(VALIDATION_PAIR[0].prompt);
    const token = await officialPermit(secret, c.members[0].subject, bytes, prompt, 1, Date.now(), id);
    const permit = await verifyProducerPermit(token, secret);
    const request = () => new Request('https://game.test/api/producer/claim', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ permit: token }) });
    const service = new ServiceDurableObject({ storage } as never, base as never);
    const claim = async (permit: string) => { const r = await service.fetch(new Request('https://internal/security/producer/claim', { method: 'POST', body: JSON.stringify({ permit }) })); if (!r.ok) throw Error('rejected'); };
    const startedAt = Date.now();
    let now = startedAt;
    t.mock.method(Date, 'now', () => now);
    let gatewayState: 'unreachable' | 'wrong-version' | 'expired-after-health' | 'ready' = 'unreachable', healthCalls = 0;
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, options?: RequestInit) => {
        healthCalls++;
        assert.equal(String(input), new URL('/health', c.moderatorUrl).href);
        assert.equal(options?.redirect, 'manual');
        assert.equal(new Headers(options?.headers).get('authorization'), `Bearer ${secret}`);
        assert.equal(new Headers(options?.headers).get('x-live-validation'), c.id);
        if (gatewayState === 'unreachable') return new Response('Tunnel offline', { status: 530 });
        if (gatewayState === 'expired-after-health') now = permit.expiresAt * 1000;
        return Response.json({ scopedReady: true, validationScope: c.id, qualifiedForGeneralUse: false,
            modelVersion: gatewayState === 'wrong-version' ? 'b'.repeat(64) : c.moderatorVersion });
    });
    const ledger = new ValidationLedger(storage, c);
    assert.equal((await producerClaimResponse(request(), base, claim, true)).status, 503);
    assert.equal(healthCalls, 0, 'Unknown jobs cannot trigger external checks');
    await ledger.admit({ jobId: id, ...c.members[0], pixelSha256: VALIDATION_PAIR[0].pixelSha256,
        imageSha256: await digest(bytes), promptSha256: await digest(prompt), seed: 1 });
    assert.equal((await producerClaimResponse(request(), base, claim)).status, 503, 'Node/default callers must not gain campaign claims');
    assert.equal((await producerClaimResponse(request(), { ...base, AI_GENERATION_RELEASE: 'blocked' }, claim, true)).status, 503);
    assert.equal(healthCalls, 0, 'Production and Node cannot use a validation claim');
    for (const state of ['unreachable', 'wrong-version', 'expired-after-health'] as const) {
        gatewayState = state;
        assert.equal((await producerClaimResponse(request(), base, claim, true)).status, 503);
        assert.equal((await ledger.context(id)).claimed, false, 'A failed check cannot consume a campaign slot');
        now = startedAt;
    }
    gatewayState = 'ready';
    assert.equal((await producerClaimResponse(request(), base, claim, true)).status, 201);
    assert.equal((await producerClaimResponse(request(), base, claim, true)).status, 503);
    assert.equal(healthCalls, 4, 'A consumed permit must not contact the moderator again');
    assert.equal(permit.id, id);
    const r = await worker.fetch(new Request('https://game.test/api/config'), { ...base, SERVICES: {
        idFromName: () => ({}), get: () => ({ fetch: async () => Response.json({ retryAfter: 0 }) })
    } } as never);
    const body = await r.json() as { generationBlocked: boolean; aiRoundLimit: number };
    assert.equal(body.generationBlocked, true); assert.equal(body.aiRoundLimit, 0);
    assert.equal((await worker.fetch(new Request('https://game.test/api/hf/validation'), { ...base, SERVICES: {
        idFromName: () => ({}), get: () => ({ fetch: async () => Response.json({ retryAfter: 0 }) })
    } } as never)).status, 401);
});
test('readiness is read-only and refuses preparation, moderator mismatch and foreign HF ownership before reserving any slot', async t => {
    const c = campaign(), storage = store(), calls: string[] = [];
    const config = { ...env(c), AWS_ACCESS_KEY_ID: 'isolated', AWS_SECRET_ACCESS_KEY: 'isolated', AWS_ENDPOINT_URL_S3: 'https://storage.test' };
    const service = new ServiceDurableObject({ storage } as never, config as never);
    let reviewerSeconds = 300;
    let mode: 'preparation' | 'foreign' | 'moderator' | 'wrong-scope' | 'generic' | 'redirect' | 'paid-plan' | 'unbound' | 'ready' = 'preparation';
    t.mock.method(HfConnections.prototype, 'credential', async (_connection: string, accountId: string) => ({ accountId, subject: mode === 'foreign' ? 'someone-else' : c.members.find(m => m.accountId === accountId)!.subject, token: 'isolated-' + accountId }));
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, options?: RequestInit) => {
        assert.equal(options?.method || 'GET', 'GET'); const url = input instanceof Request ? input.url : String(input); calls.push(url);
        if (url.startsWith('https://storage.test')) return new Response('<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>');
        if (url.endsWith('/api/whoami-v2')) {
            const authorization = new Headers(options?.headers).get('authorization');
            const member = c.members.find(m => authorization === `Bearer isolated-${m.accountId}`);
            assert.ok(member);
            return Response.json({ id: member.subject, type: 'user', isPro: mode === 'paid-plan' });
        }
        if (url.endsWith('/zero-gpu/quota')) {
            const authorization = new Headers(options?.headers).get('authorization');
            return Response.json({ base: 300, current: authorization === `Bearer isolated-${c.members[1].accountId}` ? reviewerSeconds : 300,
                resetsAt: null, runs: { remaining: 8 }, overquotaUsed: 0 });
        }
        if (url.endsWith('/refs')) return Response.json({ branches: [{ name: 'main', ref: 'refs/heads/main', targetCommit: VALIDATION_PRODUCER_REVISION }] });
        if (url.includes('huggingface.co/api/spaces/')) return Response.json({ host: 'https://manuel2607-slopurself-wan22-validated.hf.space', sha: 'b'.repeat(40), runtime: { sha: VALIDATION_PRODUCER_REVISION } });
        if (url.endsWith('/config')) return Response.json(mode === 'preparation' ? {} : { slop_model: { id: 'Wan-AI/Wan2.2-TI2V-5B-Diffusers', revision: 'b8fff7315c768468a5333511427288870b2e9635' } });
        if (url.endsWith('/health')) {
            assert.equal(options?.redirect, 'manual');
            const headers = new Headers(options?.headers);
            assert.equal(headers.get('authorization'), `Bearer ${secret}`);
            assert.equal(headers.get('x-live-validation'), c.id);
            if (mode === 'redirect') return Response.redirect('https://foreign.invalid/health');
            return Response.json({ scopedReady: true, validationScope: mode === 'wrong-scope' ? crypto.randomUUID() : c.id,
                modelVersion: mode === 'moderator' ? 'b'.repeat(64) : c.moderatorVersion, qualifiedForGeneralUse: mode === 'generic' });
        }
        assert.ok(url.endsWith('/identity'));
        const headers = new Headers(options?.headers);
        assert.ok(c.members.some(m => headers.get('x-hf-authorization') === `Bearer isolated-${m.accountId}`));
        assert.equal(headers.get('authorization'), headers.get('x-hf-authorization'));
        assert.equal(headers.get('x-slop-hf-authorization'), headers.get('x-hf-authorization'));
        return Response.json({ personalIdentityVerified: true, proxySubjectMatches: false, testTransportVerified: mode !== 'unbound', proxyClaimKeys: ['user'], billingVerified: false, gpuCalls: 0 });
    });
    const request = () => new Request('https://internal/security/validation/ready', { method: 'POST', body: JSON.stringify({ code: c.room, participants: c.members.map((m, i) => ({ id: 'player-' + i, accountId: m.accountId, hfConnectionId: 'connection-' + i })) }) });
    for (const state of ['preparation', 'foreign', 'moderator', 'wrong-scope', 'generic', 'redirect', 'paid-plan', 'unbound', 'ready'] as const) {
        mode = state; assert.equal((await service.fetch(request())).status, state === 'ready' ? 200 : state === 'foreign' ? 403 : 503);
        assert.equal(storage.data.size, 0, 'Preflight cannot consume a GPU slot, quota reservation or producer claim');
    }
    reviewerSeconds = 0;
    assert.equal((await service.fetch(request())).status, 503);
    const single = new ServiceDurableObject({ storage } as never, { ...config, ...env({ ...c, operatorApproval: SINGLE_BALL_APPROVAL }) } as never);
    assert.equal((await single.fetch(request())).status, 200);
    mode = 'foreign';
    assert.equal((await single.fetch(request())).status, 403);
    assert.equal(storage.data.size, 0);
    assert.ok(calls.every(url => !/queue|schedule|upload/.test(url)));
});
test('one approved video reserves only the creator budget and keeps the reviewer in the room', async t => {
    const c = { ...campaign(), operatorApproval: SINGLE_BALL_APPROVAL } as const, storage = store();
    const service = new ServiceDurableObject({ storage } as never, env(c) as never);
    const [creator, reviewer] = c.members.map(({ accountId, subject }) => ({ id: subject, accountId, hfConnectionId: subject }));
    const creatorToken = `Bearer isolated-${creator.accountId}`;
    const calls: string[] = [];
    t.mock.method(HfConnections.prototype, 'credential', async (_id: string, accountId: string) => ({
        subject: c.members.find(member => member.accountId === accountId)!.subject, token: 'isolated-' + accountId,
    }));
    t.mock.method(globalThis, 'fetch', async (url: string, init?: RequestInit) => {
        const authorization = new Headers(init?.headers).get('authorization');
        assert.ok(url.endsWith('/zero-gpu/quota'));
        calls.push(authorization || 'missing');
        return Response.json({ base: 300, current: authorization === creatorToken ? 300 : 0, resetsAt: null, runs: { remaining: 8 } });
    });
    const call = (path: string, data = {}) => service.fetch(new Request('https://internal/quota/' + path, { method: 'POST',
        body: JSON.stringify({ code: c.room, rounds: 1, players: 2, participants: [creator, reviewer], ...data }) }));
    for (const path of ['capacity', 'display']) {
        assert.deepEqual(await (await call(path)).json(), { aiRoundLimit: 1, playerCount: 2, quotaMode: 'live', sharedQuota: false });
    }
    assert.equal((await call('reserve', { participants: [creator, creator] })).status, 503);
    assert.equal((await call('reserve')).status, 200);
    const plan = storage.data.get('quota-plan:' + c.room) as { members: string[]; owners: { id: string }[] };
    assert.deepEqual(plan.members, [creator.id, reviewer.id]);
    assert.deepEqual(plan.owners.map(owner => owner.id), [creator.id]);
    assert.deepEqual(new Set(calls), new Set([creatorToken]));
    const reservations = structuredClone(storage.data.get(`hf-budget:${creator.id}:reservations`));
    assert.ok(reservations);
    assert.equal((await call('drop', { playerId: reviewer.id, generations: 1 })).status, 200);
    assert.deepEqual(storage.data.get(`hf-budget:${creator.id}:reservations`), reservations);
    assert.equal((await call('begin', { playerId: reviewer.id, participant: reviewer, jobId: crypto.randomUUID() })).status, 503);
});
test('personal proxy preflight reports finite failure phases without unrelated budget work or private errors', async t => {
    const c = campaign(), storage = store();
    const service = new ServiceDurableObject({ storage } as never, env(c) as never);
    let foreign = false;
    t.mock.method(HfConnections.prototype, 'credential', async () => ({ subject: foreign ? 'foreign-subject' : c.members[0].subject, token: 'fixture-private-never-return' }));
    t.mock.method(globalThis, 'fetch', async () => { throw new Error('private-provider-detail-never-return'); });
    const request = () => new Request('https://internal/security/validation/identity', { method: 'POST', body: JSON.stringify({ code: c.room, accountId: c.members[0].accountId, quality: 'invalid-unrelated-setting' }) });
    const failed = await (await service.fetch(request())).json() as Record<string, unknown>;
    assert.deepEqual(failed, { probeFailed: true, phase: 'producer', errorKind: 'Error', code: 'producer_unreachable', gpuCalls: 0, billingVerified: false });
    foreign = true;
    assert.equal(((await (await service.fetch(request())).json()) as Record<string, unknown>).phase, 'ownership');
    assert.equal(storage.data.size, 0);
    assert.ok(!JSON.stringify(failed).includes('private-'));
});
test('bounded live tests never evict or reconcile existing videos even when storage is full', async t => {
    const c = campaign(), storage = store(), jobId = crypto.randomUUID();
    const config = validationConfig({ ...env(c), AWS_ACCESS_KEY_ID: 'isolated', AWS_SECRET_ACCESS_KEY: 'isolated', AWS_ENDPOINT_URL_S3: 'https://storage.test', VIDEO_ARCHIVE_MB: '20' }, c.room, { id: jobId, accountId: c.members[0].accountId });
    const calls: string[] = []; let reconciled = false;
    t.mock.method(globalThis, 'fetch', async (input: string | URL | Request, options?: RequestInit) => {
        const url = input instanceof Request ? input.url : String(input), method = options?.method || (input instanceof Request ? input.method : 'GET'); calls.push(method);
        assert.notEqual(method, 'DELETE'); assert.notEqual(method, 'PUT');
        if (url.startsWith('https://storage.test')) return new Response('<ListBucketResult><IsTruncated>false</IsTruncated><Contents><Key>videos/1760000000000-existing.mp4</Key><Size>20971520</Size><LastModified>2026-01-01T00:00:00Z</LastModified></Contents></ListBucketResult>');
        if (url.includes('.hf.space/')) return new Response(Uint8Array.from([0,0,0,16,102,116,121,112,0,0,0,0,0,0,0,0]));
        const body = String(options?.body); return Response.json({ decision: 'allow', digest: await digest(body), policyVersion: config.MODERATION_POLICY_VERSION, modelVersion: config.MODERATION_MODEL_VERSION,
            validationScope: c.id, decodeComplete: true, frameCount: 121, framesChecked: 121, durationSeconds: 5.04, codec: 'h264', pixelFormat: 'yuv420p' });
    });
    await assert.rejects(new ArchiveReservations(storage).reserve(jobId, c.room, config));
    assert.equal(storage.data.size, 0);
    await assert.rejects(archiveVideo('https://fixture.hf.space/video.mp4', config, [], async () => { reconciled = true; }, c.room));
    assert.equal(reconciled, false); assert.ok(!calls.includes('DELETE') && !calls.includes('PUT'));
});

test('output recovery carries only the authorized generation into the receipt lookup', async t => {
    const c = campaign(), generationId = crypto.randomUUID(), calls: string[] = [];
    const storage = store(), moderationJournal = new StoredModerationJournal(storage);
    const config = validationConfig({ ...env(c), moderationJournal }, c.room, { id: generationId, accountId: c.members[0].accountId });
    t.mock.method(globalThis, 'fetch', async (target: URL | string, init?: RequestInit) => {
        const headers = new Headers(init?.headers);
        calls.push(`${init?.method} ${new URL(target).pathname}`);
        assert.equal(headers.get('x-live-validation'), c.id);
        assert.equal(headers.get('x-slop-output-job'), generationId);
        if (init?.method === 'POST' && calls.length === 1) return new Response('Tunnel offline', { status: 530 });
        const requestDigest = headers.get('x-content-sha256');
        if (init?.method === 'GET') return Response.json({
            status: 'not_received', digest: requestDigest, validationScope: c.id, jobId: generationId
        }, { status: 404 });
        const body = JSON.parse(String(init?.body));
        assert.equal(body.jobId, generationId);
        assert.equal(body.accountId, c.members[0].accountId);
        assert.equal(body.stage, 'output');
        return Response.json({ id: crypto.randomUUID(), digest: requestDigest, status: 'pending' }, { status: 202 });
    });
    await assert.rejects(moderateOutput(new Uint8Array([1, 2, 3]), config, { generationId, retryUntil: Date.now() + 300_000 }),
        { code: 'moderation_pending' });
    assert.deepEqual(calls, ['POST /jobs/validate', 'GET /jobs/lookup', 'POST /jobs/validate']);
});

test('only an exact scoped refusal ends the video review without approval or polling', async t => {
    const c = campaign();
    const config = validationConfig(env(c), c.room, { id: crypto.randomUUID(), accountId: c.members[0].accountId });
    let response = { operatorRejected: true, decision: 'review', validationScope: c.id };
    t.mock.method(globalThis, 'fetch', async (_target: unknown, init?: RequestInit) => Response.json({
        ...response, digest: await digest(String(init?.body)), policyVersion: config.MODERATION_POLICY_VERSION,
        modelVersion: config.MODERATION_MODEL_VERSION, decodeComplete: true, frameCount: 121, framesChecked: 121,
        durationSeconds: 5.04, codec: 'h264', pixelFormat: 'yuv420p',
    }));
    const check = () => moderateOutput(new Uint8Array([1, 2, 3]), config);
    await assert.rejects(check(), { code: 'moderation_rejected', retryable: false, message: /Sichtprüfung/ });
    response = { ...response, decision: 'allow' };
    await assert.rejects(check(), { code: 'moderation_unavailable' });
    response = { ...response, decision: 'review', validationScope: crypto.randomUUID() };
    await assert.rejects(check(), { code: 'moderation_unavailable' });
});

test('pair approval follows both profiles across rooms but admitted jobs and spending do not move', async () => {
    const c = { ...campaign(), room: 'approved-pair' }, base = env(c), [a,b] = c.members;
    for (const roster of [undefined, [], [a], [b,b], [a,{accountId: crypto.randomUUID()}], [a,b,a]])
        assert.equal(validationConfig(base, 'AB12', undefined, roster), base);
    for (const code of ['AB12', 'CD34'])
        assert.ok(validationScope(validationConfig(base, code, undefined, [b,a])));
    assert.equal(validationConfig(base, 'approved-pair', undefined, [a,b]), base);
    const storage = store(), ledger = new ValidationLedger(storage, c);
    const value = { jobId: crypto.randomUUID(), ...a, pixelSha256: VALIDATION_PAIR[0].pixelSha256,
        imageSha256: 'b'.repeat(64), promptSha256: await digest(buildVideoPrompt(VALIDATION_PAIR[0].prompt)), seed: 1 };
    await assert.rejects(ledger.admit(value));
    await ledger.admit({ ...value, roomCode: 'AB12' });
    assert.equal((await ledger.context(value.jobId, 'AB12')).accountId, a.accountId);
    await assert.rejects(ledger.context(value.jobId, 'CD34'));
    await assert.rejects(ledger.admit({ ...value, roomCode: 'CD34' }));
    await assert.rejects(new ValidationLedger(storage, c).admit({ ...value, roomCode: 'CD34', jobId: crypto.randomUUID() }));
});

test('personal admission lookup cannot claim a job, disclose the other profile, or infer billing', async t => {
    const c = { ...campaign(), room: 'approved-pair' }, storage = store(), ledger = new ValidationLedger(storage, c);
    const service = new ServiceDurableObject({ storage } as never, env(c) as never);
    let mismatch = false;
    t.mock.method(HfConnections.prototype, 'credential', async (_id: string, accountId: string) => ({
        subject: mismatch ? 'wrong-owner' : c.members.find(m => m.accountId === accountId)!.subject, token: 'fixture-not-for-output' }));
    t.mock.method(globalThis, 'fetch', async () => { throw Error('No external call expected'); });
    const check = async (accountId: string) => (await service.fetch(new Request('https://internal/security/validation/identity', {
        method: 'POST', body: JSON.stringify({ code: c.room, accountId, jobStatusOnly: true }) }))).json() as Promise<Record<string, unknown>>;
    const [a,b] = c.members;
    const value = { jobId: crypto.randomUUID(), ...a, roomCode: 'AB12', pixelSha256: VALIDATION_PAIR[0].pixelSha256,
        imageSha256: 'b'.repeat(64), promptSha256: await digest(buildVideoPrompt(VALIDATION_PAIR[0].prompt)), seed: 1 };
    await ledger.admit(value);
    assert.deepEqual(await check(a.accountId), { admission: 'unclaimed', billingVerified: false });
    assert.deepEqual(await check(b.accountId), { admission: 'absent', billingVerified: false });
    await ledger.claim({ ...value, id: value.jobId });
    assert.deepEqual(await check(a.accountId), { admission: 'claimed', billingVerified: false });
    assert.equal((await check(crypto.randomUUID())).phase, 'membership');
    mismatch = true;
    assert.equal((await check(a.accountId)).phase, 'ownership');
});

test('paired validation observes the two personal quota balances once, independently of output approval', async t => {
    const c = { ...campaign(), room: 'approved-pair' }, storage = store(), ledger = new ValidationLedger(storage, c);
    const service = new ServiceDurableObject({ storage } as never, env(c) as never);
    const participants = c.members.map((member, index) => ({ id: `player-${index}`, accountId: member.accountId, hfConnectionId: `connection-${index}` }));
    const [creator, observer] = c.members;
    const calls: string[] = [], events: Array<Record<string, unknown>> = [], receipts: Array<Record<string, unknown>> = [];
    let remaining = 300;
    t.mock.method(console, 'info', (entry: string) => {
        if (typeof entry === 'string' && entry.startsWith('{')) events.push(JSON.parse(entry));
    });
    t.mock.method(HfConnections.prototype, 'credential', async (connection: string, accountId: string) => {
        assert.equal(connection, participants.find(p => p.accountId === accountId)?.hfConnectionId);
        return { subject: c.members.find(member => member.accountId === accountId)!.subject, token: `private-${accountId}` };
    });
    t.mock.method(globalThis, 'fetch', async (url: string | URL, options: RequestInit) => {
        if (String(url) === new URL('/quota/observation', c.moderatorUrl).href) {
            const headers = new Headers(options.headers);
            assert.equal(headers.get('authorization'), `Bearer ${secret}`);
            assert.equal(headers.get('x-live-validation'), c.id);
            assert.equal(headers.get('x-content-sha256'), await digest(String(options.body)));
            assert.equal(options.redirect, 'manual');
            receipts.push(JSON.parse(String(options.body)));
            return new Response(null, { status: 204 });
        }
        assert.equal(url, 'https://huggingface.co/api/spaces/zero-gpu/quota');
        assert.equal(options.redirect, 'manual');
        const account = c.members.find(m => new Headers(options.headers).get('authorization') === `Bearer private-${m.accountId}`);
        assert.ok(account);
        calls.push(account.accountId);
        const balance = account === creator ? remaining : 300;
        return Response.json({ base: 300, current: balance, resetsAt: null, runs: { remaining: balance === 300 ? 8 : 7 }, overquotaUsed: 0 });
    });
    const jobId = crypto.randomUUID();
    const admission = { jobId, ...creator, pixelSha256: VALIDATION_PAIR[0].pixelSha256, seed: 1,
        imageSha256: 'b'.repeat(64), promptSha256: await digest(buildVideoPrompt(VALIDATION_PAIR[0].prompt)) };
    const invoke = (path: string, body: object) => service.fetch(new Request(`https://internal/security/validation/${path}`,
        { method: 'POST', body: JSON.stringify(body) }));
    const input = { code: 'AB12', participants, participant: participants[0], admission };
    const output = { code: 'AB12', jobId, participants, outcome: 'provider_failed' };
    assert.equal((await invoke('quota-result', output)).status, 200);
    assert.equal(calls.length, 0, 'No reads for a job without an admission');
    assert.equal((await invoke('admit', input)).status, 200);
    assert.equal((await invoke('admit', input)).status, 200);
    await invoke('quota-result', output);
    assert.deepEqual(calls, [creator.accountId, observer.accountId]);
    await ledger.claim({ ...admission, id: jobId });
    assert.equal((await invoke('quota-result', { ...output, outcome: 'status_unknown' })).status, 503);
    await invoke('quota-result', { ...output, code: 'CD34' });
    assert.equal((await invoke('quota-result', { ...output, participants: [participants[0]] })).status, 503);
    assert.equal(calls.length, 2, 'No reads for a foreign room or incomplete roster');
    remaining = 215;
    assert.equal((await invoke('quota-result', output)).status, 200);
    assert.equal((await invoke('quota-result', output)).status, 200);
    assert.deepEqual(calls, [creator.accountId, observer.accountId, creator.accountId, observer.accountId]);
    const snapshots = events.filter(event => event.event === 'validation_quota_observed');
    assert.deepEqual(snapshots.map(({ phase, outcome, accounts }) => ({ phase, outcome, accounts })), [
        { phase: 'before', outcome: undefined, accounts: [{ role: 'creator', quota: { base: 300, current: 300, resetsAt: null, runs: { remaining: 8 } } },
            { role: 'observer', quota: { base: 300, current: 300, resetsAt: null, runs: { remaining: 8 } } }] },
        { phase: 'after', outcome: 'provider_failed', accounts: [{ role: 'creator', quota: { base: 300, current: 215, resetsAt: null, runs: { remaining: 7 } } },
            { role: 'observer', quota: { base: 300, current: 300, resetsAt: null, runs: { remaining: 8 } } }] }
    ]);
    assert.deepEqual(receipts, snapshots.map(({ type: _type, event: _event, roomCode: _roomCode, ...observation }) => observation));
    const emitted = JSON.stringify({ events, receipts });
    for (const member of c.members) {
        assert.equal(emitted.includes(member.accountId), false);
        assert.equal(emitted.includes(member.subject), false);
    }
});

import { VACE } from '../../src/ai/vace-comparison';
import { requireControlledWan, vaceComparisonPermit } from '../../src/ai/official-producer';
import { buildProviderValues } from '../../src/ai/generation';
import { normalizeImage } from '../../src/security/images';
test('VACE requires branded two-profile scope and selects a single creator', () => {
    const c: ValidationCampaign = {...campaign(), operatorApproval:VACE.approval,room:'approved-pair'};
    const config = validationConfig(env(c), 'AB12', undefined, c.members);
    assert.ok(validationScope(config));
    assert.deepEqual(validationJobs(c), [{...c.members[0], ...FLOOR_BALL}]);
    assert.doesNotThrow(() => requireControlledWan(config));
    assert.throws(() => requireControlledWan({...config, WAN_SPACE_REVISION:'f'.repeat(40)}));
    assert.throws(() => requireControlledWan(JSON.parse(JSON.stringify(config))));
    assert.equal(buildProviderValues('wan22-official', FLOOR_BALL.prompt, null, config).steps, 10);
    assert.equal(validationScope(validationConfig(env(c),'AB12',undefined,c.members.slice(1))), undefined);
});
test('VACE normalized PNG permit binds the campaign and survives exactly one Services claim', {skip:!process.env.SLOP_VACE_REVIEWED_FIXTURE}, async t => {
    const c: ValidationCampaign = {...campaign(),operatorApproval:VACE.approval,room:'approved-pair'};
    const base=env(c), storage=store(), id=crypto.randomUUID(), member=c.members[0];
    const png=await normalizeImage('data:image/png;base64,'+await readFile(process.env.SLOP_VACE_REVIEWED_FIXTURE!, 'base64'));
    const bytes=Buffer.from(png.split(',')[1],'base64'), prompt=buildVideoPrompt(FLOOR_BALL.prompt);
    const token=await vaceComparisonPermit(secret,c.id,id,member.subject,bytes,prompt);
    const request=(permit:string)=>new Request('https://game.test/api/producer/claim',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({permit})});
    const claim=async (permit:string)=>{
        const service=new ServiceDurableObject({storage} as never,base as never);
        const result=await service.fetch(new Request('https://internal/security/producer/claim',{method:'POST',body:JSON.stringify({permit})}));
        if(!result.ok)throw Error('rejected');
    };
    const ledger=new ValidationLedger(storage,c);
    t.mock.method(globalThis,'fetch',async()=>Response.json({scopedReady:true,validationScope:c.id,qualifiedForGeneralUse:false,modelVersion:c.moderatorVersion}));
    assert.equal((await producerClaimResponse(request(token),base,claim,true)).status,503);
    await ledger.admit({jobId:id,...member,roomCode:'AB12',pixelSha256:FLOOR_BALL.pixelSha256,imageSha256:await digest(bytes),promptSha256:await digest(prompt),seed:1});
    for(const wrong of [await vaceComparisonPermit(secret,crypto.randomUUID(),id,member.subject,bytes,prompt),
        await vaceComparisonPermit(secret,c.id,id,c.members[1].subject,bytes,prompt),
        await officialPermit(secret,member.subject,bytes,prompt,1,Date.now(),id)]) {
        assert.equal((await producerClaimResponse(request(wrong),base,claim,true)).status,503);
        await assert.rejects(claim(wrong));
    }
    assert.equal((await producerClaimResponse(request(token),base,claim,true)).status,201);
    assert.equal((await producerClaimResponse(request(token),base,claim,true)).status,503);
});
