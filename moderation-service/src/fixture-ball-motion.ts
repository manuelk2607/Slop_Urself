import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const side = 192;
const frames = 121;
const frameBytes = side * side * 3;

const median = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const span = (positions: number[]) => positions.length < 115 ? null
    : Math.round(10_000 * (Math.max(...positions) - Math.min(...positions)) / side) / 100;

function hops(y: number[], diameters: number[]) {
    if (y.length !== frames) return { hopHeightsInBallDiameters: null, settledAtEnd: null };
    const diameter = median(diameters);
    const ground = median(y.slice(0, 7));
    const elevation = y.map((_, i) => (ground - median(y.slice(Math.max(0, i - 2), i + 3))) / diameter);
    // Count only an excursion that clearly leaves the floor and returns.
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
    return { hopHeightsInBallDiameters, settledAtEnd };
}

// The reviewed floor image has a horizontal wall-floor seam in the middle
// third. The two bands omit the ball and shadow. If the seam cannot be
// corroborated on both sides, the floor-relative diagnostic is inconclusive.
function floorSeam(frame: Uint8Array) {
    const scan = (left: number, right: number) => {
        const mean = (row: number) => {
            let sum = 0;
            for (let x = left; x < right; x++) {
                const pixel = (row * side + x) * 3;
                sum += frame[pixel] + frame[pixel + 1] + frame[pixel + 2];
            }
            return sum / ((right - left) * 3);
        };
        let row = 0, contrast = 0;
        for (let y = 93; y <= 140; y++) {
            const change = mean(y + 2) - mean(y - 2);
            if (Math.abs(change) > Math.abs(contrast)) { contrast = change; row = y; }
        }
        return { row, contrast };
    };
    const left = scan(12, 46), right = scan(146, 180);
    if (Math.abs(left.contrast) < 3 || Math.abs(right.contrast) < 3
        || Math.sign(left.contrast) !== Math.sign(right.contrast) || Math.abs(left.row - right.row) > 4) return;
    return (left.row + right.row) / 2;
}

/** Motion diagnostics for the approved yellow-ball fixture. The optional
 * floor reference is specific to the reviewed floor image. Neither diagnostic
 * is used to approve playback or change the moderation decision. */
export async function measureFixtureBall(path: string, signal?: AbortSignal, floorReference = false) {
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
    const floorRows: number[] = [], relative: number[] = [];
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
        if (floorReference) {
            const row = floorSeam(stdout.subarray(frame, frame + frameBytes));
            if (row !== undefined) { floorRows.push(row); relative.push(sumY / count - row); }
        }
    }

    const track = { trackedFrames: x.length, horizontalPercent: span(x), verticalPercent: span(y), ...hops(y, diameters) };
    if (!floorReference) return track;
    return { ...track, floorRelative: { trackedFrames: relative.length, verticalPercent: span(relative),
        backgroundVerticalPercent: span(floorRows), ...hops(relative, diameters) } };
}
