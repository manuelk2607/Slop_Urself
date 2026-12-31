import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { chromium, webkit, type Page } from 'playwright';
import { testImage } from '../support/images';
import { artifactPath } from '../support/artifacts';

const directory = await mkdtemp(join(tmpdir(), 'slop-hf-e2e-'));
const base = 'http://127.0.0.1:3326';
const server = spawn(process.execPath, ['--import', 'tsx', 'tests/support/hf-server.ts'], {
    env: { ...process.env, PORT: '3326', DATABASE_URL: '', AUTH_MODE: '',
        AI_GPU_SECONDS_PER_ROUND: '0', HF_TOKEN: 'central', HF_OAUTH_CLIENT_ID: 'isolated-test-client', HF_OAUTH_ORIGIN: '',
        HF_OAUTH_ENCRYPTION_KEY: '', HF_LOCAL_STORAGE_DIR: directory, AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test',
        AWS_ENDPOINT_URL_S3: 'https://storage.test', AUTH_COOKIE_SECRET: 'isolated-hf-test-signing-key-at-least-32-characters' },
    stdio: ['ignore', 'pipe', 'pipe']
});
const exit = new Promise(resolve => server.once('exit', resolve));
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;
try {
    await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error('HF test server startup timeout')), 15_000);
        server.stdout.on('data', value => { if (String(value).includes('Server läuft')) { clearTimeout(timer); resolve(); } });
        server.once('error', reject); server.once('exit', () => { clearTimeout(timer); reject(new Error('HF test server exited early')); });
    });
    browser = await (process.env.TEST_BROWSER_ENGINE === 'webkit' ? webkit : chromium).launch({ headless: true, executablePath: process.env.TEST_BROWSER_PATH || undefined });
    // Check consent on a mobile Worlds session without granting real OAuth access.
    const worlds = await browser.newPage({ locale: 'de-DE', viewport: { width: 375, height: 812 } });
    const account = { id: 'test-worlds', name: 'TestWorlds', expiresAt: Date.now() + 60_000 };
    let saved = false;
    await worlds.route('**/api/session*', route => route.fulfill({ json: { account, source: 'worlds' } }));
    await worlds.route('**/api/hf**', route => {
        const req = route.request(), url = new URL(req.url());
        if (url.pathname === '/api/hf/restore') return route.fulfill({ json: { remembered: saved } });
        if (url.pathname === '/api/hf/device' && req.method() === 'POST') {
            saved = url.searchParams.get('remember') === '1';
            return route.fulfill({ json: { pending: true, remember: saved, userCode: 'ABCD-1234',
                verificationUrl: 'https://huggingface.co/oauth/device', expiresAt: Date.now() + 60_000 } });
        }
        if (req.method() === 'DELETE') saved = false;
        return route.fulfill({ json: { configured: true, connected: saved, pending: false, username: 'test' } });
    });
    await worlds.goto(base);
    const option = worlds.locator('#hfRemember');
    await worlds.locator('#hfAccountButton').click();
    await option.waitFor({ state: 'visible' });
    assert.equal(await option.isChecked(), false);
    await option.check();
    await worlds.locator('#hfConnectButton').click();
    await worlds.locator('#hfDevice').waitFor({ state: 'visible' });
    assert.ok(saved);
    await worlds.reload();
    await worlds.locator('#hfAccountButton').click();
    await worlds.locator('#hfDisconnectButton').waitFor({ state: 'visible' });
    assert.ok(await option.isChecked() && await option.isDisabled());
    worlds.once('dialog', dialog => void dialog.accept());
    await Promise.all([worlds.waitForEvent('load'), worlds.locator('#hfDisconnectButton').click()]);
    assert.equal(saved, false);
    await worlds.close();
    const contexts = await Promise.all([1280, 375].map(width => browser!.newContext({ locale: 'de-DE', viewport: { width, height: 900 } })));
    const pages = await Promise.all(contexts.map(context => context.newPage()));
    const errors: string[] = [];
    for (const [i, page] of pages.entries()) {
        page.on('pageerror', error => errors.push(error.message));
        page.on('dialog', dialog => { errors.push(dialog.message()); void dialog.dismiss(); });
        await page.goto(base); await page.locator('#screenAuth').waitFor({ state: 'visible' });
        await page.locator('#authUsername').fill(i ? 'PersonalB' : 'PersonalA'); await page.locator('#authSubmit').click();
        await page.locator('#screenLobby').waitFor({ state: 'visible' });
        assert.equal((await (await page.request.get(`${base}/api/config`)).json()).aiRoundLimit, 0);
        // Bypass the UI gate: the server itself must reject unlinked players.
        const denial = await page.evaluate(() => new Promise<string>((resolve, reject) => {
            const io = (window as unknown as { io: (options: object) => { on: (event: string, listener: (data?: string) => void) => void; emit: (event: string, payload: object) => void; disconnect: () => void } }).io;
            const connection = io({ forceNew: true });
            const timer = setTimeout(() => { connection.disconnect(); reject(new Error('Missing HF server-side rejection')); }, 5000);
            connection.on('connect', () => connection.emit('createRoom', {}));
            connection.on('hfRequired', data => { clearTimeout(timer); connection.disconnect(); resolve(data || ''); });
        }));
        assert.match(denial, /Hugging-Face-Konto/);
        await page.locator('#createRoomButton').click();
        await page.locator('#hfDialog').waitFor({ state: 'visible' });
        assert.equal(await page.locator('#screenRoomLobby').isVisible(), false);
        await page.locator('#hfCloseButton').click();
        await page.locator('#hfAccountButton').click();
        assert.equal(await page.locator('#hfRemember').isVisible(), false);
        await page.locator('#hfConnectButton').click();
        await page.locator('#hfDevice').waitFor({ state: 'visible' });
        assert.equal(await page.locator('#hfDeviceCode').innerText(), i ? 'EFGH-5678' : 'ABCD-1234');
        const pending = await (await page.request.get(`${base}/api/hf/device`)).json();
        assert.equal(pending.pending, true);
        assert.equal('deviceCode' in pending, false);
        if (i === 1) {
            await page.reload(); await page.locator('#screenLobby').waitFor({ state: 'visible' });
            await page.locator('#hfAccountButton').click(); await page.locator('#hfDevice').waitFor({ state: 'visible' });
            assert.equal(await page.locator('#hfDeviceCode').innerText(), 'EFGH-5678');
        }
        // Only HF approval is simulated; device polling, vault, cookie and UI reload use real app code.
        await page.waitForEvent('load');
        await page.locator('#screenLobby').waitFor({ state: 'visible' });
        await page.locator('#hfDialog').waitFor({ state: 'visible' });
        await page.waitForFunction(() => document.getElementById('hfStatus')?.textContent?.includes('300 / 300'));
        await page.locator('#hfCloseButton').click();
    }
    const [host, guest] = pages;
    await host.locator('#createRoomButton').click(); await host.locator('#screenRoomLobby').waitFor({ state: 'visible' });
    await guest.locator('#roomCodeInput').fill(await host.locator('#displayRoomCode').innerText());
    await guest.locator('#joinRoomButton').click(); await guest.locator('#screenRoomLobby').waitFor({ state: 'visible' });
    await host.waitForFunction(() => document.getElementById('roomRoundLimitHint')?.textContent?.includes('2 Runden'));
    await host.locator('#roomRoundCountInput').fill('2'); await host.locator('#roomRoundCountInput').dispatchEvent('change');
    await guest.waitForFunction(() => (document.getElementById('roomRoundCountInput') as HTMLInputElement).value === '2');
    await host.locator('#startGameButton').click();
    const png = testImage(320, 240);
    const quotaStatus = async (page: Page) => (await page.request.get(`${base}/api/hf`)).json();
    const remaining = async () => Promise.all(pages.map(async page => (await quotaStatus(page)).remainingSeconds));
    assert.deepEqual(await remaining(), [300, 300]);
    const upload = async (page: Page) => {
        await page.locator('#creatorControls').waitFor({ state: 'visible' });
        await page.locator('#imageInput').setInputFiles({ name: 'test.png', mimeType: 'image/png', buffer: png });
        await page.locator('#imagePreview').waitFor({ state: 'visible' });
        await page.locator('#promptInput').fill('The subject waves.'); await page.locator('#uploadButton').click();
        await Promise.all(pages.map(p => p.locator('#screenVoting').waitFor({ state: 'visible' })));
        await Promise.all(pages.map(p => p.waitForFunction(() => {
            const video = document.getElementById('votingVideoPlayer') as HTMLVideoElement;
            return video.readyState >= 2 && video.duration >= 5 && video.currentTime > 0.3 && !video.error;
        })));
    };
    const readBudgetDuringMatch = async (page: Page, account: string, seconds: number) => {
        const requests: string[] = [];
        const collect = (request: import('playwright').Request) => {
            const pathname = new URL(request.url()).pathname;
            if (pathname.startsWith('/api/hf')) requests.push(`${request.method()} ${pathname}`);
        };
        page.on('request', collect);
        try {
            await page.locator('#hfAccountButton').click();
            await page.locator('#hfMatchHint').waitFor({ state: 'visible' });
            await page.locator('#hfStatus').filter({ hasText: `${account} · ${seconds} / 300 GPU-Sekunden` }).waitFor();
            assert.equal(await page.locator('#hfManagement').isVisible(), false);
            await page.locator('#hfCloseButton').click();
            assert.deepEqual(requests, ['GET /api/hf']);
        } finally { page.off('request', collect); }
    };
    for (let round = 1; round <= 2; round++) {
        await upload(host);
        assert.deepEqual(await remaining(), [300 - 70 * round, 300 - 70 * (round - 1)]);
        if (round === 1) {
            await Promise.all([readBudgetDuringMatch(host, 'hf-a', 230), readBudgetDuringMatch(guest, 'hf-b', 300)]);
            await host.reload(); await host.locator('#screenVoting').waitFor({ state: 'visible' });
        }
        await guest.locator('[data-points="4"]').click(); await host.locator('#screenResult').waitFor({ state: 'visible' });
        await host.locator('#nextRoundButton').click(); await upload(guest);
        assert.deepEqual(await remaining(), [300 - 70 * round, 300 - 70 * round]);
        await host.locator('[data-points="3"]').click();
        if (round < 2) { await host.locator('#screenResult').waitFor({ state: 'visible' }); await host.locator('#nextRoundButton').click(); }
    }
    await Promise.all(pages.map(p => p.locator('#screenGameOver').waitFor({ state: 'visible' })));
    assert.match(await host.locator('#winnerName').innerText(), /PersonalA.*8 Punkten/);
    assert.equal(await guest.locator('#winnerName').innerText(), await host.locator('#winnerName').innerText());
    assert.deepEqual(await guest.locator('#finalScoreList li').allTextContents(), await host.locator('#finalScoreList li').allTextContents());
    for (const page of pages) {
        const status = await quotaStatus(page);
        assert.equal(status.remainingSeconds, 160);
        assert.equal('token' in status, false);
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    }
    await host.locator('#hfAccountButton').click();
    await host.locator('#hfConnectButton:enabled').waitFor({ state: 'visible' });
    assert.equal(await host.locator('#hfDisconnectButton').isVisible(), true);
    assert.equal(await host.locator('#hfMatchHint').isVisible(), false);
    await host.locator('#hfCloseButton').click();
    assert.deepEqual(errors, []);
    await guest.screenshot({ path: artifactPath('slopurself-personal-hf-game.png'), fullPage: true });
    // A new game profile bound to the same verified HF subject may watch, but
    // cannot acquire a second voting slot. No extra generation is needed.
    await guest.locator('#leaveRoomButton').click(); await guest.locator('#screenLobby').waitFor({ state: 'visible' });
    await guest.locator('#createRoomButton').click(); await guest.locator('#screenRoomLobby').waitFor({ state: 'visible' });
    const alias = await (await browser.newContext({ locale: 'de-DE' })).newPage();
    alias.on('pageerror', error => errors.push(error.message));
    await alias.goto(base); await alias.locator('#screenAuth').waitFor({ state: 'visible' });
    await alias.locator('#authUsername').fill('PersonalBAlias'); await alias.locator('#authSubmit').click();
    await alias.locator('#screenLobby').waitFor({ state: 'visible' });
    await alias.locator('#hfAccountButton').click(); await alias.locator('#hfConnectButton').click();
    await alias.locator('#hfDeviceCode').waitFor({ state: 'visible' });
    await alias.waitForEvent('load'); await alias.locator('#hfDialog').waitFor({ state: 'visible' });
    await alias.waitForFunction(() => document.getElementById('hfStatus')?.textContent?.includes('160 / 300'));
    await alias.locator('#hfCloseButton').click();
    await alias.locator('#roomCodeInput').fill(await guest.locator('#displayRoomCode').innerText());
    await alias.locator('#joinRoomButton').click();
    await alias.waitForFunction(() => document.getElementById('lobbyError')?.textContent?.includes('nur einen Spieler'));
    assert.equal(await alias.locator('#screenRoomLobby').isVisible(), false);
    assert.equal(await guest.locator('#playerCount').innerText(), '1');
    await alias.locator('#watchRoomButton').click(); await alias.locator('#screenRoomLobby').waitFor({ state: 'visible' });
    await alias.waitForFunction(() => !document.getElementById('spectatorRole')?.hidden);
    assert.deepEqual(errors, []);
    console.log('PASS: separate OAuth sessions, four simulated creator-token videos, reload/voting, duplicate-HF player rejected while spectator permitted; no real GPU usage.');
} finally {
    await browser?.close(); server.kill('SIGTERM'); await exit;
    await rm(directory, { recursive: true, force: true });
}
