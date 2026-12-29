import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { buildVideoPrompt, VIDEO_NEGATIVE_PROMPT } from '../../src/shared/video-prompt';
import { FLOOR_BALL, VALIDATION_PAIR } from '../../src/security/live-validation';
import { imagePixelDigest, normalizeImage } from '../../src/security/images';
const base = process.argv[2] || 'http://127.0.0.1:3310';
const browser = await (process.env.TEST_BROWSER_ENGINE === 'webkit' ? webkit : chromium).launch({ headless: true, executablePath: process.env.TEST_BROWSER_PATH || undefined });
try {
    const page = await browser.newPage({ locale: 'de-DE', viewport: { width: 375, height: 812 } });
    const errors: string[] = []; page.on('pageerror', error => errors.push(error.message));
    let submitted = false;
    page.on('websocket', ws => ws.on('framesent', ({ payload }) => {
        if (String(payload).includes('sendImage')) submitted = true;
    }));
    await page.goto(base); await page.locator('#usernameInput').fill('PromptPreview');
    await page.locator('#createRoomButton').click(); await page.locator('#screenRoomLobby').waitFor({ state: 'visible' });
    await page.locator('#startGameButton').click(); await page.locator('#creatorControls').waitFor({ state: 'visible' });
    assert.equal(await page.locator('#promptPreview').isVisible(), false);
    const testFixture = page.locator('#selectFloorBallFixture');
    if (process.argv.includes('--floor-ball-build')) {
        let usable = false;
        await page.route('**/api/hf/validation?status=job', route => route.fulfill(usable
            ? { json: { admission: 'absent' } } : { status: 403, json: { error: 'unavailable' } }));
        await testFixture.click();
        await page.getByRole('button', { name: 'Testbild nicht verfügbar' }).waitFor({ state: 'visible' });
        assert.equal(await page.locator('#imagePreview').isVisible(), false);
        assert.equal(await page.locator('#promptInput').inputValue(), '');
        usable = true;
        await testFixture.click();
        await page.locator('#imagePreview').waitFor({ state: 'visible' });
        assert.equal(await page.locator('#promptInput').inputValue(), FLOOR_BALL.prompt);
        const source = (await page.locator('#imagePreview').getAttribute('src'))!;
        assert.equal(await imagePixelDigest(await normalizeImage(source), { width: 640, height: 640 }), FLOOR_BALL.pixelSha256);
        assert.equal(submitted, false);
        console.log('PASS: test-build fixture requires an unused admission, preserves exact pixels and prompt, and does not submit.');
        await page.locator('#promptInput').fill('');
    } else {
        assert.equal(await testFixture.count(), 0);
    }
    const prompt = '<img src=x onerror=alert(1)> Transform the paper bird into a butterfly.';
    await page.locator('#promptInput').fill(prompt);
    const summary = page.locator('#promptPreview summary'); await summary.focus(); await page.keyboard.press('Enter');
    assert.equal(await page.locator('#effectivePrompt').innerText(), buildVideoPrompt(prompt));
    assert.equal(await page.locator('#effectivePrompt img').count(), 0);
    assert.ok((await page.locator('#promptPreview').innerText()).includes(VIDEO_NEGATIVE_PROMPT));
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
    await page.reload(); await page.locator('#creatorControls').waitFor({ state: 'visible' });
    await page.locator('#promptPreview summary').click();
    assert.equal(await page.locator('#effectivePrompt').innerText(), buildVideoPrompt(prompt));
    await page.locator('#promptInput').fill(''); assert.equal(await page.locator('#promptPreview').isVisible(), false);
    let previousImage: string | null = null;
    for (const [index, fixture] of ['ball', 'cube'].entries()) {
        await page.locator('#imageInput').setInputFiles(`tests/fixtures/live-validation/${fixture}.png`);
        await page.waitForFunction(previous => {
            const current = document.querySelector('#imagePreview')?.getAttribute('src');
            return current?.startsWith('data:image/') && current !== previous;
        }, previousImage);
        previousImage = await page.locator('#imagePreview').getAttribute('src');
        assert.match(previousImage!, /^data:image\/png;base64,/u);
        assert.equal(await imagePixelDigest(await normalizeImage(previousImage), { width: 640, height: 640 }),
            VALIDATION_PAIR[index].pixelSha256, `Displayed and uploaded pixels must match the approved ${fixture} fixture`);
    }
    await page.locator('#leaveRoomButton').click(); await page.locator('#screenLobby').waitFor({ state: 'visible' });
    assert.deepEqual(errors, []);
    console.log('PASS: exact shared effective prompt, literal markup, keyboard details, mobile width, restored preview and lossless pixels on both approved PNGs; no GPU calls.');
} finally { await browser.close(); }
