import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Check,
  Copy,
  Download,
  Eye,
  Loader2,
  MousePointerClick,
  Percent,
  RotateCw,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { toPng } from 'html-to-image';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AD_SLOTS,
  AdAnalyticsSnapshot,
  AdSlotId,
  DateRangePreset,
  SlotAnalyticsData,
  buildDateSeries,
  fetchAdAnalytics,
} from '../lib/adAnalytics';
import { handleFirestoreError, OperationType } from '../lib/firebase';

const RANGE_OPTIONS: { id: DateRangePreset; label: string }[] = [
  { id: '7d', label: '7 Hari' },
  { id: '30d', label: '30 Hari' },
  { id: 'this_month', label: 'Bulan Ini' },
  { id: 'all', label: 'Semua Waktu' },
];

const ID_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const ID_MONTHS_FULL = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function formatNumber(n: number): string {
  return new Intl.NumberFormat('id-ID').format(n);
}

function formatCtr(clicks: number, impressions: number): string {
  if (impressions <= 0) return '0,00%';
  const pct = (clicks / impressions) * 100;
  return `${pct.toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}%`;
}

function formatShortDate(dateKey: string): string {
  const [, m, d] = dateKey.split('-').map(Number);
  if (!m || !d) return dateKey;
  return `${d} ${ID_MONTHS[m - 1] || ''}`;
}

function formatPeriodLabel(range: DateRangePreset, startDate: string | null, endDate: string): string {
  if (range === 'all' || !startDate) {
    return 'Semua waktu (akumulasi)';
  }
  const [sy, sm, sd] = startDate.split('-').map(Number);
  const [ey, em, ed] = endDate.split('-').map(Number);
  if (sy === ey && sm === em) {
    return `Periode ${sd}–${ed} ${ID_MONTHS_FULL[em - 1]} ${ey}`;
  }
  if (sy === ey) {
    return `Periode ${sd} ${ID_MONTHS[sm - 1]} – ${ed} ${ID_MONTHS[em - 1]} ${ey}`;
  }
  return `Periode ${sd} ${ID_MONTHS[sm - 1]} ${sy} – ${ed} ${ID_MONTHS[em - 1]} ${ey}`;
}

function formatDateTime(date: Date | null): string {
  if (!date) return 'Belum ada data';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Asia/Jakarta',
    }).format(date);
  } catch {
    return date.toLocaleString('id-ID');
  }
}

function getSlotMetrics(item: SlotAnalyticsData, range: DateRangePreset) {
  if (range === 'all') {
    const dailyImp = item.daily.reduce((acc, d) => acc + d.impressions, 0);
    const dailyClk = item.daily.reduce((acc, d) => acc + d.clicks, 0);
    return {
      impressions: Math.max(item.lifetimeImpressions, dailyImp),
      clicks: Math.max(item.lifetimeClicks, dailyClk),
    };
  }
  return {
    impressions: item.daily.reduce((acc, d) => acc + d.impressions, 0),
    clicks: item.daily.reduce((acc, d) => acc + d.clicks, 0),
  };
}

