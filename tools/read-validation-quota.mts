import { DatabaseSync } from 'node:sqlite';
import { quotaProbeDebit } from '../src/auth/hf-preflight.js';
import { isGenerationId, quotaObservation } from '../moderation-service/src/quota-observation.js';

export function readValidationQuota(path: string, generationId: string, limit: number) {
    if (!isGenerationId(generationId) || !Number.isSafeInteger(limit) || limit < 1 || limit > 120) throw Error('Invalid job or scope limit');
    const database = new DatabaseSync(path, { readOnly: true });
    try {
        const query = database.prepare('SELECT observation FROM quota_observations WHERE job=? AND phase=?');
        const read = (phase: 'before' | 'after') => {
            const row = query.get(generationId, phase);
            if (!row) return;
            const receipt = quotaObservation(JSON.parse(String(row.observation)));
            if (receipt.generationId !== generationId || receipt.phase !== phase) throw Error('Receipt does not match job and phase');
            return receipt;
        };
        const before = read('before'), after = read('after');
        if (!before || !after) return { generationId, status: 'incomplete', personalDebitObserved: false };
        const afterTime = Date.parse(after.at);
        const accounts = before.accounts.map(start => {
            const end = after.accounts.find(entry => entry.role === start.role)!;
            return { role: start.role, before: start.quota.current, after: end.quota.current,
                secondsUsed: start.quota.current - end.quota.current, runsUsed: start.quota.runs.remaining - end.quota.runs.remaining,
                matches: quotaProbeDebit(start.quota, end.quota, limit, start.role === 'creator', afterTime) };
        });
        const personalDebitObserved = Date.parse(before.at) < afterTime && accounts.every(account => account.matches);
        return { generationId, status: personalDebitObserved ? 'consistent' : 'inconclusive', personalDebitObserved,
            beforeAt: before.at, afterAt: after.at, outcome: after.outcome, accounts };
    } finally { database.close(); }
}

if (import.meta.main) {
    const [path, generationId, limit, extra] = process.argv.slice(2);
    try {
        if (!path || !generationId || !limit || extra !== undefined) throw Error('Usage: read-validation-quota <database> <job-id> <authorized-gpu-seconds>');
        const result = readValidationQuota(path, generationId, Number(limit));
        console.log(JSON.stringify(result));
        process.exitCode = result.personalDebitObserved ? 0 : 1;
    } catch {
        console.error('Unable to verify quota evidence. Pass the private gateway database, job ID and authorized seconds.');
        process.exitCode = 1;
    }
}
