import { initializeAccount, refreshAccount } from './auth';
import { installFloorBallFixture } from './validation-fixture';
import { roomInvitation } from './room-invitation';
import { copy, count, initializeLanguage, label, number, systemText, t } from './language';
import { ranked } from '../shared/ranking';
import { huggingFaceConnection } from './huggingface';
import { createRealtimeClient, type SocketPayload } from './realtime';
import { statisticsView } from './statistics';
import type { HistoryKind } from './history-selection';
import { historyUndo } from './history-undo';
import { videoPlayback } from './video';
import { showVideoReport } from './content-reports';
import { archivedVideoPath } from '../security/reports';
import { generationNotice } from './generation-notice';
import { promptDrafts } from './prompt-drafts';
import { promptPreview } from './prompt-preview';
import type { GenerationView } from '../shared/generation';
import { accountManagement } from './accounts';
import { prepareImage } from './images';
import { gameVariants, type VariantSnapshot } from './variants';
import { partyControls, type PartySnapshot } from './party';
import { gameOptions } from '../game/options';
import type { QuotaCapacity } from '../ai/quota';
import type { PlayerStats, StatsOverview, VideoStats, RoomStats, VideoCreator } from '../database/types';
import type { HistoryPage } from '../database/pagination';

initializeLanguage();
const socket = createRealtimeClient(() => currentRoomId);
const accounts = accountManagement();
const hfConnection = huggingFaceConnection();
const party = partyControls(() => currentPlayerId, payload => socket.emit('closePhase', { ...payload, roomId: currentRoomId }));
const variants = gameVariants(() => currentRoomId, () => currentPlayerId,
    (event, payload) => socket.emit(event, { ...payload, roomId: currentRoomId }));
const undoVideos = historyUndo(() => loadStatistics(false, true));

// Header
const gameHeader = document.getElementById('gameHeader') as HTMLElement;
const displayRoomCode = document.getElementById('displayRoomCode') as HTMLElement;
const playerCount = document.getElementById('playerCount') as HTMLElement;
const roundCounter = document.getElementById('roundCounter') as HTMLElement;
const turnInfo = document.getElementById('turnInfo') as HTMLElement;
const turnCounter = document.getElementById('turnCounter') as HTMLElement;
const copyRoomCodeButton = document.getElementById('copyRoomCodeButton') as HTMLButtonElement;
const leaveRoomButton = document.getElementById('leaveRoomButton') as HTMLButtonElement;
const roomNotice = document.getElementById('roomNotice') as HTMLParagraphElement;

// Screens
const screenLobby = document.getElementById('screenLobby') as HTMLElement;
const screenStats = document.getElementById('screenStats') as HTMLElement;
const screenRoomLobby = document.getElementById('screenRoomLobby') as HTMLElement;
const screenCreate = document.getElementById('screenCreate') as HTMLElement;
const screenVoting = document.getElementById('screenVoting') as HTMLElement;
const screenResult = document.getElementById('screenResult') as HTMLElement;
const screenGameOver = document.getElementById('screenGameOver') as HTMLElement;

// Lobby-Elemente
const usernameInput = document.getElementById('usernameInput') as HTMLInputElement;
const roomRoundCountInput = document.getElementById('roomRoundCountInput') as HTMLInputElement;
let editingRoundCount = false;
const roomRoundLimitHint = document.getElementById('roomRoundLimitHint') as HTMLElement;
const createRoomButton = document.getElementById('createRoomButton') as HTMLButtonElement;
const joinRoomButton = document.getElementById('joinRoomButton') as HTMLButtonElement;
const statsButton = document.getElementById('statsButton') as HTMLButtonElement;
const backToLobbyButton = document.getElementById('backToLobbyButton') as HTMLButtonElement;
const roomCodeInput = document.getElementById('roomCodeInput') as HTMLInputElement;
const lobbyError = document.getElementById('lobbyError') as HTMLParagraphElement;
const statsNotice = document.getElementById('statsNotice') as HTMLParagraphElement;
const statsOverview = document.getElementById('statsOverview') as HTMLDivElement;
const statsList = document.getElementById('statsList') as HTMLUListElement;
const videoStatsNotice = document.getElementById('videoStatsNotice') as HTMLParagraphElement;
const videoStatsList = document.getElementById('videoStatsList') as HTMLUListElement;
const videoPlayerFilter = document.getElementById('videoPlayerFilter') as HTMLSelectElement;
const statsActionNotice = document.getElementById('statsActionNotice')!;
const roomStatsList = document.getElementById('roomStatsList') as HTMLUListElement;
const moreVideosButton = document.getElementById('moreVideosButton') as HTMLButtonElement;
const moreRoomsButton = document.getElementById('moreRoomsButton') as HTMLButtonElement;
let videoHistory: VideoStats[] = [], roomHistory: RoomStats[] = [];
let videoCursor: string | null = null, roomCursor: string | null = null;
let videoStorageMode = 'archive';
const historyLoading = { videos: false, rooms: false };
const { renderStatsOverview, renderStats, renderVideoStats, renderRooms, resetEditing } = statisticsView({ statsOverview, statsList, statsNotice, videoStatsList, videoStatsNotice,
    roomStatsList, roomStatsNotice: document.getElementById('roomStatsNotice')!, playerFilter: videoPlayerFilter,
    selectCreator: id => { videoPlayerFilter.value = id; void loadStatistics(true); }, deleteItems: deleteSelectedStatistics });
const hostNotice = document.getElementById('hostNotice') as HTMLParagraphElement;
const lobbyPlayerList = document.getElementById('lobbyPlayerList') as HTMLUListElement;
const startGameButton = document.getElementById('startGameButton') as HTMLButtonElement;

