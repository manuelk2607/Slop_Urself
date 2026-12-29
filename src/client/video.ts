import { label, type Key } from './language';

interface PlaybackElements {
    video: HTMLVideoElement;
    notice: HTMLElement;
    retry: HTMLButtonElement;
}

export function videoPlayback({ video, notice, retry }: PlaybackElements) {
    let revision = 0;
    let loaded = false;
    let playbackTimeout: number | undefined;

    function stopPlaybackTimeout() {
        window.clearTimeout(playbackTimeout);
        playbackTimeout = undefined;
    }

    function watchPlayback() {
        if (playbackTimeout !== undefined || video.paused || video.ended) return;
        playbackTimeout = window.setTimeout(() => {
            playbackTimeout = undefined;
            if (video.isConnected && !video.paused && !video.ended) report('videoPlaybackTimedOut');
        }, 15_000);
    }

    function clear() {
        notice.hidden = true;
        notice.textContent = '';
        retry.hidden = true;
    }

    function report(message: Key, canRetry = true) {
        label(notice, message);
        notice.hidden = false;
        retry.hidden = !canRetry;
    }

    async function diagnose() {
        const current = revision;
        let message: Key = video.error?.code === 3
            ? 'videoDecodeFailed'
            : 'videoLoadDetail';
        const source = new URL(video.getAttribute('src') || '', location.href);
        if (source.origin === location.origin && source.pathname.startsWith('/api/videos/')) {
            try {
                const response = await fetch(source, { headers: { range: 'bytes=0-1' }, cache: 'no-store', signal: AbortSignal.timeout(10_000) });
                await response.body?.cancel();
                if (response.status === 401) message = 'videoSessionExpired';
                else if (response.status === 404 || response.status === 410) message = 'videoGone';
                else if (!response.ok) message = 'videoArchiveUnavailable';
            } catch { message = 'videoArchiveConnection'; }
        }
        if (revision === current && !loaded) report(message);
    }

    async function play() {
        const current = revision;
        try { await video.play(); }
        catch (error) {
            if (revision !== current || (error instanceof DOMException && error.name === 'AbortError')) return;
            stopPlaybackTimeout();
            if (error instanceof DOMException && error.name === 'NotAllowedError') report('playVideoManually');
            else { report('videoPlayFailed'); void diagnose(); }
        }
    }

    function load(url: string, autoplay = false) {
        revision++;
        loaded = false;
        stopPlaybackTimeout();
        clear();
        video.src = url;
        video.load();
        video.autoplay = false;
        if (autoplay && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) void play();
    }

    video.addEventListener('play', watchPlayback);
    video.addEventListener('waiting', watchPlayback);
    video.addEventListener('pause', stopPlaybackTimeout);
    video.addEventListener('ended', stopPlaybackTimeout);
    video.addEventListener('loadeddata', () => { loaded = true; if (video.paused) clear(); });
    video.addEventListener('playing', () => { stopPlaybackTimeout(); clear(); });
    video.addEventListener('error', () => {
        stopPlaybackTimeout();
        loaded = false;
        report('videoLoadFailed');
        void diagnose();
    });
    retry.addEventListener('click', () => {
        const url = video.getAttribute('src');
        if (url) { load(url); void play(); }
    });
    return { load, play };
}
