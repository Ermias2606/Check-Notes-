import React, { useState, useMemo } from 'react';
import {
  FileSpreadsheet,
  Printer,
  Trash2,
  Search,
  Filter,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Eye,
  TrendingUp,
  Banknote,
  Sparkles
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { NoteLogEntry, Denomination } from '../types/cashCheck';
import { DENOMINATIONS } from '../utils/nbeRules';

interface SummaryDashboardProps {
  logs: NoteLogEntry[];
  onDeleteLog: (id: string) => void;
  onClearLogs: () => void;
  onExportCsv: () => void;
  onOpenReceipt: () => void;
}

export const SummaryDashboard: React.FC<SummaryDashboardProps> = ({
  logs,
  onDeleteLog,
  onClearLogs,
  onExportCsv,
  onOpenReceipt
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [denomFilter, setDenomFilter] = useState<string>('ALL');

  // Compute live statistics
  const stats = useMemo(() => {
    let fit = 0;
    let unfit = 0;
    let exchange = 0;
    let uv = 0;
    let totalPayout = 0;

    const denomCounts: Record<Denomination, { fit: number; other: number; totalPayout: number }> = {
      200: { fit: 0, other: 0, totalPayout: 0 },
      100: { fit: 0, other: 0, totalPayout: 0 },
      50: { fit: 0, other: 0, totalPayout: 0 },
      10: { fit: 0, other: 0, totalPayout: 0 },
      5: { fit: 0, other: 0, totalPayout: 0 }
    };

    logs.forEach((item) => {
      totalPayout += item.payout;
      const d = item.denomination;

      if (item.status === 'FIT') {
        fit++;
        if (denomCounts[d]) denomCounts[d].fit++;
      } else if (item.status === 'EXCHANGEABLE') {
        exchange++;
        if (denomCounts[d]) denomCounts[d].other++;
      } else if (item.status === 'CHECK WITH UV') {
        uv++;
        if (denomCounts[d]) denomCounts[d].other++;
      } else {
        unfit++;
        if (denomCounts[d]) denomCounts[d].other++;
      }

      if (denomCounts[d]) {
        denomCounts[d].totalPayout += item.payout;
      }
    });

    const pieData = [
      { name: 'Fit', value: fit, color: '#059669' },
      { name: 'Unfit (Retired)', value: unfit, color: '#E11D48' },
      { name: 'Partial Exchange', value: exchange, color: '#D97706' },
      { name: 'UV Check', value: uv, color: '#4F46E5' }
    ].filter((d) => d.value > 0);

    const barData = DENOMINATIONS.map((d) => ({
      denom: `${d} ETB`,
      Fit: denomCounts[d].fit,
      'Unfit / Exchange': denomCounts[d].other
    }));

    const fitRate = logs.length > 0 ? Math.round((fit / logs.length) * 100) : 0;

    return {
      total: logs.length,
      fit,
      unfitDamaged: unfit + exchange + uv,
      totalPayout,
      fitRate,
      pieData,
      barData,
      denomCounts
    };
  }, [logs]);

  // Filter logs for table
  const filteredLogs = useMemo(() => {
    return logs.filter((item) => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
      if (denomFilter !== 'ALL' && String(item.denomination) !== denomFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesId = item.id.toLowerCase().includes(q);
        const matchesDenom = `${item.denomination}`.includes(q);
        const matchesReason = item.reason.toLowerCase().includes(q);
        const matchesStatus = item.status.toLowerCase().includes(q);
        return matchesId || matchesDenom || matchesReason || matchesStatus;
      }
      return true;
    });
  }, [logs, statusFilter, denomFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* 4 Clean Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-xs font-semibold">Total Notes Inspected</span>
            <Banknote className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-3xl font-extrabold text-[#0F2942] tabular-nums">{stats.total}</div>
          <div className="text-[11px] text-slate-500 mt-1">Today's active session batch</div>
        </div>

        <div className="bg-white rounded-2xl border border-emerald-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-emerald-700 mb-1">
            <span className="text-xs font-semibold">Recirculation Fit</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="text-3xl font-extrabold text-emerald-700 tabular-nums">{stats.fit}</div>
          <div className="text-[11px] text-emerald-600 mt-1">{stats.fitRate}% meeting NBE fitness standard</div>
        </div>

        <div className="bg-white rounded-2xl border border-rose-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-rose-700 mb-1">
            <span className="text-xs font-semibold">Unfit / Damaged</span>
            <XCircle className="w-4 h-4 text-rose-500" />
          </div>
          <div className="text-3xl font-extrabold text-rose-700 tabular-nums">{stats.unfitDamaged}</div>
          <div className="text-[11px] text-rose-600 mt-1">Withdrawn from recirculation</div>
        </div>

        <div className="bg-white rounded-2xl border border-amber-200 p-5 shadow-xs">
          <div className="flex items-center justify-between text-[#D97706] mb-1">
            <span className="text-xs font-semibold">Total Exchange Payout</span>
            <TrendingUp className="w-4 h-4 text-[#D97706]" />
          </div>
          <div className="text-3xl font-extrabold text-[#0F2942] tabular-nums">
            {stats.totalPayout.toLocaleString()}{' '}
            <span className="text-sm font-bold text-slate-500">ETB</span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Cashier redemption value</div>
        </div>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Status Breakdown Pie */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F2942]">Banknote Fitness Ratio</h3>
            <span className="text-xs text-slate-500">{stats.total} notes</span>
          </div>
          <div className="h-64">
            {stats.pieData.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                No note records yet. Scan or evaluate a note to populate.
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={stats.pieData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={55}
                    outerRadius={85}
                    paddingAngle={3}
                  >
                    {stats.pieData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    formatter={(val: any) => [`${val} notes`, 'Count']}
                    contentStyle={{ borderRadius: '8px', fontSize: '12px' }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Count by Denomination Bar Chart */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F2942]">Volume by Denomination</h3>
            <span className="text-xs text-slate-500">5 to 200 Birr</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.barData} layout="vertical" margin={{ left: 10, right: 20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis type="number" allowDecimals={false} stroke="#64748B" fontSize={11} />
                <YAxis dataKey="denom" type="category" stroke="#0F2942" fontSize={12} width={65} />
                <Tooltip
                  formatter={(val: any, name: any) => [`${val} notes`, `${name}`]}
                  contentStyle={{ borderRadius: '8px', fontSize: '12px' }}
                />
                <Legend wrapperStyle={{ fontSize: '11px' }} />
                <Bar dataKey="Fit" stackId="a" fill="#059669" radius={[0, 0, 0, 0]} />
                <Bar dataKey="Unfit / Exchange" stackId="a" fill="#D97706" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Denomination Value Breakdown Strip */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
          Denomination Tally & Redemption Total
        </h4>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {DENOMINATIONS.map((d) => {
            const row = stats.denomCounts[d];
            return (
              <div key={d} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="flex items-center justify-between">
                  <span className="font-black text-sm text-[#0F2942]">{d} ETB</span>
                  <span className="text-[11px] font-bold text-slate-500">{row.fit + row.other} notes</span>
                </div>
                <div className="text-xs font-bold text-[#D97706] mt-1 tabular-nums">
                  {row.totalPayout.toLocaleString()} ETB
                </div>
                <div className="text-[10px] text-slate-500 mt-0.5">
                  {row.fit} fit · {row.other} unfit
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Notes Table Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {/* Table Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F2942]">Recent Notes Inspected</h3>
              <p className="text-xs text-slate-500">Real-time audit log of teller inspections</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={onOpenReceipt}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-colors"
              >
                <Printer className="w-3.5 h-3.5 text-[#D97706]" />
                <span>Teller Voucher</span>
              </button>

              <button
                onClick={onExportCsv}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F2942] hover:bg-[#163A5C] text-white text-xs font-bold shadow-xs transition-colors"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#D97706]" />
                <span>Export CSV</span>
              </button>

              <button
                onClick={onClearLogs}
                className="p-2 rounded-xl border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-300 transition-colors"
                title="Clear List"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search note ID, reason, denomination..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-hidden focus:border-[#0F2942]"
              />
            </div>

            {/* Status Filter Tabs */}
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs">
              {['ALL', 'FIT', 'UNFIT', 'EXCHANGEABLE', 'CHECK WITH UV'].map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-lg font-semibold transition-all ${
                    statusFilter === st
                      ? 'bg-white text-[#0F2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'CHECK WITH UV' ? 'UV' : st}
                </button>
              ))}
            </div>

            {/* Denomination Select */}
            <select
              value={denomFilter}
              onChange={(e) => setDenomFilter(e.target.value)}
              className="py-1.5 px-3 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 focus:outline-hidden"
            >
              <option value="ALL">All Denominations</option>
              {DENOMINATIONS.map((d) => (
                <option key={d} value={d}>
                  {d} ETB
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm border-collapse">
            <thead>
              <tr className="bg-[#F4F7FA] border-b border-slate-200 text-[11px] uppercase tracking-wider text-slate-500 font-mono">
                <th className="py-3 px-4">Time</th>
                <th className="py-3 px-4">ID</th>
                <th className="py-3 px-4">Denom</th>
                <th className="py-3 px-4">Result</th>
                <th className="py-3 px-4 text-right">Payout</th>
                <th className="py-3 px-4">Reason & Directives</th>
                <th className="py-3 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-400">
                    No matching banknotes found.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 text-slate-500 whitespace-nowrap font-mono text-xs">{item.time}</td>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500">#{item.id}</td>
                    <td className="py-3 px-4 font-extrabold text-[#0F2942] whitespace-nowrap">{item.denomination} ETB</td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          item.status === 'FIT'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : item.status === 'EXCHANGEABLE'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : item.status === 'CHECK WITH UV'
                            ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-extrabold text-[#0F2942] tabular-nums whitespace-nowrap">
                      {item.payout} ETB
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-sm">
                      <div className="line-clamp-2">{item.reason}</div>
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => onDeleteLog(item.id)}
                        className="p-1 rounded text-slate-400 hover:text-rose-600 transition-colors"
                        title="Delete log"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
