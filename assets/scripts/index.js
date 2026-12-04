// Constants
const PRIMARY_URL = 'https://friendshipradio.rodeo/listen';
const BACKUP_URL = 'https://introtorhythm.com/listen';

// === SIDEBAR TOGGLE ===
const toggleSidebar = () => {
    const isOpen = document.getElementById('sidebar').classList.contains('active');

    if (isOpen) {
        closeSidebar();
    } else {
        openSidebar();
    }
};

const openSidebar = () => {
    document.getElementById('sidebar').classList.add('active');
    document.getElementById('overlay').classList.add('active');
};

const closeSidebar = () => {
    document.getElementById('sidebar').classList.remove('active');
    document.getElementById('overlay').classList.remove('active');
}

// === AUDIO PLAYER FUNCTIONALITY ===
(() => {
    const audio = document.getElementById('fr-audio');
    const player = document.getElementById('fr-player');
    const btn = document.getElementById('fr-btn');
    const icon = document.getElementById('fr-icon');
    const status = document.getElementById('fr-status');
    const vol = document.getElementById('fr-vol');
    const fill = document.getElementById('fr-fill');

    const RETRY_DELAY = 5000;
    const CONNECTION_TIMEOUT = 15000;
    const STALL_TIMEOUT = 20000;

    let wantsPlayback = false;
    let connecting = false;
    let retryTimer = null;
    let stallTimer = null;
    let connectionId = 0;

    audio.volume = 0.8;

    const setPlaying = (state) => {
        player.className = 'fr-player' +
            (state ? ' fr-player--playing' : '');

        icon.innerHTML = state
            ? '<rect x="6" y="5" width="4" height="14"/><rect x="14" y="5" width="4" height="14"/>'
            : '<path d="M8 5v14l11-7z"/>';
    };

    const clearTimers = () => {
        clearTimeout(retryTimer);
        clearTimeout(stallTimer);
        retryTimer = null;
        stallTimer = null;
    };

    const resetAudio = () => {
        audio.pause();
        audio.removeAttribute('src');
        audio.load();
    };

    const tryPlay = async (src) => {
        let timeout;

        resetAudio();
        audio.src = src;

        try {
            await Promise.race([
                audio.play(),
                new Promise((_, reject) => {
                    timeout = setTimeout(() => {
                        reject(new Error('Connection timed out'));
                    }, CONNECTION_TIMEOUT);
                })
            ]);

            return true;

        } catch (err) {
            console.error(`Stream error for ${src}:`, err);

            if (err.name === 'NotAllowedError') {
                throw err;
            }

            return false;

        } finally {
            clearTimeout(timeout);
        }
    };

    const scheduleReconnect = () => {
        if (!wantsPlayback || connecting || retryTimer !== null) {
            return;
        }

        clearTimers();
        status.textContent = 'Reconnecting…';
        console.info('Scheduling stream reconnection');

        retryTimer = setTimeout(() => {
            retryTimer = null;
            connectStream();
        }, RETRY_DELAY);

        resetAudio();
    };

    const monitorPlayback = () => {
        clearTimeout(stallTimer);

        if (!wantsPlayback || connecting || retryTimer !== null) {
            return;
        }

        stallTimer = setTimeout(() => {
            console.warn('Stream playback stalled');
            scheduleReconnect();
        }, STALL_TIMEOUT);
    };

    const connectStream = async () => {
        if (!wantsPlayback || connecting) {
            return;
        }

        connecting = true;
        clearTimers();

        const currentConnection = ++connectionId;
        status.textContent = 'Connecting…';

        try {
            for (const src of [PRIMARY_URL, BACKUP_URL]) {
                if (!wantsPlayback ||
                    currentConnection !== connectionId) {
                    return;
                }

                const success = await tryPlay(src);

                if (!wantsPlayback ||
                    currentConnection !== connectionId) {
                    return;
                }

                if (success) {
                    connecting = false;
                    status.textContent = 'Live';
                    console.info('Stream connected:', src);
                    monitorPlayback();
                    return;
                }
            }

        } catch (err) {
            if (currentConnection !== connectionId) {
                return;
            }

            if (err.name === 'NotAllowedError') {
                stopStream();
                status.textContent = 'Press play to reconnect';
                return;
            }

            console.error('Connection failed:', err);

        } finally {
            if (currentConnection === connectionId) {
                connecting = false;
            }
        }

        if (currentConnection === connectionId) {
            scheduleReconnect();
        }
    };

    const startStream = () => {
        wantsPlayback = true;
        setPlaying(true);
        connectStream();
    };

    const stopStream = () => {
        wantsPlayback = false;
        connecting = false;
        connectionId++;
        clearTimers();
        resetAudio();
        setPlaying(false);
        status.textContent = 'Press play to tune in';
    };

    btn.addEventListener('click', () => {
        if (wantsPlayback) {
            stopStream();
        } else {
            startStream();
        }
    });

    audio.addEventListener('waiting', () => {
        if (wantsPlayback && !connecting && retryTimer === null) {
            status.textContent = 'Buffering…';
        }
    });

    audio.addEventListener('playing', () => {
        if (wantsPlayback && !connecting && retryTimer === null) {
            status.textContent = 'Live';
            monitorPlayback();
        }
    });

    audio.addEventListener('timeupdate', () => {
        monitorPlayback();
    });

    audio.addEventListener('error', () => {
        if (!wantsPlayback || connecting || !audio.error) {
            return;
        }

        console.error('Audio element error:', audio.error);

        scheduleReconnect();
    });

    audio.addEventListener('ended', () => {
        if (audio.ended) {
            console.warn('Stream ended unexpectedly');
            scheduleReconnect();
        }
    });

    audio.addEventListener('stalled', () => {
        if (wantsPlayback && !connecting) {
            console.warn('Stream data stalled');
        }
    });

    vol.addEventListener('input', () => {
        audio.volume = vol.value / 100;
        fill.style.width = vol.value + '%';
    });
})();