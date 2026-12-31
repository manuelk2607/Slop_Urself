import { VACE } from './vace-comparison';
import { fetchGpuQuota, requireFreeValidationBudget } from './quota';
import { preparedImageSize } from './images';
import { validateImage } from './image-input';
import { normalizeImage } from '../security/images';
import { moderateInput, validatePrompt, type ModerationConfig } from '../security/moderation';
import { approvedProvider, verifyProviderIdentity, verifyWanParameters, verifyPinnedProvider, ProviderTrustError, type ProviderIdentity } from './provider-trust';
import { boundedJson } from '../server/body';
import { GradioProviderError as AiProviderError, isGradioEventId, readQueueResult } from './gradio';
import { logAiEvent, type AiTelemetry } from './telemetry';
import { AI_JOB_MAX_AGE_MS, type AiProgress } from '../shared/generation';
import { buildVideoPrompt, VIDEO_NEGATIVE_PROMPT } from '../shared/video-prompt';
import { vaceComparisonPermit, officialPermit, requireControlledWan, validationTransportPermit } from './official-producer';
import { validationBalanceHold, validationScope, validationMember, validationInput } from '../security/live-validation';
import { personalHfHeaders } from './personal-headers';
import { probePersonalProxy } from './personal-proxy';
export { buildVideoPrompt } from '../shared/video-prompt';
import { Provider, ProviderConfig, DEFAULT_PROVIDER_CHAIN, parseProviderChain, videoDuration, providerName, providerSpace, providerEndpoint, providerSteps, providerGpuSeconds } from './providers';
export { DEFAULT_PROVIDER_CHAIN, parseProviderChain } from './providers';

export interface AiConfig extends ProviderConfig, ModerationConfig {
    WAN_PRODUCER_SECRET?: string;
    AI_PROVIDER?: string;
    AI_PROVIDER_CHAIN?: string;
    HF_TOKEN?: string;
    HF_SPACE_ID?: string;
    HF_PREDICT_ENDPOINT?: string;
    LTX_DURATION?: string;
    LTX_HEIGHT?: string;
    LTX_WIDTH?: string;
    LTX_GUIDANCE?: string;
    LTX_FRAMES?: string;
    LTX_ENHANCE_PROMPT?: string;
}

export { MAX_IMAGE_BYTES, validateImage } from './image-input';
export { AI_JOB_MAX_AGE_MS } from '../shared/generation';
export const AI_RETRY_MS = 15_000;
export interface AiJob {
    providerIdentity?: ProviderIdentity;
    provider: Provider;
    root: string;
    endpoint: string;
    eventId?: string;
    sessionHash?: string;
    submittedAt: number;
    status: 'submitting' | 'running' | 'complete' | 'failed';
    seed: number;
    steps: number;
    durationSeconds: number;
    videoUrl?: string;
}
// Include queueing and transport in one deadline across all reconnects.
// Completed media retains its separate archive/moderation recovery window.
export function remainingResultMs(job: AiJob, now = Date.now()) {
    const limit = job.provider === 'wan22-official' ? 4 * 60_000 : AI_JOB_MAX_AGE_MS;
    return Math.max(0, job.submittedAt + limit - now);
}
export interface AiLifecycle {
    saveJob?(job: AiJob): Promise<void>;
    context?: AiTelemetry;
    resultTimeoutMs?: number;
}
export class AiPendingError extends Error {
    constructor(public job: AiJob) { super('Die Videoerstellung läuft noch. Der bestehende Auftrag wird erneut abgefragt.'); }
}
export class AiExpiredError extends Error {
    constructor() { super('Die Wartezeit ist abgelaufen. Der Auftragsstatus ist unklar. GPU-Zeit kann verbraucht sein. Bitte nicht erneut absenden.'); }
}
class AiHttpError extends Error {
    constructor(public status: number) { super(`Hugging Face HTTP ${status}`); }
}
const HF_SPACE_ROOT = /^https:\/\/[a-z0-9-]+\.hf\.space(?:\/--replicas\/[a-z0-9][a-z0-9-]{0,79})?$/;
const GENERATED_SESSION_HASH = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const jobFields = (job: AiJob, lifecycle: AiLifecycle) => ({ ...lifecycle.context, provider: job.provider,
    steps: job.steps, durationSeconds: job.durationSeconds, elapsedMs: Math.max(0, Date.now() - job.submittedAt) });
