import React from 'react';
import { Printer, X, ShieldCheck, Check, Banknote } from 'lucide-react';
import { NoteLogEntry, Denomination } from '../types/cashCheck';
import { DENOMINATIONS } from '../utils/nbeRules';

interface TellerReceiptModalProps {
  isOpen: boolean;
  onClose: () => void;
  logs: NoteLogEntry[];
}

export const TellerReceiptModal: React.FC<TellerReceiptModalProps> = ({
  isOpen,
  onClose,
  logs
}) => {
  if (!isOpen) return null;

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  const timeStr = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

  let totalPayout = 0;
  let fitCount = 0;
  let unfitCount = 0;
  let exchangeCount = 0;
  let uvCount = 0;

  const denomCounts: Record<Denomination, { count: number; value: number }> = {
    200: { count: 0, value: 0 },
    100: { count: 0, value: 0 },
    50: { count: 0, value: 0 },
    10: { count: 0, value: 0 },
    5: { count: 0, value: 0 }
  };

  logs.forEach((item) => {
    totalPayout += item.payout;
    if (item.status === 'FIT') fitCount++;
    else if (item.status === 'UNFIT') unfitCount++;
    else if (item.status === 'EXCHANGEABLE') exchangeCount++;
    else if (item.status === 'CHECK WITH UV') uvCount++;

    if (denomCounts[item.denomination]) {
      denomCounts[item.denomination].count++;
      denomCounts[item.denomination].value += item.payout;
    }
  });

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full max-h-[90vh] overflow-y-auto">
        {/* Top Controls */}
        <div className="p-4 border-b border-slate-200 flex items-center justify-between print:hidden">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">Teller Batch Voucher</span>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="px-3.5 py-1.5 rounded-lg bg-[#0F2942] hover:bg-[#163A5C] text-white text-xs font-bold flex items-center gap-1.5 shadow-sm"
            >
              <Printer className="w-3.5 h-3.5 text-[#D97706]" />
              <span>Print Voucher</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable Receipt Paper */}
        <div className="p-6 sm:p-8 space-y-6 font-mono text-xs text-slate-900 bg-white">
          {/* Header */}
          <div className="text-center space-y-1 border-b-2 border-dashed border-slate-300 pb-4">
            <div className="font-bold text-sm tracking-widest uppercase">NATIONAL BANK OF ETHIOPIA</div>
            <div className="text-[11px] text-slate-500">AUTHORIZED COMMERCIAL TELLER VOUCHER</div>
            <div className="text-[10px] text-slate-400 mt-1">BATCH RECONCILIATION SLIP</div>
            <div className="text-[11px] pt-1">Date: {dateStr} | Time: {timeStr}</div>
          </div>

          {/* Shift Summary Metrics */}
          <div className="space-y-1.5 border-b border-dashed border-slate-300 pb-4">
            <div className="flex justify-between">
              <span>Total Notes Processed:</span>
              <span className="font-bold">{logs.length}</span>
            </div>
            <div className="flex justify-between text-emerald-700">
              <span>Recirculation Fit Notes:</span>
              <span className="font-bold">{fitCount}</span>
            </div>
            <div className="flex justify-between text-rose-700">
              <span>Unfit / Damaged (Retired):</span>
              <span className="font-bold">{unfitCount}</span>
            </div>
            <div className="flex justify-between text-amber-700">
              <span>Mutilated Notes Exchanged:</span>
              <span className="font-bold">{exchangeCount}</span>
            </div>
            {uvCount > 0 && (
              <div className="flex justify-between text-indigo-700 font-bold">
                <span>UV / Counterfeit Hold:</span>
                <span>{uvCount}</span>
              </div>
            )}
          </div>

          {/* Denomination Breakdown */}
          <div className="space-y-2 border-b border-dashed border-slate-300 pb-4">
            <div className="font-bold text-[11px] uppercase tracking-wider text-slate-500">
              Denomination Breakdown
            </div>
            <table className="w-full text-left">
              <thead>
                <tr className="border-b border-slate-200 text-[10px] text-slate-500">
                  <th className="py-1">Denom</th>
                  <th className="py-1 text-center">Count</th>
                  <th className="py-1 text-right">Total Payout</th>
                </tr>
              </thead>
              <tbody>
                {DENOMINATIONS.map((d) => (
                  <tr key={d} className="border-b border-slate-100">
                    <td className="py-1 font-semibold">{d} ETB</td>
                    <td className="py-1 text-center">{denomCounts[d].count}</td>
                    <td className="py-1 text-right font-semibold">{denomCounts[d].value.toLocaleString()} ETB</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Grand Total */}
          <div className="flex items-baseline justify-between text-base font-black border-b-2 border-dashed border-slate-300 pb-4">
            <span>TOTAL PAYOUT:</span>
            <span>{totalPayout.toLocaleString()} ETB</span>
          </div>

          {/* Signatures */}
          <div className="pt-6 grid grid-cols-2 gap-6 text-[10px]">
            <div className="border-t border-slate-400 pt-1 text-center">
              <span>Teller Signature</span>
            </div>
            <div className="border-t border-slate-400 pt-1 text-center">
              <span>Head Cashier / Supervisor</span>
            </div>
          </div>

          <div className="text-center text-[9px] text-slate-400 pt-2">
            Generated via ETB Cash Check - NBE Fitness Engine
          </div>
        </div>
      </div>
    </div>
  );
};
