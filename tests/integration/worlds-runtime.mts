import assert from 'node:assert/strict';
import { PGlite } from '@electric-sql/pglite';
import { Response } from 'miniflare';
import { SignJWT } from 'jose';
import { cloudflareRuntime } from '../support/cloudflare';
import { PROFILE_SCHEMA, PROFILE_MIGRATIONS } from '../../src/database/schema';
import { WORLDS_SCHEMA } from '../../src/database/worlds-schema';
import { worldsConfig } from '../../src/auth/worlds';
import { SESSION_COOKIE, token } from '../../src/auth/worlds-shared/oidc.ts';
import { hash } from '../../src/auth/worlds-shared/store.ts';
import { GUIDANCE_BALL_APPROVAL } from '../../src/security/live-validation';

const origin = 'https://slop-pilot.test', host = 'ep-worlds-runtime.neon.tech';
const profileId = crypto.randomUUID();
const now = Date.now();
const campaign = { id: crypto.randomUUID(), room: 'approved-pair', operatorApproval: GUIDANCE_BALL_APPROVAL,
    approvedAt: now, expiresAt: now + 600_000, moderatorUrl: 'https://worlds-test.trycloudflare.com/jobs/validate',
    moderatorVersion: 'a'.repeat(64), members: [
        { accountId: profileId, subject: 'hf-fixture-a' }, { accountId: crypto.randomUUID(), subject: 'hf-fixture-b' }
    ] };
const bindings = { WORLDS_PILOT_ENABLED: 'true', WORLDS_PILOT_ORIGIN: origin,
    WORLDS_PILOT_DATABASE_HOST: host, DATABASE_URL: 'postgresql://test:test@' + host + '/test',
    WORLDS_ISSUER: 'https://identity.test/auth', WORLDS_CLIENT_ID: 'slop-pilot', WORLDS_RESOURCE: origin + '/api',
    AUTH_MODE: '', AUTH_COOKIE_SECRET: 'runtime-signing-fixture-at-least-32-characters',
    AI_PROVIDER: 'wan22', HF_TOKEN: 'server-token-must-never-be-used', HF_OAUTH_CLIENT_ID: 'test-public-client',
    AI_GENERATION_RELEASE: 'bounded-validation', LIVE_VALIDATION_CAMPAIGN: JSON.stringify(campaign) };
