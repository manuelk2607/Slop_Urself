import assert from 'node:assert/strict';
import { artifactPath } from '../support/artifacts';
import { chromium, webkit } from 'playwright';

const base = process.argv[2] || 'http://127.0.0.1:3310';
const browser = await (process.env.TEST_BROWSER_ENGINE === 'webkit' ? webkit : chromium).launch({ headless: true, executablePath: process.env.TEST_BROWSER_PATH });
try {
    const broken = await browser.newPage({ locale: 'de-DE' });
    await broken.route('**/script.js', route => route.abort());
    await broken.goto(base);
    await broken.locator('#screenStartup').waitFor({ state: 'visible' });
    assert.match(await broken.locator('#startupStatus').innerText(), /konnte nicht geladen/);
    const unavailable = await browser.newPage({ locale: 'de-DE' });
    await unavailable.route('**/api/config', route => route.fulfill({ status: 503, contentType: 'application/json', body: '{}' }));
    await unavailable.goto(base); await unavailable.locator('#screenAuth').waitFor({ state: 'visible' });
    assert.match(await unavailable.locator('#authError').innerText(), /nicht erreichbar/);
    const quota = await browser.newPage({ locale: 'de-DE', viewport: { width: 375, height: 812 } });
    let configRequests = 0;
    await quota.route('**/api/config', route => {
        configRequests++;
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ authEnabled: false, mockAi: true, hfRequired: false, quotaMode: 'unavailable', aiRoundLimit: 0 }) });
    });
    await quota.goto(base); await quota.locator('#screenLobby').waitFor({ state: 'visible' });
    assert.equal(await quota.locator('#roundCountInput, #roundLimitHint').count(), 0);
    assert.equal(await quota.locator('#screenLobby input[type="number"]').count(), 0);
    assert.equal(await quota.locator('#createRoomButton').isEnabled(), true);
    assert.equal(await quota.locator('#joinRoomButton').isEnabled(), true);
    assert.equal(await quota.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await quota.screenshot({ path: artifactPath('slopurself-home-mobile.png'), fullPage: true });
    await quota.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await quota.locator('#usernameInput').fill('RoundHost');
    await quota.locator('#createRoomButton').click();
    await quota.locator('#screenRoomLobby').waitFor({ state: 'visible' });
    assert.equal(await quota.locator('#roomRoundCountInput').inputValue(), '1');
    const maximum = Number(await quota.locator('#roomRoundCountInput').getAttribute('max'));
    assert.ok(maximum >= 1);
    await quota.locator('#roomRoundCountInput').fill('100'); await quota.locator('#roomRoundCountInput').blur();
    await quota.waitForFunction(limit => (document.getElementById('roomRoundCountInput') as HTMLInputElement).value === String(limit), maximum);
    assert.equal(configRequests, 1, 'The homepage must not fetch or poll a separate round limit.');
    assert.equal(await quota.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await quota.screenshot({ path: artifactPath('slopurself-quota-mobile.png'), fullPage: true });
    const central=await browser.newPage({ locale: 'de-DE',viewport:{width:320,height:740}});
    await central.route('**/api/config',route=>route.fulfill({json:{authEnabled:true,worldsEnabled:true,mockAi:true,hfRequired:false,quotaMode:'unavailable',aiRoundLimit:0}}));
    await central.route('**/api/session',route=>route.fulfill({status:401,json:{}}));
    await central.goto(base);await central.locator('#screenAuth').waitFor({state:'visible'});
    assert.equal(await central.locator('#authForm').isVisible(),false,'Worlds mode must not offer local username or password authentication');
    const link=central.locator('#worldsSignIn a');assert.equal(await link.isVisible(),true);assert.match(await link.getAttribute('href')??'',/^\/auth\/start\?/);
    assert.ok(await central.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const transition = await browser.newPage({locale: 'de-DE', viewport: {width: 320, height: 740}});
    await transition.route('**/api/config', route => route.fulfill({json: {
        authEnabled: true, worldsEnabled: true, worldsTransition: true, hfRequired: true, generationBlocked: true
    }}));
    await transition.route('**/api/session', route => route.fulfill({status: 401, json: {}}));
    await transition.goto(base);
    await transition.getByRole('link', { name: 'Mit Worlds anmelden', exact: true }).waitFor();
    assert.equal(await transition.locator('#authForm').isVisible(), false);
    assert.match(await transition.locator('#publicGenerationStatus').innerText(), /Neue KI-Videos.*gesperrt.*Archivpartien/);
    assert.equal(await transition.locator('#publicGenerationStatus').isVisible(), true);
    assert.equal(await central.locator('#publicGenerationStatus').isVisible(), false);
    assert.match(await transition.locator('#authHint').innerText(), /Danach kannst du ein vorhandenes Slop-Profil übernehmen/);
    assert.equal(await transition.getByRole('button', {name: 'Vorhandenen Benutzer anmelden'}).isVisible(), false);
    assert.equal(await transition.locator('#authSubmit').isVisible(), false);
    await transition.close();
    const hfUnavailable = await browser.newPage({ locale: 'de-DE' });
    let unblockHf!: () => void;
    const finishHf = new Promise<void>(resolve => { unblockHf = resolve; });
    await hfUnavailable.route('**/api/config', route => route.fulfill({json: {
        authEnabled: true, worldsEnabled: true, worldsTransition: true, hfRequired: true
    }}));
    await hfUnavailable.route(/\/api\/session(?:\?|$)/, route => route.fulfill({json: {
        account: {id: 'worlds-fixture', name: 'Worlds fixture'}, source: 'worlds'
    }}));
    await hfUnavailable.route('**/api/hf', async route => {
        await finishHf;
        await route.fulfill({status: 503, json: {}});
    });
    await hfUnavailable.route('**/api/hf?quota=0', route => route.fulfill({ json: { configured: true, connected: true } }));
    try {
        const requested = hfUnavailable.waitForRequest(response => new URL(response.url()).pathname === '/api/hf', {timeout: 10_000});
        await hfUnavailable.goto(base);
        await requested;
        await hfUnavailable.getByRole('button', {name: 'Statistiken ansehen'}).waitFor({timeout: 3000});
        assert.equal(await hfUnavailable.locator('#hfRequirement').isVisible(), true);
        await hfUnavailable.locator('#createRoomButton').click();
        await hfUnavailable.locator('#screenRoomLobby').waitFor({ state: 'visible', timeout: 5000 });
        const answered = hfUnavailable.waitForResponse(response => new URL(response.url()).pathname === '/api/hf', {timeout: 10_000});
        unblockHf();
        assert.equal((await answered).status(), 503);
    } finally {
        unblockHf();
        await hfUnavailable.close();
    }
    for(const locale of ['de-DE','en-GB']){
        const expiry=await browser.newPage({locale,viewport:{width:320,height:740}});
        await expiry.clock.install();
        await expiry.route('**/api/config',route=>route.fulfill({json:{authEnabled:true,worldsEnabled:true,mockAi:true,hfRequired:false}}));
        let refreshes = 0;
        const savedAccount = {id: 'synthetic-expiry-only', name: 'Existing profile'};
        expiry.setDefaultTimeout(10_000);
        await expiry.route(/\/api\/session(?:\?|$)/, route =>
            route.fulfill(route.request().method() === 'GET' || ++refreshes === 1
                ? {json: {account: savedAccount, source: 'worlds'}}
                : {status: 401, json: {error: 'Bitte gib deinen Benutzernamen erneut ein.'}}));
        await expiry.goto(base);await expiry.locator('#screenLobby').waitFor({state:'visible'});
        assert.equal(await expiry.locator('#worldsAccount').isVisible(),true);
        assert.equal(await expiry.locator('#worldsAccount').evaluate(element=>getComputedStyle(element).textDecorationLine),'none');
        await expiry.clock.fastForward(300_001);
        await expiry.locator('#screenAuth').waitFor({state:'visible'});
        assert.match(await expiry.locator('#authError').innerText(),locale==='de-DE'?/Sitzung.*abgelaufen.*Worlds Hub/:/session has expired.*Worlds Hub/);
        assert.equal(await expiry.locator('#authForm').isVisible(),false);
        await expiry.close();
    }
    console.log('PASS: missing bundle/backend show errors; round selection exists only inside the room, defaults to one and clamps to the server limit; homepage does not poll quota; mobile layout fits.');
} finally { await browser.close(); }
