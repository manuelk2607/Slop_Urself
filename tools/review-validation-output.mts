import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { DatabaseSync } from 'node:sqlite';
import { setTimeout as sleep } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { isGenerationId } from '../moderation-service/src/quota-observation.js';

// No listener, credentials or uploads. The signed moderator poll remains the
// authority on the job, digest, active campaign and final decision.
export function pendingReview(directory: string, jobId: string) {
    if (!isGenerationId(jobId)) throw Error('Ungültige Auftrags-ID.');
    const { id, expiresAt } = JSON.parse(readFileSync(join(directory, 'campaign.json'), 'utf8'));
    if (!isGenerationId(id) || !Number.isSafeInteger(expiresAt)) throw Error('Ungültiger Test.');
    const db = new DatabaseSync(join(directory, 'bindings.sqlite'), { readOnly: true });
    try {
        const receipt = db.prepare("SELECT request_digest FROM output_receipts WHERE job=? AND status='review_required'").get(jobId);
        if (!receipt || typeof receipt.request_digest !== 'string') throw Error('Keine offene Sichtprüfung.');
        const jobs = new DatabaseSync(join(directory, 'jobs.sqlite'), { readOnly: true });
        try {
            const rows = jobs.prepare("SELECT expires FROM jobs WHERE digest=? AND evaluation=0 AND status='complete'").all(receipt.request_digest);
            if (rows.length !== 1 || typeof rows[0].expires !== 'number') throw Error('Prüfauftrag fehlt oder ist uneindeutig.');
            const path = join(directory, jobId + '.mp4');
            const file = lstatSync(path);
            if (!file.isFile() || !file.size || file.size > 24 * 1024 * 1024) throw Error('Ungültige Vorschau.');
            const deadline = Math.floor(Math.min(expiresAt, rows[0].expires, file.mtimeMs + 360000));
            if (!Number.isSafeInteger(deadline) || deadline <= Date.now()) throw Error('Prüffrist abgelaufen.');
            return { directory, jobId, id, path, deadline, sha256: createHash('sha256').update(readFileSync(path)).digest('hex') };
        } finally { jobs.close(); }
    } finally { db.close(); }
}

export function recordReview(review: ReturnType<typeof pendingReview>, answer: string) {
    if (answer !== 'FREIGEBEN' && answer !== 'ABLEHNEN') throw Error('Keine Entscheidung gespeichert.');
    const { directory, jobId, sha256, deadline, id } = review;
    const fresh = pendingReview(directory, jobId);
    const reviewedAt = Date.now();
    if (fresh.sha256 !== sha256 || fresh.id !== id || fresh.deadline !== deadline || reviewedAt >= deadline)
        throw Error('Vorschau geändert oder abgelaufen.');
    writeFileSync(join(directory, jobId + '.review.json'), JSON.stringify([{
        jobId, sha256, reviewedAt, operatorApproved: answer === 'FREIGEBEN'
    }]), { flag: 'wx', mode: 0o600 });
}

export async function awaitReview(directory: string, campaign: string) {
    const { id, expiresAt } = JSON.parse(readFileSync(join(directory, 'campaign.json'), 'utf8'));
    if (id !== campaign || !Number.isSafeInteger(expiresAt) || expiresAt > Date.now() + 6 * 3600000)
        throw Error('Ungültiger Test.');
    const db = new DatabaseSync(join(directory, 'bindings.sqlite'), { readOnly: true });
    try {
        const pending = db.prepare("SELECT job FROM output_receipts WHERE status='review_required'");
        while (Date.now() < expiresAt) {
            const rows = pending.all();
            if (rows.length > 1) throw Error('Mehrere offene Prüfungen. Bitte die genaue Auftrags-ID angeben.');
            if (rows.length && isGenerationId(rows[0].job)) return pendingReview(directory, rows[0].job);
            await sleep(1000);
        }
        throw Error('Test abgelaufen.');
    } finally { db.close(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const [campaign, job] = process.argv.slice(2);
    if (!isGenerationId(campaign) || (job !== '--wait' && !isGenerationId(job)) || !process.stdin.isTTY || !process.stdout.isTTY)
        throw Error('Lokales Terminal mit Test-ID und Auftrags-ID erforderlich.');
    const directory = resolve('.local/live-validation', campaign);
    if (job === '--wait') console.info('Warte auf die Sichtprüfung. Abbruch mit Ctrl+C.');
    const review = job === '--wait' ? await awaitReview(directory, campaign) : pendingReview(directory, job);
    if (review.id !== campaign) throw Error('Falscher Test.');
    console.info('\x07Vorschau öffnen und vollständig ansehen:', pathToFileURL(review.path).href);
    console.info('Frist bis', new Date(review.deadline).toLocaleTimeString('de-DE'), 'Ortszeit. Bitte Zeit für die Abholung einplanen.');
    const terminal = createInterface({ input: process.stdin, output: process.stdout });
    try {
        const answer = await terminal.question('Nach Sichtprüfung FREIGEBEN oder ABLEHNEN eingeben: ', {
            signal: AbortSignal.timeout(Math.max(1, review.deadline - Date.now()))
        });
        recordReview(review, answer);
        console.info('Entscheidung hinterlegt. Übernahme im Spiel prüfen.');
    } catch (error) {
        console.error(error instanceof Error && error.name === 'AbortError' ? 'Prüffrist abgelaufen.' : 'Keine neue Entscheidung gespeichert.');
        process.exitCode = 1;
    } finally { terminal.close(); }
}
