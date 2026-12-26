import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StoredModerationJournal } from '../../src/security/moderation-journal';
import { moderateInput, moderateOutput, generationSafetyReady } from '../../src/security/moderation';
import { moderationRequest, ModerationRequestRejected } from '../../src/security/moderation-jobs';
import { testModerationConfig } from '../support/moderation-fixture';
import { ServiceDurableObject } from '../../src/server/cloudflare/services';
import { archiveVideo } from '../../src/storage/archive';
import { AI_JOB_MAX_AGE_MS } from '../../src/shared/generation';

function storage() {
    const data = new Map<string, unknown>();
    return { data, get: async <T>(key: string) => structuredClone(data.get(key)) as T | undefined,
        put: async <T>(key: string, value: T) => { data.set(key, structuredClone(value)); } };
}
const id = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
test('output tickets survive service eviction and pending returns without occupying the archive queue', async () => {
    const state = storage(), original = globalThis.fetch; let posts = 0, gets = 0, complete = false, digest = '';
    const config = { ...testModerationConfig, MODERATION_URL: 'https://moderation.test/jobs/validate', AI_PROVIDER: 'wan22' };
    try {
        globalThis.fetch = async (url, options) => {
            digest = new Headers(options?.headers).get('x-content-sha256')!;
            if (options?.method === 'POST') { posts++; return Response.json({ id, digest, status: 'pending' }, { status: 202 }); }
            gets++; assert.equal(String(url), 'https://moderation.test/jobs/' + id);
            return complete ? Response.json({ ...config, decision: 'allow', digest, policyVersion: config.MODERATION_POLICY_VERSION,
                modelVersion: config.MODERATION_MODEL_VERSION, decodeComplete: true, frameCount: 81, framesChecked: 81, durationSeconds: 5, codec: 'h264', pixelFormat: 'yuv420p' })
                : Response.json({ digest, status: 'pending' }, { status: 202 });
        };
        const check = () => moderateOutput(new Uint8Array([1, 2, 3]), { ...config, moderationJournal: new StoredModerationJournal(state) });
        await assert.rejects(check(), { code: 'moderation_pending' }); assert.equal(posts, 1); assert.equal(gets, 0);
        await assert.rejects(check(), { code: 'moderation_pending' }); assert.equal(posts, 1); assert.equal(gets, 1);
        const saved = JSON.stringify([...state.data]);
        assert.ok(saved.includes(id)); assert.ok(!saved.includes(config.MODERATION_SECRET)); assert.ok(!saved.includes('https:'));
        complete = true; await check(); assert.equal(posts, 1); assert.equal(gets, 2);
        assert.deepEqual(state.data.get('moderation-checkpoints'), {});
        await assert.rejects(check()); assert.equal(posts, 2, 'completed verdicts are not cached across qualification checks');
    } finally { globalThis.fetch = original; }
});

test('persisted uncertain intent recovers by digest after a lost reply, never another POST', async () => {
    const state = storage(), original = globalThis.fetch, digest = 'd'.repeat(64), key = 'e'.repeat(64); let posts = 0, lookup = 0;
    try {
        globalThis.fetch = async (url, options) => {
            if (options?.method === 'POST') { posts++; throw new Error('Lost after remote commit'); }
            lookup++; assert.equal(String(url), 'https://moderation.test/jobs/lookup');
            if (lookup === 1) throw new Error('Temporary outage');
            return Response.json({ id, digest, status: 'pending' }, { status: 202 });
        };
        const check = () => moderationRequest('https://moderation.test/jobs/validate', 'fixture', '{}', digest, undefined,
            { key, journal: new StoredModerationJournal(state) });
        await assert.rejects(check()); await assert.rejects(check());
        assert.equal(posts, 1); assert.equal(lookup, 2);
        assert.equal((await new StoredModerationJournal(state).load(key))?.id, id);
    } finally { globalThis.fetch = original; }
});

test('a proxy error after accepting an upload recovers the existing ticket without a second POST', async () => {
    const original = globalThis.fetch, digest = 'd'.repeat(64), key = 'e'.repeat(64);
    try {
        for (const proxyStatus of [502, 503, 504]) {
            const state = storage(), calls: string[] = [];
            const verdict = { decision: 'allow', digest };
            globalThis.fetch = async (url, options) => {
                const path = new URL(String(url)).pathname;
                calls.push(`${options?.method} ${path}`);
                if (options?.method === 'POST') {
                    return proxyStatus === 502 ? Response.json({ error: 'bad_gateway' }, { status: 502 })
                        : new Response('Proxy error', { status: proxyStatus });
                }
                if (path === '/jobs/lookup') {
                    if (calls.length === 2) return new Response('Still unavailable', { status: 503 });
                    return Response.json({ id, digest, status: 'pending' }, { status: 202 });
                }
                assert.equal(path, `/jobs/${id}`);
                return Response.json(verdict);
            };
            const check = () => moderationRequest('https://moderation.test/jobs/validate', 'fixture', '{}', digest,
                undefined, { key, journal: new StoredModerationJournal(state) });
            await assert.rejects(check(), /Moderation unavailable/);
            await assert.rejects(check(), /Moderation pending/);
            assert.deepEqual(await check(), verdict);
            assert.deepEqual(calls, ['POST /jobs/validate', 'GET /jobs/lookup', 'GET /jobs/lookup', `GET /jobs/${id}`]);
        }
    } finally { globalThis.fetch = original; }
});

