import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {inspectVideo} from '../src/media.js';
import {createManagedEngine} from '../src/managed.js';
import {GEMINI_MODEL} from '../src/gemini.js';
test('bounded concurrent batches inspect every unique native frame, propagate risk and never approve partial work',async()=>{
    const root=await mkdtemp(join(tmpdir(),'moderation-batch-'));
    try{
        const path=join(root,'safe.mp4');await promisify(execFile)('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i','testsrc2=s=640x360:r=16:d=5.0625','-frames:v','81','-c:v','libx264','-pix_fmt','yuv420p',path]);
        const video=(await readFile(path)).toString('base64');let inFlight=0,max=0,batches=0;
        const seen=new Set<string>();
        const r=await inspectVideo(video,async()=>{throw new Error('Must use batch protocol');},undefined,async frames=>{
            assert.ok(frames.length>=1&&frames.length<=8);inFlight++;max=Math.max(max,inFlight);const index=batches++;
            for(const frame of frames){const hash=createHash('sha256').update(frame).digest('hex');assert.equal(seen.has(hash),false);seen.add(hash);}
            await new Promise(resolve=>setTimeout(resolve,5));inFlight--;return index===4?'block':'allow';});
        assert.equal(r.decision,'block');assert.equal(r.frameCount,81);assert.equal(r.framesChecked,81);assert.equal(r.uniqueFramesChecked,seen.size);
        assert.ok(seen.size>=80);assert.ok(max<=2);assert.equal(inFlight,0);
        let calls=0;
        await assert.rejects(inspectVideo(video,async()=> 'allow',undefined,async()=>{calls++;throw new Error('provider unavailable');}),/provider unavailable/);
        assert.ok(calls<=2);
        const abort=new AbortController();await assert.rejects(inspectVideo(video,async()=> 'allow',abort.signal,async()=>{abort.abort();return 'allow';}));
    }finally{await rm(root,{recursive:true,force:true});}
});

test('managed video allows time for native batches and still rejects a missing frame verdict', async t => {
    const timeout = AbortSignal.timeout.bind(AbortSignal);
    const deadlines: number[] = [];
    t.mock.method(AbortSignal, 'timeout', (ms: number) => { deadlines.push(ms); return timeout(ms); });
    const directory = await mkdtemp(join(tmpdir(), 'moderation-frame-verdicts-'));
    try {
        const path = join(directory, 'safe.mp4');
        await promisify(execFile)('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=320x240:r=16:d=5.0625',
            '-frames:v', '81', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path]);
        const video = (await readFile(path)).toString('base64');
        let omitLast = false;
        const engine = createManagedEngine({
            screening: 'gemini-only', geminiKey: 'fixture-not-a-real-key', geminiFreeProjectConfirmed: true,
            contextAuthorized: false, maxRequests: 4,
            fetcher: async (_url, init) => {
                const payload = JSON.parse(String(init?.body));
                const parts = payload.contents[0].parts as { inlineData?: unknown }[];
                const frames = parts.filter(part => part.inlineData).length;
                assert.equal(payload.generationConfig.responseJsonSchema.minItems, frames);
                assert.equal(payload.generationConfig.responseJsonSchema.maxItems, frames);
                const verdicts = Array.from({ length: omitLast ? frames - 1 : frames }, (_, index) => [index + 1, 'allow']);
                return Response.json({ modelVersion: GEMINI_MODEL, candidates: [
                    { finishReason: 'STOP', content: { role: 'model', parts: [{ text: JSON.stringify(verdicts) }] } }
                ] });
            }
        });
        const complete = await engine.output(video);
        assert.equal(complete.decision, 'allow');
        assert.equal(complete.uniqueFramesChecked, 81);
        assert.deepEqual(deadlines, [45_000, 45_000]);
        omitLast = true;
        await assert.rejects(engine.output(video), /gemini_frame_coverage/);
    } finally {
        await rm(directory, { recursive: true, force: true });
    }
});

test('only an unavailable Gemini video batch retries once within the same request budget', async () => {
    const { stdout } = await promisify(execFile)('ffmpeg', ['-nostdin', '-v', 'error', '-f', 'lavfi', '-i',
        'color=yellow:s=320x240:r=16:d=5.0625', '-frames:v', '81', '-c:v', 'libx264', '-pix_fmt', 'yuv420p',
        '-movflags', 'frag_keyframe+empty_moov', '-f', 'mp4', 'pipe:1'], { encoding: 'buffer' });
    const video = stdout.toString('base64');
    for (const [status, budget, recover, expectedCalls] of [
        [503, 2, true, 2], [503, 3, false, 2], [503, 1, false, 1], [429, 3, false, 1]
    ] as const) {
        const sent: string[] = [];
        let reserved = 0;
        const engine = createManagedEngine({
            screening: 'gemini-only', geminiKey: 'fixture', geminiFreeProjectConfirmed: true,
            contextAuthorized: false, maxRequests: budget, reserveRequest: () => { reserved++; },
            fetcher: async (_url, init) => {
                sent.push(String(init?.body));
                if (!recover || sent.length === 1) return new Response(null, { status });
                const count = JSON.parse(sent[0]).generationConfig.responseJsonSchema.minItems;
                const text = JSON.stringify(Array.from({ length: count }, (_, i) => [i + 1, 'allow']));
                return Response.json({ modelVersion: GEMINI_MODEL, candidates: [
                    { finishReason: 'STOP', content: { role: 'model', parts: [{ text }] } }
                ] });
            }
        });
        if (recover) {
            const result = await engine.output(video);
            assert.equal(result.framesChecked, 81);
            assert.equal(result.decision, 'allow');
        } else await assert.rejects(engine.output(video), /provider_unavailable|request_budget_exhausted/);
        assert.equal(reserved, expectedCalls);
        assert.equal(sent.length, expectedCalls);
        assert.equal(new Set(sent).size, 1);
    }
});
