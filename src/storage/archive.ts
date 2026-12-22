import { AwsClient } from 'aws4fetch';
import { XMLParser } from 'fast-xml-parser';
import { moderateOutput, ModerationError, type ModerationConfig } from '../security/moderation';
import { logAiEvent, type AiTelemetry } from '../ai/telemetry';
import { validationScope } from '../security/live-validation';
import { AI_JOB_MAX_AGE_MS } from '../shared/generation';

export interface ArchiveConfig extends ModerationConfig {
    AWS_ACCESS_KEY_ID?: string; AWS_SECRET_ACCESS_KEY?: string; AWS_ENDPOINT_URL_S3?: string; AWS_REGION?: string;
    VIDEO_BUCKET?: string; VIDEO_ARCHIVE_MB?: string;
}
export interface ArchivedObject { key: string; size: number; modified: string }
export interface ArchiveArtifact { generationId: string; submittedAt: number; releaseId?: string }
export class VideoSourceExpiredError extends Error {
    readonly code = 'video_source_expired';
    constructor() { super('Der Downloadlink des KI-Videos ist abgelaufen. Für diese Runde ist kein gespeichertes Video verfügbar.'); }
}
class VideoDownloadUnavailableError extends Error {}
export const MAX_VIDEO_BYTES = 15 * 1024 * 1024;
export const archiveLimit = (config: ArchiveConfig) => Math.max(20, Math.min(1024, Number(config.VIDEO_ARCHIVE_MB) || 512)) * 1024 * 1024;
export const archiveEnabled = (config: ArchiveConfig) => Boolean(config.AWS_ACCESS_KEY_ID && config.AWS_SECRET_ACCESS_KEY && config.AWS_ENDPOINT_URL_S3);
const validKey = (key: string) => /^videos\/\d{13}-[a-z0-9-]+\.mp4$/.test(key);
const client = (config: ArchiveConfig, retries?: number) => new AwsClient({ accessKeyId: config.AWS_ACCESS_KEY_ID!, secretAccessKey: config.AWS_SECRET_ACCESS_KEY!, service: 's3', region: config.AWS_REGION || 'eu-central-1', retries });
const endpoint = (config: ArchiveConfig, key = '') => `${config.AWS_ENDPOINT_URL_S3!.replace(/\/$/, '')}/${config.VIDEO_BUCKET || 'slopurself-videos'}/${key}`;

