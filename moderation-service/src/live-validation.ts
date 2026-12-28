import { createServer, type IncomingMessage } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { readFile, writeFile, mkdir, chmod, lstat, rm } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { ModerationJobs, type JobInput, type StoredJob } from './jobs.js';
import { POLICY_VERSION } from './policy.js';
import { measureFixtureBall } from './fixture-ball-motion.js';
import { ManagedModerationError } from './managed.js';

interface InputCase { accountId: string; pixelSha256: string; prompt: string; measureBall?: boolean }
interface Payload extends JobInput { validationScope: string; jobId: string; accountId: string }
interface Engine { input(image: string, prompt: string, signal?: AbortSignal): Promise<object>; output(video: string, signal?: AbortSignal): Promise<object> }
interface Options { id: string; expiresAt: number; secret: string; version: string; directory: string; cases: InputCase[]; engine: Engine; requireFirstReview?: boolean }
type OutputStatus = 'received' | 'review_required' | 'held' | 'failed' | 'approved' | 'review_rejected' | 'review_expired';
type OutputEvidence = { duration: number; frames: number; ballMotion?: Awaited<ReturnType<typeof measureFixtureBall>> };
const hash = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
const uuid = (s: unknown): s is string => typeof s === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(s);
const reviewRetentionMs = 6 * 60_000;
const validTime = (value: unknown): value is string => {
    if (typeof value !== 'string' || value.length > 30) return false;
    const time = Date.parse(value);
    return Number.isFinite(time) && new Date(time).toISOString() === value;
};
function quotaObservation(value: unknown) {
    const data = value as { generationId?: unknown; phase?: unknown; outcome?: unknown; at?: unknown; accounts?: unknown } | null;
    if (!data || !uuid(data.generationId) || !validTime(data.at)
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
class ValidationRejection extends Error {
    constructor(readonly phase: 'digest' | 'versions' | 'scope' | 'account' | 'slot' | 'prior_review' | 'prompt' | 'png' | 'pixels' | 'output') { super(phase); }
}

/** Separate, finite operator-reviewed campaign. It cannot qualify the normal
 * moderation server, and never serves general /evaluate or unauthenticated files.
 * Output approval additionally requires the operator's digest-specific review.
 */
export async function validationModerator(options: Options) {
    if (!uuid(options.id) || options.expiresAt <= Date.now() || options.expiresAt > Date.now() + 6 * 3600_000 || options.secret.length < 32
        || !/^[a-f0-9]{64}$/.test(options.version) || ![1, 2].includes(options.cases.length)
        || (options.requireFirstReview && options.cases.length !== 2)
        || new Set(options.cases.map(c => c.accountId)).size !== options.cases.length
        || options.cases.some(c => !uuid(c.accountId) || !/^[a-f0-9]{64}$/.test(c.pixelSha256) || !c.prompt || c.prompt.length > 512)) throw Error('Bounded validation configuration required');
    await mkdir(options.directory, { recursive: true, mode: 0o700 });
    const jobs = new ModerationJobs(join(options.directory, 'jobs.sqlite'), options.secret, options.version);
    const bindings = new DatabaseSync(join(options.directory, 'bindings.sqlite'));
    await chmod(join(options.directory, 'bindings.sqlite'), 0o600);
    bindings.exec('PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS inputs (account TEXT PRIMARY KEY, job TEXT UNIQUE NOT NULL, allowed INTEGER NOT NULL DEFAULT 0);');
    // At most one receipt per authorized fixture. It outlives the short media
    // retention window and contains no media, account, prompt or credentials.
    bindings.exec(`CREATE TABLE IF NOT EXISTS output_receipts (
        job TEXT PRIMARY KEY, received_at INTEGER NOT NULL, status TEXT NOT NULL,
        updated_at INTEGER NOT NULL, duration_seconds REAL, checked_frames INTEGER,
        ball_motion TEXT, request_digest TEXT
    );`);
    bindings.exec(`CREATE TABLE IF NOT EXISTS quota_observations (
        job TEXT NOT NULL, phase TEXT NOT NULL, observation TEXT NOT NULL,
        PRIMARY KEY(job, phase)
    );`);
    const receiptColumns = bindings.prepare('PRAGMA table_info(output_receipts)').all();
    if (!receiptColumns.some(column => column.name === 'ball_motion'))
        bindings.exec('ALTER TABLE output_receipts ADD COLUMN ball_motion TEXT');
    if (!receiptColumns.some(column => column.name === 'request_digest'))
        bindings.exec('ALTER TABLE output_receipts ADD COLUMN request_digest TEXT');
    const allowedJob = bindings.prepare('SELECT 1 FROM inputs WHERE job=? AND allowed=1');
    const getReceipt = bindings.prepare('SELECT status, received_at, request_digest FROM output_receipts WHERE job=?');
    const approvedOutput = bindings.prepare("SELECT 1 FROM inputs JOIN output_receipts USING(job) WHERE account=? AND status='approved'");
    const recordOutput = (job: string, status: OutputStatus, previous: 'received' | 'review_required',
        evidence?: OutputEvidence) => {
        bindings.prepare(`UPDATE output_receipts SET status=?, updated_at=?,
            duration_seconds=coalesce(?,duration_seconds), checked_frames=coalesce(?,checked_frames),
            ball_motion=coalesce(?,ball_motion) WHERE job=? AND status=?`).run(status, Date.now(),
            evidence?.duration ?? null, evidence?.frames ?? null, evidence?.ballMotion ? JSON.stringify(evidence.ballMotion) : null, job, previous);
    };
    let busy = false, stopped = false;
    let nextCleanup = 0;
    const active = () => !stopped && options.expiresAt > Date.now();
    const reviewPath = (job: string) => join(options.directory, `${job}.mp4`);
    const pruneReviewFiles = async (now: number) => {
        for (const { job } of bindings.prepare('SELECT job FROM inputs').all()) {
            if (!uuid(job)) continue;
            const path = reviewPath(job);
            try {
                const file = await lstat(path);
                if (now >= options.expiresAt || file.mtimeMs <= now - reviewRetentionMs) {
                    await rm(path, { force: true });
                    recordOutput(job, 'review_expired', 'review_required');
                }
            } catch (error) {
                if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
            }
        }
    };
    const authorized = async (data: Payload, bind = false) => {
        if (!active() || data.validationScope !== options.id || !uuid(data.jobId)) throw new ValidationRejection('scope');
        const input = options.cases.find(c => c.accountId === data.accountId); if (!input) throw new ValidationRejection('account');
        if (options.requireFirstReview && input !== options.cases[0] && !approvedOutput.get(options.cases[0].accountId))
            throw new ValidationRejection('prior_review');
        const existing = bindings.prepare('SELECT job,allowed FROM inputs WHERE account=?').get(input.accountId) as { job: string; allowed: number } | undefined;
        if (existing && existing.job !== data.jobId) throw new ValidationRejection('slot');
        if (data.stage === 'input') {
            if (data.prompt !== input.prompt) throw new ValidationRejection('prompt');
            if (typeof data.image !== 'string') throw new ValidationRejection('png');
            const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(data.image);
            if (!match || match[1].length > 12 * 1024 * 1024 || match[1].length % 4) throw new ValidationRejection('png');
            const image = sharp(Buffer.from(match[1], 'base64'), { limitInputPixels: 640 * 640, failOn: 'error' });
            const meta = await image.metadata();
            if (meta.format !== 'png' || meta.width !== 640 || meta.height !== 640 || (meta.pages || 1) !== 1) throw new ValidationRejection('png');
            if (hash(await image.ensureAlpha().raw().toBuffer()) !== input.pixelSha256) throw new ValidationRejection('pixels');
            if (bind && !existing) bindings.prepare('INSERT INTO inputs(account,job) VALUES(?,?)').run(input.accountId, data.jobId);
        } else if (data.stage !== 'output' || !existing?.allowed || typeof data.video !== 'string' || data.mime !== 'video/mp4') throw new ValidationRejection('output');
    };
    const outputReady = async (result: Record<string, unknown>) => {
        if (result.manualReviewPending !== true) return result;
        if (!uuid(result.generationId)) return;
        const job = result.generationId;
        const { manualReviewPending: _, ...ready } = result;
        const approved = { ...ready, decision: 'allow' };
        const rejected = { ...ready, decision: 'review', operatorRejected: true };
        const status = () => getReceipt.get(job)?.status;
        if (status() === 'approved') return approved;
        if (status() === 'review_rejected') return rejected;
        if (status() === 'review_expired') return null;
        if (status() === 'received' && typeof result.durationSeconds === 'number' && result.framesChecked === 121) {
            // Recover if the process stopped after committing the completed job
            // but before recording the review receipt in the other database.
            recordOutput(job, 'review_required', 'received', { duration: result.durationSeconds, frames: result.framesChecked });
        }
        if (status() !== 'review_required') return;
        const path = reviewPath(job);
        const file = await lstat(path).catch((error: NodeJS.ErrnoException) => {
            if (error.code !== 'ENOENT') throw error;
        });
        const reviewDeadline = file?.isFile() ? Math.min(file.mtimeMs + reviewRetentionMs, options.expiresAt) : 0;
        const expire = async () => {
            if (status() === 'approved') return approved;
            if (status() === 'review_rejected') return rejected;
            recordOutput(job, 'review_expired', 'review_required');
            await rm(path, { force: true });
            return null;
        };
        if (Date.now() >= reviewDeadline) return expire();
        let approvals: { jobId: string; sha256: string; operatorApproved: boolean; reviewedAt: number }[];
        try { approvals = JSON.parse(await readFile(join(options.directory, 'output-approvals.json'), 'utf8')); } catch { return; }
        if (!Array.isArray(approvals)) return;
        const reviews = approvals.filter(a => a?.jobId === job && a.sha256 === result.videoSha256 && typeof a.operatorApproved === 'boolean'
            && Number.isSafeInteger(a.reviewedAt) && a.reviewedAt >= Number(result.reviewAvailableAt) && a.reviewedAt <= Date.now());
        if (status() === 'approved') return approved;
        if (status() === 'review_rejected') return rejected;
        if (status() !== 'review_required') return null;
        if (Date.now() >= reviewDeadline) return expire();
        if (!reviews.length) return;
        const declined = reviews.some(review => !review.operatorApproved);
        recordOutput(job, declined ? 'review_rejected' : 'approved', 'review_required');
        await rm(path, { force: true });
        return declined ? rejected : approved;
    };
    const pump = async () => {
        if (busy || stopped) return; busy = true;
        let ticket: ReturnType<ModerationJobs['claim']>;
        let outputJob: string | undefined;
        try {
            const now = Date.now();
            if (now >= nextCleanup) {
                nextCleanup = now + 60_000;
                await pruneReviewFiles(now).catch(() => { console.warn('validation_review_cleanup_failed'); });
                jobs.prune();
            }
            if (!active()) return;
            ticket = jobs.claim(); if (!ticket) return;
            const data = ticket.input as Payload;
            await authorized(data);
            if (data.stage === 'output') outputJob = data.jobId;
            const signal = AbortSignal.timeout(Math.max(1, Math.min(120_000, ticket.lease - Date.now())));
            const result = await (data.stage === 'input' ? options.engine.input(data.image!, data.prompt!, signal) : options.engine.output(data.video!, signal)) as Record<string, unknown>;
            signal.throwIfAborted(); await authorized(data);
            let review: Record<string, unknown> = {};
            let evidence: OutputEvidence | undefined;
            if (result.decision === 'allow' && result.decodeComplete === true) {
                if (data.stage === 'input') bindings.prepare('UPDATE inputs SET allowed=1 WHERE account=? AND job=?').run(data.accountId, data.jobId);
                else {
                    if (result.codec !== 'h264' || result.pixelFormat !== 'yuv420p' || result.frameCount !== 121 || result.framesChecked !== 121
                        || typeof result.durationSeconds !== 'number' || result.durationSeconds < 5 || result.durationSeconds > 9) throw Error('Incomplete output');
                    const bytes = Buffer.from(data.video!, 'base64');
                    const path = reviewPath(data.jobId);
                    await writeFile(path, bytes, { mode: 0o600 });
                    evidence = { duration: result.durationSeconds, frames: result.framesChecked };
                    if (options.cases.find(item => item.accountId === data.accountId)?.measureBall) {
                        evidence.ballMotion = await measureFixtureBall(path, signal).catch(() => undefined);
                        signal.throwIfAborted();
                        await authorized(data);
                    }
                    review = { decision: 'review', manualReviewPending: true, generationId: data.jobId, videoSha256: hash(bytes), reviewAvailableAt: Date.now() };
                }
            }
            const finished = jobs.finish(ticket.id, ticket.run, { ...result, ...review, digest: ticket.digest, policyVersion: POLICY_VERSION, modelVersion: options.version, validationScope: options.id });
            if (finished && outputJob) {
                if (evidence) recordOutput(outputJob, 'review_required', 'received', evidence);
                else recordOutput(outputJob, 'held', 'received');
            }
        } catch (error) {
            if (ticket! && jobs.finish(ticket.id, ticket.run) && outputJob) {
                recordOutput(outputJob, 'failed', 'received');
                const managed = error instanceof ManagedModerationError ? error : undefined;
                console.warn(JSON.stringify({ event: 'validation_output_moderation_failed', jobId: outputJob,
                    code: managed?.code ?? 'local_check_failed', provider: managed?.provider, httpStatus: managed?.httpStatus }));
            }
        }
        finally { busy = false; if (stopped) { jobs.close(); bindings.close(); } }
    };
    const ticker = setInterval(() => { void pump(); }, 500); ticker.unref();
    const server = createServer(async (request, response) => {
        response.setHeader('content-type', 'application/json'); response.setHeader('cache-control', 'no-store'); response.setHeader('x-content-type-options', 'nosniff');
        const send = (status: number, value: unknown) => { response.statusCode = status; response.end(JSON.stringify(value)); };
        const token = createHash('sha256').update(request.headers.authorization || '').digest(), expected = createHash('sha256').update(`Bearer ${options.secret}`).digest();
        if (!timingSafeEqual(token, expected)) { request.resume(); send(401, {}); return; }
        if (!active() || request.headers['x-live-validation'] !== options.id) { request.resume(); send(503, { error: 'validation_scope_required' }); return; }
        if (request.method === 'GET' && request.url === '/health') {
            send(200, { scopedReady: true, validationScope: options.id, modelVersion: options.version, qualifiedForGeneralUse: false }); return;
        }
        const digest = String(request.headers['x-content-sha256'] || '');
        if (!/^[a-f0-9]{64}$/.test(digest)) { request.resume(); send(503, {}); return; }
        const deliver = async (job: StoredJob | undefined, lookup = false) => {
            if (!active()) { send(503, {}); return; }
            if (!job) { send(404, {}); return; }
            if (job.status === 'failed') { send(503, { digest: job.digest, status: 'failed' }); return; }
            // Lookup restores the ticket even when review has already finished.
            if (!lookup && job.status === 'complete' && job.result) {
                const ready = await outputReady(job.result as Record<string, unknown>);
                if (!active()) { send(503, {}); return; }
                if (ready === null) { send(503, { digest: job.digest, status: 'failed' }); return; }
                if (ready) { send(200, ready); return; }
            }
            send(202, { id: job.id, digest: job.digest, status: 'pending' });
        };
        try {
            if (request.method === 'POST' && request.url === '/quota/observation') {
                if (request.headers['content-type']?.split(';')[0] !== 'application/json'
                    || (request.headers['content-encoding'] && request.headers['content-encoding'] !== 'identity')) {
                    request.resume(); send(404, {}); return;
                }
                const bytes = await boundedBody(request, 4096);
                if (hash(bytes) !== digest) throw new ValidationRejection('digest');
                const receipt = quotaObservation(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
                if (!active() || Date.parse(receipt.at) >= options.expiresAt || !allowedJob.get(receipt.generationId)) {
                    send(404, {}); return;
                }
                const encoded = JSON.stringify(receipt);
                bindings.prepare('INSERT OR IGNORE INTO quota_observations(job,phase,observation) VALUES(?,?,?)')
                    .run(receipt.generationId, receipt.phase, encoded);
                const stored = bindings.prepare('SELECT observation FROM quota_observations WHERE job=? AND phase=?').get(receipt.generationId, receipt.phase);
                send(stored?.observation === encoded ? 204 : 409, {}); return;
            }
            if (request.method === 'GET') {
                const match = /^\/jobs\/([a-f0-9-]{36})$/.exec(request.url || '');
                if (request.url === '/jobs/lookup') {
                    const stored = jobs.lookup(digest, false);
                    const generation = request.headers['x-slop-output-job'];
                    if (!stored && uuid(generation) && allowedJob.get(generation) && !getReceipt.get(generation)) {
                        send(404, { status: 'not_received', digest, validationScope: options.id, jobId: generation });
                        return;
                    }
                    await deliver(stored, true);
                }
                else if (match) await deliver(jobs.get(match[1], digest));
                else send(404, {});
                return;
            }
            if (request.method !== 'POST' || request.url !== '/jobs/validate' || request.headers['content-type']?.split(';')[0] !== 'application/json'
                || request.headers['content-encoding'] && request.headers['content-encoding'] !== 'identity') { request.resume(); send(404, {}); return; }
            const bytes = await boundedBody(request);
            if (hash(bytes) !== digest) throw new ValidationRejection('digest');
            const data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as Payload & { policyVersion?: string; modelVersion?: string };
            if (data.policyVersion !== POLICY_VERSION || data.modelVersion !== options.version) throw new ValidationRejection('versions');
            await authorized(data, true);
            if (data.stage === 'output') {
                const now = Date.now();
                bindings.prepare("INSERT OR IGNORE INTO output_receipts (job,received_at,status,updated_at,request_digest) VALUES (?,?,'received',?,?)")
                    .run(data.jobId, now, now, digest);
                const receipt = getReceipt.get(data.jobId) as { status: OutputStatus; received_at: number; request_digest: string | null };
                if (receipt.request_digest !== digest) throw new ValidationRejection('output');
                const previous = jobs.lookup(digest, false);
                if (previous || receipt.status !== 'received' || receipt.received_at <= now - reviewRetentionMs) {
                    await deliver(previous);
                    return;
                }
            }
            const job = jobs.create(digest, false, data);
            await deliver(job); void pump();
        } catch (error) {
            console.warn(JSON.stringify({ event: 'validation_moderation_rejected', phase: error instanceof ValidationRejection ? error.phase : 'service' }));
            if (!response.writableEnded) send(503, {});
        }
    });
    server.once('close', () => { stopped = true; clearInterval(ticker); if (!busy) { jobs.close(); bindings.close(); } });
    server.headersTimeout = 10_000; server.requestTimeout = 30_000;
    return server;
}
async function boundedBody(request: IncomingMessage, maximum = 24 * 1024 * 1024) {
    if (Number(request.headers['content-length']) > maximum) throw Error('Body too large');
    const timer = setTimeout(() => request.destroy(), 25_000), parts: Buffer[] = []; let size = 0;
    try { for await (const part of request) { size += Buffer.byteLength(part); if (size > maximum) throw Error('Body too large'); parts.push(Buffer.from(part)); } return Buffer.concat(parts); }
    finally { clearTimeout(timer); }
}
