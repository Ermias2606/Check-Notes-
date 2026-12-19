import React, { useRef, useEffect, useState, useCallback } from 'react';
import {
  Camera,
  RotateCw,
  Sun,
  Activity,
  Zap,
  Sparkles,
  AlertCircle,
  Eye,
  CheckCircle2,
  Volume2,
  VolumeX
} from 'lucide-react';
import { CvEngine } from '../utils/cvEngine';
import { SoundEngine } from '../utils/audioSynth';
import { Denomination, FrameMetrics } from '../types/cashCheck';

interface CameraScannerProps {
  onCapture: (imageDataUrl: string, autoDenom?: Denomination) => void;
  onAutoSort?: (imageDataUrl: string, autoDenom?: Denomination) => void;
  isAutoScanEnabled: boolean;
  onToggleAutoScan: () => void;
  selectedDenom: Denomination;
}

export const CameraScanner: React.FC<CameraScannerProps> = ({
  onCapture,
  onAutoSort,
  isAutoScanEnabled,
  onToggleAutoScan,
  selectedDenom
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const prevPixelsRef = useRef<Uint8ClampedArray | null>(null);

  const [cameraActive, setCameraActive] = useState<boolean>(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');

  const [metrics, setMetrics] = useState<FrameMetrics>({
    fps: 0,
    luminance: 128,
    lightingStatus: 'Good',
    stability: 0,
    noteInFrame: false
  });

  const [stableHoldMs, setStableHoldMs] = useState<number>(0);
  const [isFlashing, setIsFlashing] = useState<boolean>(false);
  const [autoCooldown, setAutoCooldown] = useState<boolean>(false);

  // FPS tracking
  const fpsFrameCount = useRef<number>(0);
  const fpsLastTime = useRef<number>(performance.now());
  const currentFps = useRef<number>(0);

  // Stability hold tracking for Auto-Capture
  const stableStartRef = useRef<number | null>(null);

  const stopCameraStream = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCameraStream = useCallback(async () => {
    stopCameraStream();
    setCameraError(null);

    try {
      const constraints: MediaStreamConstraints = {
        video: {
          facingMode: { ideal: facingMode },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        },
        audio: false
      };

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.onloadedmetadata = () => {
          videoRef.current?.play().catch(() => {});
          setCameraActive(true);
        };
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Camera access denied or unavailable.';
      setCameraError(msg);
      setCameraActive(false);
    }
  }, [facingMode, stopCameraStream]);

  // Capture frame as high-res PNG data URL
  const captureFrame = useCallback(() => {
    if (!videoRef.current || videoRef.current.readyState < 2) return null;

    const v = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = v.videoWidth || 960;
    canvas.height = v.videoHeight || 540;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.92);

    // Audio & flash feedback
    SoundEngine.playShutter();
    setIsFlashing(true);
    setTimeout(() => setIsFlashing(false), 150);

    return dataUrl;
  }, []);

  const handleManualCapture = () => {
    const dataUrl = captureFrame();
    if (dataUrl) {
      onCapture(dataUrl, metrics.detectedColorDenom);
    }
  };

  // Real-Time Frame Processing Loop
  useEffect(() => {
    if (!cameraActive || !videoRef.current) return;

    let isActive = true;

    const processLoop = () => {
      if (!isActive) return;

      const now = performance.now();
      fpsFrameCount.current++;

      if (now - fpsLastTime.current >= 500) {
        currentFps.current = Math.round((fpsFrameCount.current * 1000) / (now - fpsLastTime.current));
        fpsFrameCount.current = 0;
        fpsLastTime.current = now;
      }

      if (videoRef.current && videoRef.current.readyState >= 2) {
        const result = CvEngine.analyzeFrame(videoRef.current, prevPixelsRef.current);
        if (result) {
          prevPixelsRef.current = result.currentPixels;
          const frameMetrics: FrameMetrics = {
            ...result.metrics,
            fps: currentFps.current
          };
          setMetrics(frameMetrics);

          // Real-time Auto-Scan logic
          if (isAutoScanEnabled && !autoCooldown) {
            if (frameMetrics.stability >= 80 && frameMetrics.noteInFrame) {
              if (stableStartRef.current === null) {
                stableStartRef.current = now;
              }
              const duration = now - stableStartRef.current;
              setStableHoldMs(duration);

              // Auto-capture after 750ms of steady note positioning
              if (duration >= 750) {
                const captured = captureFrame();
                if (captured) {
                  setAutoCooldown(true);
                  stableStartRef.current = null;
                  setStableHoldMs(0);

                  if (onAutoSort) {
                    onAutoSort(captured, frameMetrics.detectedColorDenom);
                  } else {
                    onCapture(captured, frameMetrics.detectedColorDenom);
                  }

                  // Cooldown for 1.8 seconds before scanning next note
                  setTimeout(() => {
                    setAutoCooldown(false);
                  }, 1800);
                }
              }
            } else {
              stableStartRef.current = null;
              setStableHoldMs(0);
            }
          }
        }
      }

      animFrameRef.current = requestAnimationFrame(processLoop);
    };

    animFrameRef.current = requestAnimationFrame(processLoop);

    return () => {
      isActive = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [cameraActive, isAutoScanEnabled, autoCooldown, captureFrame, onAutoSort, onCapture]);

  // Clean up stream on unmount
  useEffect(() => {
    return () => {
      stopCameraStream();
    };
  }, [stopCameraStream]);

  return (
    <div className="space-y-4">
      {/* Video Viewport Container */}
      <div className="relative w-full aspect-[16/10] sm:aspect-[2/1] rounded-2xl overflow-hidden bg-[#0F172A] border-2 border-slate-700 shadow-inner flex items-center justify-center select-none">
        {/* Shutter flash animation */}
        {isFlashing && (
          <div className="absolute inset-0 bg-white z-40 pointer-events-none opacity-90 transition-opacity" />
        )}

        {/* Video Element */}
        <video
          ref={videoRef}
          playsInline
          muted
          autoPlay
          className={`w-full h-full object-cover transition-opacity duration-300 ${cameraActive ? 'opacity-100' : 'opacity-0'}`}
        />

        {/* Camera inactive overlay / starter */}
        {!cameraActive && (
          <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center z-10 bg-[#0F2942]/90 backdrop-blur-xs">
            <div className="w-16 h-16 rounded-2xl bg-[#D97706]/15 border border-[#D97706]/40 flex items-center justify-center mb-3">
              <Camera className="w-8 h-8 text-[#D97706]" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mb-1">
              Live Camera Scanner
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 max-w-sm mb-4">
              Inspect physical Ethiopian Birr banknotes with real-time frame stability tracking and auto-capture.
            </p>
            {cameraError ? (
              <div className="flex items-center gap-2 text-xs text-[#E11D48] bg-[#FFF1F2] px-3.5 py-2 rounded-xl mb-4 max-w-md">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{cameraError}</span>
              </div>
            ) : null}
            <button
              onClick={startCameraStream}
              className="px-5 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-bold text-sm shadow-md flex items-center gap-2 transition-transform active:scale-95"
            >
              <Zap className="w-4 h-4" /> Start Real-Time Camera
            </button>
          </div>
        )}

        {/* ACTIVE CAMERA HUD OVERLAYS */}
        {cameraActive && (
          <>
            {/* Top HUD Telemetry Bar */}
            <div className="absolute top-3 inset-x-3 flex items-center justify-between text-[11px] font-mono text-white/90 z-20 pointer-events-none">
              <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-white/10">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-bold tabular-nums">{metrics.fps} FPS</span>
                <span className="text-white/40">|</span>
                <span className="flex items-center gap-1">
                  <Sun className="w-3 h-3 text-amber-400" />
                  <span>{metrics.lightingStatus}</span>
                </span>
              </div>

              {metrics.identifiedDenom ? (
                <div className="flex items-center gap-2 bg-[#0F2942]/95 backdrop-blur-md px-3.5 py-1.5 rounded-xl border border-[#D97706] text-white shadow-lg animate-pulse">
                  <Sparkles className="w-4 h-4 text-[#D97706]" />
                  <div className="flex items-center gap-1.5">
                    <span className="font-extrabold text-amber-400 text-xs">
                      Auto-Identified: {metrics.identifiedDenom.denomination} ETB
                    </span>
                    <span className="text-[10px] text-slate-300 hidden sm:inline">
                      ({metrics.identifiedDenom.amharicText || metrics.identifiedDenom.colorName})
                    </span>
                    <span className="text-[10px] font-mono text-emerald-400 font-bold">
                      {Math.round(metrics.identifiedDenom.confidence * 100)}%
                    </span>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1.5 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded-lg text-slate-300 text-xs">
                  <span>Align note to auto-identify</span>
                </div>
              )}

              <div className="flex items-center gap-2 bg-black/60 backdrop-blur-md px-2.5 py-1.5 rounded-lg border border-white/10">
                <Activity className="w-3 h-3 text-emerald-400" />
                <span>Stability:</span>
                <span className="font-bold text-emerald-300 tabular-nums">{metrics.stability}%</span>
              </div>
            </div>

            {/* Banknote Alignment Reticle (Aspect ratio ~2.1:1) */}
            <div className="absolute inset-0 flex items-center justify-center p-8 pointer-events-none z-10">
              <div
                className={`relative w-[85%] sm:w-[75%] aspect-[2.1/1] border-2 rounded-xl transition-all duration-200 ${
                  metrics.stability >= 80 && metrics.noteInFrame
                    ? 'border-emerald-400 bg-emerald-500/10 shadow-[0_0_20px_rgba(52,211,153,0.35)]'
                    : 'border-white/50 bg-black/15'
                }`}
              >
                {/* 4 Corner Targeting Brackets */}
                <div className="absolute -top-1 -left-1 w-5 h-5 border-t-4 border-l-4 border-amber-400 rounded-tl" />
                <div className="absolute -top-1 -right-1 w-5 h-5 border-t-4 border-r-4 border-amber-400 rounded-tr" />
                <div className="absolute -bottom-1 -left-1 w-5 h-5 border-b-4 border-l-4 border-amber-400 rounded-bl" />
                <div className="absolute -bottom-1 -right-1 w-5 h-5 border-b-4 border-r-4 border-amber-400 rounded-br" />

                {/* Sweeping Laser Scan Line */}
                <div className="absolute inset-x-0 h-0.5 bg-gradient-to-r from-transparent via-[#D97706] to-transparent shadow-[0_0_12px_#D97706] animate-[scan_2.4s_ease-in-out_infinite]" />

                {/* Reticle Watermark and Serial Target Areas */}
                <div className="absolute left-3 top-1/2 -translate-y-1/2 w-14 h-14 rounded-full border border-dashed border-white/30 flex items-center justify-center text-[9px] text-white/60">
                  Lion WM
                </div>
                <div className="absolute right-3 bottom-3 px-2 py-0.5 border border-dashed border-white/30 rounded text-[9px] text-white/60">
                  Serial No.
                </div>

                {/* Auto-Scan Steady Progress Indicator */}
                {isAutoScanEnabled && stableHoldMs > 0 && (
                  <div className="absolute -bottom-7 inset-x-0 flex flex-col items-center gap-1">
                    <span className="text-[10px] text-white font-mono uppercase tracking-wider font-bold">
                      Holding steady... {Math.round((stableHoldMs / 750) * 100)}%
                    </span>
                    <div className="w-40 h-1.5 rounded-full bg-black/60 overflow-hidden border border-white/20">
                      <div
                        className="h-full bg-emerald-400 transition-all duration-75"
                        style={{ width: `${Math.min(100, (stableHoldMs / 750) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Bottom HUD Quick Controls */}
            <div className="absolute bottom-3 inset-x-3 flex items-center justify-between z-20">
              <button
                onClick={() => setFacingMode((prev) => (prev === 'environment' ? 'user' : 'environment'))}
                className="p-2 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md text-white border border-white/10 text-xs flex items-center gap-1.5 transition-colors"
                title="Flip Camera"
              >
                <RotateCw className="w-4 h-4" />
                <span className="hidden sm:inline">Flip</span>
              </button>

              {/* Central Capture Trigger Button */}
              <button
                onClick={handleManualCapture}
                className="px-6 py-2.5 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-bold text-sm shadow-lg flex items-center gap-2 transition-all transform active:scale-95"
              >
                <Camera className="w-4 h-4" />
                <span>Snap & Inspect</span>
              </button>

              <button
                onClick={stopCameraStream}
                className="px-3 py-2 rounded-xl bg-black/60 hover:bg-black/80 backdrop-blur-md text-white border border-white/10 text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </>
        )}
      </div>

      {/* Auto-Scan & Audio Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 bg-white rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            onClick={onToggleAutoScan}
            className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
              isAutoScanEnabled
                ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${isAutoScanEnabled ? 'text-emerald-600' : 'text-slate-400'}`} />
            <span>Continuous Auto-Sort: {isAutoScanEnabled ? 'ON' : 'OFF'}</span>
          </button>
          <span className="text-[11px] text-slate-500 hidden sm:inline">
            Auto-captures when note is held steady in reticle
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              SoundEngine.setMuted(!SoundEngine.isMuted);
              // Force state re-render
              onToggleAutoScan();
              onToggleAutoScan();
            }}
            className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 text-xs flex items-center gap-1"
            title={SoundEngine.isMuted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {SoundEngine.isMuted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4 text-emerald-600" />}
            <span className="text-[11px] font-medium">{SoundEngine.isMuted ? 'Muted' : 'Audio On'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
