import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chromium, webkit, type Page } from 'playwright';
import { artifactPath } from '../support/artifacts';
import { connectTestHf } from '../support/hf-browser';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const directory = await mkdtemp(join(tmpdir(), 'slop-party-e2e-'));

const server = spawn(process.execPath, ['--import', 'tsx', 'tests/support/party-server.ts'], { env: { ...process.env,
    PORT: '3317', DATABASE_URL: '', AUTH_MODE: 'disabled', HF_TOKEN: 'test', AI_PROVIDER: 'wan22',
    HF_OAUTH_CLIENT_ID: 'test-public-client', HF_OAUTH_ORIGIN: '', HF_LOCAL_STORAGE_DIR: directory,
    MODERATION_LOCAL_STORAGE_DIR: join(directory, 'moderation'), ARCHIVE_RESERVATIONS_LOCAL_STORAGE_DIR: join(directory, 'archive'),
    AWS_ACCESS_KEY_ID: '', AWS_SECRET_ACCESS_KEY: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
const exited = new Promise<void>(resolve => server.once('exit', () => resolve()));
const ready = new Promise<void>((resolve, reject) => {
    server.stdout.on('data', data => { if (String(data).includes('Server läuft')) resolve(); });
    server.once('error', reject); server.once('exit', code => reject(new Error(`Party server exited: ${code}`)));
});
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
const visible = (page: Page, id: string) => page.locator(`#${id}`).waitFor({ state: 'visible', timeout: 15000 });
try {
    await ready;
    browser = await (process.env.TEST_BROWSER_ENGINE === 'webkit' ? webkit : chromium).launch({ headless: true, executablePath: process.env.TEST_BROWSER_PATH });
    const host = await (await browser.newContext({ locale: 'de-DE' })).newPage(), guest = await (await browser.newContext({ locale: 'de-DE', viewport: { width: 375, height: 812 } })).newPage();
    const pages = [host, guest], errors: string[] = [];
    for (const [i, page] of pages.entries()) {
        page.on('pageerror', error => errors.push(error.message));
        await page.goto('http://127.0.0.1:3317'); await page.locator('#authUsername').fill(`Replay${i}`);
        await page.locator('#authSubmit').click(); await visible(page, 'screenLobby');
        await connectTestHf(page, 'http://127.0.0.1:3317');
    }
    for (const mode of ['archive-vote', 'archive-guess']) {
        await host.locator('#createRoomButton').click(); await visible(host, 'screenRoomLobby');
        // The room opens before the first state update applies the quota limit.
        await host.locator('#startGameButton:disabled').waitFor({state:'visible',timeout:15000});
        const code = await host.locator('#displayRoomCode').innerText();
        await guest.goto(`http://127.0.0.1:3317/?room=${code}`); await visible(guest, 'screenLobby');
        assert.equal(await guest.locator('#roomCodeInput').inputValue(), code);
        await guest.locator('#joinRoomButton').click(); await visible(guest, 'screenRoomLobby');
        await host.locator('#gameMode').selectOption(mode); await host.locator('#phaseSeconds').selectOption('60');
        await host.waitForFunction(() => !(document.getElementById('startGameButton') as HTMLButtonElement).disabled);
        assert.equal(await guest.locator('#gameMode').isDisabled(), true);
        await host.reload(); await visible(host, 'screenRoomLobby'); assert.equal(await host.locator('#gameMode').inputValue(), mode);
        await host.locator('#startGameButton').click(); await Promise.all(pages.map(p => visible(p, 'screenVoting')));
        for (let turn = 0; turn < 2; turn++) {
            const judge = pages[turn], voter = pages[1 - turn];
            await voter.locator('#votingVideoPlayer').evaluate(async (video: HTMLVideoElement) => { await video.play(); });
            await voter.waitForFunction(() => (document.getElementById('votingVideoPlayer') as HTMLVideoElement).currentTime > 0);
            assert.match(await host.locator('#phaseCountdown').innerText(), /Noch \d+ s/);
            if (mode === 'archive-vote' && turn === 0) {
                const clip = await voter.locator('#votingVideoPlayer').getAttribute('src');
                const reportButton = voter.getByRole('button', { name: 'Inhalt melden', exact: true });
                await reportButton.click();
                const dialog = voter.getByRole('dialog', { name: 'Inhalt melden' });
                await dialog.waitFor({ state: 'visible' });
                assert.equal(await voter.locator('#votingVideoPlayer').evaluate((video: HTMLVideoElement) => video.paused), true);
                await dialog.getByLabel('Was ist das Problem?').selectOption('other');
                const submitted = voter.waitForResponse(response => response.url().endsWith('/api/moderation/reports') && response.request().method() === 'POST');
                await dialog.getByRole('button', { name: 'Meldung senden' }).click();
                const response = await submitted;
                assert.equal(response.status(), 200);
                assert.deepEqual(response.request().postDataJSON(), { url: clip, reason: 'other' });
                await dialog.getByRole('status').filter({ hasText: 'Danke. Die Meldung wurde zur Prüfung gespeichert.' }).waitFor();
                await dialog.getByRole('button', { name: 'Schließen' }).click();
                await dialog.waitFor({ state: 'hidden' });
                assert.equal(await voter.locator('#votingVideoPlayer').getAttribute('src'), clip);
                console.log('PASS: an authenticated voter can report the current clip without interrupting the round.');
            }
            if (mode === 'archive-guess') await voter.locator('#guessInput').fill('A plausible action');
            await voter.locator('[data-points="4"]').click();
            if (mode === 'archive-vote') await judge.locator('[data-points="5"]').click();
            else {
                await visible(judge, 'guessReview'); await judge.locator('#guessReviewList input').check(); await judge.locator('#confirmGuesses').click();
            }
            await Promise.all(pages.map(p => visible(p, turn ? 'screenGameOver' : 'screenResult')));
            if (!turn) { await host.locator('#nextRoundButton').click(); await Promise.all(pages.map(p => visible(p, 'screenVoting'))); }
        }
        assert.equal(await host.locator('#archiveRanking li').count(), 2);
        if (mode === 'archive-vote') assert.equal(await host.locator('#finalScoreList').isVisible(), false);
        else assert.match(await host.locator('#winnerName').innerText(), /2 Punkten/);
        assert.equal(await guest.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        await guest.screenshot({ path: artifactPath(`slopurself-${mode}-mobile.png`), fullPage: true });
        for (const page of pages) { await page.locator('#leaveRoomButton').click(); await visible(page, 'screenLobby'); }
    }
    await host.locator('#createRoomButton').click(); await visible(host, 'screenRoomLobby');
    const code = await host.locator('#displayRoomCode').innerText();
    await guest.locator('#roomCodeInput').fill(code);
    await guest.locator('#joinRoomButton').click(); await visible(guest, 'screenRoomLobby');
    await host.locator('#gameMode').selectOption('archive-vote');
    await host.locator('#startGameButton').click(); await Promise.all(pages.map(page => visible(page, 'screenVoting')));
    const clip = await guest.locator('#votingVideoPlayer').getAttribute('src');
    await host.locator('[data-points="5"]').click();
    await host.getByText('Bewertung gespeichert. Abgaben: 1/2', { exact: true }).waitFor();
    await host.locator('#leaveRoomButton').click(); await visible(host, 'screenLobby');
    await guest.getByText(/hat das Spiel verlassen/).waitFor();
    assert.equal(await guest.locator('#votingVideoPlayer').getAttribute('src'), clip);
    await guest.locator('[data-points="3"]').click(); await visible(guest, 'screenResult');
    await guest.locator('#nextRoundButton').click(); await visible(guest, 'screenVoting');
    await guest.locator('[data-points="5"]').click(); await visible(guest, 'screenGameOver');
    const results = await guest.locator('#archiveRanking li').allTextContents();
    assert.equal(results.length, 2);
    assert.ok(results.some(result => /4,0 \/ 5 \(2 Stimmen\)/.test(result)), 'The German ranking retains both ratings and localizes the score.');
    await guest.getByRole('button', { name: 'English', exact: true }).click();
    assert.match(await guest.locator('#archiveRanking').innerText(), /4\.0 \/ 5 \(2 votes\)/);
    await guest.locator('#leaveRoomButton').click(); await visible(guest, 'screenLobby');
    assert.deepEqual(errors, []);
    console.log('PASS: both archive modes with zero GPU quota, independent scores, every-voter best-of, rotating guessing judge, invitations, playback, reload, mobile layout and accepted votes surviving host departure.');
} finally { await browser?.close(); server.kill('SIGTERM'); await exited; await rm(directory, { recursive: true, force: true }); }