test('a scoped output is sent again only once after the gateway confirms non-receipt', async () => {
    const original = globalThis.fetch, digest = 'd'.repeat(64), key = 'e'.repeat(64);
    const scope = 'bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee', generationId = 'cccccccc-bbbb-cccc-dddd-eeeeeeeeeeee';
    const retryUntil = Date.now() + AI_JOB_MAX_AGE_MS;
    try {
        for (const mode of ['unreachable', 'bare-404', 'wrong-scope', 'wrong-generation', 'received', 'absent', 'retry-lost', 'already-reviewed']) {
            const state = storage(), requests: string[] = [];
            const check = () => moderationRequest('https://moderation.test/jobs/validate', 'fixture', 'same private output', digest, undefined,
                { key, journal: new StoredModerationJournal(state), retainUntil: retryUntil, validationOutputId: generationId,
                    ...(mode === 'already-reviewed' ? { existingOnly: true } : {}) }, scope);
            globalThis.fetch = async (target, options) => {
                const path = new URL(String(target)).pathname;
                requests.push(`${options?.method} ${path}`);
                assert.equal(new Headers(options?.headers).get('x-slop-output-job'), mode === 'already-reviewed' ? null : generationId);
                if (options?.method === 'POST') {
                    assert.equal(options.body, 'same private output');
                    if (requests.length === 1 || mode === 'retry-lost') return new Response('Tunnel offline', { status: 530 });
                    assert.equal((await new StoredModerationJournal(state).load(key))?.resent, true);
                    return Response.json({ id, digest, status: 'pending' }, { status: 202 });
                }
                if (path === '/jobs/' + id) return Response.json({ decision: 'allow', digest });
                if (requests.length === 2 || mode === 'unreachable') return new Response('Tunnel offline', { status: 530 });
                if (mode === 'received') return Response.json({ id, digest, status: 'pending' }, { status: 202 });
                if (mode === 'bare-404') return Response.json({}, { status: 404 });
                return Response.json({ status: 'not_received', digest, validationScope: mode === 'wrong-scope' ? id : scope,
                    jobId: mode === 'wrong-generation' ? id : generationId }, { status: 404 });
            };
            await assert.rejects(check());
            if (mode === 'already-reviewed') { assert.deepEqual(requests, []); continue; }
            await assert.rejects(check());
            if (mode === 'retry-lost') await assert.rejects(check());
            if (mode === 'received' || mode === 'absent') assert.deepEqual(await check(), { decision: 'allow', digest });
            const posts = requests.filter(r => r === 'POST /jobs/validate');
            assert.equal(posts.length, mode === 'absent' || mode === 'retry-lost' ? 2 : 1, mode);
        }
    } finally { globalThis.fetch = original; }
});

test('an explicit moderation rejection ends the input review immediately', async () => {
    const state = storage(), original = globalThis.fetch, requests: string[] = [];
    try {
        globalThis.fetch = async (_url, options) => {
            requests.push(options?.method || '');
            return Response.json({}, { status: 503 });
        };
        await assert.rejects(moderateInput('fixture', 'Test prompt', { ...testModerationConfig,
            MODERATION_URL: 'https://moderation.test/jobs/validate', moderationJournal: new StoredModerationJournal(state) }),
        { code: 'moderation_rejected' });
        assert.deepEqual(requests, ['POST']);
    } finally { globalThis.fetch = original; }
});

test('only an explicit failed verdict for this ticket stops polling on GET 503', async () => {
    const original = globalThis.fetch, digest = 'd'.repeat(64), key = 'e'.repeat(64);
    const journal = new StoredModerationJournal(storage());
    await journal.save(key, { id, digest, expiresAt: Date.now() + 360_000 });
    try {
        for (const body of [{}, { status: 'failed', digest: key }, { status: 'failed', digest }]) {
            globalThis.fetch = async (url, options) => {
                assert.equal(options?.method, 'GET');
                assert.equal(String(url), 'https://moderation.test/jobs/' + id);
                return Response.json(body, { status: 503 });
            };
            await assert.rejects(moderationRequest('https://moderation.test/jobs/validate', 'fixture', '{}', digest, undefined, { key, journal }),
                body.digest === digest ? ModerationRequestRejected : /Moderation unavailable/);
        }
    } finally { globalThis.fetch = original; }
});

