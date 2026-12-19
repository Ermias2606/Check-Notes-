import React, { useRef, useEffect, useState, useMemo } from 'react';
import {
  Eye,
  Sparkles,
  Ruler,
  ZoomIn,
  ZoomOut,
  Maximize2,
  AlertTriangle,
  Banknote,
  Sun,
  ShieldCheck,
  CheckCircle2
} from 'lucide-react';
import { CvEngine } from '../utils/cvEngine';
import { Denomination, DefectItem } from '../types/cashCheck';
import { DENOM_THEMES } from '../utils/nbeRules';

export type InspectionFilterMode = 'normal' | 'uv' | 'watermark' | 'heatmap' | 'edges';

interface InspectionCanvasProps {
  imageSrc: string | null;
  denomination: Denomination;
  defect: DefectItem | null;
  isSuspiciousFake?: boolean;
  filterMode: InspectionFilterMode;
  onChangeFilterMode: (mode: InspectionFilterMode) => void;
  onTearMeasured?: (lengthMm: number) => void;
}

export const InspectionCanvas: React.FC<InspectionCanvasProps> = ({
  imageSrc,
  denomination,
  defect,
  isSuspiciousFake = false,
  filterMode,
  onChangeFilterMode,
  onTearMeasured
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [caliperActive, setCaliperActive] = useState<boolean>(false);

  // Caliper coordinates in percentage (0 to 100)
  const [pinA, setPinA] = useState<{ x: number; y: number }>({ x: 55, y: 18 });
  const [pinB, setPinB] = useState<{ x: number; y: number }>({ x: 67, y: 38 });
  const [draggingPin, setDraggingPin] = useState<'A' | 'B' | null>(null);

  const theme = DENOM_THEMES[denomination] || DENOM_THEMES[200];

  // Caliper distance calculation:
  // Standard ETB banknote width is ~145mm, height is ~65mm
  const measuredMm = useMemo(() => {
    const dx = ((pinB.x - pinA.x) / 100) * 145;
    const dy = ((pinB.y - pinA.y) / 100) * 65;
    const dist = Math.round(Math.sqrt(dx * dx + dy * dy));
    return dist;
  }, [pinA, pinB]);

  useEffect(() => {
    if (caliperActive && onTearMeasured) {
      onTearMeasured(measuredMm);
    }
  }, [caliperActive, measuredMm, onTearMeasured]);

  // Redraw canvas with image and selected filter
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 640;
    const H = 305; // 2.1:1 ratio
    canvas.width = W;
    canvas.height = H;

    if (imageSrc) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        ctx.clearRect(0, 0, W, H);
        ctx.drawImage(img, 0, 0, W, H);
        // Process through multi-spectrum filter engine
        CvEngine.processVisualFilter(canvas, filterMode, {
          denomination,
          defect,
          isSuspiciousFake
        });
      };
      img.src = imageSrc;
    } else {
      // Draw procedural high-res banknote graphic onto canvas
      ctx.clearRect(0, 0, W, H);
      drawSyntheticBanknote(ctx, W, H, denomination, theme, defect);
      // Apply selected filter
      CvEngine.processVisualFilter(canvas, filterMode, {
        denomination,
        defect,
        isSuspiciousFake
      });
    }
  }, [imageSrc, denomination, theme, defect, filterMode, isSuspiciousFake]);

  // Caliper Drag Handlers
  const handlePointerDown = (pin: 'A' | 'B') => (e: React.PointerEvent) => {
    e.stopPropagation();
    setDraggingPin(pin);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingPin || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));

    if (draggingPin === 'A') {
      setPinA({ x: Math.round(x), y: Math.round(y) });
    } else {
      setPinB({ x: Math.round(x), y: Math.round(y) });
    }
  };

  const handlePointerUp = () => {
    setDraggingPin(null);
  };

  return (
    <div className="space-y-3">
      {/* Multi-Spectrum Filter Selector Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-1.5 bg-[#F4F7FA] rounded-xl border border-slate-200">
        <div className="flex items-center gap-1 overflow-x-auto">
          {[
            { id: 'normal' as InspectionFilterMode, label: 'True Color' },
            { id: 'uv' as InspectionFilterMode, label: '365nm UV' },
            { id: 'watermark' as InspectionFilterMode, label: 'Watermark' },
            { id: 'heatmap' as InspectionFilterMode, label: 'Defect Heatmap' },
            { id: 'edges' as InspectionFilterMode, label: 'Sobel Edges' }
          ].map((mode) => (
            <button
              key={mode.id}
              onClick={() => onChangeFilterMode(mode.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                filterMode === mode.id
                  ? 'bg-[#0F2942] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>

        {/* Caliper & Zoom Utility Controls */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setCaliperActive(!caliperActive)}
            className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold border transition-all ${
              caliperActive
                ? 'bg-[#D97706] text-white border-[#D97706]'
                : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
            }`}
            title="Measure tear length or hole size in mm"
          >
            <Ruler className="w-3.5 h-3.5" />
            <span>Caliper {caliperActive ? 'ON' : 'OFF'}</span>
          </button>

          <div className="flex items-center bg-white border border-slate-300 rounded-lg overflow-hidden">
            <button
              onClick={() => setZoomLevel((z) => Math.max(1, z - 0.5))}
              className="p-1.5 text-slate-600 hover:bg-slate-100"
              title="Zoom Out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono px-2 font-bold text-slate-700">{zoomLevel}x</span>
            <button
              onClick={() => setZoomLevel((z) => Math.min(3, z + 0.5))}
              className="p-1.5 text-slate-600 hover:bg-slate-100"
              title="Zoom In"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Canvas Viewport with Touch/Pointer Interaction */}
      <div
        ref={containerRef}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        className="relative w-full aspect-[2.1/1] rounded-2xl overflow-hidden border-2 border-slate-300 bg-slate-950 shadow-sm flex items-center justify-center select-none"
      >
        {/* Scaled Canvas Container */}
        <div
          className="w-full h-full flex items-center justify-center transition-transform duration-150 origin-center"
          style={{ transform: `scale(${zoomLevel})` }}
        >
          <canvas ref={canvasRef} className="w-full h-full object-contain pointer-events-none" />
        </div>

        {/* Active Caliper Measurement Overlay */}
        {caliperActive && (
          <div className="absolute inset-0 pointer-events-auto">
            {/* Connecting Measurement Line */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              <line
                x1={`${pinA.x}%`}
                y1={`${pinA.y}%`}
                x2={`${pinB.x}%`}
                y2={`${pinB.y}%`}
                stroke={measuredMm > 15 ? '#E11D48' : '#059669'}
                strokeWidth="2.5"
                strokeDasharray="4 3"
              />
            </svg>

            {/* Pin A */}
            <div
              onPointerDown={handlePointerDown('A')}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#0F2942] border-2 border-white text-white flex items-center justify-center text-xs font-bold shadow-lg cursor-grab active:cursor-grabbing hover:scale-110 transition-transform"
              style={{ left: `${pinA.x}%`, top: `${pinA.y}%` }}
            >
              A
            </div>

            {/* Pin B */}
            <div
              onPointerDown={handlePointerDown('B')}
              className="absolute -translate-x-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-[#D97706] border-2 border-white text-white flex items-center justify-center text-xs font-bold shadow-lg cursor-grab active:cursor-grabbing hover:scale-110 transition-transform"
              style={{ left: `${pinB.x}%`, top: `${pinB.y}%` }}
            >
              B
            </div>

            {/* Live Caliper Measurement Badge */}
            <div
              className={`absolute -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-xl border text-xs font-mono font-bold shadow-md backdrop-blur-md pointer-events-none ${
                measuredMm > 15
                  ? 'bg-[#FFF1F2]/90 border-[#FECDD3] text-[#E11D48]'
                  : 'bg-[#ECFDF5]/90 border-[#A7F3D0] text-[#059669]'
              }`}
              style={{ left: `${(pinA.x + pinB.x) / 2}%`, top: `${Math.max(12, (pinA.y + pinB.y) / 2 - 12)}%` }}
            >
              {measuredMm} mm {measuredMm > 15 ? '(UNFIT TEAR > 15mm)' : '(FIT <= 15mm)'}
            </div>
          </div>
        )}

        {/* Defect Bounding Box if Present on Preset (when not in caliper mode) */}
        {!caliperActive && defect && filterMode === 'normal' && (
          <div
            className={`absolute flex items-center justify-center border-2 ${
              defect.type === 'missing'
                ? 'bg-slate-400/50 border-dashed border-[#D97706]'
                : defect.type === 'hole'
                ? 'rounded-full bg-[#E11D48]/30 border-[#E11D48]'
                : 'bg-[#E11D48]/25 border-[#E11D48] rounded-md'
            }`}
            style={{ left: defect.x, top: defect.y, width: defect.w, height: defect.h }}
          >
            <span className="px-2 py-0.5 rounded-full bg-[#0F2942] text-white text-[10px] font-bold shadow whitespace-nowrap">
              {defect.label}
            </span>
          </div>
        )}

        {/* Filter Explanation Badge at Bottom Left */}
        <div className="absolute bottom-2 left-2 pointer-events-none">
          <div className="bg-black/70 backdrop-blur-md px-2.5 py-1 rounded-md text-[10px] font-mono text-white/90 border border-white/10 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
            <span className="capitalize">{filterMode} Inspection</span>
          </div>
        </div>
      </div>
    </div>
  );
};

// Helper: Procedural high-fidelity Ethiopian Birr Banknote graphic generator
function drawSyntheticBanknote(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  denomination: Denomination,
  theme: typeof DENOM_THEMES[Denomination],
  defect: DefectItem | null
) {
  // Background gradient matching denomination color
  const bgGrad = ctx.createLinearGradient(0, 0, w, h);
  if (denomination === 200) {
    bgGrad.addColorStop(0, '#EDE9FE');
    bgGrad.addColorStop(0.5, '#F5F3FF');
    bgGrad.addColorStop(1, '#DDD6FE');
  } else if (denomination === 100) {
    bgGrad.addColorStop(0, '#CFFAFE');
    bgGrad.addColorStop(0.5, '#ECFEFF');
    bgGrad.addColorStop(1, '#A5F3FC');
  } else if (denomination === 50) {
    bgGrad.addColorStop(0, '#D1FAE5');
    bgGrad.addColorStop(0.5, '#ECFDF5');
    bgGrad.addColorStop(1, '#A7F3D0');
  } else if (denomination === 10) {
    bgGrad.addColorStop(0, '#FEF3C7');
    bgGrad.addColorStop(0.5, '#FFFBEB');
    bgGrad.addColorStop(1, '#FDE68A');
  } else {
    bgGrad.addColorStop(0, '#DBEAFE');
    bgGrad.addColorStop(0.5, '#EFF6FF');
    bgGrad.addColorStop(1, '#BFDBFE');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Geometric Guilloche Security Pattern
  ctx.save();
  ctx.strokeStyle = theme.accent;
  ctx.globalAlpha = 0.12;
  ctx.lineWidth = 1;
  for (let i = 0; i < w; i += 24) {
    ctx.beginPath();
    ctx.arc(i, h / 2, 80, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Outer Security Border
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 2;
  ctx.strokeRect(6, 6, w - 12, h - 12);

  // National Bank of Ethiopia Header
  ctx.fillStyle = '#1E293B';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('NATIONAL BANK OF ETHIOPIA', 24, 28);
  ctx.font = 'bold 10px sans-serif';
  ctx.fillStyle = '#64748B';
  ctx.fillText('የኢትዮጵያ ብሔራዊ ባንክ', 24, 42);

  // Big Denomination Numeral
  ctx.fillStyle = theme.accent;
  ctx.font = '900 48px sans-serif';
  ctx.fillText(`${denomination}`, 24, 98);

  // Amharic Denomination Script
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 13px sans-serif';
  ctx.fillText(theme.label, 24, 118);

  // Watermark Oval (Left Center)
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(w * 0.22, h * 0.52, 48, 64, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#94A3B8';
  ctx.font = '10px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WATERMARK', w * 0.22, h * 0.52);
  ctx.restore();

  // Central Emblem Motif
  ctx.save();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.strokeStyle = theme.accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(w * 0.54, h * 0.5, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = theme.accent;
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('ETB', w * 0.54, h * 0.48);
  ctx.font = 'bold 9px sans-serif';
  ctx.fillText(theme.frontMotif.slice(0, 18), w * 0.54, h * 0.62);
  ctx.restore();

  // Security Thread (Segmented windowed line)
  ctx.save();
  const threadX = w * 0.42;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 6]);
  ctx.beginPath();
  ctx.moveTo(threadX, 8);
  ctx.lineTo(threadX, h - 8);
  ctx.stroke();
  ctx.restore();

  // Serial Numbers (Red OCR-B font top-right & bottom-right)
  ctx.fillStyle = '#DC2626';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('AA 8492019', w * 0.76, 32);
  ctx.fillText('AA 8492019', w * 0.76, h - 24);

  // Bottom Right Big Numeral
  ctx.fillStyle = theme.accent;
  ctx.font = '900 36px sans-serif';
  ctx.fillText(`${denomination}`, w - 70, h - 30);
}
