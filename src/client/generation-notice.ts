import type { GenerationStage, GenerationView } from '../shared/generation';
import { copy, t, type Key } from './language';

const stageMessages: Record<GenerationStage, Key> = {
    moderation: 'moderation', preparing: 'preparing', queue: 'queue', inference: 'inference',
    result: 'result', archive: 'archive', validationReview: 'validationReview', retry: 'retry',
};

export function generationNotice(target: HTMLElement, clock: HTMLElement) {
    let current: GenerationView | undefined, timer: number | undefined;
    let serverTime = 0, receivedAt = 0;
    const render = () => {
        if (!current) return;
        const seconds = Math.max(0, Math.floor((serverTime + performance.now() - receivedAt - current.startedAt) / 1000));
        clock.textContent = t('elapsed', Math.floor(seconds / 60), String(seconds % 60).padStart(2, '0'));
    };
    return {
        get id() { return current?.id; },
        update(value: GenerationView | undefined, time: number) {
            if (!value || typeof value.id !== 'string' || !Number.isFinite(value.startedAt) || !Number.isFinite(time)) return;
            copy(target, () => {
                const stage = value.stage;
                const message = t(Object.hasOwn(stageMessages, stage) ? stageMessages[stage] : 'generationCheck');
                return stage === 'retry' || stage === 'archive' ? message + ' ' + t('generationReuse') : message;
            });
            current = value; serverTime = time; receivedAt = performance.now(); render();
            timer ??= window.setInterval(render, 1000);
        },
        stop() { window.clearInterval(timer); timer = undefined; current = undefined; clock.textContent = ''; }
    };
}