export async function listArchive(config: ArchiveConfig): Promise<ArchivedObject[]> {
    if (!archiveEnabled(config)) return [];
    const response = await client(config).fetch(`${endpoint(config)}?list-type=2&prefix=videos%2F`, { signal: AbortSignal.timeout(15_000) });
    if (!response.ok) throw new Error('Videoarchiv nicht erreichbar.');
    const result = new XMLParser({ isArray: name => name === 'Contents' }).parse(await response.text()).ListBucketResult;
    if (!result || typeof result !== 'object' || !['true', 'false'].includes(String(result.IsTruncated))) throw new Error('Ungültige Bestandsliste des Videoarchivs.');
    // The capped archive can contain at most a few hundred clips. Fail closed rather than undercount.
    if (String(result.IsTruncated) === 'true') throw new Error('Videoarchiv ist zu groß für eine sichere Speicherprüfung.');
    const objects: ArchivedObject[] = (result.Contents || []).map((item: { Key: string; Size: number; LastModified: string }) => ({ key: item.Key, size: Number(item.Size), modified: item.LastModified }));
    if (objects.some(object => !validKey(object.key) || !Number.isFinite(object.size) || object.size < 0 || typeof object.modified !== 'string')) throw new Error('Ungültige Dateien in der Bestandsliste des Videoarchivs.');
    return objects;
}
export function evictionPlan(objects: ArchivedObject[], incoming: number, limit: number, protectedKeys: ReadonlySet<string> = new Set()) {
    if (incoming > limit) throw new Error('Video ist größer als das Archivlimit.');
    let total = objects.reduce((sum, object) => sum + object.size, incoming);
    const remove: ArchivedObject[] = [];
    for (const object of [...objects].sort((a, b) => a.modified.localeCompare(b.modified) || a.key.localeCompare(b.key))) {
        if (total <= limit) break;
        if (protectedKeys.has(object.key)) continue;
        remove.push(object); total -= object.size;
    }
    if (total > limit) throw new Error('Im Archiv sind noch Videos für Rückgängig reserviert. Bitte versuche es gleich erneut.');
    return remove;
}
export async function downloadVideo(url: string) {
    let target = new URL(url);
    const signal = AbortSignal.timeout(45_000);
    for (let hop = 0; hop < 4; hop++) {
        if (target.protocol !== 'https:' || !(/^[a-z0-9-]+\.hf\.space$/.test(target.hostname) || target.hostname === 'huggingface.co' || target.hostname.endsWith('.hf.co'))) throw new Error('Ungültige Videoquelle.');
        const response = await fetch(target, { redirect: 'manual', signal });
        if (response.status >= 300 && response.status < 400 && response.headers.get('location')) {
            await response.body?.cancel(); target = new URL(response.headers.get('location')!, target); continue;
        }
        if ([403, 404, 410].includes(response.status)) {
            await response.body?.cancel();
            throw new VideoDownloadUnavailableError('Die KI-Videodatei ist nicht mehr erreichbar. Es wurde kein abspielbares Video gespeichert.');
        }
        return readVideoBytes(response);
    }
    throw new Error('Zu viele Weiterleitungen der Videoquelle.');
}

async function readVideoBytes(response: Response) {
    if (!response.ok || !response.body || Number(response.headers.get('content-length')) > MAX_VIDEO_BYTES) {
        await response.body?.cancel();
        throw new Error('Video nicht erreichbar oder größer als 15 MB.');
    }
    const reader = response.body.getReader(); const parts: Uint8Array[] = []; let length = 0;
    try {
        while (true) {
            const part = await reader.read(); if (part.done) break;
            length += part.value.length;
            if (length > MAX_VIDEO_BYTES) throw new Error('Video ist größer als 15 MB.');
            parts.push(part.value);
        }
    } finally { await reader.cancel(); }
    const bytes = new Uint8Array(length); let offset = 0;
    for (const part of parts) { bytes.set(part, offset); offset += part.length; }
    if (length < 12 || new TextDecoder().decode(bytes.slice(4, 8)) !== 'ftyp') throw new Error('KI-Ergebnis ist keine MP4-Datei.');
    return bytes;
}

function wanVideoLinkExpiry(url: string, generationId: string) {
    const target = new URL(url);
    const pathname = target.pathname.replace(/^\/--replicas\/[a-zA-Z0-9_-]+(?=\/)/, '');
    const expiry = target.searchParams.getAll('expires'), access = target.searchParams.getAll('access');
    // This timestamp is only a signal to stop fetching the provider URL. It
    // does not establish that the object exists or authorize its publication.
    if (target.protocol === 'https:' && /^[a-z0-9-]+\.hf\.space$/.test(target.hostname)
        && !target.username && !target.password && !target.port && !target.hash
        && pathname === `/private-videos/${generationId}.mp4` && expiry.length === 1 && access.length === 1
        && /^\d{10}$/.test(expiry[0]) && /^[a-f0-9]{64}$/.test(access[0])) return Number(expiry[0]) * 1000;
}

async function matchesStoredVideo(config: ArchiveConfig, key: string, expected: Uint8Array) {
    const response = await client(config).fetch(endpoint(config, key), {
        redirect: 'manual', signal: AbortSignal.timeout(30_000)
    });
    try {
        if (response.status !== 200 || !response.body) return false;
        const reader = response.body.getReader();
        try {
            let offset = 0;
            while (true) {
                const { done, value } = await reader.read();
                if (done) return offset === expected.length;
                if (offset + value.length > expected.length) return false;
                for (const byte of value) {
                    if (expected[offset++] !== byte) return false;
                }
            }
        } finally { reader.releaseLock(); }
    } finally { await response.body?.cancel(); }
}

