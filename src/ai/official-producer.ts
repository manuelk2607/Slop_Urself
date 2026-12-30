import { validationScope, type ValidationConfig } from '../security/live-validation';
import { VACE } from './vace-comparison';
import { imagePixelDigest } from '../security/images';
import { approvedProvider, ProviderTrustError } from './provider-trust';
import { OFFICIAL_WAN_STEPS, type ProviderConfig } from './providers';
import { controlledSpaceOrigin } from './personal-headers';
export const OFFICIAL_WAN_MODEL = { id: 'Wan-AI/Wan2.2-TI2V-5B-Diffusers', revision: 'b8fff7315c768468a5333511427288870b2e9635' } as const;
export function requireOfficialRecipe(config: ProviderConfig & { WAN_PRODUCER_SECRET?: string }) {
    const comparison = validationScope(config as ValidationConfig)?.campaign.operatorApproval === VACE.approval;
    const model = comparison ? VACE : OFFICIAL_WAN_MODEL;
    if (comparison && (config.WAN_SPACE_REVISION !== VACE.spaceRevision || config.WAN_SPACE_ID !== 'Manuel2607/SlopUrself-Wan22-Validated')) throw new ProviderTrustError();
    if (config.WAN_MODEL_ID !== model.id || config.WAN_MODEL_REVISION !== model.revision
        || !config.WAN_PRODUCER_SECRET || config.WAN_PRODUCER_SECRET.length < 32 || config.WAN_PRODUCER_SECRET.length > 4096) throw new ProviderTrustError();
}
export function requireControlledWan(config: ProviderConfig) {
    const identity = approvedProvider(config);
    const origin = controlledSpaceOrigin(identity.spaceId);
    if (config.AI_PROVIDER_CHAIN !== 'wan22-official' || !origin) throw new ProviderTrustError();
    requireOfficialRecipe(config);
    return origin;
}
const hex = (bytes: ArrayBuffer) => Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('');
const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
export async function validationTransportPermit(secret: string, campaign: string, id: string, subject: string, token: string, now = Date.now()) {
    if (secret.length < 32 || secret.length > 4096 || !uuid.test(campaign) || !uuid.test(id)
        || !/^[A-Za-z0-9_-]{1,128}$/.test(subject) || !token || token.length > 4096 || /[\r\n]/.test(token)) throw new ProviderTrustError();
    const encoder = new TextEncoder(), grant = `${campaign}.${id}.${Math.floor(now / 1000) + 120}`;
    const fingerprint = hex(await crypto.subtle.digest('SHA-256', encoder.encode(`Bearer ${token}`)));
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const signature = hex(await crypto.subtle.sign('HMAC', key, encoder.encode(`wan-validation-transport-v1:${grant}.${subject}.${fingerprint}`)));
    return `${grant}.${signature}`;
}
export async function officialPermit(secret: string, subject: string, image: Uint8Array, prompt: string, seed: number, now = Date.now(), id: string = crypto.randomUUID()) {
    if (secret.length < 32 || secret.length > 4096 || !/^[A-Za-z0-9_-]{1,128}$/.test(subject) || !Number.isInteger(seed) || seed < 0 || seed >= 2 ** 31) throw new ProviderTrustError();
    const encoder = new TextEncoder();
    if (!uuid.test(id)) throw new ProviderTrustError();
    const body = { id, modelId: OFFICIAL_WAN_MODEL.id, modelRevision: OFFICIAL_WAN_MODEL.revision, subject,
        imageSha256: hex(await crypto.subtle.digest('SHA-256', image as Uint8Array<ArrayBuffer>)),
        promptSha256: hex(await crypto.subtle.digest('SHA-256', encoder.encode(prompt))), seed, steps: OFFICIAL_WAN_STEPS, expiresAt: Math.floor(now / 1000) + 120 };
    return signPermit(secret, body);
}

// Deliberately separate from the public generator. Only the exact screened PNG,
// prompt and ordered conditioning sequence may enter the comparison.
export async function vaceComparisonPermit(secret: string, campaign: string, id: string, subject: string,
    image: Uint8Array, prompt: string, now = Date.now()) {
    if (secret.length < 32 || secret.length > 4096 || !uuid.test(campaign) || !uuid.test(id)
        || !/^[A-Za-z0-9_-]{1,128}$/.test(subject)) throw new ProviderTrustError();
    const imageSha256 = hex(await crypto.subtle.digest('SHA-256', image as Uint8Array<ArrayBuffer>));
    const promptSha256 = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(prompt)));
    if (image.length > 128 * 1024) throw new ProviderTrustError();
    let raw = '';
    for (let i = 0; i < image.length; i += 8192) raw += String.fromCharCode(...image.subarray(i, i + 8192));
    const pixelSha256 = await imagePixelDigest('data:image/png;base64,' + btoa(raw), {width:640,height:640});
    if (pixelSha256 !== VACE.pixelSha256
        || promptSha256 !== VACE.promptSha256) throw new ProviderTrustError();
    return signPermit(secret, { id, campaign, subject, imageSha256, promptSha256, pixelSha256,
        modelId: VACE.id, modelRevision: VACE.revision,
        conditioningSha256: VACE.conditioningSha256,
        seed: 1, steps: VACE.steps, expiresAt: Math.floor(now / 1000) + 120 });
}

async function signPermit(secret: string, body: object) {
    const encoder = new TextEncoder();
    const bytes = encoder.encode(JSON.stringify(body));
    const payload = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    return `${payload}.${hex(await crypto.subtle.sign('HMAC', key, encoder.encode(payload)))}`;
}
