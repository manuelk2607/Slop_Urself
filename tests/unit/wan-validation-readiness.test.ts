import assert from 'node:assert/strict';
import { test } from 'node:test';
import { OFFICIAL_WAN_MODEL } from '../../src/ai/official-producer.js';
import { DPM_BALL_APPROVAL, DPM_BALL_SCHEDULER, LOW_FLOW_PAIR_APPROVAL } from '../../src/security/live-validation.js';
import { wanHealthReady, wanRuntimeReady, waitForWanActivation } from '../../tools/wan-validation-readiness.js';

const revision = '33ab07b4fc6f975a94a84c65ad0570966347bd16';
const hardware = { current: 'zero-a10g', requested: 'zero-a10g' };
const recipe = { inferenceScheduler: DPM_BALL_SCHEDULER, guidanceScale: 6.5, steps: 28, frames: 121, fps: 24 };
const active = { modelLoaded: true, preparationOnly: false, generationAvailable: true, revision: OFFICIAL_WAN_MODEL.revision,
    recipe, gpuBudget: { size: 'large', decoratorSeconds: 80, quotaSeconds: 120 } };

test('only the running pinned ZeroGPU Space is ready', () => {
    assert.equal(wanRuntimeReady({ stage: 'RUNNING_APP_STARTING', sha: revision, hardware }, revision), false);
    assert.equal(wanRuntimeReady({ stage: 'RUNNING', sha: revision, hardware }, revision), true);
    assert.throws(() => wanRuntimeReady({ stage: 'RUNNING', sha: 'a'.repeat(40), hardware }, revision), /reviewed free public runtime/);
    assert.throws(() => wanRuntimeReady({ stage: 'RUNNING', sha: revision, hardware: { ...hardware, current: 'a10g-small' } }, revision), /reviewed free public runtime/);
    assert.throws(() => wanRuntimeReady({ stage: 'RUNTIME_ERROR', sha: revision, hardware }, revision), /not starting or running/);
});

test('Wan activation requires the live model, exact solver, bounded budget and active health flags', () => {
    const preparing = { ...active, preparationOnly: true, generationAvailable: false };
    assert.equal(wanHealthReady(preparing, DPM_BALL_APPROVAL, true), true);
    assert.equal(wanHealthReady(preparing, DPM_BALL_APPROVAL, false), false);
    assert.equal(wanHealthReady({ ...active, modelLoaded: false }, DPM_BALL_APPROVAL, false), false);
    assert.equal(wanHealthReady(active, DPM_BALL_APPROVAL, false), true);
    assert.throws(() => wanHealthReady({ ...active, recipe: { ...recipe, inferenceScheduler: 'UniPCMultistepScheduler' } }, DPM_BALL_APPROVAL, false), /DPM\+\+ scheduler/);
    assert.equal(wanHealthReady({ ...active, recipe: { ...recipe, inferenceFlowShift: 5 } }, DPM_BALL_APPROVAL, false), true);
    assert.throws(() => wanHealthReady({ ...active, recipe: { ...recipe, inferenceFlowShift: 3 } }, DPM_BALL_APPROVAL, false), /flow shift/);
    assert.throws(() => wanHealthReady({ ...active, revision: 'a'.repeat(40) }, DPM_BALL_APPROVAL, false), /fixed Wan model/);
    assert.throws(() => wanHealthReady({ ...active, gpuBudget: { ...active.gpuBudget, quotaSeconds: 121 } }, DPM_BALL_APPROVAL, false), /120 ZeroGPU seconds/);
});

test('activation observes temporary unavailability and never retries a terminal mismatch', async () => {
    let probes = 0;
    await waitForWanActivation(async () => ++probes === 3, Date.now() + 2000, 0);
    assert.equal(probes, 3);
    await assert.rejects(waitForWanActivation(async () => { ++probes; throw new Error('drift'); }, Date.now() + 2000, 0), /drift/);
    assert.equal(probes, 4);
    await assert.rejects(waitForWanActivation(async () => { ++probes; return true; }, Date.now()), /before the deadline/);
    assert.equal(probes, 4);
});

test('the two-account comparison rejects missing or previous sampling settings', () => {
    assert.throws(() => wanHealthReady(active, LOW_FLOW_PAIR_APPROVAL, false), /flow shift/);
    assert.throws(() => wanHealthReady({ ...active, recipe: { ...recipe, inferenceFlowShift: 5 } }, LOW_FLOW_PAIR_APPROVAL, false), /flow shift/);
    assert.equal(wanHealthReady({ ...active, recipe: { ...recipe, inferenceFlowShift: 3 } }, LOW_FLOW_PAIR_APPROVAL, false), true);
});
