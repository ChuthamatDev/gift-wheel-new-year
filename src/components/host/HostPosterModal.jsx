import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  ExternalLink,
  Flame,
  Instagram,
  Loader2,
  Music,
  Play,
  Square,
  X,
} from 'lucide-react';
import { EVENT_INFO } from '../../constants/gameData';
import {
  getHostRank,
  HOST_SONG,
  pickRevPopWord,
} from '../../constants/hostQuotes';
import { loadYouTubeIframeApi } from '../../utils/youtubeApi';
import hostPhoto from '../../../image/p-tor.jpg';

export const HostPosterModal = forwardRef(function HostPosterModal(
  { isOpen, onClose, quote, hostRevCount, onRevHost, soundEnabled },
  ref
) {
  const playerHostRef = useRef(null);
  const playerRef = useRef(null);
  const isReadyRef = useRef(false);
  const pendingPlayRef = useRef(false);
  const soundEnabledRef = useRef(soundEnabled);

  const [playerStatus, setPlayerStatus] = useState('loading'); // 'loading' | 'ready' | 'playing' | 'paused' | 'buffering' | 'error'
  const [shakeKey, setShakeKey] = useState(0);
  const [popWords, setPopWords] = useState([]);

  const rank = getHostRank(hostRevCount);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
    const player = playerRef.current;
    if (!player || !isReadyRef.current) return;
    try {
      if (soundEnabled) {
        player.unMute();
      } else {
        player.mute();
      }
    } catch {
      // Ignore
    }
  }, [soundEnabled]);

  // Pre-load & pre-cue off-screen 200x200 YouTube Player (audio-only UX, zero visual clutter)
  useEffect(() => {
    let destroyed = false;

    loadYouTubeIframeApi()
      .then((YT) => {
        if (destroyed || !playerHostRef.current) return;

        playerRef.current = new YT.Player(playerHostRef.current, {
          width: '200',
          height: '200',
          videoId: HOST_SONG.youtubeId,
          playerVars: {
            start: HOST_SONG.startSeconds,
            rel: 0,
            playsinline: 1,
            enablejsapi: 1,
            ...(window.location.protocol === 'https:'
              ? { origin: window.location.origin }
              : {}),
          },
          events: {
            onReady: (event) => {
              if (destroyed) return;
              isReadyRef.current = true;
              const player = event.target;
              try {
                player.cueVideoById({
                  videoId: HOST_SONG.youtubeId,
                  startSeconds: HOST_SONG.startSeconds,
                });
                if (!soundEnabledRef.current) {
                  player.mute();
                }
              } catch {
                // Ignore
              }
              setPlayerStatus('ready');

              if (pendingPlayRef.current) {
                pendingPlayRef.current = false;
                try {
                  if (soundEnabledRef.current) {
                    player.unMute();
                  } else {
                    player.mute();
                  }
                  player.seekTo(HOST_SONG.startSeconds, true);
                  player.playVideo();
                  setPlayerStatus('buffering');
                } catch {
                  setPlayerStatus('paused');
                }
              }
            },
            onStateChange: (event) => {
              if (destroyed) return;
              const state = event.data;
              if (state === YT.PlayerState.PLAYING) {
                setPlayerStatus('playing');
              } else if (state === YT.PlayerState.BUFFERING) {
                setPlayerStatus('buffering');
              } else if (
                state === YT.PlayerState.PAUSED ||
                state === YT.PlayerState.ENDED
              ) {
                setPlayerStatus('paused');
              }
            },
            onError: () => {
              if (!destroyed) setPlayerStatus('error');
            },
          },
        });
      })
      .catch(() => {
        if (!destroyed) setPlayerStatus('error');
      });

    return () => {
      destroyed = true;
      isReadyRef.current = false;
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // Ignore
        }
        playerRef.current = null;
      }
    };
  }, []);

  // Synchronous trigger inside click handler to preserve browser audio autoplay gesture
  useImperativeHandle(ref, () => ({
    playFromHook() {
      const player = playerRef.current;
      if (player && isReadyRef.current) {
        try {
          if (soundEnabledRef.current) {
            player.unMute();
          } else {
            player.mute();
          }
          player.seekTo(HOST_SONG.startSeconds, true);
          player.playVideo();
          setPlayerStatus('buffering');
        } catch {
          setPlayerStatus('paused');
        }
      } else {
        pendingPlayRef.current = true;
        setPlayerStatus('buffering');
      }
    },
    pauseSong() {
      pendingPlayRef.current = false;
      const player = playerRef.current;
      if (player && isReadyRef.current) {
        try {
          player.pauseVideo();
          setPlayerStatus('paused');
        } catch {
          // Ignore
        }
      }
    },
  }));

  const handleClose = () => {
    pendingPlayRef.current = false;
    const player = playerRef.current;
    if (player && isReadyRef.current) {
      try {
        player.pauseVideo();
        setPlayerStatus('paused');
      } catch {
        // Ignore
      }
    }
    onClose();
  };

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') handleClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const handleTogglePlay = () => {
    const player = playerRef.current;
    if (!player || !isReadyRef.current) {
      pendingPlayRef.current = true;
      setPlayerStatus('buffering');
      return;
    }
    try {
      if (playerStatus === 'playing' || playerStatus === 'buffering') {
        player.pauseVideo();
        setPlayerStatus('paused');
      } else {
        if (soundEnabledRef.current) {
          player.unMute();
        } else {
          player.mute();
        }
        player.seekTo(HOST_SONG.startSeconds, true);
        player.playVideo();
        setPlayerStatus('buffering');
      }
    } catch {
      // Ignore
    }
  };

  const handleRevInsideModal = () => {
    onRevHost();
    setShakeKey((k) => k + 1);

    const popId = `${Date.now()}-${Math.random()}`;
    const word = pickRevPopWord();
    const leftPct = 22 + Math.floor(Math.random() * 56);
    setPopWords((prev) => [...prev.slice(-4), { id: popId, word, leftPct }]);
    setTimeout(() => {
      setPopWords((prev) => prev.filter((item) => item.id !== popId));
    }, 900);
  };

  const isPlayingOrBuffering =
    playerStatus === 'playing' || playerStatus === 'buffering';

  return (
    <>
      {/* Hidden off-screen 200x200 YouTube Player (keeps audio working without cluttering UI) */}
      <div
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 w-[200px] h-[200px] opacity-0 pointer-events-none overflow-hidden"
      >
        <div ref={playerHostRef} className="w-[200px] h-[200px]" />
      </div>

      {/* Compact Cheeky Host Poster Modal */}
      {isOpen && (
        <div
          onClick={handleClose}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/75"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-pop bg-zinc-950 text-white w-full max-w-[340px] sm:max-w-[390px] max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400"
          >
            {/* Top Bar */}
            <div className="px-3.5 py-2.5 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="px-2 py-0.5 rounded bg-amber-400 text-zinc-950 text-[11px] font-bold shrink-0">
                  โปสเตอร์เจ้าภาพ
                </span>
                <span className="text-xs font-semibold text-amber-300 truncate">
                  {rank}
                </span>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label="ปิดหน้าต่าง"
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Big Spotlight Host Photo — Tap photo to rev too! */}
            <div
              onClick={handleRevInsideModal}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleRevInsideModal();
                }
              }}
              title="แตะที่รูปเพื่อเบิ้ลรถให้เจ้าภาพ!"
              className="relative bg-black flex items-center justify-center cursor-pointer select-none overflow-hidden"
            >
              <img
                key={`poster-${shakeKey}`}
                src={hostPhoto}
                alt="รูปเจ้าภาพเต็มตัว"
                className={`w-full max-h-[46vh] sm:max-h-[50vh] object-contain ${
                  shakeKey > 0 ? 'animate-rev-shake' : ''
                }`}
              />

              {/* Cheeky corner sticker */}
              <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-amber-400 border border-zinc-950 text-zinc-950 text-[10px] font-bold -rotate-3">
                ทรงเอตัวจริง
              </span>
              <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-zinc-950/85 border border-zinc-700 text-zinc-200 text-[10px] font-medium">
                แตะรูปเพื่อเบิ้ล!
              </span>

              {popWords.map((item) => (
                <span
                  key={`poster-${item.id}`}
                  style={{ left: `${item.leftPct}%` }}
                  className="animate-pop-float pointer-events-none absolute top-10 z-20 px-3 py-1 rounded-lg bg-amber-400 border-2 border-zinc-950 text-zinc-950 text-sm font-bold whitespace-nowrap"
                >
                  {item.word}
                </span>
              ))}
            </div>

            {/* Sleek Audio-Only Mini Bar (no giant video box!) */}
            <div className="px-3.5 py-2 bg-zinc-900 border-y border-zinc-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                {playerStatus === 'playing' ? (
                  <span
                    className="inline-flex items-end gap-[2px] h-3.5 shrink-0"
                    aria-hidden="true"
                  >
                    <span className="w-[3px] h-full bg-amber-400 rounded-full origin-bottom animate-eq-1" />
                    <span className="w-[3px] h-full bg-amber-400 rounded-full origin-bottom animate-eq-2" />
                    <span className="w-[3px] h-full bg-amber-400 rounded-full origin-bottom animate-eq-3" />
                  </span>
                ) : playerStatus === 'buffering' || playerStatus === 'loading' ? (
                  <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
                ) : (
                  <Music className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                )}
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-amber-300 truncate">
                    {HOST_SONG.title}
                  </p>
                  <p className="text-[10px] text-zinc-400">
                    {playerStatus === 'playing'
                      ? `กำลังเล่นท่อน ${HOST_SONG.startLabel}`
                      : playerStatus === 'buffering' || playerStatus === 'loading'
                        ? 'กำลังโหลดเสียงเพลง...'
                        : `กดเล่นเพื่อฟังท่อน ${HOST_SONG.startLabel}`}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[11px] font-semibold text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {isPlayingOrBuffering ? (
                    <>
                      <Square className="w-2.5 h-2.5 fill-current" />
                      <span>หยุด</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-2.5 h-2.5 fill-current" />
                      <span>เล่น</span>
                    </>
                  )}
                </button>
                <a
                  href={HOST_SONG.watchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="เปิดใน YouTube"
                  className="p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-zinc-300 hover:text-white transition-colors"
                >
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>

            {/* Song-A Quote & Actions */}
            <div className="p-3.5 sm:p-4 flex flex-col gap-3 bg-zinc-950">
              <div className="text-center">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-400 mb-1">
                  คำคมทรงเอ • {EVENT_INFO.venue}
                </p>
                <p className="font-display text-sm font-bold text-white leading-snug">
                  “{quote}”
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleRevInsideModal}
                  className="flex-1 py-2.5 px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-display font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Flame className="w-4 h-4 shrink-0" />
                  <span>เบิ้ลรถให้เจ้าภาพ ({hostRevCount})</span>
                </button>
                <a
                  href={EVENT_INFO.hostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Instagram className="w-4 h-4 text-pink-400" />
                  <span>IG</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
});