export default function AdminAdStats() {
  const [range, setRange] = useState<DateRangePreset>('this_month');
  const [snapshot, setSnapshot] = useState<AdAnalyticsSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [chartMetric, setChartMetric] = useState<'clicks' | 'impressions'>('clicks');
  const [chartSlot, setChartSlot] = useState<'all' | AdSlotId>('all');

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  const loadData = useCallback(async (targetRange: DateRangePreset, force = false) => {
    if (force) setRefreshing(true);
    else setLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAdAnalytics(targetRange, force);
      setSnapshot(data);
    } catch (error) {
      console.error('Failed to fetch ad analytics:', error);
      setErrorMsg('Gagal memuat statistik iklan & partner. Pastikan rules Firestore sudah diperbarui.');
      handleFirestoreError(error, OperationType.GET, 'ad_stats');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(range, false);
  }, [range, loadData]);

  const periodLabel = useMemo(() => {
    if (!snapshot) return '';
    return formatPeriodLabel(snapshot.range, snapshot.startDate, snapshot.endDate);
  }, [snapshot]);

  const summaryStats = useMemo(() => {
    if (!snapshot) {
      return { totalImpressions: 0, totalClicks: 0, topSlotName: '-' };
    }
    let totalImpressions = 0;
    let totalClicks = 0;
    let topSlotName = '-';
    let topClicks = 0;

    for (const item of snapshot.slots) {
      const m = getSlotMetrics(item, snapshot.range);
      totalImpressions += m.impressions;
      totalClicks += m.clicks;
      if (m.clicks > topClicks) {
        topClicks = m.clicks;
        topSlotName = item.slot.shortName;
      }
    }
    return { totalImpressions, totalClicks, topSlotName };
  }, [snapshot]);

  const chartData = useMemo(() => {
    if (!snapshot) return [];
    const targetSlots =
      chartSlot === 'all'
        ? snapshot.slots
        : snapshot.slots.filter((s) => s.slot.id === chartSlot);
    const dates = buildDateSeries(
      snapshot.startDate,
      snapshot.endDate,
      targetSlots.map((s) => s.daily)
    );
    const byDate = new Map<string, { impressions: number; clicks: number }>();
    for (const date of dates) {
      byDate.set(date, { impressions: 0, clicks: 0 });
    }
    for (const s of targetSlots) {
      for (const p of s.daily) {
        const cur = byDate.get(p.date) || { impressions: 0, clicks: 0 };
        cur.impressions += p.impressions;
        cur.clicks += p.clicks;
        byDate.set(p.date, cur);
      }
    }
    return dates.map((date) => {
      const val = byDate.get(date) || { impressions: 0, clicks: 0 };
      return {
        date,
        label: formatShortDate(date),
        impressions: val.impressions,
        clicks: val.clicks,
      };
    });
  }, [snapshot, chartSlot]);

  const activeChartColor = useMemo(() => {
    if (chartSlot === 'all') return '#10b981';
    return AD_SLOTS.find((s) => s.id === chartSlot)?.accentHex || '#10b981';
  }, [chartSlot]);

  const handleCopySummary = async (item: SlotAnalyticsData) => {
    if (!snapshot) return;
    const { impressions, clicks } = getSlotMetrics(item, snapshot.range);
    const ctr = formatCtr(clicks, impressions);
    const text = [
      `Laporan ${item.slot.categoryLabel} — ${item.slot.reportTitle}`,
      `${periodLabel} · Gecko Farm Pro`,
      ``,
      `• Impressions: ${formatNumber(impressions)}`,
      `• Total Clicks: ${formatNumber(clicks)}`,
      `• Click-through rate (CTR): ${ctr}`,
      item.lastClickedAt ? `• Klik terakhir: ${formatDateTime(item.lastClickedAt)} WIB` : '',
      ``,
      `Catatan: Trafik akun Admin otomatis dikecualikan.`,
    ]
      .filter((line) => line !== undefined)
      .join('\n')
      .trim();

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(item.slot.id);
      window.setTimeout(() => setCopiedId((cur) => (cur === item.slot.id ? null : cur)), 2000);
    } catch (e) {
      console.error('Copy failed:', e);
    }
  };

  const handleDownloadPng = async (item: SlotAnalyticsData) => {
    const node = cardRefs.current[item.slot.id];
    if (!node || !snapshot) return;
    setExportingId(item.slot.id);
    try {
      const dataUrl = await toPng(node, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      link.download = `laporan-${item.slot.id}-${snapshot.endDate}.png`;
      link.href = dataUrl;
      link.click();
    } catch (error) {
      console.error('Failed to export report PNG:', error);
    } finally {
      setExportingId(null);
    }
  };

  if (loading && !snapshot) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[320px] gap-4 bg-white dark:bg-slate-900 rounded-3xl border border-slate-100 dark:border-slate-800 p-10">
        <Loader2 className="w-8 h-8 text-emerald-500 animate-spin" />
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
          Memuat Statistik Iklan & Partner...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Top Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight">
              Statistik Iklan &amp; Partner
            </h2>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
              <ShieldCheck size={12} />
              Admin dikecualikan
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Kartu laporan siap kirim (PNG atau teks WhatsApp) untuk pengiklan &amp; partner.
            {snapshot ? ` · Diperbarui ${formatDateTime(snapshot.fetchedAt)} WIB` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 bg-white dark:bg-slate-900 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-x-auto no-scrollbar">
            {RANGE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`whitespace-nowrap px-4 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                  range === opt.id
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => void loadData(range, true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 shadow-sm transition-all cursor-pointer disabled:opacity-60"
            title="Refresh data dari Firestore"
          >
            <RotateCw size={14} className={refreshing ? 'animate-spin text-emerald-500' : ''} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-xs font-semibold text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Compact KPI Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          {
            label: 'Total Impressions',
            value: formatNumber(summaryStats.totalImpressions),
            icon: Eye,
            color: 'text-blue-600 dark:text-blue-400',
            bg: 'bg-blue-50 dark:bg-blue-500/10',
          },
          {
            label: 'Total Clicks',
            value: formatNumber(summaryStats.totalClicks),
            icon: MousePointerClick,
            color: 'text-emerald-600 dark:text-emerald-400',
            bg: 'bg-emerald-50 dark:bg-emerald-500/10',
          },
          {
            label: 'Rata-rata CTR',
            value: formatCtr(summaryStats.totalClicks, summaryStats.totalImpressions),
            icon: Percent,
            color: 'text-teal-600 dark:text-teal-400',
            bg: 'bg-teal-50 dark:bg-teal-500/10',
          },
          {
            label: 'Slot Teraktif',
            value: summaryStats.topSlotName,
            icon: TrendingUp,
            color: 'text-amber-600 dark:text-amber-400',
            bg: 'bg-amber-50 dark:bg-amber-500/10',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm flex items-center gap-3.5"
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${kpi.bg} ${kpi.color}`}>
              <kpi.icon size={18} />
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">
                {kpi.label}
              </p>
              <p className="text-lg sm:text-xl font-black text-slate-900 dark:text-white leading-tight tabular-nums truncate mt-0.5">
                {kpi.value}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Share-ready Report Cards (inspired by user's clean reference layout) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {(snapshot?.slots || []).map((item) => {
          const metrics = getSlotMetrics(item, snapshot!.range);
          const ctr = formatCtr(metrics.clicks, metrics.impressions);
          const isCopied = copiedId === item.slot.id;
          const isExporting = exportingId === item.slot.id;

          return (
            <div key={item.slot.id} className="flex flex-col gap-2.5">
              {/* Exportable light card — always clean white for partner/advertiser screenshots */}
              <div
                ref={(el) => {
                  cardRefs.current[item.slot.id] = el;
                }}
                className="light-export-card rounded-3xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col gap-5"
                style={{ backgroundColor: '#ffffff', color: '#0f172a', borderColor: '#e2e8f0' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-lg font-black tracking-tight leading-snug" style={{ color: '#0f172a' }}>
                      Laporan {item.slot.categoryLabel} — {item.slot.reportTitle}
                    </h3>
                    <p className="text-xs mt-1" style={{ color: '#64748b' }}>
                      {periodLabel} · Data aktual GFP
                    </p>
                  </div>
                  <span
                    className="shrink-0 w-2.5 h-2.5 rounded-full mt-1.5"
                    style={{ backgroundColor: item.slot.accentHex }}
                    aria-hidden="true"
                  />
                </div>

                {/* 2 Large Clean Metric Boxes */}
                <div className="grid grid-cols-2 gap-3.5">
                  <div
                    className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2"
                    style={{ backgroundColor: '#f3f4f6' }}
                  >
                    <span
                      className="text-3xl sm:text-4xl font-black tracking-tight leading-none tabular-nums"
                      style={{ color: '#0f172a' }}
                    >
                      {formatNumber(metrics.impressions)}
                    </span>
                    <span className="text-xs font-medium" style={{ color: '#64748b' }}>
                      Banner impressions
                    </span>
                  </div>

                  <div
                    className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-2"
                    style={{ backgroundColor: '#f3f4f6' }}
                  >
                    <span
                      className="text-3xl sm:text-4xl font-black tracking-tight leading-none tabular-nums"
                      style={{ color: '#0f172a' }}
                    >
                      {formatNumber(metrics.clicks)}
                    </span>
                    <span className="text-xs font-medium" style={{ color: '#64748b' }}>
                      Total clicks
                    </span>
                  </div>
                </div>

                {/* CTR Highlight */}
                <div className="flex items-end justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold" style={{ color: '#0f172a' }}>
                      Click-through rate
                    </p>
                    <p
                      className="text-3xl font-black tracking-tight leading-none mt-1 tabular-nums"
                      style={{ color: '#059669' }}
                    >
                      {ctr}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] font-medium" style={{ color: '#64748b' }}>
                      Tujuan: {item.slot.destinationLabel}
                    </p>
                    <p className="text-[11px] mt-0.5" style={{ color: '#94a3b8' }}>
                      Klik terakhir: {formatDateTime(item.lastClickedAt)}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t flex items-center justify-between gap-2" style={{ borderColor: '#f1f5f9' }}>
                  <span className="text-[11px]" style={{ color: '#64748b' }}>
                    Trafik akun Admin tidak dihitung · Maks. 1 tayangan/user/hari
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-widest shrink-0" style={{ color: '#94a3b8' }}>
                    Gecko Farm Pro
                  </span>
                </div>
              </div>

              {/* Actions (outside export ref so PNG stays clean) */}
              <div className="flex items-center gap-2 px-1">
                <button
                  type="button"
                  onClick={() => void handleCopySummary(item)}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 transition-all cursor-pointer"
                >
                  {isCopied ? (
                    <>
                      <Check size={14} className="text-emerald-600" />
                      <span className="text-emerald-600">Tersalin</span>
                    </>
                  ) : (
                    <>
                      <Copy size={14} />
                      <span>Salin Laporan WA</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadPng(item)}
                  disabled={isExporting}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white hover:bg-slate-800 dark:hover:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold transition-all cursor-pointer disabled:opacity-60"
                >
                  {isExporting ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Download size={14} />
                  )}
                  <span>Download PNG</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Daily Trend Bar Chart */}
      <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 flex items-center justify-center shrink-0">
              <BarChart3 size={18} />
            </div>
            <div>
              <h3 className="text-sm font-black text-slate-900 dark:text-white tracking-tight">
                Tren Harian
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Distribusi {chartMetric === 'clicks' ? 'klik' : 'tayangan (impressions)'} per hari · {periodLabel}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Metric Toggle */}
            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
              {(['clicks', 'impressions'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setChartMetric(m)}
                  className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                    chartMetric === m
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {m === 'clicks' ? 'Clicks' : 'Impressions'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Slot Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setChartSlot('all')}
            className={`px-3.5 py-1.5 rounded-xl text-[11px] font-bold transition-all border cursor-pointer ${
              chartSlot === 'all'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-400'
            }`}
          >
            Semua Slot
          </button>
          {AD_SLOTS.map((slot) => (
            <button
              key={slot.id}
              type="button"
              onClick={() => setChartSlot(slot.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[11px] font-bold transition-all border cursor-pointer ${
                chartSlot === slot.id
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-slate-400'
              }`}
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: slot.accentHex }}
              />
              {slot.shortName}
            </button>
          ))}
        </div>

        {/* Chart */}
        <div className="w-full h-64 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} opacity={0.5} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                allowDecimals={false}
                tick={{ fontSize: 11, fill: '#64748b' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                contentStyle={{
                  borderRadius: '12px',
                  border: '1px solid #e2e8f0',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
                formatter={(value: unknown) => [
                  formatNumber(Number(value) || 0),
                  chartMetric === 'clicks' ? 'Clicks' : 'Impressions',
                ]}
              />
              <Bar
                dataKey={chartMetric}
                fill={activeChartColor}
                radius={[6, 6, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
