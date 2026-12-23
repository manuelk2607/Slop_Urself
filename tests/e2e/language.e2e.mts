import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:3310';
const engine = process.env.TEST_BROWSER_ENGINE === 'webkit' ? webkit : chromium;
const browser = await engine.launch({ headless: true, executablePath: process.env.TEST_BROWSER_PATH || undefined });
try {
    const page = await browser.newPage({ locale: 'en-US', viewport: { width: 320, height: 740 } });
    const german = page.getByRole('button', { name: 'Deutsch', exact: true });
    const english = page.getByRole('button', { name: 'English', exact: true });
    const choice = () => page.locator('html').getAttribute('lang');
    await page.goto(base);
    await page.getByRole('button', { name: 'Create a room', exact: true }).waitFor();
    assert.equal(await choice(), 'en');
    assert.equal(await english.getAttribute('aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);

    await page.locator('#usernameInput').fill('Mein Testname');
    await page.locator('#roomCodeInput').fill('xy');
    await page.getByRole('button', { name: 'Join', exact: true }).click();
    assert.equal(await page.locator('#lobbyError').innerText(), 'Enter a four-character room code.');
    await german.focus();
    await german.press('Enter');
    assert.equal(await choice(), 'de');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(await page.locator('#lobbyError').innerText(), 'Bitte gib einen 4-stelligen Raumcode ein.');
    assert.equal(await page.locator('#roomCodeInput').inputValue(), 'xy');
    assert.equal(await page.locator('#usernameInput').inputValue(), 'Mein Testname');

    await page.getByRole('button', { name: 'Neuen Raum erstellen', exact: true }).click();
    await page.getByRole('heading', { name: 'Raum-Lobby', exact: true }).waitFor();
    const roomCode = await page.locator('#displayRoomCode').innerText();
    const player = await page.locator('#lobbyPlayerList .player-name').innerText();
    await english.click();
    assert.equal(await page.getByRole('heading', { name: 'Room lobby', exact: true }).isVisible(), true);
    assert.match(await page.locator('#hostNotice').innerText(), /Everyone ready/);
    assert.equal(await page.locator('#displayRoomCode').innerText(), roomCode);
    assert.equal(await page.locator('#lobbyPlayerList .player-name').innerText(), player.replace('(Host)', '(host)'));
    assert.match(await page.locator('#lobbyPlayerList small').innerText(), /Not ready/);
    await page.reload();
    await page.getByRole('heading', { name: 'Room lobby', exact: true }).waitFor();
    assert.equal(await page.locator('#displayRoomCode').innerText(), roomCode);

    const signedIn = await browser.newContext({ locale: 'de-DE', viewport: { width: 1280, height: 800 } });
    const signedInOrigin = 'https://slop-locale.example';
    await signedIn.addCookies([{ name: '__Host-worlds-locale', value: 'en', url: signedInOrigin, secure: true }]);
    const signedInPage = await signedIn.newPage();
    await signedInPage.addInitScript(() => {
        localStorage.setItem('worlds.locale', 'de');
    });
    // Load the local build on a secure origin to exercise the real production cookie rules.
    await signedInPage.route(`${signedInOrigin}/**`, async route => {
        const resource = new URL(route.request().url());
        const response = await page.request.get(base + resource.pathname + resource.search);
        await route.fulfill({ status: response.status(), contentType: response.headers()['content-type'], body: await response.body() });
    });
    await signedInPage.route('**/api/config', route => route.fulfill({ json: {
        authEnabled: true, worldsEnabled: true, generationBlocked: true, hfRequired: true,
    } }));
    await signedInPage.route('**/api/session*', route => route.fulfill({ json: {
        account: { id: 'local-fixture', name: 'Beispielname' }, source: 'worlds',
    } }));
    await signedInPage.route('**/api/hf', route => route.fulfill({ json: { configured: true, connected: false } }));
    await signedInPage.route('**/api/hf/device', route => route.fulfill({ json: { pending: false } }));
    await signedInPage.goto(signedInOrigin);
    await signedInPage.locator('#accountName').getByText('Beispielname', { exact: true }).waitFor();
    await signedInPage.getByRole('button', { name: 'Connect HF', exact: true }).waitFor();
    assert.match(await signedInPage.locator('#publicGenerationStatus').innerText(), /New AI videos/);
    assert.equal(await signedInPage.locator('#worldsAccount').getAttribute('href'), '/auth/worlds?ui_locales=en');
    await signedInPage.getByRole('button', { name: 'Deutsch', exact: true }).click();
    assert.match(await signedInPage.locator('#publicGenerationStatus').innerText(), /Neue KI-Videos/);
    assert.equal(await signedInPage.locator('#accountName').innerText(), 'Beispielname');
    await signedInPage.locator('#hfAccountButton').click();
    await signedInPage.getByRole('heading', { name: 'KI-Konto', exact: true }).waitFor();
    await signedInPage.locator('#hfConnectButton:enabled').waitFor();
    console.log('PASS: DE/EN game copy, saved language, existing room, and signed-in language from Worlds.');
} finally {
    await browser.close();
}
