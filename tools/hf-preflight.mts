import { createServer } from 'node:http';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { appendFile, readFile, writeFile } from 'node:fs/promises';
import { setTimeout as delay } from 'node:timers/promises';
import { parse } from 'dotenv';
import { fetchGpuQuota } from '../src/ai/quota.js';
import { personalProxyFailure, probePersonalProxy } from '../src/ai/personal-proxy.js';
import { HfPreflight, quotaProbeDebit, readOnlyHfFetch, type TestSlot } from '../src/auth/hf-preflight.js';
import { boundedJson } from '../src/server/body.js';

// No token/password input or secret file output. Only the public OAuth client ID
// is selected from existing configuration. All consent grants live in RAM.
const local = await readFile(process.env.SLOP_PREFLIGHT_ENV_FILE || '.env.local', 'utf8').then(parse).catch(() => ({} as Record<string, string>));
const client = process.env.HF_OAUTH_CLIENT_ID || local.HF_OAUTH_CLIENT_ID;
if (!client) throw new Error('Public HF_OAUTH_CLIENT_ID is required; no access token should be supplied.');
const compareEnabled = process.argv.includes('--compare-wan-proxy');
const measureEnabled = process.argv.includes('--measure-zero-gpu');
const identityEnabled = process.argv.includes('--verify-wan-identity');
const observationKey = compareEnabled || measureEnabled ? local.WAN_PRODUCER_SECRET : undefined;
if ((compareEnabled || measureEnabled) && (!observationKey || observationKey.length < 32)) throw new Error('Producer signing configuration required.');
const origin = 'http://127.0.0.1:3398';
const nonce = randomBytes(20).toString('base64');
const network = globalThis.fetch;
globalThis.fetch = readOnlyHfFetch(globalThis.fetch);
const check = new HfPreflight({ HF_OAUTH_CLIENT_ID: client, AUTH_COOKIE_SECRET: randomBytes(48).toString('base64') }, origin);
const report = process.argv.find(arg => arg.startsWith('--report='))?.slice(9);
const expectedSpaceRevision = process.argv.find(arg => arg.startsWith('--space-revision='))?.slice(17);
if ((measureEnabled || identityEnabled) && (!report || compareEnabled || measureEnabled && identityEnabled
    || !expectedSpaceRevision || !/^[a-f0-9]{40}$/.test(expectedSpaceRevision)))
    throw new Error('Specify one operation, a reviewed Space revision and a new private report path.');
const observations = ['sameNetwork', 'personalContextObserved', 'anonymousContextObserved', 'distinctAccounts',
    'personalContextStable', 'accountsUseDifferentContexts', 'differsFromAnonymous'] as const;
class ObservationError extends Error {}
const quotaProbeUrl = 'https://manuel2607-slopurself-wan22-validated.hf.space/identity/quota-probe';
let measurementStarted = false;
async function requireReviewedSpace() {
    const response = await network('https://huggingface.co/api/spaces/Manuel2607/SlopUrself-Wan22-Validated/runtime',
        { redirect: 'error', signal: AbortSignal.timeout(10_000) });
    const runtime = await boundedJson(response, 16_384) as { sha?: string; stage?: string; hardware?: { current?: string; requested?: string } } | null;
    if (!response.ok || runtime?.sha !== expectedSpaceRevision || runtime?.stage !== 'RUNNING'
        || runtime.hardware?.current !== 'zero-a10g' || runtime.hardware.requested !== 'zero-a10g')
        throw new ObservationError('Die geprüfte Revision des kostenlosen Test-Space ist nicht betriebsbereit.');
    return runtime.sha;
}
async function verifyWanIdentities(tokens: [string, string]) {
    const revision = await requireReviewedSpace();
    const accounts = await Promise.all((['A', 'B'] as const).map(async (slot, index) => {
        try { return { slot, ...await probePersonalProxy(tokens[index], 'personal', new URL(quotaProbeUrl).origin, network) }; }
        catch (error) { return { slot, error: personalProxyFailure(error) }; }
    }));
    await requireReviewedSpace();
    return { checkedAt: new Date().toISOString(), revision, accounts, gpuCalls: 0 };
}
const probeStages = new Set(['hf_authorization_header', 'request_body', 'free_account', 'proxy_token', 'proxy_actor',
    'scheduler_context', 'free_quota', 'grant_consumed_expired_or_budget_changed', 'quota_probe_rejected']);
