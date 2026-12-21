import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const side = 192;
const frames = 121;
const frameBytes = side * side * 3;

/** Diagnostic for the approved square clip with a yellow ball. The span
 * includes camera motion and is never an approval or a prompt-match verdict. */
export async function measureFixtureBall(path: string, signal?: AbortSignal) {
    const { stdout, stderr } = await execute('ffmpeg', [
        '-nostdin', '-v', 'error', '-xerror', '-err_detect', 'explode',
        '-protocol_whitelist', 'file,pipe', '-max_alloc', '33554432',
        '-threads', '1', '-max_pixels', '1048576', '-f', 'mov', '-enable_drefs', '0',
        '-i', path, '-map', '0:v:0', '-fps_mode', 'passthrough',
        '-vf', `scale=${side}:${side}:force_original_aspect_ratio=decrease:flags=area`, '-frames:v', String(frames + 1),
        '-pix_fmt', 'rgb24', '-threads', '1', '-f', 'rawvideo', '-'
    ], { encoding: 'buffer', timeout: 12_000, signal, maxBuffer: (frames + 1) * frameBytes });
    if (stderr.length || stdout.length !== frames * frameBytes) throw Error('Incomplete ball fixture decode');

    const x: number[] = [], y: number[] = [];
    for (let frame = 0; frame < stdout.length; frame += frameBytes) {
        let count = 0, sumX = 0, sumY = 0;
        for (let pixel = 0; pixel < frameBytes; pixel += 3) {
            const red = stdout[frame + pixel], green = stdout[frame + pixel + 1], blue = stdout[frame + pixel + 2];
            if (red < 160 || green < 130 || red - blue < 52 || green - blue < 32 || Math.abs(red - green) > 68) continue;
            count++;
            sumX += (pixel / 3) % side;
            sumY += Math.floor(pixel / 3 / side);
        }
        if (count < 30) continue;
        x.push(sumX / count);
        y.push(sumY / count);
    }

    const span = (positions: number[]) => positions.length < 115 ? null
        : Math.round(10_000 * (Math.max(...positions) - Math.min(...positions)) / side) / 100;
    return { trackedFrames: x.length, horizontalPercent: span(x), verticalPercent: span(y) };
}
