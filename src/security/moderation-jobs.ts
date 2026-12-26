import { boundedJson } from '../server/body';
import { MODERATION_CHECKPOINT_TTL_MS, type ModerationJournal } from './moderation-journal';

class LostAcknowledgement extends Error {}
export class ModerationRequestPending extends Error {}
export class ModerationArchiveTicketError extends Error {
    constructor(readonly reason: 'expired' | 'changed' | 'missing') { super('The archive moderation ticket is no longer valid.'); }
}
export class ModerationRequestRejected extends Error {
    constructor(readonly method: 'GET' | 'POST', readonly status: number) {
        super('The moderation service rejected the request.');
    }
}
const ACKNOWLEDGEMENT_GRACE_MS = 30_000;

export async function moderationRequest(url: string, secret: string, body: string, digest: string,
    wait: (signal: AbortSignal) => Promise<void> = signal => new Promise((resolve, reject) => {
        const done = () => { signal.removeEventListener('abort', aborted); resolve(); };
        const timer = setTimeout(done, 1500);
        const aborted = () => { clearTimeout(timer); signal.removeEventListener('abort', aborted); reject(new Error('Moderation deadline')); };
        signal.addEventListener('abort', aborted, { once: true });
        if (signal.aborted) aborted();
    }), durable?: { journal: ModerationJournal; key: string; retainUntil?: number; previousKey?: string; existingOnly?: boolean; validationOutputId?: string }, validationId?: string) {
    const endpoint = new URL(url), asynchronous = endpoint.pathname.endsWith('/jobs/validate');
    if (durable?.existingOnly && !asynchronous) throw new ModerationArchiveTicketError('missing');
    // Each durable retry makes one short request and releases the room or
    // archive queue while the provider processes the existing ticket.
    const signal = AbortSignal.timeout(30_000);
    const outputId = validationId && durable && !durable.existingOnly && durable.retainUntil !== undefined
        ? durable.validationOutputId : undefined;
    const headers = { authorization: `Bearer ${secret}`, 'content-type': 'application/json', 'x-content-sha256': digest, 'x-moderation-mode': 'validate',
        ...(validationId ? { 'x-live-validation': validationId } : {}), ...(outputId ? { 'x-slop-output-job': outputId } : {}) };
    const jobUrl = (id: string) => { const target = new URL(endpoint.href); target.pathname = endpoint.pathname.slice(0, -'validate'.length) + id; return target.href; };
    const requireArchiveWindow = () => {
        if (durable?.retainUntil !== undefined && durable.retainUntil <= Date.now()) throw new ModerationArchiveTicketError('expired');
    };
    const request = async (target: string, method: 'GET' | 'POST', missing?: 'transient' | 'verifyOutput') => {
        signal.throwIfAborted();
        requireArchiveWindow();
        let response: Response;
        try { response = await fetch(target, { method, redirect: 'manual', headers,
            ...(method === 'POST' ? { body } : {}), signal }); }
        catch (error) { if (method === 'POST') throw new LostAcknowledgement(); throw error; }
        const json = response.headers.get('content-type')?.includes('application/json');
        if (![200, 202].includes(response.status) || !json) {
            // A proxy can replace the acknowledgement after the service has stored the job.
            if (asynchronous && method === 'POST' && response.status >= 500 && (response.status !== 503 || !json)) {
                await response.body?.cancel();
                throw new LostAcknowledgement();
            }
            // A failed ticket is final. A proxy outage with the same HTTP status
            // is recoverable and must not trigger another submission.
            if (durable && asynchronous && method === 'GET' && response.status === 503 && json) {
                const failure = await boundedJson(response, 16_384) as { status?: unknown; digest?: unknown } | null;
                if (failure?.status === 'failed' && failure.digest === digest) throw new ModerationRequestRejected(method, response.status);
                throw new Error('Moderation unavailable');
            }
            if (missing === 'verifyOutput' && response.status === 404 && json) {
                const absence = await boundedJson(response, 16_384) as Record<string, unknown> | null;
                if (absence?.status === 'not_received' && absence.digest === digest
                    && absence.validationScope === validationId && absence.jobId === outputId) return { status: 404, value: null };
                throw new ModerationRequestRejected(method, response.status);
            }
            await response.body?.cancel();
            const awaitingMissingTicket = missing === 'transient' && response.status === 404;
            if (durable && asynchronous && (method === 'POST'
                || (response.status < 500 && response.status !== 429 && !awaitingMissingTicket))) {
                throw new ModerationRequestRejected(method, response.status);
            }
            throw new Error('Moderation unavailable');
        }
        return { status: response.status, value: await boundedJson(response, 16_384) };
    };
    if (durable && asynchronous) {
        let checkpoint = await durable.journal.load(durable.key);
        requireArchiveWindow();
        // Existing workers stored tickets by content digest. Adopt any live
        // ticket for these bytes before creating a new output checkpoint.
        if (!checkpoint && !durable.existingOnly && durable.previousKey && durable.retainUntil !== undefined) {
            const previous = await durable.journal.load(durable.previousKey);
            if (previous?.digest === digest && previous.expiresAt > Date.now()) {
                checkpoint = { ...previous, retainUntil: Math.max(previous.expiresAt, durable.retainUntil) };
                await durable.journal.save(durable.key, checkpoint);
            }
        }
        if (durable.existingOnly && !checkpoint?.id) throw new ModerationArchiveTicketError('missing');
        if (checkpoint && durable.retainUntil !== undefined) {
            if (checkpoint.digest !== digest) throw new ModerationArchiveTicketError('changed');
            if (checkpoint.expiresAt <= Date.now()) throw new ModerationArchiveTicketError('expired');
        }
        if (checkpoint && (checkpoint.digest !== digest || checkpoint.expiresAt <= Date.now()
            || (checkpoint.id !== undefined && !/^[a-f0-9-]{36}$/.test(checkpoint.id)))) throw new Error('Invalid stored moderation');
        const lookup = (withinGrace: boolean) => request(jobUrl('lookup'), 'GET',
            outputId && !checkpoint?.resent ? 'verifyOutput' : withinGrace ? 'transient' : undefined);
        let step, lookupOnly = Boolean(checkpoint && !checkpoint.id);
        if (checkpoint) {
            const withinGrace = Date.now() < checkpoint.expiresAt - MODERATION_CHECKPOINT_TTL_MS + ACKNOWLEDGEMENT_GRACE_MS;
            step = checkpoint.id ? await request(jobUrl(checkpoint.id), 'GET') : await lookup(withinGrace);
        }
        else {
            const expiresAt = Date.now() + MODERATION_CHECKPOINT_TTL_MS;
            checkpoint = { digest, expiresAt, ...(durable.retainUntil !== undefined ? { retainUntil: Math.max(expiresAt, durable.retainUntil) } : {}) };
            // Persist intent before network I/O, then look up the same digest
            // after eviction or a lost acknowledgement.
            await durable.journal.save(durable.key, checkpoint);
            try { step = await request(url, 'POST'); }
            catch (error) { if (!(error instanceof LostAcknowledgement)) throw error; lookupOnly = true; step = await lookup(true); }
        }
        if (step.status === 404) {
            // Only the scoped gateway's receipt ledger can prove that an output
            // upload did not arrive. Persist the one permitted resend before I/O.
            checkpoint.resent = true;
            await durable.journal.save(durable.key, checkpoint);
            step = await request(url, 'POST');
        }
        requireArchiveWindow();
        if (step.status === 200) {
            if (lookupOnly) throw new Error('Invalid moderation lookup');
            // The archive may still fail after review. Keep its known ticket
            // so that a retry must ask for a fresh verdict for the same bytes.
            if (durable.retainUntil === undefined || !checkpoint.id) await durable.journal.clear(durable.key);
            return step.value;
        }
        const value = step.value as { id?: unknown; digest?: unknown; status?: unknown; evaluationOnly?: unknown } | null;
        if (!value || value.digest !== digest || value.evaluationOnly !== undefined || (value.status !== undefined && value.status !== 'pending')) throw new Error('Invalid pending moderation');
        if (!checkpoint.id) {
            if (typeof value.id !== 'string' || !/^[a-f0-9-]{36}$/.test(value.id)) throw new Error('Invalid moderation ticket');
            checkpoint.id = value.id; await durable.journal.save(durable.key, checkpoint);
        } else if (value.id !== undefined && value.id !== checkpoint.id) throw new Error('Moderation ticket changed');
        throw new ModerationRequestPending('Moderation pending');
    }
    let response;
    try { response = await request(url, 'POST'); }
    catch (error) {
        if (!asynchronous || !(error instanceof LostAcknowledgement)) throw error;
        const lookup = new URL(endpoint.href); lookup.pathname = endpoint.pathname.slice(0, -'validate'.length) + 'lookup';
        // Recover a persisted acknowledgement by digest; never create a second job.
        response = await request(lookup.href, 'GET');
        if (response.status !== 202) throw new Error('Invalid moderation lookup');
    }
    if (response.status === 200) return response.value;
    if (!asynchronous) throw new Error('Unexpected pending moderation');
    const ticket = response.value as { id?: unknown; digest?: unknown; evaluationOnly?: unknown } | null;
    if (!ticket || typeof ticket.id !== 'string' || !/^[a-f0-9-]{36}$/.test(ticket.id)
        || ticket.digest !== digest || ticket.evaluationOnly !== undefined) throw new Error('Invalid moderation job');
    // Never accept a server-provided URL. A lost job fails closed without a new POST.
    const poll = new URL(endpoint.href); poll.pathname = endpoint.pathname.slice(0, -'validate'.length) + ticket.id;
    for (;;) {
        await wait(signal);
        response = await request(poll.href, 'GET');
        if (response.status === 200) return response.value;
        const pending = response.value as { digest?: unknown; status?: unknown } | null;
        if (!pending || pending.digest !== digest || pending.status !== 'pending') throw new Error('Invalid moderation status');
    }
}
