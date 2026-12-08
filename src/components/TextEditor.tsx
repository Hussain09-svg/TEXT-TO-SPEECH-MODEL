import React, { useState } from "react";
import {
  Sparkles,
  RotateCcw,
  Copy,
  Check,
  Wand2,
  FileText,
  Clock,
  Type,
  ChevronDown,
  MessageSquareText,
  Volume2,
} from "lucide-react";
import { SAMPLE_SCRIPTS } from "../data/presets";
import { GeminiVoiceName, SampleScript } from "../types";

interface TextEditorProps {
  text: string;
  setText: (text: string) => void;
  onSelectSample: (sample: SampleScript) => void;
  currentVoice: GeminiVoiceName;
  highlightedIndex?: number;
  isPlaying: boolean;
  disabled?: boolean;
}

export const TextEditor: React.FC<TextEditorProps> = ({
  text,
  setText,
  onSelectSample,
  currentVoice,
  highlightedIndex = -1,
  isPlaying,
  disabled = false,
}) => {
  const [copied, setCopied] = useState(false);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [showEnhanceMenu, setShowEnhanceMenu] = useState(false);
  const [showSamplesModal, setShowSamplesModal] = useState(false);

  // Metrics
  const charCount = text.length;
  const words = text.trim() ? text.trim().split(/\s+/) : [];
  const wordCount = words.length;
  // Average speaking rate: ~140 words per minute => ~2.3 words per second
  const estimatedSeconds = Math.max(1, Math.round(wordCount / 2.3));
  const formatEstimate = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return mins > 0 ? `${mins}m ${s}s` : `~${s}s`;
  };

  const handleCopy = () => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleEnhance = async (
    mode: "improve" | "dramatic" | "podcast" | "concise" | "dialogue" | "viral-reels" | "hindi-reels" | "hinglish-reels"
  ) => {
    if (!text.trim()) return;
    setShowEnhanceMenu(false);
    setIsEnhancing(true);

    try {
      const res = await fetch("/api/tts/enhance-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, mode }),
      });
      const data = await res.json();
      if (data.enhancedText) {
        setText(data.enhancedText);
      }
    } catch (err) {
      console.error("Enhance text error:", err);
    } finally {
      setIsEnhancing(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs p-4 sm:p-5 flex flex-col gap-3">
      {/* Top Bar with Sample Presets & AI Tools */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-stone-700 uppercase tracking-wider flex items-center gap-1.5">
            <FileText className="w-3.5 h-3.5 text-stone-500" /> Input Script
          </span>

          {/* Quick Sample Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              id="samples-dropdown-btn"
              onClick={() => setShowSamplesModal(!showSamplesModal)}
              className="text-xs px-2.5 py-1 rounded-lg bg-stone-100 text-stone-700 hover:bg-stone-200 transition-colors flex items-center gap-1 font-medium"
            >
              <span>Load Template</span>
              <ChevronDown className="w-3 h-3 text-stone-500" />
            </button>

            {showSamplesModal && (
              <div className="absolute left-0 mt-1 w-80 bg-white rounded-xl shadow-xl border border-stone-200 py-1.5 z-30 max-h-96 overflow-y-auto">
                <div className="px-3 py-1.5 text-[11px] font-bold text-stone-400 uppercase tracking-wider flex items-center justify-between border-b border-stone-100 mb-1">
                  <span>Script & Reel Templates</span>
                  <span className="text-[10px] text-stone-400">{SAMPLE_SCRIPTS.length} available</span>
                </div>
                {SAMPLE_SCRIPTS.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      onSelectSample(s);
                      setShowSamplesModal(false);
                    }}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-stone-50 transition-colors flex flex-col gap-0.5 border-b border-stone-50 last:border-0"
                  >
                    <div className="font-semibold text-stone-900 flex items-center justify-between gap-1">
                      <span className="truncate">{s.title}</span>
                      {s.badge && (
                        <span className="text-[10px] text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded font-bold shrink-0">
                          {s.badge}
                        </span>
                      )}
                    </div>
                    <span className="text-[11px] text-stone-500 line-clamp-2 leading-tight">{s.text}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5">
          {/* AI Script Polish */}
          <div className="relative">
            <button
              type="button"
              id="ai-polish-menu-btn"
              disabled={isEnhancing || !text.trim()}
              onClick={() => setShowEnhanceMenu(!showEnhanceMenu)}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-stone-900 text-white hover:bg-stone-800 disabled:opacity-50 transition-all shadow-2xs"
            >
              <Wand2 className={`w-3.5 h-3.5 text-amber-400 ${isEnhancing ? "animate-spin" : ""}`} />
              <span>{isEnhancing ? "Polishing..." : "AI Rewrite"}</span>
              <ChevronDown className="w-3 h-3 text-stone-400" />
            </button>

            {showEnhanceMenu && (
              <div className="absolute right-0 mt-1 w-64 bg-white rounded-xl shadow-xl border border-stone-200 py-1.5 z-30">
                <div className="px-3 py-1 text-[11px] font-bold text-stone-400 uppercase tracking-wider border-b border-stone-100 mb-1">
                  Gemini Script Enhancements
                </div>
                <button
                  type="button"
                  onClick={() => handleEnhance("viral-reels")}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-rose-50 text-stone-800 flex items-center gap-2 group"
                >
                  <Sparkles className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <div>
                    <span className="font-semibold text-rose-900 block">Viral Reel Hook (Trending 🔥)</span>
                    <span className="text-[10px] text-stone-500">Punchy 2-second attention grabber</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleEnhance("hindi-reels")}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-amber-50 text-stone-800 flex items-center gap-2"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                  <div>
                    <span className="font-medium text-stone-900 block">Hindi Reels (हिंदी देवनागरी)</span>
                    <span className="text-[10px] text-stone-500">Natural conversational Hindi</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleEnhance("hinglish-reels")}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-indigo-50 text-stone-800 flex items-center gap-2"
                >
                  <Sparkles className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <div>
                    <span className="font-medium text-stone-900 block">Trendy Hinglish Influencer</span>
                    <span className="text-[10px] text-stone-500">Casual creator vibe (Hinglish)</span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => handleEnhance("improve")}
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-stone-50 text-stone-700 flex items-center gap-2"
                >
                  <Sparkles className="w-3.5 h-3.5 text-stone-500 shrink-0" />
                  <span>Smooth Speech Cadence</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEnhance("dramatic")}
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-stone-50 text-stone-700 flex items-center gap-2"
                >
                  <Sparkles className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                  <span>Cinematic & Dramatic</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEnhance("podcast")}
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-stone-50 text-stone-700 flex items-center gap-2"
                >
                  <Sparkles className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                  <span>Podcast Host Style</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEnhance("concise")}
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-stone-50 text-stone-700 flex items-center gap-2"
                >
                  <Sparkles className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                  <span>Short & Impactful</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleEnhance("dialogue")}
                  className="w-full text-left px-3 py-1.5 text-xs hover:bg-stone-50 text-stone-700 flex items-center gap-2"
                >
                  <MessageSquareText className="w-3.5 h-3.5 text-purple-500 shrink-0" />
                  <span>Convert to 2-Person Dialogue</span>
                </button>
              </div>
            )}
          </div>

          {/* Copy Button */}
          <button
            type="button"
            id="copy-text-btn"
            onClick={handleCopy}
            disabled={!text.trim()}
            title="Copy text"
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 disabled:opacity-40 transition-colors"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
          </button>

          {/* Clear Button */}
          <button
            type="button"
            id="clear-text-btn"
            onClick={() => setText("")}
            disabled={!text}
            title="Clear text"
            className="p-1.5 rounded-lg text-stone-500 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-40 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Main Textarea */}
      <div className="relative">
        <textarea
          id="tts-text-input"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Enter or paste text in Hindi, Hinglish, or English to convert into natural speech..."
          disabled={disabled}
          rows={6}
          className="w-full resize-y min-h-[140px] text-base leading-relaxed text-stone-900 placeholder:text-stone-400 bg-transparent border-0 focus:outline-none focus:ring-0 p-1"
        />

        {/* Word Karaoke Highlighting Overlay (if highlightedIndex is active) */}
        {isPlaying && highlightedIndex >= 0 && words.length > 0 && (
          <div className="mt-2 p-2.5 rounded-xl bg-stone-50 border border-stone-200/70 text-sm leading-relaxed text-stone-700 max-h-32 overflow-y-auto">
            <div className="text-[11px] font-semibold text-stone-400 uppercase tracking-wider mb-1 flex items-center gap-1">
              <Volume2 className="w-3 h-3 text-emerald-600 animate-pulse" /> Live Speech Tracker
            </div>
            {words.map((word, idx) => (
              <span
                key={idx}
                className={`transition-colors duration-150 px-0.5 rounded ${
                  idx === highlightedIndex
                    ? "bg-amber-300 font-semibold text-stone-900 shadow-xs"
                    : idx < highlightedIndex
                    ? "text-stone-400"
                    : "text-stone-800"
                }`}
              >
                {word}{" "}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Bottom Counter & Info Footer */}
      <div className="flex flex-wrap items-center justify-between text-xs text-stone-500 pt-2 border-t border-stone-100">
        <div className="flex items-center gap-4">
          <span className="flex items-center gap-1">
            <Type className="w-3.5 h-3.5 text-stone-400" />
            <strong className="text-stone-700 font-medium">{charCount}</strong> characters
          </span>
          <span className="flex items-center gap-1">
            <strong className="text-stone-700 font-medium">{wordCount}</strong> words
          </span>
        </div>

        <div className="flex items-center gap-1.5 text-stone-600 font-medium">
          <Clock className="w-3.5 h-3.5 text-stone-400" />
          <span>Estimated speech: {formatEstimate(estimatedSeconds)}</span>
        </div>
      </div>
    </div>
  );
};
