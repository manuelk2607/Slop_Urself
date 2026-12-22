import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archiveVideo, VideoSourceExpiredError } from '../../src/storage/archive';
import { archiveStatus } from '../../src/server/archive';
import type { GameRepository } from '../../src/database/repository';
import { moderationFixture, testModerationConfig } from '../support/moderation-fixture';
import { StoredModerationJournal } from '../../src/security/moderation-journal';
import { service } from '../../src/server/cloudflare/runtime';
import { ServiceDurableObject } from '../../src/server/cloudflare/services';

const config = { AI_PROVIDER: 'mock', AWS_ACCESS_KEY_ID: 'test', AWS_SECRET_ACCESS_KEY: 'test', AWS_ENDPOINT_URL_S3: 'https://storage.test', VIDEO_ARCHIVE_MB: '20' };
const oldKey = 'videos/1234567890123-old.mp4';
const listing = `<ListBucketResult><IsTruncated>false</IsTruncated><Contents><Key>${oldKey}</Key><Size>${20 * 1024 * 1024}</Size><LastModified>2026-10-01T00:00:00Z</LastModified></Contents></ListBucketResult>`;

test('a lost PUT response retries the same artifact without duplicate objects or repeated eviction', async () => {
    const original = globalThis.fetch;
    const bytes = Uint8Array.from([0,0,0,16,102,116,121,112,109,112,52,50,0,0,0,0]);
    const artifact = { generationId: 'a'.repeat(8) + '-aaaa-aaaa-aaaa-' + 'a'.repeat(12), submittedAt: 1792000000000 };
    const key = `videos/${artifact.submittedAt}-abcd-${artifact.generationId}.mp4`;
    const moderated = { ...config, ...testModerationConfig, AI_PROVIDER: 'wan22-official' };
    let stored: Uint8Array | undefined, checks = 0, puts = 0, deletes = 0;
    globalThis.fetch = async (input, init) => {
        const verdict = moderationFixture(input, init);
        if (verdict) { checks++; return verdict; }
        const r = input instanceof Request ? input : new Request(input, init);
        if (r.url.includes('.hf.space')) return new Response(bytes);
        if (r.url.includes('list-type')) return new Response(`<ListBucketResult><IsTruncated>false</IsTruncated>${stored ? `<Contents><Key>${key}</Key><Size>${bytes.length}</Size><LastModified>2026-10-25</LastModified></Contents>` : ''}</ListBucketResult>`);
        if (r.method === 'PUT') {
            assert.equal(r.redirect, 'manual');
            stored = new Uint8Array(await r.arrayBuffer()); puts++;
            // The upstream write succeeded but the caller received a gateway error.
            return new Response(null, { status: 503 });
        }
        if (r.method === 'GET' && r.url.endsWith(key)) return new Response(new ReadableStream({
            start(controller) { controller.enqueue(stored!.slice(0, 7)); controller.enqueue(stored!.slice(7)); controller.close(); }
        }));
        if (r.method === 'DELETE') deletes++;
        throw new Error('Unexpected storage call');
    };
    try {
        await assert.rejects(archiveVideo('https://demo.hf.space/video.mp4', moderated, [], undefined, 'ABCD', artifact));
        assert.equal(await archiveVideo('https://demo.hf.space/video.mp4', moderated, [], undefined, 'ABCD', artifact), `/api/videos/${key}`);
        assert.equal(puts, 1); assert.equal(deletes, 0);
        const originalStored = stored!;
        const modified = originalStored.slice(); modified[modified.length - 1] = 1;
        for (const invalid of [modified, originalStored.slice(0, -1), Uint8Array.from([...originalStored, 0])]) {
            stored = invalid;
            let reconciled = false;
            await assert.rejects(archiveVideo('https://demo.hf.space/video.mp4', moderated, [], async () => { reconciled = true; }, 'ABCD', artifact),
                /stimmt nicht mit der geprüften Datei überein/);
            assert.equal(reconciled, false);
        }
        assert.equal(checks, 5); assert.equal(puts, 1); assert.equal(deletes, 0);
    } finally { globalThis.fetch = original; }
});

