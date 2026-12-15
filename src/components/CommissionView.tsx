import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Download,
  Eye,
  FileCheck2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AuditLog,
  Certificate,
  CriteriaConfig,
  QuarterSnapshot,
  Student,
  UserAccount,
} from '../types';
import { formatUzDate, formatUzTimestamp, isCertificateExpired } from '../lib/dateUtils';
import { reviewCertificate } from '../lib/firestoreService';
import { exportReportToPdf } from '../lib/reportsExport';
import { CATEGORY_LABELS, FUND_STATUS_LABELS } from '../lib/scoring';
import { DocumentPreviewModal } from './DocumentPreviewModal';

interface CommissionViewProps {
  user: UserAccount;
  students: Student[];
  certificates: Certificate[];
  snapshots: QuarterSnapshot[];
  auditLogs: AuditLog[];
  criteria: CriteriaConfig;
  onSelectStudent: (id: string) => void;
  onRefresh: () => Promise<void>;
}

export const CommissionView: React.FC<CommissionViewProps> = ({
  user,
  students,
  certificates,
  snapshots,
  auditLogs,
  criteria,
  onSelectStudent,
  onRefresh,
}) => {
  const [tab, setTab] = useState<'pending' | 'reviewed' | 'history'>('pending');
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);
  const [rejectTarget, setRejectTarget] = useState<Certificate | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [pointsOverride, setPointsOverride] = useState<Record<string, number>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const canReview = user.role === 'super_admin' || user.role === 'commission';

  const pendingCerts = useMemo(
    () => certificates.filter((c) => c.approvalStatus === 'pending'),
    [certificates]
  );

  const reviewedCerts = useMemo(
    () => certificates.filter((c) => c.approvalStatus !== 'pending'),
    [certificates]
  );

  const certAuditLogs = useMemo(
    () => auditLogs.filter((l) => l.targetType === 'certificate'),
    [auditLogs]
  );

  const handleApprove = async (cert: Certificate) => {
    const stu = students.find((s) => s.id === cert.studentId);
    if (!stu) return;
    setBusyId(cert.id);
    setErrMsg(null);
    try {
      const pts = pointsOverride[cert.id] ?? cert.calculatedPoints;
      await reviewCertificate({
        cert,
        student: stu,
        allCertificates: certificates,
        decision: 'approved',
        adjustedPoints: pts,
        criteria,
        actor: user,
      });
      await onRefresh();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Tasdiqlashda xatolik.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;
    if (!rejectReason.trim()) {
      setErrMsg('Rad etish sababini yozish majburiy.');
      return;
    }
    const stu = students.find((s) => s.id === rejectTarget.studentId);
    if (!stu) return;
    setBusyId(rejectTarget.id);
    setErrMsg(null);
    try {
      await reviewCertificate({
        cert: rejectTarget,
        student: stu,
        allCertificates: certificates,
        decision: 'rejected',
        rejectionReason: rejectReason.trim(),
        criteria,
        actor: user,
      });
      await onRefresh();
      setRejectTarget(null);
      setRejectReason('');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Rad etishda xatolik.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setTab('pending')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'pending'
                ? 'bg-[#101B32] text-[#D4AF37]'
                : 'bg-slate-100 text-slate-600 hover:text-[#101B32]'
            }`}
          >
            Tekshiruv kutilmoqda ({pendingCerts.length})
          </button>
          <button
            onClick={() => setTab('reviewed')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'reviewed'
                ? 'bg-[#101B32] text-[#D4AF37]'
                : 'bg-slate-100 text-slate-600 hover:text-[#101B32]'
            }`}
          >
            Ko‘rib chiqilganlar ({reviewedCerts.length})
          </button>
          <button
            onClick={() => setTab('history')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
              tab === 'history'
                ? 'bg-[#101B32] text-[#D4AF37]'
                : 'bg-slate-100 text-slate-600 hover:text-[#101B32]'
            }`}
          >
            Komissiya harakatlari tarixi ({certAuditLogs.length})
          </button>
        </div>

        <button
          onClick={() =>
            exportReportToPdf('commission_summary', students, certificates, snapshots, undefined, criteria.activeQuarter)
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101B32] text-white text-xs font-semibold hover:bg-[#182745] cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
          Yakuniy komissiya hisoboti (PDF)
        </button>
      </div>

      {errMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
          {errMsg}
        </div>
      )}

      {tab === 'pending' && (
        <div className="space-y-4">
          {pendingCerts.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center">
              <FileCheck2 className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
              <p className="text-base font-bold text-[#101B32]">
                Barcha yuklangan hujjatlar ko‘rib chiqilgan
              </p>
              <p className="text-sm text-slate-500 mt-1">
                Hozirda tekshiruv kutayotgan yangi sertifikat yoki diplomlar mavjud emas.
              </p>
            </div>
          ) : (
            pendingCerts.map((cert) => {
              const stu = students.find((s) => s.id === cert.studentId);
              const expired = isCertificateExpired(cert.expiryDate);
              const currentPts = pointsOverride[cert.id] ?? cert.calculatedPoints;

              return (
                <div
                  key={cert.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                >
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                        <Clock className="w-3.5 h-3.5" />
                        Tekshiruv kutilmoqda
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{CATEGORY_LABELS[cert.category]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatUzDate(cert.issueDate)}</span>
                      {expired && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-red-600 font-bold">Muddati tugagan</span>
                        </>
                      )}
                    </div>

                    <h4 className="text-base font-bold text-[#101B32]">{cert.title}</h4>
                    <p className="text-xs text-slate-600">
                      Tashkilot: <strong>{cert.issuer}</strong> · Daraja: {cert.subType} — {cert.levelOrGrade}
                    </p>

                    {stu && (
                      <div className="pt-1 flex flex-wrap items-center gap-3 text-xs">
                        <button
                          onClick={() => onSelectStudent(stu.id)}
                          className="font-semibold text-[#101B32] underline hover:text-[#B8941F] cursor-pointer"
                        >
                          {stu.lastName} {stu.firstName} ({stu.course} · {stu.group})
                        </button>
                        <span className="text-slate-500">
                          Joriy umumiy ball:{' '}
                          <strong className="font-mono-num text-[#101B32]">
                            {stu.scores.total} ball
                          </strong>{' '}
                          ({FUND_STATUS_LABELS[stu.fundStatus]})
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 shrink-0">
                    <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5">
                      <span className="text-xs text-slate-600">Ball:</span>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        disabled={!canReview}
                        value={currentPts}
                        onChange={(e) =>
                          setPointsOverride((prev) => ({
                            ...prev,
                            [cert.id]: Number(e.target.value),
                          }))
                        }
                        className="w-14 text-right font-mono-num font-bold text-sm text-[#101B32] bg-transparent focus:outline-none"
                      />
                    </div>

                    <button
                      onClick={() => setPreviewCert(cert)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#101B32] hover:bg-slate-50 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Hujjatni ko‘rish
                    </button>

                    {stu && (
                      <button
                        onClick={() =>
                          exportReportToPdf('student_sheet', students, certificates, snapshots, stu.id, criteria.activeQuarter)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                        title="Baholash varaqasi PDF"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Varaqa
                      </button>
                    )}

                    {canReview && (
                      <>
                        <button
                          onClick={() => {
                            setErrMsg(null);
                            setRejectTarget(cert);
                            setRejectReason('');
                          }}
                          disabled={busyId === cert.id}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-50 text-red-700 border border-red-200 text-xs font-semibold hover:bg-red-100 disabled:opacity-60 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Rad etish
                        </button>
                        <button
                          onClick={() => handleApprove(cert)}
                          disabled={busyId === cert.id}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {busyId === cert.id ? 'Saqlanmoqda...' : 'Tasdiqlash'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'reviewed' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">O‘quvchi</th>
                  <th className="py-3 px-4">Hujjat</th>
                  <th className="py-3 px-4 text-right">Ball</th>
                  <th className="py-3 px-4">Qaror</th>
                  <th className="py-3 px-4">Tekshiruvchi · Sana</th>
                  <th className="py-3 px-4 text-right">Ko‘rish</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {reviewedCerts.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-semibold text-[#101B32]">{c.studentName}</td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#101B32]">{c.title}</div>
                      {c.rejectionReason && (
                        <div className="text-xs text-red-600">Sabab: {c.rejectionReason}</div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold">{c.calculatedPoints}</td>
                    <td className="py-3 px-4 text-xs font-bold">
                      <span className={c.approvalStatus === 'approved' ? 'text-emerald-700' : 'text-red-700'}>
                        {c.approvalStatus === 'approved' ? 'Tasdiqlangan' : 'Rad etilgan'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600">
                      {c.reviewedBy || '—'} · {formatUzDate(c.reviewedAt)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => setPreviewCert(c)}
                        className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'history' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {certAuditLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Komissiya harakatlari tarixi hali bo‘sh.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Vaqt</th>
                    <th className="py-3 px-4">Harakat</th>
                    <th className="py-3 px-4">Hujjat</th>
                    <th className="py-3 px-4">Tafsilotlar</th>
                    <th className="py-3 px-4">Mas’ul shaxs</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {certAuditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-4 text-xs font-mono-num text-slate-500 whitespace-nowrap">
                        {formatUzTimestamp(log.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-[#101B32]">{log.action}</td>
                      <td className="py-3 px-4 font-medium text-[#101B32]">{log.targetName}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {log.details}
                        {log.reason && <div className="text-red-600">Sabab: {log.reason}</div>}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">{log.actorName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 bg-[#0A1120]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[#101B32] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">Hujjatni rad etish</h3>
              <button
                onClick={() => setRejectTarget(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleRejectSubmit} className="p-6 space-y-4">
              <p className="text-xs text-slate-600">
                <strong>{rejectTarget.studentName}</strong> — {rejectTarget.title}
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Rad etish sababi (majburiy) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Masalan: Hujjat sifati past, muddati tugagan yoki muhr mavjud emas..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={busyId === rejectTarget.id}
                  className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                >
                  Rad etishni tasdiqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DocumentPreviewModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
        canViewFile={true}
      />
    </div>
  );
};
