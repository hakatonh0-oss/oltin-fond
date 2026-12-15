import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  ShieldAlert,
  UserCheck,
  UserMinus,
  X,
} from 'lucide-react';
import type { CriteriaConfig, QuarterSnapshot, Student, UserAccount } from '../types';
import {
  executeExclusionDecision,
  recordQuarterMonitoringBatch,
} from '../lib/firestoreService';
import { FUND_STATUS_LABELS } from '../lib/scoring';

interface MonitoringViewProps {
  user: UserAccount;
  students: Student[];
  snapshots: QuarterSnapshot[];
  criteria: CriteriaConfig;
  onSelectStudent: (id: string) => void;
  onRefresh: () => Promise<void>;
}

export const MonitoringView: React.FC<MonitoringViewProps> = ({
  user,
  students,
  snapshots,
  criteria,
  onSelectStudent,
  onRefresh,
}) => {
  const [quarterInput, setQuarterInput] = useState(criteria.activeQuarter);
  const [runningBatch, setRunningBatch] = useState(false);
  const [batchMessage, setBatchMessage] = useState<string | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<{
    student: Student;
    action: 'chiqarildi' | 'faol';
  } | null>(null);
  const [reason, setReason] = useState('');

  const activeStudents = useMemo(() => students.filter((s) => !s.archived), [students]);

  const warningList = useMemo(
    () =>
      activeStudents.filter(
        (s) =>
          s.avgGradePercent < criteria.minGradePercent ||
          s.scores.total < criteria.oltinFondMin ||
          s.hasDisciplinaryPenalty ||
          s.warningCount > 0 ||
          s.monitoringStatus === 'chiqarishga_tavsiya'
      ),
    [activeStudents, criteria]
  );

  const reservePromotable = useMemo(
    () =>
      activeStudents.filter(
        (s) => s.fundStatus === 'ZAXIRA' || (s.monitoringStatus === 'faol' && s.scores.total >= 50 && s.scores.total < 60)
      ),
    [activeStudents]
  );

  const canCloseQuarter = user.role === 'super_admin' || user.role === 'commission';
  const canApproveExclusion = user.role === 'super_admin';

  const handleCloseQuarter = async () => {
    if (!quarterInput.trim()) return;
    setRunningBatch(true);
    setBatchMessage(null);
    try {
      const count = await recordQuarterMonitoringBatch({
        quarterName: quarterInput.trim(),
        students: activeStudents,
        actor: user,
      });
      await onRefresh();
      setBatchMessage(
        `${quarterInput} yakuni bo‘yicha ${count} nafar o‘quvchining tarixiy natijalari saqlandi.`
      );
    } finally {
      setRunningBatch(false);
    }
  };

  const handleExclusionConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget || !reason.trim()) return;
    await executeExclusionDecision({
      student: decisionTarget.student,
      decision: decisionTarget.action,
      reason: reason.trim(),
      actor: user,
    });
    await onRefresh();
    setDecisionTarget(null);
    setReason('');
  };

  return (
    <div className="space-y-6">
      {/* Quarter Close Action Bar */}
      <div className="bg-[#101B32] text-white rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">Choraklik monitoring va intizom nazorati</h2>
          <p className="text-xs text-slate-300 mt-1">
            Har chorak yakunida ballar qayta hisoblanadi, oldingi chorak tarixi o‘chirilmasdan saqlanadi.
          </p>
        </div>

        {canCloseQuarter && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              type="text"
              value={quarterInput}
              onChange={(e) => setQuarterInput(e.target.value)}
              placeholder="Chorak nomi"
              className="px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-xs text-white placeholder:text-slate-400 focus:outline-none"
            />
            <button
              onClick={handleCloseQuarter}
              disabled={runningBatch}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#101B32] text-xs font-bold hover:bg-[#c6a12d] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <CalendarCheck className="w-4 h-4" />
              {runningBatch ? 'Hisoblanmoqda...' : 'Chorakni yakunlash va saqlash'}
            </button>
          </div>
        )}
      </div>

      {batchMessage && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{batchMessage}</span>
        </div>
      )}

      {/* Alerts & Exclusion Recommendations */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#101B32]">
              Ogohlantirish va chiqarishga tavsiya etilganlar ({warningList.length})
            </h3>
            <p className="text-xs text-slate-500">
              80% dan past o‘zlashtirish, 60 balldan kam natija, 2 chorak ketma-ket ogohlantirish yoki intizomiy jazo
            </p>
          </div>
          <AlertTriangle className="w-5 h-5 text-amber-600" />
        </div>

        {warningList.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Barcha o‘quvchilar me’yoriy talablarga to‘liq javob beradi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">O‘quvchi</th>
                  <th className="py-3 px-4">Sabablar</th>
                  <th className="py-3 px-4 text-right">O‘zl. %</th>
                  <th className="py-3 px-4 text-right">Ball</th>
                  <th className="py-3 px-4 text-center">Ogohlantirish</th>
                  <th className="py-3 px-4">Holati</th>
                  {canApproveExclusion && <th className="py-3 px-4 text-right">Rahbar qarori</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {warningList.map((st) => {
                  const reasons: string[] = [];
                  if (st.avgGradePercent < criteria.minGradePercent) reasons.push('O‘zlashtirish < 80%');
                  if (st.scores.total < criteria.oltinFondMin) reasons.push('Ball < 60');
                  if (st.hasDisciplinaryPenalty) reasons.push('Intizomiy jazo');
                  if (st.warningCount >= 2) reasons.push('2+ chorak ketma-ket ogohlantirish');

                  return (
                    <tr key={st.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <button
                          onClick={() => onSelectStudent(st.id)}
                          className="font-semibold text-[#101B32] hover:text-[#B8941F] cursor-pointer text-left"
                        >
                          {st.lastName} {st.firstName}
                        </button>
                        <p className="text-xs text-slate-500">
                          {st.course} · {st.group}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-xs text-red-700 font-medium">
                        {reasons.join(' · ') || 'Monitoring nazoratida'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num">{st.avgGradePercent}%</td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold">{st.scores.total}</td>
                      <td className="py-3 px-4 text-center font-mono-num font-bold text-amber-700">
                        {st.warningCount}
                      </td>
                      <td className="py-3 px-4 text-xs font-bold">
                        {st.monitoringStatus === 'chiqarilgan' ? (
                          <span className="text-red-700">Chiqarilgan</span>
                        ) : st.monitoringStatus === 'chiqarishga_tavsiya' ? (
                          <span className="inline-flex items-center gap-1 text-red-700">
                            <ShieldAlert className="w-3.5 h-3.5" />
                            Chiqarishga tavsiya
                          </span>
                        ) : (
                          <span className="text-amber-700">Ogohlantirish</span>
                        )}
                      </td>
                      {canApproveExclusion && (
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {st.monitoringStatus !== 'chiqarilgan' ? (
                              <button
                                onClick={() => setDecisionTarget({ student: st, action: 'chiqarildi' })}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100 cursor-pointer"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                                Chiqarish
                              </button>
                            ) : (
                              <button
                                onClick={() => setDecisionTarget({ student: st, action: 'faol' })}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                              >
                                <UserCheck className="w-3.5 h-3.5" />
                                Tiklash
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Reserve Review */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-[#101B32]">
            Zaxiradagi o‘quvchilar monitoringi ({reservePromotable.length})
          </h3>
          <p className="text-xs text-slate-500">
            Yangi sertifikat va natijalar qo‘shilganda 60 ballga yetgan zaxira o‘quvchilari avtomatik Oltin fondga o‘tkaziladi
          </p>
        </div>
        {reservePromotable.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Zaxirada o‘quvchilar yo‘q.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {reservePromotable.map((st) => (
              <div
                key={st.id}
                className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-slate-50"
              >
                <div>
                  <button
                    onClick={() => onSelectStudent(st.id)}
                    className="font-semibold text-sm text-[#101B32] hover:text-[#B8941F] cursor-pointer"
                  >
                    {st.lastName} {st.firstName}
                  </button>
                  <p className="text-xs text-slate-500">
                    {st.course} · {st.group} · O‘zlashtirish: {st.avgGradePercent}%
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold font-mono-num text-[#101B32]">
                    {st.scores.total} / 100 ball
                  </p>
                  <p className="text-xs text-amber-700 font-semibold">
                    Oltin fondga {Math.max(0, criteria.oltinFondMin - st.scores.total)} ball yetishmayapti
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Preserved Historical Quarter Records */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-[#101B32]">
            Saqlangan choraklar arxivi ({snapshots.length} ta yozuv)
          </h3>
          <p className="text-xs text-slate-500">
            Oldingi choraklar bo‘yicha o‘zgarmas tarixiy natijalar
          </p>
        </div>
        {snapshots.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Hali choraklik arxiv yozuvlari shakllantirilmagan.
          </div>
        ) : (
          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="py-3 px-4">Chorak</th>
                  <th className="py-3 px-4">O‘quvchi</th>
                  <th className="py-3 px-4">Kurs · Guruh</th>
                  <th className="py-3 px-4 text-right">O‘zl. %</th>
                  <th className="py-3 px-4 text-right">Ball</th>
                  <th className="py-3 px-4">Maqom</th>
                  <th className="py-3 px-4">Qaror</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {snapshots.map((sn) => (
                  <tr key={sn.id}>
                    <td className="py-2.5 px-4 text-xs font-semibold text-[#101B32]">{sn.quarter}</td>
                    <td className="py-2.5 px-4 font-medium">{sn.studentName}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">
                      {sn.course} · {sn.group}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono-num">{sn.avgGradePercent}%</td>
                    <td className="py-2.5 px-4 text-right font-mono-num font-bold">{sn.scores.total}</td>
                    <td className="py-2.5 px-4 text-xs font-semibold">{FUND_STATUS_LABELS[sn.fundStatus]}</td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{sn.monitoringDecision}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Exclusion Modal */}
      {decisionTarget && (
        <div className="fixed inset-0 z-50 bg-[#0A1120]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[#101B32] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                {decisionTarget.action === 'chiqarildi'
                  ? 'Fond tarkibidan chiqarishni tasdiqlash'
                  : 'O‘quvchi maqomini tiklash'}
              </h3>
              <button
                onClick={() => setDecisionTarget(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleExclusionConfirm} className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                O‘quvchi: <strong>{decisionTarget.student.lastName} {decisionTarget.student.firstName}</strong>
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Yakuniy qaror asosi / bayonnoma raqami *
                </label>
                <textarea
                  rows={3}
                  required
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Rahbar qarori asosini kiriting..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDecisionTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer ${
                    decisionTarget.action === 'chiqarildi' ? 'bg-red-600' : 'bg-emerald-600'
                  }`}
                >
                  Tasdiqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
