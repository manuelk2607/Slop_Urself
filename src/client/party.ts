import { copy, number, t } from './language';
import { createElement, SkipForward } from 'lucide';
import type { GameOptions } from '../game/options';

export interface PartySnapshot {
    hostId: string; gameState: string; phaseKey?: string; phaseDeadline?: number; serverTime?: number; options?: GameOptions;
    archiveResults?: { id: string; creatorName: string; points: number; votes: number; prompt: string }[];
}
export function partyControls(playerId: () => string, emit: (payload: Record<string, unknown>) => void) {
    const bar = document.getElementById('phaseToolbar')!, countdown = document.getElementById('phaseCountdown')!;
    const close = document.getElementById('closePhaseButton') as HTMLButtonElement;
    close.prepend(createElement(SkipForward, { width: 18, height: 18, 'aria-hidden': 'true' }));
    let snapshot: PartySnapshot | undefined, clockOffset = 0;
    close.addEventListener('click', () => {
        if (snapshot && confirm(t("confirmEndPhase"))) emit({ phaseKey: snapshot.phaseKey });
    });
    function tick() {
        copy(countdown, () => snapshot?.phaseDeadline ? t("timeLeft", Math.max(0, Math.ceil((snapshot.phaseDeadline - Date.now() - clockOffset) / 1000))) : '');
    }
    window.setInterval(tick, 250);
    return {
        clear() { snapshot = undefined; bar.hidden = true; },
        render(data: PartySnapshot) {
            snapshot = data; clockOffset = (data.serverTime || Date.now()) - Date.now();
            close.hidden = data.hostId !== playerId() || !['IDLE', 'VOTING', 'GUESS_REVIEW'].includes(data.gameState);
            bar.hidden = close.hidden && !data.phaseDeadline; tick();
            const list = document.getElementById('archiveRanking')!;
            list.hidden = !data.archiveResults?.length || data.gameState !== 'GAME_OVER'; list.replaceChildren();
            if (!list.hidden) for (const clip of [...data.archiveResults!].sort((a, b) => b.points / (b.votes || 1) - a.points / (a.votes || 1))) {
                const li = document.createElement('li'); li.className = 'score-item';
                copy(li, () => t(clip.votes === 1 ? 'archiveRatingOne' : 'archiveRating', clip.creatorName, clip.prompt,
                    clip.votes ? number(clip.points / clip.votes, { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '0', clip.votes)); list.append(li);
            }
        }
    };
}
