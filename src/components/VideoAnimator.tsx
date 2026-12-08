import React, { useState, useEffect, useRef } from "react";
import {
  Film,
  Upload,
  Play,
  Pause,
  Download,
  RotateCcw,
  Sparkles,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Maximize2,
  Layers,
  ArrowRight,
  Sliders,
  Image as ImageIcon,
  Tv,
  Smartphone,
  ExternalLink,
} from "lucide-react";
import {
  VideoAspectRatio,
  VideoResolution,
  GeneratedVideo,
} from "../types";

const LOCAL_STORAGE_VIDEO_KEY = "tts_studio_veo_videos_v1";

const SAMPLE_IMAGES = [
  {
    id: "portrait",
    title: "Cinematic Portrait",
    url: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80",
    defaultPrompt:
      "A living cinematic portrait with subtle lifelike facial expressions, gentle head movement, hair swaying slightly, and warm ambient sunlight reflections.",
    aspect: "9:16" as VideoAspectRatio,
  },
  {
    id: "waterfall",
    title: "Nature Waterfall",
    url: "https://images.unsplash.com/photo-1546182990-dffeafbe841d?auto=format&fit=crop&w=800&q=80",
    defaultPrompt:
      "Cascading crystal clear water flowing rapidly over mossy rocks with mist rising, leaves gently swaying in the mountain breeze, and golden sunbeams filtering through.",
    aspect: "16:9" as VideoAspectRatio,
  },
  {
    id: "cyberpunk",
    title: "Neon City Street",
    url: "https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=800&q=80",
    defaultPrompt:
      "A futuristic rain-slicked city boulevard with glowing neon reflections in puddles, atmospheric steam drifting from vents, and smooth cinematic forward drone glide.",
    aspect: "16:9" as VideoAspectRatio,
  },
  {
    id: "mountain",
    title: "Alpine Peaks",
    url: "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80",
    defaultPrompt:
      "Epic cinematic aerial drone flyover through rugged snow-capped alpine peaks at sunrise, with soft morning clouds drifting through the valleys.",
    aspect: "16:9" as VideoAspectRatio,
  },
];

const ANIMATION_PRESETS = [
  {
    id: "subtle-cinematic",
    label: "Cinematic Push-In",
    desc: "Gentle forward camera move with rich atmospheric depth",
    prompt:
      "Smooth cinematic slow push-in shot with natural depth of field and soft environmental lighting.",
  },
  {
    id: "living-portrait",
    label: "Living Portrait",
    desc: "Natural breathing, gentle head tilt, and lifelike micro-expressions",
    prompt:
      "Gentle natural portrait animation with subtle breathing motion, lifelike micro-movements, and soft hair sway.",
  },
  {
    id: "slow-pan",
    label: "Wide Scenic Pan",
    desc: "Sweeping horizontal camera movement revealing scene breadth",
    prompt:
      "A majestic sweeping camera pan across the scenery with natural motion in clouds, trees, and environmental elements.",
  },
  {
    id: "dynamic-action",
    label: "Dynamic Energy",
    desc: "Energetic camera motion and lively particle/light dynamics",
    prompt:
      "Dynamic camera tracking with vibrant lighting shifts, realistic physics, and engaging motion energy.",
  },
];

const STATUS_MESSAGES = [
  "Analyzing image composition and depth vectors...",
  "Initializing temporal diffusion model (Veo 3.1)...",
  "Generating fluid motion paths and character micro-movements...",
  "Synthesizing realistic lighting, shadows, and reflections...",
  "Rendering seamless frame transitions...",
  "Encoding ultra-smooth high-definition MP4 stream...",
];

