export type TTSEngine = "gemini" | "browser";

export type StudioTab = "tts" | "live" | "video";

export type GeminiVoiceName =
  | "Aoede"
  | "Kore"
  | "Puck"
  | "Leda"
  | "Callirrhoe"
  | "Charon"
  | "Fenrir"
  | "Zephyr"
  | "Orpheus"
  | "Iapetus";

export interface VoicePreset {
  id: GeminiVoiceName;
  name: string;
  gender: "Female" | "Male" | "Neutral";
  description: string;
  tag: string;
  accentColor: string;
  recommendedFor?: string;
  isTrending?: boolean;
}

export interface TonePreset {
  id: string;
  label: string;
  promptPrefix: string;
  iconName: string;
  badge?: string;
}

export interface GeneratedSpeech {
  id: string;
  title: string;
  text: string;
  engine: TTSEngine;
  voiceName: string;
  toneLabel?: string;
  duration: number; // in seconds
  audioUrl?: string; // Data URL or object URL
  createdAt: number;
  isMultiSpeaker?: boolean;
}

export interface SampleScript {
  id: string;
  category: string;
  title: string;
  tone: string;
  text: string;
  suggestedVoice: GeminiVoiceName;
  badge?: string;
}

// =======================
// GEMINI LIVE API TYPES
// =======================
export type LiveStatus =
  | "disconnected"
  | "connecting"
  | "ready"
  | "listening"
  | "speaking"
  | "interrupted"
  | "error";

export interface LiveChatMessage {
  id: string;
  sender: "user" | "gemini";
  text?: string;
  timestamp: number;
  isAudio?: boolean;
}

// =======================
// VEO VIDEO GENERATION TYPES
// =======================
export type VideoAspectRatio = "16:9" | "9:16";
export type VideoResolution = "720p" | "1080p";

export interface GeneratedVideo {
  id: string;
  prompt: string;
  originalImage: string;
  videoUrl: string;
  aspectRatio: VideoAspectRatio;
  resolution: VideoResolution;
  model: string;
  createdAt: number;
}
