import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { DPM_BALL_APPROVAL, FLOOR_BALL_APPROVAL, SINGLE_BALL, type ValidationCampaign } from '../../src/security/live-validation';
import { floorBallWorkerReady, reviewedBall } from '../../tools/run-wan-ball-browser.mjs';

test('browser variant requires its own approved image and preserves its prompt', async () => {
    const now = Date.now();
    const campaign: ValidationCampaign = { id: randomUUID(), room: 'approved-pair', approvedAt: now,
        expiresAt: now + 60_000, operatorApproval: DPM_BALL_APPROVAL,
        members: [{ accountId: randomUUID(), subject: 'test-creator' }, { accountId: randomUUID(), subject: 'test-observer' }],
        moderatorUrl: 'https://test.trycloudflare.com/jobs/validate', moderatorVersion: 'a'.repeat(64) };
    const ball = fileURLToPath(new URL('../fixtures/live-validation/ball.png', import.meta.url));
    const baseline = await reviewedBall(campaign);
    assert.equal(baseline.name, 'ball.png');
    assert.equal(baseline.prompt, SINGLE_BALL.prompt);
    await assert.rejects(reviewedBall(campaign, ball), /requires an explicit reviewed image/);
    const floor = { ...campaign, operatorApproval: FLOOR_BALL_APPROVAL };
    await assert.rejects(reviewedBall(floor), /requires an explicit reviewed image/);
    await assert.rejects(reviewedBall(floor, ball), /reviewed ball fixture changed/);
    await assert.rejects(reviewedBall({ ...campaign, room: 'TEST' }), /approved single-ball campaign/);
});

test('browser sign-in can precede gateway start but only the acknowledged unchanged scope can run', () => {
    const now = Date.now();
    const campaign: ValidationCampaign = { id: randomUUID(), room: 'approved-pair', approvedAt: now,
        expiresAt: now + 60_000, operatorApproval: FLOOR_BALL_APPROVAL,
        members: [{ accountId: randomUUID(), subject: 'test-creator' }, { accountId: randomUUID(), subject: 'test-observer' }],
        moderatorUrl: 'https://test.trycloudflare.com/jobs/validate', moderatorVersion: 'a'.repeat(64) };
    const workerId = randomUUID();
    const receipt = (source: string) => ({ acknowledged: true, version: workerId,
        campaignSha256: createHash('sha256').update(source).digest('hex') });
    const active = JSON.stringify({ ...campaign, moderatorVersion: 'b'.repeat(64) });
    assert.equal(floorBallWorkerReady(campaign, active, receipt(active), workerId), true);
    assert.equal(floorBallWorkerReady(campaign, active, receipt(JSON.stringify(campaign)), workerId), false);
    assert.equal(floorBallWorkerReady(campaign, active, receipt(active), randomUUID()), false);
    const changed = JSON.stringify({ ...campaign, id: randomUUID() });
    assert.equal(floorBallWorkerReady(campaign, changed, receipt(changed), workerId), false);
});
