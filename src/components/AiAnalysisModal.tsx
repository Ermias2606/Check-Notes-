import React, { useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Info,
  X,
  FileCheck2,
  RotateCw
} from 'lucide-react';
import { AiVerificationResult, Denomination, NoteStatus } from '../types/cashCheck';

interface AiAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  imageSrc: string | null;
  denomination: Denomination;
  onApplyResults: (results: AiVerificationResult) => void;
}

export const AiAnalysisModal: React.FC<AiAnalysisModalProps> = ({
  isOpen,
  onClose,
  imageSrc,
  denomination,
  onApplyResults
}) => {
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AiVerificationResult | null>(null);

  if (!isOpen) return null;

  const runAnalysis = async () => {
    setLoading(true);
    setError(null);

    try {
      let base64 = imageSrc;

      // If no image is uploaded, generate a canvas snapshot of the synthetic preset
      if (!base64) {
        const canvas = document.querySelector('canvas');
        if (canvas) {
          base64 = canvas.toDataURL('image/jpeg', 0.9);
        }
      }

      if (!base64) {
        throw new Error('Please select or capture a banknote first.');
      }

      const res = await fetch('/api/verify-banknote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          denomination
        })
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Gemini API verification failed.');
      }

      setResult(data.analysis);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Analysis request failed.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0F2942] flex items-center justify-center text-[#D97706]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F2942]">Gemini AI Banknote Verification</h3>
              <p className="text-xs text-slate-500">Multimodal NBE Directive Quality & Authenticity Audit</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-5">
          {!result && !loading && (
            <div className="text-center py-6 space-y-3">
              <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 text-[#D97706] flex items-center justify-center mx-auto">
                <FileCheck2 className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-bold text-[#0F2942]">Ready for Automated AI Inspection</h4>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Gemini will inspect your {denomination} ETB note for tears &gt;15mm, holes &gt;10mm², soiling, Lion watermark clarity, and security thread continuity under official NBE standards.
              </p>
              {error && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs text-left">
                  {error}
                </div>
              )}
              <button
                onClick={runAnalysis}
                className="px-5 py-2.5 rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white font-bold text-sm shadow-md flex items-center justify-center gap-2 mx-auto transition-transform active:scale-95"
              >
                <Sparkles className="w-4 h-4 text-[#D97706]" />
                <span>Run AI Deep Analysis</span>
              </button>
            </div>
          )}

          {loading && (
            <div className="text-center py-12 space-y-4">
              <RotateCw className="w-8 h-8 text-[#D97706] animate-spin mx-auto" />
              <div>
                <h4 className="text-sm font-bold text-[#0F2942]">Inspecting Banknote Micro-Features...</h4>
                <p className="text-xs text-slate-500 mt-1">
                  Evaluating NBE fitness thresholds, thread integrity, and watermark visibility.
                </p>
              </div>
            </div>
          )}

          {result && (
            <div className="space-y-4">
              {/* Verdict Summary Card */}
              <div
                className={`p-4 rounded-xl border-2 flex items-center justify-between ${
                  result.status === 'FIT'
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                    : result.status === 'UNFIT'
                    ? 'bg-rose-50 border-rose-300 text-rose-800'
                    : result.status === 'EXCHANGEABLE'
                    ? 'bg-amber-50 border-amber-300 text-amber-800'
                    : 'bg-indigo-50 border-indigo-300 text-indigo-800'
                }`}
              >
                <div>
                  <div className="text-xs font-bold uppercase tracking-wider">AI Evaluation Verdict</div>
                  <div className="text-2xl font-black mt-0.5">{result.status}</div>
                  <div className="text-xs mt-1">Confidence: {Math.round(result.confidence * 100)}%</div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-semibold">Recommended Payout</div>
                  <div className="text-2xl font-black">{result.payout} ETB</div>
                </div>
              </div>

              {/* Explanation & Directive Citation */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
                <p className="text-slate-700 leading-relaxed">{result.explanation}</p>
                <div className="pt-2 border-t border-slate-200 flex items-center gap-1.5 text-slate-500 font-mono text-[11px]">
                  <Info className="w-3.5 h-3.5 text-[#D97706] shrink-0" />
                  <span>{result.nbeRuleCitation}</span>
                </div>
              </div>

              {/* Security Features Checklist */}
              <div>
                <span className="text-xs font-bold text-slate-700 block mb-2">Authenticity & Security Checklist:</span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  {[
                    { label: 'Lion Watermark', ok: result.securityFeatures.watermarkVisible },
                    { label: 'Security Thread', ok: result.securityFeatures.securityThreadVisible },
                    { label: 'Serial Numbers', ok: result.securityFeatures.serialNumberIntact },
                    { label: 'Cotton Paper Texture', ok: result.securityFeatures.paperTextureAuthentic }
                  ].map((feat, idx) => (
                    <div
                      key={idx}
                      className={`p-2.5 rounded-lg border flex items-center justify-between ${
                        feat.ok ? 'bg-emerald-50/60 border-emerald-200 text-emerald-800' : 'bg-rose-50/60 border-rose-200 text-rose-800'
                      }`}
                    >
                      <span className="font-semibold">{feat.label}</span>
                      {feat.ok ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <XCircle className="w-4 h-4 text-rose-600" />}
                    </div>
                  ))}
                </div>
              </div>

              {/* Detected Defects List */}
              {result.defects.length > 0 && (
                <div>
                  <span className="text-xs font-bold text-slate-700 block mb-2">Physical Defects Identified:</span>
                  <div className="space-y-1.5">
                    {result.defects.map((def, idx) => (
                      <div key={idx} className="p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-slate-900 capitalize">{def.type}</span> ({def.severity} severity)
                          <p className="text-slate-600 mt-0.5">{def.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Apply to Active Checklist Button */}
              <div className="pt-2 flex items-center gap-2">
                <button
                  onClick={() => {
                    onApplyResults(result);
                    onClose();
                  }}
                  className="flex-1 py-3 rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white font-bold text-xs sm:text-sm shadow-md flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4 text-[#D97706]" />
                  <span>Adopt AI Verdict & Payout</span>
                </button>
                <button
                  onClick={runAnalysis}
                  className="px-3.5 py-3 rounded-xl border border-slate-300 text-slate-700 hover:bg-slate-50 text-xs font-bold"
                  title="Re-run analysis"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
