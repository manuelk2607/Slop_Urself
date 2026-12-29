import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { build } from 'esbuild';
import { FLOOR_BALL, FLOOR_BALL_FILE_SHA256 } from '../src/security/live-validation';

function validationFixture(path: string | undefined) {
    if (!path) return null;
    const png = readFileSync(path);
    if (png.length > 64 * 1024 || createHash('sha256').update(png).digest('hex') !== FLOOR_BALL_FILE_SHA256) {
        throw new Error('Expected the exact reviewed synthetic floor-ball PNG');
    }
    return { png: png.toString('base64'), prompt: FLOOR_BALL.prompt };
}


async function main() {
    const fixturePath = process.env.SLOP_WAN_TEST_FLOOR_BALL_PNG;
    if (Boolean(fixturePath) !== process.argv.includes('--reviewed-floor-ball-test-build')) {
        throw new Error('The reviewed floor-ball test build requires both the explicit flag and exact fixture path');
    }
    const fixture = validationFixture(fixturePath);
    rmSync('dist', { recursive: true, force: true });
    for (const config of ['tsconfig.json', 'cloudflare/tsconfig.json']) {
        const result = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '--project', config], { stdio: 'inherit' });
        if (result.error) throw result.error;
        if (result.status !== 0) process.exit(result.status ?? 1);
    }
    await build({ entryPoints: { script: 'src/client/app.ts', startup: 'src/client/startup.ts' },
        bundle: true, minify: true, platform: 'browser', format: 'iife', outdir: 'public',
        define: { __SLOP_WAN_TEST_FLOOR_BALL__: JSON.stringify(fixture) } });
    await build({ entryPoints: ['src/client/worlds-account.ts'], bundle: true, minify: true, platform: 'browser', format: 'iife', outfile: 'public/assets/worlds-account.js' });
    for (const [source, target] of [
        ['public/favicon.ico', 'public/assets/slopurself-favicon-v4.ico'],
        ['public/assets/favicon-32.png', 'public/assets/slopurself-favicon-v4.png'],
        ['public/apple-touch-icon.png', 'public/assets/slopurself-touch-v4.png']
    ]) cpSync(source, target);
    mkdirSync('cloudflare/public', { recursive: true });
    for (const entry of readdirSync('cloudflare/public')) {
        if (entry !== 'README.md') rmSync(`cloudflare/public/${entry}`, { recursive: true, force: true });
    }
    cpSync('public', 'cloudflare/public', { recursive: true });
    cpSync('public/apple-touch-icon.png', 'cloudflare/public/apple-touch-icon-precomposed.png');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
