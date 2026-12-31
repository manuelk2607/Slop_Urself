import { VACE } from '../src/ai/vace-comparison.js';
import { createHash } from 'node:crypto';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { setTimeout as wait } from 'node:timers/promises';
import { chromium, type Page } from 'playwright';
import { WORLDS_PRODUCTION_ORIGIN as origin } from '../src/auth/worlds-production.js';
import { DPM_BALL_APPROVAL, FLOOR_BALL_APPROVAL, FLOOR_BALL_FILE_SHA256, GUIDANCE_BALL_APPROVAL,
    parseValidationCampaign, validationJobs, type ValidationCampaign } from '../src/security/live-validation.js';
import { releaseId } from '../src/security/release.js';
import type { GameStats } from '../src/database/types.js';

class CheckFailed extends Error {}
const firstProfile = { profile: 'Manuel', hf: 'Manuel2607' };
const secondProfile = { profile: 'Manuel_Test', hf: 'Manuel260702' };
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

export async function reviewedBall(campaign: ValidationCampaign, path?: string) {
    const floor = (campaign.operatorApproval === VACE.approval || campaign.operatorApproval === FLOOR_BALL_APPROVAL);
    if (campaign.room !== 'approved-pair' || !floor && campaign.operatorApproval !== DPM_BALL_APPROVAL
        && campaign.operatorApproval !== GUIDANCE_BALL_APPROVAL) throw new CheckFailed('Expected the current approved single-ball campaign.');
    if (floor !== Boolean(path)) throw new CheckFailed('Only the floor-ball campaign requires an explicit reviewed image.');
    const source = path || new URL('../tests/fixtures/live-validation/ball.png', import.meta.url);
    const file = await stat(source);
    if (!file.isFile() || file.size > 8 * 1024 * 1024) throw new CheckFailed('Expected a bounded image file.');
    const bytes = await readFile(source);
    const expected = floor ? FLOOR_BALL_FILE_SHA256 : 'd0d3e47c7a904fabd899a94ae35e1dee7dec5d73205ae640fd2afff85f4c0842';
    if (createHash('sha256').update(bytes).digest('hex') !== expected) throw new CheckFailed('The reviewed ball fixture changed.');
    return { bytes, name: floor ? 'ball-floor-probe.png' : 'ball.png', prompt: validationJobs(campaign)[0].prompt };
}

export function floorBallWorkerReady(initial: ValidationCampaign, source: string,
    stage: { acknowledged?: boolean; version?: string; campaignSha256?: string } | undefined, requested: string) {
    const active = parseValidationCampaign(source);
    // The local gateway binds its implementation fingerprint once it starts.
    // Sign-in can begin earlier. Every other campaign field stays fixed.
    return Boolean(active && JSON.stringify({ ...initial, moderatorVersion: active.moderatorVersion }) === JSON.stringify(active)
        && stage?.acknowledged === true && stage.version === requested
        && stage.campaignSha256 === createHash('sha256').update(source).digest('hex'));
}

async function run() {
    const [option, path, ...options] = process.argv.slice(2);
    const fixtureOnly = options.at(-1) === '--check-fixture';
    if (fixtureOnly) options.pop();
    if (option !== '--campaign' || !path || (options.length !== 0 && (options.length !== 2 || options[0] !== '--image' || !options[1])))
        throw new CheckFailed('Usage: run-wan-ball-browser.mts --campaign <private campaign.json> [--image <reviewed floor-ball PNG>] [--check-fixture]');
    const file = resolve(path);
    if (!file.startsWith(resolve('.local/live-validation') + '/') || !file.endsWith('/campaign.json'))
        throw new CheckFailed('Expected a controlled private campaign file.');
    const campaign = parseValidationCampaign(await readFile(file, 'utf8'));
    if (!campaign) throw new CheckFailed('Expected an active reviewed campaign.');
    const [creator, observer] = (campaign.operatorApproval === VACE.approval || campaign.operatorApproval === FLOOR_BALL_APPROVAL)
        ? [secondProfile, firstProfile]
        : [firstProfile, secondProfile];
    const directory = dirname(file);
    const submitReceipt = resolve(directory, 'browser-submission.json');
    const ball = await reviewedBall(campaign, options[1]);
    if (fixtureOnly) { report('exact-fixture-verified', { gpuRequests: 0 }); return; }
    if (await stat(submitReceipt, { throwIfNoEntry: false })) throw new CheckFailed('This campaign already has a browser submission receipt.');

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
        const minimum = campaign.operatorApproval === VACE.approval ? VACE.minimumFreeSeconds : 120;
        const pollSeat = async (page: Page, minimumCreatorBudget: number = minimum): Promise<{ status: string; remaining?: number }> => {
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
            if ((campaign.operatorApproval === VACE.approval || campaign.operatorApproval === FLOOR_BALL_APPROVAL)) {
                const source = await readFile(file, 'utf8');
                const stage = await readFile(resolve(directory, 'worker-staging.json'), 'utf8').then(JSON.parse).catch(() => undefined);
                if (!floorBallWorkerReady(campaign, source, stage, requested)) {
                    report('floor-ball-worker-receipt-mismatch'); continue;
                }
            }
            before = await signedIn(minimum);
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
        await host.locator('#imageInput').setInputFiles({ name: ball.name, mimeType: 'image/png', buffer: ball.bytes });
        await visible(host, '#imagePreview');
        await host.locator('#promptInput').fill(ball.prompt);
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
            const playing = (page: Page) => page.waitForFunction(() => {
                const video = document.querySelector<HTMLVideoElement>('#votingVideoPlayer');
                return Boolean(video && video.videoWidth > 0 && video.duration >= 5 && video.currentTime > 0.1);
            }, undefined, { timeout: 20_000 });
            await Promise.all(seats.map(({ page }) => playing(page)));
            await guest.reload();
            await visible(guest, '#screenVoting');
            await playing(guest);
            report('played-and-reconnected');
            await guest.locator('[data-points="4"]').click({ timeout: 20_000 });
            await Promise.all(seats.map(({ page }) => visible(page, '#screenGameOver')));
            for (const { page } of seats) {
                const creatorScore = page.locator('#finalScoreList .score-item').filter({
                    has: page.getByText(creator.profile, { exact: true })
                }).locator('.score-badge');
                if (!/^4(?:\s|$)/.test(await creatorScore.innerText())) throw new CheckFailed('The final score does not contain the observed vote.');
            }
            report('played-and-voted');
            const deadline = Math.min(campaign.expiresAt, Date.now() + 30_000);
            while (Date.now() < deadline) {
                const stats = await json<GameStats>(host, '/api/stats');
                const roomRecorded = stats?.rooms?.some(room => room.code === code && room.status === 'GAME_OVER'
                    && room.playerCount === 2 && room.videoCount === 1 && room.totalPoints === 4);
                const clipRecorded = stats?.recentVideos?.some(clip => clip.roomCode === code && clip.creatorName === creator.profile
                    && clip.prompt === ball.prompt && clip.roundPoints === 4 && !clip.evictedAt);
                if (roomRecorded && clipRecorded) { report('round-and-archive-confirmed', { room: code }); return; }
                await wait(1_500);
            }
            throw new CheckFailed('Matching room and clip did not both appear in the archive.');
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

if (import.meta.main) {
    void run().catch(error => {
        console.error(error instanceof CheckFailed ? error.message : 'Browser validation stopped. Check the stage and admission before any further action.');
        process.exitCode = 1;
    });
}
