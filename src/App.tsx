import React, { useState, useEffect, useRef } from "react";
import {
  Sparkles,
  Volume2,
  Play,
  RotateCcw,
  Loader2,
  AlertCircle,
  Zap,
  CheckCircle2,
} from "lucide-react";
import { Header } from "./components/Header";
import { TextEditor } from "./components/TextEditor";
import { VoiceSelector } from "./components/VoiceSelector";
import { AudioPlayer } from "./components/AudioPlayer";
import { SpeechHistory } from "./components/SpeechHistory";
import { LiveVoiceChat } from "./components/LiveVoiceChat";
import { VideoAnimator } from "./components/VideoAnimator";
import {
  GeneratedSpeech,
  GeminiVoiceName,
  SampleScript,
  TTSEngine,
  StudioTab,
} from "./types";
import { GEMINI_VOICES, TONE_PRESETS } from "./data/presets";

const LOCAL_STORAGE_KEY = "tts_studio_history_v1";

export default function App() {
  const [text, setText] = useState<string>(
    "Viral reels se lekar trending shorts tak, yeh lively aawaaz hazaaro logo ne suni hai. Socho, isse aapke clips me istemaal karne par kya asar hoga?"
  );
  const [activeTab, setActiveTab] = useState<StudioTab>("tts");
  const [engine, setEngine] = useState<TTSEngine>("gemini");
  const [hasApiKey, setHasApiKey] = useState<boolean>(true);

  // Voice & Tone Settings
  const [selectedGeminiVoice, setSelectedGeminiVoice] = useState<GeminiVoiceName>("Aoede");
  const [browserVoices, setBrowserVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedBrowserVoiceUri, setSelectedBrowserVoiceUri] = useState<string>("");
  const [selectedToneId, setSelectedToneId] = useState<string>("viral-reels");
  const [previewingVoiceId, setPreviewingVoiceId] = useState<string | null>(null);

  // Multi-speaker dialogue options
  const [isMultiSpeaker, setIsMultiSpeaker] = useState<boolean>(false);
  const [speaker1Voice, setSpeaker1Voice] = useState<GeminiVoiceName>("Aoede");
  const [speaker2Voice, setSpeaker2Voice] = useState<GeminiVoiceName>("Puck");

  // Audio modifiers
  const [speed, setSpeed] = useState<number>(1.08);
  const [pitch, setPitch] = useState<number>(1.0);
  const [volume, setVolume] = useState<number>(1.0);

  // Playback & State
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [quotaNotice, setQuotaNotice] = useState<{
    active: boolean;
    countdown: number;
    message: string;
  } | null>(null);
  const [currentSpeech, setCurrentSpeech] = useState<GeneratedSpeech | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [highlightedWordIndex, setHighlightedWordIndex] = useState<number>(-1);

  // Countdown timer for quota reset
  useEffect(() => {
    if (!quotaNotice?.active || quotaNotice.countdown <= 0) return;
    const timer = setInterval(() => {
      setQuotaNotice((prev) => {
        if (!prev || prev.countdown <= 1) {
          return null;
        }
        return { ...prev, countdown: prev.countdown - 1 };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [quotaNotice?.active, quotaNotice?.countdown]);

  // History
  const [history, setHistory] = useState<GeneratedSpeech[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Audio Elements & Timers
  const audioElementRef = useRef<HTMLAudioElement | null>(null);
  const browserUtteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const browserTimerRef = useRef<number | null>(null);

  // Check health and browser voices on mount
  useEffect(() => {
    fetch("/api/health")
      .then((res) => res.json())
      .then((data) => {
        if (data.hasApiKey !== undefined) {
          setHasApiKey(data.hasApiKey);
        }
      })
      .catch(() => {});

    // Populate browser speech synthesis voices
    const populateVoices = () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          setBrowserVoices(voices);
          if (!selectedBrowserVoiceUri) {
            const defaultVoice = voices.find((v) => v.default) || voices[0];
            if (defaultVoice) setSelectedBrowserVoiceUri(defaultVoice.voiceURI);
          }
        }
      }
    };

    populateVoices();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.onvoiceschanged = populateVoices;
    }
  }, []);

  // Save history to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(history.slice(0, 25)));
    } catch (e) {
      console.warn("Could not save to localStorage", e);
    }
  }, [history]);

  // Sync volume & playback rate to HTML Audio
  useEffect(() => {
    if (audioElementRef.current) {
      audioElementRef.current.volume = volume;
      audioElementRef.current.playbackRate = speed;
    }
  }, [volume, speed]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (audioElementRef.current) {
        audioElementRef.current.pause();
        audioElementRef.current = null;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      if (browserTimerRef.current) {
        clearInterval(browserTimerRef.current);
      }
    };
  }, []);

  // Stop all active audio
  const stopAllAudio = () => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
      audioElementRef.current.currentTime = 0;
    }
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    if (browserTimerRef.current) {
      clearInterval(browserTimerRef.current);
      browserTimerRef.current = null;
    }
    setIsPlaying(false);
    setIsPaused(false);
    setCurrentTime(0);
    setHighlightedWordIndex(-1);
  };

  // Play Browser TTS
  const speakWithBrowser = (textToSpeak: string, recordToSave?: boolean) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setErrorMessage("Browser Speech Synthesis is not supported in this environment.");
      return;
    }

    stopAllAudio();
    setErrorMessage(null);

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    const chosenVoice = browserVoices.find((v) => v.voiceURI === selectedBrowserVoiceUri);
    if (chosenVoice) utterance.voice = chosenVoice;

    utterance.rate = speed;
    utterance.pitch = pitch;
    utterance.volume = volume;

    // Approximate duration
    const words = textToSpeak.trim().split(/\s+/);
    const approxDuration = Math.max(1, (words.length / 2.3) / speed);
    setDuration(approxDuration);

    utterance.onstart = () => {
      setIsPlaying(true);
      setIsPaused(false);
      const startTime = Date.now();
      browserTimerRef.current = window.setInterval(() => {
        const elapsed = (Date.now() - startTime) / 1000;
        setCurrentTime(Math.min(elapsed, approxDuration));
      }, 100);
    };

    utterance.onboundary = (event) => {
      if (event.name === "word") {
        const charIdx = event.charIndex;
        const textBefore = textToSpeak.substring(0, charIdx);
        const wordIndex = textBefore.trim().split(/\s+/).length - 1;
        setHighlightedWordIndex(Math.max(0, wordIndex));
      }
    };

    utterance.onend = () => {
      stopAllAudio();
    };

    utterance.onerror = (e) => {
      console.warn("Speech synthesis error:", e);
      stopAllAudio();
    };

    browserUtteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);

    if (recordToSave) {
      const newSpeech: GeneratedSpeech = {
        id: `speech-${Date.now()}`,
        title: textToSpeak.slice(0, 30) + "...",
        text: textToSpeak,
        engine: "browser",
        voiceName: chosenVoice?.name || "System Voice",
        duration: approxDuration,
        createdAt: Date.now(),
      };
      setCurrentSpeech(newSpeech);
      setHistory((prev) => [newSpeech, ...prev.filter((h) => h.id !== newSpeech.id)]);
    }
  };

  // Generate with Gemini AI TTS
  const generateWithGemini = async () => {
    if (!text.trim()) return;
    stopAllAudio();
    setIsGenerating(true);
    setErrorMessage(null);

    const activeTone = TONE_PRESETS.find((t) => t.id === selectedToneId);
    const tonePrompt = !isMultiSpeaker && activeTone ? activeTone.promptPrefix : "";

    try {
      const response = await fetch("/api/tts/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          voice: selectedGeminiVoice,
          tonePrompt,
          isMultiSpeaker,
          speaker1: { name: "Speaker 1", voice: speaker1Voice },
          speaker2: { name: "Speaker 2", voice: speaker2Voice },
        }),
      });

      const data = await response.json();

      // Check if Quota limit was exceeded (429)
      if (response.status === 429 || data.isQuotaExceeded) {
        setQuotaNotice({
          active: true,
          countdown: data.retryDelay || 20,
          message:
            "Gemini 3.1 Flash TTS quota limit reached on the free tier. We've automatically routed your speech to Browser Instant TTS so you can continue without interruption!",
        });
        // Immediately synthesize with Browser Engine as graceful fallback
        speakWithBrowser(text, true);
        return;
      }

      if (!response.ok || !data.success) {
        throw new Error(data.error || "Failed to synthesize speech.");
      }

      const newSpeech: GeneratedSpeech = {
        id: `speech-${Date.now()}`,
        title: text.slice(0, 30) + "...",
        text,
        engine: "gemini",
        voiceName: isMultiSpeaker
          ? `${speaker1Voice} & ${speaker2Voice}`
          : selectedGeminiVoice,
        toneLabel: isMultiSpeaker ? "Dialogue" : activeTone?.label,
        duration: data.duration || 5,
        audioUrl: data.audioUrl,
        createdAt: Date.now(),
        isMultiSpeaker,
      };

      setCurrentSpeech(newSpeech);
      setHistory((prev) => [newSpeech, ...prev.filter((h) => h.id !== newSpeech.id)]);
      setDuration(data.duration || 5);

      // Play audio automatically
      playAudioUrl(data.audioUrl);
    } catch (err: any) {
      console.warn("Gemini TTS synthesis fallback triggered:", err);
      let rawMsg = err.message || "Failed to generate speech.";
      
      // Clean up raw JSON error string if present
      if (rawMsg.includes("RESOURCE_EXHAUSTED") || rawMsg.includes("429") || rawMsg.includes("quota")) {
        setQuotaNotice({
          active: true,
          countdown: 20,
          message:
            "Gemini TTS quota exceeded. Switched to Browser Instant TTS engine for seamless speech playback.",
        });
        speakWithBrowser(text, true);
        return;
      }

      try {
        if (typeof rawMsg === "string" && rawMsg.startsWith("{")) {
          const parsed = JSON.parse(rawMsg);
          if (parsed?.error?.message) rawMsg = parsed.error.message;
        }
      } catch {
        // use rawMsg as is
      }

      setErrorMessage(rawMsg);
    } finally {
      setIsGenerating(false);
    }
  };

  // Play audio from data URL or history
  const playAudioUrl = (url: string) => {
    stopAllAudio();
    const audio = new Audio(url);
    audio.volume = volume;
    audio.playbackRate = speed;

    audio.onloadedmetadata = () => {
      setDuration(audio.duration || 1);
    };

    audio.ontimeupdate = () => {
      setCurrentTime(audio.currentTime);
      if (audio.duration) {
        const ratio = audio.currentTime / audio.duration;
        const words = text.trim().split(/\s+/);
        const estimatedWord = Math.floor(ratio * words.length);
        setHighlightedWordIndex(estimatedWord);
      }
    };

    audio.onplay = () => {
      setIsPlaying(true);
      setIsPaused(false);
    };

    audio.onpause = () => {
      setIsPlaying(false);
      setIsPaused(true);
    };

    audio.onended = () => {
      setIsPlaying(false);
      setIsPaused(false);
      setCurrentTime(0);
      setHighlightedWordIndex(-1);
    };

    audio.onerror = (e) => {
      console.warn("Audio playback error:", e);
      setIsPlaying(false);
    };

    audioElementRef.current = audio;
    audio.play().catch((err) => console.warn("Autoplay blocked:", err));
  };

  // Main Handle Convert Click
  const handleGenerate = () => {
    if (!text.trim()) return;
    if (engine === "gemini") {
      generateWithGemini();
    } else {
      speakWithBrowser(text, true);
    }
  };

  // Pause
  const handlePause = () => {
    if (audioElementRef.current) {
      audioElementRef.current.pause();
    } else if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.pause();
      setIsPaused(true);
      setIsPlaying(false);
    }
  };

  // Resume or Play
  const handlePlay = () => {
    if (audioElementRef.current && currentSpeech?.audioUrl) {
      audioElementRef.current.play();
    } else if (isPaused && typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.resume();
      setIsPlaying(true);
      setIsPaused(false);
    } else {
      handleGenerate();
    }
  };

  // Seek
  const handleSeek = (time: number) => {
    setCurrentTime(time);
    if (audioElementRef.current) {
      audioElementRef.current.currentTime = time;
    }
  };

  // Download Audio as WAV
  const handleDownload = () => {
    if (!currentSpeech?.audioUrl) {
      if (engine === "browser") {
        setErrorMessage("Direct audio download is available for Gemini AI synthesized tracks.");
      }
      return;
    }
    const a = document.createElement("a");
    a.href = currentSpeech.audioUrl;
    a.download = `tts-speech-${currentSpeech.voiceName.toLowerCase()}-${Date.now()}.wav`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Audition voice preview
  const handlePreviewVoice = async (voiceName: string) => {
    const previewPhrases: Record<string, string> = {
      Aoede: "Viral reels se lekar trending shorts tak, yeh lively aawaaz hazaaro logo ne suni hai!",
      Kore: "Hello! I am Kore. Warm, articulate, and balanced narration for all your content.",
      Puck: "Hey there! I am Puck, full of high energy and ready for reactions, comedy and shorts!",
      Leda: "Hi everyone! I am Leda, bright and friendly, perfect for lifestyle, beauty and daily tips.",
      Callirrhoe: "Greetings, I am Callirrhoe. Smooth, melodic, and lyrical voice flow.",
      Charon: "Greetings. I am Charon, with a calm and resonant deep baritone presence.",
      Fenrir: "This is Fenrir. Strong, cinematic, and authoritative voiceover delivery.",
      Zephyr: "Welcome. I am Zephyr, bringing calm, relaxed, and gentle mindfulness.",
      Orpheus: "Hello! I am Orpheus, your dynamic storytelling host.",
      Iapetus: "I am Iapetus. Deep, grounded, and gritty character narration.",
    };
    const phrase = previewPhrases[voiceName] || `Hello, this is the voice of ${voiceName}.`;
    
    stopAllAudio();
    setPreviewingVoiceId(voiceName);

    // If Gemini engine is selected and we can call API, synthesize a crisp 2-sec preview snippet
    if (engine === "gemini") {
      try {
        const tonePrompt = voiceName === "Aoede"
          ? "Speak in a lively, vibrant, energetic Hindi and Hinglish creator voice for viral reels"
          : "Speak naturally and articulately";

        const res = await fetch("/api/tts/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: phrase,
            voice: voiceName,
            tonePrompt,
          }),
        });
        const data = await res.json();
        if (data.audioUrl) {
          playAudioUrl(data.audioUrl);
          setPreviewingVoiceId(null);
          return;
        }
      } catch (e) {
        console.warn("Could not preview with Gemini API, falling back to browser speech", e);
      }
    }

    // Fallback or Instant Audition: Browser speech synthesis with voice-matched acoustic profile
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utt = new SpeechSynthesisUtterance(phrase);
      
      // Voice profile acoustics
      if (voiceName === "Aoede") {
        utt.rate = 1.1;
        utt.pitch = 1.15;
      } else if (voiceName === "Puck") {
        utt.rate = 1.15;
        utt.pitch = 1.25;
      } else if (voiceName === "Charon" || voiceName === "Iapetus") {
        utt.rate = 0.9;
        utt.pitch = 0.75;
      } else if (voiceName === "Fenrir") {
        utt.rate = 0.95;
        utt.pitch = 0.85;
      } else if (voiceName === "Zephyr") {
        utt.rate = 0.88;
        utt.pitch = 0.95;
      } else if (voiceName === "Leda" || voiceName === "Callirrhoe") {
        utt.rate = 1.02;
        utt.pitch = 1.1;
      } else {
        utt.rate = 1.0;
        utt.pitch = 1.0;
      }

      // Try matching language / gender voice if available
      const femaleVoices = browserVoices.filter((v) =>
        /female|woman|zira|samantha|karen|victoria|moira|veena|lekha/i.test(v.name)
      );
      const maleVoices = browserVoices.filter((v) =>
        /male|man|david|daniel|alex|fred|george|rishi/i.test(v.name)
      );

      if (["Aoede", "Kore", "Leda", "Callirrhoe"].includes(voiceName) && femaleVoices.length > 0) {
        utt.voice = femaleVoices[0];
      } else if (["Charon", "Fenrir", "Puck", "Orpheus", "Iapetus"].includes(voiceName) && maleVoices.length > 0) {
        utt.voice = maleVoices[0];
      }

      utt.onend = () => setPreviewingVoiceId(null);
      utt.onerror = () => setPreviewingVoiceId(null);
      window.speechSynthesis.speak(utt);
    } else {
      setPreviewingVoiceId(null);
    }
  };

  // Select Sample Script
  const handleSelectSample = (sample: SampleScript) => {
    setText(sample.text);
    if (sample.suggestedVoice) {
      setSelectedGeminiVoice(sample.suggestedVoice);
    }
    if (sample.tone) {
      setSelectedToneId(sample.tone);
    }
    if (sample.category === "Dialogue") {
      setIsMultiSpeaker(true);
    } else {
      setIsMultiSpeaker(false);
    }
  };

  // History handlers
  const handlePlayHistoryItem = (item: GeneratedSpeech) => {
    setCurrentSpeech(item);
    if (item.audioUrl) {
      playAudioUrl(item.audioUrl);
    } else {
      speakWithBrowser(item.text, false);
    }
  };

  const handleLoadIntoEditor = (item: GeneratedSpeech) => {
    setText(item.text);
    if (
      [
        "Aoede",
        "Kore",
        "Puck",
        "Leda",
        "Callirrhoe",
        "Charon",
        "Fenrir",
        "Zephyr",
        "Orpheus",
        "Iapetus",
      ].includes(item.voiceName)
    ) {
      setSelectedGeminiVoice(item.voiceName as GeminiVoiceName);
    }
  };

  const handleDeleteHistoryItem = (id: string) => {
    setHistory((prev) => prev.filter((item) => item.id !== id));
    if (currentSpeech?.id === id) {
      stopAllAudio();
      setCurrentSpeech(null);
    }
  };

  return (
    <div className="min-h-screen bg-stone-100/60 text-stone-900 flex flex-col font-sans selection:bg-amber-200 selection:text-stone-900">
      {/* Header */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        engine={engine}
        setEngine={setEngine}
        hasApiKey={hasApiKey}
      />

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 flex flex-col gap-6">
        {activeTab === "tts" && (
          <>
            {/* Quota Exceeded / Fallback Notification Banner */}
            {quotaNotice?.active && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200/90 text-amber-900 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
                <div className="flex items-start gap-3">
                  <div className="w-8 h-8 rounded-lg bg-amber-200/80 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                    <Zap className="w-4 h-4 text-amber-800" />
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-amber-950">
                        Gemini TTS Free Tier Rate Limit Active
                      </span>
                      {quotaNotice.countdown > 0 && (
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-200 text-amber-900 font-mono font-medium">
                          Reset in {quotaNotice.countdown}s
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-amber-800 leading-normal">
                      {quotaNotice.message}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                  <button
                    type="button"
                    id="quota-switch-engine-btn"
                    onClick={() => {
                      setEngine("browser");
                      setQuotaNotice(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-900 hover:bg-amber-950 text-white font-medium text-xs shadow-xs transition-colors flex items-center gap-1.5"
                  >
                    <Zap className="w-3.5 h-3.5 text-amber-300" />
                    <span>Switch to Browser Engine</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuotaNotice(null)}
                    className="p-1.5 text-amber-700 hover:text-amber-950 text-xs font-medium"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* Error Alert */}
            {errorMessage && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start justify-between gap-3 shadow-xs">
                <div className="flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span>{errorMessage}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setErrorMessage(null)}
                  className="text-rose-500 hover:text-rose-800 font-semibold text-xs"
                >
                  Dismiss
                </button>
              </div>
            )}

            {/* Studio Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Left Column: Script Editor & Controls (7 cols) */}
              <div className="lg:col-span-7 flex flex-col gap-6">
                <TextEditor
                  text={text}
                  setText={setText}
                  onSelectSample={handleSelectSample}
                  currentVoice={selectedGeminiVoice}
                  highlightedIndex={highlightedWordIndex}
                  isPlaying={isPlaying}
                  disabled={isGenerating}
                />

                {/* Primary Generation Button */}
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <button
                    type="button"
                    id="generate-speech-btn"
                    disabled={isGenerating || !text.trim()}
                    onClick={handleGenerate}
                    className="w-full sm:flex-1 py-3.5 px-6 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm shadow-md hover:shadow-lg disabled:opacity-50 transition-all flex items-center justify-center gap-2 active:scale-98"
                  >
                    {isGenerating ? (
                      <>
                        <Loader2 className="w-4 h-4 text-amber-400 animate-spin" />
                        <span>Synthesizing Voice Audio...</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-4 h-4 text-amber-400" />
                        <span>
                          {engine === "gemini"
                            ? isMultiSpeaker
                              ? "Generate 2-Speaker Dialogue"
                              : "Generate AI Speech"
                            : "Speak Instantly"}
                        </span>
                      </>
                    )}
                  </button>

                  {isPlaying && (
                    <button
                      type="button"
                      id="stop-playback-btn"
                      onClick={stopAllAudio}
                      className="w-full sm:w-auto py-3.5 px-5 rounded-xl bg-stone-200 hover:bg-stone-300 text-stone-800 font-medium text-sm transition-colors flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>Stop</span>
                    </button>
                  )}
                </div>

                {/* Audio Player Card (Active when speech exists) */}
                {(currentSpeech || isPlaying) && (
                  <AudioPlayer
                    currentSpeech={currentSpeech}
                    isPlaying={isPlaying}
                    isPaused={isPaused}
                    currentTime={currentTime}
                    duration={duration}
                    volume={volume}
                    playbackRate={speed}
                    onPlay={handlePlay}
                    onPause={handlePause}
                    onStop={stopAllAudio}
                    onSeek={handleSeek}
                    onVolumeChange={setVolume}
                    onPlaybackRateChange={setSpeed}
                    onDownload={handleDownload}
                  />
                )}
              </div>

              {/* Right Column: Voice & Studio Settings & History (5 cols) */}
              <div className="lg:col-span-5 flex flex-col gap-6">
                <VoiceSelector
                  engine={engine}
                  selectedGeminiVoice={selectedGeminiVoice}
                  setSelectedGeminiVoice={setSelectedGeminiVoice}
                  browserVoices={browserVoices}
                  selectedBrowserVoiceUri={selectedBrowserVoiceUri}
                  setSelectedBrowserVoiceUri={setSelectedBrowserVoiceUri}
                  selectedToneId={selectedToneId}
                  setSelectedToneId={setSelectedToneId}
                  speed={speed}
                  setSpeed={setSpeed}
                  pitch={pitch}
                  setPitch={setPitch}
                  volume={volume}
                  setVolume={setVolume}
                  isMultiSpeaker={isMultiSpeaker}
                  setIsMultiSpeaker={setIsMultiSpeaker}
                  speaker1Voice={speaker1Voice}
                  setSpeaker1Voice={setSpeaker1Voice}
                  speaker2Voice={speaker2Voice}
                  setSpeaker2Voice={setSpeaker2Voice}
                  onPreviewVoice={handlePreviewVoice}
                  previewingVoiceId={previewingVoiceId}
                />

                {/* Generated Speeches History */}
                <SpeechHistory
                  history={history}
                  currentPlayingId={currentSpeech?.id || null}
                  isPlaying={isPlaying}
                  onPlayItem={handlePlayHistoryItem}
                  onPauseItem={handlePause}
                  onLoadIntoEditor={handleLoadIntoEditor}
                  onDeleteItem={handleDeleteHistoryItem}
                  onClearHistory={() => {
                    setHistory([]);
                    localStorage.removeItem(LOCAL_STORAGE_KEY);
                  }}
                />
              </div>
            </div>
          </>
        )}

        {/* Live Voice Conversation Tab */}
        {activeTab === "live" && <LiveVoiceChat />}

        {/* Animate to Video Tab */}
        {activeTab === "video" && <VideoAnimator />}
      </main>
    </div>
  );
}
