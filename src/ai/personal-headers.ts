const controlledHosts = new Set([
    'manuel2607-slopurself-wan22-validated.hf.space',
    'manuel2607-slopurself-wan22-gpu-test.hf.space'
]);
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
        // Only these checked endpoints need to resolve the account in our own
        // producer. Its independent scheduler and permit checks still apply.
        headers['X-Slop-HF-Authorization'] = bearer;
    }
    return headers;
}
