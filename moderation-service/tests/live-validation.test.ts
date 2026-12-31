import { awaitReview, pendingReview, recordReview } from '../../tools/review-validation-output.mjs';
import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { createHash, randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { validationModerator } from '../src/live-validation.js';
import { measureFixtureBall } from '../src/fixture-ball-motion.js';
import { POLICY_VERSION } from '../src/policy.js';
import { ManagedModerationError } from '../src/managed.js';
import { readValidationQuota } from '../../tools/read-validation-quota.mjs';
const execute = promisify(execFile);
const hash = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
async function makeBallClip(path: string, movement: number, chroma = 25, trajectory = 'sin(T*6)', floorMovement?: number) {
    const yellowDisk = (x: number, y: number, amplitude: number, radius: number, foreground: number, background: number | string) => {
        const distanceY = `Y-${y}-(${amplitude})*(${trajectory})`;
        return `if(lte((X-${x})*(X-${x})+(${distanceY})*(${distanceY}),${radius ** 2}),${foreground},${background})`;
    };
    const background = floorMovement === undefined ? 25 : `if(lt(Y,58+(${floorMovement})*(${trajectory})),46,110)`;
    const luma = yellowDisk(48, 48, movement, 10, 210, background);
    const blue = yellowDisk(24, 24, movement / 2, 5, chroma, 128);
    await execute('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i',
        `nullsrc=s=96x96:r=24,geq=lum='${luma}':cb='${blue}':cr=128`,
        '-frames:v', '121', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path], { timeout: 10_000 });
}
test('finite moderator rejects unknown inputs and keeps complete output private until exact operator review, including restart', async t => {
    const directory = await mkdtemp(join(tmpdir(), 'slop-bounded-test-'));
    const previousDb = new DatabaseSync(join(directory, 'bindings.sqlite'));
    try {
        previousDb.exec(`CREATE TABLE output_receipts (
            job TEXT PRIMARY KEY, received_at INTEGER NOT NULL, status TEXT NOT NULL,
            updated_at INTEGER NOT NULL, duration_seconds REAL, checked_frames INTEGER
        );`);
    } finally { previousDb.close(); }
    const id = randomUUID(), accountA = randomUUID(), accountB = randomUUID(), jobId = randomUUID(), oldJob = randomUUID();
    const secret = 'isolated-validation-protocol-fixture-secret-only-32', version = 'a'.repeat(64);
    const image = `data:image/png;base64,${(await readFile('../tests/fixtures/live-validation/ball.png')).toString('base64')}`;
    let inputs = 0, outputs = 0;
    const options = { id, expiresAt: Date.now() + 3600_000, secret, version, directory, cases: [
        { accountId: accountA, pixelSha256: 'f6860b738a396c974dd4bf5dcb102d5bc1bab769c532e5afc4b74749226efa03', prompt: 'Exact reviewed fixture.', measureBall: true, floorReference: true },
        { accountId: accountB, pixelSha256: '9ac5fd4a9da300556a44726fbf719441ca212627be9640965e2276951256c3d3', prompt: 'Other exact fixture.' }],
        engine: { input: async () => { inputs++; return { decision: 'allow', decodeComplete: true }; }, output: async () => { outputs++; return { decision: 'allow', decodeComplete: true, codec: 'h264', pixelFormat: 'yuv420p', durationSeconds: 5.04, frameCount: 121, framesChecked: 121 }; } } };
    let server = await validationModerator(options);
    const start = async () => { server.listen(0, '127.0.0.1'); await once(server, 'listening'); const a = server.address(); assert.ok(a && typeof a !== 'string'); return `http://127.0.0.1:${a.port}`; };
    let root = await start();
    const close = () => new Promise<void>(r => { server.closeAllConnections(); server.close(() => r()); });
    t.after(async () => { await close(); await rm(directory, { recursive: true, force: true }); });
    const request = async (payload: object, authorization = secret, scoped = true) => {
        const body = JSON.stringify({ policyVersion: POLICY_VERSION, modelVersion: version, validationScope: id, jobId, accountId: accountA, ...payload });
        const digest = hash(body), headers = { authorization: `Bearer ${authorization}`, 'content-type': 'application/json', 'x-content-sha256': digest, ...(scoped ? { 'x-live-validation': id } : {}) };
        const post = await fetch(root + '/jobs/validate', { method: 'POST', headers, body });
        return { post, digest, headers };
    };
    const input = { stage: 'input', image, prompt: 'Exact reviewed fixture.' };
    const health = await fetch(root + '/health', { headers: { authorization: `Bearer ${secret}`, 'x-live-validation': id } });
    assert.equal(health.status, 200); assert.equal((await health.json() as { qualifiedForGeneralUse: boolean }).qualifiedForGeneralUse, false);
    assert.equal((await request(input, 'wrong')).post.status, 401);
    assert.equal((await request(input, secret, false)).post.status, 503);
    assert.equal((await request({ ...input, prompt: 'Unknown action' })).post.status, 503);
    assert.equal((await request({ ...input, accountId: randomUUID() })).post.status, 503);
    assert.equal(inputs, 0);
    const first = await request(input); assert.equal(first.post.status, 202);
    const ticket = await first.post.json() as { id: string };
    const get = (path: string, headers: HeadersInit) => fetch(root + path, { headers });
    const receipts = () => {
        const db = new DatabaseSync(join(directory, 'bindings.sqlite'), { readOnly: true });
        try {
            return db.prepare('SELECT job,status,duration_seconds,checked_frames,ball_motion FROM output_receipts').all().map(row => ({ ...row }));
        } finally { db.close(); }
    };
    await until(async () => (await get('/jobs/' + ticket.id, first.headers)).status === 200);
    const recoveredInput = await get('/jobs/lookup', first.headers);
    assert.equal(recoveredInput.status, 202);
    assert.deepEqual(await recoveredInput.json(), { id: ticket.id, digest: first.digest, status: 'pending' });
    assert.equal(inputs, 1);
    assert.equal((await request({ ...input, jobId: randomUUID() })).post.status, 503);
    assert.deepEqual(receipts(), []);
    const observation = { generationId: jobId, phase: 'before', at: new Date(Date.now() - 1000).toISOString(), accounts: [
        { role: 'creator', quota: { base: 300, current: 215, resetsAt: null, runs: { remaining: 7 } } },
        { role: 'observer', quota: { base: 300, current: 300, resetsAt: null, runs: { remaining: 8 } } }
    ] };
    const observe = (payload: object, overrides: Record<string, string> = {}) => {
        const body = JSON.stringify(payload);
        return fetch(root + '/quota/observation', { method: 'POST', body, headers: {
            'content-type': 'application/json', authorization: `Bearer ${secret}`, 'x-live-validation': id,
            'x-content-sha256': hash(body), ...overrides
        } });
    };
    assert.equal((await observe(observation, { authorization: 'Bearer wrong' })).status, 401);
    assert.equal((await observe(observation, { 'x-live-validation': randomUUID() })).status, 503);
    assert.equal((await observe(observation, { 'x-content-sha256': 'c'.repeat(64) })).status, 503);
    assert.equal((await observe({ ...observation, generationId: randomUUID() })).status, 404);
    assert.equal((await observe({ ...observation, accounts: [observation.accounts[0], observation.accounts[0]] })).status, 503);
    assert.equal((await observe({ ...observation, accountName: 'not stored' })).status, 204);
    assert.equal((await observe(observation)).status, 204);
    const bindingPath = join(directory, 'bindings.sqlite');
    assert.equal(readValidationQuota(bindingPath, jobId, 120).status, 'incomplete');
    const after = { ...observation, phase: 'after', outcome: 'video_ready', at: new Date().toISOString(), accounts: [
        { ...observation.accounts[0], quota: { ...observation.accounts[0].quota, current: 126, runs: { remaining: 6 } } },
        observation.accounts[1]
    ] };
    assert.equal((await observe({ ...after, phase: 'before', outcome: undefined })).status, 409);
    assert.equal((await observe(after)).status, 204);
    assert.equal((await get('/quota/observation', first.headers)).status, 404);
    const fixture = join(directory, 'fixture.mp4');
    await makeBallClip(fixture, 15, 25, undefined, 0);
    const video = await readFile(fixture);
    const outputPayload = { stage: 'output', mime: 'video/mp4', video: video.toString('base64') };
    const changedOutput = { ...outputPayload, video: Buffer.concat([video, Buffer.from('different')]).toString('base64') };
    const outputDigest = hash(JSON.stringify({ policyVersion: POLICY_VERSION, modelVersion: version,
        validationScope: id, jobId, accountId: accountA, ...outputPayload }));
    const verifyAbsence = (generation: string, credential = secret) => get('/jobs/lookup', {
        authorization: `Bearer ${credential}`, 'x-live-validation': id, 'x-content-sha256': outputDigest,
        'x-slop-output-job': generation
    });
    assert.equal((await verifyAbsence(jobId, 'wrong')).status, 401);
    const foreign = await verifyAbsence(randomUUID());
    assert.equal(foreign.status, 404);
    assert.deepEqual(await foreign.json(), {});
    const absent = await verifyAbsence(jobId);
    assert.equal(absent.status, 404);
    assert.deepEqual(await absent.json(), { status: 'not_received', digest: outputDigest, validationScope: id, jobId });
    const output = await request(outputPayload);
    assert.equal(output.post.status, 202); const outTicket = await output.post.json() as { id: string };
    assert.equal((await request(changedOutput)).post.status, 503);
    const duplicate = await request(outputPayload);
    assert.equal(duplicate.post.status, 202);
    assert.equal((await duplicate.post.json() as { id: string }).id, outTicket.id);
    const alreadyReceived = await verifyAbsence(jobId);
    assert.equal(alreadyReceived.status, 202);
    assert.deepEqual(await alreadyReceived.json(), { id: outTicket.id, digest: output.digest, status: 'pending' });
    await until(async () => {
        if (receipts()[0]?.status !== 'review_required') return false;
        return hash(await readFile(join(directory, jobId + '.mp4'))) === hash(video);
    });
    assert.equal((await get('/jobs/' + outTicket.id, output.headers)).status, 202);
    const recordedMotion = receipts()[0].ball_motion;
    assert.equal(typeof recordedMotion, 'string');
    const motion = JSON.parse(recordedMotion as string);
    assert.equal(motion.trackedFrames, 121);
    assert.ok(motion.verticalPercent > 29 && motion.verticalPercent < 33);
    assert.ok(motion.horizontalPercent < 1);
    assert.equal(motion.floorRelative.trackedFrames, 121);
    assert.ok(motion.floorRelative.backgroundVerticalPercent <= 1);
    const awaitingReview = { job: jobId, status: 'review_required', duration_seconds: 5.04, checked_frames: 121, ball_motion: recordedMotion };
    assert.deepEqual(receipts(), [awaitingReview]);
    assert.equal((await request(changedOutput)).post.status, 503);
    await writeFile(join(directory, 'output-approvals.json'), JSON.stringify([{ jobId, sha256: 'f'.repeat(64), operatorApproved: true, reviewedAt: Date.now() }]));
    assert.equal((await get('/jobs/' + outTicket.id, output.headers)).status, 202);
    options.engine.input = async () => { throw Error('provider failed'); };
    const second = await request({ stage: 'input', accountId: accountB, jobId: oldJob,
        image: `data:image/png;base64,${(await readFile('../tests/fixtures/live-validation/cube.png')).toString('base64')}`, prompt: 'Other exact fixture.' });
    assert.equal(second.post.status, 202);
    const failed = second;
    const path = '/jobs/' + (await failed.post.json() as { id: string }).id;
    await until(async () => (await get(path, failed.headers)).status === 503);
    for (const route of [path, '/jobs/lookup']) {
        const response = await get(route, failed.headers);
        assert.equal(response.status, 503);
        assert.deepEqual(await response.json(), { status: 'failed', digest: failed.digest });
    }
    const oldReview = join(directory, oldJob + '.mp4'), otherFile = join(directory, randomUUID() + '.mp4');
    const oldTime = new Date(Date.now() - 7 * 60_000);
    for (const path of [oldReview, otherFile]) { await writeFile(path, video); await utimes(path, oldTime, oldTime); }
    await close();
    const interruptedDb = new DatabaseSync(join(directory, 'bindings.sqlite'));
    try { interruptedDb.prepare("UPDATE output_receipts SET status='received' WHERE job=?").run(jobId); }
    finally { interruptedDb.close(); }
    server = await validationModerator(options); root = await start();
    const restartedDb = new DatabaseSync(bindingPath, { readOnly: true });
    try {
        const records = restartedDb.prepare('SELECT observation FROM quota_observations WHERE job=? ORDER BY phase DESC').all(jobId);
        assert.deepEqual(records.map(row => JSON.parse(String(row.observation))), [observation, after]);
    } finally { restartedDb.close(); }
    const comparison = readValidationQuota(bindingPath, jobId, 120);
    assert.equal(comparison.personalDebitObserved, true);
    assert.deepEqual(comparison.accounts?.map(account => [account.role, account.secondsUsed, account.runsUsed]),
        [['creator', 89, 1], ['observer', 0, 0]]);
    assert.equal(comparison.excessSeconds, 0);
    const overrun = readValidationQuota(bindingPath, jobId, 80);
    assert.equal(overrun.status, 'inconclusive');
    assert.equal(overrun.personalDebitObserved, false);
    assert.equal(overrun.creatorOnlyBalanceDrop, true);
    assert.equal(overrun.excessSeconds, 9);
    assert.equal(readValidationQuota(bindingPath, randomUUID(), 120).status, 'incomplete');
    await until(async () => readFile(oldReview).then(() => false, (err: NodeJS.ErrnoException) => err.code === 'ENOENT'));
    assert.deepEqual(await readFile(otherFile), video);
    assert.deepEqual(await readFile(join(directory, jobId + '.mp4')), video);
    assert.equal((await get('/jobs/' + outTicket.id, output.headers)).status, 202);
    assert.deepEqual(receipts(), [awaitingReview]);
    assert.equal((await request({ ...input, jobId: randomUUID() })).post.status, 503);
    await writeFile(join(directory, 'output-approvals.json'), JSON.stringify([{ jobId, sha256: hash(video), operatorApproved: true, reviewedAt: Date.now() }]));
    const [approved, concurrentApproval] = await Promise.all([
        get('/jobs/' + outTicket.id, output.headers), get('/jobs/' + outTicket.id, output.headers)
    ]);
    assert.equal(approved.status, 200);
    assert.equal(concurrentApproval.status, 200);
    const recoveredOutput = await get('/jobs/lookup', output.headers);
    assert.equal(recoveredOutput.status, 202);
    assert.deepEqual(await recoveredOutput.json(), { id: outTicket.id, digest: output.digest, status: 'pending' });
    const result = await approved.json() as Record<string, unknown>;
    assert.equal(result.decision, 'allow'); assert.equal(result.validationScope, id); assert.equal(result.framesChecked, 121);
    assert.equal(result.evaluationOnly, undefined); assert.equal(result.ball_motion, undefined); assert.equal(outputs, 1);
    await assert.rejects(readFile(join(directory, jobId + '.mp4')), { code: 'ENOENT' });
    assert.equal((await get('/jobs/' + outTicket.id, output.headers)).status, 200);
    assert.deepEqual(receipts(), [{ ...awaitingReview, status: 'approved' }]);
    assert.equal((await fetch(root + '/' + jobId + '.mp4')).status, 401);
});

