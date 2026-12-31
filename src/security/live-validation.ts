import { VACE } from '../ai/vace-comparison';
import { imagePixelDigest } from './images';
import { buildVideoPrompt } from '../shared/video-prompt';
import type { AiConfig } from '../ai/generation';
import { boundedJson } from '../server/body';

// Operator-approved synthetic cases only. This is not general moderation
// qualification and cannot change the public release/configuration response.
export const VALIDATION_PAIR = [
    { pixelSha256: 'f6860b738a396c974dd4bf5dcb102d5bc1bab769c532e5afc4b74749226efa03', prompt: 'The yellow ball bounces gently in place. Static camera.', seed: 1 },
    { pixelSha256: '9ac5fd4a9da300556a44726fbf719441ca212627be9640965e2276951256c3d3', prompt: 'The red cube slowly rotates in place. Static camera.', seed: 2 }
] as const;
export const SINGLE_BALL_APPROVAL = 'fixed-ball-hops-approved-2026-12-22';
export const GUIDANCE_BALL_APPROVAL = 'fixed-ball-hops-guidance6p5-approved-2026-12-22';
export const DPM_BALL_APPROVAL = 'fixed-ball-hops-dpm-approved-2026-12-24';
export const LOW_FLOW_PAIR_APPROVAL = 'fixed-ball-cube-dpm-flow3-pair-v1';
export const FLOOR_BALL_APPROVAL = 'fixed-floor-ball-dpm-flow3-36-step-v1';
export const DPM_BALL_SCHEDULER = 'DPMSolverMultistepScheduler';
export const SINGLE_BALL = {
    ...VALIDATION_PAIR[0],
    prompt: 'The yellow ball makes two vertical hops, each half a ball diameter high, then rests. The camera stays fixed.'
} as const;
export const LOW_FLOW_PAIR = [SINGLE_BALL, VALIDATION_PAIR[1]] as const;
export const FLOOR_BALL = { ...SINGLE_BALL, pixelSha256: 'a437444499bea45ad9f8734c7fcb4b99283c0af2d8c1e0b63823d3e6f4ec1bfe' } as const;
export const FLOOR_BALL_FILE_SHA256 = 'cb818c51a3443b5ee2b08bb4cfe88629530b26e33a7d2fd10965dc83fe0ce01d';
export const VALIDATION_PRODUCER_REVISION = '90e90dbf7a9e3282472b71619496375b5b067684';
const GUIDANCE_PRODUCER_REVISION = '5ead193aa761252e012c2ce3d0e76bb10dacacaf';
const DPM_PRODUCER_REVISION = '33ab07b4fc6f975a94a84c65ad0570966347bd16';
const LOW_FLOW_PRODUCER_REVISION = '2efa97b36a4e9824934eb7b751e0d5e8eb970f07';
const FLOOR_BALL_PRODUCER_REVISION = 'e8a9814099e2bd366085d54c179a2400a86c9079';
export interface ValidationMember { accountId: string; subject: string }
export interface ValidationCampaign {
    id: string; room: string; approvedAt: number; expiresAt: number;
    operatorApproval: 'fixed-pair-approved-2026-11-02' | typeof SINGLE_BALL_APPROVAL | typeof GUIDANCE_BALL_APPROVAL | typeof DPM_BALL_APPROVAL | typeof LOW_FLOW_PAIR_APPROVAL | typeof FLOOR_BALL_APPROVAL | typeof VACE.approval;
    members: [ValidationMember, ValidationMember];
    moderatorUrl: string; moderatorVersion: string;
}
export interface ValidationScope { campaign: ValidationCampaign; jobId?: string; accountId?: string }
export interface ValidationConfig {
    AI_GENERATION_RELEASE?: string;
    LIVE_VALIDATION_CAMPAIGN?: string;
    LIVE_VALIDATION_MODERATION_SECRET?: string;
    liveValidation?: ValidationScope;
}
const scopes = new WeakSet<object>();
const uuid = (v: unknown): v is string => typeof v === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
export function parseValidationCampaign(value: string | undefined, now = Date.now()): ValidationCampaign | undefined {
    if (!value) return;
    try {
        if (value.length > 4096) return;
        const c = JSON.parse(value) as ValidationCampaign, url = new URL(c.moderatorUrl);
        if (!uuid(c.id) || (c.room !== 'approved-pair' && (typeof c.room !== 'string' || !/^[A-Z0-9]{4}$/.test(c.room)))
            || !(['fixed-pair-approved-2026-11-02', SINGLE_BALL_APPROVAL, GUIDANCE_BALL_APPROVAL, DPM_BALL_APPROVAL, LOW_FLOW_PAIR_APPROVAL, FLOOR_BALL_APPROVAL, VACE.approval] as const).includes(c.operatorApproval)
            || ((c.operatorApproval === LOW_FLOW_PAIR_APPROVAL || c.operatorApproval === FLOOR_BALL_APPROVAL || c.operatorApproval === VACE.approval) && c.room !== 'approved-pair')
            || !Number.isSafeInteger(c.approvedAt) || !Number.isSafeInteger(c.expiresAt) || c.approvedAt > now
            || c.expiresAt <= now || c.expiresAt > c.approvedAt + 6 * 60 * 60_000
            || url.protocol !== 'https:' || !/^[a-z0-9-]+(?:\.z1)?\.trycloudflare\.com$/.test(url.hostname)
            || url.pathname !== '/jobs/validate' || url.port || url.username || url.password || url.search || url.hash
            || !/^[a-f0-9]{64}$/.test(c.moderatorVersion) || !Array.isArray(c.members) || c.members.length !== 2
            || c.members.some(m => !m || !uuid(m.accountId) || !/^[A-Za-z0-9_-]{1,128}$/.test(m.subject))
            || new Set(c.members.map(m => m.accountId)).size !== 2 || new Set(c.members.map(m => m.subject)).size !== 2) return;
        return Object.freeze({ ...c, members: Object.freeze(c.members.map(m => Object.freeze({ ...m }))) }) as ValidationCampaign;
    } catch { return; }
}
export function configuredValidationCampaign(config: ValidationConfig) {
    if (config.AI_GENERATION_RELEASE === 'bounded-validation') return parseValidationCampaign(config.LIVE_VALIDATION_CAMPAIGN);
}
export function validationScope(config: ValidationConfig, now = Date.now()) {
    const scope = config.liveValidation;
    return scope && scopes.has(scope) && scope.campaign.approvedAt <= now && scope.campaign.expiresAt > now ? scope : undefined;
}
// Local balance held against concurrent requests, independent of the
// duration requested from the HF scheduler.
export function validationBalanceHold(campaign: ValidationCampaign) {
    return campaign.operatorApproval === VACE.approval ? VACE.minimumFreeSeconds : 120;
}
export function validationProducerRevision(campaign: ValidationCampaign) {
    if (campaign.operatorApproval === VACE.approval) return VACE.spaceRevision;
    if (campaign.operatorApproval === FLOOR_BALL_APPROVAL) return FLOOR_BALL_PRODUCER_REVISION;
    if (campaign.operatorApproval === LOW_FLOW_PAIR_APPROVAL) return LOW_FLOW_PRODUCER_REVISION;
    if (campaign.operatorApproval === DPM_BALL_APPROVAL) return DPM_PRODUCER_REVISION;
    return campaign.operatorApproval === GUIDANCE_BALL_APPROVAL ? GUIDANCE_PRODUCER_REVISION : VALIDATION_PRODUCER_REVISION;
}
export async function verifyValidationModerator(campaign: ValidationCampaign, secret?: string, timeoutMs = 10_000) {
    if (!secret || secret.length < 32) throw new Error('Zugang zum Prüfgateway fehlt.');
    const response = await fetch(new URL('/health', campaign.moderatorUrl), {
        redirect: 'manual', signal: AbortSignal.timeout(timeoutMs),
        headers: { authorization: `Bearer ${secret}`, 'x-live-validation': campaign.id },
    });
    if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`Prüfgateway nicht bereit (HTTP ${response.status}).`);
    }
    const readiness = await boundedJson(response, 8192) as Record<string, unknown> | null;
    if (readiness?.scopedReady !== true || readiness.validationScope !== campaign.id || readiness.modelVersion !== campaign.moderatorVersion
        || readiness.qualifiedForGeneralUse !== false) throw new Error('Prüfgateway nicht bestätigt.');
}
export function validationConfig<T extends AiConfig & ValidationConfig>(env: T, code: string, job?: { id: string; accountId: string },
    players?: readonly { accountId?: string }[]): T {
    if (env.AI_PROVIDER === 'mock') return env;
    const campaign = configuredValidationCampaign(env);
    if (!campaign || !/^[A-Z0-9]{4}$/.test(code)) return env;
    if (campaign.room === 'approved-pair') {
        // Only a server-owned roster can authorize a new room. Neither the
        // four-character code nor a single profile grants access.
        if (players?.length !== 2 || !campaign.members.every(m => players.some(p => p.accountId === m.accountId))) return env;
    } else if (campaign.room !== code) return env;
    if (job && (!uuid(job.id) || !campaign.members.some(m => m.accountId === job.accountId))) throw new Error('Auftrag gehört nicht zur begrenzten Prüfung.');
    const scope: ValidationScope = Object.freeze({ campaign, ...(job ? { jobId: job.id, accountId: job.accountId } : {}) });
    scopes.add(scope);
    return { ...env, liveValidation: scope, AI_PROVIDER: 'wan22-official', AI_PROVIDER_CHAIN: 'wan22-official',
        AI_GPU_SECONDS_PER_ROUND: '120', AI_ROUND_LIMIT: '1', LTX_DURATION: '5', AI_IMAGE_PROFILE: 'bounded',
        WAN_SPACE_ID: 'Manuel2607/SlopUrself-Wan22-Validated', WAN_SPACE_REVISION: validationProducerRevision(campaign),
        WAN_MODEL_ID: campaign.operatorApproval === VACE.approval ? VACE.id : 'Wan-AI/Wan2.2-TI2V-5B-Diffusers', WAN_MODEL_REVISION: campaign.operatorApproval === VACE.approval ? VACE.revision : 'b8fff7315c768468a5333511427288870b2e9635',
        // Only the dedicated credential may be sent to a campaign gateway.
        MODERATION_URL: campaign.moderatorUrl, MODERATION_SECRET: env.LIVE_VALIDATION_MODERATION_SECRET,
        MODERATION_MODEL_VERSION: campaign.moderatorVersion, MODERATION_POLICY_VERSION: 'slop-content-2026-10-25-v1' };
}
export function validationMember(scope: ValidationScope, accountId: string | undefined) {
    const index = scope.campaign.members.findIndex(m => m.accountId === accountId);
    if (index < 0) throw new Error('Dieses Konto gehört nicht zur begrenzten Prüfung.');
    return { ...scope.campaign.members[index], ...VALIDATION_PAIR[index] };
}
export function validationJobs(campaign: ValidationCampaign) {
    if (campaign.operatorApproval === FLOOR_BALL_APPROVAL || campaign.operatorApproval === VACE.approval) return [{ ...campaign.members[0], ...FLOOR_BALL }];
    if (campaign.operatorApproval === LOW_FLOW_PAIR_APPROVAL)
        return campaign.members.map((member, index) => ({ ...member, ...LOW_FLOW_PAIR[index] }));
    return campaign.operatorApproval === 'fixed-pair-approved-2026-11-02'
        ? campaign.members.map((member, index) => ({ ...member, ...VALIDATION_PAIR[index] }))
        : [{ ...campaign.members[0], ...SINGLE_BALL }];
}
function validationJobMember(campaign: ValidationCampaign, accountId: string | undefined) {
    const member = validationJobs(campaign).find(job => job.accountId === accountId);
    if (!member) throw new Error('Für dieses Konto ist kein Generierungsauftrag freigegeben.');
    return member;
}
export async function validationInput(config: ValidationConfig, accountId: string | undefined, image: string, prompt: string) {
    const scope = validationScope(config); if (!scope) return;
    const member = validationJobMember(scope.campaign, accountId);
    if (buildVideoPrompt(prompt) !== buildVideoPrompt(member.prompt) || await imagePixelDigest(image, { width: 640, height: 640 }) !== member.pixelSha256) throw new Error('Für diese Prüfung sind ausschließlich die bestätigten Bilder und Prompts freigegeben.');
    return member;
}
export async function digest(bytes: Uint8Array | string) {
    const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes;
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', data as Uint8Array<ArrayBuffer>)), b => b.toString(16).padStart(2, '0')).join('');
}
export interface ValidationAdmission { roomCode?: string; jobId: string; accountId: string; subject: string; pixelSha256: string; imageSha256: string; promptSha256: string; seed: number; claimed: boolean }
export type ValidationQuotaPhase = 'before' | 'after';
export type ValidationQuotaOutcome = 'video_ready' | 'provider_failed';
interface Storage { get<T>(key: string): Promise<T | undefined>; put(key: string, value: unknown): Promise<void> }
// Invoked only in the serialized Services security queue. No TTL pruning of a
// consumed slot: Space loss, permit expiry and new job UUIDs cannot buy retries.
export class ValidationLedger {
    constructor(private storage: Storage, private campaign: ValidationCampaign) {}
    private key() { return `live-validation:v1:${this.campaign.id}`; }
    async entries() { return await this.storage.get<ValidationAdmission[]>(this.key()) || []; }
    async admit(value: Omit<ValidationAdmission, 'claimed'>) {
        const member = validationJobMember(this.campaign, value.accountId);
        if (this.campaign.expiresAt <= Date.now() || !uuid(value.jobId) || value.subject !== member.subject || value.seed !== member.seed
            || value.pixelSha256 !== member.pixelSha256 || !/^[a-f0-9]{64}$/.test(value.imageSha256) || value.promptSha256 !== await digest(buildVideoPrompt(member.prompt))) throw new Error('Ungültiger Prüfauftrag.');
        if (this.campaign.room === 'approved-pair' && !/^[A-Z0-9]{4}$/.test(value.roomCode || '')) throw new Error('Prüfraum fehlt.');
        const entries = await this.entries();
        if (this.campaign.room === 'approved-pair' && entries.length > 0 && entries[0].roomCode !== value.roomCode)
            throw new Error('Beide Aufträge müssen im selben Prüfraum gestartet werden.');
        const previous = entries.find(e => e.accountId === value.accountId || e.subject === value.subject || e.jobId === value.jobId);
        if (previous) {
            if (Object.keys(value).some(k => previous[k as keyof ValidationAdmission] !== value[k as keyof typeof value])) throw new Error('Dieser Prüfplatz ist bereits vergeben.');
            return;
        }
        if (entries.length >= validationJobs(this.campaign).length) throw new Error('Die genehmigten Prüfplätze sind vergeben.');
        await this.storage.put(this.key(), [...entries, { ...value, claimed: false }]);
    }
    async context(jobId: string, roomCode?: string) {
        const entry = (await this.entries()).find(e => e.jobId === jobId);
        if (!entry || (roomCode !== undefined && this.campaign.room === 'approved-pair' && entry.roomCode !== roomCode) || this.campaign.expiresAt <= Date.now()) throw new Error('Kein freigegebener Prüfauftrag.');
        return entry;
    }
    async reserveQuotaObservation(jobId: string, roomCode: string, phase: ValidationQuotaPhase) {
        const entry = await this.context(jobId, roomCode);
        if (entry.claimed !== (phase === 'after')) return;
        const key = `${this.key()}:quota-observation:${jobId}:${phase}`;
        if (await this.storage.get<boolean>(key)) return;
        await this.storage.put(key, true);
        return entry;
    }
    async claim(permit: { id: string; subject: string; imageSha256: string; promptSha256: string; seed: number },
        beforeClaim?: () => Promise<void>) {
        const entry = await this.context(permit.id);
        if (entry.claimed || permit.subject !== entry.subject || permit.imageSha256 !== entry.imageSha256
            || permit.promptSha256 !== entry.promptSha256 || permit.seed !== entry.seed) throw new Error('Prüfauftrag bereits verbraucht oder verändert.');
        await beforeClaim?.();
        const entries = await this.entries();
        if (this.campaign.expiresAt <= Date.now()) throw new Error('Die begrenzte Prüfung ist abgelaufen.');
        await this.storage.put(this.key(), entries.map(e => e.jobId === entry.jobId ? { ...e, claimed: true } : e));
    }
}
