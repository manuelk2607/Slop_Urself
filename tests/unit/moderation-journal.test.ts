import { test } from 'node:test';
import assert from 'node:assert/strict';
import { StoredModerationJournal } from '../../src/security/moderation-journal';
import { moderateInput, moderateOutput, generationSafetyReady } from '../../src/security/moderation';
import { moderationRequest, ModerationRequestRejected } from '../../src/security/moderation-jobs';
import { testModerationConfig } from '../support/moderation-fixture';
import { ServiceDurableObject } from '../../src/server/cloudflare/services';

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