test('a missing acknowledgement ticket stops after the grace period without resubmitting', async () => {
    const state = storage(), original = globalThis.fetch, digest = 'd'.repeat(64), key = 'e'.repeat(64);
    const journal = new StoredModerationJournal(state), requests: string[] = [];
    try {
        globalThis.fetch = async (url, options) => {
            assert.equal(String(url), 'https://moderation.test/jobs/lookup');
            requests.push(options?.method || '');
            return Response.json({}, { status: 404 });
        };
        const check = () => moderationRequest('https://moderation.test/jobs/validate', 'fixture', '{}', digest, undefined, { key, journal });
        await journal.save(key, { digest, expiresAt: Date.now() + 360_000 });
        await assert.rejects(check(), /Moderation unavailable/);
        await journal.save(key, { digest, expiresAt: Date.now() + 325_000 });
        await assert.rejects(check(), ModerationRequestRejected);
        assert.deepEqual(requests, ['GET', 'GET']);
    } finally { globalThis.fetch = original; }
});

test('journal rejects invalid/capacity entries and removes expired data without storing approvals', async () => {
    const state = storage(), journal = new StoredModerationJournal(state), digest = 'd'.repeat(64);
    await assert.rejects(journal.save('../secret', { digest, expiresAt: Date.now() + 5000 }));
    await assert.rejects(journal.save('e'.repeat(64), { digest, id: 'https://evil.test', expiresAt: Date.now() + 5000 }));
    for (let n = 0; n < 64; n++) await journal.save(n.toString(16).padStart(64, '0'), { digest, expiresAt: Date.now() + 5000 });
    await assert.rejects(journal.save('f'.repeat(64), { digest, expiresAt: Date.now() + 5000 }));
    state.data.set('moderation-checkpoints', { expired: { digest, expiresAt: Date.now() - 1 } });
    await journal.cleanup(); assert.deepEqual(state.data.get('moderation-checkpoints'), {});
});

test('archive retries recheck the same reviewed bytes and stop at ticket expiry without submitting again', async () => {
    const state = storage(), original = globalThis.fetch;
    const generationId = 'bbbbbbbb-bbbb-cccc-dddd-eeeeeeeeeeee';
    const submittedAt = Date.now(), retryUntil = submittedAt + AI_JOB_MAX_AGE_MS;
    const bytes = Uint8Array.from([0, 0, 0, 16, 102, 116, 121, 112, 109, 112, 52, 50, 0, 0, 0, 0]);
    const moderatorRequests: string[] = [];
    let ready = true, inventoryOnline = false, uploads = 0;
    const config = { ...testModerationConfig, AI_PROVIDER: 'wan22', MODERATION_URL: 'https://moderation.test/jobs/validate',
        AWS_ACCESS_KEY_ID: 'fixture', AWS_SECRET_ACCESS_KEY: 'fixture', AWS_ENDPOINT_URL_S3: 'https://storage.test' };
    globalThis.fetch = async (input, init) => {
        const request = input instanceof Request ? input : new Request(input, init);
        const url = new URL(request.url);
        if (url.hostname === 'fixture.hf.space') return new Response(bytes);
        if (url.hostname === 'moderation.test') {
            const digest = request.headers.get('x-content-sha256');
            moderatorRequests.push(`${request.method} ${url.pathname}`);
            if (request.method === 'POST') return Response.json({ id, digest, status: 'pending' }, { status: 202 });
            if (!ready) return Response.json({ error: 'qualification_required' }, { status: 503 });
            return Response.json({ digest, decision: 'allow', policyVersion: config.MODERATION_POLICY_VERSION,
                modelVersion: config.MODERATION_MODEL_VERSION, decodeComplete: true, frameCount: 121, framesChecked: 121,
                durationSeconds: 5.041667, codec: 'h264', pixelFormat: 'yuv420p' });
        }
        assert.equal(url.hostname, 'storage.test');
        if (request.method === 'PUT') { uploads++; return new Response(null, { status: 200 }); }
        if (!inventoryOnline) return new Response(null, { status: 400 });
        return new Response('<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>');
    };
    const retry = () => archiveVideo('https://fixture.hf.space/clip.mp4', { ...config, moderationJournal: new StoredModerationJournal(state) },
        [], undefined, 'GAME', { generationId, submittedAt });
    try {
        await assert.rejects(retry(), { code: 'moderation_pending' });
        await assert.rejects(retry(), /Videoarchiv nicht erreichbar/);
        inventoryOnline = true; ready = false;
        await assert.rejects(retry(), { code: 'moderation_unavailable' });
        assert.equal(uploads, 0, 'A prior approval cannot substitute for a fresh verdict.');
        ready = true;
        assert.match(await retry(), new RegExp(`${generationId}\\.mp4$`));
        assert.equal(uploads, 1);
        bytes[15] = 1;
        await assert.rejects(retry(), { code: 'moderation_rejected', message: /geändert/ });
        bytes[15] = 0;
        const [key, checkpoint] = Object.entries(state.data.get('moderation-checkpoints') as Record<string, { expiresAt: number; retainUntil: number }>)[0];
        assert.equal(checkpoint.retainUntil, retryUntil);
        checkpoint.expiresAt = Date.now() - 1;
        const journal = new StoredModerationJournal(state);
        assert.equal(await journal.cleanup(), retryUntil);
        assert.equal((await journal.load(key))?.expiresAt, checkpoint.expiresAt);
        await assert.rejects(retry(), { code: 'moderation_rejected', message: /abgelaufen/ });
        assert.equal(uploads, 1);
        assert.deepEqual(moderatorRequests, ['POST /jobs/validate', ...Array(3).fill(`GET /jobs/${id}`)]);
        checkpoint.retainUntil = Date.now() - 1;
        state.data.set('moderation-checkpoints', { [key]: checkpoint });
        assert.equal(await journal.cleanup(), undefined);
        assert.equal(await journal.load(key), undefined);
    } finally { globalThis.fetch = original; }
});

