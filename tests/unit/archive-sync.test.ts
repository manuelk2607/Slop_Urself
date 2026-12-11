import { test } from 'node:test';
import assert from 'node:assert/strict';
import { archiveVideo } from '../../src/storage/archive';
import { archiveStatus } from '../../src/server/archive';
import type { GameRepository } from '../../src/database/repository';
import { moderationFixture, testModerationConfig } from '../support/moderation-fixture';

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