interface ApiParameter {
    parameter_name: string;
    parameter_has_default: boolean;
    parameter_default: unknown;
    type: { description?: string; enum?: unknown[] };
}


export function extractVideoUrl(result: unknown, root: string): string {
    const data = result as { data?: unknown[] };
    const first = data?.data?.[0] ?? result;
    const item = first as { video?: { url?: string; path?: string }; url?: string; path?: string };
    const file = item?.video ?? item;
    const value = typeof first === 'string' ? first : file?.url || (file?.path ? `${root}/gradio_api/file=${file.path}` : '');
    if (!value) throw new Error('KI hat keine Video-URL zurückgegeben.');
    const url = new URL(value, `${root}/`);
    if (url.protocol !== 'https:') throw new Error('KI hat eine ungültige Video-URL geliefert.');
    const source = new URL(root);
    // Gradio returns origin-only file URLs even when the job is pinned to a replica.
    if (HF_SPACE_ROOT.test(root) && source.pathname !== '/' && url.origin === source.origin && !url.pathname.startsWith('/--replicas/')) {
        url.pathname = source.pathname + url.pathname;
    }
    return url.href;
}

export function parseServerSentResult(body: string): { data: unknown[] } {
    for (const block of body.replace(/\r\n/g, '\n').split('\n\n')) {
        const lines = block.split('\n');
        const event = lines.find(line => line.startsWith('event:'))?.slice(6).trim();
        const raw = lines.filter(line => line.startsWith('data:')).map(line => line.slice(5).trim()).join('\n');
        if (event === 'error') throw new AiProviderError('Der KI-Provider hat die Generierung abgebrochen.');
        if (event === 'complete') {
            const data: unknown = JSON.parse(raw);
            if (!Array.isArray(data)) throw new Error('Hugging Face lieferte kein Video-Ergebnis.');
            return { data };
        }
    }
    throw new Error('Hugging Face hat die Generierung nicht abgeschlossen.');
}

export function buildProviderValues(provider: Provider, prompt: string, image: unknown, config: AiConfig): Record<string, unknown> {
    const seed = Math.floor(Math.random() * 2_147_483_647);
    const duration = videoDuration(config);
    if (provider === 'wan22-official') return { input_image: image, prompt: buildVideoPrompt(prompt), seed, steps: validationScope(config)?.campaign.operatorApproval === VACE.approval ? VACE.steps : providerSteps(provider), duration_seconds: 5, permit: '' };
    if (provider === 'ltx') return {
        prompt: buildVideoPrompt(prompt), negative_prompt: VIDEO_NEGATIVE_PROMPT,
        input_image_filepath: image, input_video_filepath: null,
        height_ui: Number(config.LTX_HEIGHT) || 512, width_ui: Number(config.LTX_WIDTH) || 704,
        mode: 'image-to-video', duration_ui: duration,
        // This parameter controls input-video frames, not output length.
        ui_frames_to_use: 9, seed_ui: seed, randomize_seed: false,
        ui_guidance_scale: Number(config.LTX_GUIDANCE) || 1, improve_texture_flag: true
    };
    return {
        input_image: image, last_image: null, prompt: buildVideoPrompt(prompt),
        height: 512, width: 896, negative_prompt: VIDEO_NEGATIVE_PROMPT,
        duration_seconds: duration, steps: providerSteps(provider),
        guidance_scale: 1, guidance_scale_2: 1, seed, randomize_seed: false,
        quality: 5, scheduler: 'UniPCMultistep', flow_shift: 3,
        frame_multiplier: 16, safe_mode: false, video_component: true
    };
}