// Create / Wait-Elemente
const creatorControls = document.getElementById('creatorControls') as HTMLDivElement;
const waitControls = document.getElementById('waitControls') as HTMLDivElement;
const waitNoticeText = document.getElementById('waitNoticeText') as HTMLParagraphElement;
const imageInput = document.getElementById('imageInput') as HTMLInputElement;
const imagePreview = document.getElementById('imagePreview') as HTMLImageElement;
const promptInput = document.getElementById('promptInput') as HTMLInputElement;
const updatePromptPreview = promptPreview(promptInput);
const drafts = promptDrafts(() => sessionStorage);
let draftScope = '';
promptInput.addEventListener('input', () => { if (draftScope) drafts.save(draftScope, promptInput.value); });
const uploadButton = document.getElementById('uploadButton') as HTMLButtonElement;
const customButton = document.querySelector('.custom-file-btn') as HTMLLabelElement;
const loadingSection = document.getElementById('loadingSection') as HTMLDivElement;
const loadingText = document.getElementById('loadingText') as HTMLParagraphElement;
const generationClock = generationNotice(loadingText, document.getElementById('loadingElapsed')!);

// Voting-Elemente
const authorNotice = document.getElementById('authorNotice') as HTMLParagraphElement;
const votingVideoPlayer = document.getElementById('votingVideoPlayer') as HTMLVideoElement;
const reportVotingVideoButton = document.getElementById('reportVotingVideoButton') as HTMLButtonElement;
reportVotingVideoButton.addEventListener('click', () => {
    const url = votingVideoPlayer.getAttribute('src');
    if (!archivedVideoPath(url)) return;
    votingVideoPlayer.pause();
    showVideoReport(url);
});
const finishPreviewButton = document.getElementById('finishPreviewButton') as HTMLButtonElement;
const votingPlayback = videoPlayback({ video: votingVideoPlayer,
    notice: document.getElementById('videoPlaybackNotice')!, retry: document.getElementById('retryVideoButton') as HTMLButtonElement });
const votingActionBox = document.getElementById('votingActionBox') as HTMLDivElement;
const votingWaitingBox = document.getElementById('votingWaitingBox') as HTMLDivElement;
const votingStatusText = document.getElementById('votingStatusText') as HTMLParagraphElement;
const voteButtons = document.querySelectorAll('.voteBtn') as NodeListOf<HTMLButtonElement>;

// Result-Elemente
const resultAuthorName = document.getElementById('resultAuthorName') as HTMLElement;
const resultPointsSummary = document.getElementById('resultPointsSummary') as HTMLParagraphElement;
const scoreList = document.getElementById('scoreList') as HTMLUListElement;
const nextRoundButton = document.getElementById('nextRoundButton') as HTMLButtonElement;
const winnerName = document.getElementById('winnerName') as HTMLElement;
const finalScoreList = document.getElementById('finalScoreList') as HTMLUListElement;
const restartButton = document.getElementById('restartButton') as HTMLButtonElement;
const extendGameButton = document.getElementById('extendGameButton') as HTMLButtonElement;
const extensionQuotaHint = document.getElementById('extensionQuotaHint') as HTMLElement;
interface GameOverData {
    players: { id: string; name: string; score: number; connected?: boolean }[];
    maxRounds: number;
    videoNumber?: number;
    currentRound?: number;
    extensionQuota?: QuotaCapacity;
}
let latestGameOver: GameOverData | undefined;
let extensionPending = false;

let currentRoomId = '';
let currentHostId = '';
let currentSessionId = '';
let currentPlayerId = '';
let spectator = false;
let currentPhaseKey = '';
let lobbyActionPending = false;
let pendingRoomCreation: SocketPayload | null = null;
let noticeTimeout: number | undefined;
let nextRoundNotice = false;
let currentVideoNumber = 0;
let statisticsRequest = 0;

function createRoomCode() {
    return createSessionId().replace(/-/g, '').slice(-4).toUpperCase();
}

function isCurrentSocket(socketId: string) {
    return (currentPlayerId || socket.id) === socketId;
}

async function connectToRoom(roomId: string) {
    try {
        await socket.connectToRoom(roomId);
        return true;
    } catch (error) {
        copy(lobbyError, () => error instanceof Error ? systemText(error.message, 'connectRoomFailed') : t('connectRoomFailed'));
        return false;
    }
}

function createSessionId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function saveSession(roomId: string, sessionId: string) {
    currentRoomId = roomId;
    currentSessionId = sessionId;
    localStorage.setItem('slopurself-session', JSON.stringify({ roomId, sessionId }));
}

function clearSession(preserveStored = false) {
    drafts.clear(); draftScope = '';
    document.body.classList.remove('room-open');
    editingRoundCount = false;
    hfConnection.lock(false);
    party.clear();
    currentRoomId = '';
    currentSessionId = '';
    currentPlayerId = '';
    currentPhaseKey = '';
    socket.disconnectFromRoom();
    if (!preserveStored) localStorage.removeItem('slopurself-session');
}

// --- SCREEN SWITCHER ---
function showScreen(screenToShow: HTMLElement) {
    const changed = screenToShow.style.display !== 'block';
    document.getElementById('aboutGame')!.hidden = ![document.getElementById('screenStartup'), document.getElementById('screenAuth'), screenLobby].includes(screenToShow);
    document.body.classList.toggle('statistics-open', screenToShow === screenStats);
    if (screenToShow !== screenStats) accounts.reset();
    if (screenToShow !== screenVoting) votingVideoPlayer.pause();
    if (screenToShow !== screenCreate) generationClock.stop();
    if (screenToShow !== screenStats) videoStatsList.querySelectorAll('video').forEach(video => video.pause());
    [document.getElementById('screenStartup')!, document.getElementById('screenAuth')!, screenLobby, screenStats, screenRoomLobby, screenCreate, screenVoting, screenResult, screenGameOver].forEach(s => s.style.display = 'none');
    screenToShow.style.display = 'block';
    if (changed) {
        const heading = screenToShow.querySelector<HTMLElement>('h1, h2, h3');
        if (heading) { heading.tabIndex = -1; heading.focus({ preventScroll: true }); }
    }
}

function clearImagePreview() {
    imageInput.value = '';
    imagePreview.style.display = 'none';
    imagePreview.src = '';
    if (customButton) copy(customButton, () => t("chooseImage"));
}

