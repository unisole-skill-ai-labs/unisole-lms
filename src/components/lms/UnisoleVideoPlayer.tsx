import React, { useEffect, useRef, useState, useCallback } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Loader2,
  Gauge,
  Check,
  Settings,
} from "lucide-react";
import { extractYouTubeId, getEmbedVideoUrl } from "../../constants/curriculumData";

interface UnisoleVideoPlayerProps {
  url: string;
  title?: string;
  onWatched?: () => void;
  headerOverlay?: React.ReactNode;
}

interface YTWindow {
  YT?: {
    Player: new (
      el: HTMLElement | string,
      opts: {
        width?: string | number;
        height?: string | number;
        videoId: string;
        host?: string;
        playerVars?: Record<string, string | number>;
        events?: {
          onReady?: (e: { target: YTPlayerInstance }) => void;
          onStateChange?: (e: { data: number; target: YTPlayerInstance }) => void;
          onPlaybackQualityChange?: (e: { data: string; target: YTPlayerInstance }) => void;
          onError?: (e: { data: number }) => void;
        };
      }
    ) => YTPlayerInstance;
    PlayerState?: {
      ENDED: number;
      PLAYING: number;
      PAUSED: number;
      BUFFERING: number;
    };
  };
  onYouTubeIframeAPIReady?: () => void;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead?: boolean) => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getVolume: () => number;
  setVolume: (vol: number) => void;
  isMuted: () => boolean;
  mute: () => void;
  unMute: () => void;
  setPlaybackRate: (rate: number) => void;
  getPlaybackRate: () => number;
  getAvailablePlaybackRates: () => number[];
  getAvailableQualityLevels?: () => string[];
  getPlaybackQuality?: () => string;
  setPlaybackQuality?: (quality: string) => void;
  getIframe?: () => HTMLIFrameElement;
  destroy: () => void;
}

const SPEED_STORAGE_KEY = "unisole_video_speed";
const QUALITY_STORAGE_KEY = "unisole_video_quality";
const SPEED_OPTIONS: readonly number[] = [0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3];

const QUALITY_LABELS: Record<string, string> = {
  auto: "Auto",
  highres: "4K+",
  hd2160: "2160p (4K)",
  hd1440: "1440p (2K)",
  hd1080: "1080p HD",
  hd720: "720p HD",
  large: "480p",
  medium: "360p",
  small: "240p",
  tiny: "144p",
};

const QUALITY_SHORT_LABELS: Record<string, string> = {
  auto: "Auto",
  highres: "4K+",
  hd2160: "2160p",
  hd1440: "1440p",
  hd1080: "1080p",
  hd720: "720p",
  large: "480p",
  medium: "360p",
  small: "240p",
  tiny: "144p",
};

function readSavedQuality(): string {
  try {
    return localStorage.getItem(QUALITY_STORAGE_KEY) || "auto";
  } catch {
    return "auto";
  }
}

function writeSavedQuality(q: string) {
  try {
    localStorage.setItem(QUALITY_STORAGE_KEY, q);
  } catch {
    // ignore storage errors
  }
}

function readSavedSpeed(): number {
  try {
    const raw = localStorage.getItem(SPEED_STORAGE_KEY);
    const num = raw ? Number(raw) : 1;
    return SPEED_OPTIONS.includes(num) ? num : 1;
  } catch {
    return 1;
  }
}

