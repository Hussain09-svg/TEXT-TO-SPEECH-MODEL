import React from "react";
import {
  History,
  Play,
  Pause,
  Download,
  Trash2,
  Sparkles,
  Zap,
  Clock,
  ArrowUpRight,
} from "lucide-react";
import { GeneratedSpeech } from "../types";

interface SpeechHistoryProps {
  history: GeneratedSpeech[];
  currentPlayingId: string | null;
  isPlaying: boolean;
  onPlayItem: (item: GeneratedSpeech) => void;
  onPauseItem: () => void;
  onLoadIntoEditor: (item: GeneratedSpeech) => void;
  onDeleteItem: (id: string) => void;
  onClearHistory: () => void;
}

export const SpeechHistory: React.FC<SpeechHistoryProps> = ({
  history,
  currentPlayingId,
  isPlaying,
  onPlayItem,
  onPauseItem,
  onLoadIntoEditor,
  onDeleteItem,
  onClearHistory,
}) => {
  if (history.length === 0) {
    return null;
  }

  const formatDate = (timestamp: number) => {
    const d = new Date(timestamp);
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  const handleDownload = (item: GeneratedSpeech) => {
    if (!item.audioUrl) return;
    const a = document.createElement("a");
    a.href = item.audioUrl;
    a.download = `tts-audio-${item.voiceName.toLowerCase()}-${Date.now()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="bg-white rounded-2xl border border-stone-200/90 shadow-sm p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between border-b border-stone-100 pb-3">
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-stone-600" />
          <h3 className="text-sm font-semibold text-stone-800">Generated Voice Library</h3>
          <span className="text-xs px-2 py-0.5 rounded-full bg-stone-100 text-stone-600 font-medium">
            {history.length}
          </span>
        </div>

        <button
          type="button"
          id="clear-all-history-btn"
          onClick={onClearHistory}
          className="text-xs text-stone-400 hover:text-rose-600 transition-colors font-medium"
        >
          Clear All
        </button>
      </div>

      <div className="divide-y divide-stone-100 max-h-80 overflow-y-auto">
        {history.map((item) => {
          const isThisPlaying = currentPlayingId === item.id && isPlaying;

          return (
            <div
              key={item.id}
              className="py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 group hover:bg-stone-50/70 p-2 rounded-xl transition-colors"
            >
              {/* Play trigger and info */}
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => (isThisPlaying ? onPauseItem() : onPlayItem(item))}
                  className={`mt-0.5 p-2 rounded-full flex-shrink-0 transition-transform active:scale-95 ${
                    isThisPlaying
                      ? "bg-amber-500 text-white"
                      : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                  }`}
                  title={isThisPlaying ? "Pause" : "Play"}
                >
                  {isThisPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current translate-x-0.5" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="text-xs font-semibold text-stone-800 truncate">
                      {item.voiceName}
                    </span>
                    {item.engine === "gemini" ? (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200/60 font-medium">
                        AI Neural
                      </span>
                    ) : (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-emerald-50 text-emerald-800 border border-emerald-200/60 font-medium">
                        Browser
                      </span>
                    )}
                    {item.toneLabel && (
                      <span className="text-[10px] text-stone-500">{item.toneLabel}</span>
                    )}
                    <span className="text-[11px] text-stone-400 ml-auto flex items-center gap-1">
                      <Clock className="w-3 h-3" /> {formatDate(item.createdAt)}
                    </span>
                  </div>

                  <p className="text-xs text-stone-600 line-clamp-1 leading-relaxed">
                    "{item.text}"
                  </p>
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-1 self-end sm:self-center">
                <button
                  type="button"
                  onClick={() => onLoadIntoEditor(item)}
                  title="Load text into editor"
                  className="p-1.5 rounded-lg text-stone-400 hover:text-stone-800 hover:bg-stone-100 transition-colors"
                >
                  <ArrowUpRight className="w-4 h-4" />
                </button>

                {item.audioUrl && (
                  <button
                    type="button"
                    onClick={() => handleDownload(item)}
                    title="Download audio WAV"
                    className="p-1.5 rounded-lg text-stone-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onDeleteItem(item.id)}
                  title="Delete from history"
                  className="p-1.5 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