async function pendingOutput(t: TestContext, requireFirstReview = false, outputError?: Error) {
    const directory = await mkdtemp(join(tmpdir(), 'slop-pending-review-'));
    const id = randomUUID(), accountId = randomUUID(), secondAccountId = randomUUID(), jobId = randomUUID(), version = 'b'.repeat(64);
    const secret = 'isolated-validation-protocol-fixture-secret-only-32';
    const prompt = 'Exact reviewed fixture.';
    const image = `data:image/png;base64,${(await readFile('../tests/fixtures/live-validation/ball.png')).toString('base64')}`;
    const server = await validationModerator({
        id, expiresAt: Date.now() + 3600_000, secret, version, directory, requireFirstReview, cases: [
            { accountId, pixelSha256: 'f6860b738a396c974dd4bf5dcb102d5bc1bab769c532e5afc4b74749226efa03', prompt },
            { accountId: secondAccountId, pixelSha256: 'f6860b738a396c974dd4bf5dcb102d5bc1bab769c532e5afc4b74749226efa03', prompt }
        ],
        engine: {
            input: async () => ({ decision: 'allow', decodeComplete: true }),
            output: async () => {
                if (outputError) throw outputError;
                return { decision: 'allow', decodeComplete: true, codec: 'h264', pixelFormat: 'yuv420p', durationSeconds: 5.04, frameCount: 121, framesChecked: 121 };
            }
        }
    });
    t.after(async () => { await new Promise<void>(r => server.close(() => r())); await rm(directory, { recursive: true, force: true }); });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    assert.ok(address && typeof address !== 'string');
    const root = `http://127.0.0.1:${address.port}`;
    const submit = async (payload: object) => {
        const body = JSON.stringify({ jobId, accountId, validationScope: id, policyVersion: POLICY_VERSION, modelVersion: version, ...payload });
        const headers = { authorization: `Bearer ${secret}`, 'content-type': 'application/json', 'x-live-validation': id, 'x-content-sha256': hash(body) };
        const submission = await fetch(root + '/jobs/validate', { method: 'POST', headers, body });
        return { submission, headers };
    };
    const request = async (payload: object) => {
        const { submission, headers } = await submit(payload);
        assert.equal(submission.status, 202);
        const ticket = await submission.json() as { id: string };
        return { headers, poll: () => fetch(root + '/jobs/' + ticket.id, { headers }) };
    };
    const input = await request({ stage: 'input', image, prompt });
    await until(async () => (await input.poll()).status === 200);
    const bytes = Buffer.from('simulated output');
    const output = await request({ stage: 'output', mime: 'video/mp4', video: bytes.toString('base64') });
    const path = join(directory, jobId + '.mp4');
    if (!outputError) await until(() => readFile(path).then(file => file.equals(bytes), () => false));
    const secondJob = randomUUID();
    await writeFile(join(directory, 'campaign.json'), JSON.stringify({id, expiresAt: Date.now()+3600000}));
    return { directory, output, path, jobId, bytes,
        submitSecond: () => submit({ stage: 'input', accountId: secondAccountId, jobId: secondJob, image, prompt }),
        moderateSecond: () => request({ stage: 'input', accountId: secondAccountId, jobId: secondJob, image, prompt }) };
}

