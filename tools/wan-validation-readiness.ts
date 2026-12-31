import { VACE } from '../src/ai/vace-comparison.js';
import { setTimeout as sleep } from 'node:timers/promises';
import { OFFICIAL_WAN_MODEL } from '../src/ai/official-producer.js';
import { OFFICIAL_WAN_STEPS } from '../src/ai/providers.js';
import { DPM_BALL_APPROVAL, DPM_BALL_SCHEDULER, GUIDANCE_BALL_APPROVAL, LOW_FLOW_PAIR_APPROVAL, FLOOR_BALL_APPROVAL, type ValidationCampaign } from '../src/security/live-validation.js';

export interface WanRuntime {
    sha?: string;
    stage?: string;
    hardware?: { current?: string | null; requested?: string | null };
}

export interface WanHealth {
    modelLoaded?: boolean;
    preparationOnly?: boolean;
    generationAvailable?: boolean;
    revision?: string;
    recipe?: { inferenceScheduler?: string; inferenceFlowShift?: number; guidanceScale?: number; steps?: number; frames?: number; fps?: number };
    gpuBudget?: { size?: string; decoratorSeconds?: number; quotaSeconds?: number };
}

export const WAN_STARTUP_WAIT_MS = 5 * 60_000;

interface ActivationIdentity {
    campaign: string;
    campaignSha256: string;
    revision: string;
    rollbackRelease: string;
    expiresAt: number;
    maximumVideos: number;
}

export function acknowledgedWanActivation(value: unknown, expected: ActivationIdentity, now = Date.now()) {
    if (!value || typeof value !== 'object') throw new Error('An acknowledged activation receipt is required');
    const receipt = value as Partial<ActivationIdentity> & { acknowledged?: boolean; requestedAt?: number; gpuRequests?: number };
    const { requestedAt } = receipt;
    if (receipt.acknowledged !== true || receipt.gpuRequests !== 0 || typeof requestedAt !== 'number'
        || !Number.isSafeInteger(requestedAt) || requestedAt > now || now >= expected.expiresAt
        || Object.entries(expected).some(([name, field]) => receipt[name as keyof ActivationIdentity] !== field)) {
        throw new Error('The saved activation does not match the reviewed window');
    }
    return { ...expected, requestedAt, gpuRequests: 0 };
}

export function wanRuntimeReady(runtime: WanRuntime | undefined, revision: string) {
    if (runtime?.hardware?.requested !== 'zero-a10g' || runtime.hardware.current && runtime.hardware.current !== 'zero-a10g'
        || runtime.sha && runtime.sha !== revision) throw new Error('Exact reviewed free public runtime required');
    if (runtime.stage === 'RUNNING') return runtime.sha === revision && runtime.hardware.current === 'zero-a10g';
    if (['RUNNING_BUILDING', 'RUNNING_APP_STARTING', 'BUILDING', 'APP_STARTING'].includes(runtime.stage || '')) return false;
    throw new Error('The reviewed Wan runtime is not starting or running');
}

export function wanHealthReady(health: WanHealth | null, approval: ValidationCampaign['operatorApproval'], preparation: boolean) {
    if (health?.modelLoaded !== true) return false;
    if (health.revision !== (approval === VACE.approval ? VACE.revision : OFFICIAL_WAN_MODEL.revision)) throw new Error('The active runtime does not use the fixed Wan model');
    if (approval === VACE.approval) {
        const r = health.recipe;
        if (r?.inferenceScheduler !== 'UniPCMultistepScheduler' || r.inferenceFlowShift !== 3 || r.steps !== VACE.steps
            || r.guidanceScale !== 5 || r.frames !== 81 || r.fps !== 16) throw new Error('Unexpected VACE recipe');
    }
    const floorBall = approval === FLOOR_BALL_APPROVAL;
    const lowFlow = floorBall || approval === LOW_FLOW_PAIR_APPROVAL;
    const dpm = lowFlow || approval === DPM_BALL_APPROVAL;
    if (dpm || approval === GUIDANCE_BALL_APPROVAL) {
        const recipe = health.recipe;
        const steps = floorBall ? OFFICIAL_WAN_STEPS : 28;
        if (recipe?.guidanceScale !== 6.5 || recipe.steps !== steps || recipe.frames !== 121 || recipe.fps !== 24)
            throw new Error('The active runtime does not use the fixed higher-guidance recipe');
        if (dpm && recipe.inferenceScheduler !== DPM_BALL_SCHEDULER)
            throw new Error('The active runtime does not use the fixed DPM++ scheduler');
        if (lowFlow && recipe.inferenceFlowShift !== 3)
            throw new Error('The active runtime does not use the reviewed reduced-resolution flow shift');
        // Older reports did not expose this field; their revision is still pinned.
        if (approval === DPM_BALL_APPROVAL && recipe.inferenceFlowShift !== undefined && recipe.inferenceFlowShift !== 5)
            throw new Error('The active runtime does not use the previously approved flow shift');
    }
    const budget = health.gpuBudget;
    const reservation = approval === VACE.approval ? VACE.reservationSeconds : 120;
    if (budget?.size !== 'large' || budget.quotaSeconds !== reservation || ![reservation / 1.5, reservation].includes(budget.decoratorSeconds ?? 0))
        throw new Error(`The active runtime has no verified reservation of ${reservation} ZeroGPU seconds`);
    return health.preparationOnly === preparation && health.generationAvailable === !preparation;
}

export async function waitForWanActivation(probe: () => Promise<boolean>, deadline: number, interval = 5_000) {
    while (Date.now() < deadline) {
        if (await probe() && Date.now() < deadline) return;
        const remaining = deadline - Date.now();
        if (remaining > 0) await sleep(Math.min(interval, remaining));
    }
    throw new Error('Wan activation was accepted but runtime readiness did not confirm before the deadline. Inspect the receipt before any new action.');
}
