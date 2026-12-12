const controlledSpaces = new Map([
    ['Manuel2607/SlopUrself-Wan22-Validated', 'manuel2607-slopurself-wan22-validated.hf.space'],
    ['Manuel2607/SlopUrself-Wan22-GPU-Test', 'manuel2607-slopurself-wan22-gpu-test.hf.space']
]);
const controlledHosts = new Set(controlledSpaces.values());
export function controlledSpaceOrigin(spaceId: string) {
    const host = controlledSpaces.get(spaceId);
    return host ? `https://${host}` : undefined;
}
export function personalHfHeaders(url: string, token?: string): Record<string, string> {
    if (!token) return {};
    if (token.length > 4096 || /[\r\n]/.test(token)) throw new Error('Ungültiger persönlicher HF-Zugang.');
    const target = new URL(url);
    if (target.protocol !== 'https:' || target.username || target.password || target.port) return {};
    const bearer = `Bearer ${token}`;
    if (target.hostname === 'huggingface.co') return { Authorization: bearer };
    if (!/^[a-z0-9-]+\.hf\.space$/.test(target.hostname)) return {};

    // The HF proxy consumes this header for the caller's quota without
    // exposing the credential to arbitrary Space code.
    const headers: Record<string, string> = { 'X-HF-Authorization': bearer };
    const path = target.pathname.replace(/^\/--replicas\/[a-z0-9][a-z0-9-]{0,79}(?=\/)/, '');
    if (controlledHosts.has(target.hostname) && ['/identity', '/gradio_api/upload', '/gradio_api/queue/join'].includes(path)) {
        // The controlled Space uses the same standard authorization plus HF
        // proxy header as the Gradio client. Keep both confined to the routes
        // where our own producer also independently verifies the account.
        headers.Authorization = bearer;
        headers['X-Slop-HF-Authorization'] = bearer;
    }
    return headers;
}
