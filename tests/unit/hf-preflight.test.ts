import assert from 'node:assert/strict';
import { test } from 'node:test';
import { HfPreflight, quotaProbeDebit, readOnlyHfFetch } from '../../src/auth/hf-preflight';

test('HF preflight blocks inference, redirects, other hosts and unexpected methods before sending credentials', async () => {
    let calls = 0;
    const safe = readOnlyHfFetch(async (_request, options) => { calls++; assert.equal(options?.redirect, 'manual'); return Response.json({}); });
    for (const url of ['https://huggingface.co/api/jobs', 'https://hf.co/api/whoami-v2', 'https://evil.test/oauth/token',
        'https://huggingface.co/api/whoami-v2?token=private', 'https://huggingface.co/api/whoami-v2#fragment', 'https://user:secret@huggingface.co/oauth/token']) {
        await assert.rejects(safe(url));
    }
    await assert.rejects(safe('https://huggingface.co/oauth/token'));
    await assert.rejects(safe('https://huggingface.co/api/whoami-v2', { method: 'POST' }));
    assert.equal(calls, 0);
    await safe('https://huggingface.co/api/whoami-v2'); assert.equal(calls, 1);
});

test('quota probe distinguishes one observed debit from reset, foreign use and inconsistent counters', () => {
    const now = Date.parse('2026-12-12T18:00:00Z'), resetsAt = '2026-12-13T00:00:00Z';
    const before = { base: 300, current: 300, resetsAt: null, runs: { remaining: 5 } };
    const charged = { ...before, current: 296, resetsAt, runs: { remaining: 4, resetsAt } };
    assert.equal(quotaProbeDebit(before, charged, 5, true, now), true);
    assert.equal(quotaProbeDebit(before, before, 5, false, now), true);
    assert.equal(quotaProbeDebit(before, charged, 5, false, now), false);
    assert.equal(quotaProbeDebit(before, before, 5, true, now), false);
    assert.equal(quotaProbeDebit(before, { ...charged, current: 292 }, 5, true, now), false);
    assert.equal(quotaProbeDebit(before, { ...charged, runs: { remaining: 5 } }, 5, true, now), false);
    assert.equal(quotaProbeDebit({ ...before, resetsAt: '2026-12-12T18:01:00Z' }, charged, 5, true, now), false);
    assert.equal(quotaProbeDebit(before, charged, 5, true, Date.parse(resetsAt)), false);
    const drift = { ...charged, resetsAt: '2026-12-13T00:00:00.900Z', runs: { ...charged.runs, resetsAt: '2026-12-13T00:00:01.100Z' } };
    assert.equal(quotaProbeDebit(charged, drift, 5, false, now), true);
    assert.equal(quotaProbeDebit(charged, { ...drift, resetsAt: '2026-12-13T00:00:02.001Z' }, 5, false, now), false);
    assert.equal(quotaProbeDebit(charged, { ...drift, resetsAt: null }, 5, false, now), false);
});

function fixture(shared = false, remaining = 300) {
    const original = globalThis.fetch, now = Date.now;
    let time = now(), devices = 0;
    Date.now = () => time;
    const upstream: string[] = [];
    globalThis.fetch = readOnlyHfFetch(async input => {
        const request = new Request(input), url = new URL(request.url); upstream.push(url.pathname);
        if (url.pathname === '/oauth/device') {
            const slot = ++devices;
            return Response.json({ device_code: `fixture-device-${slot}`, user_code: `TEST-000${slot}`, verification_uri: 'https://huggingface.co/oauth/device', interval: 5, expires_in: 300 });
        }
        if (url.pathname === '/oauth/token') {
            const params = new URLSearchParams(await request.text());
            return Response.json({ access_token: `fixture-bearer-${params.get('device_code')!.slice(-1)}`, expires_in: 28800, token_type: 'Bearer' });
        }
        const id = shared ? '1' : request.headers.get('authorization')?.slice(-1);
        if (url.pathname === '/oauth/userinfo') return Response.json({ sub: `hf-${id}`, preferred_username: `Test${id}` });
        if (url.pathname === '/api/whoami-v2') return Response.json({ id: `hf-${id}`, name: `Test${id}` });
        if (url.pathname === '/api/spaces/zero-gpu/quota') return Response.json({ base: 300, current: remaining, resetsAt: null, runs: { remaining: remaining ? 5 : 0 } });
        throw new Error('Unexpected network access');
    });
    const probe = new HfPreflight({ AUTH_COOKIE_SECRET: 'fixture-secret-for-preflight-at-least-32', HF_OAUTH_CLIENT_ID: 'test-public-client' }, 'http://127.0.0.1:3398');
    return { probe, upstream, advance: () => { time += 6000; }, restore: () => { probe.close(); globalThis.fetch = original; Date.now = now; } };
}

test('two-account preflight verifies real code paths but never calls inference or claims billing proof', async () => {
    const f = fixture();
    try {
        await f.probe.start('A'); await f.probe.start('A'); await f.probe.start('B');
        assert.equal(f.upstream.filter(path => path === '/oauth/device').length, 2);
        f.advance(); await f.probe.poll('A'); await f.probe.poll('B');
        const status = JSON.stringify(await f.probe.status());
        assert.doesNotMatch(status, /fixture-bearer|fixture-device|connection|nonce|accountId/);
        const result = await f.probe.check();
        assert.equal(result.distinctAccounts, true); assert.equal(result.foreignCredentialRejected, true);
        assert.equal(result.jobOwnersVerified, true); assert.equal(result.swappedJobRejected, true);
        assert.equal(result.before.A.remaining, 300); assert.equal(result.after.B.remaining, 300);
        assert.equal(result.billingVerified, false); assert.equal(result.liveGenerationCalls, 0); assert.equal(result.generationRelease, false);
        assert.doesNotMatch(JSON.stringify(result), /fixture-bearer|fixture-device|Test1|Test2|hf-1|hf-2/);
        const comparison = await f.probe.compareProxy(async tokens => {
            assert.deepEqual(tokens, ['fixture-bearer-1', 'fixture-bearer-2']);
            return { samples: 6, gpuCalls: 0 };
        });
        assert.deepEqual(comparison, { samples: 6, gpuCalls: 0 });
        f.probe.close(); await assert.rejects(f.probe.status(), /closed/);
    } finally { f.restore(); }
});

test('shared accounts fail; empty quota does not manufacture job verification', async () => {
    for (const shared of [true, false]) {
        const f = fixture(shared, 0);
        try {
            await f.probe.start('A'); await f.probe.start('B'); f.advance(); await f.probe.poll('A'); await f.probe.poll('B');
            if (shared) {
                await assert.rejects(f.probe.check(), /different HF accounts/);
                await assert.rejects(f.probe.compareProxy(async () => assert.fail('same account reached observation')), /different HF accounts/);
            }
            else { const result = await f.probe.check(); assert.equal(result.jobOwnersVerified, false); assert.ok(result.localJobCheckSkipped); assert.equal(result.billingVerified, false); }
        } finally { f.restore(); }
    }
});
