import { copy, systemText, t } from './language';
import { createElement, Link2, X, Copy } from 'lucide';

interface Connection { configured?: boolean; connected?: boolean; username?: string; remainingSeconds?: number; totalSeconds?: number; quotaUnavailable?: boolean; error?: string }
interface Device { remember?: boolean; remembered?: boolean; pending?: boolean; userCode?: string; verificationUrl?: string; expiresAt?: number; retryAfter?: number; connected?: boolean; error?: string }
export function huggingFaceConnection() {
    const open = document.getElementById('hfAccountButton') as HTMLButtonElement;
    const dialog = document.getElementById('hfDialog') as HTMLDialogElement;
    const close = document.getElementById('hfCloseButton') as HTMLButtonElement;
    const connect = document.getElementById('hfConnectButton') as HTMLButtonElement;
    const disconnect = document.getElementById('hfDisconnectButton') as HTMLButtonElement;
    const status = document.getElementById('hfStatus')!;
    const error = document.getElementById('hfError')!;
    const device = document.getElementById('hfDevice')!;
    const code = document.getElementById('hfDeviceCode')!;
    const deviceLink = document.getElementById('hfDeviceLink') as HTMLAnchorElement;
    const copyButton = document.getElementById('hfCopyCode') as HTMLButtonElement;
    const cancel = document.getElementById('hfDeviceCancel') as HTMLButtonElement;
    const requirement = document.getElementById('hfRequirement')!;
    const remember = document.getElementById('hfRemember') as HTMLInputElement;
    const option = document.getElementById('hfRememberOption')!;
    const hint = document.getElementById('hfRememberHint')!;
    let worlds = false, remembered = false, restoreFailed = false;
    async function restore() {
        if (!worlds) return;
        try {
            const result = await requestDevice('POST', '/api/hf/restore');
            remembered = result.remembered === true;
            restoreFailed = false;
        } catch { restoreFailed = true; }
    }
    const management = document.getElementById('hfManagement')!;
    const matchHint = document.getElementById('hfMatchHint')!;
    open.prepend(createElement(Link2, { width: 16, height: 16, 'aria-hidden': 'true' }));
    close.replaceChildren(createElement(X, { width: 20, height: 20, 'aria-hidden': 'true' }));
    copyButton.replaceChildren(createElement(Copy, { width: 20, height: 20, 'aria-hidden': 'true' }));
    let locked = false, pending = false, recovering = false;
    let required = false;
    let clock: number | undefined, epoch = 0, expiresAt = 0;
    function stop() { epoch++; window.clearTimeout(clock); }
    async function requestDevice(method: string, path = '/api/hf/device') {
        const response = await fetch(path, { method, cache: 'no-store', signal: AbortSignal.timeout(20_000) });
        const data = await response.json() as Device;
        if (!response.ok) throw new Error(data.error || t("hfUnavailable"));
        return data;
    }
    function schedule(seconds: number, version: number) {
        window.clearTimeout(clock);
        clock = window.setTimeout(() => { void poll(version); }, Math.max(5, seconds) * 1000);
    }
    async function poll(version: number) {
        if (version !== epoch || !dialog.open || locked) return;
        if (Date.now() >= expiresAt) { copy(error, () => t("hfCodeExpired")); resetDevice(); return; }
        try {
            const data = await requestDevice('POST', '/api/hf/device-poll');
            if (version !== epoch) return;
            if (data.connected) {
                stop(); const target = new URL(location.href); target.searchParams.set('hf', worlds && remember.checked ? 'remember' : 'connected'); location.replace(target.href); return;
            }
            if (data.error) { copy(error, () => systemText(data.error!, 'hfUnavailable')); resetDevice(); return; }
            error.textContent = ''; schedule(data.retryAfter || 5, version);
        } catch (reason) {
            if (version !== epoch) return;
            copy(error, () => systemText((reason as Error).message, 'requestFailed')); schedule(15, version);
        }
    }
    function resetDevice() { stop(); pending = false; device.hidden = true; connect.hidden = false; connect.disabled = locked; }
    function showDevice(data: Device) {
        const target = new URL(data.verificationUrl || '');
        if (!['https://huggingface.co', 'https://hf.co'].includes(target.origin) || target.pathname !== '/oauth/device'
            || !/^[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(data.userCode || '') || !Number.isFinite(data.expiresAt)) throw new Error(t("invalidHfAddress"));
        stop(); pending = true; expiresAt = data.expiresAt!;
        remember.checked = Boolean(data.remember);
        remember.disabled = true;
        code.textContent = data.userCode!; deviceLink.href = target.href;
        device.hidden = false; connect.hidden = true; disconnect.disabled = true;
        copy(status, () => t("waitingHf"));
        schedule(data.retryAfter || 5, epoch);
    }
    async function load() {
        resetDevice();
        management.hidden = locked;
        option.hidden = !worlds;
        remember.disabled = true;
        remember.checked = remembered;
        copy(hint, () => t(remembered ? 'rememberHfActive' : 'rememberHfHint'));
        matchHint.hidden = !locked;
        const version = epoch;
        connect.disabled = disconnect.disabled = true; error.textContent = '';
        copy(status, () => t("checkingHf"));
        try {
            const response = await fetch('/api/hf', { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
            if (!response.ok) throw new Error(t("hfUnavailable"));
            const data = await response.json() as Connection;
            if (version !== epoch) return;
            copy(status, () => data.connected ? data.quotaUnavailable ? t("hfQuotaUnavailable", data.username ?? '') : t("hfQuota", data.username ?? '', data.remainingSeconds ?? 0, data.totalSeconds ?? 0)
                : data.configured ? t("hfToPlay") : t("hfNotConfigured"));
            requirement.hidden = !required || Boolean(data.connected);
            copy(open.querySelector('span')!, () => t(data.connected ? 'aiAccount' : 'connectHfShort'));
            copy(connect, () => data.connected ? t("reconnectHf") : t("connectHf"));
            remember.disabled = remembered || locked || restoreFailed;
            disconnect.hidden = !data.connected && !remembered && !restoreFailed; disconnect.disabled = locked;
            if (restoreFailed) copy(error, () => t('rememberHfFailed'));
            else if (data.error) copy(error, () => systemText(data.error!, 'hfUnavailable'));
            if (dialog.open && !locked) {
                const active = await requestDevice('GET');
                if (version !== epoch) return;
                if (active.pending && dialog.open && !locked) { showDevice(active); return; }
            }
            connect.disabled = locked || !data.configured;
        } catch (reason) {
            if (version !== epoch) return;
            copy(status, () => t("checkHfFailed"));
            copy(error, () => systemText((reason as Error).message, 'requestFailed'));
        }
    }
    open.addEventListener('click', () => { dialog.showModal(); void load(); });
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', stop);
    copyButton.addEventListener('click', () => { void navigator.clipboard.writeText(code.textContent || '').then(() => { copy(copyButton, () => t("codeCopied"), 'title'); }).catch(() => { copy(error, () => t("copyCodeManually")); }); });
    cancel.addEventListener('click', async () => {
        if (locked || !pending) return;
        stop(); cancel.disabled = true;
        try { await requestDevice('DELETE'); resetDevice(); await load(); }
        catch (reason) { copy(error, () => systemText((reason as Error).message, 'requestFailed')); }
        finally { cancel.disabled = false; }
    });
    connect.addEventListener('click', async () => {
        if (locked || pending) return;
        pending = true; connect.disabled = disconnect.disabled = true; error.textContent = '';
        try {
            remember.disabled = true;
            const data = await requestDevice('POST', worlds && remember.checked ? '/api/hf/device?remember=1' : '/api/hf/device');
            if (dialog.open && !locked) showDevice(data);
        } catch (reason) {
            copy(error, () => systemText((reason as Error).message, 'requestFailed')); pending = false; connect.disabled = locked; remember.disabled = remembered || locked || restoreFailed;
        }
    });
    async function remove(logout = false) {
        const response = await fetch(logout && worlds ? '/api/hf?logout=1' : '/api/hf', { method: 'DELETE', signal: AbortSignal.timeout(15_000) });
        if (!response.ok) throw new Error(t("disconnectHfFailed"));
    }
    disconnect.addEventListener('click', async () => {
        if (locked || pending || !confirm(t("confirmDisconnectHf"))) return;
        pending = true; connect.disabled = disconnect.disabled = true;
        try { await remove(); location.reload(); }
        catch (reason) { copy(error, () => systemText((reason as Error).message, 'requestFailed')); pending = false; disconnect.disabled = locked; }
    });
    return {
        lock(value: boolean) {
            const next = value && !recovering;
            if (next === locked) return;
            locked = next;
            if (dialog.open) void load();
        },
        async ensurePlayer() {
            if (!required) return true;
            if (remembered || restoreFailed) await restore();
            try {
                const response = await fetch('/api/hf?quota=0', { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
                if (response.ok && (await response.json() as Connection).connected) return true;
            } catch { /* The connection dialog offers recovery. */ }
            recovering = true; locked = false;
            if (!dialog.open) dialog.showModal();
            await load();
            return false;
        },
        require() {
            recovering = true; locked = false;
            if (!dialog.open) dialog.showModal();
            void load();
        },
        async signedIn(hfRequired: boolean, viaWorlds = false) {
            worlds = viaWorlds;
            remembered = restoreFailed = false;
            await restore();
            recovering = false;
            required = hfRequired;
            requirement.hidden = !required;
            const url = new URL(location.href), result = url.searchParams.get('hf');
            if (!result) { if (required) void load(); return; }
            url.searchParams.delete('hf'); history.replaceState(null, '', url);
            dialog.showModal();
            void load().then(() => {
                if (result === 'remember') {
                    if (!remembered) copy(error, () => t('rememberHfFailed'));
                } else if (result !== 'connected') copy(error, () => t("hfSignInAborted"));
            });
        },
        async signedOut(preserveConnection = false) {
            stop(); required = true; recovering = false; requirement.hidden = true; dialog.close();
            if (!preserveConnection && !remembered) {
                try { await remove(true); } catch { /* Logout also clears both HF cookies. */ }
            }
        }
    };
}