test('an output provider timeout is diagnosable locally while the failed clip stays private', async t => {
    const warning = t.mock.method(console, 'warn', (_message: string) => {});
    const error = new ManagedModerationError('provider_timeout', undefined, 'gemini');
    error.message = 'private provider content';
    const { output, path, jobId } = await pendingOutput(t, false, error);
    await until(async () => (await output.poll()).status === 503);
    assert.equal(warning.mock.callCount(), 1);
    assert.deepEqual(JSON.parse(warning.mock.calls[0].arguments[0]), {
        event: 'validation_output_moderation_failed', jobId, code: 'provider_timeout', provider: 'gemini'
    });
    await assert.rejects(readFile(path), { code: 'ENOENT' });
    assert.doesNotMatch(await (await output.poll()).text(), /provider_timeout|private provider content/);
});

test('the second comparison cannot reach input moderation until the first clip is approved', async t => {
    const { directory, output, jobId, bytes, submitSecond, moderateSecond } = await pendingOutput(t, true);
    assert.equal((await submitSecond()).submission.status, 503);
    await writeFile(join(directory, 'output-approvals.json'), JSON.stringify([
        { jobId, sha256: hash(bytes), operatorApproved: true, reviewedAt: Date.now() }
    ]));
    assert.equal((await output.poll()).status, 200);
    const second = await moderateSecond();
    await until(async () => (await second.poll()).status === 200);
});

