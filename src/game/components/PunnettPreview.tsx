import { AlertTriangle, Info } from 'lucide-react';
import { PairingForecast } from '../types';
import { POLYGENIC_TRAITS } from '../genetics/polygenicEngine';

interface PunnettPreviewProps {
  forecast: PairingForecast;
}

export default function PunnettPreview({ forecast }: PunnettPreviewProps) {
  return (
    <div className="space-y-6">
      {/* Genetic & Ethical Warnings */}
      {forecast.warnings.length > 0 && (
        <div className="border border-amber-200 bg-amber-50/70 rounded-xl p-4 space-y-2.5">
          <div className="flex items-center gap-2 text-amber-900 font-semibold text-sm">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Peringatan Genetik & Etika Breeding</span>
          </div>
          <div className="space-y-2">
            {forecast.warnings.map(w => (
              <div key={w.code} className="text-xs text-amber-900/90 leading-relaxed">
                <span className="font-semibold">{w.title}:</span> {w.description}{' '}
                <span className="text-amber-700/80">({w.source})</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Per-locus Mendelian Breakdown */}
      <div>
        <h3 className="text-sm font-semibold text-slate-900 mb-3">
          Rincian Probabilitas per Lokus (Punnett 2×2)
        </h3>
        {forecast.locusBreakdowns.length === 0 ? (
          <p className="text-sm text-slate-500">
            Tidak ada lokus Mendelian aktif — seluruh anakan mewarisi sifat dasar (Normal) dan rentang polygenic kedua induk.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white">
            {forecast.locusBreakdowns.map(locus => (
              <div key={locus.geneId} className="p-4 space-y-2">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="text-sm font-semibold text-slate-900">
                    {locus.geneName}
                  </div>
                  <div className="text-xs text-slate-500">
                    {locus.inheritance === 'recessive'
                      ? 'Recessive'
                      : locus.inheritance === 'incomplete_dominant'
                        ? 'Incomplete Dominant'
                        : 'Dominant'}
                    <span aria-hidden="true"> · </span>
                    <span className="tabular-nums">
                      Alel induk {locus.sireAlleles} × {locus.damAlleles}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {locus.entries.map((entry, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 py-2 px-3 rounded-lg bg-slate-50 text-xs"
                    >
                      <span className="text-slate-700 truncate">{entry.genotypeLabel}</span>
                      <span className="font-bold text-slate-900 tabular-nums shrink-0">
                        {entry.probabilityPct}%
                      </span>
                    </div>
                  ))}
                </div>

                {locus.punnettNote && (
                  <p className="text-xs text-slate-600 flex items-start gap-1.5 pt-1">
                    <Info className="w-3.5 h-3.5 mt-0.5 text-emerald-600 shrink-0" />
                    <span>{locus.punnettNote}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Combined Offspring Probabilities (Strictly decoupled from actual egg roll) */}
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Distribusi Gabungan Kemungkinan Anakan
          </h3>
          <span className="text-xs text-slate-500">
            Peluang teoritis · hasil aktual diundi independen per telur
          </span>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Kemungkinan Genotipe / Morph</th>
                <th className="py-2.5 px-4 font-semibold">Status</th>
                <th className="py-2.5 px-4 font-semibold">Rarity</th>
                <th className="py-2.5 px-4 font-semibold text-right">Peluang</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {forecast.combinedOutcomes.slice(0, 16).map(outcome => (
                <tr key={outcome.key} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-4 font-medium text-slate-900">
                    {outcome.displayName}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">
                    {outcome.category === 'visual'
                      ? 'Visual'
                      : outcome.category === 'mixed'
                        ? 'Visual + Het'
                        : outcome.category === 'het'
                          ? 'Het (Carrier)'
                          : 'Normal Non-Carrier'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-600">{outcome.rarity}</td>
                  <td className="py-2.5 px-4 font-bold text-slate-900 tabular-nums text-right">
                    {outcome.probabilityPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {forecast.combinedOutcomes.length > 16 && (
            <p className="text-xs text-slate-500 p-3 border-t border-slate-100">
              Menampilkan 16 kombinasi teratas dari total {forecast.combinedOutcomes.length} kemungkinan genotipe.
            </p>
          )}
        </div>
      </div>

      {/* Polygenic Expected Quantitative Ranges */}
      <div>
        <h3 className="text-sm font-semibold text-slate-900 mb-3">
          Estimasi Rentang Sifat Polygenic (Kuantitatif)
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {POLYGENIC_TRAITS.map(trait => {
            const range = forecast.expectedPolygenicRange[trait.key];
            return (
              <div key={trait.key} className="border border-slate-200 rounded-xl p-3 bg-white">
                <div className="flex items-baseline justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-800">{trait.label}</span>
                  <span className="text-slate-500 tabular-nums">{range.min}–{range.max}</span>
                </div>
                <div className="relative h-1.5 bg-slate-100 rounded-full mt-2 overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 bg-emerald-500/40 rounded-full"
                    style={{ left: `${range.min}%`, width: `${Math.max(4, range.max - range.min)}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 w-1 bg-emerald-700"
                    style={{ left: `${range.avg}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5 tabular-nums">
                  Rata-rata prediksi: {range.avg}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
