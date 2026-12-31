export const isGenerationId = (value: unknown): value is string => typeof value === 'string'
    && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(value);

const validTime = (value: unknown): value is string => {
    if (typeof value !== 'string' || value.length > 30) return false;
    const time = Date.parse(value);
    return Number.isFinite(time) && new Date(time).toISOString() === value;
};

export function quotaObservation(value: unknown) {
    const data = value as { generationId?: unknown; phase?: unknown; outcome?: unknown; at?: unknown; accounts?: unknown } | null;
    if (!data || !isGenerationId(data.generationId) || !validTime(data.at)
        || (data.phase !== 'before' && data.phase !== 'after')
        || (data.phase === 'before' ? data.outcome !== undefined : data.outcome !== 'video_ready' && data.outcome !== 'provider_failed')
        || !Array.isArray(data.accounts) || data.accounts.length !== 2) throw Error('Invalid quota receipt');
    const accounts = data.accounts.map((entry: unknown) => {
        const account = entry as { role?: unknown; quota?: { base?: unknown; current?: unknown; resetsAt?: unknown; runs?: { remaining?: unknown; resetsAt?: unknown } } } | null;
        const quota = account?.quota, runs = quota?.runs;
        if ((account?.role !== 'creator' && account?.role !== 'observer') || quota?.base !== 300
            || typeof quota.current !== 'number' || !Number.isFinite(quota.current) || quota.current < 0 || quota.current > quota.base
            || (quota.resetsAt !== null && !validTime(quota.resetsAt)) || typeof runs?.remaining !== 'number'
            || !Number.isSafeInteger(runs.remaining) || runs.remaining < 0 || (runs.resetsAt !== undefined && !validTime(runs.resetsAt))) throw Error('Invalid quota balance');
        return { role: account.role, quota: { base: quota.base, current: quota.current, resetsAt: quota.resetsAt,
            runs: { remaining: runs.remaining, resetsAt: runs.resetsAt } } };
    });
    if (accounts[0].role === accounts[1].role) throw Error('Missing quota role');
    return { generationId: data.generationId, phase: data.phase, outcome: data.outcome, at: data.at, accounts };
}
