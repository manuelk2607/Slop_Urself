import type { ProviderConfig } from './providers';
export interface ProviderIdentity { spaceId: string; spaceRevision: string; modelId: string; modelRevision: string }
export class ProviderTrustError extends Error {
    constructor() { super('Das KI-Modell ist noch nicht freigegeben oder der Anbieter hat seinen Modellstand geändert. Es wurde kein Videoauftrag gestartet.'); }
}
const repo = (value: string | undefined): value is string => Boolean(value && /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(value));
const revision = (value: string | undefined): value is string => Boolean(value && /^[a-f0-9]{40}$/.test(value));
export function approvedProvider(config: ProviderConfig): ProviderIdentity {
    if (!repo(config.WAN_SPACE_ID) || !repo(config.WAN_MODEL_ID) || !revision(config.WAN_SPACE_REVISION) || !revision(config.WAN_MODEL_REVISION)) throw new ProviderTrustError();
    if ([config.WAN_SPACE_ID, config.WAN_MODEL_ID].some(id => id.split('/').some(part => part === '.' || part === '..'))) throw new ProviderTrustError();
    return { spaceId: config.WAN_SPACE_ID, spaceRevision: config.WAN_SPACE_REVISION, modelId: config.WAN_MODEL_ID, modelRevision: config.WAN_MODEL_REVISION };
}

export async function verifyPinnedProvider(identity: ProviderIdentity, root: string, get: (url: string) => Promise<unknown>) {
    if (!/^https:\/\/[a-z0-9-]+\.hf\.space(?:\/--replicas\/[a-z0-9][a-z0-9-]{0,79})?$/.test(root)) throw new ProviderTrustError();
    const pinned = { WAN_SPACE_ID: identity.spaceId, WAN_SPACE_REVISION: identity.spaceRevision, WAN_MODEL_ID: identity.modelId, WAN_MODEL_REVISION: identity.modelRevision };
    approvedProvider(pinned);
    const metadata = await get(`https://huggingface.co/api/spaces/${identity.spaceId}`);
    const host = (metadata as { host?: unknown } | null)?.host;
    // Resolve the actual Space host before sending credentials to a saved root.
    if (typeof host !== 'string' || !/^https:\/\/[a-z0-9-]+\.hf\.space$/.test(host) || new URL(root).origin !== host) throw new ProviderTrustError();
    const settings = await get(`${root}/config`);
    const refs = (metadata as { sha?: unknown } | null)?.sha !== identity.spaceRevision
        ? await get(`https://huggingface.co/api/spaces/${identity.spaceId}/refs`) : undefined;
    return verifyProviderIdentity(pinned, metadata, settings, refs);
}
export function gitMainRevision(refs: unknown) {
    const branches = (refs as { branches?: unknown } | null)?.branches;
    if (!Array.isArray(branches) || branches.length > 1000) throw new ProviderTrustError();
    const main = branches.filter(b => b?.name === 'main' || b?.ref === 'refs/heads/main');
    if (main.length !== 1 || main[0].name !== 'main' || main[0].ref !== 'refs/heads/main' || !revision(main[0].targetCommit)) throw new ProviderTrustError();
    return main[0].targetCommit as string;
}
export function verifyProviderIdentity(config: ProviderConfig, metadata: unknown, settings: unknown, refs?: unknown) {
    const expected = approvedProvider(config);
    const source = metadata as { sha?: unknown; runtime?: { sha?: unknown } } | null;
    const runtime = settings as { slop_model?: { id?: unknown; revision?: unknown } } | null;
    // Hub's indexed sha can lag behind the actual Git main ref. An exact
    // authoritative ref may replace that index value, never the runtime pin.
    const head = refs === undefined ? source?.sha : gitMainRevision(refs);
    if (head !== expected.spaceRevision || source?.runtime?.sha !== expected.spaceRevision
        || runtime?.slop_model?.id !== expected.modelId || runtime.slop_model.revision !== expected.modelRevision) throw new ProviderTrustError();
    return expected;
}

export function verifyWanParameters(parameters: unknown, values: Record<string, unknown>) {
    if (!Array.isArray(parameters) || parameters.length > 64) throw new ProviderTrustError();
    const names = parameters.map(p => p && typeof p === 'object' ? (p as { parameter_name?: unknown }).parameter_name : undefined);
    const required = Object.hasOwn(values, 'permit') ? Object.keys(values) : ['input_image', 'prompt', 'steps', 'duration_seconds'];
    // Never inherit an unknown default such as a model/LoRA selector. An API
    // change needs review even if the server still declares the same model.
    if (names.some(name => typeof name !== 'string' || !Object.hasOwn(values, name)) || new Set(names).size !== names.length
        || required.some(name => !names.includes(name))) throw new ProviderTrustError();
}
