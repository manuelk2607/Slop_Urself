import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const side = 192;
const frames = 121;
const frameBytes = side * side * 3;

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** Image-space diagnostics for the approved yellow-ball fixture. Movement
 * can include camera motion. The result is not used to approve playback. */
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

    const x: number[] = [], y: number[] = [], diameters: number[] = [];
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
        diameters.push(2 * Math.sqrt(count / Math.PI));
    }

    const span = (positions: number[]) => positions.length < 115 ? null
        : Math.round(10_000 * (Math.max(...positions) - Math.min(...positions)) / side) / 100;
    const track = { trackedFrames: x.length, horizontalPercent: span(x), verticalPercent: span(y) };
    if (y.length !== frames) return { ...track, hopHeightsInBallDiameters: null, settledAtEnd: null };

    const diameter = median(diameters);
    const ground = median(y.slice(0, 7));
    const elevation = y.map((_, i) => (ground - median(y.slice(Math.max(0, i - 2), i + 3))) / diameter);
    // Measure a hop only after an excursion clearly leaves the floor and returns.
    const hopHeightsInBallDiameters: number[] = [];
    let peak = 0;
    for (const height of elevation) {
        if (height >= 0.25) peak = Math.max(peak, height);
        if (peak && Math.abs(height) <= 0.12) {
            hopHeightsInBallDiameters.push(Math.round(peak * 100) / 100);
            peak = 0;
        }
    }
    const end = elevation.slice(-12);
    const settledAtEnd = end.every(height => Math.abs(height) <= 0.12)
        && Math.max(...end) - Math.min(...end) <= 0.07;
    return { ...track, hopHeightsInBallDiameters, settledAtEnd };
}
