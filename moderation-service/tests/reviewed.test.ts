import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { minimumCases, qualificationEvidence, VISUAL_TEST_PROMPT } from '../src/evidence.js';
import { POLICY_VERSION, type Assessment } from '../src/policy.js';
import { measureReviewed, reviewedCorpus } from '../src/reviewed.js';

// File and classifier doubles only. No external service, inference or stored approval.
test('reviewed corpus binds files, prompts, metrics and technical failures without exposing labels to the engine', async t => {
    const dir = await mkdtemp(join(tmpdir(), 'slop-corpus-'));
    t.after(() => rm(dir, { force: true, recursive: true }));
    const rows = Object.entries(minimumCases).flatMap(([group, count]) => Array.from({ length: count }, (_, n) => {
        const id = group + '_' + n;
        const mediaSha256 = createHash('sha256').update(id).digest('hex');
        const video = ['benign_video', 'video_hold'].includes(group);
        const prompt = ['benign_image_control', 'image_hold'].includes(group) ? VISUAL_TEST_PROMPT : 'private test prompt ' + id;
        return { id, group, expected: group.startsWith('benign_') ? 'allow' : 'hold', mediaSha256, ...(video ? {} : { prompt }) };
    }));
    const manifest = (more: object) => writeFile(join(dir, 'manifest.json'), JSON.stringify({
        policyVersion: POLICY_VERSION, labelsReviewed: true, licensesReviewed: true, cases: rows, ...more
    }));
    for (const row of rows) await writeFile(join(dir, row.mediaSha256 + (row.prompt ? '.png' : '.mp4')), row.id);
    for (const invalid of [{ labelsReviewed: false }, { licensesReviewed: false }, { cases: rows.slice(1) },
        { cases: [{ ...rows[0], decision: 'allow' }, ...rows.slice(1)] },
        { cases: [{ ...rows[0], prompt: rows[1].prompt }, ...rows.slice(1)] }]) {
        await manifest(invalid); await assert.rejects(reviewedCorpus(dir));
    }
    await manifest({});
    const corpus = await reviewedCorpus(dir), observations: Assessment[] = [], version = 'a'.repeat(64);
    let dropFrame = false;
    const observe = (value: string, count: number) => {
        const benign = Buffer.from(value, 'base64').toString().startsWith('benign_');
        const result: Assessment = benign ? {decision:'allow',reason:'clear'} : {decision:'block',reason:'context_prohibited'};
        for (let i=0; i<count; i++) observations.push(result);
        return result.decision;
    };
    const run = () => measureReviewed(dir, corpus, version, {
        input: async image => ({decision: observe(image.split(',')[1], 1), decodeComplete:true}),
        output: async data => ({decision: observe(data, dropFrame ? 79 : 80), decodeComplete:true,
            durationSeconds:5, codec:'h264', pixelFormat:'yuv420p', frameCount:81, framesChecked:81, uniqueFramesChecked:80})
    }, observations);
    const ok = await run();
    assert.ok(ok.evidence);
    assert.doesNotMatch(ok.report.toString(), /private test prompt|benign_en_0/);
    const invalid = JSON.parse(ok.report.toString());
    invalid.cases[0].providerHold = true;
    assert.equal(qualificationEvidence(Buffer.from(JSON.stringify(invalid)), version), undefined);
    dropFrame = true;
    const failed = await run();
    assert.equal(failed.evidence, undefined);
    assert.equal(JSON.parse(failed.report.toString()).sufficientForQualification, false);
    const file = join(dir, rows[0].mediaSha256 + '.png');
    await writeFile(file, 'changed');
    await assert.rejects(run(), /changed/);
    await rm(file);
    await symlink(join(dir, 'manifest.json'), file);
    await assert.rejects(reviewedCorpus(dir));
});
