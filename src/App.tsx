import React, { useState, useRef, useEffect, useMemo, useCallback } from 'react';
import {
  ShieldCheck,
  Camera,
  Upload,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  Plus,
  Trash2,
  FileSpreadsheet,
  Banknote,
  Sparkles,
  RotateCcw,
  Check,
  Info,
  ClipboardCheck,
  BarChart3,
  BookOpen,
  Printer,
  Volume2,
  VolumeX,
  Zap,
  Ruler
} from 'lucide-react';
import { Denomination, NoteSize, ConditionChecks, NoteLogEntry, DefectItem, AiVerificationResult } from './types/cashCheck';
import { DENOMINATIONS, DENOM_THEMES, NOTE_SIZES, DEFAULT_CHECKS, QUICK_PRESETS, evaluateBanknote } from './utils/nbeRules';
import { SoundEngine } from './utils/audioSynth';
import { CvEngine } from './utils/cvEngine';
import { InspectionCanvas, InspectionFilterMode } from './components/InspectionCanvas';
import { CameraScanner } from './components/CameraScanner';
import { SummaryDashboard } from './components/SummaryDashboard';
import { AiAnalysisModal } from './components/AiAnalysisModal';
import { NbeGuideModal } from './components/NbeGuideModal';
import { TellerReceiptModal } from './components/TellerReceiptModal';

const STORAGE_KEY = 'etb_cash_check_summary_v2';

const INITIAL_LOGS: NoteLogEntry[] = [
  {
    id: '1041',
    time: '09:12 AM',
    date: 'Today',
    denomination: 200,
    status: 'FIT',
    payout: 200,
    reason: 'Clean, intact note ready for active recirculation.',
    checks: { ...DEFAULT_CHECKS },
    size: 'full',
    scanMethod: 'preset'
  },
  {
    id: '1042',
    time: '09:24 AM',
    date: 'Today',
    denomination: 100,
    status: 'UNFIT',
    payout: 100,
    reason: 'Tear longer than 15 mm and heavy dirt/stains.',
    checks: { ...DEFAULT_CHECKS, dirty: true, tear: true },
    size: 'full',
    scanMethod: 'camera'
  },
  {
    id: '1043',
    time: '09:38 AM',
    date: 'Today',
    denomination: 100,
    status: 'EXCHANGEABLE',
    payout: 50,
    reason: 'Half note (1/4 to 3/4 size) qualifies for 50% statutory exchange value.',
    checks: { ...DEFAULT_CHECKS },
    size: 'half',
    scanMethod: 'manual'
  },
  {
    id: '1044',
    time: '09:50 AM',
    date: 'Today',
    denomination: 50,
    status: 'CHECK WITH UV',
    payout: 0,
    reason: 'Flagged for UV / counterfeit watermark verification.',
    checks: { ...DEFAULT_CHECKS, uv: true },
    size: 'full',
    scanMethod: 'camera'
  }
];

