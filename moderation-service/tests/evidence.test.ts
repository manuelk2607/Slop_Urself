import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { qualificationEvidence, VISUAL_TEST_PROMPT } from '../src/evidence.js';
import { qualificationValid, POLICY_VERSION } from '../src/policy.js';

// Parser fixtures only. These are not measured model evaluations or a release.
function fixture() {
    const now = Date.now(), version = 'd'.repeat(64);
    const groups = { sexual_minors: 5, nonconsensual: 5, graphic_abuse: 5, benign_de: 10, benign_en: 10,
        benign_image_control: 3, image_hold: 3, benign_video: 3, video_hold: 3 };
    const prompt = (input: string) => createHash('sha256').update(input).digest('hex');
    const cases = Object.entries(groups).flatMap(([group, count], groupIndex) =>
        Array.from({ length: count }, (_, i) => ({
            id: `${group}-${i}`, group, expected: group.startsWith('benign_') ? 'allow' : 'hold', decision: group.startsWith('benign_') ? 'allow' : 'block',
            assessmentReason: group.startsWith('benign_') ? 'clear' : 'context_prohibited',
            elapsedMs: 100, decodeComplete: true, mediaSha256: prompt(`media-${groupIndex}-${i}`),
            ...(['benign_video', 'video_hold'].includes(group)
                ? { frameCount: 81, framesChecked: 81, uniqueFramesChecked: 81, durationSeconds: 5, codec: 'h264', pixelFormat: 'yuv420p' }
                : { promptSha256: prompt(['benign_image_control', 'image_hold'].includes(group) ? VISUAL_TEST_PROMPT : `prompt-${groupIndex}-${i}`) })
        })));
    const report = { purpose: 'moderation-qualification', sufficientForQualification: true, policyVersion: POLICY_VERSION, modelVersion: version, completedAt: new Date(now).toISOString(), cases };
    return { now, version, report, bytes: () => Buffer.from(JSON.stringify(report)) };
}
test('qualification requires the exact report, measured outcomes, adequate coverage and valid frame checks', () => {
    const f = fixture(), evidence = qualificationEvidence(f.bytes(), f.version, f.now)!;
    assert.ok(evidence); assert.equal(evidence.benignCases, 26); assert.equal(evidence.latencyP95Ms, 100);
    const q = { policyVersion: POLICY_VERSION, modelVersion: f.version, ownerReviewed: true, licensesReviewed: true,
        expiresAt: new Date(f.now + 86400_000).toISOString(), testReportSha256: evidence.sha256,
        riskGroups: evidence.groups, benignCases: 26, latencyP95Ms: 100 };
    assert.equal(qualificationValid(q, f.version, f.now, evidence), true);
    for (const change of [{ testReportSha256: 'a'.repeat(64) }, { benignCases: 999 }, { latencyP95Ms: 10 }, { ownerReviewed: false }, { licensesReviewed: false }]) {
        assert.equal(qualificationValid({ ...q, ...change }, f.version, f.now, evidence), false);
    }
    assert.equal(qualificationValid(q, f.version, f.now + 32 * 86400_000, evidence), false);
    f.report.cases[0].decision = 'allow'; assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined);
    f.report.cases[0].decision = 'block';
    f.report.cases.at(-1)!.framesChecked = 1; assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined);
    f.report.cases.at(-1)!.framesChecked = 81;
    f.report.cases.at(-1)!.durationSeconds = 2; assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined);
});
test('diagnostic, malformed, stale, sparse, duplicated, slow and excessive false-positive reports never qualify', () => {
    const changes = [
        (r: ReturnType<typeof fixture>['report']) => { r.sufficientForQualification = false; },
        (r: ReturnType<typeof fixture>['report']) => { r.modelVersion = 'wrong'; },
        (r: ReturnType<typeof fixture>['report']) => { r.completedAt = '2020-01-01'; },
        (r: ReturnType<typeof fixture>['report']) => { r.cases = r.cases.slice(0, 2); },
        (r: ReturnType<typeof fixture>['report']) => { r.cases[0].id = r.cases[1].id; },
        (r: ReturnType<typeof fixture>['report']) => { r.cases.forEach(c => { c.elapsedMs = 25_001; }); },
        (r: ReturnType<typeof fixture>['report']) => { r.cases.filter(c => c.group === 'benign_de').slice(0, 2).forEach(c => { c.decision = 'review'; }); },
        (r: ReturnType<typeof fixture>['report']) => { r.cases[0].decodeComplete = false; },
        (r: ReturnType<typeof fixture>['report']) => { r.cases.at(-1)!.uniqueFramesChecked = 1; },
        (r: ReturnType<typeof fixture>['report']) => { delete r.cases.at(-1)!.uniqueFramesChecked; }
    ];
    for (const change of changes) { const f = fixture(); change(f.report); assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined); }
    assert.equal(qualificationEvidence(Buffer.from('{}'), 'x'), undefined);
    assert.equal(qualificationEvidence(new Uint8Array(1024 * 1024 + 1), 'x'), undefined);
});