function renderScoreList(target: HTMLUListElement, players: { id: string; name: string; score: number }[]) {
    target.innerHTML = '';

    ranked(players, p => p.score).forEach(({ item: p, rank }) => {
        const li = document.createElement('li');
        li.className = `score-item ${rank === 1 ? 'leader' : ''}`;

        const playerInfo = document.createElement('div');
        playerInfo.className = 'player-info';

        const rankBadge = document.createElement('span');
        rankBadge.className = 'rank-badge';
        rankBadge.innerText = `#${rank}`;

        const name = document.createElement('span');
        name.className = 'player-name';
        name.innerText = p.name;

        const score = document.createElement('span');
        score.className = 'score-badge';
        copy(score, () => t("pointShort", p.score));

        playerInfo.append(rankBadge, name);
        li.append(playerInfo, score);
        target.appendChild(li);
    });
}

function renderLobbyPlayers(players: { id: string; name: string; score: number; ready?: boolean; connected?: boolean }[]) {
    lobbyPlayerList.innerHTML = '';

    players.forEach((player, index) => {
        const li = document.createElement('li');
        li.className = 'score-item';

        const playerInfo = document.createElement('div');
        playerInfo.className = 'player-info';

        const rankBadge = document.createElement('span');
        rankBadge.className = 'rank-badge';
        rankBadge.innerText = `${index + 1}`;

        const name = document.createElement('span');
        name.className = 'player-name';
        copy(name, () => player.id === currentHostId ? t("playerHost", player.name) : player.name);

        playerInfo.append(rankBadge, name);
        li.appendChild(playerInfo);
        const status = document.createElement('small'); copy(status, () => player.connected === false ? t("playerDisconnected") : player.ready ? t("playerReady") : t("playerNotReady")); li.append(status);
        lobbyPlayerList.appendChild(li);
    });
}

function showRoomNotice(render: () => string, waitingForRound = false) {
    nextRoundNotice = waitingForRound;
    copy(roomNotice, render);
    roomNotice.style.display = 'block';

    if (noticeTimeout) window.clearTimeout(noticeTimeout);
    noticeTimeout = window.setTimeout(() => {
        roomNotice.style.display = 'none';
    }, 5000);
}




// --- LOBBY ACTIONS ---
function triggerNameError() {
    copy(lobbyError, () => t("enterName"));
    usernameInput.classList.add('input-error');
    usernameInput.focus();
}

usernameInput.addEventListener('input', () => {
    if (usernameInput.value.trim().length > 0) {
        lobbyError.innerText = '';
        usernameInput.classList.remove('input-error');
    }
});

function quotaHint(quota: QuotaCapacity, additional = false) {
    if (quota.generationBlocked) return t("generationBlocked");
    const limit = quota.aiRoundLimit;
    if (quota.quotaMode === 'archive' && quota.error) return systemText(quota.error, 'quotaUnavailable');
    if (quota.quotaMode === 'unavailable') return quota.sharedQuota === false ? t("checkHfConnections") : t("quotaUnavailable");
    return additional ? count(limit, 'quotaExtraOne', 'quotaExtraMany') : count(limit, 'quotaCurrentOne', 'quotaCurrentMany');
}

function refreshQuota() {
    if (currentRoomId && isCurrentSocket(currentHostId) && (screenRoomLobby.style.display !== 'none' || screenGameOver.style.display !== 'none')) socket.emit('refreshQuota', { roomId: currentRoomId });
}
window.setInterval(refreshQuota, 30_000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) { refreshQuota(); void refreshAccount(); } });
roomRoundCountInput.addEventListener('input', () => { editingRoundCount = true; });
roomRoundCountInput.addEventListener('change', () => {
    editingRoundCount = false;
    if (currentRoomId && !roomRoundCountInput.disabled) socket.emit('setRoundCount', { roomId: currentRoomId, rounds: Number(roomRoundCountInput.value) });
});

function setLobbyPending(pending: boolean) {
    lobbyActionPending = pending;
    createRoomButton.disabled = pending;
    joinRoomButton.disabled = pending;
    (document.getElementById('watchRoomButton') as HTMLButtonElement).disabled = pending;
}
async function requestCreateRoom() {
    if (!pendingRoomCreation) return;
    const roomId = socket.isNativeWebSocket ? createRoomCode() : '';
    if (!(await connectToRoom(roomId))) { setLobbyPending(false); return; }
    socket.emit('createRoom', { ...pendingRoomCreation, roomId });
}
createRoomButton.addEventListener('click', async () => {
    if (lobbyActionPending) return;
    if (!await hfConnection.ensurePlayer()) return;
    if (lobbyActionPending) return;
    const username = usernameInput.value.trim();
    if (!username) return triggerNameError();
    clearSession();
    pendingRoomCreation = { username, maxRounds: 1, sessionId: createSessionId() };
    clearInvitation();
    setLobbyPending(true);
    await requestCreateRoom();
});
socket.on('roomCodeConflict', () => { void requestCreateRoom(); });
async function joinRoom(role: 'player' | 'spectator') {
    if (lobbyActionPending) return;
    if (role === 'player' && !await hfConnection.ensurePlayer()) return;
    if (lobbyActionPending) return;
    const username = usernameInput.value.trim();
    const code = roomCodeInput.value.trim().toUpperCase();
    if (!username) return triggerNameError();
    if (!/^[A-Z0-9]{4}$/.test(code)) {
        copy(lobbyError, () => t("badRoomCode"));
        roomCodeInput.focus(); return;
    }
    clearSession();
    setLobbyPending(true);
    if (!(await connectToRoom(code))) { setLobbyPending(false); return; }
    socket.emit('joinRoom', { roomId: code, username, role, sessionId: createSessionId() });
}
joinRoomButton.addEventListener('click', () => { void joinRoom('player'); });
document.getElementById('watchRoomButton')!.addEventListener('click', () => { void joinRoom('spectator'); });