function writeSavedSpeed(rate: number) {
  try {
    localStorage.setItem(SPEED_STORAGE_KEY, String(rate));
  } catch {
    // ignore storage errors
  }
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const total = Math.floor(sec);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeApi(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  const win = window as unknown as YTWindow;
  if (win.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise<void>((resolve) => {
    const prevReady = win.onYouTubeIframeAPIReady;
    win.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      resolve();
    };
    if (!document.getElementById("unisole-yt-iframe-api")) {
      const tag = document.createElement("script");
      tag.id = "unisole-yt-iframe-api";
      tag.src = "https://www.youtube.com/iframe_api";
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return ytApiPromise;
}

export default function UnisoleVideoPlayer({
  url,
  title,
  onWatched,
  headerOverlay,
}: UnisoleVideoPlayerProps) {
  const youtubeId = extractYouTubeId(url);
  const isDirectVideo = /\.(mp4|webm|ogg)(\?.*)?$/i.test(url.trim());

  const containerRef = useRef<HTMLDivElement | null>(null);
  const ytMountRef = useRef<HTMLDivElement | null>(null);
  const ytPlayerRef = useRef<YTPlayerInstance | null>(null);
  const htmlVideoRef = useRef<HTMLVideoElement | null>(null);
  const speedMenuRef = useRef<HTMLDivElement | null>(null);
  const qualityMenuRef = useRef<HTMLDivElement | null>(null);
  const hasFiredWatchedRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);

  const [ready, setReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(100);
  const [speed, setSpeed] = useState<number>(readSavedSpeed);
  const [availableRates, setAvailableRates] = useState<number[]>([...SPEED_OPTIONS]);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [quality, setQuality] = useState<string>(readSavedQuality);
  const [activeQuality, setActiveQuality] = useState<string>("auto");
  const [availableQualities, setAvailableQualities] = useState<string[]>([]);
  const [qualityMenuOpen, setQualityMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);

  const speedRef = useRef(speed);
  speedRef.current = speed;
  const qualityRef = useRef(quality);
  qualityRef.current = quality;

  const fireWatchedOnce = useCallback(() => {
    if (hasFiredWatchedRef.current) return;
    hasFiredWatchedRef.current = true;
    onWatched?.();
  }, [onWatched]);

  useEffect(() => {
    hasFiredWatchedRef.current = false;
  }, [url]);

  const bumpControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 3000);
  }, []);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!speedMenuOpen && !qualityMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (speedMenuOpen && speedMenuRef.current && !speedMenuRef.current.contains(e.target as Node)) {
        setSpeedMenuOpen(false);
      }
      if (qualityMenuOpen && qualityMenuRef.current && !qualityMenuRef.current.contains(e.target as Node)) {
        setQualityMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [speedMenuOpen, qualityMenuOpen]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const applySpeedToPlayer = useCallback((rate: number) => {
    if (ytPlayerRef.current) {
      try {
        const rates = ytPlayerRef.current.getAvailablePlaybackRates?.() || [];
        if (rates.length > 0) {
          setAvailableRates(rates);
          const supported = rates.includes(rate)
            ? rate
            : rates.reduce((best, r) => (r <= rate && r > best ? r : best), rates[0]);
          ytPlayerRef.current.setPlaybackRate(supported);
          return supported;
        }
        ytPlayerRef.current.setPlaybackRate(rate);
      } catch {
        // ignore
      }
    }
    if (htmlVideoRef.current) {
      htmlVideoRef.current.playbackRate = rate;
    }
    return rate;
  }, []);

  const syncQualitiesFromPlayer = useCallback((instance?: YTPlayerInstance | null) => {
    const p = instance ?? ytPlayerRef.current;
    if (!p) return;
    try {
      const levels = p.getAvailableQualityLevels?.() || [];
      if (levels.length > 0) {
        const filtered = levels.filter((lvl) => lvl && lvl !== "auto");
        setAvailableQualities((prev) => {
          if (prev.length === filtered.length && prev.every((v, i) => v === filtered[i])) {
            return prev;
          }
          return filtered;
        });
      }
      const current = p.getPlaybackQuality?.();
      if (current && current !== "unknown") {
        setActiveQuality(current);
      }
    } catch {
      // ignore
    }
  }, []);

  const applyQualityToPlayer = useCallback((nextQuality: string) => {
    const p = ytPlayerRef.current;
    if (!p) return;
    try {
      p.setPlaybackQuality?.(nextQuality === "auto" ? "default" : nextQuality);
      const current = p.getPlaybackQuality?.();
      if (nextQuality !== "auto") {
        setActiveQuality(nextQuality);
      } else if (current && current !== "unknown") {
        setActiveQuality(current);
      }
    } catch {
      // ignore
    }
  }, []);

  // Initialize YouTube IFrame API player
  useEffect(() => {
    if (!youtubeId) return;
    let cancelled = false;
    let pollTimer: number | null = null;

    setReady(false);
    setIsPlaying(false);
    setIsBuffering(true);
    setCurrentTime(0);
    setDuration(0);
    setAvailableQualities([]);
    setActiveQuality("auto");

    loadYouTubeApi().then(() => {
      const win = window as unknown as YTWindow;
      if (cancelled || !ytMountRef.current || !win.YT?.Player) return;
      ytMountRef.current.innerHTML = "";
      const mountEl = document.createElement("div");
      ytMountRef.current.appendChild(mountEl);

      const forceIframeSize = (instance: YTPlayerInstance) => {
        const iframe = instance.getIframe?.() || ytMountRef.current?.querySelector("iframe");
        if (iframe) {
          iframe.style.position = "absolute";
          iframe.style.top = "0";
          iframe.style.left = "0";
          iframe.style.width = "100%";
          iframe.style.height = "100%";
          iframe.style.border = "0";
          iframe.setAttribute("allow", "autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture");
        }
      };

      const player = new win.YT.Player(mountEl, {
        width: "100%",
        height: "100%",
        videoId: youtubeId,
        host: "https://www.youtube-nocookie.com",
        playerVars: {
          autoplay: 1,
          controls: 0,
          rel: 0,
          modestbranding: 1,
          iv_load_policy: 3,
          disablekb: 1,
          fs: 0,
          playsinline: 1,
          origin: typeof window !== "undefined" ? window.location.origin : "",
        },
        events: {
          onReady: (e) => {
            if (cancelled) return;
            ytPlayerRef.current = e.target;
            forceIframeSize(e.target);
            setReady(true);
            setIsBuffering(false);
            const dur = e.target.getDuration?.() || 0;
            if (dur > 0) setDuration(dur);
            setIsMuted(Boolean(e.target.isMuted?.()));
            setVolume(e.target.getVolume?.() ?? 100);
            applySpeedToPlayer(speedRef.current);
            syncQualitiesFromPlayer(e.target);
            if (qualityRef.current && qualityRef.current !== "auto") {
              applyQualityToPlayer(qualityRef.current);
            }
            try {
              e.target.playVideo();
            } catch {
              // Autoplay fallback handled by center Play button
            }
          },
          onStateChange: (e) => {
            if (cancelled) return;
            // 1 = PLAYING, 2 = PAUSED, 3 = BUFFERING, 0 = ENDED
            if (e.data === 1) {
              setIsPlaying(true);
              setIsBuffering(false);
              syncQualitiesFromPlayer(e.target);
              bumpControls();
            } else if (e.data === 2) {
              setIsPlaying(false);
              setIsBuffering(false);
              setControlsVisible(true);
            } else if (e.data === 3) {
              setIsBuffering(true);
            } else if (e.data === 0) {
              setIsPlaying(false);
              setIsBuffering(false);
              setControlsVisible(true);
              fireWatchedOnce();
            }
          },
          onPlaybackQualityChange: (e) => {
            if (cancelled) return;
            if (e.data && e.data !== "unknown") {
              setActiveQuality(e.data);
            }
            syncQualitiesFromPlayer(e.target);
          },
          onError: () => {
            if (!cancelled) setIsBuffering(false);
          },
        },
      });

      ytPlayerRef.current = player;
      forceIframeSize(player);

      pollTimer = window.setInterval(() => {
        if (cancelled || !ytPlayerRef.current) return;
        try {
          const t = ytPlayerRef.current.getCurrentTime?.() || 0;
          const d = ytPlayerRef.current.getDuration?.() || 0;
          setCurrentTime(t);
          if (d > 0) {
            setDuration(d);
            if (t / d >= 0.8) fireWatchedOnce();
          }
          syncQualitiesFromPlayer(ytPlayerRef.current);
        } catch {
          // ignore before ready
        }
      }, 300);
    });

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
  }, [youtubeId, applySpeedToPlayer, applyQualityToPlayer, syncQualitiesFromPlayer, bumpControls, fireWatchedOnce]);

  const togglePlay = () => {
    bumpControls();
    if (youtubeId && ytPlayerRef.current) {
      if (isPlaying) {
        ytPlayerRef.current.pauseVideo();
      } else {
        ytPlayerRef.current.playVideo();
      }
      return;
    }
    if (htmlVideoRef.current) {
      if (htmlVideoRef.current.paused) {
        htmlVideoRef.current.play().catch(() => {});
      } else {
        htmlVideoRef.current.pause();
      }
    }
  };

  const seekTo = (nextSec: number) => {
    bumpControls();
    const clamped = Math.max(0, Math.min(duration || 0, nextSec));
    setCurrentTime(clamped);
    if (youtubeId && ytPlayerRef.current) {
      ytPlayerRef.current.seekTo(clamped, true);
    } else if (htmlVideoRef.current) {
      htmlVideoRef.current.currentTime = clamped;
    }
  };

  const toggleMute = () => {
    bumpControls();
    if (youtubeId && ytPlayerRef.current) {
      if (isMuted) {
        ytPlayerRef.current.unMute();
        setIsMuted(false);
        if (volume === 0) {
          ytPlayerRef.current.setVolume(80);
          setVolume(80);
        }
      } else {
        ytPlayerRef.current.mute();
        setIsMuted(true);
      }
      return;
    }
    if (htmlVideoRef.current) {
      htmlVideoRef.current.muted = !htmlVideoRef.current.muted;
      setIsMuted(htmlVideoRef.current.muted);
    }
  };

  const handleVolumeChange = (nextVol: number) => {
    setVolume(nextVol);
    const muted = nextVol === 0;
    setIsMuted(muted);
    if (youtubeId && ytPlayerRef.current) {
      ytPlayerRef.current.setVolume(nextVol);
      if (muted) ytPlayerRef.current.mute();
      else ytPlayerRef.current.unMute();
    } else if (htmlVideoRef.current) {
      htmlVideoRef.current.volume = nextVol / 100;
      htmlVideoRef.current.muted = muted;
    }
  };

  const handleSelectSpeed = (nextSpeed: number) => {
    const applied = applySpeedToPlayer(nextSpeed);
    setSpeed(applied);
    writeSavedSpeed(applied);
    setSpeedMenuOpen(false);
  };

  const handleSelectQuality = (nextQuality: string) => {
    setQuality(nextQuality);
    writeSavedQuality(nextQuality);
    applyQualityToPlayer(nextQuality);
    setQualityMenuOpen(false);
  };

  const toggleFullscreen = async () => {
    bumpControls();
    try {
      if (!document.fullscreenElement && containerRef.current) {
        await containerRef.current.requestFullscreen();
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore fullscreen errors
    }
  };

  // Fallback for non-YouTube, non-MP4 embeds (e.g. Vimeo)
  if (!youtubeId && !isDirectVideo) {
    return (
      <div className="w-full h-full relative bg-black overflow-hidden">
        <iframe
          src={getEmbedVideoUrl(url)}
          title={title || "Curriculum Video"}
          className="w-full h-full border-0 absolute inset-0"
          allow="autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      </div>
    );
  }

  const maxNativeRate = youtubeId && availableRates.length > 0 ? Math.max(...availableRates) : 3;
  const displayedSpeeds = [...SPEED_OPTIONS];
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const anyMenuOpen = speedMenuOpen || qualityMenuOpen;
  const displayedQualityLabel =
    quality === "auto"
      ? activeQuality && activeQuality !== "auto" && QUALITY_SHORT_LABELS[activeQuality]
        ? `Auto (${QUALITY_SHORT_LABELS[activeQuality]})`
        : "Auto"
      : QUALITY_SHORT_LABELS[quality] || quality;

  return (
    <div
      ref={containerRef}
      onMouseMove={bumpControls}
      onContextMenu={(e) => e.preventDefault()}
      className="w-full h-full relative bg-black overflow-hidden select-none group"
      data-testid="unisole-video-player"
    >
      {/* Video layer (pointer-events-none prevents clicking YouTube logo/title/Watch on YouTube) */}
      {youtubeId ? (
        <div
          ref={ytMountRef}
          className="absolute inset-0 w-full h-full pointer-events-none [&>iframe]:absolute [&>iframe]:inset-0 [&>iframe]:w-full [&>iframe]:h-full [&>iframe]:border-0"
        />
      ) : (
        <video
          ref={htmlVideoRef}
          src={url}
          autoPlay
          playsInline
          onLoadedMetadata={(e) => {
            setDuration(e.currentTarget.duration || 0);
            e.currentTarget.playbackRate = speedRef.current;
            setReady(true);
            setIsBuffering(false);
          }}
          onPlay={() => setIsPlaying(true)}
          onPause={() => {
            setIsPlaying(false);
            setControlsVisible(true);
          }}
          onEnded={() => {
            setIsPlaying(false);
            setControlsVisible(true);
            fireWatchedOnce();
          }}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            setCurrentTime(el.currentTime);
            if (el.duration > 0 && el.currentTime / el.duration >= 0.8) {
              fireWatchedOnce();
            }
          }}
          className="w-full h-full object-contain pointer-events-none"
        />
      )}

      {/* Auto-hiding Top Header Overlay (← Title | Completed | UNISOLE) */}
      {headerOverlay && (
        <div
          className={`absolute inset-x-0 top-0 z-30 transition-opacity duration-200 bg-gradient-to-b from-black/90 via-black/55 to-transparent pb-5 ${
            controlsVisible || !isPlaying || anyMenuOpen
              ? "opacity-100"
              : "opacity-0 pointer-events-none"
          }`}
        >
          {headerOverlay}
        </div>
      )}

      {/* Full-surface transparent click-shield so students interact ONLY with Unisole controls */}
      <button
        type="button"
        aria-label={isPlaying ? "Pause video" : "Play video"}
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        className="absolute inset-0 z-10 w-full h-full cursor-pointer bg-transparent focus:outline-none"
      />

      {/* Buffering spinner */}
      {isBuffering && (
        <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none bg-black/30">
          <Loader2 className="w-10 h-10 text-sky-400 animate-spin" />
        </div>
      )}

      {/* Big center Play overlay when paused (hides YouTube's paused state) */}
      {!isPlaying && !isBuffering && (
        <div
          className={`absolute inset-0 z-20 flex items-center justify-center pointer-events-none transition-opacity ${
            ready ? "bg-black/45" : "bg-black/75"
          }`}
        >
          <div className="w-16 h-16 rounded-full bg-sky-500/95 text-slate-950 flex items-center justify-center shadow-2xl">
            <Play className="w-7 h-7 fill-slate-950 ml-0.5" />
          </div>
        </div>
      )}

      {/* Custom Bottom Unisole Player Control Bar */}
      <div
        className={`absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-black/95 via-black/75 to-transparent px-3 sm:px-4 pt-8 pb-2.5 transition-opacity duration-200 ${
          controlsVisible || !isPlaying || anyMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
        }`}
      >
        {/* Seek bar */}
        <div className="relative flex items-center mb-2">
          <div className="w-full h-1.5 rounded-full bg-white/25 overflow-hidden">
            <div
              className="h-full bg-sky-400 transition-[width] duration-100"
              style={{ width: `${progressPct}%` }}
            />
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(duration, 1)}
            step={0.1}
            value={Math.min(currentTime, duration || 0)}
            onChange={(e) => seekTo(Number(e.target.value))}
            aria-label="Seek video"
            className="absolute inset-0 w-full h-4 opacity-0 cursor-pointer"
          />
        </div>

        {/* Control buttons row */}
        <div className="flex items-center justify-between gap-2 text-white">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
            </button>

            <button
              type="button"
              onClick={() => seekTo(currentTime - 10)}
              aria-label="Back 10 seconds"
              title="Back 10s"
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => seekTo(currentTime + 10)}
              aria-label="Forward 10 seconds"
              title="Forward 10s"
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
            >
              <RotateCw className="w-4 h-4" />
            </button>

            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? "Unmute" : "Mute"}
                className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={isMuted ? 0 : volume}
                onChange={(e) => handleVolumeChange(Number(e.target.value))}
                aria-label="Volume"
                className="w-16 accent-sky-400 cursor-pointer"
              />
            </div>

            <span className="text-[11px] font-mono text-white/85 ml-1">
              {formatTime(currentTime)} / {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Quality Selector (YouTube videos only) */}
            {youtubeId && (
              <div ref={qualityMenuRef} className="relative">
                <button
                  type="button"
                  data-testid="video-quality-button"
                  aria-haspopup="menu"
                  aria-expanded={qualityMenuOpen}
                  onClick={() => {
                    syncQualitiesFromPlayer(ytPlayerRef.current);
                    setSpeedMenuOpen(false);
                    setQualityMenuOpen((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                >
                  <Settings className="w-3.5 h-3.5 text-sky-400" />
                  <span className="hidden sm:inline">{displayedQualityLabel}</span>
                </button>
                {qualityMenuOpen && (
                  <div
                    role="menu"
                    data-testid="video-quality-menu"
                    className="absolute right-0 bottom-full mb-2 w-36 rounded-xl bg-slate-900/95 border border-white/15 shadow-xl py-1 backdrop-blur-md z-40"
                  >
                    <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/50">
                      Quality
                    </div>
                    <button
                      type="button"
                      role="menuitemradio"
                      aria-checked={quality === "auto"}
                      onClick={() => handleSelectQuality("auto")}
                      className="w-full px-3 py-1.5 text-left text-xs font-semibold text-white hover:bg-white/10 flex items-center justify-between cursor-pointer"
                    >
                      <span>Auto</span>
                      {quality === "auto" && <Check className="w-3.5 h-3.5 text-sky-400" />}
                    </button>
                    {availableQualities.map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        role="menuitemradio"
                        aria-checked={quality === lvl}
                        onClick={() => handleSelectQuality(lvl)}
                        className="w-full px-3 py-1.5 text-left text-xs font-semibold text-white hover:bg-white/10 flex items-center justify-between cursor-pointer"
                      >
                        <span>{QUALITY_LABELS[lvl] || lvl}</span>
                        {quality === lvl && <Check className="w-3.5 h-3.5 text-sky-400" />}
                      </button>
                    ))}
                    {availableQualities.length === 0 && (
                      <div className="px-3 py-1.5 text-[11px] text-white/50">
                        Managed by YouTube
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Speed Selector */}
            <div ref={speedMenuRef} className="relative">
              <button
                type="button"
                data-testid="video-speed-button"
                aria-haspopup="menu"
                aria-expanded={speedMenuOpen}
                onClick={() => {
                  setQualityMenuOpen(false);
                  setSpeedMenuOpen((prev) => !prev);
                }}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
              >
                <Gauge className="w-3.5 h-3.5 text-sky-400" />
                <span>{speed}x</span>
              </button>
              {speedMenuOpen && (
                <div
                  role="menu"
                  data-testid="video-speed-menu"
                  className="absolute right-0 bottom-full mb-2 w-36 rounded-xl bg-slate-900/95 border border-white/15 shadow-xl py-1 backdrop-blur-md z-40"
                >
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-white/50">
                    Speed
                  </div>
                  {displayedSpeeds.map((rate) => {
                    const unsupported = Boolean(youtubeId && rate > maxNativeRate);
                    return (
                      <button
                        key={rate}
                        type="button"
                        role="menuitemradio"
                        aria-checked={speed === rate}
                        disabled={unsupported}
                        title={
                          unsupported
                            ? `YouTube limits playback speed to ${maxNativeRate}x`
                            : undefined
                        }
                        onClick={() => handleSelectSpeed(rate)}
                        className={`w-full px-3 py-1.5 text-left text-xs font-semibold flex items-center justify-between ${
                          unsupported
                            ? "text-white/35 cursor-not-allowed"
                            : "text-white hover:bg-white/10 cursor-pointer"
                        }`}
                      >
                        <span>{rate === 1 ? "1x (Normal)" : `${rate}x`}</span>
                        {speed === rate ? (
                          <Check className="w-3.5 h-3.5 text-sky-400" />
                        ) : unsupported ? (
                          <span className="text-[10px] font-normal text-white/35">
                            {maxNativeRate}x max
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