// Called under the global service queue, including deletion before the new upload.
export function archiveRoomHint(url: string) {
    return /^\/api\/videos\/videos\/\d{13}-([a-z0-9]{4})-[a-f0-9-]{36}\.mp4$/.exec(url)?.[1].toUpperCase();
}
export async function archiveVideo(url: string, config: ArchiveConfig, protectedUrls: string[] = [], reconcile?: (urls: string[]) => Promise<void>, roomCode?: string, artifact?: ArchiveArtifact, reservedBytes = 0) {
    if (config.AI_PROVIDER === 'mock' && url === '/assets/mock-video.mp4') return url;
    if (!archiveEnabled(config)) throw new Error('Die Zugangsdaten für das dauerhafte Videoarchiv fehlen.');
    if (roomCode && !/^[A-Z0-9]{4}$/.test(roomCode)) throw new Error('Ungültige Archiv-Zuordnung.');
    if (artifact && (!/^[a-f0-9-]{36}$/.test(artifact.generationId) || !Number.isSafeInteger(artifact.submittedAt) || !/^\d{13}$/.test(String(artifact.submittedAt)))) throw new Error('Ungültiger Speicherauftrag.');
    const context = { generationId: artifact?.generationId, roomCode, releaseId: artifact?.releaseId };
    let stage: AiTelemetry['stage'] = 'download';
    try {
        const key = `videos/${artifact?.submittedAt ?? Date.now()}-${roomCode ? roomCode.toLowerCase() + '-' : ''}${artifact?.generationId || crypto.randomUUID()}.mp4`;
        const review = artifact && { generationId: artifact.generationId, retryUntil: artifact.submittedAt + AI_JOB_MAX_AGE_MS };
        const expiry = review && config.AI_PROVIDER === 'wan22-official' ? wanVideoLinkExpiry(url, review.generationId) : undefined;
        let bytes: Uint8Array<ArrayBuffer>;
        try {
            if (expiry !== undefined && expiry <= Date.now()) throw new VideoSourceExpiredError();
            bytes = await downloadVideo(url);
        } catch (error) {
            if (!review || expiry === undefined || !config.moderationJournal
                || !(error instanceof VideoSourceExpiredError || error instanceof VideoDownloadUnavailableError)) throw error;
            stage = 'archive';
            const stored = await client(config).fetch(endpoint(config, key), {
                redirect: 'manual', signal: AbortSignal.timeout(30_000)
            });
            if (stored.status !== 200) {
                await stored.body?.cancel();
                if (stored.status === 404 || stored.status === 410) throw error;
                throw new Error('Videoarchiv nicht erreichbar.');
            }
            const bytes = await readVideoBytes(stored);
            stage = 'output_moderation';
            await moderateOutput(bytes, config, { ...review, existingOnly: true });
            logAiEvent('archive_recovered', { ...context, stage });
            return `/api/videos/${key}`;
        }
        // Nothing is uploaded, evicted or advertised until the complete output passes.
        stage = 'output_moderation';
        await moderateOutput(bytes, config, review);
        stage = 'inventory';
        const objects = await listArchive(config);
        const remaining = new Set(objects.map(object => `/api/videos/${object.key}`));
        const existing = objects.find(object => object.key === key);
        if (existing && (existing.size !== bytes.length || !await matchesStoredVideo(config, key, bytes))) {
            throw new Error('Gespeichertes Video stimmt nicht mit der geprüften Datei überein.');
        }
        if (!validationScope(config)) await reconcile?.([...remaining]);
        if (existing) {
            logAiEvent('archive_recovered', { ...context, stage });
            return `/api/videos/${key}`;
        }
        const protectedKeys = new Set(protectedUrls.filter(url => url.startsWith('/api/videos/')).map(url => url.slice('/api/videos/'.length)));
        // The approved live test must never delete an existing player video.
        if (validationScope(config)) for (const object of objects) protectedKeys.add(object.key);
        if (!Number.isSafeInteger(reservedBytes) || reservedBytes < 0) throw new Error('Ungültige Archivreservierung.');
        stage = 'archive';
        for (const old of evictionPlan(objects, bytes.length, archiveLimit(config) - reservedBytes, protectedKeys)) {
            const response = await client(config).fetch(endpoint(config, old.key), { method: 'DELETE', signal: AbortSignal.timeout(15_000) });
            if (!response.ok && response.status !== 404) throw new Error('Altes Video konnte nicht gelöscht werden; Archivierung pausiert.');
            remaining.delete(`/api/videos/${old.key}`);
            await reconcile?.([...remaining]);
        }
        // A failed response can follow a successful write. Let the next
        // recovery check the object before it decides whether to write again.
        const response = await client(config, 0).fetch(endpoint(config, key), { method: 'PUT', body: bytes,
            headers: { 'content-type': 'video/mp4', 'cache-control': 'private, max-age=300' },
            redirect: 'manual', signal: AbortSignal.timeout(30_000) });
        if (!response.ok) throw new Error('Video konnte nicht dauerhaft gespeichert werden.');
        logAiEvent('archived', { ...context, stage });
        return `/api/videos/${key}`;
    } catch (error) {
        if (!(error instanceof ModerationError && error.code === 'moderation_pending')) {
            logAiEvent('archive_failed', { ...context, stage, errorCode: error instanceof ModerationError || error instanceof VideoSourceExpiredError ? error.code : 'storage_or_media' });
        }
        throw error;
    }
}
export async function serveVideo(request: Request, key: string, config: ArchiveConfig) {
    if (request.method !== 'GET' && request.method !== 'HEAD') return new Response(null, { status: 405, headers: { allow: 'GET, HEAD' } });
    if (!validKey(key)) return new Response(null, { status: 404 });
    if (!archiveEnabled(config)) return new Response(null, { status: 503 });
    const range = request.headers.get('range');
    let response: Response;
    try {
        response = await client(config).fetch(endpoint(config, key), { method: request.method === 'HEAD' ? 'HEAD' : 'GET', headers: range ? { range } : {}, signal: AbortSignal.timeout(30_000) });
    } catch { return new Response(null, { status: 503 }); }
    if (response.status === 404) return new Response(null, { status: 410 });
    if (response.status === 416) return new Response(null, { status: 416,
        headers: response.headers.has('content-range') ? { 'content-range': response.headers.get('content-range')! } : {} });
    if (!response.ok) return new Response(null, { status: 503 });
    const headers = new Headers({ 'content-type': 'video/mp4', 'cache-control': 'no-store', 'accept-ranges': 'bytes' });
    if (new URL(request.url).searchParams.get('download') === '1') headers.set('content-disposition', `attachment; filename="slopurself-${key.slice('videos/'.length)}"`);
    for (const name of ['content-length', 'content-range', 'etag']) if (response.headers.has(name)) headers.set(name, response.headers.get(name)!);
    return new Response(request.method === 'HEAD' ? null : response.body, { status: response.status, headers });
}

export async function deleteArchivedVideo(url: string, config: ArchiveConfig) {
    if (!url.startsWith('/api/videos/')) return;
    const key = url.slice('/api/videos/'.length);
    if (!validKey(key)) throw new Error('Ungültiger Archivschlüssel.');
    if (!archiveEnabled(config)) throw new Error('Der Videospeicher ist nicht eingerichtet.');
    const response = await client(config).fetch(endpoint(config, key), { method: 'DELETE', signal: AbortSignal.timeout(15_000) });
    if (!response.ok && response.status !== 404) throw new Error('Die Videodatei konnte nicht gelöscht werden. Bitte versuche es erneut.');
}
