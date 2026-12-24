import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium, type Page } from 'playwright';
import { WORLDS_PRODUCTION_ORIGIN as origin } from '../src/auth/worlds-production.js';
import { DPM_BALL_APPROVAL, GUIDANCE_BALL_APPROVAL, parseValidationCampaign, SINGLE_BALL } from '../src/security/live-validation.js';
import { releaseId } from '../src/security/release.js';

class CheckFailed extends Error {}
const creator = { profile: 'Manuel', hf: 'Manuel2607' };
const observer = { profile: 'Manuel_Test', hf: 'Manuel260702' };
const probePhases = ['scope', 'membership', 'credential', 'ownership', 'admission'];
const report = (stage: string, extra = {}) => console.log(JSON.stringify({ stage, ...extra }));

async function browserGet<T>(page: Page, path: string) {
    const response = await page.request.get(origin + path, { maxRedirects: 0, timeout: 20_000 });
    try { return { http: response.status(), body: await response.json().catch(() => undefined) as T | undefined }; }
    finally { await response.dispose(); }
}

async function json<T>(page: Page, path: string): Promise<T | undefined> {
    const result = await browserGet<T>(page, path);
    if (result.http === 200) return result.body;
}

async function account(page: Page) {
    return (await json<{ account?: { id: string; name: string; identityVerified: boolean } }>(page, '/api/session'))?.account;
}

async function quota(page: Page) {
    return json<{ connected: boolean; username?: string; remainingSeconds?: number; totalSeconds?: number }>(page, '/api/hf');
}

const visible = (page: Page, selector: string, timeout = 20_000) =>
    page.locator(selector).waitFor({ state: 'visible', timeout });