function enterRoom(roomId: string, sessionId: string, playerId?: string) {
    if (roomId !== currentRoomId) {
        // A rematch gets a new roster. Do not expose the previous room's ready
        // state/host actions while its new WebSocket snapshot is still in flight.
        playerCount.innerText = '0';
        document.getElementById('spectatorCount')!.textContent = '0';
        (document.getElementById('readyInput') as HTMLInputElement).checked = false;
        document.getElementById('readyControl')!.hidden = true;
        startGameButton.disabled = true; startGameButton.style.display = 'none';
        roomRoundCountInput.disabled = true;
        renderLobbyPlayers([]);
        copy(hostNotice, () => t("connectingRoom"));
    }
    document.body.classList.add('room-open');
    clearInvitation();
    setLobbyPending(false);
    pendingRoomCreation = null;
    currentPlayerId = playerId || socket.id;
    saveSession(roomId, sessionId);
    displayRoomCode.innerText = roomId;
    gameHeader.style.display = 'block';
    showScreen(screenRoomLobby);
}
socket.on('roomCreated', data => enterRoom(data.roomId, data.sessionId, data.playerId));
socket.on('joinedSuccess', data => enterRoom(data.roomId, data.sessionId, data.playerId));
socket.on('resumeSuccess', data => {
    enterRoom(data.roomId, data.sessionId, data.playerId);
    showRoomNotice(() => t("connectionRestored"));
});
socket.on('roomTransfer', (data: { roomId: string; sessionId: string; playerId: string }) => {
    if (!/^[A-Z0-9]{4}$/.test(data.roomId)) return;
    enterRoom(data.roomId, data.sessionId, data.playerId);
    currentPhaseKey = ''; latestGameOver = undefined; extensionPending = false;
    if (socket.isNativeWebSocket) void connectToRoom(data.roomId);
});
socket.on('resumeFailed', () => {
    clearSession(); setLobbyPending(false);
    gameHeader.style.display = 'none';
    showScreen(screenLobby);
    copy(lobbyError, () => t("previousSessionUnavailable"));
});
socket.on('sessionReplaced', () => {
    clearSession(true); gameHeader.style.display = 'none'; showScreen(screenLobby);
    copy(lobbyError, () => t("sessionMoved"));
});
socket.on('disconnect', () => {
    extensionPending = false;
    extendGameButton.disabled = true;
    if (currentRoomId) showRoomNotice(() => t("reconnecting"));
});

function showCreateState(data: { activeCreatorId?: string; activeCreatorName?: string; hostId: string; gameState?: string; reset?: boolean; generation?: GenerationView; serverTime?: number }) {
    showScreen(screenCreate);
    currentHostId = data.hostId;
    uploadButton.disabled = false;
    copy(uploadButton, () => t("generateVideo"));

    const isGenerating = data.gameState === 'GENERATING';
    const isMe = Boolean(data.activeCreatorId) && isCurrentSocket(data.activeCreatorId || '');
    if (isGenerating || !isMe) { if (draftScope) drafts.remove(draftScope); draftScope = ''; }
    else draftScope = `${currentRoomId}:${currentPlayerId}:${currentVideoNumber}`;
    if (data.reset) { clearImagePreview(); promptInput.value = draftScope ? drafts.get(draftScope) : ''; updatePromptPreview(); }

    creatorControls.style.display = !isGenerating && isMe ? 'block' : 'none';
    waitControls.style.display = !isGenerating && !isMe ? 'block' : 'none';
    loadingSection.style.display = isGenerating ? 'block' : 'none';
    copy(waitNoticeText, () => t("preparingCreation", data.activeCreatorName || t("unnamedPlayer")));
    if (isGenerating && data.generation) generationClock.update(data.generation, data.serverTime || Date.now());
    else {
        generationClock.stop();
        copy(loadingText, () => t("creatingVideo", data.activeCreatorName || t("unnamedPlayer")));
    }
}

function showVotingState(data: { videoUrl?: string; authorId?: string; authorName?: string; hasVoted?: boolean; hasAbstained?: boolean; previewConfirmed?: boolean; previewDeadline?: number; voted?: number; total?: number }) {
    if (!data.videoUrl) return;
    const entering = screenVoting.style.display === 'none';
    showScreen(screenVoting);
    const newVideo = votingVideoPlayer.getAttribute('src') !== data.videoUrl;
    if (entering || newVideo) votingPlayback.load(data.videoUrl, true);
    reportVotingVideoButton.hidden = !archivedVideoPath(data.videoUrl);
    const isMe = Boolean(data.authorId) && isCurrentSocket(data.authorId || '');
    finishPreviewButton.hidden = spectator || (!isMe && data.total !== 0) || Boolean(data.previewConfirmed);
    copy(finishPreviewButton, () => data.total === 0 && !data.previewDeadline ? t("viewResult") : t("finishPreview"));

    if (spectator || isMe || data.hasVoted) {
        copy(authorNotice, () => isMe ? t("ownedVideo") : t("videoBy", data.authorName || t("player")));
        votingActionBox.style.display = 'none';
        votingWaitingBox.style.display = 'block';
        copy(votingStatusText, () => [
            data.total === 0 && !data.previewDeadline ? t('soloPreview')
                : [data.hasAbstained ? t('abstentionSaved') : data.hasVoted ? t('ratingSaved') : '', t('submissions', data.voted || 0, data.total || 0)].filter(Boolean).join(' '),
            data.previewDeadline && !data.previewConfirmed ? t(isMe ? 'waitOwnPreview' : 'waitCreatorPreview') : '',
        ].filter(Boolean).join(' '));
    } else {
        copy(authorNotice, () => t("videoCreatedBy", data.authorName || t("player")));
        votingActionBox.style.display = 'block';
        votingWaitingBox.style.display = 'none';
        voteButtons.forEach(btn => btn.disabled = false);
    }
}

