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
      // Ignore player state errors
    }
  }, [soundEnabled]);

  // Pre-load & pre-cue YouTube player once on page mount so click plays instantaneously
  useEffect(() => {
    let destroyed = false;

    loadYouTubeIframeApi()
      .then((YT) => {
        if (destroyed || !playerHostRef.current) return;

        playerRef.current = new YT.Player(playerHostRef.current, {
          width: '100%',
          height: '100%',
          videoId: HOST_SONG.youtubeId,
          playerVars: {
            start: HOST_SONG.startSeconds,
            rel: 0,
            modestbranding: 1,
            playsinline: 1,
            enablejsapi: 1,
            origin: window.location.origin,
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

  // Expose synchronous play/pause controls called directly inside click handler to preserve user gesture!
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
    const leftPct = 25 + Math.floor(Math.random() * 50);
    setPopWords((prev) => [...prev.slice(-4), { id: popId, word, leftPct }]);
    setTimeout(() => {
      setPopWords((prev) => prev.filter((item) => item.id !== popId));
    }, 900);
  };

  const isPlayingOrBuffering =
    playerStatus === 'playing' || playerStatus === 'buffering';

  return (
    <div
      onClick={handleClose}
      aria-hidden={!isOpen}
      className={`fixed inset-0 flex items-center justify-center p-3 sm:p-4 overflow-y-auto transition-opacity duration-200 ${
        isOpen
          ? 'z-50 opacity-100 pointer-events-auto bg-zinc-950/75'
          : '-z-10 opacity-0 pointer-events-none bg-transparent'
      }`}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`bg-zinc-950 text-white w-full max-w-[350px] sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-amber-400 my-auto transition-transform duration-200 ${
          isOpen ? 'scale-100' : 'scale-95'
        }`}
      >
        {/* Top Bar */}
        <div className="px-4 py-2.5 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="px-2 py-0.5 rounded bg-amber-400 text-zinc-950 text-xs font-bold shrink-0">
              โปสเตอร์เจ้าภาพ
            </span>
            <span className="text-xs font-semibold text-amber-300 truncate">
              {rank}
            </span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Full Uncropped Photo */}
        <div className="relative bg-black flex items-center justify-center max-h-[26vh] sm:max-h-[32vh] overflow-hidden">
          <img
            key={`poster-${shakeKey}`}
            src={hostPhoto}
            alt="รูปเจ้าภาพเต็มตัว"
            className={`w-full max-h-[26vh] sm:max-h-[32vh] object-contain ${
              shakeKey > 0 ? 'animate-rev-shake' : ''
            }`}
          />
          {popWords.map((item) => (
            <span
              key={`poster-${item.id}`}
              style={{ left: `${item.leftPct}%` }}
              className="animate-pop-float pointer-events-none absolute top-6 z-20 px-3 py-1 rounded-lg bg-amber-400 border-2 border-zinc-950 text-zinc-950 text-sm font-bold whitespace-nowrap"
            >
              {item.word}
            </span>
          ))}
        </div>

        {/* Pre-Cued YouTube Player (aspect-video >= 200px tall so YouTube never blocks playback!) */}
        <div className="px-4 pt-3 pb-2 bg-zinc-900 border-t border-zinc-800">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-300 min-w-0">
              {playerStatus === 'buffering' || playerStatus === 'loading' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <Music className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {HOST_SONG.title} ({HOST_SONG.startLabel})
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-white inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                {isPlayingOrBuffering ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    <span>หยุด</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3 h-3 fill-current" />
                    <span>เล่น {HOST_SONG.startLabel}</span>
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
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          <div className="w-full aspect-video min-h-[200px] rounded-xl overflow-hidden border border-zinc-800 bg-black">
            <div ref={playerHostRef} className="w-full h-full" />
          </div>
        </div>

        {/* Quote & Actions */}
        <div className="p-4 flex flex-col gap-3 bg-zinc-950">
          <div className="text-center">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1">
              คำคมทรงเอ • {EVENT_INFO.venue}
            </p>
            <p className="font-display text-sm sm:text-base font-bold text-white leading-snug">
              “{quote}”
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleRevInsideModal}
              className="flex-1 py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-display font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
            >
              <Flame className="w-4 h-4" />
              <span>เบิ้ลรถให้เจ้าภาพ ({hostRevCount})</span>
            </button>
            <a
              href={EVENT_INFO.hostUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="py-2.5 px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors shrink-0"
            >
              <Instagram className="w-4 h-4 text-pink-400" />
              <span>IG</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
});
