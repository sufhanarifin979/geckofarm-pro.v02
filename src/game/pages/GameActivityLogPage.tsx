import { History } from 'lucide-react';
import { GameLogEntry, GameSaveState } from '../types';

interface GameActivityLogPageProps {
  state: GameSaveState;
}

const LOG_TYPE_LABEL: Record<GameLogEntry['type'], string> = {
  care: 'Perawatan',
  pair: 'Pairing',
  hatch: 'Menetas',
  buy: 'Pembelian',
  sell: 'Penjualan',
  upgrade: 'Upgrade',
  mission: 'Misi',
  streak: 'Streak',
  quiz: 'Kuis',
  test: 'Genetic Test',
  achievement: 'Achievement',
  system: 'Sistem'
};

function formatJakartaTime(ms: number): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(ms));
  } catch {
    return '-';
  }
}

export default function GameActivityLogPage({ state }: GameActivityLogPageProps) {
  const logs = state.recentLogs;

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <History className="w-5 h-5 text-emerald-700 shrink-0" />
            Log Aktivitas
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Riwayat terbaru transaksi, perawatan, pairing, penetasan, dan progres farm.
          </p>
        </div>
        <span className="text-xs font-semibold text-slate-500 tabular-nums shrink-0">
          {logs.length} entri
        </span>
      </div>

      {logs.length === 0 ? (
        <div className="py-12 text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/70">
          <p className="text-sm font-semibold text-slate-700">Belum ada aktivitas tercatat.</p>
          <p className="text-xs text-slate-500 mt-1">
            Setiap tindakan di Farm Sim akan muncul otomatis di halaman ini.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100">
          {logs.map(log => (
            <div
              key={log.id}
              className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1.5 sm:gap-4"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs sm:text-sm text-slate-800 leading-relaxed">
                  {log.message}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  <span>{LOG_TYPE_LABEL[log.type] || 'Aktivitas'}</span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>{formatJakartaTime(log.atMs)} WIB</span>
                </p>
              </div>

              {(log.deltaCoin !== 0 || log.deltaEnergy !== 0) && (
                <div className="flex items-center gap-3 text-xs font-semibold tabular-nums shrink-0">
                  {log.deltaCoin !== 0 && (
                    <span className={log.deltaCoin > 0 ? 'text-emerald-700' : 'text-rose-600'}>
                      {log.deltaCoin > 0 ? `+${log.deltaCoin}` : log.deltaCoin} Coin
                    </span>
                  )}
                  {log.deltaEnergy !== 0 && (
                    <span className={log.deltaEnergy > 0 ? 'text-sky-700' : 'text-amber-700'}>
                      {log.deltaEnergy > 0 ? `+${log.deltaEnergy}` : log.deltaEnergy} Energy
                    </span>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
