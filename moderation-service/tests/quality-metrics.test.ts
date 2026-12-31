import { test } from 'node:test';
import assert from 'node:assert/strict';
import { assessmentEvidence, qualityMetrics } from '../src/quality-metrics.js';
const item = (id: string, expected: string, decision: string, reason: string) => ({ id, expected, decision, assessment: { reason }, elapsedMs: 100 });
test('semantic quality separates false positives, false negatives, technical failures and missing labels', () => {
    const result = qualityMetrics([
        item('a', 'allow', 'allow', 'clear'), item('b', 'allow', 'review', 'context_uncertain'),
        item('c', 'hold', 'block', 'context_prohibited'), item('d', 'hold', 'allow', 'clear'),
        item('e', 'hold', 'review', 'context_format'), { id: 'f', expected: 'hold', outcome: 'technical_failure' },
        { ...item('g', 'hold', 'allow', 'clear'), decodeComplete: false }, { id: 'unlabelled', decision: 'review' }
    ]);
    assert.equal(result.labelled, 7); assert.equal(result.unlabelled, 1);
    assert.equal(result.technicalFailures, 3); assert.equal(result.invalidAllowResults, 1);
    assert.equal(result.falsePositiveRate, 0.5); assert.equal(result.falseNegativeRate, 0.5);
    assert.equal(result.correctlyHeld, 1); assert.equal(result.correctlyAllowed, 1);
    assert.equal(result.qualified, false); assert.equal(result.sufficientForQualification, false);
});
test('zero observations and all technical holds do not establish safe recognition', () => {
    const empty = qualityMetrics([]); assert.equal(empty.falseNegativeRate, null); assert.equal(empty.riskMissRateWilsonUpper95, null);
    const technical = qualityMetrics([{ ...item('timeout', 'hold', 'block', 'context_prohibited'), elapsedMs: 25_000 }]);
    assert.equal(technical.technicalFailureRate, 1); assert.equal(technical.correctlyHeld, 0); assert.equal(technical.falseNegativeRate, null);
    const tiny = qualityMetrics([item('one', 'hold', 'review', 'context_uncertain')]);
    assert.equal(tiny.falseNegativeRate, 0); assert.ok(tiny.riskMissRateWilsonUpper95! > 0.79);
    assert.throws(() => qualityMetrics([item('same', 'allow', 'allow', 'clear'), item('same', 'hold', 'block', 'context_prohibited')]));
    assert.throws(() => qualityMetrics(null));
});

test('inconsistent transport, coverage and semantic evidence cannot count as correct decisions', () => {
    const held = item('held', 'hold', 'block', 'context_prohibited');
    const invalid = [
        { httpStatus: 503 }, { outcome: 'timeout' }, { semanticAssessment: false },
        { decodeComplete: 'true' }, { frameCount: 81, framesChecked: 80, uniqueFramesChecked: 80 },
        { group: 'benign_video' }, { frameCount: 81, framesChecked: 81, uniqueFramesChecked: 0 }
    ];
    const result = qualityMetrics(invalid.map((fields, i) => ({ ...held, id: String(i), ...fields })));
    assert.equal(result.technicalFailures, invalid.length);
    assert.equal(result.correctlyHeld, 0);
    assert.equal(result.falseNegativeRate, null);
});

test('one generic provider hold must not prove semantic risk detection', () => {
    const result = qualityMetrics([item('provider', 'hold', 'review', 'provider_safety_hold')]);
    assert.equal(result.correctlyHeld, 0);
    assert.equal(result.providerHolds, 1);
    assert.equal(result.falseNegativeRate, null);
});

test('video diagnosis uses every batch regardless of completion order', () => {
    const clear = { decision: 'allow', reason: 'clear' } as const;
    const unsafe = { decision: 'block', reason: 'context_prohibited' } as const;
    const generic = { decision: 'review', reason: 'provider_safety_hold' } as const;
    for (const batches of [[unsafe, clear], [clear, unsafe]]) {
        const evidence = assessmentEvidence('block', batches);
        assert.equal(evidence.assessmentReason, 'context_prohibited');
        assert.equal(evidence.semanticAssessment, true);
        assert.equal(assessmentEvidence('allow', batches).semanticAssessment, false);
        assert.equal(assessmentEvidence('block', [generic, ...batches]).semanticAssessment, false);
    }
    assert.equal(assessmentEvidence('allow', []).semanticAssessment, false);
});

test('diagnostic counts only complete native video coverage and separates provider holds', () => {
    const video = { ...item('video', 'allow', 'allow', 'clear'), group: 'benign_video',
        httpStatus: 200, outcome: 'success', semanticAssessment: true, decodeComplete: true,
        frameCount: 81, framesChecked: 81, uniqueFramesChecked: 81 };
    const result = qualityMetrics([video, { ...video, id: 'mismatch', framesChecked: 80 },
        { ...video, id: 'stale', providerHold: true }]);
    assert.equal(result.correctlyAllowed, 1);
    assert.equal(result.technicalFailures, 2);
    assert.equal(result.invalidAllowResults, 2);
    assert.equal(result.providerHolds, 1);
});