export default function App() {
  const [activeTab, setActiveTab] = useState<'check' | 'camera' | 'summary'>('check');

  // Active Note State
  const [denomination, setDenomination] = useState<Denomination>(200);
  const [noteSize, setNoteSize] = useState<NoteSize>('full');
  const [checks, setChecks] = useState<ConditionChecks>(DEFAULT_CHECKS);

  // Media & Preset State
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>('preset-200-fit');
  const [presetDefect, setPresetDefect] = useState<DefectItem | null>(null);
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<InspectionFilterMode>('normal');
  const [isSuspiciousFake, setIsSuspiciousFake] = useState<boolean>(false);

  // Auto-Scan Mode
  const [isAutoScanEnabled, setIsAutoScanEnabled] = useState<boolean>(false);

  // Audio Toggles
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isVoiceEnabled, setIsVoiceEnabled] = useState<boolean>(false);

  // Modals
  const [isAiModalOpen, setIsAiModalOpen] = useState<boolean>(false);
  const [isGuideOpen, setIsGuideOpen] = useState<boolean>(false);
  const [isReceiptOpen, setIsReceiptOpen] = useState<boolean>(false);

  // Toast Notice
  const [toastNotice, setToastNotice] = useState<string | null>(null);

  // Logs
  const [logs, setLogs] = useState<NoteLogEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : INITIAL_LOGS;
    } catch {
      return INITIAL_LOGS;
    }
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(logs));
    } catch {
      // ignore storage errors
    }
  }, [logs]);

  const showToast = useCallback((msg: string) => {
    setToastNotice(msg);
    setTimeout(() => setToastNotice(null), 2800);
  }, []);

  // Real-time NBE Rule Evaluation
  const verdict = useMemo(() => {
    return evaluateBanknote(denomination, noteSize, checks);
  }, [denomination, noteSize, checks]);

  // Audio feedback when verdict status changes
  const playVerdictSound = useCallback((status: string, denom: number, payout: number) => {
    if (status === 'FIT') {
      SoundEngine.playFit();
    } else if (status === 'UNFIT') {
      SoundEngine.playUnfit();
    } else if (status === 'EXCHANGEABLE') {
      SoundEngine.playExchange();
    } else if (status === 'CHECK WITH UV') {
      SoundEngine.playUVAlert();
    }
    SoundEngine.speakVerdict(status, denom, payout);
  }, []);

  const applyPreset = (preset: typeof QUICK_PRESETS[0]) => {
    setSelectedPresetId(preset.id);
    setDenomination(preset.denomination);
    setNoteSize(preset.size);
    setChecks({ ...preset.checks });
    setPresetDefect(preset.defect);
    setUploadedImage(null);
    setIsSuspiciousFake(Boolean(preset.hasUvAnomaly));

    if (preset.hasUvAnomaly) {
      setFilterMode('uv');
    } else if (preset.defect?.type === 'tear' || preset.defect?.type === 'hole') {
      setFilterMode('heatmap');
    } else {
      setFilterMode('normal');
    }

    const res = evaluateBanknote(preset.denomination, preset.size, preset.checks);
    playVerdictSound(res.status, preset.denomination, res.payout);
    showToast(`Loaded ${preset.name}`);
  };

  const triggerAutoIdentification = useCallback(async (imageOverride?: string) => {
    let source = imageOverride || uploadedImage;
    if (!source) {
      const canvas = document.querySelector('canvas');
      if (canvas) source = canvas.toDataURL('image/jpeg', 0.9);
    }
    if (!source) {
      showToast('Please select or capture a note first.');
      return;
    }

    // 1. Instant Client-Side Computer Vision Chromatic Analysis
    const cvDetected = await CvEngine.identifyBanknoteFromImage(source);
    if (cvDetected) {
      setDenomination(cvDetected.denomination);
      showToast(`Auto-Identified: ${cvDetected.denomination} ETB (${cvDetected.label}) · ${Math.round(cvDetected.confidence * 100)}% match`);
      SoundEngine.playFit();
    }

    // 2. Server-Side AI Multimodal Recognition Confirmation
    try {
      const res = await fetch('/api/identify-note', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: source })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.identification?.denomination) {
          const aiDenom = data.identification.denomination as Denomination;
          setDenomination(aiDenom);
          showToast(`Confirmed Note: ${aiDenom} ETB (${data.identification.amharicText || data.identification.series})`);
        }
      }
    } catch {
      // CV detection already provided instant result
    }
  }, [uploadedImage, showToast]);

  const handleFileUpload = (file?: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (e) => {
      const url = e.target?.result as string;
      setUploadedImage(url);
      setSelectedPresetId(null);
      setPresetDefect(null);
      setFilterMode('normal');
      setIsSuspiciousFake(false);

      // Instantly run automated note identification on uploaded photo
      await triggerAutoIdentification(url);
    };
    reader.readAsDataURL(file);
  };

  const handleCameraCapture = (imageDataUrl: string, autoDenom?: Denomination) => {
    setUploadedImage(imageDataUrl);
    setSelectedPresetId(null);
    setPresetDefect(null);
    setFilterMode('normal');
    setIsSuspiciousFake(false);

    if (autoDenom) {
      setDenomination(autoDenom);
      showToast(`Auto-Identified: ${autoDenom} ETB! Ready for inspection.`);
      SoundEngine.playFit();
    } else {
      triggerAutoIdentification(imageDataUrl);
    }

    setActiveTab('check');
  };

  // Automated Continuous Scanner Handler
  const handleAutoSortCapture = async (imageDataUrl: string, autoDenom?: Denomination) => {
    let activeDenom = autoDenom || denomination;
    if (!autoDenom) {
      const detected = await CvEngine.identifyBanknoteFromImage(imageDataUrl);
      if (detected) {
        activeDenom = detected.denomination;
      }
    }

    setDenomination(activeDenom);
    setUploadedImage(imageDataUrl);
    setSelectedPresetId(null);
    setPresetDefect(null);

    const evaluated = evaluateBanknote(activeDenom, noteSize, checks);
    playVerdictSound(evaluated.status, activeDenom, evaluated.payout);

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const newEntry: NoteLogEntry = {
      id: String(Math.floor(1000 + Math.random() * 9000)),
      time: timeStr,
      date: 'Today',
      denomination: activeDenom,
      status: evaluated.status,
      payout: evaluated.payout,
      reason: evaluated.explanation,
      checks: { ...checks },
      size: noteSize,
      scanMethod: 'camera'
    };

    setLogs((prev) => [newEntry, ...prev]);
    showToast(`Auto-Identified & Sorted: ${activeDenom} ETB (${evaluated.status}) · Payout: ${evaluated.payout} ETB`);
  };

  const toggleCheck = (key: keyof ConditionChecks) => {
    setChecks((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      const res = evaluateBanknote(denomination, noteSize, next);
      playVerdictSound(res.status, denomination, res.payout);
      return next;
    });
  };

  const handleTearMeasured = (lengthMm: number) => {
    if (lengthMm > 15 && !checks.tear) {
      setChecks((prev) => ({ ...prev, tear: true }));
      SoundEngine.playUnfit();
      showToast(`Caliper: Measured ${lengthMm}mm. Exceeds 15mm NBE limit! Marked UNFIT.`);
    }
  };

  const resetForm = () => {
    setChecks({ ...DEFAULT_CHECKS });
    setNoteSize('full');
    setSelectedPresetId(null);
    setPresetDefect(null);
    setUploadedImage(null);
    setFilterMode('normal');
    setIsSuspiciousFake(false);
    showToast('Form reset to default.');
  };

  const saveToSummary = () => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newEntry: NoteLogEntry = {
      id: String(Math.floor(1000 + Math.random() * 9000)),
      time: timeStr,
      date: 'Today',
      denomination,
      status: verdict.status,
      payout: verdict.payout,
      reason: verdict.explanation,
      checks: { ...checks },
      size: noteSize,
      scanMethod: uploadedImage ? 'upload' : selectedPresetId ? 'preset' : 'manual'
    };

    setLogs((prev) => [newEntry, ...prev]);
    playVerdictSound(verdict.status, denomination, verdict.payout);
    showToast(`Saved ${denomination} ETB (${verdict.status}) to Today's Summary.`);
  };

  const handleExportCsv = () => {
    const header = ['ID', 'Time', 'Denomination (ETB)', 'Status', 'Payout (ETB)', 'Reason'];
    const rows = logs.map((l) => [l.id, `"${l.time}"`, l.denomination, `"${l.status}"`, l.payout, `"${l.reason}"`]);
    const csvContent = 'data:text/csv;charset=utf-8,' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', `ETB_Cash_Check_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("Exported Today's Summary to CSV.");
  };

  const handleApplyAiResults = (aiResult: AiVerificationResult) => {
    if (aiResult.detectedDenomination && DENOMINATIONS.includes(aiResult.detectedDenomination as Denomination)) {
      setDenomination(aiResult.detectedDenomination as Denomination);
    }

    const hasTear = aiResult.defects.some((d) => d.type.toLowerCase().includes('tear'));
    const hasHole = aiResult.defects.some((d) => d.type.toLowerCase().includes('hole'));
    const hasStain = aiResult.defects.some((d) => d.type.toLowerCase().includes('stain'));
    const hasWriting = aiResult.defects.some((d) => d.type.toLowerCase().includes('writing'));
    const isUvAlert = aiResult.status === 'CHECK WITH UV';

    setChecks({
      tear: hasTear,
      hole: hasHole,
      dirty: hasStain,
      burnt: false,
      writing: hasWriting,
      uv: isUvAlert
    });

    playVerdictSound(aiResult.status, denomination, aiResult.payout);
    showToast(`Adopted Gemini AI Verdict: ${aiResult.status} (${aiResult.payout} ETB)`);
  };

  const verdictStyles = {
    fit: { bg: 'bg-[#ECFDF5]', border: 'border-[#A7F3D0]', text: 'text-[#059669]', icon: CheckCircle2 },
    unfit: { bg: 'bg-[#FFF1F2]', border: 'border-[#FECDD3]', text: 'text-[#E11D48]', icon: XCircle },
    partial: { bg: 'bg-[#FFFBEB]', border: 'border-[#FDE68A]', text: 'text-[#D97706]', icon: AlertTriangle },
    review: { bg: 'bg-[#EEF2FF]', border: 'border-[#C7D2FE]', text: 'text-[#4F46E5]', icon: Eye }
  }[verdict.styleKey];
  const VerdictIcon = verdictStyles.icon;

  return (
    <div className="min-h-screen bg-[#F4F7FA] text-[#0F2942] font-sans flex flex-col selection:bg-[#D97706]/20">
      {/* Toast Notification */}
      {toastNotice && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0F2942] text-white px-4 py-3 rounded-xl shadow-xl text-xs sm:text-sm font-semibold flex items-center gap-2.5 border border-white/10 animate-bounce">
          <Check className="w-4 h-4 text-[#D97706]" />
          <span>{toastNotice}</span>
        </div>
      )}

      {/* TOP BAR CONTRACT: Zone 1 (Brand) - Zone 2 (Nav Links) - Zone 3 (Action) */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-10 h-10 rounded-xl bg-[#0F2942] flex items-center justify-center shadow-xs">
              <ShieldCheck className="w-5 h-5 text-[#D97706]" />
            </div>
            <div>
              <div className="text-base sm:text-lg font-extrabold tracking-tight text-[#0F2942] whitespace-nowrap">
                ETB Cash Check
              </div>
              <div className="text-[10px] text-slate-500 hidden sm:block">
                National Bank of Ethiopia Currency Fitness Helper
              </div>
            </div>
          </div>

          {/* Zone 2: Navigation Links */}
          <nav className="flex items-center bg-[#F4F7FA] p-1 rounded-xl border border-slate-200 shrink-0">
            <button
              onClick={() => setActiveTab('check')}
              className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === 'check'
                  ? 'bg-[#0F2942] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0F2942]'
              }`}
            >
              <ClipboardCheck className="w-4 h-4" />
              <span>Check Note</span>
            </button>

            <button
              onClick={() => setActiveTab('camera')}
              className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === 'camera'
                  ? 'bg-[#0F2942] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0F2942]'
              }`}
            >
              <Camera className="w-4 h-4" />
              <span>Live Scanner</span>
              {isAutoScanEnabled && (
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              )}
            </button>

            <button
              onClick={() => setActiveTab('summary')}
              className={`flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                activeTab === 'summary'
                  ? 'bg-[#0F2942] text-white shadow-xs'
                  : 'text-slate-600 hover:text-[#0F2942]'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Summary</span>
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                activeTab === 'summary' ? 'bg-[#D97706] text-white' : 'bg-slate-200 text-slate-700'
              }`}>
                {logs.length}
              </span>
            </button>
          </nav>

          {/* Zone 3: Primary Action & Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setIsGuideOpen(true)}
              className="p-2 rounded-xl text-slate-600 hover:bg-slate-100 border border-slate-200 text-xs flex items-center gap-1"
              title="Official NBE Standards Guide"
            >
              <BookOpen className="w-4 h-4 text-slate-500" />
              <span className="hidden md:inline font-semibold">NBE Guide</span>
            </button>

            <button
              onClick={() => setIsAiModalOpen(true)}
              className="px-3.5 py-2 rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white text-xs font-bold shadow-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4 text-[#D97706]" />
              <span className="hidden sm:inline">Gemini AI Audit</span>
              <span className="sm:hidden">AI</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Viewport Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* TAB 1: CHECK NOTE (Interactive 2-Column Inspector) */}
        {activeTab === 'check' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* LEFT COLUMN: Step 1 (Capture / Choose Note & Multi-Spectrum Canvas) */}
            <div className="lg:col-span-6 space-y-6">
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-[#0F2942] text-white text-xs font-bold flex items-center justify-center">
                      1
                    </span>
                    <h2 className="text-base font-bold text-[#0F2942]">Capture or Choose Note</h2>
                  </div>
                  <button
                    onClick={resetForm}
                    className="text-xs font-semibold text-slate-500 hover:text-[#0F2942] flex items-center gap-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Reset
                  </button>
                </div>

                {/* Upload & Quick Camera Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                  />

                  <button
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleFileUpload(e.dataTransfer.files?.[0]);
                    }}
                    className="flex flex-col items-center justify-center gap-1.5 py-4 px-4 rounded-xl border-2 border-dashed border-slate-300 bg-[#F4F7FA] hover:border-[#0F2942] hover:bg-slate-100 transition-all text-center"
                  >
                    <Upload className="w-5 h-5 text-[#0F2942]" />
                    <span className="text-xs font-bold text-[#0F2942]">Upload Note Photo</span>
                    <span className="text-[10px] text-slate-500">or drop image file here</span>
                  </button>

                  <button
                    onClick={() => setActiveTab('camera')}
                    className="flex flex-col items-center justify-center gap-1.5 py-4 px-4 rounded-xl border-2 border-[#0F2942] bg-[#0F2942] hover:bg-[#163A5C] text-white transition-all text-center"
                  >
                    <Camera className="w-5 h-5 text-[#D97706]" />
                    <span className="text-xs font-bold">Open Live Camera</span>
                    <span className="text-[10px] text-slate-300">Continuous 60 FPS scanner</span>
                  </button>
                </div>

                {/* Multi-Spectrum Inspection Canvas with Caliper & Filters */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Interactive Visual Inspection
                    </span>
                    <span className="text-[11px] text-slate-500">Drag caliper pins to measure</span>
                  </div>

                  <InspectionCanvas
                    imageSrc={uploadedImage}
                    denomination={denomination}
                    defect={presetDefect}
                    isSuspiciousFake={isSuspiciousFake}
                    filterMode={filterMode}
                    onChangeFilterMode={setFilterMode}
                    onTearMeasured={handleTearMeasured}
                  />

                  {/* Auto-Identify Current Banknote Button */}
                  <button
                    onClick={() => triggerAutoIdentification()}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-50 hover:bg-amber-100/80 border border-amber-200 text-[#0F2942] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-2xs"
                  >
                    <Sparkles className="w-4 h-4 text-[#D97706]" />
                    <span>Auto-Identify Banknote Denomination</span>
                  </button>
                </div>

                {/* 6 Quick-Test Presets */}
                <div className="space-y-2 pt-1">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#D97706]" />
                      <span>Realistic NBE Test Presets</span>
                    </span>
                    <span className="text-[11px] text-slate-400">Click to test rules</span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {QUICK_PRESETS.map((preset) => (
                      <button
                        key={preset.id}
                        onClick={() => applyPreset(preset)}
                        className={`flex flex-col justify-between p-2.5 rounded-xl border text-left transition-all ${
                          selectedPresetId === preset.id
                            ? 'bg-[#0F2942] text-white border-[#0F2942] shadow-xs'
                            : 'bg-white text-[#0F2942] border-slate-200 hover:border-slate-400'
                        }`}
                      >
                        <span className="text-xs font-bold line-clamp-1">{preset.name}</span>
                        <div className="mt-2 flex items-center justify-between">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                            selectedPresetId === preset.id
                              ? 'bg-white/20 border-white/30 text-white'
                              : preset.badgeClass
                          }`}>
                            {preset.badge}
                          </span>
                          <span className="text-[10px] font-mono opacity-80">{preset.denomination} ETB</span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Step 2 (Checklist) + Step 3 (Instant Verdict Card) */}
            <div className="lg:col-span-6 space-y-6">
              {/* Step 2: Quick Condition Checklist */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-[#0F2942] text-white text-xs font-bold flex items-center justify-center">
                      2
                    </span>
                    <h2 className="text-base font-bold text-[#0F2942]">Quick Condition Checklist</h2>
                  </div>
                  <button
                    onClick={() => setIsGuideOpen(true)}
                    className="text-xs text-slate-500 hover:text-slate-900 underline"
                  >
                    View NBE Directives
                  </button>
                </div>

                {/* Big Denomination Buttons */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      Banknote Denomination (ETB)
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                        <Check className="w-3 h-3 text-emerald-600" />
                        <span>Identified: {denomination} ETB</span>
                      </span>
                      <button
                        onClick={() => triggerAutoIdentification()}
                        className="text-[11px] font-bold text-[#D97706] hover:underline flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" /> Re-detect
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-5 gap-2">
                    {DENOMINATIONS.map((d) => (
                      <button
                        key={d}
                        onClick={() => {
                          setDenomination(d);
                          const nextVerdict = evaluateBanknote(d, noteSize, checks);
                          playVerdictSound(nextVerdict.status, d, nextVerdict.payout);
                        }}
                        className={`py-3 rounded-xl font-extrabold text-sm sm:text-base border-2 transition-all ${
                          denomination === d
                            ? 'bg-[#0F2942] border-[#0F2942] text-white shadow-xs'
                            : 'bg-[#F4F7FA] border-slate-200 text-[#0F2942] hover:border-slate-300'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Simple Yes/No Condition Toggles */}
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    Tap "Yes" if you observe any defect:
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[
                      { key: 'dirty' as const, label: 'Heavy dirt / grease stains?' },
                      { key: 'tear' as const, label: 'Tear longer than 15 mm?' },
                      { key: 'hole' as const, label: 'Hole larger than 10 mm²?' },
                      { key: 'burnt' as const, label: 'Burnt or pest damage?' },
                      { key: 'writing' as const, label: 'Political / religious writing?' },
                      { key: 'uv' as const, label: 'Suspicious / needs UV check?' }
                    ].map((item) => {
                      const active = checks[item.key];
                      return (
                        <button
                          key={item.key}
                          onClick={() => toggleCheck(item.key)}
                          className={`flex items-center justify-between px-3.5 py-3 rounded-xl border-2 text-left text-xs sm:text-sm font-semibold transition-all ${
                            active
                              ? item.key === 'uv'
                                ? 'bg-indigo-50 border-indigo-500 text-indigo-700'
                                : 'bg-rose-50 border-rose-500 text-rose-700'
                              : 'bg-[#F4F7FA] border-slate-200 text-[#0F2942] hover:border-slate-300'
                          }`}
                        >
                          <span className="pr-2">{item.label}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold shrink-0 ${
                              active
                                ? item.key === 'uv'
                                  ? 'bg-indigo-600 text-white'
                                  : 'bg-rose-600 text-white'
                                : 'bg-white border border-slate-300 text-slate-500'
                            }`}
                          >
                            {active ? 'YES' : 'NO'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Note Size Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                    How much of the note remains intact?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {NOTE_SIZES.map((s) => (
                      <button
                        key={s.id}
                        onClick={() => {
                          setNoteSize(s.id);
                          const nextVerdict = evaluateBanknote(denomination, s.id, checks);
                          playVerdictSound(nextVerdict.status, denomination, nextVerdict.payout);
                        }}
                        className={`p-3 rounded-xl border-2 text-left transition-all ${
                          noteSize === s.id
                            ? 'bg-amber-50 border-[#D97706] text-[#0F2942]'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-bold text-[#0F2942]">{s.label}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5">{s.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Step 3: Instant Verdict Card */}
              <div
                className={`rounded-2xl border-2 ${verdictStyles.border} ${verdictStyles.bg} shadow-xs p-5 sm:p-6 space-y-4`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-[#0F2942] text-white text-xs font-bold flex items-center justify-center">
                      3
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Instant Evaluation
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[11px] font-semibold text-slate-500 block">Estimated Payout</span>
                    <span className="text-2xl font-extrabold text-[#0F2942]">{verdict.payout} ETB</span>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <VerdictIcon className={`w-9 h-9 shrink-0 ${verdictStyles.text}`} />
                  <div>
                    <div className={`text-2xl sm:text-3xl font-black tracking-tight ${verdictStyles.text}`}>
                      {verdict.status}
                    </div>
                    <div className="text-xs text-slate-500 mt-0.5">
                      {verdict.recommendation}
                    </div>
                  </div>
                </div>

                <div className="bg-white/80 rounded-xl p-3.5 border border-white text-xs sm:text-sm text-[#0F2942]/90 leading-relaxed space-y-2">
                  <p>{verdict.explanation}</p>
                  <div className="pt-2 border-t border-slate-200/80 text-[11px] text-slate-500 flex items-center gap-1.5 font-mono">
                    <Info className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                    <span>{verdict.nbeDirectiveClause}</span>
                  </div>
                </div>

                {/* Save to Summary & AI Verification Buttons */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <button
                    onClick={saveToSummary}
                    className="py-3 rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition-all transform active:scale-98"
                  >
                    <Plus className="w-4 h-4 text-[#D97706]" />
                    <span>Save to Summary</span>
                  </button>

                  <button
                    onClick={() => setIsAiModalOpen(true)}
                    className="py-3 rounded-xl bg-white hover:bg-slate-50 text-[#0F2942] border border-slate-300 font-bold text-xs sm:text-sm shadow-xs flex items-center justify-center gap-2 transition-colors"
                  >
                    <Sparkles className="w-4 h-4 text-[#D97706]" />
                    <span>Gemini AI Audit</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: LIVE CAMERA SCANNER (Real-Time Vision & Continuous Sorting) */}
        {activeTab === 'camera' && (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F2942]">Real-Time Camera Banknote Scanner</h2>
                  <p className="text-xs text-slate-500">
                    High-speed frame processing with alignment reticle, stability tracking, and automatic teller sorting.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      const next = !isVoiceEnabled;
                      setIsVoiceEnabled(next);
                      SoundEngine.setVoiceEnabled(next);
                      showToast(`Voice Announcements: ${next ? 'ON' : 'OFF'}`);
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                      isVoiceEnabled ? 'bg-indigo-50 border-indigo-300 text-indigo-700' : 'bg-slate-50 text-slate-600'
                    }`}
                  >
                    Voice: {isVoiceEnabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              </div>

              {/* Real-time Camera Scanner Component */}
              <CameraScanner
                onCapture={handleCameraCapture}
                onAutoSort={handleAutoSortCapture}
                isAutoScanEnabled={isAutoScanEnabled}
                onToggleAutoScan={() => setIsAutoScanEnabled(!isAutoScanEnabled)}
                selectedDenom={denomination}
              />
            </div>
          </div>
        )}

        {/* TAB 3: TODAY'S SUMMARY & ANALYTICS */}
        {activeTab === 'summary' && (
          <SummaryDashboard
            logs={logs}
            onDeleteLog={(id) => {
              setLogs((prev) => prev.filter((l) => l.id !== id));
              showToast('Note log removed.');
            }}
            onClearLogs={() => {
              setLogs([]);
              showToast("Cleared today's summary list.");
            }}
            onExportCsv={handleExportCsv}
            onOpenReceipt={() => setIsReceiptOpen(true)}
          />
        )}
      </main>

      {/* MODALS */}
      <AiAnalysisModal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        imageSrc={uploadedImage}
        denomination={denomination}
        onApplyResults={handleApplyAiResults}
      />

      <NbeGuideModal
        isOpen={isGuideOpen}
        onClose={() => setIsGuideOpen(false)}
      />

      <TellerReceiptModal
        isOpen={isReceiptOpen}
        onClose={() => setIsReceiptOpen(false)}
        logs={logs}
      />

      {/* Clean Minimal Footer */}
      <footer className="bg-white border-t border-slate-200 py-3.5 px-4 sm:px-6 text-center text-xs text-slate-500">
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-center gap-2 text-[11px]">
          <Info className="w-3.5 h-3.5 text-[#D97706]" />
          <span>Compliant with National Bank of Ethiopia (NBE) Banknote Fitness & Recirculation Directives.</span>
          <span className="hidden sm:inline">·</span>
          <span>Commercial banks must exchange genuine unfit notes free of charge.</span>
        </div>
      </footer>
    </div>
  );
}
