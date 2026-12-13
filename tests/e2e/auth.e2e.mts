import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import dotenv from 'dotenv';
import { chromium, webkit } from 'playwright';
import { artifactPath } from '../support/artifacts';
dotenv.config({ path: '.env.local', quiet: true });
const base = process.argv[2] || 'http://127.0.0.1:3312';
const browser = await (process.env.TEST_BROWSER_ENGINE === 'webkit' ? webkit : chromium).launch({ headless: true, executablePath: process.env.TEST_BROWSER_PATH });
const context = await browser.newContext({ locale: 'de-DE', viewport: { width: 375, height: 812 } });
const page = await context.newPage();
const username = `audit_${randomUUID().slice(0, 8)}`;
let profileId: string | undefined;
const errors: string[] = [];
page.on('pageerror', error => errors.push(error.message));
try {
    await page.goto(base); await page.locator('#screenAuth').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#screenAuth h2').innerText(), 'Anmelden oder registrieren');
    assert.equal(await page.locator('#authSubmit').innerText(), 'Neuen Benutzer registrieren');
    assert.equal(await page.locator('#existingNameButton').innerText(), 'Vorhandenen Benutzer anmelden');
    assert.match(await page.locator('#authHint').innerText(), /Neu dabei.*Schon gespielt/);
    assert.equal(await page.locator('#authForm input[type=text]').count(), 1);
    assert.equal(await page.locator('#authPassword').isVisible(), false);
    assert.equal((await context.request.get(`${base}/api/session`)).status(), 401);
    await page.locator('#authUsername').fill(username);
    await page.setViewportSize({ width: 320, height: 740 });
    assert.equal(await page.locator('#accountName').evaluate(element => element.getBoundingClientRect().height < 50), true, 'A mobile username must not be squeezed between both account buttons.');
    const buttonHeights = await Promise.all(['authSubmit', 'existingNameButton'].map(id => page.locator(`#${id}`).evaluate(button => button.getBoundingClientRect().height)));
    let releaseLogin!: () => void;
    const heldLogin = new Promise<void>(resolve => { releaseLogin = resolve; });
    await page.route('**/api/session', async route => {
        if (route.request().method() === 'POST') await heldLogin;
        await route.continue();
    });
    const unknown = page.waitForResponse(response => response.url().endsWith('/api/session') && response.request().method() === 'POST');
    await page.locator('#existingNameButton').click();
    assert.equal(await page.locator('#existingNameButton').innerText(), 'Anmeldung l\u00e4uft...');
    assert.equal(await page.locator('#authForm').getAttribute('aria-busy'), 'true');
    assert.deepEqual(await Promise.all(['authSubmit', 'existingNameButton'].map(id => page.locator(`#${id}`).evaluate(button => button.getBoundingClientRect().height))), buttonHeights);
    releaseLogin();
    const rejected = await unknown;
    assert.equal(rejected.status(), 404);
    assert.equal(rejected.request().postDataJSON().mode, 'login');
    await page.waitForFunction(() => document.getElementById('authError')?.innerText.includes('Neuen Benutzer registrieren'));
    await page.unroute('**/api/session');
    assert.equal(await page.locator('#authForm').getAttribute('aria-busy'), null);
    await page.setViewportSize({ width: 375, height: 812 });
    assert.equal((await context.request.get(`${base}/api/session`)).status(), 401, 'Login must not silently register an unknown user.');
    const created = page.waitForResponse(response => response.url().endsWith('/api/session') && response.request().method() === 'POST');
    await page.locator('#authSubmit').click();
    const registration = await created;
    assert.equal(registration.request().postDataJSON().mode, 'create');
    const result = await registration.json(); profileId = result.account?.id;
    assert.ok(profileId);
    await page.locator('#screenLobby').waitFor({ state: 'visible', timeout: 15_000 });
    assert.equal(await page.locator('#usernameInput').isVisible(), false, 'The lobby must not ask for a second name.');
    await page.reload(); await page.locator('#screenLobby').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#accountName').innerText(), username);

    await page.locator('#hfAccountButton').click();
    await page.waitForFunction(() => document.getElementById('hfStatus')?.textContent?.includes('noch nicht eingerichtet'));
    assert.equal(await page.locator('#hfConnectButton').isDisabled(), true);
    assert.equal(await page.locator('#hfDisconnectButton').isVisible(), false);
    await page.locator('#hfCloseButton').click();
    await page.route('**/api/hf', async route => {
        if (route.request().method() !== 'GET') { await route.continue(); return; }
        await route.fulfill({ json: { configured: true, connected: true, username: 'HF_Testspieler', remainingSeconds: 300, totalSeconds: 300 } });
    });
    await page.locator('#hfAccountButton').click();
    await page.waitForFunction(() => document.getElementById('hfStatus')?.textContent?.includes('HF_Testspieler'));
    assert.equal(await page.locator('#hfDisconnectButton').isVisible(), true);
    assert.equal(await page.locator('#hfConnectButton').innerText(), 'HF-Verbindung erneuern');
    await page.setViewportSize({ width: 320, height: 740 });
    assert.equal(await page.locator('#hfDialog').evaluate(element => element.getBoundingClientRect().right <= innerWidth && element.scrollWidth <= element.clientWidth), true);
    assert.equal(await page.locator('#hfDialog').evaluate(element => {
        const box = element.getBoundingClientRect();
        return Math.abs(box.x + box.width / 2 - innerWidth / 2) < 2 && Math.abs(box.y + box.height / 2 - innerHeight / 2) < 2;
    }), true, 'The HF dialog must remain centered on mobile.');
    await page.screenshot({ path: artifactPath('slopurself-hf-mobile.png'), fullPage: true });
    await page.setViewportSize({ width: 1280, height: 900 });
    assert.equal(await page.locator('#hfDialog').evaluate(element => {
        const box = element.getBoundingClientRect();
        return Math.abs(box.x + box.width / 2 - innerWidth / 2) < 2 && Math.abs(box.y + box.height / 2 - innerHeight / 2) < 2;
    }), true, 'The HF dialog must remain centered on desktop.');
    await page.screenshot({ path: artifactPath('slopurself-hf-desktop.png'), fullPage: true });
    await page.route('**/api/hf/device', route => route.fulfill({ json: route.request().method() === 'POST'
        ? { pending: true, userCode: 'ABCD-1234', verificationUrl: 'https://huggingface.co/oauth/device', expiresAt: Date.now() + 300_000, retryAfter: 5 }
        : { pending: false } }));
    await page.locator('#hfConnectButton').click();
    await page.locator('#hfDevice').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#hfDeviceCode').innerText(), 'ABCD-1234');
    assert.equal(await page.locator('#hfDeviceLink').getAttribute('href'), 'https://huggingface.co/oauth/device');
    assert.equal(await page.locator('#hfDeviceLink').getAttribute('rel'), 'noopener noreferrer');
    assert.equal(await page.locator('#hfConnectButton').isVisible(), false);
    await page.setViewportSize({ width: 320, height: 740 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.screenshot({ path: artifactPath('slopurself-hf-device-mobile.png'), fullPage: true });
    await page.locator('#hfDeviceCancel').click();
    await page.locator('#hfDevice').waitFor({ state: 'hidden' });
    assert.equal(await page.locator('#hfConnectButton').isVisible(), true);
    await page.unroute('**/api/hf/device');
    await page.locator('#hfCloseButton').click();
    await page.unroute('**/api/hf');
    await page.setViewportSize({ width: 375, height: 812 });

    const second = await browser.newContext({ locale: 'de-DE' });
    try {
        const another = await second.newPage();
        await another.goto(base); await another.locator('#screenAuth').waitFor({ state: 'visible' });
        await another.locator('#authUsername').fill(username.toUpperCase());
        await another.locator('#authSubmit').click();
        await another.waitForFunction(() => document.getElementById('authError')?.innerText.includes('bereits vergeben'));
        assert.match(await another.locator('#authError').innerText(), /Melde dich mit dem vorhandenen Benutzer an/);
        assert.equal(await another.locator('#screenAuth').isVisible(), true);
        await another.locator('#existingNameButton').click();
        await another.locator('#screenLobby').waitFor({ state: 'visible' });
        assert.equal((await (await second.request.get(`${base}/api/session`)).json()).account.id, profileId);
        assert.equal((await second.request.get(`${base}/api/stats`)).status(), 401, 'Knowing a profile name is not proof of ownership.');
        assert.equal(await another.locator('#identityNotice').isVisible(), true);
        assert.match(await another.locator('#identityNotice').innerText(), /bereits verbundenen HF-Konto/);
        assert.equal((await second.request.post(`${base}/api/session`, { headers: { origin: base }, data: { mode: 'refresh' } })).status(), 200, 'A pending shell can reconnect its bound HF identity.');
    } finally { await second.close(); }

    if (process.env.TEST_PROFILE_DB !== 'true') {
        await page.locator('#createRoomButton').click(); await page.locator('#screenRoomLobby').waitFor({ state: 'visible' });
        await page.reload(); await page.locator('#screenRoomLobby').waitFor({ state: 'visible' });
        await page.locator('#leaveRoomButton').click(); await page.locator('#screenLobby').waitFor({ state: 'visible' });
    }
    await page.locator('#signOutButton').click(); await page.locator('#screenAuth').waitFor({ state: 'visible' });
    assert.equal((await context.request.get(`${base}/api/session`)).status(), 401);
    await page.locator('#existingNameButton').click(); await page.locator('#screenLobby').waitFor({ state: 'visible' });
    assert.equal((await (await context.request.get(`${base}/api/session`)).json()).account.id, profileId);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    assert.deepEqual(errors, []);
    await page.locator('#signOutButton').click(); await page.locator('#screenAuth').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#authSubmit').innerText(), 'Neuen Benutzer registrieren');
    assert.equal(await page.locator('#existingNameButton').innerText(), 'Vorhandenen Benutzer anmelden');
    await page.screenshot({ path: artifactPath('slopurself-username-mobile.png'), fullPage: true });
    await page.setViewportSize({ width: 320, height: 740 });
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    for (const id of ['authSubmit', 'existingNameButton']) assert.equal(await page.locator(`#${id}`).evaluate(button => button.scrollWidth <= button.clientWidth), true);
    await page.screenshot({ path: artifactPath('slopurself-username-small-mobile.png'), fullPage: true });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.screenshot({ path: artifactPath('slopurself-username-desktop.png'), fullPage: true });
    console.log('PASS: clearly labeled registration/login, one username field, unknown-user login rejected, duplicate guidance, profile reuse, reload, sign-out, mobile/desktop layout and stable statistics ID.');
} catch (error) {
    console.error(await page.locator('#authError').innerText()); await page.screenshot({ path: artifactPath('slopurself-auth-failed.png'), fullPage: true }); throw error;
} finally {
    // The opt-in DB run removes only its exact newly created profile, never game history.
    if (profileId && process.env.TEST_PROFILE_DB === 'true') {
        const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED });
        await client.connect();
        try { await client.query('DELETE FROM user_profiles WHERE id = $1 AND name = $2', [profileId, username]); }
        finally { await client.end(); }
    }
    await browser.close();
}