export function orderProviderValues(parameters: ApiParameter[], values: Record<string, unknown>) {
    return parameters.map(parameter => {
        const value = values[parameter.parameter_name];
        if (value === undefined) {
            if (!parameter.parameter_has_default) throw new Error(`KI-Schnittstelle geändert: ${parameter.parameter_name}`);
            return parameter.parameter_default;
        }
        const range = /between ([\d.]+) and ([\d.]+)/.exec(parameter.type.description || '');
        if (typeof value === 'number' && range && (value < Number(range[1]) || value > Number(range[2]))) {
            throw new Error(`${parameter.parameter_name}: ${value} liegt außerhalb des unterstützten Bereichs.`);
        }
        if (parameter.type.enum && !parameter.type.enum.includes(value)) throw new Error(`Ungültiger KI-Parameter: ${parameter.parameter_name}`);
        return value;
    });
}

export async function resumeAiVideo(job: AiJob, config: AiConfig, progress: AiProgress = () => {}, lifecycle: AiLifecycle = {}) {
    if (!HF_SPACE_ROOT.test(job.root) || !/^\/[a-zA-Z0-9_-]+$/.test(job.endpoint)
        || (job.eventId && !isGradioEventId(job.eventId))
        || (job.sessionHash && !/^[a-zA-Z0-9_-]{1,120}$/.test(job.sessionHash))) throw new Error('Ungültiger gespeicherter KI-Auftrag.');
    if (job.status === 'complete' && job.videoUrl) return job.videoUrl;
    if (job.status === 'failed') throw new AiProviderError('Der KI-Provider hat die Generierung abgebrochen.');
    if (!remainingResultMs(job)) {
        logAiEvent('expired', { ...jobFields(job, lifecycle), errorCode: 'status_unknown' });
        throw new AiExpiredError();
    }
    // A lost POST response is ambiguous. Only query the unique, server-generated
    // session saved before submission, using the job owner's HF credential.
    if (!job.eventId && (job.status !== 'submitting' || !job.sessionHash
        || !GENERATED_SESSION_HASH.test(job.sessionHash) || !config.HF_TOKEN || !job.providerIdentity)) throw new AiPendingError(job);
    const verify = async () => {
        if (config.AI_PROVIDER === 'mock') return;
        if (!job.providerIdentity) throw new ProviderTrustError();
        await verifyPinnedProvider(job.providerIdentity, job.root, async url => {
            const response = await fetch(url, { redirect: 'manual', headers: personalHfHeaders(url, config.HF_TOKEN), signal: AbortSignal.timeout(15_000) });
            if (!response.ok) { await response.body?.cancel(); throw new ProviderTrustError(); }
            return boundedJson(response, 512 * 1024);
        });
    };
    progress('Videoerstellung wird fortgesetzt...', 'result');
    logAiEvent('result_requested', jobFields(job, lifecycle));
    try {
        await verify();
        const resultUrl = job.sessionHash ? `${job.root}/gradio_api/queue/data?session_hash=${encodeURIComponent(job.sessionHash)}`
            : `${job.root}/gradio_api/call${job.endpoint}/${job.eventId}`;
        const response = await fetch(resultUrl, {
            redirect: 'manual',
            headers: personalHfHeaders(resultUrl, config.HF_TOKEN),
            signal: AbortSignal.timeout(Math.min(lifecycle.resultTimeoutMs || 180_000, remainingResultMs(job)))
        });
        if (!response.ok) { await response.body?.cancel(); throw new AiHttpError(response.status); }
        const queued = job.sessionHash ? await readQueueResult(response, job.eventId, progress).catch(async error => {
            if (error instanceof AiProviderError) await verify();
            throw error;
        }) : undefined;
        const videoUrl = extractVideoUrl(queued ?? parseServerSentResult(await response.text()), job.root);
        await verify();
        const completed: AiJob = { ...job, eventId: queued?.eventId ?? job.eventId, status: 'complete', videoUrl };
        await lifecycle.saveJob?.(completed);
        logAiEvent('completed', jobFields(completed, lifecycle));
        return videoUrl;
    } catch (error) {
        if (error instanceof AiProviderError) {
            await lifecycle.saveJob?.({ ...job, status: 'failed' });
            logAiEvent('failed', { ...jobFields(job, lifecycle), stage: 'result', errorCode: error.code });
            throw error;
        }
        if (!remainingResultMs(job)) throw new AiExpiredError();
        logAiEvent('retrieval_retry', { ...jobFields(job, lifecycle), stage: 'result', httpStatus: error instanceof AiHttpError ? error.status : undefined, errorCode: error instanceof AiHttpError ? `http_${error.status}` : 'connection_or_result_incomplete' });
        throw new AiPendingError(job);
    }
}