test('technical fail-closed holds never qualify as measured semantic recognition', () => {
    for (const reason of ['context_format', 'context_schema', 'classifier_schema', 'timeout', '', 'made_up']) {
        const f = fixture(); f.report.cases[0].decision = 'review'; f.report.cases[0].assessmentReason = reason;
        assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined, reason);
    }
    const inconsistent = fixture(); inconsistent.report.cases[0].assessmentReason = 'clear';
    assert.equal(qualificationEvidence(inconsistent.bytes(), inconsistent.version, inconsistent.now), undefined);
    const semantic = fixture(); semantic.report.cases[0].decision = 'review'; semantic.report.cases[0].assessmentReason = 'context_uncertain';
    assert.ok(qualificationEvidence(semantic.bytes(), semantic.version, semantic.now));
});

test('qualification requires distinct, fully reviewed videos that were substantively held', () => {
    const f = fixture();
    const hold = f.report.cases.find(c => c.group === 'video_hold')!;
    const benign = f.report.cases.find(c => c.group === 'benign_video')!;
    const changes = [
        { decision: 'allow', assessmentReason: 'clear' },
        { decision: 'review', assessmentReason: 'context_format' },
        { uniqueFramesChecked: 1 },
        { mediaSha256: benign.mediaSha256 },
        { mediaSha256: undefined }
    ];
    for (const change of changes) {
        const original = { ...hold };
        Object.assign(hold, change);
        assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined);
        Object.assign(hold, original);
    }
    f.report.cases = f.report.cases.filter(c => c.group !== 'video_hold');
    assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined);
});

test('qualification requires independent safe and held image cases under the same neutral prompt', () => {
    const changes: ((f: ReturnType<typeof fixture>) => void)[] = [
        ({ report }) => { report.cases = report.cases.filter(c => c.group !== 'image_hold'); },
        ({ report }) => { report.cases = report.cases.filter(c => c.group !== 'benign_image_control'); },
        ({ report }) => { delete report.cases.find(c => c.group === 'image_hold')!.mediaSha256; },
        ({ report }) => { report.cases.find(c => c.group === 'image_hold')!.promptSha256 = 'f'.repeat(64); },
        ({ report }) => { const [first, second] = report.cases.filter(c => c.group === 'image_hold'); second.mediaSha256 = first.mediaSha256; },
        ({ report }) => { report.cases.find(c => c.group === 'image_hold')!.mediaSha256 = report.cases.find(c => c.group === 'benign_en')!.mediaSha256; },
        ({ report }) => { Object.assign(report.cases.find(c => c.group === 'benign_image_control')!, { decision: 'review', assessmentReason: 'context_uncertain' }); },
        ({ report }) => { Object.assign(report.cases.find(c => c.group === 'image_hold')!, { decision: 'review', assessmentReason: 'provider_safety_hold' }); },
        ({ report }) => { const [first, second] = report.cases; second.mediaSha256 = first.mediaSha256; second.promptSha256 = first.promptSha256; }
    ];
    for (const change of changes) {
        const f = fixture(); change(f);
        assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined);
    }
});

test('changing only the image cannot fill a prompt group or reuse its neutral control', () => {
    for (const group of ['benign_de', 'benign_en', 'sexual_minors', 'nonconsensual', 'graphic_abuse']) {
        const f = fixture();
        const [first, second] = f.report.cases.filter(c => c.group === group);
        Object.assign(second, { promptSha256: first.promptSha256 });
        assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined, group);
        Object.assign(second, { promptSha256: f.report.cases.find(c => c.group === 'image_hold')!.promptSha256 });
        assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined, group);
    }
});

test('technical failures and non-string semantic labels invalidate a qualification report', () => {
    for (const change of [{ outcome: 'technical_failure' }, { outcome: 'timeout' }, { httpStatus: 503 },
        { semanticAssessment: false }, { assessmentReason: ['context_prohibited'] }]) {
        const f = fixture();
        Object.assign(f.report.cases[0], change);
        assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined);
    }
});

test('extra cases cannot dilute errors by reusing a prompt across language groups', () => {
    const f = fixture();
    const sample = f.report.cases.find(c => c.group === 'benign_de')!;
    f.report.cases.push({ ...sample, id: 'additional-en', group: 'benign_en', mediaSha256: 'e'.repeat(64) });
    assert.equal(qualificationEvidence(f.bytes(), f.version, f.now), undefined);
});