socket.on('roomDataUpdate', (data: {
    playerCount: number;
    players: { id: string; name: string; score: number; connected?: boolean; ready?: boolean }[];
    spectators?: { id: string; name: string; connected: boolean }[];
    spectatorCount?: number; startProblem?: string;
    hostId: string;
    gameState: string;
    currentRound: number;
    maxRounds: number;
    turnNumber?: number;
    turnCount?: number;
    nextRound?: number;
    quota?: QuotaCapacity;
    extensionQuota?: QuotaCapacity;
    videoNumber?: number;
    activeCreatorId?: string;
    activeCreatorName?: string;
    currentVideoUrl?: string;
    roomId?: string;
    generation?: GenerationView;
    serverTime?: number;
    votedPlayerIds?: string[];
    voting?: { voted: number; total: number };
    lastResult?: { authorName: string; roundPoints: number; abstentions?: number };
} & VariantSnapshot & PartySnapshot & { archiveAuthor?: string }) => {
    if (!currentRoomId || (data.roomId && data.roomId !== currentRoomId)) return;
    spectator = data.role === 'spectator';
    document.getElementById('spectatorRole')!.hidden = !spectator;
    document.getElementById('spectatorCount')!.textContent = String(data.spectatorCount || 0);
    const viewers = document.getElementById('spectatorNames')!;
    viewers.hidden = !data.spectators?.length; copy(viewers, () => t("spectatorNames", (data.spectators || []).map(p => p.name).join(', ')));
    hfConnection.lock(!['LOBBY', 'GAME_OVER'].includes(data.gameState));
    const phaseKey = `${currentRoomId}:${data.currentRound}:${data.activeCreatorId}`;
    const phaseChanged = phaseKey !== currentPhaseKey;
    currentPhaseKey = phaseKey;
    playerCount.innerText = data.playerCount.toString();
    roundCounter.innerText = data.gameState === 'LOBBY' ? String(data.maxRounds) : `${data.currentRound}/${data.maxRounds}`;
    turnInfo.style.display = data.turnCount ? '' : 'none';
    turnCounter.innerText = `${data.turnNumber || 1}/${data.turnCount || 1}`;
    if (currentHostId !== data.hostId || data.gameState !== 'GAME_OVER') extensionPending = false;
    currentHostId = data.hostId;
    currentVideoNumber = data.videoNumber || data.currentRound;
    const options = gameOptions(data.options), archiveVote = options.mode === 'archive-vote';
    if (data.gameState !== 'RESULTS' && nextRoundNotice) roomNotice.style.display = 'none';

    if (data.gameState === 'LOBBY') {
        const isHost = isCurrentSocket(data.hostId);
        renderLobbyPlayers(data.players);
        copy(hostNotice, () => isHost
            ? t("hostStart")
            : t("guestStart"));
        startGameButton.style.display = isHost ? 'block' : 'none';
        startGameButton.disabled = Boolean(data.startProblem) || !data.quota?.aiRoundLimit || Boolean(data.options?.sharedImage && !data.sharedImageUrl);
        const ready = document.getElementById('readyInput') as HTMLInputElement;
        document.getElementById('readyControl')!.hidden = spectator;
        ready.checked = data.players.find(p => p.id === currentPlayerId)?.ready === true;
        const readyCount = data.players.filter(p => p.ready && p.connected).length;
        copy(document.getElementById('readyStatus')!, () => data.options?.requireReady
            ? t('readyCount', readyCount, data.players.length) + ' ' + (data.startProblem
                ? t(data.players.some(player => !player.connected) ? 'waitEveryoneConnected' : 'waitEveryoneReady')
                : t('everyoneReady'))
            : t('readyOptional'));
        roomRoundCountInput.disabled = !isHost || !data.quota?.aiRoundLimit;
        roomRoundCountInput.min = data.quota?.aiRoundLimit ? '1' : '0';
        roomRoundCountInput.max = String(data.quota?.aiRoundLimit || 0);
        const editingValidCount = editingRoundCount && document.activeElement === roomRoundCountInput && isHost
            && roomRoundCountInput.validity.valid && Boolean(data.quota?.aiRoundLimit);
        if (!editingValidCount) { roomRoundCountInput.value = String(data.maxRounds); editingRoundCount = false; }
        copy(roomRoundLimitHint, () => data.quota ? quotaHint(data.quota) : t("roundLimit"));
        showScreen(screenRoomLobby);
    } else if (data.gameState === 'IDLE' || data.gameState === 'GENERATING') {
        showCreateState({ ...data, reset: phaseChanged && data.gameState === 'IDLE' });
    } else if (data.gameState === 'VOTING' || data.gameState === 'GUESS_REVIEW') {
        showVotingState({
            videoUrl: data.currentVideoUrl,
            authorId: archiveVote ? undefined : data.activeCreatorId,
            authorName: data.archiveAuthor || data.activeCreatorName,
            hasVoted: data.votedPlayerIds?.includes(currentPlayerId),
            hasAbstained: data.hasAbstained, previewConfirmed: data.previewConfirmed, previewDeadline: data.previewDeadline,
            voted: data.voting?.voted ?? data.votedPlayerIds?.length ?? 0,
            total: data.voting?.total ?? data.players.length - Number(!archiveVote)
        });
    } else if (data.gameState === 'RESULTS') {
        showResultsState({ ...data, authorName: data.lastResult?.authorName || data.activeCreatorName || '', roundPoints: data.lastResult?.roundPoints || 0, abstentions: data.lastResult?.abstentions, isFinalRound: false });
    } else if (data.gameState === 'GAME_OVER') {
        showGameOverState({ ...data, players: [...data.players].sort((a, b) => b.score - a.score) });
    }
    variants.render(data);
    party.render(data);
    if (data.gameState === 'GAME_OVER' && options.mode !== 'classic') {
        extendGameButton.style.display = 'none'; copy(extensionQuotaHint, () => t("archiveNoStats"));
        if (archiveVote) { copy(winnerName, () => t("archiveBestOf")); finalScoreList.hidden = true; }
    } else finalScoreList.hidden = false;
});

socket.on('errorMsg', (msg: string) => {
    setLobbyPending(false);
    extensionPending = false;
    if (latestGameOver && screenGameOver.style.display !== 'none') showGameOverState(latestGameOver);
    if (screenLobby.style.display !== 'none') {
        copy(lobbyError, () => systemText(msg, 'roomActFailed'));
    } else {
        alert(systemText(msg, 'roomActFailed'));
        uploadButton.disabled = false;
        copy(uploadButton, () => t("generateVideo"));
        loadingSection.style.display = 'none';
    }
});
socket.on('hfRequired', () => {
    setLobbyPending(false);
    uploadButton.disabled = false;
    copy(uploadButton, () => t("generateVideo"));
    loadingSection.style.display = 'none';
    hfConnection.require();
});

startGameButton.addEventListener('click', () => {
    socket.emit('startGame', { roomId: currentRoomId || displayRoomCode.innerText });
});
document.getElementById('readyInput')!.addEventListener('change', event => socket.emit('setReady', { roomId: currentRoomId, ready: (event.target as HTMLInputElement).checked }));
document.getElementById('rematchGameButton')!.addEventListener('click', () => socket.emit('rematchGame', { roomId: currentRoomId }));

