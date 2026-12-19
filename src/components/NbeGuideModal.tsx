import React from 'react';
import { ShieldCheck, X, BookOpen, AlertCircle, CheckCircle2, Eye, Banknote } from 'lucide-react';
import { DENOM_THEMES } from '../utils/nbeRules';
import { Denomination } from '../types/cashCheck';

interface NbeGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const NbeGuideModal: React.FC<NbeGuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const denoms: Denomination[] = [200, 100, 50, 10, 5];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-white z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#0F2942] flex items-center justify-center text-[#D97706]">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#0F2942]">NBE Banknote Standards & Directives</h3>
              <p className="text-xs text-slate-500">Official National Bank of Ethiopia Currency Fitness Manual</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 space-y-6 text-xs text-slate-700">
          {/* Section 1: Core Fitness Rules */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[#0F2942] flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#0F2942] text-white flex items-center justify-center text-[10px]">1</span>
              Statutory Fitness Limits for Recirculation
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-bold text-[#0F2942] block">Tear Limit: Maximum 15 mm</span>
                <p className="text-slate-600">
                  Any note with an edge tear exceeding <strong>15 mm</strong> into the design must be withdrawn from circulation and bundled as Unfit.
                </p>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="font-bold text-[#0F2942] block">Hole Limit: Maximum 10 mm²</span>
                <p className="text-slate-600">
                  Punctures, staple damage, or missing holes exceeding <strong>10 mm²</strong> classify a note as Unfit for recirculation.
                </p>
              </div>
            </div>
          </div>

          {/* Section 2: Mutilated Currency Exchange Policy */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[#0F2942] flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#0F2942] text-white flex items-center justify-center text-[10px]">2</span>
              Mutilated & Fragmented Currency Redemption
            </h4>
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[#F4F7FA] text-slate-600 border-b border-slate-200 text-[11px] uppercase">
                  <tr>
                    <th className="py-2.5 px-3">Remaining Portion</th>
                    <th className="py-2.5 px-3">Exchange Value</th>
                    <th className="py-2.5 px-3">Action Required</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">3/4 or more (75%+)</td>
                    <td className="py-2.5 px-3 font-bold text-emerald-700">100% Face Value</td>
                    <td className="py-2.5 px-3 text-slate-600">Redeem full amount; retire from circulation</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">Half Note (25% to 75%)</td>
                    <td className="py-2.5 px-3 font-bold text-amber-700">50% Face Value</td>
                    <td className="py-2.5 px-3 text-slate-600">Redeem half value if serial number intact</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">Less than 1/4 (&lt;25%)</td>
                    <td className="py-2.5 px-3 font-bold text-rose-700">0% (Nil)</td>
                    <td className="py-2.5 px-3 text-slate-600">Non-exchangeable under NBE statute</td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-semibold">Political / Religious Graffiti</td>
                    <td className="py-2.5 px-3 font-bold text-rose-700">0% (Confiscate)</td>
                    <td className="py-2.5 px-3 text-slate-600">Zero payout; impound pursuant to central bank rules</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 3: Denomination Security Features */}
          <div className="space-y-3">
            <h4 className="text-sm font-bold text-[#0F2942] flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-[#0F2942] text-white flex items-center justify-center text-[10px]">3</span>
              Security Features by Ethiopian Birr Denomination
            </h4>
            <div className="space-y-2">
              {denoms.map((d) => {
                const info = DENOM_THEMES[d];
                return (
                  <div key={d} className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className={`w-8 h-8 rounded-lg ${info.badgeBg} text-white font-black text-xs flex items-center justify-center shrink-0`}>
                        {d}
                      </span>
                      <div>
                        <span className="font-bold text-[#0F2942] text-xs">{info.label} (ETB {d})</span>
                        <p className="text-[11px] text-slate-500">{info.frontMotif}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {info.securityFeatures.map((sec, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-medium">
                          {sec}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Notice Box */}
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-2.5">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed">
              <strong>Commercial Bank Teller Instruction:</strong> Genuine unfit notes must never be refused by commercial bank tellers. Commercial banks are mandated to exchange genuine unfit banknotes free of charge and submit them to the National Bank of Ethiopia for destruction.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
