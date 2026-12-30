import { normalizeImage } from '../../src/security/images';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { vaceComparisonPermit } from '../../src/ai/official-producer';
import { verifyProducerPermit } from '../../src/security/producer-claims';
import { FLOOR_BALL } from '../../src/security/live-validation';
import { buildVideoPrompt } from '../../src/shared/video-prompt';

const secret = crypto.randomUUID(), campaign = crypto.randomUUID(), job = crypto.randomUUID();
const prompt = buildVideoPrompt(FLOOR_BALL.prompt);
test('VACE rejects other images before signing', async () => {
    await assert.rejects(vaceComparisonPermit(secret, campaign, job, 'account-a', new Uint8Array(32), prompt));
});

const path = process.env.SLOP_VACE_REVIEWED_FIXTURE;
test('Worker and producer agree on the scoped comparison and reject cross-use', {skip: !path}, async () => {
    const canonical = await normalizeImage('data:image/png;base64,' + readFileSync(path!, 'base64'));
    const bytes = Buffer.from(canonical.split(',')[1], 'base64');
    await assert.rejects(vaceComparisonPermit(secret, campaign, job, 'account-a', bytes, prompt + '!'));
    const token = await vaceComparisonPermit(secret, campaign, job, 'account-a', bytes, prompt);
    await assert.rejects(verifyProducerPermit(token, secret));
    const check = spawnSync(process.env.SLOP_VACE_PYTHON || 'python3', ['-c', `
import json, sys
from vace_floor_ball import validate_vace_permit, reviewed_arguments, PROMPT
import hashlib, base64
token, secret, campaign, job, encoded = json.load(sys.stdin)
data = base64.b64decode(encoded)
reviewed_arguments(data)
if validate_vace_permit(token, secret, 'account-a', campaign, job, hashlib.sha256(data).hexdigest(), PROMPT, 1) != job:
    sys.exit(1)
`], { cwd: 'wan-service', input: JSON.stringify([token, secret, campaign, job, bytes.toString("base64")]) });
    assert.equal(check.status, 0);
});
