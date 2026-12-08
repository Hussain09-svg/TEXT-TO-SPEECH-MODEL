import React, { useState } from "react";
import {
  User,
  Sliders,
  Volume2,
  Sparkles,
  Zap,
  Globe,
  Play,
  Users,
  Mic,
  Flame,
  CheckCircle2,
  Radio,
  BookOpen,
  Wind,
} from "lucide-react";
import { GEMINI_VOICES, TONE_PRESETS } from "../data/presets";
import { GeminiVoiceName, TTSEngine } from "../types";

interface VoiceSelectorProps {
  engine: TTSEngine;
  selectedGeminiVoice: GeminiVoiceName;
  setSelectedGeminiVoice: (v: GeminiVoiceName) => void;
  browserVoices: SpeechSynthesisVoice[];
  selectedBrowserVoiceUri: string;
  setSelectedBrowserVoiceUri: (uri: string) => void;
  selectedToneId: string;
  setSelectedToneId: (t: string) => void;
  speed: number;
  setSpeed: (s: number) => void;
  pitch: number;
  setPitch: (p: number) => void;
  volume: number;
  setVolume: (v: number) => void;
  isMultiSpeaker: boolean;
  setIsMultiSpeaker: (m: boolean) => void;
  speaker1Voice: GeminiVoiceName;
  setSpeaker1Voice: (v: GeminiVoiceName) => void;
  speaker2Voice: GeminiVoiceName;
  setSpeaker2Voice: (v: GeminiVoiceName) => void;
  onPreviewVoice: (voiceName: string) => void;
  previewingVoiceId?: string | null;
}

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({
  engine,
  selectedGeminiVoice,
  setSelectedGeminiVoice,
  browserVoices,
  selectedBrowserVoiceUri,
  setSelectedBrowserVoiceUri,
  selectedToneId,
  setSelectedToneId,
  speed,
  setSpeed,
  pitch,
  setPitch,
  volume,
  setVolume,
  isMultiSpeaker,
  setIsMultiSpeaker,
  speaker1Voice,
  setSpeaker1Voice,
  speaker2Voice,
  setSpeaker2Voice,
  onPreviewVoice,
  previewingVoiceId,
}) => {
  const [filterCategory, setFilterCategory] = useState<"all" | "reels" | "female" | "male">("all");

  const filteredGeminiVoices = GEMINI_VOICES.filter((v) => {
    if (filterCategory === "reels") return v.isTrending || v.id === "Aoede" || v.id === "Puck" || v.id === "Kore";
    if (filterCategory === "female") return v.gender === "Female";
    if (filterCategory === "male") return v.gender === "Male";
    return true;
  });

  const getToneIcon = (iconName: string) => {
    switch (iconName) {
      case "Zap":
        return <Zap className="w-3.5 h-3.5 text-amber-500" />;
      case "Sparkles":
        return <Sparkles className="w-3.5 h-3.5 text-amber-500" />;
      case "Mic":
        return <Mic className="w-3.5 h-3.5 text-indigo-500" />;
      case "BookOpen":
        return <BookOpen className="w-3.5 h-3.5 text-rose-500" />;
      case "Wind":
        return <Wind className="w-3.5 h-3.5 text-teal-500" />;
      case "Radio":
        return <Radio className="w-3.5 h-3.5 text-purple-500" />;
      default:
        return <Volume2 className="w-3.5 h-3.5 text-stone-500" />;
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs p-4 sm:p-5 flex flex-col gap-5">
      {/* Header & Multi-Speaker Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-stone-600" />
          <h2 className="text-sm font-semibold text-stone-800">Voice & Tone Studio</h2>
        </div>

        {engine === "gemini" && (
          <button
            type="button"
            id="toggle-multi-speaker-btn"
            onClick={() => setIsMultiSpeaker(!isMultiSpeaker)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-all ${
              isMultiSpeaker
                ? "bg-amber-50 border-amber-300 text-amber-900 font-semibold"
                : "bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100"
            }`}
          >
            <Users className="w-3.5 h-3.5 text-amber-600" />
            <span>2-Speaker Dialogue Mode</span>
            {isMultiSpeaker && <span className="w-2 h-2 rounded-full bg-amber-500"></span>}
          </button>
        )}
      </div>

      {/* Featured Spotlight: Viral Reels & Shorts Voice */}
      {engine === "gemini" && !isMultiSpeaker && (
        <div className="p-3.5 bg-linear-to-r from-rose-50/80 via-amber-50/60 to-orange-50/80 rounded-xl border border-rose-200/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <div className="p-2 rounded-lg bg-rose-500 text-white shadow-xs shrink-0 mt-0.5 sm:mt-0">
              <Flame className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-stone-900">
                  Viral Reels & Shorts Voice (लवली आवाज़)
                </span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold uppercase tracking-wider">
                  Trending
                </span>
              </div>
              <p className="text-xs text-stone-600 mt-0.5">
                The high-energy, vibrant voice heard by thousands across Instagram Reels & YouTube Shorts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
            <button
              type="button"
              id="audition-reels-voice-btn"
              onClick={() => onPreviewVoice("Aoede")}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-white border border-rose-200 text-rose-900 hover:bg-rose-50 transition-colors flex items-center gap-1.5 shadow-2xs"
            >
              <Play className="w-3 h-3 fill-rose-700 text-rose-700" />
              <span>Audition</span>
            </button>
            <button
              type="button"
              id="select-reels-voice-btn"
              onClick={() => {
                setSelectedGeminiVoice("Aoede");
                setSelectedToneId("viral-reels");
                if (speed < 1.05) setSpeed(1.08);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedGeminiVoice === "Aoede" && selectedToneId === "viral-reels"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "bg-stone-900 text-white hover:bg-stone-800"
              }`}
            >
              {selectedGeminiVoice === "Aoede" && selectedToneId === "viral-reels"
                ? "Active Voice"
                : "Select This Voice"}
            </button>
          </div>
        </div>
      )}

      {/* Voice Selection Section */}
      {engine === "gemini" ? (
        !isMultiSpeaker ? (
          <div>
            {/* Filter Tabs */}
            <div className="flex items-center justify-between mb-3">
              <label className="text-xs font-medium text-stone-500">
                Choose Voice Character ({filteredGeminiVoices.length})
              </label>
              <div className="flex items-center gap-1 bg-stone-100 p-0.5 rounded-lg text-[11px]">
                <button
                  type="button"
                  onClick={() => setFilterCategory("all")}
                  className={`px-2 py-1 rounded-md font-medium transition-colors ${
                    filterCategory === "all" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600"
                  }`}
                >
                  All ({GEMINI_VOICES.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterCategory("reels")}
                  className={`px-2 py-1 rounded-md font-medium transition-colors flex items-center gap-1 ${
                    filterCategory === "reels" ? "bg-white text-rose-700 shadow-2xs font-semibold" : "text-stone-600"
                  }`}
                >
                  <Flame className="w-3 h-3 text-rose-500" />
                  <span>Reels / Shorts</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFilterCategory("female")}
                  className={`px-2 py-1 rounded-md font-medium transition-colors ${
                    filterCategory === "female" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600"
                  }`}
                >
                  Female
                </button>
                <button
                  type="button"
                  onClick={() => setFilterCategory("male")}
                  className={`px-2 py-1 rounded-md font-medium transition-colors ${
                    filterCategory === "male" ? "bg-white text-stone-900 shadow-2xs" : "text-stone-600"
                  }`}
                >
                  Male
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {filteredGeminiVoices.map((v) => {
                const isSelected = selectedGeminiVoice === v.id;
                const isAuditioning = previewingVoiceId === v.id;
                return (
                  <div
                    key={v.id}
                    id={`voice-card-${v.id}`}
                    onClick={() => setSelectedGeminiVoice(v.id)}
                    className={`relative p-3 rounded-xl border cursor-pointer transition-all flex flex-col justify-between text-left ${
                      isSelected
                        ? "border-amber-500 bg-amber-50/50 ring-2 ring-amber-500/20 shadow-xs"
                        : "border-stone-200 hover:border-stone-300 hover:bg-stone-50/60"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-sm text-stone-900">{v.name}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-stone-100 text-stone-600 font-medium">
                            {v.gender}
                          </span>
                        </div>
                        {isSelected && (
                          <span className="w-2 h-2 rounded-full bg-amber-500 ring-2 ring-amber-200"></span>
                        )}
                      </div>
                      <div className="mb-2">
                        <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                          v.isTrending ? "bg-rose-100 text-rose-800" : "bg-stone-100 text-stone-700"
                        }`}>
                          {v.tag}
                        </span>
                      </div>
                      <p className="text-xs text-stone-600 line-clamp-2 leading-relaxed mb-2">
                        {v.description}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                      <span className="text-[11px] text-stone-400 font-medium truncate max-w-[130px]">
                        {v.recommendedFor || "General TTS"}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onPreviewVoice(v.id);
                        }}
                        className={`p-1.5 rounded-lg text-xs font-medium transition-colors flex items-center gap-1 ${
                          isAuditioning
                            ? "bg-amber-500 text-white"
                            : "bg-stone-100 hover:bg-stone-200 text-stone-700"
                        }`}
                        title="Audition voice"
                      >
                        <Play className={`w-3 h-3 ${isAuditioning ? "animate-pulse" : "fill-current"}`} />
                        <span className="text-[10px]">{isAuditioning ? "Playing" : "Audition"}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          /* Multi Speaker Setup */
          <div className="bg-stone-50 border border-stone-200 rounded-xl p-4 flex flex-col gap-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-stone-700">
              <Users className="w-4 h-4 text-amber-600" />
              Configure Dialogue Characters
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-white p-3 rounded-lg border border-stone-200">
                <label className="block text-xs font-semibold text-stone-800 mb-1">
                  Speaker 1 (e.g. Host / Questioner)
                </label>
                <select
                  value={speaker1Voice}
                  onChange={(e) => setSpeaker1Voice(e.target.value as GeminiVoiceName)}
                  className="w-full text-xs font-medium p-2 rounded-md bg-stone-50 border border-stone-200 text-stone-800"
                >
                  {GEMINI_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.gender} - {v.tag})
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white p-3 rounded-lg border border-stone-200">
                <label className="block text-xs font-semibold text-stone-800 mb-1">
                  Speaker 2 (e.g. Guest / Responder)
                </label>
                <select
                  value={speaker2Voice}
                  onChange={(e) => setSpeaker2Voice(e.target.value as GeminiVoiceName)}
                  className="w-full text-xs font-medium p-2 rounded-md bg-stone-50 border border-stone-200 text-stone-800"
                >
                  {GEMINI_VOICES.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} ({v.gender} - {v.tag})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <p className="text-[11px] text-stone-500">
              Format your text in the editor as: <code>Speaker 1: message... \n Speaker 2: message...</code>
            </p>
          </div>
        )
      ) : (
        /* Browser Voices Selector */
        <div>
          <div className="flex items-center justify-between mb-2">
            <label className="block text-xs font-medium text-stone-500">
              Local Browser Synthesis Voice ({browserVoices.length} available)
            </label>
            <span className="text-[11px] text-stone-400">Zero latency</span>
          </div>
          <div className="relative">
            <select
              value={selectedBrowserVoiceUri}
              onChange={(e) => setSelectedBrowserVoiceUri(e.target.value)}
              className="w-full p-2.5 rounded-xl border border-stone-200 bg-white text-xs font-medium text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-400"
            >
              {browserVoices.length > 0 ? (
                browserVoices.map((voice) => {
                  const isHindi = voice.lang.startsWith("hi") || voice.name.toLowerCase().includes("hindi");
                  return (
                    <option key={voice.voiceURI} value={voice.voiceURI}>
                      {isHindi ? "🇮🇳 " : ""}{voice.name} ({voice.lang}) {voice.default ? " [Default]" : ""}
                    </option>
                  );
                })
              ) : (
                <option value="">Default System Voice</option>
              )}
            </select>
          </div>
        </div>
      )}

      {/* Tone & Emotion Selector */}
      {engine === "gemini" && !isMultiSpeaker && (
        <div>
          <label className="block text-xs font-medium text-stone-500 mb-2">
            Speaking Style & Tone Guidance
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {TONE_PRESETS.map((t) => {
              const active = selectedToneId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  id={`tone-preset-${t.id}`}
                  onClick={() => setSelectedToneId(t.id)}
                  className={`p-2.5 rounded-xl text-left border transition-all flex items-start gap-2.5 ${
                    active
                      ? "bg-stone-900 border-stone-900 text-white shadow-xs"
                      : "bg-stone-50 border-stone-200/90 text-stone-700 hover:bg-stone-100 hover:border-stone-300"
                  }`}
                >
                  <div className={`p-1.5 rounded-lg shrink-0 ${active ? "bg-stone-800" : "bg-white border border-stone-200/80"}`}>
                    {getToneIcon(t.iconName)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-xs truncate">{t.label}</span>
                    </div>
                    {t.badge && (
                      <span className={`inline-block mt-0.5 text-[9px] px-1.5 py-0.2 rounded font-bold ${
                        active ? "bg-rose-500 text-white" : "bg-rose-100 text-rose-800"
                      }`}>
                        {t.badge}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Sliders: Speed, Pitch, Volume */}
      <div className="border-t border-stone-100 pt-3 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Speed */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-stone-600">Speed / Tempo</span>
            <span className="font-semibold text-stone-900">{speed.toFixed(2)}x</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="2.0"
            step="0.05"
            value={speed}
            onChange={(e) => setSpeed(parseFloat(e.target.value))}
            className="w-full accent-stone-900 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-stone-400 mt-0.5">
            <span>0.5x (Slow)</span>
            <span>1.0x (Normal)</span>
            <span>2.0x (Fast)</span>
          </div>
        </div>

        {/* Pitch */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-stone-600">Pitch</span>
            <span className="font-semibold text-stone-900">{pitch.toFixed(2)}</span>
          </div>
          <input
            type="range"
            min="0.5"
            max="1.5"
            step="0.05"
            value={pitch}
            onChange={(e) => setPitch(parseFloat(e.target.value))}
            className="w-full accent-stone-900 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-stone-400 mt-0.5">
            <span>Deep</span>
            <span>Balanced</span>
            <span>High</span>
          </div>
        </div>

        {/* Volume */}
        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <span className="font-medium text-stone-600">Volume</span>
            <span className="font-semibold text-stone-900">{Math.round(volume * 100)}%</span>
          </div>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="w-full accent-stone-900 cursor-pointer"
          />
          <div className="flex justify-between text-[10px] text-stone-400 mt-0.5">
            <span>Mute</span>
            <span>50%</span>
            <span>100%</span>
          </div>
        </div>
      </div>
    </div>
  );
};

