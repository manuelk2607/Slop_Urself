export {};
// The browser test advances each stage after it has verified the current one.
import type { AiProgress } from '../../src/shared/generation';
function waitForTestStep(step: string) {
    return new Promise<void>(resolve => {
        const receive = (message: unknown) => {
            if (message !== step) return;
            process.off('message', receive);
            resolve();
        };
        process.on('message', receive);
    });
}
let calls = 0;
require('../../dist/ai/generation.js').generateAiVideo = async (_image: string, _prompt: string, _config: unknown, progress: AiProgress) => {
    if (++calls !== 1) throw new Error('Reload must not submit another video');
    progress('fixture queue', 'queue');
    await waitForTestStep('begin-inference');
    progress('fixture inference', 'inference');
    await waitForTestStep('finish-inference');
    return '/assets/mock-video.mp4';
};
require('../../dist/server/node.js');
