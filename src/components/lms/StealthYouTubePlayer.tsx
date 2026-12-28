import React, { memo, useCallback, useEffect, useRef, useState } from "react";
import { trackEvent } from "../../lib/analytics";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Loader2,
  AlertCircle,
  RotateCcw,
} from "lucide-react";
import { getEmbedVideoUrl } from "../../constants/curriculumData";

interface StealthYouTubePlayerProps {
  videoUrl: string;
  title?: string;
  onWatched?: () => void;
}

type PlayerStatus =
  | "idle"
  | "loading"
  | "ready"
  | "playing"
  | "paused"
  | "buffering"
  | "ended"
  | "error";

declare global {
  interface Window {
    YT?: any;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let ytApiPromise: Promise<any> | null = null;

function loadYouTubeIframeApi(): Promise<any> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Window unavailable"));
  }
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve, reject) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      if (window.YT && window.YT.Player) {
        resolve(window.YT);
      } else {
        ytApiPromise = null;
        reject(new Error("YouTube IFrame API failed to initialize"));
      }
    };

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src*="youtube.com/iframe_api"]'
    );
    if (existingScript) {
      // Script tag already in DOM; if YT already loaded between check and now, resolve immediately
      if (window.YT && window.YT.Player) {
        resolve(window.YT);
      }
      return;
    }

    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.async = true;
    script.onerror = () => {
      ytApiPromise = null;
      reject(new Error("Failed to load YouTube player script"));
    };
    document.head.appendChild(script);
  });

  return ytApiPromise;
}

export function extractYouTubeVideoId(url?: string): string | null {
  if (!url || !url.trim()) return null;
  const match = url.match(
    /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:embed\/|v\/|shorts\/|live\/|watch\?v=|watch\?.+&v=))([\w-]{11})/
  );
  return match?.[1] || null;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

const SPEED_OPTIONS = [1, 1.25, 1.5, 2] as const;

interface ControlBarProps {
  status: PlayerStatus;
  duration: number;
  isMuted: boolean;
  playbackRate: number;
  isFullscreen: boolean;
  playerRef: React.MutableRefObject<any>;
  onTogglePlay: () => void;
  onToggleMute: () => void;
  onCycleSpeed: () => void;
  onToggleFullscreen: () => void;
  onWatchedProgress: () => void;
  onDurationUpdate: (dur: number) => void;
}

