import { worldsOwner, hfCookie, hfOrigin, hfClient, hfClientMetadata, HfOAuthError, hfOAuthMessage, isHfOAuthCode, HF_COOKIE, HF_STATE_COOKIE, type HfConfig } from '../auth/huggingface';
import { requestAccount, authFailureStatus } from '../auth/session';

export type HfService = (path: string, data: Record<string, unknown>) => Promise<Record<string, any>>;
export async function huggingFaceResponse(request: Request, config: HfConfig, service: HfService): Promise<Response> {
    const url = new URL(request.url), headers = new Headers({ 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
    const json = (value: unknown, status = 200) => { headers.set('content-type', 'application/json'); return new Response(JSON.stringify(value), { status, headers }); };
    const cookie = (name: string, value: string, seconds: number, lax = false) => headers.append('set-cookie', `${name}=${value}; HttpOnly; SameSite=${lax ? 'Lax' : 'Strict'}; Path=/; Max-Age=${seconds}${url.protocol === 'https:' ? '; Secure' : ''}`);
    if (url.pathname === '/.well-known/oauth-cimd') {
        if (request.method !== 'GET') return json({}, 405);
        try { return json(hfClientMetadata(hfOrigin(url.origin, config))); } catch { return json({}, 400); }
    }
    if (url.pathname === '/api/hf/callback') {
        if (request.method !== 'GET') return json({}, 405);
        let success = false;
        try {
            if (url.searchParams.has('error')) throw new Error('HF-Anmeldung wurde abgebrochen.');
            const result = await service('/hf/finish', { state: url.searchParams.get('state'), code: url.searchParams.get('code'), nonce: hfCookie(request, HF_STATE_COOKIE), origin: url.origin });
            cookie(HF_COOKIE, result.connection, Math.max(0, Math.floor((result.expiresAt - Date.now()) / 1000)));
            success = true;
        } catch (error) {
            // Only application-defined error codes, never provider responses or authorization codes.
            console.info('[HF] OAuth callback failed', error instanceof HfOAuthError ? error.code : 'callback_failed');
        }
        cookie(HF_STATE_COOKIE, '', 0, true);
        headers.set('location', `/?hf=${success ? 'connected' : 'failed'}`);
        return new Response(null, { status: 303, headers });
    }
    let account;
    try { account = await requestAccount(request, { ...config, allowPendingAuth: true }); if (!account) return json({ error: 'Bitte melde dich an.' }, 401); }
    catch (error) { return json({ error: 'Bitte melde dich erneut an.' }, authFailureStatus(error)); }
    if (request.method !== 'GET' && request.headers.get('origin') !== url.origin) return json({}, 403);
    try {
        const connection = hfCookie(request), accountId = account.id;
        const nonce = hfCookie(request, HF_STATE_COOKIE);
        if (url.pathname === '/api/hf/restore' && request.method === 'POST') {
            if (!worldsOwner(account)) return json({}, 403);
            const result = await service('/hf/restore', { account, origin: url.origin });
            if (result.connection) cookie(HF_COOKIE, result.connection, Math.max(0, Math.floor((result.expiresAt - Date.now()) / 1000)));
            return json({ remembered: Boolean(result.connection) });
        }
        if (url.pathname === '/api/hf/device') {
            if (request.method === 'GET') return json(await service('/hf/device/status', { nonce, accountId, origin: url.origin }));
            if (request.method === 'POST') {
                const remember = url.searchParams.get('remember') === '1';
                if (remember && !worldsOwner(account)) return json({}, 403);
                const { nonce: nextNonce, ...result } = await service('/hf/device/start', { account, origin: url.origin, nonce, remember });
                cookie(HF_STATE_COOKIE, nextNonce, Math.max(1, Math.ceil((result.expiresAt - Date.now()) / 1000)), true);
                return json(result);
            }
            if (request.method === 'DELETE') {
                await service('/hf/device/cancel', { nonce, accountId, origin: url.origin });
                cookie(HF_STATE_COOKIE, '', 0, true);
                return json({ ok: true });
            }
        }
        if (url.pathname === '/api/hf/device-poll' && request.method === 'POST') {
            const result = await service('/hf/device/poll', { nonce, account, origin: url.origin });
            if (result.connected) {
                cookie(HF_COOKIE, result.connection, Math.max(0, Math.floor((result.expiresAt - Date.now()) / 1000)));
                cookie(HF_STATE_COOKIE, '', 0, true);
                return json({ connected: true });
            }
            if (result.error) cookie(HF_STATE_COOKIE, '', 0, true);
            return json(result);
        }
        if (url.pathname === '/api/hf' && request.method === 'GET') {
            let configured = true;
            try { hfClient(hfOrigin(url.origin, config), config); } catch { configured = false; }
            const includeQuota = url.searchParams.get('quota') !== '0';
            return json({ configured, ...await service('/hf/status', { connection, accountId, includeQuota }) });
        }
        if (url.pathname === '/api/hf/connect' && request.method === 'POST') {
            const result = await service('/hf/start', { account, origin: url.origin });
            const authorization = new URL(String(result.url));
            if (authorization.origin !== 'https://huggingface.co' || authorization.pathname !== '/oauth/authorize') throw new Error('Ungültige HF-Anmelde-URL.');
            authorization.searchParams.set('prompt', 'consent');
            cookie(HF_STATE_COOKIE, result.nonce, 600, true);
            return json({ url: authorization.href.replaceAll('+', '%20') });
        }
        if (url.pathname === '/api/hf' && request.method === 'DELETE') {
            if (worldsOwner(account) && !url.searchParams.has('logout')) await service('/hf/forget', { account });
            await service('/hf/disconnect', { connection, accountId });
            await service('/hf/device/cancel', { nonce, accountId, origin: url.origin });
            cookie(HF_COOKIE, '', 0); cookie(HF_STATE_COOKIE, '', 0, true);
            return json({ ok: true });
        }
        return json({}, 405);
    } catch (error) {
        const code = error instanceof HfOAuthError && isHfOAuthCode(error.code) ? error.code : 'unclassified';
        const stage = url.pathname === '/api/hf/device-poll' ? 'device_poll' : url.pathname === '/api/hf' ? 'status_or_disconnect' : 'connection';
        // Log only fixed stage/enum fields at the outer Worker boundary; never
        // request metadata, tokens, provider messages or exception stacks.
        console.info(JSON.stringify({ type: 'hf_connection_failed', stage, code }));
        return json(code !== 'unclassified' ? { error: hfOAuthMessage(code), code }
            : { error: 'HF-Verbindung konnte nicht aktualisiert werden. Bitte versuche es erneut.' }, 503);
    }
}