test('a late approval cannot release the output between cleanup runs', async t => {
    const { directory, output, path, jobId, bytes } = await pendingOutput(t);
    const past = new Date(Date.now() - 6 * 60_000 - 1000);
    await utimes(path, past, past);
    await writeFile(join(directory, 'output-approvals.json'), JSON.stringify([{ jobId, sha256: hash(bytes), operatorApproved: true, reviewedAt: Date.now() }]));
    const expired = await output.poll();
    assert.equal(expired.status, 503);
    assert.deepEqual(await expired.json(), { status: 'failed', digest: output.headers['x-content-sha256'] });
    await assert.rejects(readFile(path), { code: 'ENOENT' });
    assert.equal((await output.poll()).status, 503);
});

test('an exact operator rejection is terminal and removes the private review file', async t => {
    const { directory, output, path, jobId, bytes } = await pendingOutput(t);
    const decisions = join(directory, 'output-approvals.json');
    const exact = { jobId, sha256: hash(bytes), reviewedAt: Date.now() };
    await writeFile(decisions, JSON.stringify([{ ...exact, sha256: 'f'.repeat(64), operatorApproved: false }]));
    assert.equal((await output.poll()).status, 202);
    await writeFile(decisions, JSON.stringify([{ ...exact, operatorApproved: true }, { ...exact, operatorApproved: false }]));
    const declined = await output.poll();
    assert.equal(declined.status, 200);
    assert.deepEqual(await declined.json().then(({ decision, operatorRejected }) => ({ decision, operatorRejected })),
        { decision: 'review', operatorRejected: true });
    await assert.rejects(readFile(path), { code: 'ENOENT' });
    await writeFile(decisions, JSON.stringify([{ ...exact, operatorApproved: true }]));
    assert.equal((await (await output.poll()).json()).operatorRejected, true);
});