async function run() {
    const [option, path] = process.argv.slice(2);
    if (option !== '--campaign' || !path || process.argv.length !== 4)
        throw new CheckFailed('Usage: run-wan-ball-browser.mts --campaign <private campaign.json>');
    const file = resolve(path);
    if (!file.startsWith(resolve('.local/live-validation') + '/') || !file.endsWith('/campaign.json'))
        throw new CheckFailed('Expected a controlled private campaign file.');
    const campaign = parseValidationCampaign(await readFile(file, 'utf8'));
    if (!campaign || ![GUIDANCE_BALL_APPROVAL, DPM_BALL_APPROVAL].some(approval => approval === campaign.operatorApproval) || campaign.room !== 'approved-pair')
        throw new CheckFailed('Expected the current approved single-ball campaign.');
    const directory = dirname(file);
    const submitReceipt = resolve(directory, 'browser-submission.json');
    const ball = await readFile(new URL('../tests/fixtures/live-validation/ball.png', import.meta.url));
    if (createHash('sha256').update(ball).digest('hex') !== 'd0d3e47c7a904fabd899a94ae35e1dee7dec5d73205ae640fd2afff85f4c0842')
        throw new CheckFailed('The reviewed ball fixture changed.');

    // Let each player sign in independently in the official UI. A new
    // context holds the browser session without exporting storage state.
    const browser = await chromium.launch({ headless: false, ...(process.env.TEST_BROWSER_PATH ? { executablePath: process.env.TEST_BROWSER_PATH } : {}) });
    const input = createInterface({ input: process.stdin, crlfDelay: Infinity });
    const stop = setTimeout(() => { input.close(); void browser.close(); }, campaign.expiresAt - Date.now()).unref();
    try {
        const [first, second] = await Promise.all([creator, observer].map(async () =>
            (await browser.newContext({ locale: 'de-DE', viewport: { width: 1280, height: 900 } })).newPage()));
        await Promise.all([first.goto(origin), second.goto(origin)]);
        console.log('Sign in with Manuel and Manuel2607 in one window, Manuel_Test and Manuel260702 in the other.');
        let host: Page | undefined, guest: Page | undefined;
        const pollSeat = async (page: Page, minimumCreatorBudget = 120): Promise<{ status: string; remaining?: number }> => {
            const profile = await account(page);
            if (!profile?.identityVerified) return { status: 'game-sign-in-needed' };
            const index = campaign.members.findIndex(member => member.accountId === profile.id);
            const expected = [creator, observer][index];
            if (!expected || profile.name !== expected.profile) return { status: 'unexpected-game-profile' };
            const hf = await quota(page);
            if (hf?.connected !== true || hf.username !== expected.hf) return { status: 'matching-hf-connection-needed' };
            if (hf.totalSeconds !== 300 || typeof hf.remainingSeconds !== 'number'
                || !Number.isInteger(hf.remainingSeconds) || hf.remainingSeconds > hf.totalSeconds
                || hf.remainingSeconds < (index === 0 ? minimumCreatorBudget : 0)) return { status: 'verified-free-quota-needed' };
            return { status: index === 0 ? 'creator-ready' : 'observer-ready', remaining: hf.remainingSeconds };
        };
        let lastSeats = '';
        while (Date.now() < campaign.expiresAt) {
            const checked = await Promise.all([first, second].map(page => pollSeat(page)));
            const seats = checked.map(result => result.status);
            const state = seats.join(',');
            if (lastSeats !== state) {
                lastSeats = state;
                report('sign-in-check', { windows: seats });
            }
            if (seats.includes('creator-ready') && seats.includes('observer-ready')) {
                [host, guest] = seats[0] === 'creator-ready' ? [first, second] : [second, first];
                break;
            }
            await wait(12_000);
        }
        if (!host || !guest) throw new CheckFailed('The window ended during official sign-in.');
        const seats = [{ page: host, role: 'creator-ready' }, { page: guest, role: 'observer-ready' }];
        const signedIn = async (minimumCreatorBudget = 0) => Promise.all(seats.map(async ({ page, role }) => {
            const check = await pollSeat(page, minimumCreatorBudget);
            return check.status === role ? check.remaining : undefined;
        }));
        report('profiles-and-quotas-ready');

        const checkWorker = async (version: string) => {
            const status = await Promise.all(seats.map(async ({ page, role }) => {
                try {
                    const release = await json<{ release: string }>(page, '/api/release');
                    if (release?.release !== version) return { role, releaseMatches: false, ready: false };
                    const job = await browserGet<{ admission?: string; billingVerified?: boolean; phase?: string }>(
                        page, '/api/hf/validation?status=job');
                    const admission = job.body?.admission;
                    const phase = job.body?.phase;
                    const ready = job.http === 200 && admission === 'absent' && job.body?.billingVerified === false;
                    return { role, releaseMatches: true, http: job.http, ready,
                        admission: admission && ['absent', 'unclaimed', 'claimed'].includes(admission) ? admission : undefined,
                        phase: phase && probePhases.includes(phase) ? phase : undefined };
                } catch { return { role, ready: false, requestFailed: true }; }
            }));
            if (status.every(result => result.ready)) return true;
            report('read-only-preflight-stopped', { checks: status });
            return false;
        };
        let version: string | undefined, before: (number | undefined)[] = [];
        while (Date.now() < campaign.expiresAt) {
            const trigger = await input.question('Enter START followed by the verified bounded Worker ID, or STOP to close.\n');
            if (trigger === 'STOP') return;
            const requested = releaseId(/^START ([a-f0-9-]{36})$/.exec(trigger)?.[1]);
            if (!requested) continue;
            before = await signedIn(120);
            if (before.some(value => value === undefined)) {
                report('preflight-sign-ins-or-quotas-changed');
                continue;
            }
            const config = await json<{ generationBlocked: boolean; hfRequired: boolean; worldsEnabled: boolean; mockAi: boolean }>(host, '/api/config');
            if (config?.generationBlocked !== true || config.hfRequired !== true || config.worldsEnabled !== true || config.mockAi !== false)
                throw new CheckFailed('Expected the public hold and personal account requirements.');
            if (await checkWorker(requested)) { version = requested; break; }
        }
        if (!version || Date.now() >= campaign.expiresAt) throw new CheckFailed('Missing verified release or expired campaign.');
        await Promise.all(seats.map(({ page }) => page.goto(origin)));
        await host.locator('#createRoomButton').click({ timeout: 20_000 });
        await visible(host, '#screenRoomLobby');
        const code = (await host.locator('#displayRoomCode').innerText()).trim();
        if (!/^[A-Z0-9]{4}$/.test(code)) throw new CheckFailed('Expected a fresh room code.');
        await visible(guest, '#screenLobby');
        await guest.locator('#roomCodeInput').fill(code);
        await guest.locator('#joinRoomButton').click();
        await visible(guest, '#screenRoomLobby');
        await host.locator('#startGameButton').click({ timeout: 45_000 });
        await visible(guest, '#screenCreate');
        await visible(host, '#creatorControls');
        await host.locator('#imageInput').setInputFiles({ name: 'ball.png', mimeType: 'image/png', buffer: ball });
        await visible(host, '#imagePreview');
        await host.locator('#promptInput').fill(SINGLE_BALL.prompt);
        if (!(await checkWorker(version))) throw new CheckFailed('The bounded release, personal accounts or unused slot changed before upload.');
        if (Date.now() >= campaign.expiresAt) throw new CheckFailed('The window ended before submission.');
        // A crash or uncertain click leaves an exclusive receipt. A second
        // invocation cannot resend, and the server also admits only one job.
        await writeFile(submitReceipt, JSON.stringify({ campaign: campaign.id, code, version, attemptedAt: Date.now() }) + '\n',
            { mode: 0o600, flag: 'wx' });
        try {
            await host.locator('#uploadButton').click({ timeout: 10_000 });
            report('submission-clicked', { room: code });
            await Promise.all(seats.map(({ page }) => visible(page, '#screenVoting', 10 * 60_000)));
            // The browser waits for the application's own moderation and
            // review states. It never writes an operator approval.
            await Promise.all(seats.map(({ page }) => page.waitForFunction(() => {
                const video = document.querySelector<HTMLVideoElement>('#votingVideoPlayer');
                return Boolean(video && video.videoWidth > 0 && video.duration >= 5 && video.currentTime > 0.1);
            }, undefined, { timeout: 20_000 })));
            await guest.locator('[data-points="4"]').click({ timeout: 20_000 });
            await Promise.all(seats.map(({ page }) => visible(page, '#screenGameOver')));
            const creatorScore = host.locator('#finalScoreList .score-item').filter({
                has: host.getByText(creator.profile, { exact: true })
            }).locator('.score-badge');
            if (!/^4(?:\s|$)/.test(await creatorScore.innerText()))
                throw new CheckFailed('The final score does not contain the observed vote.');
            report('played-and-voted');
        } finally {
            const after = await signedIn().catch(() => undefined);
            report('quota-comparison', { before, after: after ?? null });
        }
    } finally {
        clearTimeout(stop);
        input.close();
        await browser.close();
    }
}

try { await run(); }
catch (error) {
    console.error(error instanceof CheckFailed ? error.message : 'Browser validation stopped. Check the stage and admission before any further action.');
    process.exitCode = 1;
}
