import { useMemo, useState } from 'react';
import { CheckCircle2, Zap } from 'lucide-react';
import { ECONOMY_CONFIG } from '../constants/economyConfig';
import { ACHIEVEMENTS, DAILY_MISSIONS } from '../constants/missions';
import { QUIZ_POOL } from '../constants/quizPool';
import { getAchievementProgress, GameAction } from '../engine/gameReducer';
import { makeActionId } from '../hooks/useGameEngine';
import { GameActionResult, GameSaveState } from '../types';

interface GameMissionsPageProps {
  state: GameSaveState;
  dispatch: (action: GameAction, opts?: { silent?: boolean; sound?: 'pop' | 'chime' | 'soft' | 'crystal' }) => Promise<GameActionResult | null>;
}

export default function GameMissionsPage({ state, dispatch }: GameMissionsPageProps) {
  const [quizFeedback, setQuizFeedback] = useState<{ correct: boolean; explanation: string; rewardCoins: number } | null>(null);

  const nextQuestion = useMemo(() => {
    const remaining = QUIZ_POOL.filter(q => !state.missions.answeredQuizIdsToday.includes(q.id));
    return remaining[0] || null;
  }, [state.missions.answeredQuizIdsToday]);

  const quizLimitReached = state.missions.quizAttemptsToday >= ECONOMY_CONFIG.maxQuizPerDay;
  const canPlayQuiz = !quizLimitReached && Boolean(nextQuestion) && state.economy.energy >= ECONOMY_CONFIG.quizEnergyCost;

  const handleAnswer = async (index: number) => {
    if (!nextQuestion) return;
    const res = await dispatch(
      { type: 'ANSWER_QUIZ', actionId: makeActionId('quiz'), questionId: nextQuestion.id, selectedIndex: index },
      { sound: 'pop' }
    );
    if (res?.quizFeedback) {
      setQuizFeedback(res.quizFeedback);
    }
  };

  return (
    <div className="space-y-6">
      {/* Mini Genetics Quiz */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Tantangan Kuis Genetika Harian</h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5 tabular-nums">
              Kesempatan hari ini: {state.missions.quizAttemptsToday}/{ECONOMY_CONFIG.maxQuizPerDay} · Biaya {ECONOMY_CONFIG.quizEnergyCost} Energy/soal · Hadiah benar +{ECONOMY_CONFIG.quizRewardCoinsCorrect} Coin
            </p>
          </div>
          <span className="text-xs font-semibold text-emerald-700 tabular-nums">
            Skor benar hari ini: {state.missions.quizScoreToday}
          </span>
        </div>

        {quizFeedback && (
          <div
            className={`p-4 rounded-xl border text-xs leading-relaxed space-y-1 ${
              quizFeedback.correct
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <p className="font-bold">
              {quizFeedback.correct ? `Jawaban Benar! (+${quizFeedback.rewardCoins} Coin)` : `Belum Tepat (+${quizFeedback.rewardCoins} Coin)`}
            </p>
            <p>{quizFeedback.explanation}</p>
          </div>
        )}

        {quizLimitReached ? (
          <p className="text-sm text-slate-500 py-2">
            Anda sudah menyelesaikan {ECONOMY_CONFIG.maxQuizPerDay} soal hari ini. Kuis baru tersedia setelah reset 00:00 WIB.
          </p>
        ) : !nextQuestion ? (
          <p className="text-sm text-slate-500 py-2">Seluruh soal kuis hari ini sudah terjawab.</p>
        ) : (
          <div className="space-y-3 pt-1">
            <div className="text-xs text-slate-500">{nextQuestion.topic}</div>
            <p className="text-sm sm:text-base font-semibold text-slate-900 leading-snug">
              {nextQuestion.question}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {nextQuestion.options.map((opt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={!canPlayQuiz}
                  onClick={() => handleAnswer(idx)}
                  className={`text-left p-3.5 rounded-xl border text-xs sm:text-sm font-medium transition-colors ${
                    canPlayQuiz
                      ? 'bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 border-slate-200 text-slate-800'
                      : 'bg-slate-50 border-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
            {state.economy.energy < ECONOMY_CONFIG.quizEnergyCost && (
              <p className="text-xs text-amber-800 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> Energy tidak cukup untuk menjawab soal berikutnya.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Daily Missions */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">Misi Harian</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {DAILY_MISSIONS.map(def => {
            const prog = state.missions.daily[def.id] || { progress: 0, target: def.target, claimed: false };
            const ready = prog.progress >= prog.target && !prog.claimed;
            const pct = Math.min(100, Math.round((prog.progress / prog.target) * 100));

            return (
              <div key={def.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{def.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{def.description}</p>
                  </div>
                  {prog.claimed && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>Progres {prog.progress}/{prog.target}</span>
                    <span>+{def.rewardCoins} Coin · +{def.rewardXp} XP</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-emerald-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => dispatch({ type: 'CLAIM_MISSION', actionId: makeActionId('mis'), missionId: def.id }, { sound: 'chime' })}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      ready
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {prog.claimed ? 'Sudah Diklaim' : ready ? 'Klaim Hadiah' : 'Belum Selesai'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Achievements */}
      <section className="space-y-3">
        <h2 className="text-base font-bold text-slate-900">Achievement Jangka Panjang</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ACHIEVEMENTS.map(ach => {
            const val = getAchievementProgress(state, ach.metric);
            const claimed = Boolean(state.achievements[ach.id]?.claimed);
            const ready = val >= ach.target && !claimed;
            const pct = Math.min(100, Math.round((Math.min(val, ach.target) / ach.target) * 100));

            return (
              <div key={ach.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{ach.title}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{ach.description}</p>
                  </div>
                  {claimed && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />}
                </div>
                <div className="space-y-1">
                  <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                    <span>{Math.min(val, ach.target)}/{ach.target}</span>
                    <span>+{ach.rewardCoins} Coin · +{ach.rewardXp} XP</span>
                  </div>
                  <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-amber-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => dispatch({ type: 'CLAIM_ACHIEVEMENT', actionId: makeActionId('ach'), achievementId: ach.id }, { sound: 'crystal' })}
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      ready
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {claimed ? 'Selesai' : ready ? 'Klaim Hadiah' : 'Berjalan'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