test('a missing Wan source recovers only the exact stored bytes with the original live moderation ticket', async () => {
    const original = globalThis.fetch;
    const artifact = { generationId: 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', submittedAt: Date.now() };
    const key = `videos/${artifact.submittedAt}-abcd-${artifact.generationId}.mp4`;
    const ticket = '10000000-0000-0000-0000-000000000001';
    const bytes = Uint8Array.from([0, 0, 0, 16, 102, 116, 121, 112, 109, 112, 52, 50, 0, 0, 0, 0]);
    const moderated = { ...config, ...testModerationConfig, AI_PROVIDER: 'wan22-official', MODERATION_URL: 'https://moderation.test/jobs/validate' };
    const storage = () => {
        const values = new Map<string, unknown>();
        return { get: async <T>(key: string) => structuredClone(values.get(key)) as T | undefined,
            put: async <T>(key: string, value: T) => { values.set(key, structuredClone(value)); } };
    };
    const journalState = storage(), calls: string[] = [];
    let providerOnline = true, moderationQualified = true, stored: Uint8Array | undefined;
    globalThis.fetch = async (input, init) => {
        const request = input instanceof Request ? input : new Request(input, init);
        const url = new URL(request.url);
        if (url.hostname === 'demo.hf.space') {
            calls.push('wan');
            return providerOnline ? new Response(bytes) : new Response(null, { status: 404 });
        }
        if (url.hostname === 'moderation.test') {
            calls.push(`${request.method} ${url.pathname}`);
            const digest = request.headers.get('x-content-sha256');
            if (request.method === 'POST') return Response.json({ id: ticket, digest, status: 'pending' }, { status: 202 });
            assert.equal(url.pathname, `/jobs/${ticket}`);
            if (!moderationQualified) return Response.json({ error: 'qualification_required' }, { status: 503 });
            return Response.json({ decision: 'allow', digest, policyVersion: moderated.MODERATION_POLICY_VERSION,
                modelVersion: moderated.MODERATION_MODEL_VERSION, decodeComplete: true, frameCount: 121, framesChecked: 121,
                durationSeconds: 5.041667, codec: 'h264', pixelFormat: 'yuv420p' });
        }
        assert.equal(url.hostname, 'storage.test');
        if (url.searchParams.has('list-type')) {
            calls.push('list');
            return new Response('<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>');
        }
        assert.ok(url.pathname.endsWith(`/${key}`));
        assert.equal(request.redirect, 'manual');
        calls.push(request.method);
        if (request.method === 'GET') return stored ? new Response(stored) : new Response(null, { status: 404 });
        assert.equal(request.method, 'PUT');
        stored = new Uint8Array(await request.arrayBuffer());
        return new Response(null, { status: 503 });
    };
    const source = (expired = false) => {
        const expires = Math.floor(Date.now() / 1000) + (expired ? -1 : 120);
        return `https://demo.hf.space/--replicas/test/private-videos/${artifact.generationId}.mp4?expires=${expires}&access=${'1'.repeat(64)}`;
    };
    const run = (expired = false, journal = journalState) => archiveVideo(source(expired),
        { ...moderated, moderationJournal: new StoredModerationJournal(journal) }, [], undefined, 'ABCD', artifact);
    try {
        await assert.rejects(run(), { code: 'moderation_pending' });
        await assert.rejects(run(), /dauerhaft gespeichert/);
        assert.deepEqual(calls, ['wan', 'POST /jobs/validate', 'wan', `GET /jobs/${ticket}`, 'list', 'PUT']);
        providerOnline = false;
        calls.length = 0;
        assert.equal(await run(), `/api/videos/${key}`);
        assert.deepEqual(calls, ['wan', 'GET', `GET /jobs/${ticket}`]);
        calls.length = 0;
        assert.equal(await run(true), `/api/videos/${key}`);
        assert.deepEqual(calls, ['GET', `GET /jobs/${ticket}`]);
        calls.length = 0;
        moderationQualified = false;
        await assert.rejects(run(true), { code: 'moderation_unavailable' });
        assert.deepEqual(calls, ['GET', `GET /jobs/${ticket}`]);
        moderationQualified = true;
        calls.length = 0;
        await assert.rejects(run(true, storage()), { code: 'moderation_rejected', message: /ursprüngliche Prüfung/ });
        assert.deepEqual(calls, ['GET']);
        calls.length = 0;
        stored![15] = 1;
        await assert.rejects(run(true), { code: 'moderation_rejected', message: /geändert/ });
        assert.deepEqual(calls, ['GET']);
        stored = undefined;
        calls.length = 0;
        await assert.rejects(run(), /nicht mehr erreichbar/);
        assert.deepEqual(calls, ['wan', 'GET']);
        calls.length = 0;
        await assert.rejects(run(true), VideoSourceExpiredError);
        assert.deepEqual(calls, ['GET']);
        const services = new ServiceDurableObject({ storage: { ...journalState, getAlarm: async () => null, setAlarm: async () => {} } } as never, moderated as never);
        const env = { ...moderated, SERVICES: { idFromName: () => 'service', get: () => services } } as never;
        await assert.rejects(service(env, '/archive', { url: source(true), code: 'ABCD', artifact }), VideoSourceExpiredError);
        assert.deepEqual(calls, ['GET', 'GET']);
    } finally { globalThis.fetch = original; }
});

test('eviction synchronizes missing files and removes each successfully evicted file from availability', async () => {
    const original = globalThis.fetch, calls: string[] = [], snapshots: string[][] = [];
    globalThis.fetch = async (input, init) => {
        const request = input instanceof Request ? input : new Request(input, init);
        if (request.url.includes('.hf.space')) return new Response(Uint8Array.from([0,0,0,16,102,116,121,112,109,112,52,50,0,0,0,0]));
        if (request.url.includes('list-type')) return new Response(listing);
        calls.push(request.method); return new Response(null, { status: 200 });
    };
    try {
        await archiveVideo('https://demo.hf.space/video.mp4', config, [], async urls => { calls.push('reconcile'); snapshots.push(urls); });
        assert.deepEqual(calls, ['reconcile', 'DELETE', 'reconcile', 'PUT']);
        assert.deepEqual(snapshots, [[`/api/videos/${oldKey}`], []]);
    } finally { globalThis.fetch = original; }
});

test('archive status reconciles storage inventory but never treats an outage, truncated list or missing configuration as empty storage', async () => {
    const original = globalThis.fetch, snapshots: string[][] = [];
    const database = { reconcileArchive: async (urls: string[]) => { snapshots.push(urls); } } as unknown as GameRepository;
    try {
        await archiveStatus({}, database); assert.equal(snapshots.length, 0);
        globalThis.fetch = async () => new Response(null, { status: 403 });
        await assert.rejects(archiveStatus(config, database)); assert.equal(snapshots.length, 0);
        globalThis.fetch = async () => new Response('<ListBucketResult><IsTruncated>true</IsTruncated></ListBucketResult>');
        await assert.rejects(archiveStatus(config, database)); assert.equal(snapshots.length, 0);
        globalThis.fetch = async () => new Response('<ListBucketResult/>');
        await assert.rejects(archiveStatus(config, database)); assert.equal(snapshots.length, 0);
        globalThis.fetch = async () => new Response(listing);
        assert.equal((await archiveStatus(config, database)).videoCount, 1);
        assert.deepEqual(snapshots, [[`/api/videos/${oldKey}`]]);
        globalThis.fetch = async () => new Response('<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>');
        await archiveStatus(config, database); assert.deepEqual(snapshots.at(-1), []);
    } finally { globalThis.fetch = original; }
});

test('a database failure after physical eviction is repaired by the next complete inventory', async () => {
    const original = globalThis.fetch, snapshots: string[][] = [];
    let exists = true, uploads = 0;
    globalThis.fetch = async (input, init) => {
        const request = input instanceof Request ? input : new Request(input, init);
        if (request.url.includes('.hf.space')) return new Response(Uint8Array.from([0,0,0,16,102,116,121,112,109,112,52,50,0,0,0,0]));
        if (request.url.includes('list-type')) return new Response(exists ? listing : '<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>');
        if (request.method === 'DELETE') exists = false;
        if (request.method === 'PUT') uploads++;
        return new Response(null, { status: 200 });
    };
    try {
        await assert.rejects(archiveVideo('https://demo.hf.space/video.mp4', config, [], async urls => {
            if (!urls.length) throw new Error('Temporary database outage');
        }), /database outage/);
        assert.equal(exists, false); assert.equal(uploads, 0);
        await archiveStatus(config, { reconcileArchive: async (urls: string[]) => { snapshots.push(urls); } } as unknown as GameRepository);
        assert.deepEqual(snapshots, [[]]);
    } finally { globalThis.fetch = original; }
});