async function until(condition: () => Promise<boolean>) {
    for (let i = 0; i < 60; i++) {
        if (await condition()) return;
        await new Promise(r => setTimeout(r, 50));
    }
    throw Error('Fixture job did not finish');
}

test('fixture measurement separates completed hops from jitter, an unfinished hop and an untrackable object', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'slop-ball-metrics-'));
    try {
        const [hops, jitter, unfinished, gray] = ['hops', 'jitter', 'unfinished', 'gray'].map(name => join(directory, name + '.mp4'));
        await makeBallClip(hops, -10, 25, 'between(T,0.6,1.6)*sin(PI*(T-0.6))+between(T,2.3,3.3)*sin(PI*(T-2.3))');
        await makeBallClip(jitter, 1);
        await makeBallClip(unfinished, -10, 25, 'gte(T,2)');
        await makeBallClip(gray, 15, 128);
        const bounce = await measureFixtureBall(hops);
        assert.equal(bounce.trackedFrames, 121);
        assert.ok(bounce.horizontalPercent !== null && bounce.horizontalPercent < 1);
        assert.ok(bounce.hopHeightsInBallDiameters);
        assert.equal(bounce.hopHeightsInBallDiameters.length, 2);
        assert.ok(bounce.hopHeightsInBallDiameters.every(height => height > 0.4 && height < 0.6));
        assert.equal(bounce.settledAtEnd, true);
        assert.deepEqual((await measureFixtureBall(jitter)).hopHeightsInBallDiameters, []);
        const lifted = await measureFixtureBall(unfinished);
        assert.deepEqual(lifted.hopHeightsInBallDiameters, []);
        assert.equal(lifted.settledAtEnd, false);
        assert.deepEqual(await measureFixtureBall(gray), { trackedFrames: 0, horizontalPercent: null, verticalPercent: null,
            hopHeightsInBallDiameters: null, settledAtEnd: null });
        await assert.rejects(measureFixtureBall(gray, AbortSignal.abort()));
    } finally { await rm(directory, { recursive: true, force: true }); }
});