const YouTubeControlBar = memo(function YouTubeControlBar({
  status,
  duration,
  isMuted,
  playbackRate,
  isFullscreen,
  playerRef,
  onTogglePlay,
  onToggleMute,
  onCycleSpeed,
  onToggleFullscreen,
  onWatchedProgress,
  onDurationUpdate,
}: ControlBarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const isDraggingRef = useRef(false);

  const [currentTime, setCurrentTime] = useState(0);
  const [bufferedFraction, setBufferedFraction] = useState(0);
  const [dragTime, setDragTime] = useState<number | null>(null);

  const isReady = status !== "idle" && status !== "loading" && status !== "error";
  const isPlaying = status === "playing";

  // Reset local time when player goes back to loading/ready (new video)
  useEffect(() => {
    if (status === "loading" || status === "idle") {
      setCurrentTime(0);
      setBufferedFraction(0);
      setDragTime(null);
      isDraggingRef.current = false;
    } else if (status === "ended" && duration > 0) {
      setCurrentTime(duration);
    }
  }, [status, duration]);

  // Poll currentTime & bufferedFraction every 250ms ONLY while playing
  useEffect(() => {
    if (status !== "playing") return;

    const tick = () => {
      const p = playerRef.current;
      if (!p || typeof p.getCurrentTime !== "function") return;
      if (isDraggingRef.current) return;

      const curr = Number(p.getCurrentTime() || 0);
      const dur = Number(p.getDuration?.() || 0);
      const loaded = Number(p.getVideoLoadedFraction?.() || 0);

      setCurrentTime((prev) => (Math.abs(prev - curr) >= 0.2 ? curr : prev));
      setBufferedFraction((prev) =>
        Math.abs(prev - loaded) >= 0.01 ? Math.max(0, Math.min(1, loaded)) : prev
      );

      if (dur > 0) {
        onDurationUpdate(dur);
        if (curr / dur >= 0.8) {
          onWatchedProgress();
        }
      }
    };

    tick();
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [status, playerRef, onDurationUpdate, onWatchedProgress]);

  const computeTimeFromPointer = (clientX: number): number => {
    const el = trackRef.current;
    if (!el || duration <= 0) return 0;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    return ratio * duration;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isReady || duration <= 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    isDraggingRef.current = true;
    setDragTime(computeTimeFromPointer(e.clientX));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    setDragTime(computeTimeFromPointer(e.clientX));
  };

  const finishSeek = (clientX: number) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    const targetTime = computeTimeFromPointer(clientX);
    setDragTime(null);
    setCurrentTime(targetTime);
    playerRef.current?.seekTo?.(targetTime, true);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    finishSeek(e.clientX);
  };

  const handlePointerCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    isDraggingRef.current = false;
    setDragTime(null);
  };

  const shownTime = dragTime !== null ? dragTime : currentTime;
  const playedPct =
    duration > 0 ? Math.max(0, Math.min(100, (shownTime / duration) * 100)) : 0;
  const bufferedPct = Math.max(0, Math.min(100, bufferedFraction * 100));

  return (
    <div className="shrink-0 bg-slate-950 border-t border-white/10 px-2 sm:px-3 py-1.5 sm:py-2 flex items-center gap-1 sm:gap-2.5 text-white">
      <button
        type="button"
        onClick={onTogglePlay}
        disabled={!isReady}
        aria-label={isPlaying ? "Pause" : "Play"}
        className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:p-1.5 flex items-center justify-center rounded-lg hover:bg-white/15 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
      >
        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
      </button>

      <span className="text-[11px] font-mono text-slate-300 tabular-nums shrink-0">
        {formatTime(shownTime)} / {formatTime(duration)}
      </span>

      {/* Pointer-driven seek bar with buffered & played tracks */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="Seek video"
        aria-valuemin={0}
        aria-valuemax={Math.round(duration)}
        aria-valuenow={Math.round(shownTime)}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        className={`flex-1 min-w-[60px] h-11 sm:h-7 flex items-center touch-none select-none ${
          isReady && duration > 0 ? "cursor-pointer" : "opacity-40 cursor-not-allowed"
        }`}
      >
        <div className="relative w-full h-1.5 rounded-full bg-white/15 overflow-visible">
          {/* Buffered progress */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-white/30 transition-[width] duration-150"
            style={{ width: `${bufferedPct}%` }}
          />
          {/* Played / dragged progress */}
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-sky-400"
            style={{ width: `${playedPct}%` }}
          />
          {/* Thumb */}
          <div
            className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-sky-400 shadow ring-2 ring-slate-950"
            style={{ left: `${playedPct}%` }}
          />
        </div>
      </div>

      <button
        type="button"
        onClick={onCycleSpeed}
        disabled={!isReady}
        className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 px-2 py-1 flex items-center justify-center rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-bold tabular-nums cursor-pointer disabled:opacity-40 shrink-0"
        title="Playback speed"
      >
        {playbackRate}x
      </button>

      <button
        type="button"
        onClick={onToggleMute}
        disabled={!isReady}
        aria-label={isMuted ? "Unmute" : "Mute"}
        className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:p-1.5 flex items-center justify-center rounded-lg hover:bg-white/15 transition-colors cursor-pointer disabled:opacity-40 shrink-0"
      >
        {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
      </button>

      <button
        type="button"
        onClick={onToggleFullscreen}
        aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
        className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 sm:p-1.5 flex items-center justify-center rounded-lg hover:bg-white/15 transition-colors cursor-pointer shrink-0"
      >
        {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
      </button>
    </div>
  );
});

export default function StealthYouTubePlayer({
  videoUrl,
  title,
  onWatched,
}: StealthYouTubePlayerProps) {
  const videoId = extractYouTubeVideoId(videoUrl);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const mountedVideoIdRef = useRef<string | null>(null);
  const hasFiredWatchedRef = useRef(false);
  const onWatchedRef = useRef(onWatched);
  onWatchedRef.current = onWatched;

  const [status, setStatus] = useState<PlayerStatus>(videoId ? "loading" : "idle");
  const [hasStarted, setHasStarted] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isStalled, setIsStalled] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fireWatchedOnce = useCallback(() => {
    if (hasFiredWatchedRef.current) return;
    hasFiredWatchedRef.current = true;
    onWatchedRef.current?.();
  }, []);

  const handleDurationUpdate = useCallback((dur: number) => {
    setDuration((prev) => (prev !== dur && dur > 0 ? dur : prev));
  }, []);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  const milestonesRef = useRef<Set<number>>(new Set());
  const firedStartRef = useRef(false);

  // Create YT.Player ONCE per mount; destroy on unmount
  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;
    mountedVideoIdRef.current = videoId;

    async function initPlayer() {
      try {
        setStatus("loading");
        const YT = await loadYouTubeIframeApi();
        if (cancelled || !mountRef.current) return;

        mountRef.current.innerHTML = "";
        const targetEl = document.createElement("div");
        targetEl.className = "w-full h-full";
        mountRef.current.appendChild(targetEl);

        const initialId = mountedVideoIdRef.current || videoId;
        const player = new YT.Player(targetEl, {
          host: "https://www.youtube-nocookie.com",
          videoId: initialId,
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (e: any) => {
              if (cancelled) return;
              playerRef.current = e.target;
              setStatus("ready");
              const dur = Number(e.target.getDuration?.() || 0);
              if (dur > 0) setDuration(dur);
              setIsMuted(Boolean(e.target.isMuted?.()));
            },
            onStateChange: (e: any) => {
              if (cancelled) return;
              const state = e.data;
              const dur = Number(e.target.getDuration?.() || 0);
              if (dur > 0) setDuration(dur);

              if (state === YT.PlayerState.PLAYING) {
                setStatus("playing");
                setHasStarted(true);
                if (!firedStartRef.current) {
                  firedStartRef.current = true;
                  trackEvent("video_started", {
                    videoId: mountedVideoIdRef.current || videoId,
                    duration: dur,
                  });
                }
              } else if (state === YT.PlayerState.PAUSED) {
                setStatus("paused");
                const ct = Number(e.target.getCurrentTime?.() || 0);
                trackEvent("video_paused", {
                  videoId: mountedVideoIdRef.current || videoId,
                  currentTime: Math.round(ct),
                  duration: Math.round(dur),
                  percent: dur > 0 ? Math.round((ct / dur) * 100) : 0,
                });
              } else if (state === YT.PlayerState.BUFFERING) {
                setStatus("buffering");
              } else if (state === YT.PlayerState.CUED) {
                setStatus("ready");
              } else if (state === YT.PlayerState.ENDED) {
                setStatus("ended");
                fireWatchedOnce();
                trackEvent("video_completed", {
                  videoId: mountedVideoIdRef.current || videoId,
                  duration: Math.round(dur),
                });
              } else if (state === -1) {
                // UNSTARTED
                setStatus((prev) => (prev === "loading" ? "loading" : "ready"));
              }
            },
            onError: () => {
              if (cancelled) return;
              setStatus("error");
              setErrorMsg("This video could not be loaded. Please check the link or try again.");
            },
          },
        });

        playerRef.current = player;
      } catch (err: any) {
        if (!cancelled) {
          setStatus("error");
          setErrorMsg(err?.message || "Failed to initialize video player.");
        }
      }
    }

    initPlayer();

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy?.();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
      mountedVideoIdRef.current = null;
    };
    // Intentionally run once per mount; lesson switches use cueVideoById below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch lessons using cueVideoById without re-creating YT.Player
  useEffect(() => {
    hasFiredWatchedRef.current = false;
    firedStartRef.current = false;
    milestonesRef.current = new Set();
    setHasStarted(false);
    setDuration(0);
    setPlaybackRate(1);
    setIsStalled(false);
    setErrorMsg(null);

    if (!videoId) {
      setStatus("idle");
      return;
    }

    if (mountedVideoIdRef.current && mountedVideoIdRef.current !== videoId && playerRef.current?.cueVideoById) {
      mountedVideoIdRef.current = videoId;
      setStatus("loading");
      try {
        playerRef.current.cueVideoById(videoId);
      } catch {
        // Fallback if player not yet ready
      }
    }
  }, [videoId, videoUrl]);

  // Mixpanel YouTube progress milestones (25%, 50%, 75%, 90% completed)
  useEffect(() => {
    if (status !== "playing") return;
    const interval = window.setInterval(() => {
      const p = playerRef.current;
      if (!p?.getCurrentTime || !p?.getDuration) return;
      const ct = Number(p.getCurrentTime() || 0);
      const dur = Number(p.getDuration() || 0);
      if (dur <= 0) return;
      const pct = Math.floor((ct / dur) * 100);
      for (const mark of [25, 50, 75]) {
        if (pct >= mark && !milestonesRef.current.has(mark)) {
          milestonesRef.current.add(mark);
          trackEvent(`video_progress_${mark}`, {
            videoId: mountedVideoIdRef.current || videoId,
            currentTime: Math.round(ct),
            duration: Math.round(dur),
            percent: mark,
          });
        }
      }
      if (pct >= 90 && !milestonesRef.current.has(90)) {
        milestonesRef.current.add(90);
        trackEvent("video_completed", {
          videoId: mountedVideoIdRef.current || videoId,
          duration: Math.round(dur),
          percent: pct,
        });
      }
    }, 5000);
    return () => window.clearInterval(interval);
  }, [status, videoId]);

  // Stall detection: if buffering > 8s, show Slow connection + Retry
  useEffect(() => {
    if (status !== "buffering") {
      setIsStalled(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setIsStalled(true);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [status]);

  const togglePlay = useCallback(() => {
    const p = playerRef.current;
    if (!p || status === "idle" || status === "loading" || status === "error") return;
    if (status === "playing") {
      p.pauseVideo?.();
    } else {
      p.playVideo?.();
    }
  }, [status]);

  const toggleMute = useCallback(() => {
    const p = playerRef.current;
    if (!p || status === "idle" || status === "loading" || status === "error") return;
    if (isMuted) {
      p.unMute?.();
      setIsMuted(false);
    } else {
      p.mute?.();
      setIsMuted(true);
    }
  }, [isMuted, status]);

  const cycleSpeed = useCallback(() => {
    const p = playerRef.current;
    if (!p || status === "idle" || status === "loading" || status === "error") return;
    const idx = SPEED_OPTIONS.indexOf(playbackRate as any);
    const nextRate = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    p.setPlaybackRate?.(nextRate);
    setPlaybackRate(nextRate);
  }, [playbackRate, status]);

  const toggleFullscreen = useCallback(() => {
    const el = wrapperRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  }, []);

  const handleRetryStall = useCallback(() => {
    const p = playerRef.current;
    if (!p || !videoId) return;
    const resumeAt = Math.max(0, Number(p.getCurrentTime?.() || 0));
    setIsStalled(false);
    setStatus("buffering");
    p.loadVideoById?.({ videoId, startSeconds: resumeAt });
  }, [videoId]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;

    if (e.code === "Space") {
      e.preventDefault();
      togglePlay();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const p = playerRef.current;
      if (p?.getCurrentTime && p?.seekTo) {
        p.seekTo(Math.max(0, Number(p.getCurrentTime() || 0) - 5), true);
      }
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      const p = playerRef.current;
      if (p?.getCurrentTime && p?.seekTo) {
        const curr = Number(p.getCurrentTime() || 0);
        const next = duration > 0 ? Math.min(duration, curr + 5) : curr + 5;
        p.seekTo(next, true);
      }
    } else if (e.key === "f" || e.key === "F") {
      e.preventDefault();
      toggleFullscreen();
    } else if (e.key === "m" || e.key === "M") {
      e.preventDefault();
      toggleMute();
    }
  };

  // Direct MP4 or non-YouTube embed fallback
  if (!videoId) {
    const isDirectFile = /\.(mp4|webm|ogg)(\?.*)?$/i.test(videoUrl);
    if (isDirectFile) {
      return (
        <video
          src={videoUrl}
          title={title || "Curriculum Video"}
          controls
          playsInline
          controlsList="nodownload"
          onEnded={fireWatchedOnce}
          onTimeUpdate={(e) => {
            const el = e.currentTarget;
            if (el.duration > 0 && el.currentTime / el.duration >= 0.8) {
              fireWatchedOnce();
            }
          }}
          className="w-full h-full object-contain bg-black"
        />
      );
    }
    return (
      <iframe
        src={getEmbedVideoUrl(videoUrl)}
        title={title || "Curriculum Video"}
        className="w-full h-full border-0 absolute inset-0"
        loading="lazy"
        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
      />
    );
  }

  if (status === "error" || errorMsg) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-300 p-6 text-center gap-2">
        <AlertCircle className="w-7 h-7 text-rose-400" />
        <p className="text-sm font-medium">{errorMsg || "Video playback error."}</p>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      tabIndex={0}
      onKeyDown={handleKeyDown}
      data-testid="stealth-youtube-player"
      className="w-full h-full flex flex-col bg-black select-none overflow-hidden focus:outline-none"
    >
      {/* Video frame */}
      <div className="flex-1 min-h-0 relative bg-black">
        {/* YouTube IFrame mount (controls=0, nocookie host) */}
        <div ref={mountRef} className="w-full h-full" />

        {/* Pre-playback poster cover: shown ONLY before first play, removed permanently once started */}
        {!hasStarted && (
          <div
            onClick={togglePlay}
            onDoubleClick={toggleFullscreen}
            className="absolute inset-0 z-10 cursor-pointer flex flex-col items-center justify-center gap-3 bg-slate-950/95 backdrop-blur-md"
          >
            {status === "loading" || status === "idle" ? (
              <div className="flex flex-col items-center justify-center gap-2.5">
                <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
                <span className="text-xs font-medium text-slate-400">Loading lecture...</span>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 px-6 text-center">
                <div className="w-16 h-16 rounded-full bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center justify-center shadow-2xl shadow-sky-500/25 transition-transform hover:scale-105">
                  <Play className="w-7 h-7 fill-current ml-0.5" />
                </div>
                {title && (
                  <p className="text-sm font-semibold text-slate-100 max-w-md line-clamp-2">
                    {title}
                  </p>
                )}
                <span className="text-[11px] font-medium text-slate-400">Click to play</span>
              </div>
            )}
          </div>
        )}

        {/* Transparent click layer after first play: toggles play/pause without hiding YouTube UI */}
        {hasStarted && (
          <div
            onClick={togglePlay}
            onDoubleClick={toggleFullscreen}
            className="absolute inset-0 z-10 cursor-pointer bg-transparent flex items-center justify-center pointer-events-auto"
          >
            {status === "buffering" && !isStalled && (
              <div className="p-3 rounded-full bg-black/60 backdrop-blur-xs pointer-events-none">
                <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
              </div>
            )}

            {status === "buffering" && isStalled && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="px-4 py-3 rounded-xl bg-slate-950/90 border border-white/15 text-center flex flex-col items-center gap-2 shadow-xl"
              >
                <p className="text-xs font-semibold text-slate-200">Slow connection</p>
                <button
                  type="button"
                  onClick={handleRetryStall}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Custom Unisole Control Bar (below video frame, throttled 250ms polling) */}
      <YouTubeControlBar
        status={status}
        duration={duration}
        isMuted={isMuted}
        playbackRate={playbackRate}
        isFullscreen={isFullscreen}
        playerRef={playerRef}
        onTogglePlay={togglePlay}
        onToggleMute={toggleMute}
        onCycleSpeed={cycleSpeed}
        onToggleFullscreen={toggleFullscreen}
        onWatchedProgress={fireWatchedOnce}
        onDurationUpdate={handleDurationUpdate}
      />
    </div>
  );
}
