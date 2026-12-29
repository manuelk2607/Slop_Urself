declare const __SLOP_WAN_TEST_FLOOR_BALL__: { png: string; prompt: string } | null;

// Optional test build. The standard image change event, upload button and
// server checks still handle preparation, moderation and job admission.
export function installFloorBallFixture(input: HTMLInputElement, prompt: HTMLInputElement, currentTurn: () => string) {
    if (typeof __SLOP_WAN_TEST_FLOOR_BALL__ === 'undefined' || !__SLOP_WAN_TEST_FLOOR_BALL__) return;
    const fixture = __SLOP_WAN_TEST_FLOOR_BALL__;
    const button = document.createElement('button');
    button.id = 'selectFloorBallFixture';
    button.type = 'button';
    button.className = 'btn-muted';
    button.textContent = 'Geprüftes Ball-Testbild auswählen';
    input.parentElement!.append(button);

    button.addEventListener('click', async () => {
        const turn = currentTurn();
        if (!turn) return;
        button.disabled = true;
        try {
            // A current, unused test slot is required before selecting the
            // local synthetic fixture. This request does not submit it.
            const status = await fetch('/api/hf/validation?status=job', { cache: 'no-store', redirect: 'error' });
            if (!status.ok || (await status.json()).admission !== 'absent') throw new Error('No unused validation slot');
            if (turn !== currentTurn()) return;
            const png = Uint8Array.from(atob(fixture.png), character => character.charCodeAt(0));
            const selection = new DataTransfer();
            selection.items.add(new File([png], 'ball-floor-probe.png', { type: 'image/png' }));
            input.files = selection.files;
            input.dispatchEvent(new Event('change', { bubbles: true }));
            prompt.value = fixture.prompt;
            prompt.dispatchEvent(new Event('input', { bubbles: true }));
        } catch {
            button.textContent = 'Testbild nicht verfügbar';
        } finally {
            button.disabled = false;
        }
    });
}
