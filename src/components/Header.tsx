import React from "react";
import {
  Volume2,
  Sparkles,
  Zap,
  Radio,
  Film,
  Mic,
} from "lucide-react";
import { TTSEngine, StudioTab } from "../types";

interface HeaderProps {
  activeTab: StudioTab;
  setActiveTab: (tab: StudioTab) => void;
  engine: TTSEngine;
  setEngine: (engine: TTSEngine) => void;
  hasApiKey: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  setActiveTab,
  engine,
  setEngine,
  hasApiKey,
}) => {
  return (
    <header className="border-b border-stone-200 bg-white/95 backdrop-blur-md sticky top-0 z-30 transition-all shadow-2xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-stone-900 text-stone-50 flex items-center justify-center shadow-sm shrink-0">
            <Volume2 className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base sm:text-lg font-bold text-stone-900 tracking-tight">
                Text to Speech & Creative Studio
              </h1>
              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300/70">
                <Sparkles className="w-2.5 h-2.5 text-amber-700" /> PRO
              </span>
            </div>
            <p className="text-xs text-stone-500">
              Neural voices, Live API audio conversations & Veo video animations
            </p>
          </div>
        </div>

        {/* Central Navigation Tabs */}
        <div className="flex items-center p-1 bg-stone-100 rounded-xl border border-stone-200/80 shadow-2xs overflow-x-auto max-w-full">
          <button
            type="button"
            id="tab-tts-btn"
            onClick={() => setActiveTab("tts")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === "tts"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Volume2 className="w-3.5 h-3.5 text-amber-500" />
            <span>Text to Speech</span>
          </button>

          <button
            type="button"
            id="tab-live-btn"
            onClick={() => setActiveTab("live")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === "live"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Radio className="w-3.5 h-3.5 text-rose-500" />
            <span>Live Voice Chat</span>
            <span className="px-1.5 py-0.2 rounded-full bg-rose-100 text-rose-800 text-[9px] font-bold">
              3.8 Live
            </span>
          </button>

          <button
            type="button"
            id="tab-video-btn"
            onClick={() => setActiveTab("video")}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
              activeTab === "video"
                ? "bg-white text-stone-900 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            <Film className="w-3.5 h-3.5 text-purple-600" />
            <span>Animate to Video</span>
            <span className="px-1.5 py-0.2 rounded-full bg-purple-100 text-purple-800 text-[9px] font-bold">
              Veo
            </span>
          </button>
        </div>

        {/* Right context actions */}
        <div className="flex items-center gap-2">
          {activeTab === "tts" && (
            <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl border border-stone-200/80">
              <button
                type="button"
                id="engine-gemini-btn"
                onClick={() => setEngine("gemini")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  engine === "gemini"
                    ? "bg-white text-stone-900 shadow-2xs font-semibold"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                <span>Gemini AI</span>
              </button>

              <button
                type="button"
                id="engine-browser-btn"
                onClick={() => setEngine("browser")}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all ${
                  engine === "browser"
                    ? "bg-white text-stone-900 shadow-2xs font-semibold"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                <Zap className="w-3.5 h-3.5 text-emerald-500" />
                <span>Browser TTS</span>
              </button>
            </div>
          )}

          {activeTab === "live" && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-stone-100 text-stone-700 text-xs font-medium border border-stone-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Model: gemini-3.8-live</span>
            </div>
          )}

          {activeTab === "video" && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-xl bg-stone-100 text-stone-700 text-xs font-medium border border-stone-200">
              <span className="w-2 h-2 rounded-full bg-purple-500" />
              <span>Model: veo-3.1-fast-generate-preview</span>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