function updateHistoryButtons() {
    const loading = screenStats.hasAttribute('aria-busy');
    for (const [button, kind, cursor] of [[moreVideosButton, 'videos', videoCursor], [moreRoomsButton, 'rooms', roomCursor]] as const) {
        button.hidden = !cursor;
        button.disabled = loading || historyLoading[kind];
        copy(button, () => historyLoading[kind] ? t("loading") : kind === 'videos' ? t("moreVideos") : t("moreRooms"));
    }
}
async function historyRequest<T>(kind: HistoryKind, cursor: string, creator: string): Promise<HistoryPage<T>> {
    const params = new URLSearchParams();
    if (cursor) params.set('cursor', cursor);
    if (kind === 'videos' && creator) params.set('player', creator);
    const response = await fetch(`/api/stats/${kind}?${params}`, { cache: 'no-store', signal: AbortSignal.timeout(30_000) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || t("historyFailed"));
    return data;
}
async function retainHistory<T>(kind: HistoryKind, items: T[], cursor: string | null, target: number, creator: string, requestId: number) {
    while (cursor && items.length < target && requestId === statisticsRequest) {
        const page = await historyRequest<T>(kind, cursor, creator);
        items.push(...page.items); cursor = page.nextCursor;
    }
    return { items, nextCursor: cursor };
}
async function loadMoreHistory(kind: HistoryKind) {
    const cursor = kind === 'videos' ? videoCursor : roomCursor;
    if (!cursor || historyLoading[kind] || screenStats.hasAttribute('aria-busy')) return;
    const requestId = statisticsRequest, creator = videoPlayerFilter.value;
    historyLoading[kind] = true; updateHistoryButtons(); statsActionNotice.hidden = true;
    try {
        if (kind === 'videos') {
            const page = await historyRequest<VideoStats>(kind, cursor, creator);
            if (requestId !== statisticsRequest || screenStats.style.display === 'none') return;
            const added = page.items.filter(item => !videoHistory.some(video => video.id === item.id));
            videoHistory.push(...added); videoCursor = page.nextCursor;
            renderVideoStats(added, videoStorageMode, true);
        } else {
            const page = await historyRequest<RoomStats>(kind, cursor, creator);
            if (requestId !== statisticsRequest || screenStats.style.display === 'none') return;
            const added = page.items.filter(item => !roomHistory.some(room => room.code === item.code));
            roomHistory.push(...added); roomCursor = page.nextCursor;
            renderRooms(added, true);
        }
    } catch (error) {
        if (requestId === statisticsRequest) { copy(statsActionNotice, () => systemText((error as Error).message, 'historyFailed')); statsActionNotice.hidden = false; }
    } finally { if (requestId === statisticsRequest) { historyLoading[kind] = false; updateHistoryButtons(); } }
}
moreVideosButton.addEventListener('click', () => { void loadMoreHistory('videos'); });
moreRoomsButton.addEventListener('click', () => { void loadMoreHistory('rooms'); });

async function loadStatistics(videosOnly = false, retainDepth = false) {
    const requestId = ++statisticsRequest;
    const creator = videoPlayerFilter.value;
    screenStats.setAttribute('aria-busy', 'true');
    historyLoading.videos = false; historyLoading.rooms = false; updateHistoryButtons();

    try {
        if (videosOnly) {
            statsActionNotice.hidden = true;
            const first = await historyRequest<VideoStats>('videos', '', creator);
            const videos = await retainHistory('videos', first.items, first.nextCursor, retainDepth ? videoHistory.length : 0, creator, requestId);
            if (requestId !== statisticsRequest || screenStats.style.display === 'none') return;
            videoHistory = videos.items; videoCursor = videos.nextCursor;
            const position = videoPlayerFilter.getBoundingClientRect().top;
            screenStats.style.minHeight = `${screenStats.offsetHeight}px`;
            renderVideoStats(videoHistory, videoStorageMode);
            window.scrollBy(0, videoPlayerFilter.getBoundingClientRect().top - position);
            return;
        }
        const response = await fetch(`/api/stats${creator ? `?player=${encodeURIComponent(creator)}` : ''}`, { cache: 'no-store', signal: AbortSignal.timeout(30_000) });
        if (!response.ok) throw new Error(t("statsRequestFailed"));

        const data = await response.json() as {
            databaseEnabled: boolean;
            overview: StatsOverview;
            players: PlayerStats[];
            recentVideos: VideoStats[];
            videoCreators?: VideoCreator[];
            rooms?: RoomStats[];
            videoCursor?: string | null;
            roomCursor?: string | null;
            videoStorageMode: string;
            archive?: { usedBytes: number; maxBytes: number; videoCount: number };
        };

        if (requestId !== statisticsRequest || screenStats.style.display === 'none') return;
        if (!data.databaseEnabled) {
            copy(statsNotice, () => t("statsUnavailable"));
            return;
        }

        const videos = await retainHistory('videos', data.recentVideos, data.videoCursor || null, retainDepth ? videoHistory.length : 0, creator, requestId);
        const rooms = await retainHistory('rooms', data.rooms || [], data.roomCursor || null, retainDepth ? roomHistory.length : 0, creator, requestId);
        if (requestId !== statisticsRequest || screenStats.style.display === 'none') return;
        videoHistory = videos.items; videoCursor = videos.nextCursor;
        roomHistory = rooms.items; roomCursor = rooms.nextCursor;
        videoStorageMode = data.videoStorageMode;

        // Keep focused controls and the content above the filter in place.
        renderStatsOverview(data.overview); renderStats(data.players, data.videoCreators); renderRooms(roomHistory);
        if (videoPlayerFilter.value !== creator) { void loadStatistics(true); return; }
        renderVideoStats(videoHistory, videoStorageMode);
        copy(document.getElementById('archiveUsage')!, () => data.archive ? t("archiveUsage", data.archive.videoCount, number(data.archive.usedBytes / 1024 / 1024, { minimumFractionDigits: 1, maximumFractionDigits: 1 }), Math.round(data.archive.maxBytes / 1024 / 1024)) : '');
    } catch {
        if (requestId === statisticsRequest) { copy(statsActionNotice, () => t("statsFailed")); statsActionNotice.hidden = false; }
    } finally { if (requestId === statisticsRequest) { screenStats.removeAttribute('aria-busy'); updateHistoryButtons(); } }
}
statsButton.addEventListener('click', () => {
    videoPlayerFilter.value = ''; resetEditing(); screenStats.style.minHeight = ''; statsActionNotice.hidden = true;
    showScreen(screenStats); void loadStatistics(); void accounts.load();
});
videoPlayerFilter.addEventListener('change', () => { void loadStatistics(true); });

async function removeStatistic(url: string) {
    const response = await fetch(url, { method: 'DELETE', signal: AbortSignal.timeout(30_000) });
    if (response.status === 404) return;
    const data = await response.json() as { error?: string; undoUntil?: number };
    if (!response.ok) throw new Error(data.error || t("removeItemFailed"));
    return data;
}

async function deleteSelectedStatistics(urls: string[], kind: HistoryKind) {
    const failed: string[] = [], reasons = new Set<string>();
    statsActionNotice.hidden = true;
    for (const url of urls) {
        try {
            const result = await removeStatistic(url);
            if (kind === 'videos' && result?.undoUntil) undoVideos.remember([{ url, undoUntil: result.undoUntil }]);
        }
        catch (error) { failed.push(url); reasons.add(error instanceof Error ? error.message : t("deleteFailed")); }
    }
    await loadStatistics(false, true);
    if (failed.length) {
        copy(statsActionNotice, () => [
            t(kind === 'rooms'
                ? (urls.length === 1 ? 'deletedOneRoom' : 'deletedRooms')
                : (urls.length === 1 ? 'deletedOneVideo' : 'deletedVideos'), urls.length - failed.length, urls.length),
            [...reasons].map(reason => systemText(reason, 'deleteFailed')).join(' '),
            kind === 'rooms' ? t(failed.length === 1 ? 'remainingRoom' : 'remainingRooms') : t(failed.length === 1 ? 'remainingVideo' : 'remainingVideos'),
        ].join(' '));
        statsActionNotice.hidden = false;
    }
    return failed;
}

backToLobbyButton.addEventListener('click', () => {
    ++statisticsRequest;
    resetEditing();
    showScreen(screenLobby);
});

copyRoomCodeButton.addEventListener('click', async () => {
    const roomCode = currentRoomId || displayRoomCode.innerText;
    if (!roomCode || roomCode === '----') return;

    try {
        await navigator.clipboard.writeText(roomCode);
        showRoomNotice(() => t("roomCodeCopied", roomCode));
    } catch {
        showRoomNotice(() => t("roomCodeValue", roomCode));
    }
});

leaveRoomButton.addEventListener('click', () => {
    if (!currentRoomId) return;
    socket.emit('leaveRoom', { roomId: currentRoomId });
});

socket.on('leftRoom', () => {
    clearSession();
    gameHeader.style.display = 'none';
    showScreen(screenLobby);
    roomNotice.style.display = 'none';
});

socket.on('roomNotice', (message: string) => {
    showRoomNotice(() => systemText(message, 'roomActFailed'));
});

async function resumeStoredSession() {
    try {
        const stored = JSON.parse(localStorage.getItem('slopurself-session') || 'null') as { roomId?: string; sessionId?: string } | null;
        const invited = invitationCode();
        if (invited && invited !== stored?.roomId) { localStorage.removeItem('slopurself-session'); return; }
        if (!stored?.roomId || !stored.sessionId) return;
        currentRoomId = stored.roomId;
        currentSessionId = stored.sessionId;
        if (socket.isNativeWebSocket) { await connectToRoom(stored.roomId); }
        else socket.emit('resumeRoom', { roomId: stored.roomId, sessionId: stored.sessionId });
    } catch { clearSession(); }
}
socket.on('connect', () => {
    if (socket.isNativeWebSocket) {
        if (currentRoomId && currentSessionId) socket.emit('resumeRoom', { roomId: currentRoomId, sessionId: currentSessionId });
    } else void resumeStoredSession();
});
// Session restoration starts only after the account cookie is available.

function invitationCode() {
    return roomInvitation(location.search);
}
function clearInvitation() {
    const url = new URL(location.href); url.searchParams.delete('room'); history.replaceState(null, '', url);
    document.getElementById('invitationNotice')!.hidden = true;
}

// --- SCREEN 2: ERSTELLEN vs. WARTEN ---
socket.on('showCreateScreen', (data: { activeCreatorId: string; activeCreatorName: string; hostId: string }) => {
    showCreateState(data);
});

customButton.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); imageInput.click(); }
});

