import { copy, systemText, label, language, t } from './language';
import { messages } from '../i18n/worlds';
import {rememberWorldsInvitation,takeWorldsInvitation} from './room-invitation';
interface Account { id: string; name: string; identityProof?: 'owner' | 'pending' }
interface AuthUI {
    signedIn(name: string, hfRequired: boolean, worlds?: boolean): Promise<void>;
    signedOut(preserveRoom?: boolean): Promise<void>;
    showAuth(): void;
    refreshToken(token: string): void;
}
let refresh: (() => Promise<void>) | undefined;
class SessionError extends Error { constructor(message: string, readonly status: number, readonly code?: string) { super(message); } }
export async function refreshAccount() { await refresh?.(); }

export async function initializeAccount(ui: AuthUI) {
    const form = document.getElementById('authForm') as HTMLFormElement;
    const username = document.getElementById('authUsername') as HTMLInputElement;
    const password = document.getElementById('authPassword') as HTMLInputElement;
    const passwordSection = document.getElementById('authPasswordSection') as HTMLDetailsElement;
    passwordSection.addEventListener('toggle', () => { if (!passwordSection.open) password.value = ''; });
    const submit = document.getElementById('authSubmit') as HTMLButtonElement;
    const existing = document.getElementById('existingNameButton') as HTMLButtonElement;
    const error = document.getElementById('authError')!;
    const bar = document.getElementById('accountBar')!;
    const identityNotice = document.getElementById('identityNotice')!;
    let ready = false;
    let worldsEnabled=false;
    let hfRequired = true;
    let pending: Promise<void> | undefined;
    async function session(mode: 'create' | 'login' | 'refresh') {
        const locale = worldsEnabled ? '?ui_locales=' + language() : '';
        const response = await fetch('/api/session' + locale, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: username.value, mode, ...(mode !== 'refresh' && password.value ? { password: password.value } : {}) }), signal: AbortSignal.timeout(15_000) });
        const result = await response.json() as { account?: Account; token?: string; source?: 'worlds'; error?: string; code?: string };
        if (!response.ok || !result.account || (!result.token && !(mode === 'refresh' && result.source === 'worlds'))) throw new SessionError(result.error || t(mode === 'create' ? 'registrationUnavailable' : 'signInUnavailable'), response.status, result.code);
        if (result.token) ui.refreshToken(result.token);
        return { ...result.account, worlds: result.source === 'worlds' };
    }
    async function signedIn(account: Account & { worlds?: boolean }) {
        password.value = ''; passwordSection.open = false;
        ready = true; bar.hidden = false;
        document.getElementById('accountName')!.innerText = account.name;
        username.value = account.name;
        identityNotice.hidden = account.identityProof !== 'pending';
        if (worldsEnabled) {
            try {
                const code = takeWorldsInvitation(sessionStorage);
                const url = new URL(location.href);
                if (code && !url.searchParams.has('room')) {
                    url.searchParams.set('room', code);
                    history.replaceState(null, '', url);
                }
            } catch { /* Sign-in also works when the tab blocks storage. */ }
        }
        await ui.signedIn(account.name, hfRequired, account.worlds);
    }
    async function enter(mode: 'create' | 'login') {
        if (!form.reportValidity() || submit.disabled) return;
        submit.disabled = existing.disabled = true; error.innerText = '';
        form.setAttribute('aria-busy', 'true');
        if (mode === 'create') copy(submit, () => t("registering"));
        else copy(existing, () => t("signingIn"));
        try { await signedIn(await session(mode)); }
        catch (reason) {
            if (reason instanceof SessionError && reason.code === 'password_required') { passwordSection.open = true; password.focus(); }
            copy(error, () => reason instanceof Error ? systemText(reason.message, 'requestFailed') : t(mode === 'create' ? 'registrationUnavailable' : 'signInUnavailable'));
        }
        finally {
            submit.disabled = existing.disabled = false;
            label(submit, 'registerUser'); label(existing, 'existingUser');
            form.removeAttribute('aria-busy');
        }
    }
    form.addEventListener('submit', event => { event.preventDefault(); void enter('create'); });
    existing.addEventListener('click', () => { void enter('login'); });
    refresh = async () => {
        if (!ready) return;
        if (!pending) pending = session('refresh').then(account => { identityNotice.hidden = account.identityProof !== 'pending'; }).catch(async reason => {
            if (reason instanceof SessionError && reason.status === 401) {
                ready = false; await ui.signedOut(worldsEnabled); bar.hidden = true; ui.showAuth();
                copy(error, () => worldsEnabled ? messages[language()].sessionExpired : reason.message);
            }
        }).finally(() => { pending = undefined; });
        await pending;
    };
    document.getElementById('signOutButton')!.addEventListener('click', async () => {
        ready = false; await pending;
        try { takeWorldsInvitation(sessionStorage); } catch { /* The tab may block storage. */ }
        try {
            await ui.signedOut();
            const response = await fetch('/api/session', { method: 'DELETE', signal: AbortSignal.timeout(10_000) });
            if (!response.ok) throw new Error(t("signOutUnavailable"));
            bar.hidden = true; ui.showAuth();
            identityNotice.hidden = true;
        } catch (reason) { copy(error, () => reason instanceof Error ? systemText(reason.message, 'requestFailed') : t("signOutUnavailable")); ui.showAuth(); }
    });
    window.setInterval(() => { void refreshAccount(); }, 5 * 60_000);
    try {
        if (location.protocol === 'file:') throw new Error(t("openServedPage"));
        const response = await fetch('/api/config', { signal: AbortSignal.timeout(10_000) });
        if (!response.ok) throw new Error(t("configUnavailable"));
        const config = await response.json() as { authEnabled: boolean; hfRequired?: boolean; mockAi?: boolean; worldsEnabled?: boolean; worldsTransition?: boolean; generationBlocked?: boolean };
        document.getElementById('worldsSignIn')!.hidden = !config.worldsEnabled;
        document.getElementById('worldsAccount')!.hidden = !config.worldsEnabled;
        if(config.worldsEnabled){
            worldsEnabled=true;
            form.hidden=true;
            copy(document.getElementById('authHint')!, () => messages[language()][config.worldsTransition ? 'centralTransition' : 'centralOnly']);
            const link=document.querySelector<HTMLAnchorElement>('#worldsSignIn a')!;
            const rememberInvitation = () => {
                try { rememberWorldsInvitation(sessionStorage, location.search); } catch { /* The tab may block storage. */ }
            };
            link.addEventListener('click', rememberInvitation);
            document.getElementById('worldsAccount')!.addEventListener('click', rememberInvitation);
        }
        if (config.generationBlocked === true) {
            const status = document.getElementById('publicGenerationStatus')!;
            copy(status, () => messages[language()].generationHeld);
            status.hidden = false;
        }
        hfRequired = config.hfRequired ?? config.mockAi !== true;
        if (!config.authEnabled) { await ui.signedIn('', hfRequired); return; }
        const saved = await fetch('/api/session', { signal: AbortSignal.timeout(10_000) });
        if (saved.ok) {
            const { account } = await saved.json() as { account?: Account };
            if (account) { await signedIn(await session('refresh')); return; }
        } else if (saved.status !== 401) throw new Error(t("sessionUnavailable"));
        ui.showAuth();
    } catch (reason) { ui.showAuth(); copy(error, () => reason instanceof Error ? systemText(reason.message, 'requestFailed') : t("authUnavailable")); }
}