const db = new PGlite();
let runtime: Awaited<ReturnType<typeof cloudflareRuntime>> | undefined;
let hfRequests = 0;
try {
    for (const statement of [PROFILE_SCHEMA, ...PROFILE_MIGRATIONS, ...WORLDS_SCHEMA]) await db.exec(statement);
    await db.query("INSERT INTO user_profiles (id,name,username_key,password_hash) VALUES ($1,'Pilot','pilot','fixture')", [profileId]);
    await db.query("INSERT INTO worlds_identity_links (issuer,subject,local_user_id) VALUES ($1,'worlds-subject',$2)", [bindings.WORLDS_ISSUER, profileId]);
    const config = worldsConfig(bindings, async (sql, values) => (await db.query<Record<string, unknown>>(sql, values)).rows)!;
    const raw = token(), key = await hash(raw), csrf = token();
    await config.store.putSession(key, {issuer: bindings.WORLDS_ISSUER, sub: 'worlds-subject', csrf, expires: Date.now() + 600_000});
    runtime = await cloudflareRuntime({ bindings, outboundService: async request => {
        const url = new URL(request.url);
        if (url.hostname === 'huggingface.co') {
            hfRequests++;
            if (url.pathname === '/oauth/token')
                return Response.json({ access_token: 'hf-fixture-token', token_type: 'Bearer', expires_in: 3600 });
            assert.equal(request.headers.get('authorization'), 'Bearer hf-fixture-token');
            if (url.pathname === '/oauth/userinfo') return Response.json({ sub: 'hf-fixture-a', preferred_username: 'FixtureA' });
            if (url.pathname === '/api/spaces/zero-gpu/quota')
                return Response.json({ base: 300, current: 300, resetsAt: null, runs: { remaining: 8 } });
            assert.equal(url.pathname, '/api/whoami-v2', 'The Worlds fixture must never reach an inference endpoint.');
            return Response.json({ id: 'hf-fixture-a', name: 'FixtureA' });
        }
        assert.ok([host, 'api.neon.tech'].includes(url.hostname), 'Unexpected outbound service in the Worlds fixture');
        assert.ok(request.headers.get('neon-connection-string')?.includes('@' + host + '/test'));
        const {query, params} = await request.json() as {query: string; params: unknown[]};
        const result = await db.query<Record<string, unknown>>(query, params);
        return Response.json({fields: result.fields, rows: result.rows.map(row => result.fields.map(({name, dataTypeID}) => {
            const value = row[name];
            if (value === null) return null;
            if ([114, 3802].includes(dataTypeID)) return JSON.stringify(value);
            return typeof value === 'boolean' ? (value ? 't' : 'f') : String(value);
        })), rowCount: result.rows.length, command: 'SELECT'});
    } });
    const headers = {origin, cookie: SESSION_COOKIE + '=' + raw};
    const play = () => runtime!.dispatchFetch(origin + '/auth/worlds/play?ui_locales=de', {
        method: 'POST', headers: {...headers, 'content-type': 'application/x-www-form-urlencoded'},
        body: new URLSearchParams({csrf}).toString(), redirect: 'manual'
    });
    const started = await play();
    assert.equal(started.status, 303);
    assert.equal(started.headers.get('location'), '/');
    const session = await runtime.dispatchFetch(origin + '/api/session', {headers});
    assert.equal(session.status, 200);
    const { account } = await session.json() as { account: { id: string; identityVerified: boolean } };
    assert.equal(account.id, profileId);
    assert.equal(account.identityVerified, true);
    const refreshed = await runtime.dispatchFetch(origin + '/api/session', {
        method: 'POST', headers, body: JSON.stringify({mode: 'refresh'})
    });
    assert.equal(refreshed.status, 200);
    const { identityVerified, ...publicAccount } = account;
    assert.deepEqual(await refreshed.json(), { account: publicAccount, source: 'worlds', identityVerified });
    assert.equal(refreshed.headers.get('set-cookie'), null);
    const upgrade = await runtime.dispatchFetch(origin + '/ws/SS01', {headers: {...headers, upgrade: 'websocket'}});
    assert.equal(upgrade.status, 101);
    const socket = upgrade.webSocket!;
    socket.accept();
    async function expectCommand(event: string) {
        const message = new Promise<void>((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('Missing ' + event)), 5000);
            function onMessage(message: {data: unknown}) {
                if (JSON.parse(String(message.data)).type !== event) return;
                socket.removeEventListener('message', onMessage);
                clearTimeout(timeout);
                resolve();
            }
            socket.addEventListener('message', onMessage);
        });
        socket.send(JSON.stringify({type: 'createRoom', payload: {}}));
        await message;
    }
    await expectCommand('hfRequired');
    const legacyToken = await new SignJWT({name: 'Pilot', role: 'player', av: '0'})
        .setProtectedHeader({alg: 'HS256'}).setIssuer('slopurself').setAudience('game').setSubject(profileId)
        .setExpirationTime('5m').sign(new TextEncoder().encode(bindings.AUTH_COOKIE_SECRET));
    socket.send(JSON.stringify({type: 'refreshAuth', payload: {token: legacyToken}}));
    await expectCommand('hfRequired');
    const admissionPath = origin + '/api/hf/validation?status=job';
    const anonymousProbe = await runtime.dispatchFetch(admissionPath);
    assert.equal(anonymousProbe.status, 401);
    assert.equal(anonymousProbe.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await anonymousProbe.json(), { phase: 'auth', code: 'sign_in_required' });
    const otherProfile = crypto.randomUUID();
    await db.query("INSERT INTO user_profiles (id,name,username_key) VALUES ($1,'Visitor','visitor')", [otherProfile]);
    await db.query("INSERT INTO worlds_identity_links (issuer,subject,local_user_id) VALUES ($1,'other-subject',$2)", [bindings.WORLDS_ISSUER, otherProfile]);
    const otherSession = token();
    await config.store.putSession(await hash(otherSession), {issuer: bindings.WORLDS_ISSUER, sub: 'other-subject', csrf: token(), expires: Date.now() + 600_000});
    const outsideProbe = await runtime.dispatchFetch(admissionPath, { headers: { cookie: SESSION_COOKIE + '=' + otherSession } });
    assert.equal(outsideProbe.status, 403);
    assert.equal(outsideProbe.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await outsideProbe.json(), { phase: 'scope', code: 'validation_unavailable' });
    assert.equal(hfRequests, 0, 'Rejected validation status requests must not call HF.');
    const unlinkedProbe = await runtime.dispatchFetch(admissionPath, { headers });
    assert.equal(unlinkedProbe.status, 503);
    assert.equal((await unlinkedProbe.json() as { phase: string }).phase, 'credential');
    const startHf = await runtime.dispatchFetch(origin + '/api/hf/connect', { method: 'POST', headers });
    assert.equal(startHf.status, 200);
    const authorization = new URL((await startHf.json() as { url: string }).url);
    const nonce = startHf.headers.getSetCookie()[0].split(';')[0];
    const callback = await runtime.dispatchFetch(origin + '/api/hf/callback?' + new URLSearchParams({
        state: authorization.searchParams.get('state')!, code: 'fixture-code'
    }), { headers: { cookie: nonce }, redirect: 'manual' });
    assert.equal(callback.headers.get('location'), '/?hf=connected');
    const connection = callback.headers.getSetCookie().find(value => value.startsWith('slop_hf='))!.split(';')[0];
    const beforeAdmission = hfRequests;
    const probe = await runtime.dispatchFetch(admissionPath, { headers: { cookie: headers.cookie + '; ' + connection } });
    assert.equal(probe.status, 200);
    assert.deepEqual(await probe.json(), { admission: 'absent', billingVerified: false });
    assert.equal(hfRequests, beforeAdmission, 'The slot probe must not read quota or call inference.');
    const loggedOut = await runtime.dispatchFetch(origin + '/api/session', {method: 'DELETE', headers});
    assert.equal(loggedOut.status, 200);
    assert.equal(await config.store.getSession(key), null);
    await expectCommand('authExpired');
    const expired = await play();
    assert.equal(expired.status, 401);
    assert.equal(expired.headers.get('set-cookie'), null);
    assert.match(await expired.text(), /Deine Sitzung in Slop Urself ist abgelaufen.*href="\/auth\/start\?ui_locales=de"/s);
    console.log('PASS: workerd verifies Worlds login, personal HF, read-only admission and reauthentication after logout.');
} finally {
    await runtime?.dispose();
    await db.close();
}