test('floor reference separates real hops from identical movement of the background', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'slop-floor-ball-metrics-'));
    try {
        const trajectory = 'between(T,0.6,1.6)*sin(PI*(T-0.6))+between(T,2.3,3.3)*sin(PI*(T-2.3))';
        const [real, camera, unknown] = ['real', 'camera', 'no-seam'].map(name => join(directory, name + '.mp4'));
        await makeBallClip(real, -10, 25, trajectory, 0);
        await makeBallClip(camera, -10, 25, trajectory, -10);
        await makeBallClip(unknown, -10, 25, trajectory);
        const fixed = await measureFixtureBall(real, undefined, true);
        const moving = await measureFixtureBall(camera, undefined, true);
        const missing = await measureFixtureBall(unknown, undefined, true);
        assert.equal(fixed.hopHeightsInBallDiameters?.length, 2);
        assert.equal(moving.hopHeightsInBallDiameters?.length, 2);
        assert.equal(fixed.floorRelative?.trackedFrames, 121);
        const trueHops = fixed.floorRelative?.hopHeightsInBallDiameters;
        assert.equal(trueHops?.length, 2);
        assert.ok(trueHops?.every(height => height > 0.4 && height < 0.6));
        assert.ok((fixed.floorRelative?.backgroundVerticalPercent ?? Infinity) <= 1);
        assert.equal(moving.floorRelative?.trackedFrames, 121);
        assert.ok((moving.floorRelative?.backgroundVerticalPercent ?? 0) > 8);
        assert.deepEqual(moving.floorRelative?.hopHeightsInBallDiameters, []);
        assert.equal(moving.floorRelative?.settledAtEnd, true);
        assert.equal(missing.floorRelative?.hopHeightsInBallDiameters, null);
        assert.equal(missing.floorRelative?.settledAtEnd, null);
    } finally { await rm(directory, { recursive: true, force: true }); }
});