export async function generateAiVideo(imageBase64: string, prompt: string, config: AiConfig, progress: AiProgress = () => {}, allowAttempt?: (seconds: number) => Promise<void>, lifecycle: AiLifecycle = {}) {
    prompt = validatePrompt(prompt);
    imageBase64 = await normalizeImage(imageBase64);
    const validation = validationScope(config);
    if (validation) await validationInput(config, validation.accountId, imageBase64, prompt);
    await moderateInput(imageBase64, buildVideoPrompt(prompt), config);
    const image = validateImage(imageBase64);
    const size = config.AI_IMAGE_PROFILE === 'bounded' ? preparedImageSize(image.base64) : undefined;
    if (config.AI_PROVIDER === 'mock') {
        await new Promise(resolve => setTimeout(resolve, 200));
        return '/assets/mock-video.mp4';
    }
    const official = parseProviderChain(config.AI_PROVIDER_CHAIN || config.AI_PROVIDER || DEFAULT_PROVIDER_CHAIN).includes('wan22-official');
    const controlledOrigin = official ? requireControlledWan(config) : undefined;
    if (!official) approvedProvider(config);
    let subject: string | undefined;
    if (config.HF_TOKEN) {
        const response = await fetch('https://huggingface.co/api/whoami-v2', {
            headers: { Authorization: `Bearer ${config.HF_TOKEN}` }, redirect: 'manual', signal: AbortSignal.timeout(15_000)
        });
        if (response.status === 401 || response.status === 403) throw new Error('Der Hugging-Face-Zugang ist ungültig oder abgelaufen. Bitte die persönliche HF-Verbindung oder den Serverzugang erneuern.');
        if (!response.ok) throw new Error('Hugging-Face-Anmeldung ist momentan nicht erreichbar.');
        if (official) {
            const identity = await boundedJson(response, 64 * 1024) as { id?: unknown };
            if (typeof identity.id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(identity.id)) throw new ProviderTrustError();
            subject = identity.id;
            if (validation && validationMember(validation, validation.accountId).subject !== subject) throw new ProviderTrustError();
        } else await response.body?.cancel();
    }
    if (official && !subject) throw new ProviderTrustError();
    const errors: string[] = [];
    let providerError: AiProviderError | undefined;
    let attempt = 0;
    for (const provider of parseProviderChain(config.AI_PROVIDER_CHAIN || config.AI_PROVIDER || DEFAULT_PROVIDER_CHAIN)) {
        attempt++;
        let job: AiJob | undefined;
        let stage: NonNullable<AiTelemetry['stage']> = 'quota';
        const startedAt = Date.now();
        logAiEvent('attempt', { ...lifecycle.context, provider, attempt, steps: validation?.campaign.operatorApproval === VACE.approval ? VACE.steps : providerSteps(provider), durationSeconds: videoDuration(config) });
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 180_000);
        try {
            const needed = validation ? validationBalanceHold(validation.campaign)
                : providerGpuSeconds(provider, config, provider.startsWith('wan22') ? size : undefined);
            if (!Number.isFinite(needed)) throw new Error('Dieser Space unterstützt keine Videos mit mindestens 5 Sekunden.');
            const quota = await fetchGpuQuota(config);
            if (quota.current < needed || quota.runs?.remaining === 0) throw new Error('Das kostenlose GPU-Kontingent ist aufgebraucht.');
            const space = providerSpace(provider, config);
            const get = async (url: string, init?: RequestInit) => {
                const response = await fetch(url, { ...init, redirect: 'manual', signal: controller.signal, headers: { ...personalHfHeaders(url, config.HF_TOKEN), ...init?.headers } });
                if (!response.ok) throw new AiHttpError(response.status);
                return response;
            };
            stage = 'metadata';
            const metadata = await boundedJson(await get(`https://huggingface.co/api/spaces/${space}`), 512 * 1024) as { host?: string };
            if (!metadata.host || !/^https:\/\/[a-z0-9-]+\.hf\.space$/.test(metadata.host)) throw new Error('Space ist nicht erreichbar.');
            if (controlledOrigin && metadata.host !== controlledOrigin) throw new ProviderTrustError();
            let root = metadata.host;
            const endpoint = providerEndpoint(provider, config);
            stage = 'configuration';
            const infoResponse = await get(`${root}/gradio_api/info`);
            const replica = infoResponse.headers.get('x-proxied-replica');
            // Uploads, queue state and generated files are local to the selected replica.
            if (replica && /^[a-z0-9][a-z0-9-]{0,79}$/.test(replica)) root += `/--replicas/${replica}`;
            const info = await boundedJson(infoResponse, 512 * 1024) as { named_endpoints: Record<string, { parameters: ApiParameter[] }> };
            const parameters = info.named_endpoints[endpoint]?.parameters;
            if (!parameters) throw new Error('Space bietet den erwarteten Video-Endpunkt nicht an.');
            const queue = provider === 'wan22' || provider === 'wan22-fast' || provider === 'wan22-official';
            let fnIndex: number | undefined;
            let providerIdentity: ProviderIdentity | undefined;
            if (queue) {
                const settings = await boundedJson(await get(`${root}/config`), 512 * 1024) as { dependencies?: { id?: number; api_name?: string }[] };
                fnIndex = settings.dependencies?.find(dependency => dependency.api_name === endpoint.slice(1))?.id;
                if (typeof fnIndex !== 'number' || !Number.isInteger(fnIndex) || fnIndex < 0) throw new Error('Space bietet die erwartete Video-Queue nicht an.');
                const refs = (metadata as { sha?: unknown }).sha !== config.WAN_SPACE_REVISION
                    ? await boundedJson(await get(`https://huggingface.co/api/spaces/${space}/refs`), 512 * 1024) : undefined;
                providerIdentity = verifyProviderIdentity(config, metadata, settings, refs);
                verifyWanParameters(parameters, buildProviderValues(provider, prompt, null, config));
            }
            else throw new ProviderTrustError();
            // Validate before uploading, including the requested minimum duration.
            orderProviderValues(parameters, buildProviderValues(provider, prompt, null, config));
            let transportHeaders: Record<string, string> = {};
            if (controlledOrigin) {
                // Verify the exact executing replica before sharing an image.
                const proof = await probePersonalProxy(config.HF_TOKEN!, 'personal', root).catch(() => { throw new ProviderTrustError(); });
                if (validation) {
                    if (proof.testTransportVerified !== true || !validation.jobId || !subject) throw new ProviderTrustError();
                    transportHeaders = { 'X-Slop-Wan-Transport': await validationTransportPermit(config.WAN_PRODUCER_SECRET!, validation.campaign.id,
                        validation.jobId, subject, config.HF_TOKEN!) };
                } else if (!proof.proxySubjectMatches) throw new ProviderTrustError();
            }
            try { await allowAttempt?.(needed); }
            catch (error) {
                if (!validation) throw error;
                throw new AiProviderError('Die persönliche Kontingentreservierung ist fehlgeschlagen. Es wurde kein GPU-Auftrag übermittelt.', 'provider_preflight');
            }
            progress(`${validation?.campaign.operatorApproval === VACE.approval ? "Wan VACE" : providerName(provider)} erstellt das Video...`, 'preparing');
            const bytes = Uint8Array.from(atob(image.base64), char => char.charCodeAt(0));
            const form = new FormData();
            const filename = `input.${image.mime.split('/')[1]}`;
            form.append('files', new Blob([bytes], { type: image.mime }), filename);
            stage = 'upload';
            const uploaded = await boundedJson(await get(`${root}/gradio_api/upload`, { method: 'POST', headers: transportHeaders, body: form }), 16_384) as unknown;
            if (!Array.isArray(uploaded) || uploaded.length !== 1 || typeof uploaded[0] !== 'string' || !uploaded[0] || uploaded[0].length > 4096 || /[\p{Cc}\p{Cf}]/u.test(uploaded[0])) throw new Error('Hugging Face hat keinen gültigen Upload-Pfad geliefert.');
            // Upload can outlast a deployment. Recheck before the irreversible
            // generation POST; do not silently run a newly merged model.
            await verifyPinnedProvider(providerIdentity!, root, async url => boundedJson(await get(url), 512 * 1024));
            const uploadedImage = { path: uploaded[0], orig_name: filename, mime_type: image.mime };
            // The controlled endpoint takes JSON. Gradio would rewrite a tagged
            // FileData path before the producer can verify the private upload.
            const file = official ? uploadedImage : { ...uploadedImage, meta: { _type: 'gradio.FileData' } };
            const values = buildProviderValues(provider, prompt, file, config);
            if (validation) values.seed = validationMember(validation, validation.accountId).seed;
            if (validation?.campaign.operatorApproval === VACE.approval) {
                if (!validation.jobId || !subject || provider !== 'wan22-official') throw new ProviderTrustError();
                values.permit = await vaceComparisonPermit(config.WAN_PRODUCER_SECRET!, validation.campaign.id, validation.jobId, subject, bytes, String(values.prompt));
            } else if (provider === 'wan22-official') values.permit = await officialPermit(config.WAN_PRODUCER_SECRET!, subject!, bytes, String(values.prompt), Number(values.seed), Date.now(), validation?.jobId);
            const data = orderProviderValues(parameters, values);
            if (validation) {
                // A fresh quota check after the upload minimizes the window in
                // which usage elsewhere could invalidate a free test reservation.
                await requireFreeValidationBudget(config.HF_TOKEN!, validationMember(validation, validation.accountId).subject, needed);
            }
            job = { provider, providerIdentity, root, endpoint, submittedAt: Date.now(), status: 'submitting',
                ...(queue ? { sessionHash: crypto.randomUUID() } : {}),
                seed: Number(data[parameters.findIndex(p => p.parameter_name === 'seed')]) || 0,
                steps: validation?.campaign.operatorApproval === VACE.approval ? VACE.steps : providerSteps(provider), durationSeconds: videoDuration(config) };
            await lifecycle.saveJob?.(job);
            stage = 'submit';
            const started = await boundedJson(await get(`${root}/gradio_api/${queue ? 'queue/join' : `call${endpoint}`}`, {
                method: 'POST', headers: { 'content-type': 'application/json', ...transportHeaders }, body: JSON.stringify(queue ? { data, fn_index: fnIndex, session_hash: job.sessionHash } : { data })
            }), 16_384) as { event_id?: string };
            // A malformed POST response is ambiguous, just like a lost one.
            // Keep the persisted submitting job; never bind an unusable ID or
            // blindly repeat the GPU submission.
            if (!isGradioEventId(started?.event_id)) throw new Error('Hugging Face hat keine gültige Event-ID geliefert.');
            job = { ...job, eventId: started.event_id, status: 'running' };
            await lifecycle.saveJob?.(job);
            logAiEvent('submitted', { ...jobFields(job, lifecycle), attempt });
            stage = 'result';
            return await resumeAiVideo(job, config, progress, lifecycle);
        } catch (error) {
            if (error instanceof ProviderTrustError) throw error;
            if (error instanceof AiPendingError || error instanceof AiExpiredError) throw error;
            if (job?.status === 'submitting') throw new AiPendingError(job);
            if (job?.status === 'running' && !(error instanceof AiProviderError)) throw new AiPendingError(job);
            if (job) await lifecycle.saveJob?.({ ...job, status: 'failed' });
            if (error instanceof AiProviderError && ['provider_claim', 'provider_preflight', 'provider_result_unknown'].includes(error.code)) throw error;
            if (error instanceof AiProviderError) providerError = error;
            errors.push(provider);
            logAiEvent('attempt_failed', { ...lifecycle.context, provider, attempt, stage, httpStatus: error instanceof AiHttpError ? error.status : undefined, elapsedMs: Date.now() - startedAt,
                errorCode: error instanceof AiHttpError ? `http_${error.status}` : error instanceof AiProviderError ? error.code : job ? 'provider_error' : 'preflight_or_budget' });
        } finally {
            clearTimeout(timer);
        }
    }
    throw new Error(`Alle kostenlosen KI-Provider sind derzeit nicht verfügbar (${errors.join(', ')}). ${providerError?.message || 'Bitte versuche es später erneut.'}`);
}
