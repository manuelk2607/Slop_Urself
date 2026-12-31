import { copy, count, date, label, number, systemText, t } from './language';
import type { PlayerStats, StatsOverview, VideoStats, RoomStats, VideoCreator } from '../database/types';
import { videoPlayback } from './video';
import { reportVideoButton } from './content-reports';
import { ranked } from '../shared/ranking';
import { historySelection, type HistoryKind } from './history-selection';
import { createElement, Download, VideoOff } from 'lucide';

interface StatisticsElements {
    statsOverview: HTMLDivElement;
    statsList: HTMLUListElement;
    statsNotice: HTMLParagraphElement;
    videoStatsList: HTMLUListElement;
    videoStatsNotice: HTMLParagraphElement;
    roomStatsList: HTMLUListElement;
    roomStatsNotice: HTMLElement;
    playerFilter: HTMLSelectElement;
    selectCreator(id: string): void;
    deleteItems(urls: string[], kind: HistoryKind): Promise<string[]>;
}
export function statisticsView({ statsOverview, statsList, statsNotice, videoStatsList, videoStatsNotice,
    roomStatsList, roomStatsNotice, playerFilter, selectCreator, deleteItems }: StatisticsElements) {
    const videoSelection = historySelection({ kind: 'videos', list: videoStatsList,
        remove: urls => deleteItems(urls, 'videos'),
        confirmation: size => count(size, 'confirmDeleteOneVideo', 'confirmDeleteVideos') });
    const roomSelection = historySelection({ kind: 'rooms', list: roomStatsList,
        remove: urls => deleteItems(urls, 'rooms'),
        confirmation: size => count(size, 'confirmDeleteOneRoom', 'confirmDeleteRooms') });
    const videoUrl = (video: VideoStats) => `/api/stats/videos/${video.id}`;
    function resetEditing() { videoSelection.reset(); roomSelection.reset(); }
    function renderStatsOverview(overview: StatsOverview) {
        statsOverview.innerHTML = '';

        const items = [
            { key: 'games', value: overview.gamesPlayed },
            { key: 'completed', value: overview.completedGames },
            { key: 'videosCreated', value: overview.roundsPlayed },
            { key: 'votes', value: overview.votesCast },
            { key: 'videos', value: overview.videosArchived },
            { key: 'highestScore', value: overview.highestScore }
        ] as const;

        items.forEach(item => {
            const card = document.createElement('div');
            card.className = 'stat-card';

            const value = document.createElement('strong');
            copy(value, () => Number.isFinite(item.value) ? number(item.value) : '–');

            const caption = document.createElement('span');
            label(caption, item.key);

            card.append(value, caption);
            statsOverview.appendChild(card);
        });
    }

    function renderStats(players: PlayerStats[], creators: VideoCreator[] = []) {
        statsList.innerHTML = '';
        const selected = playerFilter.value;
        const selectedName = playerFilter.selectedOptions[0]?.textContent || t("unknown");
        const all = new Option('', '');
        label(all, 'allPlayers');
        playerFilter.replaceChildren(all);
        const choices = new Map(players.map(player => [player.id || `legacy:${player.name.toLowerCase()}`, player.name]));
        creators.forEach(creator => choices.set(creator.id, creator.name));
        if (selected && !choices.has(selected)) choices.set(selected, selectedName);
        choices.forEach((name, id) => playerFilter.add(new Option(name, id)));
        playerFilter.value = selected;

        if (players.length === 0) {
            copy(statsNotice, () => t("noRoundsYet"));
            return;
        }

        copy(statsNotice, () => t("allTimeScore"));
        ranked(players, player => player.totalScore).forEach(({ item: player, rank }) => {
            const li = document.createElement('li');
            li.className = `score-item ${rank === 1 ? 'leader' : ''}`;

            const playerInfo = document.createElement('div');
            playerInfo.className = 'player-info';

            const rankBadge = document.createElement('span');
            rankBadge.className = 'rank-badge';
            rankBadge.innerText = `#${rank}`;

            const name = document.createElement('button');
            name.type = 'button';
            name.className = 'player-name player-video-filter';
            copy(name, () => t("viewPlayerVideos", player.name), 'title');
            name.innerText = player.name;
            name.addEventListener('click', () => selectCreator(player.id || `legacy:${player.name.toLowerCase()}`));

            const details = document.createElement('span');
            playerInfo.classList.add('stats-player-info');
            details.className = 'stat-details';
            copy(details, () => [
                count(player.gamesPlayed, 'gameCountOne', 'gameCountMany'),
                count(player.wins, 'winCountOne', 'winCountMany'),
                count(player.roundsCreated, 'videoCountOne', 'videoCountMany'),
                t('averages', player.averageReceivedPoints, player.averageVoteGiven),
                player.guessPoints ? t('guessPoints', player.guessPoints) : '',
            ].filter(Boolean).join(' · '));

            const score = document.createElement('span');
            score.className = 'score-badge';
            copy(score, () => t("pointShort", player.totalScore));

            playerInfo.append(rankBadge, name, details);
            li.append(playerInfo, score);
            statsList.appendChild(li);
        });
    }

    function renderVideoStats(videos: VideoStats[], videoStorageMode: string, append = false) {
        if (!append) videoStatsList.innerHTML = '';

        if (videos.length === 0 && !append) {
            copy(videoStatsNotice, () => playerFilter.value ? t("noVideosForPlayer") : t("noVideosYet"));
            videoSelection.update();
            return;
        }

        copy(videoStatsNotice, () => videoStorageMode === 'url'
            ? t("videoLinkExpiry")
            : t("savedVideos"));

        videos.forEach(video => {
            const li = document.createElement('li');
            li.className = 'video-stat-item';

            const videoElement = document.createElement('video');
            videoElement.controls = true;
            videoElement.preload = 'none';
            videoElement.playsInline = true;
            const notice = document.createElement('small');
            notice.className = 'error-msg';
            notice.setAttribute('role', 'alert');
            const retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'btn-muted';
            copy(retry, () => t("retryVideo"));
            const media = document.createElement('div');
            media.className = 'video-stat-media';
            if (video.evictedAt) {
                media.classList.add('video-unavailable');
                const status = document.createElement('span');
                copy(status, () => t("evicted"));
                copy(media, () => t("evictedTitle"), 'title');
                media.append(createElement(VideoOff, { 'aria-hidden': 'true' }), status);
            } else {
                const playback = videoPlayback({ video: videoElement, notice, retry });
                playback.load(video.videoUrl);
                media.append(videoElement, notice, retry);
            }

            const meta = document.createElement('div');
            meta.className = 'video-stat-meta';

            const title = document.createElement('strong');
            copy(title, () => `${video.creatorName} · ${t(video.roomDeleted ? 'deletedRoom' : 'room')} ${video.roomCode} · ${t('videoNumber', video.roundNumber)}`);

            const prompt = document.createElement('span');
            prompt.innerText = video.prompt;

            const points = document.createElement('small');
            copy(points, () => count(video.roundPoints, 'pointLabel', 'pointsLabel') + ' · ' + date(video.createdAt));

            const selection = videoSelection.checkbox(videoUrl(video), () => t('selectVideo', video.roundNumber, video.creatorName, video.roomCode));
            meta.append(title, prompt, points, selection);
            if (video.videoUrl.startsWith('/api/videos/')) meta.append(reportVideoButton(video.videoUrl));
            if (video.taskText) { const task = document.createElement('small'); const text = video.taskText; copy(task, () => t('taskLabel', systemText(text))); meta.append(task); }
            if (!video.evictedAt && /^(\/api\/videos\/videos\/\d{13}-[a-z0-9-]+\.mp4|\/assets\/[a-z0-9-]+\.mp4)$/.test(video.videoUrl)) {
                const download = document.createElement('a');
                download.className = 'video-download';
                download.href = video.videoUrl + (video.videoUrl.startsWith('/api/videos/') ? '?download=1' : '');
                download.download = `slopurself-${video.roomCode}-${video.roundNumber}.mp4`;
                copy(download, () => t("downloadVideo"), 'title');
                copy(download, () => t('downloadNamedVideo', video.roundNumber, video.creatorName), 'aria-label');
                download.append(createElement(Download, { 'aria-hidden': 'true', width: 20, height: 20 }));
                meta.append(download);
            }
            li.append(media, meta);
            videoStatsList.appendChild(li);
        });
        videoSelection.update();
    }
    function renderRooms(rooms: RoomStats[], append = false) {
        if (!append) roomStatsList.replaceChildren();
        if (!append) copy(roomStatsNotice, () => rooms.length ? '' : t("noRoomsYet"));
        rooms.forEach(room => {
            const li = document.createElement('li');
            li.className = 'score-item room-stat-item';
            const meta = document.createElement('div');
            meta.className = 'video-stat-meta';
            const title = document.createElement('strong');
            copy(title, () => t('room') + ' ' + room.code);
            const detail = document.createElement('small');
            copy(detail, () => [
                count(room.playerCount, 'playerCountOne', 'playerCountMany'),
                count(room.videoCount, 'videoCountOne', 'videoCountMany'),
                count(room.totalPoints, 'pointLabel', 'pointsLabel'), date(room.createdAt),
            ].join(' · '));
            const result = document.createElement('small');
            copy(result, () => room.status === 'GAME_OVER' ? t('completed') + (room.winnerName ? ' · ' + t('namedWinner', room.winnerName) : '')
                : room.status === 'LOBBY' ? t("unfinished") : t("matchStarted"));
            meta.append(title, detail, result);
            li.append(meta, roomSelection.checkbox(`/api/stats/rooms/${room.code}`, () => t('selectRoom', room.code)));
            roomStatsList.append(li);
        });
        roomSelection.update();
    }
    return { renderStatsOverview, renderStats, renderVideoStats, renderRooms, resetEditing };
}
