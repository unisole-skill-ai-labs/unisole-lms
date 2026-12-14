import React, { useEffect, useRef, useState } from "react";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Loader2,
  AlertCircle,
} from "lucide-react";
import { getEmbedVideoUrl } from "../../constants/curriculumData";

interface StealthYouTubePlayerProps {
  videoUrl: string;
  title?: string;
  onWatched?: () => void;
}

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
        reject(new Error("YouTube IFrame API failed to initialize"));
      }
    };

    const existingScript = document.querySelector('script[src*="youtube.com/iframe_api"]');
    if (!existingScript) {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;
      script.onerror = () => {
        ytApiPromise = null;
        reject(new Error("Failed to load YouTube player script"));
      };
      document.head.appendChild(script);
    }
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

export default function StealthYouTubePlayer({
  videoUrl,
  title,
  onWatched,
}: StealthYouTubePlayerProps) {
  const videoId = extractYouTubeVideoId(videoUrl);
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<any>(null);
  const hasFiredWatchedRef = useRef(false);
  const onWatchedRef = useRef(onWatched);
  onWatchedRef.current = onWatched;

  const [isReady, setIsReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    hasFiredWatchedRef.current = false;
    setIsReady(false);
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setPlaybackRate(1);
    setErrorMsg(null);
  }, [videoId, videoUrl]);

  const fireWatchedOnce = () => {
    if (hasFiredWatchedRef.current) return;
    hasFiredWatchedRef.current = true;
    onWatchedRef.current?.();
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", onFsChange);
    return () => document.removeEventListener("fullscreenchange", onFsChange);
  }, []);

  useEffect(() => {
    if (!videoId) return;
    let cancelled = false;
    let pollTimer: number | null = null;

    async function initPlayer() {
      try {
        const YT = await loadYouTubeIframeApi();
        if (cancelled || !mountRef.current) return;

        // Ensure a fresh mount node inside mountRef for YT.Player replacement
        mountRef.current.innerHTML = "";
        const targetEl = document.createElement("div");
        targetEl.className = "w-full h-full";
        mountRef.current.appendChild(targetEl);

        const player = new YT.Player(targetEl, {
          host: "https://www.youtube-nocookie.com",
          videoId,
          width: "100%",
          height: "100%",
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            iv_load_policy: 3,
            modestbranding: 1,
            playsinline: 1,
            rel: 0,
            origin: window.location.origin,
          },
          events: {
            onReady: (e: any) => {
              if (cancelled) return;
              playerRef.current = e.target;
              setIsReady(true);
              const dur = Number(e.target.getDuration?.() || 0);
              if (dur > 0) setDuration(dur);
              setIsMuted(Boolean(e.target.isMuted?.()));
            },
            onStateChange: (e: any) => {
              if (cancelled) return;
              const state = e.data;
              const playing = state === YT.PlayerState.PLAYING;
              setIsPlaying(playing);
              const dur = Number(e.target.getDuration?.() || 0);
              if (dur > 0) setDuration(dur);

              if (state === YT.PlayerState.ENDED) {
                setCurrentTime(dur);
                fireWatchedOnce();
              }
            },
            onError: () => {
              if (cancelled) return;
              setErrorMsg("This video could not be loaded. Please check the link or try again.");
            },
          },
        });

        playerRef.current = player;

        pollTimer = window.setInterval(() => {
          const p = playerRef.current;
          if (!p || typeof p.getCurrentTime !== "function") return;
          const curr = Number(p.getCurrentTime() || 0);
          const dur = Number(p.getDuration?.() || 0);
          setCurrentTime(curr);
          if (dur > 0) {
            setDuration(dur);
            if (curr / dur >= 0.8) {
              fireWatchedOnce();
            }
          }
        }, 500);
      } catch (err: any) {
        if (!cancelled) {
          setErrorMsg(err?.message || "Failed to initialize video player.");
        }
      }
    }

    initPlayer();

    return () => {
      cancelled = true;
      if (pollTimer !== null) window.clearInterval(pollTimer);
      try {
        playerRef.current?.destroy?.();
      } catch {
        // Ignore teardown errors
      }
      playerRef.current = null;
    };
  }, [videoId]);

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
          onContextMenu={(e) => e.preventDefault()}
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

  const togglePlay = () => {
    const p = playerRef.current;
    if (!p || !isReady) return;
    if (isPlaying) {
      p.pauseVideo?.();
    } else {
      p.playVideo?.();
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextTime = Number(e.target.value);
    setCurrentTime(nextTime);
    playerRef.current?.seekTo?.(nextTime, true);
  };

  const toggleMute = () => {
    const p = playerRef.current;
    if (!p || !isReady) return;
    if (isMuted) {
      p.unMute?.();
      setIsMuted(false);
    } else {
      p.mute?.();
      setIsMuted(true);
    }
  };

  const cycleSpeed = () => {
    const p = playerRef.current;
    if (!p || !isReady) return;
    const idx = SPEED_OPTIONS.indexOf(playbackRate as any);
    const nextRate = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    p.setPlaybackRate?.(nextRate);
    setPlaybackRate(nextRate);
  };

  const toggleFullscreen = () => {
    const el = wrapperRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      document.exitFullscreen?.().catch(() => {});
    } else {
      el.requestFullscreen?.().catch(() => {});
    }
  };

  if (errorMsg) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-slate-950 text-slate-300 p-6 text-center gap-2">
        <AlertCircle className="w-7 h-7 text-rose-400" />
        <p className="text-sm font-medium">{errorMsg}</p>
      </div>
    );
  }

  return (
    <div
      ref={wrapperRef}
      data-testid="stealth-youtube-player"
      onContextMenu={(e) => e.preventDefault()}
      className="w-full h-full relative bg-black select-none overflow-hidden group"
    >
      {/* YouTube IFrame mount (controls=0, nocookie host) */}
      <div ref={mountRef} className="w-full h-full pointer-events-none" />

      {/* Protective overlay: opaque Unisole cover when unstarted/paused to hide YouTube UI */}
      <div
        onClick={togglePlay}
        onDoubleClick={toggleFullscreen}
        onContextMenu={(e) => e.preventDefault()}
        className={`absolute inset-0 bottom-11 z-10 cursor-pointer flex flex-col items-center justify-center gap-3 transition-opacity duration-200 ${
          !isReady || !isPlaying
            ? "bg-slate-950/95 backdrop-blur-md"
            : "bg-transparent"
        }`}
      >
        {!isReady && (
          <div className="flex flex-col items-center justify-center gap-2.5">
            <Loader2 className="w-8 h-8 text-sky-400 animate-spin" />
            <span className="text-xs font-medium text-slate-400">Loading lecture...</span>
          </div>
        )}
        {isReady && !isPlaying && (
          <div className="flex flex-col items-center justify-center gap-3 px-6 text-center">
            <div className="w-16 h-16 rounded-full bg-sky-500 hover:bg-sky-400 text-slate-950 flex items-center justify-center shadow-2xl shadow-sky-500/25 transition-transform hover:scale-105">
              <Play className="w-7 h-7 fill-current ml-0.5" />
            </div>
            {title && (
              <p className="text-sm font-semibold text-slate-100 max-w-md line-clamp-2">
                {title}
              </p>
            )}
            <span className="text-[11px] font-medium text-slate-400">
              Click to play
            </span>
          </div>
        )}
      </div>

      {/* Custom Unisole Bottom Control Bar */}
      <div
        onContextMenu={(e) => e.preventDefault()}
        className={`absolute inset-x-0 bottom-0 z-20 px-3 pt-3 pb-2.5 flex items-center gap-2.5 text-white ${
          !isReady || !isPlaying
            ? "bg-slate-950 border-t border-white/10"
            : "bg-gradient-to-t from-black/95 via-black/85 to-transparent"
        }`}
      >
        <button
          type="button"
          onClick={togglePlay}
          disabled={!isReady}
          aria-label={isPlaying ? "Pause" : "Play"}
          className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer disabled:opacity-40"
        >
          {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-current" />}
        </button>

        <span className="text-[11px] font-mono text-slate-300 tabular-nums shrink-0">
          {formatTime(currentTime)} / {formatTime(duration)}
        </span>

        <input
          type="range"
          min={0}
          max={duration > 0 ? duration : 100}
          step={0.5}
          value={Math.min(currentTime, duration || 100)}
          onChange={handleSeek}
          disabled={!isReady || duration <= 0}
          aria-label="Seek video"
          className="flex-1 h-1.5 accent-sky-400 cursor-pointer"
        />

        <button
          type="button"
          onClick={cycleSpeed}
          disabled={!isReady}
          className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-bold tabular-nums cursor-pointer disabled:opacity-40 shrink-0"
          title="Playback speed"
        >
          {playbackRate}x
        </button>

        <button
          type="button"
          onClick={toggleMute}
          disabled={!isReady}
          aria-label={isMuted ? "Unmute" : "Mute"}
          className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer disabled:opacity-40"
        >
          {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          className="p-1.5 rounded-lg hover:bg-white/15 transition-colors cursor-pointer"
        >
          {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
}
