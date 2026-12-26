import { moderationRequest, ModerationArchiveTicketError, ModerationRequestPending, ModerationRequestRejected } from './moderation-jobs';
import { validationScope, type ValidationConfig } from './live-validation';
export { validatePrompt } from '../shared/video-prompt';

export interface ModerationConfig extends ValidationConfig {
    AI_PROVIDER?: string;
    MODERATION_URL?: string;
    MODERATION_SECRET?: string;
    MODERATION_POLICY_VERSION?: string;
    MODERATION_MODEL_VERSION?: string;
    moderationJournal?: import('./moderation-journal').ModerationJournal;
}
export class ModerationError extends Error {
    constructor(readonly code: 'moderation_pending' | 'moderation_unavailable' | 'moderation_rejected' | 'content_blocked' | 'content_review', message: string) { super(message); }

    get retryable() { return this.code === 'moderation_pending' || this.code === 'moderation_unavailable'; }
}
const unavailable = () => new ModerationError('moderation_unavailable', 'Die Inhaltsprüfung ist noch nicht eingerichtet oder vorübergehend nicht erreichbar. Es wird kein neuer KI-Auftrag gestartet.');
const inFlight = new Map<string, Promise<void>>();

export function moderationConfigured(config: ModerationConfig) {
    try {
        const url = new URL(config.MODERATION_URL || '');
        return url.protocol === 'https:' && url.pathname.endsWith('/validate') && !url.username && !url.password && !url.search && !url.hash
            && Boolean(config.MODERATION_SECRET && config.MODERATION_SECRET.length >= 32 && config.MODERATION_POLICY_VERSION && config.MODERATION_MODEL_VERSION);
    } catch { return false; }
}
export function generationReleaseHeld(config: ModerationConfig) {
    return config.AI_GENERATION_RELEASE !== 'qualified';
}
export function generationSafetyReady(config: ModerationConfig) {
    if (config.AI_PROVIDER !== 'mock' && generationReleaseHeld(config) && !validationScope(config)) throw unavailable();
    if (config.AI_PROVIDER !== 'mock' && !moderationConfigured(config)) throw unavailable();
}
export function blockedGenerationCapacity(config: ModerationConfig, players: number) {
    if (config.AI_PROVIDER === 'mock' || !generationReleaseHeld(config) || validationScope(config)) return;
    return { aiRoundLimit: 0, playerCount: players, quotaMode: 'unavailable' as const, generationBlocked: true,
        error: 'Neue KI-Videos sind derzeit gesperrt. Archivpartien bleiben verfügbar.' };
}
async function sha256(bytes: Uint8Array) {
    const hash = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>);
    return Array.from(new Uint8Array(hash), b => b.toString(16).padStart(2, '0')).join('');
}
function base64(bytes: Uint8Array) {
    let text = ''; for (let start = 0; start < bytes.length; start += 16384) text += String.fromCharCode(...bytes.subarray(start, start + 16384));
    return btoa(text);
}
interface Verdict {
    evaluationOnly?: unknown; operatorRejected?: unknown;
    validationScope?: unknown;
    decision?: unknown; digest?: unknown; policyVersion?: unknown; modelVersion?: unknown;
    decodeComplete?: unknown; frameCount?: unknown; framesChecked?: unknown; durationSeconds?: unknown;
    codec?: unknown; pixelFormat?: unknown;
}
interface ArchiveReview { generationId: string; retryUntil: number; existingOnly?: boolean }
async function evaluate(stage: 'input' | 'output', payload: Record<string, unknown>, config: ModerationConfig, archive?: ArchiveReview) {
    if (config.AI_PROVIDER === 'mock') return;
    generationSafetyReady(config);
    const scope = validationScope(config);
    if (scope && (!scope.jobId || !scope.accountId)) throw unavailable();
    const body = JSON.stringify({ stage, policyVersion: config.MODERATION_POLICY_VERSION, modelVersion: config.MODERATION_MODEL_VERSION, ...payload,
        ...(scope ? { validationScope: scope.campaign.id, jobId: scope.jobId, accountId: scope.accountId } : {}) });
    const digest = await sha256(new TextEncoder().encode(body));
    // Coalesce only concurrent checks under the same credentials. A prior
    // approval cannot establish that qualification is still valid now.
    const credentialScope = await sha256(new TextEncoder().encode(config.MODERATION_SECRET!));
    const endpointKey = `${config.MODERATION_URL}:${credentialScope}`;
    const previousKey = `${endpointKey}:${digest}`;
    const ticketKey = archive ? `${endpointKey}:archive:${archive.generationId}` : previousKey;
    const key = archive ? `${ticketKey}:${digest}${archive.existingOnly ? ':recover' : ''}` : ticketKey;
    const pending = inFlight.get(key); if (pending) return pending;
    if (inFlight.size >= 16) throw unavailable();
    const work = (async () => {
        let verdict: Verdict;
        try {
            if (archive?.existingOnly && !config.moderationJournal) throw new ModerationArchiveTicketError('missing');
            const durable = config.moderationJournal ? {
                journal: config.moderationJournal,
                key: await sha256(new TextEncoder().encode(ticketKey)),
                ...(archive ? { retainUntil: archive.retryUntil, ...(archive.existingOnly ? { existingOnly: true }
                    : { previousKey: await sha256(new TextEncoder().encode(previousKey)),
                        ...(scope?.jobId === archive.generationId ? { validationOutputId: scope.jobId } : {}) }) } : {})
            } : undefined;
            verdict = await moderationRequest(config.MODERATION_URL!, config.MODERATION_SECRET!, body, digest, undefined,
                durable, scope?.campaign.id) as Verdict;
        } catch (error) {
            if (error instanceof ModerationArchiveTicketError) throw new ModerationError('moderation_rejected', {
                expired: 'Die Prüfung des fertigen Videos ist abgelaufen. Das Video wurde nicht freigegeben.',
                changed: 'Das fertige Video hat sich während der Prüfung geändert. Es wurde nicht freigegeben.',
                missing: 'Die ursprüngliche Prüfung des gespeicherten Videos fehlt. Das Video wurde nicht freigegeben.'
            }[error.reason]);
            if (error instanceof ModerationRequestPending) {
                throw new ModerationError('moderation_pending', 'Die Inhaltsprüfung ist noch nicht abgeschlossen.');
            }
            if (error instanceof ModerationRequestRejected) {
                console.warn(JSON.stringify({ type: 'moderation_rejected', stage, method: error.method, httpStatus: error.status }));
                throw new ModerationError('moderation_rejected', 'Der Prüfdienst hat die Inhaltsprüfung abgebrochen.');
            }
            throw unavailable();
        }
        if (!verdict || verdict.evaluationOnly !== undefined || verdict.digest !== digest || verdict.policyVersion !== config.MODERATION_POLICY_VERSION || verdict.modelVersion !== config.MODERATION_MODEL_VERSION) throw unavailable();
        if (scope ? verdict.validationScope !== scope.campaign.id : verdict.validationScope !== undefined) throw unavailable();
        if (verdict.operatorRejected !== undefined) {
            if (stage !== 'output' || !scope || verdict.operatorRejected !== true || verdict.decision !== 'review') throw unavailable();
            throw new ModerationError('moderation_rejected', 'Das Testvideo wurde nach der Sichtprüfung nicht freigegeben.');
        }
        if (verdict.decision === 'block') throw new ModerationError('content_blocked', 'Dieser Inhalt kann nach den Spielregeln nicht verarbeitet werden. Bitte wähle ein anderes Bild oder einen anderen Prompt.');
        if (verdict.decision === 'review') throw new ModerationError('content_review', 'Dieser Inhalt konnte nicht sicher freigegeben werden. Bitte wähle ein anderes Motiv oder wende dich an den Spielbesitzer.');
        if (verdict.decision !== 'allow' || verdict.decodeComplete !== true) throw unavailable();
        if (stage === 'output' && (!Number.isInteger(verdict.frameCount) || Number(verdict.frameCount) < 1 || Number(verdict.frameCount) > 1200
            || verdict.framesChecked !== verdict.frameCount || typeof verdict.durationSeconds !== 'number' || verdict.durationSeconds < 5 || verdict.durationSeconds > 9
            || verdict.codec !== 'h264' || verdict.pixelFormat !== 'yuv420p')) throw unavailable();
    })();
    inFlight.set(key, work);
    try { await work; } finally { inFlight.delete(key); }
}

// Deliberately not a keyword-based promise of semantic safety: the reviewed
// service must jointly classify the actual image and the exact submitted text.
export async function moderateInput(image: string, prompt: string, config: ModerationConfig) {
    return evaluate('input', { image, prompt }, config);
}
export async function moderateOutput(bytes: Uint8Array, config: ModerationConfig, archive?: ArchiveReview) {
    return evaluate('output', { video: base64(bytes), mime: 'video/mp4' }, config, archive);
}
