import { readFile, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import dotenv from 'dotenv';
import { digest, parseValidationCampaign, DPM_BALL_APPROVAL, GUIDANCE_BALL_APPROVAL, LOW_FLOW_PAIR_APPROVAL, SINGLE_BALL_APPROVAL, validationProducerRevision, validationJobs, verifyValidationModerator } from '../src/security/live-validation.js';
import { gitMainRevision } from '../src/ai/provider-trust.js';
import { WORLDS_PRODUCTION_ORIGIN } from '../src/auth/worlds-production.js';
import { releaseId } from '../src/security/release.js';
import { boundedJson } from '../src/server/body.js';
import { wanHealthReady, wanRuntimeReady, waitForWanActivation, type WanHealth, type WanRuntime } from './wan-validation-readiness.js';
const pair = process.argv.includes('--activate-approved-two-video-window');
const ball = process.argv.includes('--activate-approved-one-ball-window');
const guidance = process.argv.includes('--activate-approved-ball-guidance-window');
const dpm = process.argv.includes('--activate-approved-ball-dpm-window');
const lowFlowPair = process.argv.includes('--activate-approved-low-flow-pair-window');
if ([pair, ball, guidance, dpm, lowFlowPair].filter(Boolean).length !== 1) throw Error('Explicit bounded free validation approval required');
const flag = process.argv.indexOf('--campaign'), file = resolve(process.argv[flag + 1] || '');
if (flag < 0 || !file.startsWith(resolve('.local/live-validation') + '/') || !file.endsWith('/campaign.json')) throw Error('Expected the reviewed local campaign file');
const rollbackFlag = process.argv.indexOf('--rollback-release');
const rollbackRelease = releaseId(rollbackFlag < 0 ? undefined : process.argv[rollbackFlag + 1]);
if (!rollbackRelease || rollbackRelease.length !== 36) throw Error('Pass the reviewed Cloudflare Worker ID as --rollback-release');
const source = await readFile(file, 'utf8');
const campaign = parseValidationCampaign(source);
const requiredApproval = lowFlowPair ? LOW_FLOW_PAIR_APPROVAL : dpm ? DPM_BALL_APPROVAL : guidance ? GUIDANCE_BALL_APPROVAL : ball ? SINGLE_BALL_APPROVAL : 'fixed-pair-approved-2026-11-02';
if (!campaign || campaign.operatorApproval !== requiredApproval)
    throw Error('Invalid, expired or mismatched approval');
const maximumVideos = validationJobs(campaign).length;
const env = dotenv.parse(await readFile(process.env.SLOP_PREFLIGHT_ENV_FILE || '.env.local')); if (!env.HF_DEPLOY_TOKEN) throw Error('Local scoped deployment credential required');
const readGame = async (path: string) => {
    const response = await fetch(WORLDS_PRODUCTION_ORIGIN + path, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
    if (!response.ok) { await response.body?.cancel(); throw Error('The production Worker could not be verified'); }
    return response.json();
};
const config = await readGame('/api/config') as { generationBlocked?: boolean; mockAi?: boolean; hfRequired?: boolean; worldsEnabled?: boolean };
if (config.generationBlocked !== true || config.mockAi !== false || config.hfRequired !== true || config.worldsEnabled !== true)
    throw Error('The public game must remain blocked with personal accounts required');
await verifyValidationModerator(campaign, env.LIVE_VALIDATION_MODERATION_SECRET);
const repo = 'Manuel2607/SlopUrself-Wan22-Validated';
async function api(path: string, init: RequestInit = {}) {
    const r = await fetch(`https://huggingface.co/api/spaces/${repo}${path}`, { ...init, redirect: 'error', headers: { authorization: `Bearer ${env.HF_DEPLOY_TOKEN}`, ...init.headers }, signal: AbortSignal.timeout(30_000) });
    if (!r.ok) { await r.body?.cancel(); throw Error(`Activation HTTP ${r.status}; inspect status, no automatic retry`); } return r;
}
const main = gitMainRevision(await (await api('/refs')).json());
if (main !== validationProducerRevision(campaign)) throw Error('Exact reviewed free public runtime required');
async function probe(preparation: boolean) {
    const meta = await (await api('')).json() as { private?: boolean; sha?: string; runtime?: WanRuntime };
    if (meta.private !== false || meta.sha !== main) throw Error('Exact reviewed free public runtime required');
    if (!wanRuntimeReady(meta.runtime, main)) return false;
    let health: Response;
    try {
        health = await fetch('https://manuel2607-slopurself-wan22-validated.hf.space/healthz', { redirect: 'manual', signal: AbortSignal.timeout(15_000) });
    } catch (error) {
        if (!preparation && (error instanceof TypeError || error instanceof DOMException && error.name === 'TimeoutError')) return false;
        throw error;
    }
    if (!health.ok) {
        await health.body?.cancel();
        if (!preparation && [502, 503, 504].includes(health.status)) return false;
        throw Error('Producer readiness unavailable');
    }
    return wanHealthReady(await boundedJson(health, 8192) as WanHealth | null, requiredApproval, preparation);
}
if (!await probe(true)) throw Error('Expected the initialized preparation-only producer; inspect any prior activation');
if ((await readGame('/api/release') as { release?: string }).release !== rollbackRelease)
    throw Error('The production Worker changed before activation');
const requestedAt = Date.now();
if (campaign.expiresAt < requestedAt + 20 * 60_000) throw Error('The reviewed test window will expire before deployment');
// A local exclusive receipt also stops an interrupted command being blindly
// repeated. Inspect HF flags/runtime and this receipt after an uncertain result.
const receipt = resolve(dirname(file), 'activation.json');
const activation = { campaign: campaign.id, campaignSha256: await digest(source), revision: main, rollbackRelease, requestedAt,
    expiresAt: campaign.expiresAt, maximumVideos, gpuRequests: 0 };
await writeFile(receipt, JSON.stringify({ ...activation, acknowledged: false, runtimeReady: false }, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
const flags = { WAN_VALIDATION_CAMPAIGN_ID: campaign.id, WAN_VALIDATION_EXPIRES_AT: String(Math.floor(campaign.expiresAt / 1000)), WAN_PREPARATION_ONLY: 'no' };
for (const [key, value] of Object.entries(flags)) {
    await (await api('/variables', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ key, value }) })).body?.cancel();
}
await writeFile(receipt, JSON.stringify({ ...activation, acknowledged: true, runtimeReady: false }, null, 2) + '\n', { mode: 0o600 });
await waitForWanActivation(() => probe(false), Math.min(Date.now() + 180_000, campaign.expiresAt));
const applied = await (await api('/variables')).json() as Record<string, { value?: string }>;
if (Object.entries(flags).some(([key, value]) => applied[key]?.value !== value)) throw Error('The approved Wan activation flags changed');
if ((await readGame('/api/release') as { release?: string }).release !== rollbackRelease) throw Error('The production Worker changed during activation');
await writeFile(receipt, JSON.stringify({ ...activation, acknowledged: true, runtimeReady: true }, null, 2) + '\n', { mode: 0o600 });
console.info(JSON.stringify({ acknowledged: true, runtimeReady: true, campaign: campaign.id, freeHardware: 'zero-a10g', maximumVideos, requestedQuotaSecondsPerAccount: 120, actualDebitVerified: false, gpuRequests: 0 }));