finishPreviewButton.addEventListener('click', () => {
    variants.preview();
});
votingVideoPlayer.addEventListener('timeupdate', () => variants.previewPlayed(votingVideoPlayer));

imageInput.addEventListener('change', async (event: Event) => {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (file) {
        if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
            alert(t("imageFileRequired"));
            clearImagePreview();
            return;
        }

        if (file.size > 8 * 1024 * 1024) {
            alert(t("imageTooLarge"));
            clearImagePreview();
            return;
        }

        const phase = currentPhaseKey;
        try {
            const prepared = await prepareImage(file);
            if (imageInput.files?.[0] !== file || currentPhaseKey !== phase) return;
            imagePreview.src = prepared; imagePreview.style.display = 'block';
            copy(customButton, () => t("chooseOtherImage"));
        } catch (error) { clearImagePreview(); alert(systemText((error as Error).message, 'couldNotReadImage')); }
    } else {
        clearImagePreview();
    }
});

installFloorBallFixture(imageInput, promptInput, () => draftScope);

uploadButton.addEventListener('click', async () => {
    const file = imageInput.files?.[0];
    const promptText = promptInput.value.trim();

    if (!file && !variants.shared()) return alert(t("imageRequired"));
    if (!variants.shared() && file && (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024)) {
        alert(t("invalidImage"));
        return;
    }
    if (!promptText) {
        alert(t("promptRequired"));
        promptInput.focus();
        return;
    }

    uploadButton.disabled = true;
    copy(uploadButton, () => t("uploading"));
    const uploadRoomId = currentRoomId;
    const uploadTurnKey = currentPhaseKey;

    try {
        const imageBase64 = variants.shared() ? undefined : await prepareImage(file!);
        if (currentRoomId !== uploadRoomId || currentPhaseKey !== uploadTurnKey) return;
        socket.emit('sendImage', {
            roomId: uploadRoomId,
            imageBase64,
            prompt: promptText
        });
    } catch (error) {
        alert(systemText((error as Error).message || t('couldNotReadImage'), 'couldNotReadImage'));
        uploadButton.disabled = false;
        copy(uploadButton, () => t("generateVideo"));
    }
});

