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
  setSize?: (width: number, height: number) => void;
  getIframe?: () => HTMLIFrameElement;
  destroy: () => void;
}

const SPEED_STORAGE_KEY = "unisole_video_speed";
const SPEED_OPTIONS: readonly number[] = [0.75, 1, 1.25, 1.5, 1.75, 2];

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
  const hasFiredWatchedRef = useRef(false);
  const hideTimerRef = useRef<number | null>(null);
  const currentTimeRef = useRef(0);
  const pendingSeekRef = useRef<{ target: number; until: number } | null>(null);
  const seekDebounceRef = useRef<number | null>(null);
  const ytMaskTimerRef = useRef<number | null>(null);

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
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPseudoFullscreen, setIsPseudoFullscreen] = useState(false);
  const [isPortraitViewport, setIsPortraitViewport] = useState(
    () => typeof window !== "undefined" && window.innerHeight > window.innerWidth
  );
  const [showYtMask, setShowYtMask] = useState(true);
  const [controlsVisible, setControlsVisible] = useState(true);

  const speedRef = useRef(speed);
  speedRef.current = speed;

  const fireWatchedOnce = useCallback(() => {
    if (hasFiredWatchedRef.current) return;
    hasFiredWatchedRef.current = true;
    onWatched?.();
  }, [onWatched]);

  useEffect(() => {
    hasFiredWatchedRef.current = false;
    currentTimeRef.current = 0;
    pendingSeekRef.current = null;
    setShowYtMask(true);
    if (ytMaskTimerRef.current !== null) {
      window.clearTimeout(ytMaskTimerRef.current);
      ytMaskTimerRef.current = null;
    }
    if (seekDebounceRef.current !== null) {
      window.clearTimeout(seekDebounceRef.current);
      seekDebounceRef.current = null;
    }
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
      if (seekDebounceRef.current !== null) window.clearTimeout(seekDebounceRef.current);
      if (ytMaskTimerRef.current !== null) window.clearTimeout(ytMaskTimerRef.current);
    };
  }, []);

  const triggerYtMask = useCallback(() => {
    setShowYtMask(true);
    if (ytMaskTimerRef.current !== null) {
      window.clearTimeout(ytMaskTimerRef.current);
    }
    ytMaskTimerRef.current = window.setTimeout(() => {
      setShowYtMask(false);
      ytMaskTimerRef.current = null;
    }, 5000);
  }, []);

  useEffect(() => {
    if (!speedMenuOpen) return;
    const onDocClick = (e: MouseEvent) => {
      if (speedMenuRef.current && !speedMenuRef.current.contains(e.target as Node)) {
        setSpeedMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [speedMenuOpen]);

  useEffect(() => {
    let lockTimer: number | null = null;
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const nativeActive = Boolean(doc.fullscreenElement || doc.webkitFullscreenElement);
      setIsFullscreen(nativeActive);
      if (nativeActive) {
        // Some Android builds reject orientation.lock() if called on the same tick
        // as requestFullscreen(); retry briefly after fullscreen settles.
        lockTimer = window.setTimeout(() => {
          try {
            (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })
              ?.lock?.("landscape")
              ?.catch(() => {});
          } catch {
            // ignore
          }
        }, 120);
      } else {
        try {
          (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
        } catch {
          // ignore
        }
      }
    };
    const onViewportChange = () => {
      setIsPortraitViewport(window.innerHeight > window.innerWidth);
    };
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    window.addEventListener("resize", onViewportChange);
    window.addEventListener("orientationchange", onViewportChange);
    return () => {
      if (lockTimer !== null) window.clearTimeout(lockTimer);
      document.removeEventListener("fullscreenchange", onFsChange);
      document.removeEventListener("webkitfullscreenchange", onFsChange);
      window.removeEventListener("resize", onViewportChange);
      window.removeEventListener("orientationchange", onViewportChange);
    };
  }, []);

  // Lock body scroll and allow Escape to exit pseudo-fullscreen (iOS Safari fallback)
  useEffect(() => {
    if (!isPseudoFullscreen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsPseudoFullscreen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isPseudoFullscreen]);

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

    loadYouTubeApi().then(() => {
      const win = window as unknown as YTWindow;
      if (cancelled || !ytMountRef.current || !win.YT?.Player) return;
      const mountHost = ytMountRef.current;
      mountHost.innerHTML = "";
      const mountEl = document.createElement("div");
      mountHost.appendChild(mountEl);

      const syncIframeSize = (instance?: YTPlayerInstance | null) => {
        const p = instance ?? ytPlayerRef.current;
        const rect = mountHost.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          try {
            p?.setSize?.(Math.ceil(rect.width), Math.ceil(rect.height));
          } catch {
            // ignore before ready
          }
        }
        const iframe = p?.getIframe?.() || mountHost.querySelector("iframe");
        if (iframe) {
          iframe.style.display = "block";
          iframe.style.position = "absolute";
          iframe.style.top = "0";
          iframe.style.left = "0";
          iframe.style.width = "100%";
          iframe.style.height = "100%";
          iframe.style.minWidth = "100%";
          iframe.style.minHeight = "100%";
          iframe.style.maxWidth = "none";
          iframe.style.maxHeight = "none";
          iframe.style.border = "0";
          iframe.removeAttribute("width");
          iframe.removeAttribute("height");
          iframe.setAttribute(
            "allow",
            "autoplay; accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          );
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
            syncIframeSize(e.target);
            setReady(true);
            setIsBuffering(false);
            const dur = e.target.getDuration?.() || 0;
            if (dur > 0) setDuration(dur);
            setIsMuted(Boolean(e.target.isMuted?.()));
            setVolume(e.target.getVolume?.() ?? 100);
            applySpeedToPlayer(speedRef.current);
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
              triggerYtMask();
              bumpControls();
            } else if (e.data === 2) {
              setIsPlaying(false);
              setIsBuffering(false);
              setShowYtMask(true);
              setControlsVisible(true);
            } else if (e.data === 3) {
              setIsBuffering(true);
            } else if (e.data === 0) {
              setIsPlaying(false);
              setIsBuffering(false);
              setShowYtMask(true);
              setControlsVisible(true);
              fireWatchedOnce();
            }
          },
          onError: () => {
            if (!cancelled) setIsBuffering(false);
          },
        },
      });

      ytPlayerRef.current = player;
      syncIframeSize(player);

      let resizeObserver: ResizeObserver | null = null;
      if (typeof ResizeObserver !== "undefined") {
        resizeObserver = new ResizeObserver(() => {
          if (!cancelled) syncIframeSize(ytPlayerRef.current);
        });
        resizeObserver.observe(mountHost);
      }
      const onWinResize = () => {
        if (!cancelled) syncIframeSize(ytPlayerRef.current);
      };
      window.addEventListener("resize", onWinResize);
      window.addEventListener("orientationchange", onWinResize);
      // Store cleanup hook on mountHost dataset via closure
      const cleanupResize = () => {
        resizeObserver?.disconnect();
        window.removeEventListener("resize", onWinResize);
        window.removeEventListener("orientationchange", onWinResize);
      };
      (mountHost as HTMLDivElement & { __unisoleCleanupResize?: () => void }).__unisoleCleanupResize = cleanupResize;

      pollTimer = window.setInterval(() => {
        if (cancelled || !ytPlayerRef.current) return;
        try {
          const t = ytPlayerRef.current.getCurrentTime?.() || 0;
          const d = ytPlayerRef.current.getDuration?.() || 0;
          const pending = pendingSeekRef.current;
          if (pending) {
            const settled = Math.abs(t - pending.target) <= 1.5;
            const expired = Date.now() >= pending.until;
            if (settled || expired) {
              pendingSeekRef.current = null;
              currentTimeRef.current = t;
              setCurrentTime(t);
            }
          } else {
            currentTimeRef.current = t;
            setCurrentTime(t);
          }
          if (d > 0) {
            setDuration(d);
            const watchedTime = pendingSeekRef.current ? pendingSeekRef.current.target : t;
            if (watchedTime / d >= 0.8) fireWatchedOnce();
          }
        } catch {
          // ignore before ready
        }
      }, 300);
    });

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      if (ytMountRef.current) {
        const el = ytMountRef.current as HTMLDivElement & { __unisoleCleanupResize?: () => void };
        el.__unisoleCleanupResize?.();
        delete el.__unisoleCleanupResize;
      }
      if (ytPlayerRef.current) {
        try {
          ytPlayerRef.current.destroy();
        } catch {
          // ignore
        }
        ytPlayerRef.current = null;
      }
    };
  }, [youtubeId, applySpeedToPlayer, bumpControls, fireWatchedOnce, triggerYtMask]);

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

  const getEffectiveDuration = () => {
    if (duration > 0) return duration;
    if (youtubeId && ytPlayerRef.current) {
      try {
        return ytPlayerRef.current.getDuration?.() || 0;
      } catch {
        return 0;
      }
    }
    return htmlVideoRef.current?.duration || 0;
  };

  const commitSeek = (target: number) => {
    if (youtubeId && ytPlayerRef.current) {
      try {
        ytPlayerRef.current.seekTo(target, true);
      } catch {
        // ignore before ready
      }
    } else if (htmlVideoRef.current) {
      htmlVideoRef.current.currentTime = target;
    }
  };

  const seekTo = (nextSec: number) => {
    bumpControls();
    if (seekDebounceRef.current !== null) {
      window.clearTimeout(seekDebounceRef.current);
      seekDebounceRef.current = null;
    }
    const maxDur = getEffectiveDuration();
    const clamped = Math.max(0, maxDur > 0 ? Math.min(maxDur, nextSec) : nextSec);
    currentTimeRef.current = clamped;
    pendingSeekRef.current = { target: clamped, until: Date.now() + 1200 };
    setCurrentTime(clamped);
    commitSeek(clamped);
  };

  const skipBy = (deltaSec: number) => {
    bumpControls();
    const base =
      pendingSeekRef.current && Date.now() < pendingSeekRef.current.until
        ? pendingSeekRef.current.target
        : currentTimeRef.current;
    const maxDur = getEffectiveDuration();
    const nextTarget = Math.max(0, maxDur > 0 ? Math.min(maxDur, base + deltaSec) : base + deltaSec);
    currentTimeRef.current = nextTarget;
    pendingSeekRef.current = { target: nextTarget, until: Date.now() + 1500 };
    setCurrentTime(nextTarget);

    if (seekDebounceRef.current !== null) {
      window.clearTimeout(seekDebounceRef.current);
    }
    seekDebounceRef.current = window.setTimeout(() => {
      seekDebounceRef.current = null;
      commitSeek(nextTarget);
    }, 120);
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

  const effectiveFullscreen = isFullscreen || isPseudoFullscreen;

  const toggleFullscreen = async () => {
    bumpControls();
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const el = containerRef.current as (HTMLDivElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    }) | null;

    if (effectiveFullscreen) {
      if (doc.fullscreenElement) {
        try {
          await doc.exitFullscreen();
        } catch {
          // ignore
        }
      } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
        try {
          await doc.webkitExitFullscreen();
        } catch {
          // ignore
        }
      }
      setIsPseudoFullscreen(false);
      try {
        (screen.orientation as ScreenOrientation & { unlock?: () => void })?.unlock?.();
      } catch {
        // ignore
      }
      return;
    }

    if (el?.requestFullscreen) {
      try {
        await el.requestFullscreen();
        try {
          await (screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> })?.lock?.("landscape");
        } catch {
          // orientation lock not supported on all browsers/devices
        }
        return;
      } catch {
        // fall through to pseudo-fullscreen
      }
    } else if (el?.webkitRequestFullscreen) {
      try {
        await el.webkitRequestFullscreen();
        return;
      } catch {
        // fall through to pseudo-fullscreen
      }
    }

    // Fallback for iOS Safari & WebViews where div.requestFullscreen() is unsupported
    setIsPseudoFullscreen(true);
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

  const displayedSpeeds = youtubeId
    ? availableRates.filter((r) => r >= 0.75 && r <= 2)
    : [...SPEED_OPTIONS];
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const rotatePseudoLandscape = isPseudoFullscreen && isPortraitViewport;

  return (
    <div
      ref={containerRef}
      onMouseMove={bumpControls}
      onTouchStart={bumpControls}
      onContextMenu={(e) => e.preventDefault()}
      style={
        rotatePseudoLandscape
          ? {
              position: "fixed",
              top: "50%",
              left: "50%",
              width: "100dvh",
              height: "100vw",
              transform: "translate(-50%, -50%) rotate(90deg)",
              zIndex: 9999,
            }
          : undefined
      }
      className={`bg-black overflow-hidden select-none group flex items-center justify-center ${
        isPseudoFullscreen && !rotatePseudoLandscape
          ? "fixed inset-0 z-[9999] w-screen h-[100dvh]"
          : rotatePseudoLandscape
          ? ""
          : "w-full h-full relative"
      }`}
      data-testid="unisole-video-player"
    >
      {/* Video layer (pointer-events-none prevents clicking YouTube logo/title/Watch on YouTube) */}
      {youtubeId ? (
        <div
          ref={ytMountRef}
          className={`relative overflow-hidden pointer-events-none [&>iframe]:!block [&>iframe]:!absolute [&>iframe]:!inset-0 [&>iframe]:!w-full [&>iframe]:!h-full [&>iframe]:!min-w-full [&>iframe]:!min-h-full [&>iframe]:!border-0 ${
            effectiveFullscreen ? "w-full max-h-full aspect-video" : "w-full h-full"
          }`}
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
            const pending = pendingSeekRef.current;
            if (pending) {
              const settled = Math.abs(el.currentTime - pending.target) <= 1.5;
              const expired = Date.now() >= pending.until;
              if (settled || expired) {
                pendingSeekRef.current = null;
                currentTimeRef.current = el.currentTime;
                setCurrentTime(el.currentTime);
              }
            } else {
              currentTimeRef.current = el.currentTime;
              setCurrentTime(el.currentTime);
            }
            if (el.duration > 0 && el.currentTime / el.duration >= 0.8) {
              fireWatchedOnce();
            }
          }}
          className="w-full h-full object-contain pointer-events-none"
        />
      )}

      {/* 5-second top/bottom black mask to hide YouTube's title & logo overlay while it fades */}
      {youtubeId && (
        <>
          <div
            aria-hidden="true"
            className={`absolute inset-x-0 top-0 h-[15%] bg-black z-20 pointer-events-none transition-opacity duration-500 ${
              showYtMask || !isPlaying ? "opacity-100" : "opacity-0"
            }`}
          />
          <div
            aria-hidden="true"
            className={`absolute inset-x-0 bottom-0 h-[15%] bg-black z-20 pointer-events-none transition-opacity duration-500 ${
              showYtMask || !isPlaying ? "opacity-100" : "opacity-0"
            }`}
          />
        </>
      )}

      {/* Auto-hiding Top Header Overlay (← Title | Completed | UNISOLE) */}
      {headerOverlay && (
        <div
          className={`absolute inset-x-0 top-0 z-30 transition-opacity duration-200 bg-gradient-to-b from-black/90 via-black/55 to-transparent pb-5 ${
            controlsVisible || !isPlaying || speedMenuOpen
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

      {/* Big center Play overlay when paused (dims YouTube's paused state cleanly) */}
      {!isPlaying && !isBuffering && (
        <div
          className={`absolute inset-0 z-20 flex items-center justify-center pointer-events-none transition-opacity ${
            ready ? "bg-black/65 backdrop-blur-[2px]" : "bg-black/80"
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
          controlsVisible || !isPlaying || speedMenuOpen ? "opacity-100" : "opacity-0 pointer-events-none"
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
              onClick={() => skipBy(-10)}
              aria-label="Back 10 seconds"
              title="Back 10s"
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => skipBy(10)}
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
            {/* Speed Selector */}
            <div ref={speedMenuRef} className="relative">
              <button
                type="button"
                data-testid="video-speed-button"
                aria-haspopup="menu"
                aria-expanded={speedMenuOpen}
                onClick={() => setSpeedMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
              >
                <Gauge className="w-3.5 h-3.5 text-sky-400" />
                <span>{speed}x</span>
              </button>
              {speedMenuOpen && (
                <div
                  role="menu"
                  data-testid="video-speed-menu"
                  className="absolute right-0 bottom-full mb-2 w-28 rounded-xl bg-slate-900/95 border border-white/15 shadow-xl py-1 backdrop-blur-md z-40"
                >
                  {displayedSpeeds.map((rate) => (
                    <button
                      key={rate}
                      type="button"
                      role="menuitemradio"
                      aria-checked={speed === rate}
                      onClick={() => handleSelectSpeed(rate)}
                      className="w-full px-3 py-1.5 text-left text-xs font-semibold text-white hover:bg-white/10 flex items-center justify-between cursor-pointer"
                    >
                      <span>{rate === 1 ? "1x (Normal)" : `${rate}x`}</span>
                      {speed === rate && <Check className="w-3.5 h-3.5 text-sky-400" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={effectiveFullscreen ? "Exit fullscreen" : "Fullscreen"}
              className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
            >
              {effectiveFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