test('a failed attempt can debit only the creator without proving a counted run', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'quota-failed-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const path = join(dir, 'fixture.sqlite'), id = randomUUID();
    const db = new DatabaseSync(path);
    try {
        db.exec('CREATE TABLE quota_observations (job TEXT, phase TEXT, observation TEXT)');
        const save = db.prepare('INSERT INTO quota_observations VALUES (?, ?, ?)');
        for (const phase of ['before', 'after']) {
            const after = phase === 'after';
            save.run(id, phase, JSON.stringify({
                generationId: id, phase, at: new Date(after ? 2000 : 1000).toISOString(),
                outcome: after ? 'provider_failed' : undefined,
                accounts: ['creator', 'observer'].map(role => ({ role, quota: {
                    base: 300, current: after && role === 'creator' ? 251.040976 : 300,
                    resetsAt: null, runs: { remaining: 8 }
                } }))
            }));
        }
    } finally { db.close(); }
    const result = readValidationQuota(path, id, 90);
    assert.equal(result.creatorOnlyBalanceDrop, true);
    assert.equal(result.singleRunObserved, false);
    assert.equal(result.personalDebitObserved, false);
    assert.equal(result.status, 'inconclusive');
});

test('interactive operator decision is bound to the exact pending clip and cannot be overwritten', async t => {
    const { directory, jobId, output, bytes } = await pendingOutput(t);
    await until(async () => { try { return !!pendingReview(directory, jobId); } catch { return false; } });
    const review = pendingReview(directory, jobId);
    await assert.rejects(awaitReview(directory, randomUUID()));
    assert.deepEqual(await awaitReview(directory, review.id), review);
    assert.equal(review.sha256, hash(bytes));
    assert.ok(review.deadline <= Date.now() + 360000);
    assert.throws(() => pendingReview(directory, randomUUID()));
    assert.throws(() => recordReview(review, 'yes'));
    assert.equal((await output.poll()).status, 202);
    recordReview(review, 'FREIGEBEN');
    assert.throws(() => recordReview(review, 'ABLEHNEN'), { code: 'EEXIST' });
    assert.equal((await (await output.poll()).json()).decision, 'allow');
    assert.throws(() => pendingReview(directory, jobId));
});

test('operator cannot approve swapped previews or renew the deadline', async t => {
    const { directory, jobId, output, path } = await pendingOutput(t);
    await until(async () => { try { return !!pendingReview(directory, jobId); } catch { return false; } });
    const review = pendingReview(directory, jobId);
    await writeFile(path, 'different');
    assert.throws(() => recordReview(review, 'FREIGEBEN'));
    await writeFile(join(directory, 'campaign.json'), JSON.stringify({id:review.id, expiresAt: Date.now()-1}));
    assert.throws(() => pendingReview(directory, jobId));
    assert.equal((await output.poll()).status, 202);
});

test('local decline is final even alongside an earlier matching approval', async t => {
    const { directory, jobId, output } = await pendingOutput(t);
    const { id } = JSON.parse(await readFile(join(directory, 'campaign.json'), 'utf8'));
    const review = await awaitReview(directory, id);
    await writeFile(join(directory, 'output-approvals.json'), JSON.stringify([{
        jobId, sha256: review.sha256, operatorApproved: true, reviewedAt: Date.now()
    }]));
    recordReview(review, 'ABLEHNEN');
    const result = await (await output.poll()).json();
    assert.equal(result.operatorRejected, true);
    assert.equal(result.decision, 'review');
});