test('archive recovery adopts a legacy live ticket across a worker update', async () => {
    const state = storage(), journal = new StoredModerationJournal(state), original = globalThis.fetch;
    const digest = 'd'.repeat(64), previousKey = '1'.repeat(64), key = '2'.repeat(64);
    await journal.save(previousKey, { id, digest, expiresAt: Date.now() + 180_000 });
    try {
        globalThis.fetch = async (url, options) => {
            assert.equal(options?.method, 'GET');
            assert.equal(String(url), `https://moderation.test/jobs/${id}`);
            return Response.json({ digest, decision: 'allow' });
        };
        assert.deepEqual(await moderationRequest('https://moderation.test/jobs/validate', 'fixture', '{}', digest, undefined,
            { key, previousKey, journal, retainUntil: Date.now() + 420_000 }), { digest, decision: 'allow' });
        assert.equal((await journal.load(key))?.id, id);
    } finally { globalThis.fetch = original; }
});

test('real generation stays blocked when the release setting is absent, misspelled or scoped', () => {
    for (const AI_GENERATION_RELEASE of ['blocked', '', undefined, 'qualified ', 'true', 'bounded-validation']) {
        assert.throws(() => generationSafetyReady({ ...testModerationConfig, AI_PROVIDER: 'wan22', AI_GENERATION_RELEASE }));
    }
    assert.throws(() => generationSafetyReady({ AI_PROVIDER: 'wan22', AI_GENERATION_RELEASE: 'qualified' }));
    generationSafetyReady({ ...testModerationConfig, AI_PROVIDER: 'wan22' });
    generationSafetyReady({ AI_PROVIDER: 'mock', AI_GENERATION_RELEASE: 'blocked' });
});

test('blocked production quota is explicit and cannot reserve budget or query external HF accounts', async () => {
    const state = storage(), original = globalThis.fetch;
    globalThis.fetch = async () => { throw new Error('Blocked service must not contact HF'); };
    try {
        const services = new ServiceDurableObject({ storage: { ...state, getAlarm: async () => null, setAlarm: async () => {} } } as never,
            { ...testModerationConfig, AI_PROVIDER: 'wan22', AI_GENERATION_RELEASE: 'blocked' } as never);
        const request = (path: string) => services.fetch(new Request('https://internal' + path, { method: 'POST', body: JSON.stringify({ code: 'TEST', players: 2, rounds: 1 }) }));
        for (const path of ['/quota/display', '/quota/capacity']) {
            const response = await request(path); assert.equal(response.status, 200);
            const body = await response.json() as { aiRoundLimit: number; generationBlocked?: boolean };
            assert.equal(body.aiRoundLimit, 0); assert.equal(body.generationBlocked, true);
        }
        for (const path of ['/quota/reserve', '/quota/extend', '/quota/begin', '/quota/attempt']) assert.equal((await request(path)).status, 503);
        assert.equal(state.data.size, 0, 'No reservation writes while blocked');
    } finally { globalThis.fetch = original; }
});
