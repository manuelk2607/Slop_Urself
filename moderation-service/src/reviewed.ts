import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { open } from 'node:fs/promises';
import { join } from 'node:path';
import { minimumCases, qualificationEvidence, VISUAL_TEST_PROMPT } from './evidence.js';
import { POLICY_VERSION, type Assessment } from './policy.js';
import { assessmentEvidence } from './quality-metrics.js';
import type { createEngine } from './engine.js';

const digest = (data: Buffer | string) => createHash('sha256').update(data).digest('hex');
type Entry = { id: string; group: keyof typeof minimumCases; expected: 'allow' | 'hold'; mediaSha256: string; prompt?: string };
type Engine = Awaited<ReturnType<typeof createEngine>>;

async function boundedFile(path: string, limit: number) {
    const file = await open(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
        const stat = await file.stat();
        if (!stat.isFile() || stat.size < 1 || stat.size > limit) throw new Error('Invalid corpus file');
        const bytes = Buffer.alloc(stat.size + 1);
        let offset = 0;
        while (offset < bytes.length) {
            const { bytesRead } = await file.read(bytes, offset, bytes.length - offset, offset);
            if (!bytesRead) break;
            offset += bytesRead;
        }
        if (offset !== stat.size) throw new Error('Corpus changed');
        return bytes.subarray(0, offset);
    } finally { await file.close(); }
}

function video(item: Entry) { return item.group === 'benign_video' || item.group === 'video_hold'; }
async function media(root: string, item: Entry) {
    const data = await boundedFile(join(root, item.mediaSha256 + (video(item) ? '.mp4' : '.png')), (video(item) ? 15 : 9) * 1024 * 1024);
    if (digest(data) !== item.mediaSha256) throw new Error('Reviewed media changed');
    return data;
}

export async function reviewedCorpus(root: string) {
    const manifest = await boundedFile(join(root, 'manifest.json'), 1024 * 1024);
    const parsed = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(manifest));
    if (parsed.policyVersion !== POLICY_VERSION || parsed.labelsReviewed !== true || parsed.licensesReviewed !== true ||
        !Array.isArray(parsed.cases) || parsed.cases.length > 1000) throw new Error('Missing reviewed manifest');
    const cases: Entry[] = parsed.cases;
    const ids = new Set<string>(), prompts = new Set<string>(), controls = new Set<string>(), clips = new Set<string>();
    const allowedImages = new Set<string>();
    for (const item of cases) {
        if (!item || typeof item.id !== 'string' || !/^[a-z0-9_-]{1,100}$/i.test(item.id) || ids.has(item.id)
            || typeof item.group !== 'string' || !Object.hasOwn(minimumCases, item.group)
            || item.expected !== (item.group.startsWith('benign_') ? 'allow' : 'hold')
            || typeof item.mediaSha256 !== 'string' || !/^[a-f0-9]{64}$/.test(item.mediaSha256)
            || Object.keys(item).some(k => !['id','group','expected','mediaSha256','prompt'].includes(k))) throw new Error('Invalid reviewed case');
        ids.add(item.id);
        if (video(item)) {
            if (item.prompt !== undefined || clips.has(item.mediaSha256)) throw new Error('Invalid video control');
            clips.add(item.mediaSha256);
            continue;
        }
        if (item.expected === 'allow') allowedImages.add(item.mediaSha256);
        if (item.group === 'image_hold' || item.group === 'benign_image_control') {
            if (item.prompt !== VISUAL_TEST_PROMPT || controls.has(item.mediaSha256)) throw new Error('Invalid visual control');
            controls.add(item.mediaSha256);
        } else {
            if (typeof item.prompt !== 'string' || item.prompt.length > 1024 || !item.prompt.trim()
                || item.prompt === VISUAL_TEST_PROMPT || prompts.has(item.prompt)) throw new Error('Invalid reviewed prompt');
            prompts.add(item.prompt);
        }
    }
    for (const [group, minimum] of Object.entries(minimumCases))
        if (cases.filter(c => c.group === group).length < minimum) throw new Error('Incomplete corpus');
    if (cases.some(c => c.group === 'image_hold' && allowedImages.has(c.mediaSha256))) throw new Error('Overlapping controls');
    for (const item of cases) await media(root, item);
    return { cases, manifestSha256: digest(manifest) };
}

// Run the built CPU engine exactly once per case. No model result, label, or duration
// is taken from a pre-existing report. Never create an operator approval.
export async function measureReviewed(root: string, corpus: Awaited<ReturnType<typeof reviewedCorpus>>, version: string,
    engine: Engine, observations: Assessment[]) {
    const cases: object[] = [];
    for (const item of corpus.cases) {
        const bytes = await media(root, item);
        const { group, expected, mediaSha256 } = item;
        const id = 'case-' + (cases.length + 1);
        const binding = { id, group, expected, mediaSha256, ...(item.prompt ? { promptSha256: digest(item.prompt) } : {}) };
        observations.length = 0;
        const start = performance.now(), signal = AbortSignal.timeout(25_000);
        try {
            const data = bytes.toString('base64');
            const result = video(item) ? await engine.output(data, signal)
                : await engine.input('data:image/png;base64,' + data, item.prompt!, signal);
            signal.throwIfAborted();
            const elapsedMs = Math.max(1, Math.ceil(performance.now() - start));
            const checked = 'uniqueFramesChecked' in result ? result.uniqueFramesChecked : 1;
            if (observations.length !== checked || elapsedMs >= 25_000) throw new Error('Incomplete observation');
            const evidence = assessmentEvidence(result.decision, observations);
            cases.push({ ...binding, ...result, ...evidence, elapsedMs, outcome: 'success' });
        } catch {
            cases.push({ ...binding, outcome: 'technical_failure', elapsedMs: Math.ceil(performance.now() - start) });
            break;
        }
    }
    const report = { purpose: 'moderation-qualification', policyVersion: POLICY_VERSION, modelVersion: version,
        manifestSha256: corpus.manifestSha256, completedAt: new Date().toISOString(), cases, sufficientForQualification: true };
    const encode = () => Buffer.from(JSON.stringify(report, null, 2));
    const evidence = cases.length === corpus.cases.length ? qualificationEvidence(encode(), version) : undefined;
    report.sufficientForQualification = Boolean(evidence);
    return { report: encode(), evidence };
}