async function requestQuotaProbe(method: 'GET' | 'POST', challenge: string, slot: TestSlot, credential: string) {
    const token = `Bearer ${credential}`;
    const message = `${challenge}.${Math.floor(Date.now() / 1000) + 60}.${slot}`;
    const fingerprint = createHash('sha256').update(token).digest('hex');
    const grant = createHmac('sha256', observationKey!).update(`zero-gpu-quota-probe-v2:${method}:${message}.${fingerprint}`).digest('hex');
    const response = await network(quotaProbeUrl, { method, redirect: 'error', signal: AbortSignal.timeout(method === 'GET' ? 25_000 : 75_000),
        headers: { Authorization: token, 'X-HF-Authorization': token, 'X-Slop-HF-Authorization': token, 'X-Slop-Quota-Probe': `${message}.${grant}` } })
        .catch(() => undefined);
    const data = response ? await boundedJson(response, 4096).catch(() => null) as {
        ready?: boolean; gpuCalls?: number; jobId?: string; allocated?: boolean; quotaSeconds?: number; error?: string;
    } | null : null;
    return { status: response?.status ?? null, ok: response?.ok === true, data,
        stage: data?.error && probeStages.has(data.error) ? data.error : null };
}
async function measureQuota(tokens: [string, string]) {
    if (measurementStarted) throw new ObservationError('Die Messung wurde bereits begonnen. Keine Aufträge neu starten.');
    const config = await network('https://slopurself.maki26.workers.dev/api/config', { redirect: 'error', signal: AbortSignal.timeout(10_000) });
    const game = await boundedJson(config, 16384) as { generationBlocked?: boolean; mockAi?: boolean; hfRequired?: boolean };
    if (!config.ok || game?.generationBlocked !== true || game.mockAi !== false || game.hfRequired !== true)
        throw new ObservationError('Die produktive Generierungssperre konnte nicht bestätigt werden.');
    const revision = await requireReviewedSpace();
    const healthResponse = await network(new URL('/healthz', quotaProbeUrl), { redirect: 'error', signal: AbortSignal.timeout(10_000) });
    const health = await boundedJson(healthResponse, 4096) as { preparationOnly?: boolean; modelLoaded?: boolean; generationAvailable?: boolean };
    if (!healthResponse.ok || health?.preparationOnly !== true || health.modelLoaded !== true || health.generationAvailable !== false)
        throw new ObservationError('Der Space bestätigt den gesperrten Videopfad nicht.');
    const response = await network(quotaProbeUrl, { redirect: 'error', signal: AbortSignal.timeout(10_000) });
    const probe = await boundedJson(response, 4096) as { challenge?: string; quotaSeconds?: number };
    if (!response.ok || !probe?.challenge || !/^[a-f0-9]{32}$/.test(probe.challenge) || typeof probe.quotaSeconds !== 'number'
        || !Number.isInteger(probe.quotaSeconds) || probe.quotaSeconds < 1 || probe.quotaSeconds > 5)
        throw new ObservationError('Der Space bestätigt die begrenzte Kontingentmessung noch nicht.');
    const { challenge, quotaSeconds } = probe;
    const prechecks = await Promise.all((['A', 'B'] as const).map(async (slot, index) => ({ slot, ...await requestQuotaProbe('GET', challenge, slot, tokens[index]) })));
    const rejected = prechecks.find(check => !check.ok || check.data?.ready !== true || check.data.gpuCalls !== 0);
    if (rejected) throw new ObservationError(`Kontingent-Vorprüfung Konto ${rejected.slot}: ${rejected.stage || rejected.status || 'keine Antwort'}. Kein GPU-Auftrag gestartet.`);
    const balances = () => Promise.all(tokens.map(token => fetchGpuQuota({ HF_TOKEN: token }, { freeValidation: true })));
    let before = await balances();
    if (before.some(balance => balance.current < quotaSeconds || !balance.runs?.remaining))
        throw new ObservationError('Die bestätigten Gratisbudgets reichen für die Messung nicht aus.');
    const line = (value: object) => JSON.stringify({ at: new Date().toISOString(), ...value }) + '\n';
    await writeFile(report!, line({ event: 'baseline', revision, quotaSeconds, before }), { flag: 'wx', mode: 0o600, flush: true });
    measurementStarted = true;
    const record = (value: object) => appendFile(report!, line(value), { flush: true });
    for (const [index, slot] of (['A', 'B'] as const).entries()) {
        const jobId = `${challenge}.${slot}`;
        await record({ event: 'submitIntent', slot, jobId, quotaSeconds });
        const { ok, status, data, stage } = await requestQuotaProbe('POST', challenge, slot, tokens[index]);
        if (!ok || data?.jobId !== jobId || data.allocated !== true || data.quotaSeconds !== quotaSeconds) {
            await record({ event: 'allocationUnconfirmed', slot, jobId, httpStatus: status, stage,
                after: await balances().catch(() => null) });
            throw new ObservationError(`Konto ${slot}: GPU-Zuteilung nicht bestätigt${status ? ` (HTTP ${status}${stage ? `, ${stage}` : ''})` : ''}. Keine Wiederholung.`);
        }
        await record({ event: 'allocated', slot, jobId });
        let verified = false;
        for (const wait of [0, 3000, 7000]) {
            if (wait) await delay(wait);
            const after = await balances();
            verified = after.every((balance, account) => quotaProbeDebit(before[account], balance, quotaSeconds, account === index));
            await record({ event: 'balances', slot, jobId, after, verified });
            if (verified) { before = after; break; }
        }
        if (!verified) throw new ObservationError(`Konto ${slot}: Die persönliche Abbuchung ist nicht eindeutig. Messung beendet.`);
    }
    await record({ event: 'completed', billingVerified: true, allocatedJobs: 2, generationRelease: false });
    return { billingVerified: true, allocatedJobs: 2, generationRelease: false };
}
async function observeProxy([a, b]: [string, string]) {
    const challenge = randomBytes(16).toString('hex');
    const expires = Math.floor(Date.now() / 1000) + 150;
    const slots = [null, a, b, a, b, null];
    let evidence: Record<string, unknown> = {};
    for (const [index, token] of slots.entries()) {
        const message = `${challenge}.${expires}.${index}`;
        const signature = createHmac('sha256', observationKey!).update('zero-gpu-observation-v1:permit:' + message).digest('hex');
        const response = await network('https://manuel2607-slopurself-wan22-validated.hf.space/identity/observation', {
            method: 'GET', redirect: 'manual', signal: AbortSignal.timeout(20_000),
            headers: { 'X-Slop-Proxy-Probe': `${message}.${signature}`, ...(token ? {
                'X-HF-Authorization': `Bearer ${token}`, 'X-Slop-HF-Authorization': `Bearer ${token}`
            } : {}) }
        }).catch(() => { throw new ObservationError(`ZeroGPU-Abruf ${index + 1} war nicht erreichbar.`); });
        if (response.status >= 300 && response.status < 400) { await response.body?.cancel(); throw new ObservationError(`ZeroGPU-Abruf ${index + 1} wurde umgeleitet.`); }
        evidence = await boundedJson(response, 4096).catch(() => ({})) as Record<string, unknown>;
        if (!response.ok) {
            const stage = evidence && typeof evidence.stage === 'string' && ['permit', 'account', 'sequence'].includes(evidence.stage) ? `, Prüfung ${evidence.stage}` : '';
            throw new ObservationError(`ZeroGPU-Abruf ${index + 1} abgewiesen (HTTP ${response.status}${stage}).`);
        }
        if (evidence?.samples !== index + 1 || evidence.gpuCalls !== 0) throw new ObservationError('Der ZeroGPU-Vergleich blieb unvollständig.');
    }
    if (evidence.billingVerified !== false || observations.some(key => typeof evidence[key] !== 'boolean')) throw new Error('Invalid observation');
    return { ...Object.fromEntries(observations.map(key => [key, evidence[key]])), samples: 6, billingVerified: false, gpuCalls: 0 };
}
const page = `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Slop Urself – sichere HF-Prüfung</title>
<style nonce="${nonce}">body{font:18px system-ui;max-width:750px;margin:2rem auto;padding:1rem;background:#151821;color:#fff}button{font:inherit;padding:.7rem;margin:.5rem}section{border:1px solid #888;padding:1rem;margin:1rem 0}a{color:#9bd3ff}pre{white-space:pre-wrap;overflow-wrap:anywhere}code{font-size:1.4rem}#notice{min-height:2rem}</style>
<h1>Hugging-Face-Konten sicher prüfen</h1><p>Verbinde zwei verschiedene Testkonten direkt bei Hugging Face. Keine Videoaufträge oder Zahlungen. Zugangsdaten bleiben ausschließlich im Arbeitsspeicher und verfallen hier spätestens nach einer Stunde.</p>
<p>Für Konto B bei Hugging Face zum zweiten Testkonto wechseln. Niemals Tokens oder Passwörter hier oder im Chat eingeben.</p>
<section id="A"><h2>Konto A</h2><button data-start="A">Konto A verbinden</button><p class="status">Nicht verbunden</p><code></code><p><a hidden target="_blank" rel="noopener noreferrer">Bei Hugging Face anmelden und freigeben</a></p></section>
<section id="B"><h2>Konto B</h2><button data-start="B">Konto B verbinden</button><p class="status">Nicht verbunden</p><code></code><p><a hidden target="_blank" rel="noopener noreferrer">Bei Hugging Face anmelden und freigeben</a></p></section>
<button id="verify">Identität, Kontingente und lokale Kontoisolation prüfen</button>${compareEnabled ? '<button id="compare">ZeroGPU-Kontexte vergleichen</button>' : ''}${measureEnabled ? '<button id="measure">Kontingent messen (höchstens 5 Gratis-Sekunden je Konto)</button>' : ''}${identityEnabled ? '<button id="wan-identity">Konto-Zuordnung am Wan-Endpunkt prüfen</button>' : ''}<p id="notice" role="status"></p><pre id="result"></pre>
<script nonce="${nonce}">
let busy=false; const notice=document.querySelector('#notice');
async function command(path){const r=await fetch(path,{method:'POST'});const v=await r.json();if(!r.ok)throw Error(v.error);return v;}
async function refresh(){if(busy)return;busy=true;try{const r=await fetch('/status');if(!r.ok)throw Error('Prüfsitzung beendet');const s=await r.json();for(const id of ['A','B']){const e=document.getElementById(id),v=s[id];e.querySelector('.status').textContent=v.connected?'Verbunden: '+v.username:v.pending?'HF-Freigabe ausstehend':'Nicht verbunden';e.querySelector('button').disabled=!!(v.connected||v.pending);e.querySelector('code').textContent=v.pending?v.userCode:'';const a=e.querySelector('a');a.hidden=!v.pending;if(v.pending){a.href=v.verificationUrl;await command('/poll/'+id);}}}catch(e){notice.textContent=e.message;}finally{busy=false;}}
for(const b of document.querySelectorAll('[data-start]'))b.onclick=async()=>{try{await command('/start/'+b.dataset.start);await refresh();}catch(e){notice.textContent=e.message;}};
document.querySelector('#verify').onclick=async()=>{try{notice.textContent='Prüfung läuft …';const v=await command('/verify');document.querySelector('#result').textContent=JSON.stringify(v,null,2);notice.textContent='Lesende Prüfung abgeschlossen. Keine reale Abrechnung nachgewiesen.';}catch(e){notice.textContent=e.message;}};
const compare=document.querySelector('#compare');if(compare)compare.onclick=async()=>{try{notice.textContent='Kontextvergleich läuft …';const v=await command('/compare');document.querySelector('#result').textContent=JSON.stringify(v,null,2);notice.textContent='Vergleich abgeschlossen. Kein GPU-Auftrag gestartet.';}catch(e){notice.textContent=e.message;}};
const measure=document.querySelector('#measure');if(measure)measure.onclick=async()=>{try{measure.disabled=true;notice.textContent='Kontingentmessung läuft …';const v=await command('/measure');document.querySelector('#result').textContent=JSON.stringify(v,null,2);notice.textContent='Messung abgeschlossen.';}catch(e){notice.textContent=e.message;}};
const identity=document.querySelector('#wan-identity');if(identity)identity.onclick=async()=>{try{identity.disabled=true;notice.textContent='Wan-Endpunkt wird geprüft …';const v=await command('/wan-identity');document.querySelector('#result').textContent=JSON.stringify(v,null,2);notice.textContent='Zuordnung geprüft. Kein GPU-Auftrag gestartet.';}catch(e){notice.textContent=e.message;}};
setInterval(refresh,5000);refresh();</script></html>`;
let serial: Promise<unknown> = Promise.resolve(), lastCheck = 0, lastComparison = 0;
let wanIdentityEvidence: Awaited<ReturnType<typeof verifyWanIdentities>> | undefined;
const server = createServer((request, response) => {
    response.setHeader('cache-control', 'no-store'); response.setHeader('referrer-policy', 'no-referrer');
    response.setHeader('x-frame-options', 'DENY'); response.setHeader('x-content-type-options', 'nosniff');
    response.setHeader('content-security-policy', `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'`);
    if (request.headers.host !== '127.0.0.1:3398' || request.headers['sec-fetch-site'] === 'cross-site') { response.writeHead(403).end(); return; }
    const path = request.url;
    if (request.method === 'GET' && path === '/') { response.setHeader('content-type', 'text/html; charset=utf-8'); response.end(page); return; }
    const mutating = request.method === 'POST';
    if (mutating && (request.headers.origin !== origin || Number(request.headers['content-length'] || 0) > 0 || request.headers['transfer-encoding'])) { response.writeHead(403).end(); return; }
    serial = serial.then(async () => {
        response.setHeader('content-type', 'application/json');
        try {
            if (request.method === 'GET' && path === '/status') { response.end(JSON.stringify(await check.status())); return; }
            const slot = /^\/(start|poll)\/([AB])$/.exec(path || '');
            if (mutating && slot) { await check[slot[1] === 'start' ? 'start' : 'poll'](slot[2] as TestSlot); response.end('{}'); return; }
            if (mutating && path === '/verify') {
                if (Date.now() - lastCheck < 60_000) { response.writeHead(429).end(JSON.stringify({ error: 'Bitte eine Minute bis zur nächsten Prüfung warten.' })); return; }
                lastCheck = Date.now(); const evidence = await check.check();
                if (report && !compareEnabled && !measureEnabled && !identityEnabled) await writeFile(report, JSON.stringify(evidence, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
                response.end(JSON.stringify(evidence)); console.info('HF read-only check completed; no inference or billing proof.'); return;
            }
            if (mutating && path === '/compare' && compareEnabled) {
                if (Date.now() - lastComparison < 180_000) { response.writeHead(429).end(JSON.stringify({ error: 'Bitte drei Minuten bis zum nächsten Vergleich warten.' })); return; }
                const evidence = await check.compareProxy(tokens => { lastComparison = Date.now(); return observeProxy(tokens); });
                if (report) await writeFile(report, JSON.stringify(evidence, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
                response.end(JSON.stringify(evidence)); console.info('HF proxy observation completed; no inference or billing proof.'); return;
            }
            if (mutating && path === '/measure' && measureEnabled) {
                const evidence = await check.compareProxy(measureQuota);
                response.end(JSON.stringify(evidence)); return;
            }
            if (mutating && path === '/wan-identity' && identityEnabled) {
                if (!wanIdentityEvidence) {
                    const evidence = await check.compareProxy(verifyWanIdentities);
                    await writeFile(report!, JSON.stringify(evidence, null, 2) + '\n', { flag: 'wx', mode: 0o600 });
                    wanIdentityEvidence = evidence;
                }
                response.end(JSON.stringify(wanIdentityEvidence)); return;
            }
            response.writeHead(404).end('{}');
        } catch (error) {
            response.writeHead(409).end(JSON.stringify({ error: error instanceof ObservationError ? error.message
                : measureEnabled && measurementStarted ? 'Der Messstatus ist unklar. Keine GPU-Aufträge wiederholen.'
                : 'Bitte beide unterschiedlichen Konten verbinden und die HF-Freigabe und Kontingentrechte prüfen. Es wurde kein Videoauftrag gestartet.' }));
        }
    }).catch(() => { response.destroy(); });
});
const close = () => { check.close(); server.closeAllConnections(); server.close(); };
const timer = setTimeout(close, 3600_000); timer.unref();
process.once('SIGINT', close); process.once('SIGTERM', close);
server.listen(3398, '127.0.0.1', () => console.info(`HF-Prüffenster: ${origin}; Zugangsdaten ausschließlich im RAM, keine Generierung.`));