export const VideoAnimator: React.FC = () => {
  const [selectedImage, setSelectedImage] = useState<string>(SAMPLE_IMAGES[0].url);
  const [imageMimeType, setImageMimeType] = useState<string>("image/jpeg");
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>("9:16");
  const [resolution, setResolution] = useState<VideoResolution>("720p");
  const [prompt, setPrompt] = useState<string>(SAMPLE_IMAGES[0].defaultPrompt);
  const [activePresetId, setActivePresetId] = useState<string>("living-portrait");

  // Generation state
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [statusMessageIndex, setStatusMessageIndex] = useState<number>(0);
  const [progressPercent, setProgressPercent] = useState<number>(0);
  const [operationName, setOperationName] = useState<string | null>(null);
  const [currentVideo, setCurrentVideo] = useState<GeneratedVideo | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"result" | "compare">("result");

  // Video History
  const [videoHistory, setVideoHistory] = useState<GeneratedVideo[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_VIDEO_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoPlayerRef = useRef<HTMLVideoElement | null>(null);
  const pollingTimerRef = useRef<number | null>(null);
  const messageTimerRef = useRef<number | null>(null);

  // Cycle status messages during generation
  useEffect(() => {
    if (!isGenerating) {
      if (messageTimerRef.current) clearInterval(messageTimerRef.current);
      return;
    }

    setStatusMessageIndex(0);
    setProgressPercent(10);

    messageTimerRef.current = window.setInterval(() => {
      setStatusMessageIndex((prev) => (prev + 1) % STATUS_MESSAGES.length);
      setProgressPercent((prev) => Math.min(92, prev + Math.floor(Math.random() * 8 + 4)));
    }, 4500);

    return () => {
      if (messageTimerRef.current) clearInterval(messageTimerRef.current);
    };
  }, [isGenerating]);

  // Clean up polling on unmount
  useEffect(() => {
    return () => {
      if (pollingTimerRef.current) clearTimeout(pollingTimerRef.current);
      if (messageTimerRef.current) clearInterval(messageTimerRef.current);
    };
  }, []);

  // Handle local image file upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setErrorMessage("Please select a valid image file (PNG, JPG, WebP).");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      if (result) {
        setSelectedImage(result);
        setImageMimeType(file.type || "image/jpeg");
        setErrorMessage(null);
      }
    };
    reader.readAsDataURL(file);
  };

  // Convert image URL to base64 if needed
  const getCleanBase64Image = async (imgSrc: string): Promise<{ base64: string; mimeType: string }> => {
    if (imgSrc.startsWith("data:")) {
      const match = imgSrc.match(/^data:([^;]+);base64,(.+)$/);
      if (match) {
        return { mimeType: match[1], base64: match[2] };
      }
    }

    // Remote image URL: fetch and convert to base64
    const res = await fetch(imgSrc);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
        if (match) {
          resolve({ mimeType: match[1], base64: match[2] });
        } else {
          resolve({ mimeType: blob.type || "image/jpeg", base64: dataUrl });
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  // Trigger Veo Generation
  const handleGenerateVideo = async () => {
    try {
      setIsGenerating(true);
      setErrorMessage(null);
      setProgressPercent(15);

      const { base64, mimeType } = await getCleanBase64Image(selectedImage);

      // 1. Request generation
      const genRes = await fetch("/api/video/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          prompt,
          aspectRatio,
          resolution,
        }),
      });

      const genData = await genRes.json();
      if (!genRes.ok || !genData.success) {
        throw new Error(genData.error || "Failed to start Veo video generation.");
      }

      const opName = genData.operationName;
      setOperationName(opName);

      // 2. Poll for completion
      await pollVideoStatus(opName);
    } catch (err: any) {
      console.error("Video Generation Error:", err);
      setErrorMessage(err.message || "Failed to generate video.");
      setIsGenerating(false);
    }
  };

  // Polling loop
  const pollVideoStatus = async (opName: string) => {
    try {
      const statusRes = await fetch("/api/video/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operationName: opName }),
      });

      const statusData = await statusRes.json();

      if (statusData.error) {
        throw new Error(`Veo Generation Error: ${statusData.error}`);
      }

      if (statusData.done) {
        // Video finished! Download stream
        setProgressPercent(95);
        await downloadGeneratedVideo(opName);
      } else {
        // Continue polling every 4 seconds
        pollingTimerRef.current = window.setTimeout(() => {
          pollVideoStatus(opName);
        }, 4000);
      }
    } catch (err: any) {
      console.error("Polling error:", err);
      setErrorMessage(err.message || "Error checking video generation progress.");
      setIsGenerating(false);
    }
  };

  // Download video blob from backend
  const downloadGeneratedVideo = async (opName: string) => {
    try {
      const downloadRes = await fetch("/api/video/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operationName: opName }),
      });

      if (!downloadRes.ok) {
        const errorJson = await downloadRes.json().catch(() => ({}));
        throw new Error(errorJson.error || "Failed to download generated video.");
      }

      const blob = await downloadRes.blob();
      const videoBlobUrl = URL.createObjectURL(blob);

      const newVideo: GeneratedVideo = {
        id: `video_${Date.now()}`,
        prompt,
        originalImage: selectedImage,
        videoUrl: videoBlobUrl,
        aspectRatio,
        resolution,
        model: "veo-3.1-fast-generate-preview",
        createdAt: Date.now(),
      };

      setCurrentVideo(newVideo);
      setProgressPercent(100);
      setIsGenerating(false);

      // Save to history
      setVideoHistory((prev) => {
        const updated = [newVideo, ...prev.slice(0, 9)];
        try {
          // Store lightweight references in localStorage
          localStorage.setItem(
            LOCAL_STORAGE_VIDEO_KEY,
            JSON.stringify(
              updated.map((v) => ({
                ...v,
                // do not store giant blob urls across refreshes
                videoUrl: "",
              }))
            )
          );
        } catch {}
        return updated;
      });
    } catch (err: any) {
      console.error("Download video error:", err);
      setErrorMessage(err.message || "Failed to finalize video.");
      setIsGenerating(false);
    }
  };

  // Direct MP4 file download for user
  const handleDownloadFile = () => {
    if (!currentVideo?.videoUrl) return;
    const a = document.createElement("a");
    a.href = currentVideo.videoUrl;
    a.download = `veo-animation-${currentVideo.aspectRatio.replace(":", "x")}-${Date.now()}.mp4`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Top Banner & Veo Model Badge */}
      <div className="p-5 rounded-2xl bg-gradient-to-r from-stone-900 via-stone-850 to-stone-900 text-stone-100 shadow-md flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300 flex items-center justify-center shrink-0 shadow-inner">
            <Film className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                Animate Images into Video
              </h2>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 font-semibold">
                veo-3.1-fast-generate-preview
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded-full bg-stone-700 text-stone-200 border border-stone-600">
                Veo Video AI
              </span>
            </div>
            <p className="text-xs text-stone-300 mt-0.5">
              Transform still photos into cinematic videos with fluid physics, lighting, and aspect ratio controls (16:9 & 9:16).
            </p>
          </div>
        </div>
      </div>

      {/* Error alert */}
      {errorMessage && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{errorMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-xs font-medium text-rose-700 hover:text-rose-950 underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Studio Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Image Selector & Config */}
        <div className="lg:col-span-5 flex flex-col gap-5">
          {/* Source Image Selector */}
          <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-sm flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
                <ImageIcon className="w-3.5 h-3.5 text-amber-600" />
                <span>1. Source Photo</span>
              </label>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold text-stone-700 hover:text-stone-900 px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 transition-colors flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5 text-amber-600" />
                <span>Upload Photo</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            {/* Current Selected Image Preview */}
            <div className="relative rounded-xl overflow-hidden bg-stone-900 border border-stone-200/80 aspect-video flex items-center justify-center group shadow-inner">
              <img
                src={selectedImage}
                alt="Source preview"
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-102"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-stone-900/60 via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white text-[11px] pointer-events-none">
                <span className="font-medium drop-shadow-xs">Active Source Image</span>
                <span className="px-2 py-0.5 rounded-full bg-black/50 backdrop-blur-xs font-mono text-[10px]">
                  Ready for Veo
                </span>
              </div>
            </div>

            {/* Quick Sample Photos */}
            <div>
              <span className="text-[11px] font-semibold text-stone-500 mb-2 block">
                Or select a sample photo:
              </span>
              <div className="grid grid-cols-4 gap-2">
                {SAMPLE_IMAGES.map((sample) => (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => {
                      setSelectedImage(sample.url);
                      setPrompt(sample.defaultPrompt);
                      setAspectRatio(sample.aspect);
                    }}
                    className={`relative rounded-xl overflow-hidden aspect-square border transition-all ${
                      selectedImage === sample.url
                        ? "border-amber-500 ring-2 ring-amber-400 scale-102 shadow-xs"
                        : "border-stone-200 hover:border-stone-400 opacity-80 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={sample.url}
                      alt={sample.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 p-1 bg-black/60 text-white text-[9px] font-medium truncate text-center">
                      {sample.title}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Aspect Ratio & Resolution Configuration */}
          <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-sm flex flex-col gap-4">
            <label className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-amber-600" />
              <span>2. Aspect Ratio & Resolution</span>
            </label>

            {/* Aspect Ratio Cards (16:9 vs 9:16) */}
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                id="aspect-16-9-btn"
                onClick={() => setAspectRatio("16:9")}
                className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all ${
                  aspectRatio === "16:9"
                    ? "border-stone-900 bg-stone-900 text-white shadow-xs"
                    : "border-stone-200 hover:border-stone-300 bg-stone-50/60 text-stone-800"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <Tv className={`w-4 h-4 ${aspectRatio === "16:9" ? "text-amber-400" : "text-stone-500"}`} />
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300">
                    16:9
                  </span>
                </div>
                <div>
                  <span className="text-xs font-bold block">Landscape</span>
                  <span className={`text-[10px] ${aspectRatio === "16:9" ? "text-stone-300" : "text-stone-500"}`}>
                    Desktop & YouTube
                  </span>
                </div>
              </button>

              <button
                type="button"
                id="aspect-9-16-btn"
                onClick={() => setAspectRatio("9:16")}
                className={`p-3 rounded-xl border text-left flex flex-col justify-between transition-all ${
                  aspectRatio === "9:16"
                    ? "border-stone-900 bg-stone-900 text-white shadow-xs"
                    : "border-stone-200 hover:border-stone-300 bg-stone-50/60 text-stone-800"
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <Smartphone className={`w-4 h-4 ${aspectRatio === "9:16" ? "text-amber-400" : "text-stone-500"}`} />
                  <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300">
                    9:16
                  </span>
                </div>
                <div>
                  <span className="text-xs font-bold block">Portrait</span>
                  <span className={`text-[10px] ${aspectRatio === "9:16" ? "text-stone-300" : "text-stone-500"}`}>
                    Reels, Shorts & TikTok
                  </span>
                </div>
              </button>
            </div>

            {/* Resolution selector */}
            <div className="flex items-center justify-between pt-2 border-t border-stone-100">
              <span className="text-xs font-medium text-stone-700">Resolution:</span>
              <div className="flex items-center gap-1.5 bg-stone-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setResolution("720p")}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                    resolution === "720p"
                      ? "bg-white text-stone-900 shadow-2xs font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  720p (Fast)
                </button>
                <button
                  type="button"
                  onClick={() => setResolution("1080p")}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                    resolution === "1080p"
                      ? "bg-white text-stone-900 shadow-2xs font-semibold"
                      : "text-stone-600 hover:text-stone-900"
                  }`}
                >
                  1080p (FHD)
                </button>
              </div>
            </div>
          </div>

          {/* Animation Motion Prompt & Presets */}
          <div className="p-5 rounded-2xl bg-white border border-stone-200 shadow-sm flex flex-col gap-3">
            <label className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>3. Animation Motion Prompt</span>
              </span>
            </label>

            {/* Preset chips */}
            <div className="grid grid-cols-2 gap-2">
              {ANIMATION_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setActivePresetId(preset.id);
                    setPrompt(preset.prompt);
                  }}
                  className={`p-2 rounded-xl border text-left transition-all ${
                    activePresetId === preset.id
                      ? "border-amber-500 bg-amber-50/80 text-stone-900 ring-1 ring-amber-400"
                      : "border-stone-200 hover:border-stone-300 bg-stone-50/50 text-stone-700"
                  }`}
                >
                  <span className="text-[11px] font-bold block">{preset.label}</span>
                  <span className="text-[10px] text-stone-500 line-clamp-1">{preset.desc}</span>
                </button>
              ))}
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              rows={3}
              placeholder="Describe the desired camera motion, physics, character action, or atmospheric lighting..."
              className="w-full text-xs p-3 rounded-xl border border-stone-200 bg-stone-50/60 text-stone-800 focus:outline-none focus:ring-1 focus:ring-amber-500 leading-relaxed"
            />

            {/* Generate Button */}
            <button
              type="button"
              id="generate-veo-video-btn"
              disabled={isGenerating || !selectedImage}
              onClick={handleGenerateVideo}
              className="w-full py-3.5 px-4 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-semibold text-xs tracking-wide shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 mt-1 cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  <span>Generating Video with Veo 3.1...</span>
                </>
              ) : (
                <>
                  <Film className="w-4 h-4 text-amber-400" />
                  <span>Generate Veo Video ({aspectRatio})</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Right Column: Video Player & Output Results */}
        <div className="lg:col-span-7 flex flex-col gap-4">
          <div className="p-6 rounded-2xl bg-white border border-stone-200 shadow-sm flex flex-col items-center justify-center min-h-[500px]">
            {/* Generating State */}
            {isGenerating ? (
              <div className="w-full max-w-md py-12 flex flex-col items-center text-center gap-4">
                <div className="w-20 h-20 rounded-2xl bg-amber-50 border border-amber-200/90 flex items-center justify-center shadow-inner relative">
                  <Film className="w-10 h-10 text-amber-600 animate-pulse" />
                  <div className="absolute inset-0 rounded-2xl border-2 border-amber-500 border-t-transparent animate-spin" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <h3 className="text-sm font-bold text-stone-900">
                    Veo 3.1 Fast Generating Video
                  </h3>
                  <p className="text-xs text-amber-700 font-medium animate-pulse">
                    {STATUS_MESSAGES[statusMessageIndex]}
                  </p>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden mt-2">
                  <div
                    className="bg-gradient-to-r from-amber-500 to-orange-500 h-full rounded-full transition-all duration-700 ease-out"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <span className="text-[11px] font-mono text-stone-400">
                  {progressPercent}% Complete • Aspect Ratio: {aspectRatio}
                </span>

                <p className="text-[11px] text-stone-400 mt-2 max-w-xs leading-relaxed">
                  Video generation utilizes deep neural temporal interpolation and usually finishes in under 60 seconds.
                </p>
              </div>
            ) : currentVideo ? (
              /* Generated Video Player */
              <div className="w-full flex flex-col gap-4">
                {/* View Tabs */}
                <div className="flex items-center justify-between border-b border-stone-200 pb-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab("result")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        activeTab === "result"
                          ? "bg-stone-900 text-white"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      Veo Animated Video
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("compare")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                        activeTab === "compare"
                          ? "bg-stone-900 text-white"
                          : "text-stone-600 hover:text-stone-900"
                      }`}
                    >
                      Before & After
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadFile}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download MP4</span>
                    </button>
                  </div>
                </div>

                {/* Video Stage */}
                {activeTab === "result" ? (
                  <div
                    className={`relative rounded-2xl overflow-hidden bg-black flex items-center justify-center mx-auto shadow-lg border border-stone-800 ${
                      currentVideo.aspectRatio === "9:16"
                        ? "w-full max-w-[320px] aspect-[9/16]"
                        : "w-full aspect-[16/9]"
                    }`}
                  >
                    <video
                      ref={videoPlayerRef}
                      src={currentVideo.videoUrl}
                      controls
                      autoPlay
                      loop
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  </div>
                ) : (
                  /* Side by side comparison */
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="flex flex-col gap-2">
                      <span className="text-[11px] font-bold text-stone-500 uppercase tracking-wide">
                        Original Photo
                      </span>
                      <div className="rounded-xl overflow-hidden bg-stone-900 border border-stone-200 aspect-[16/9] sm:aspect-auto sm:h-72">
                        <img
                          src={currentVideo.originalImage}
                          alt="Original"
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </div>

                    <div className="flex flex-col gap-2">
                      <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wide flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-500" />
                        Veo 3.1 Animated Video
                      </span>
                      <div className="rounded-xl overflow-hidden bg-black border border-stone-800 aspect-[16/9] sm:aspect-auto sm:h-72 flex items-center justify-center">
                        <video
                          src={currentVideo.videoUrl}
                          controls
                          autoPlay
                          loop
                          playsInline
                          className="w-full h-full object-contain"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {/* Video Metadata specs */}
                <div className="p-3.5 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-700 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1 font-semibold text-stone-900">
                      <Film className="w-3.5 h-3.5 text-amber-600" />
                      {currentVideo.model}
                    </span>
                    <span className="text-stone-300">•</span>
                    <span>Aspect: {currentVideo.aspectRatio}</span>
                    <span className="text-stone-300">•</span>
                    <span>Resolution: {currentVideo.resolution}</span>
                  </div>

                  <span className="text-[11px] text-stone-500">
                    {new Date(currentVideo.createdAt).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ) : (
              /* Idle Placeholder State */
              <div className="flex flex-col items-center text-center p-8 max-w-sm gap-3">
                <div className="w-16 h-16 rounded-2xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-400">
                  <Film className="w-8 h-8" />
                </div>
                <h3 className="text-sm font-bold text-stone-800">No Video Generated Yet</h3>
                <p className="text-xs text-stone-500 leading-normal">
                  Upload an image or choose a sample photo on the left, pick your aspect ratio (16:9 landscape or 9:16 portrait), and click <strong>Generate Veo Video</strong>.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
