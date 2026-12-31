import { readFile, realpath, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { measureReviewed, reviewedCorpus } from './reviewed.js';
import type { Assessment } from './policy.js';
import { runtimeVersion } from './version.js';

let stage = 'manifest';
try {
    const [, , path, extra] = process.argv;
    if (!path || extra) throw new Error();
    const root = await realpath(path);
    const corpus = await reviewedCorpus(root);
    stage = 'local-model';
    delete process.env.HF_TOKEN;
    delete process.env.HF_ACCESS_TOKEN;
    const { env } = await import('@huggingface/transformers');
    env.allowRemoteModels = false;
    const { createEngine } = await import('./engine.js');
    const lock = JSON.parse(await readFile('model-lock.json', 'utf8'));
    const version = await runtimeVersion(lock);
    const observations: Assessment[] = [];
    const engine = await createEngine(lock, undefined, result => observations.push(result));
    stage = 'measure';
    const { report, evidence } = await measureReviewed(root, corpus, version, engine, observations);
    stage = 'new-report-file';
    await writeFile(join(root, 'qualification-report.json'), report, { flag: 'wx', mode: 0o600 });
    console.info(JSON.stringify({ sufficientForQualification: Boolean(evidence), qualified: false, evidence }));
    if (!evidence) process.exitCode = 1;
} catch {
    console.error(JSON.stringify({ qualified: false, failureStage: stage }));
    process.exitCode = 1;
}
