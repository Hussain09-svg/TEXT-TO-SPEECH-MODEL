import React, { useRef, useEffect } from "react";
import {
  Play,
  Pause,
  RotateCcw,
  Download,
  Volume2,
  VolumeX,
  Sparkles,
  Zap,
  Square,
} from "lucide-react";
import { GeneratedSpeech } from "../types";

interface AudioPlayerProps {
  currentSpeech: GeneratedSpeech | null;
  isPlaying: boolean;
  isPaused: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  playbackRate: number;
  onPlay: () => void;
  onPause: () => void;
  onStop: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (vol: number) => void;
  onPlaybackRateChange: (rate: number) => void;
  onDownload: () => void;
}

export const AudioPlayer: React.FC<AudioPlayerProps> = ({
  currentSpeech,
  isPlaying,
  isPaused,
  currentTime,
  duration,
  volume,
  playbackRate,
  onPlay,
  onPause,
  onStop,
  onSeek,
  onVolumeChange,
  onPlaybackRateChange,
  onDownload,
}) => {
  const formatTime = (secs: number) => {
    if (isNaN(secs) || secs < 0) return "00:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const progressPercent = duration > 0 ? (currentTime / duration) * 100 : 0;

  // Visualizer bars height generator
  const bars = Array.from({ length: 36 });

  return (
    <div className="bg-stone-900 text-stone-100 rounded-2xl shadow-xl p-4 sm:p-6 border border-stone-800 flex flex-col gap-4">
      {/* Top Details & Tag */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {currentSpeech?.engine === "gemini" ? (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30">
              <Sparkles className="w-3.5 h-3.5" /> Gemini AI Audio
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
              <Zap className="w-3.5 h-3.5" /> Browser Speech
            </span>
          )}

          <span className="text-xs font-medium text-stone-300">
            Voice: <strong className="text-white">{currentSpeech?.voiceName || "Default"}</strong>
          </span>

          {currentSpeech?.toneLabel && (
            <span className="text-xs text-stone-400">({currentSpeech.toneLabel})</span>
          )}
        </div>

        {/* Download Button */}
        <button
          type="button"
          id="download-wav-btn"
          onClick={onDownload}
          disabled={!currentSpeech}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-stone-800 hover:bg-stone-700 text-white border border-stone-700 hover:border-stone-600 transition-all disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5 text-amber-400" />
          <span>Export Audio (.WAV)</span>
        </button>
      </div>

      {/* Waveform Visualization */}
      <div className="h-16 bg-stone-950/70 rounded-xl px-4 py-2 flex items-end justify-between gap-1 border border-stone-800/80 overflow-hidden">
        {bars.map((_, i) => {
          // Dynamic height based on playback state
          let heightPercent = 20;
          if (isPlaying) {
            const seed = (Math.sin(i * 0.4 + currentTime * 8) + 1) / 2;
            heightPercent = 15 + seed * 80;
          } else if (currentTime > 0) {
            heightPercent = ((i % 5) + 1) * 12;
          }
          const isPassed = (i / bars.length) * 100 <= progressPercent;

          return (
            <div
              key={i}
              className={`w-full rounded-full transition-all duration-75 ${
                isPassed
                  ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]"
                  : "bg-stone-700 hover:bg-stone-600"
              }`}
              style={{ height: `${heightPercent}%` }}
            />
          );
        })}
      </div>

      {/* Progress Bar & Time */}
      <div className="flex flex-col gap-1.5">
        <input
          type="range"
          min="0"
          max={duration || 1}
          step="0.1"
          value={currentTime}
          onChange={(e) => onSeek(parseFloat(e.target.value))}
          className="w-full accent-amber-400 cursor-pointer h-1.5 bg-stone-800 rounded-lg"
        />
        <div className="flex justify-between text-xs font-mono text-stone-400">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Primary Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-stone-800">
        {/* Playback rate presets */}
        <div className="flex items-center gap-1">
          {[0.75, 1.0, 1.25, 1.5, 2.0].map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => onPlaybackRateChange(rate)}
              className={`px-2 py-1 rounded text-[11px] font-mono transition-colors ${
                playbackRate === rate
                  ? "bg-amber-400 text-stone-950 font-bold"
                  : "bg-stone-800 text-stone-400 hover:text-stone-200"
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>

        {/* Center Main Transport Buttons */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            id="stop-audio-btn"
            onClick={onStop}
            className="p-2.5 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors"
            title="Stop"
          >
            <Square className="w-4 h-4 fill-stone-300" />
          </button>

          <button
            type="button"
            id="main-play-pause-btn"
            onClick={() => (isPlaying ? onPause() : onPlay())}
            className="p-3.5 rounded-full bg-amber-400 hover:bg-amber-300 text-stone-950 shadow-lg shadow-amber-400/20 font-bold transition-transform active:scale-95"
            title={isPlaying ? "Pause" : "Play"}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-stone-950" />
            ) : (
              <Play className="w-5 h-5 fill-stone-950 translate-x-0.5" />
            )}
          </button>

          <button
            type="button"
            id="replay-audio-btn"
            onClick={() => {
              onSeek(0);
              onPlay();
            }}
            className="p-2.5 rounded-full bg-stone-800 hover:bg-stone-700 text-stone-300 transition-colors"
            title="Replay from start"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        {/* Volume slider */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onVolumeChange(volume > 0 ? 0 : 1)}
            className="text-stone-400 hover:text-stone-200"
          >
            {volume === 0 ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
            className="w-20 accent-amber-400 cursor-pointer h-1.5 bg-stone-800 rounded-lg"
          />
        </div>
      </div>
    </div>
  );
};