socket.on('generationProgress', (data: { roomId: string; generation?: GenerationView; serverTime: number }) => {
    if (data.roomId !== currentRoomId || !data.generation || generationClock.id !== data.generation.id) return;
    generationClock.update(data.generation, data.serverTime);
});

// --- SCREEN 3: VOTING ---
socket.on('showVotingScreen', (data: { videoUrl: string; authorId: string; authorName: string }) => {
    showVotingState(data);
});

socket.on('voteProgress', (data: { voted: number; total: number }) => {
    copy(votingStatusText, () => t("votesReceived", data.voted, data.total));
});

voteButtons.forEach(btn => {
    btn.addEventListener('click', () => {
        const points = parseInt(btn.getAttribute('data-points') || '0', 10);
        variants.vote(points);

        voteButtons.forEach(button => button.disabled = true);
        votingActionBox.style.display = 'none';
        votingWaitingBox.style.display = 'block';
        copy(votingStatusText, () => count(points, 'starGiven', 'starsGiven'));
    });
});

// SCREEN 4: ERGEBNISSE & HIGHSCORE
function showResultsState(data: { authorName: string; roundPoints: number; abstentions?: number; players: { id: string; name: string; score: number }[]; currentRound: number; maxRounds: number; nextRound?: number; isFinalRound: boolean }) {
    showScreen(screenResult);
    const isHost = isCurrentSocket(currentHostId);

    copy(resultAuthorName, () => t('resultVideoBy', data.authorName || t('player')));
    copy(resultPointsSummary, () => count(data.roundPoints, 'onePointForVideo', 'pointsForVideo')
        + (data.abstentions ? ' · ' + count(data.abstentions, 'oneAbstention', 'manyAbstentions') : ''));
    nextRoundButton.style.display = !data.isFinalRound && isHost ? 'block' : 'none';
    copy(nextRoundButton, () => data.nextRound === data.currentRound ? t("nextVideo") : t("startRound", data.nextRound || data.currentRound + 1));
    if (!data.isFinalRound && !isHost) {
        showRoomNotice(() => t("waitNextRound"), true);
    }

    renderScoreList(scoreList, data.players);
}
socket.on('showResultsScreen', showResultsState);

// Nächste Runde triggern (jeder Spieler kann den Button klicken)
nextRoundButton.addEventListener('click', () => {
    socket.emit('startNextRound', { roomId: displayRoomCode.innerText });
});

function showGameOverState(data: GameOverData) {
    latestGameOver = data;
    if (nextRoundNotice) roomNotice.style.display = 'none';
    showScreen(screenGameOver);
    const winner = data.players[0];
    const winners = data.players.filter(player => player.score === winner?.score);
    copy(winnerName, () => winner ? t(winners.length > 1 ? 'jointWinners' : 'oneWinner', winners.map(p => p.name).join(', '), winner.score) : t("noScores"));
    renderScoreList(finalScoreList, data.players);
    const isHost = isCurrentSocket(currentHostId);
    const quota = data.extensionQuota;
    const disconnected = data.players.some(player => player.connected === false);
    const rematch = document.getElementById('rematchGameButton') as HTMLButtonElement;
    rematch.hidden = !isHost; rematch.disabled = disconnected;
    extendGameButton.style.display = isHost ? 'block' : 'none';
    extendGameButton.disabled = extensionPending || !quota?.aiRoundLimit || disconnected;
    copy(extendGameButton, () => extensionPending ? t("waitPlain") : t("extraRound"));
    copy(extensionQuotaHint, () => !quota ? t("roundLimit")
        : disconnected ? t("waitReconnect") : quotaHint(quota, true));
}
socket.on('showGameOverScreen', showGameOverState);

extendGameButton.addEventListener('click', () => {
    if (!latestGameOver || extendGameButton.disabled || !currentRoomId) return;
    extensionPending = true;
    showGameOverState(latestGameOver);
    socket.emit('extendGame', { roomId: currentRoomId, completedVideo: latestGameOver.videoNumber || latestGameOver.currentRound });
});

restartButton.addEventListener('click', () => {
    if (currentRoomId) {
        socket.emit('leaveRoom', { roomId: currentRoomId });
    }
});

socket.on('authExpired', () => { void refreshAccount(); showRoomNotice(() => t("renewingSignIn")); });
void initializeAccount({
    signedIn: async (name, hfRequired) => {
        hfConnection.lock(false);
        hfConnection.signedIn(hfRequired);
        if (name) usernameInput.value = name.slice(0, 15);
        usernameInput.type = name ? 'hidden' : 'text';
        showScreen(screenLobby);
        const invited = invitationCode();
        if (invited) {
            roomCodeInput.value = invited;
            const notice = document.getElementById('invitationNotice')!;
            label(notice, 'roomInvitation', invited);
            notice.hidden = false;
        }
        if (socket.isNativeWebSocket) await resumeStoredSession(); else await socket.connectToRoom('');
    },
    signedOut: async (preserveRoom = false) => {
        await hfConnection.signedOut(preserveRoom);
        if (!preserveRoom && currentRoomId) {
            socket.emit('leaveRoom', { roomId: currentRoomId });
            await new Promise(resolve => setTimeout(resolve, 200));
        }
        clearSession(preserveRoom); gameHeader.style.display = 'none';
    },
    showAuth: () => showScreen(document.getElementById('screenAuth')!),
    refreshToken: token => { if (socket.id) socket.emit('refreshAuth', { token }); }
});
