import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Eye,
  FilePlus2,
  SlidersHorizontal,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  Certificate,
  CertificateCategory,
  CriteriaConfig,
  QuarterSnapshot,
  Student,
  UserAccount,
} from '../types';
import { formatUzDate, isCertificateExpired } from '../lib/dateUtils';
import { processCertificateFile } from '../lib/fileUtils';
import {
  createOrUpdateStudent,
  deleteCertificateAndFile,
  uploadCertificateWithFile,
} from '../lib/firestoreService';
import { exportReportToPdf } from '../lib/reportsExport';
import {
  calculateCertificatePoints,
  CATEGORY_LABELS,
  DISCIPLINE_LABELS,
  FUND_STATUS_LABELS,
  RECOMMENDATION_LABELS,
  RUBRIC_OPTIONS,
  sortStudentsForRanking,
} from '../lib/scoring';
import { StudentAvatar } from './Avatar';
import { DocumentPreviewModal } from './DocumentPreviewModal';

interface StudentProfileViewProps {
  student: Student;
  allStudents: Student[];
  certificates: Certificate[];
  snapshots: QuarterSnapshot[];
  criteria: CriteriaConfig;
  user: UserAccount;
  onBack: () => void;
  onRefresh: () => Promise<void>;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  student,
  allStudents,
  certificates,
  snapshots,
  criteria,
  user,
  onBack,
  onRefresh,
}) => {
  const [uploadOpen, setUploadOpen] = useState(false);
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);
  const [overrideOpen, setOverrideOpen] = useState(false);

  // Upload cert form state
  const [category, setCategory] = useState<CertificateCategory>('olympiad');
  const [subType, setSubType] = useState(RUBRIC_OPTIONS.olympiad[0].subType);
  const [levelOrGrade, setLevelOrGrade] = useState(RUBRIC_OPTIONS.olympiad[0].levelOrGrade);
  const [title, setTitle] = useState('');
  const [issuer, setIssuer] = useState('');
  const [issueDate, setIssueDate] = useState(new Date().toISOString().slice(0, 10));
  const [expiryDate, setExpiryDate] = useState('');
  const [uploadedFile, setUploadedFile] = useState<{
    dataUrl: string;
    mimeType: 'application/pdf' | 'image/jpeg' | 'image/jpg' | 'image/png';
    fileName: string;
    fileSize: number;
  } | null>(null);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Manual override state
  const [adjValue, setAdjValue] = useState<number>(student.scores.manualAdjustment ?? 0);
  const [adjReason, setAdjReason] = useState<string>(student.scores.manualAdjustmentReason ?? '');

  const studentCerts = useMemo(
    () => certificates.filter((c) => c.studentId === student.id),
    [certificates, student.id]
  );

  const studentHistory = useMemo(
    () => snapshots.filter((s) => s.studentId === student.id),
    [snapshots, student.id]
  );

  const rankPosition = useMemo(() => {
    const ranked = sortStudentsForRanking(allStudents);
    const idx = ranked.findIndex((s) => s.id === student.id);
    return idx >= 0 ? idx + 1 : null;
  }, [allStudents, student.id]);

  const canUpload =
    user.role === 'super_admin' || user.role === 'commission' || user.role === 'curator';
  const canDelete = user.role === 'super_admin';
  const canViewFile = user.role !== 'observer' && user.role !== 'pending';
  const canManualAdjust = user.role === 'super_admin' || user.role === 'commission';

  const handleCategoryChange = (cat: CertificateCategory) => {
    setCategory(cat);
    const first = RUBRIC_OPTIONS[cat][0];
    setSubType(first.subType);
    setLevelOrGrade(first.levelOrGrade);
  };

  const availableSubTypes = useMemo(
    () => Array.from(new Set(RUBRIC_OPTIONS[category].map((o) => o.subType))),
    [category]
  );

  const availableLevels = useMemo(
    () => RUBRIC_OPTIONS[category].filter((o) => o.subType === subType),
    [category, subType]
  );

  const expectedPoints = calculateCertificatePoints(category, subType, levelOrGrade);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormErr(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const processed = await processCertificateFile(file);
      setUploadedFile(processed);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Faylni qayta ishlashda xatolik.');
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    if (!title.trim() || !issuer.trim()) {
      setFormErr('Hujjat nomi va bergan tashkilot majburiy.');
      return;
    }
    setSubmitting(true);
    try {
      await uploadCertificateWithFile({
        student,
        existingCertificates: studentCerts,
        title,
        category,
        subType,
        levelOrGrade,
        issuer,
        issueDate,
        expiryDate,
        file: uploadedFile || undefined,
        criteria,
        actor: user,
      });
      await onRefresh();
      setUploadOpen(false);
      setTitle('');
      setIssuer('');
      setExpiryDate('');
      setUploadedFile(null);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Hujjatni saqlashda xatolik.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleManualOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjReason.trim()) {
      setFormErr('Qo‘lda ball o‘zgartirish uchun asosli sabab kiritish shart.');
      return;
    }
    setSubmitting(true);
    try {
      await createOrUpdateStudent(
        student,
        studentCerts,
        criteria,
        user,
        { adjustment: adjValue, reason: adjReason.trim() }
      );
      await onRefresh();
      setOverrideOpen(false);
    } catch (err) {
      setFormErr(err instanceof Error ? err.message : 'Saqlashda xatolik.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteCert = async (cert: Certificate) => {
    await deleteCertificateAndFile({
      cert,
      student,
      allCertificates: certificates,
      criteria,
      actor: user,
    });
    await onRefresh();
  };

  const criteriaRows = [
    { label: '1. O‘zlashtirish darajasi', score: student.scores.academic, max: criteria.academicMax },
    { label: '2. Fan olimpiadalari', score: student.scores.olympiad, max: criteria.olympiadMax },
    { label: '3. Milliy va xalqaro fan sertifikatlari', score: student.scores.subjectCert, max: criteria.subjectCertMax },
    { label: '4. Axborot texnologiyalari sertifikatlari', score: student.scores.itCert, max: criteria.itCertMax },
    { label: '5. Sportdagi yutuqlar', score: student.scores.sport, max: criteria.sportMax },
    { label: '6. Ijodiy faoliyat', score: student.scores.creative, max: criteria.creativeMax },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          onClick={onBack}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#101B32] hover:bg-slate-50 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Ro‘yxatga qaytish
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() =>
              exportReportToPdf('student_sheet', allStudents, certificates, snapshots, student.id, criteria.activeQuarter)
            }
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#101B32] hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Baholash varaqasi (PDF)
          </button>
          {canManualAdjust && (
            <button
              onClick={() => {
                setFormErr(null);
                setOverrideOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-[#101B32] hover:bg-slate-50 cursor-pointer"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Ballni tuzatish
            </button>
          )}
          {canUpload && (
            <button
              onClick={() => {
                setFormErr(null);
                setUploadOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101B32] text-white text-xs font-semibold hover:bg-[#182745] cursor-pointer"
            >
              <FilePlus2 className="w-3.5 h-3.5 text-[#D4AF37]" />
              Sertifikat / Yutuq yuklash
            </button>
          )}
        </div>
      </div>

      {/* Header Profile Card */}
      <div className="bg-white border border-slate-200 rounded-2xl p-6 grid lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 flex flex-col sm:flex-row sm:items-center gap-5">
          <StudentAvatar
            src={student.photoUrl}
            firstName={student.firstName}
            lastName={student.lastName}
            size="xl"
          />
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
              <span className="font-mono-num font-semibold text-[#101B32]">{student.studentCode}</span>
              <span aria-hidden="true">·</span>
              <span>{student.course}</span>
              <span aria-hidden="true">·</span>
              <span>{student.group}</span>
              <span aria-hidden="true">·</span>
              <span>Tug‘ilgan sana: {formatUzDate(student.birthDate)}</span>
            </div>
            <h2 className="text-2xl font-bold text-[#101B32]">
              {student.lastName} {student.firstName} {student.middleName}
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Kurs rahbari: <span className="font-medium text-[#101B32]">{student.curatorName || '—'}</span> · Intizom: {DISCIPLINE_LABELS[student.disciplineStatus]}
            </p>
            <p className="text-xs text-slate-500 mt-2">
              {student.psychologistConclusion || 'Psixolog xulosasi kiritilmagan.'}
            </p>
          </div>
        </div>

        <div className="lg:col-span-5 grid grid-cols-3 gap-3 bg-[#101B32] text-white rounded-xl p-4">
          <div>
            <p className="text-[11px] text-slate-300">Umumiy ball</p>
            <p className="text-2xl font-bold text-[#D4AF37] font-mono-num mt-0.5">
              {student.scores.total}
            </p>
            <p className="text-[11px] text-slate-400">100 balldan</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-300">Reyting o‘rni</p>
            <p className="text-2xl font-bold text-white font-mono-num mt-0.5">
              {rankPosition ? `#${rankPosition}` : '—'}
            </p>
            <p className="text-[11px] text-slate-400">Umumiy ro‘yxat</p>
          </div>
          <div>
            <p className="text-[11px] text-slate-300">Maqomi</p>
            <p className="text-sm font-bold text-[#D4AF37] mt-1.5">
              {FUND_STATUS_LABELS[student.fundStatus]}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {student.approvedCertCount} tasdiqlangan
            </p>
          </div>
        </div>
      </div>

      {/* Entry Conditions + 6 Criteria Breakdown */}
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div>
            <h3 className="text-base font-bold text-[#101B32]">
              Majburiy kirish shartlari (3 ta talab)
            </h3>
            <p className="text-xs text-slate-500">
              Ushbu shartlardan biri bajarilmasa, o‘quvchi Oltin fondga qabul qilinmaydi
            </p>
          </div>

          <div className="space-y-3">
            {[
              {
                title: '1. O‘rtacha o‘zlashtirish ≥ 80%',
                detail: `Joriy natija: ${student.avgGradePercent}%`,
                passed: student.eligibility.academicPassed,
              },
              {
                title: '2. Intizomiy jazo va huquqbuzarlik yo‘q',
                detail: `Holati: ${DISCIPLINE_LABELS[student.disciplineStatus]}`,
                passed: student.eligibility.disciplinePassed,
              },
              {
                title: '3. Kurs rahbarining ijobiy tavsifnomasi',
                detail: `Holati: ${RECOMMENDATION_LABELS[student.curatorRecommendation]}`,
                passed: student.eligibility.recommendationPassed,
              },
            ].map((gate) => (
              <div
                key={gate.title}
                className="flex items-start justify-between gap-3 p-3.5 rounded-xl border border-slate-200 bg-slate-50/70"
              >
                <div>
                  <p className="text-sm font-semibold text-[#101B32]">{gate.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{gate.detail}</p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                    gate.passed ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {gate.passed ? (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      Bajarildi
                    </>
                  ) : (
                    <>
                      <XCircle className="w-4 h-4" />
                      Bajarilmadi
                    </>
                  )}
                </span>
              </div>
            ))}
          </div>

          {student.curatorRecommendationText && (
            <div className="pt-3 border-t border-slate-100">
              <p className="text-xs font-semibold text-slate-700 mb-1">
                Kurs rahbari tavsifnomasi matni:
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {student.curatorRecommendationText}
              </p>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-[#101B32]">
                Oltita mezon bo‘yicha ballar (100 ballik tizim)
              </h3>
              <p className="text-xs text-slate-500">
                Faqat komissiya tasdiqlagan va muddati tugamagan hujjatlar inobatga olinadi
              </p>
            </div>
            <span className="text-lg font-bold font-mono-num text-[#101B32]">
              {student.scores.total} / 100
            </span>
          </div>

          <div className="space-y-3.5">
            {criteriaRows.map((c) => {
              const pct = Math.min(100, Math.round((c.score / (c.max || 1)) * 100));
              return (
                <div key={c.label}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-slate-700">{c.label}</span>
                    <span className="font-mono-num font-bold text-[#101B32]">
                      {c.score} / {c.max} ball
                    </span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#101B32] to-[#D4AF37]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {student.scores.manualAdjustment !== undefined && student.scores.manualAdjustment !== 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              <strong>Qo‘lda tuzatish:</strong>{' '}
              {student.scores.manualAdjustment > 0 ? '+' : ''}
              {student.scores.manualAdjustment} ball · Sabab: {student.scores.manualAdjustmentReason} · Mas’ul: {student.scores.manualAdjustedBy}
            </div>
          )}
        </div>
      </div>

      {/* Certificates List */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#101B32]">
              O‘quvchining barcha sertifikat va yutuqlari ({studentCerts.length})
            </h3>
            <p className="text-xs text-slate-500">
              Olimpiada diplomlari, fan, IT, sport va ijodiy yutuqlar
            </p>
          </div>
        </div>

        {studentCerts.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Hali sertifikat yoki diplom yuklanmagan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Hujjat nomi</th>
                  <th className="py-3 px-4">Turi · Darajasi</th>
                  <th className="py-3 px-4">Berilgan tashkilot</th>
                  <th className="py-3 px-4">Sana · Muddati</th>
                  <th className="py-3 px-4 text-right">Ball</th>
                  <th className="py-3 px-4">Holati</th>
                  <th className="py-3 px-4 text-right">Fayl / Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {studentCerts.map((cert) => {
                  const expired = isCertificateExpired(cert.expiryDate);
                  return (
                    <tr key={cert.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-medium text-[#101B32]">
                        {cert.title}
                        {cert.rejectionReason && cert.approvalStatus === 'rejected' && (
                          <p className="text-xs text-red-600 font-normal mt-0.5">
                            Sabab: {cert.rejectionReason}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div className="font-semibold text-[#101B32]">{CATEGORY_LABELS[cert.category]}</div>
                        <div>{cert.subType} · {cert.levelOrGrade}</div>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">{cert.issuer}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <div>{formatUzDate(cert.issueDate)}</div>
                        <div className={expired ? 'text-red-600 font-semibold' : 'text-slate-400'}>
                          {cert.expiryDate
                            ? expired
                              ? `Muddati tugagan (${formatUzDate(cert.expiryDate)})`
                              : `Gacha: ${formatUzDate(cert.expiryDate)}`
                            : 'Muddatsiz'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono-num font-bold text-[#101B32]">
                        {expired ? 0 : cert.calculatedPoints}
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold">
                        <span
                          className={
                            cert.approvalStatus === 'approved'
                              ? 'text-emerald-700'
                              : cert.approvalStatus === 'rejected'
                              ? 'text-red-700'
                              : 'text-amber-700'
                          }
                        >
                          {cert.approvalStatus === 'approved'
                            ? 'Tasdiqlangan'
                            : cert.approvalStatus === 'rejected'
                            ? 'Rad etilgan'
                            : 'Tekshirilmoqda'}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setPreviewCert(cert)}
                            className="p-1.5 rounded-lg text-slate-600 hover:text-[#101B32] hover:bg-slate-100 cursor-pointer"
                            title="Ko‘rish va yuklab olish"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canDelete && (
                            <button
                              onClick={() => handleDeleteCert(cert)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                              title="O‘chirish (faqat super admin)"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Quarterly History */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h3 className="text-base font-bold text-[#101B32]">
            Choraklar bo‘yicha o‘zgarishlar tarixi ({studentHistory.length})
          </h3>
        </div>
        {studentHistory.length === 0 ? (
          <div className="p-8 text-center text-sm text-slate-500">
            Hali choraklik tarix yozuvlari saqlanmagan.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Chorak</th>
                  <th className="py-3 px-4 text-right">O‘zlashtirish</th>
                  <th className="py-3 px-4 text-right">Umumiy ball</th>
                  <th className="py-3 px-4">Maqomi</th>
                  <th className="py-3 px-4">Qaror</th>
                  <th className="py-3 px-4">Izoh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {studentHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="py-3 px-4 font-medium text-[#101B32]">{h.quarter}</td>
                    <td className="py-3 px-4 text-right font-mono-num">{h.avgGradePercent}%</td>
                    <td className="py-3 px-4 text-right font-mono-num font-bold">{h.scores.total}</td>
                    <td className="py-3 px-4 text-xs font-semibold">{FUND_STATUS_LABELS[h.fundStatus]}</td>
                    <td className="py-3 px-4 text-xs text-slate-700">{h.monitoringDecision}</td>
                    <td className="py-3 px-4 text-xs text-slate-500">{h.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Certificate Modal */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A1120]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[#101B32] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                Yangi hujjat / sertifikat yuklash — {student.lastName} {student.firstName}
              </h3>
              <button
                onClick={() => setUploadOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="p-6 overflow-y-auto space-y-4">
              {formErr && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  {formErr}
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hujjat toifasi *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => handleCategoryChange(e.target.value as CertificateCategory)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {Object.entries(CATEGORY_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bosqich / Turi *
                  </label>
                  <select
                    value={subType}
                    onChange={(e) => {
                      const st = e.target.value;
                      setSubType(st);
                      const firstLvl = RUBRIC_OPTIONS[category].find((o) => o.subType === st);
                      if (firstLvl) setLevelOrGrade(firstLvl.levelOrGrade);
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {availableSubTypes.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Darajasi / Natijasi *
                  </label>
                  <select
                    value={levelOrGrade}
                    onChange={(e) => setLevelOrGrade(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {availableLevels.map((lv) => (
                      <option key={lv.levelOrGrade} value={lv.levelOrGrade}>
                        {lv.levelOrGrade} ({lv.points} ball)
                      </option>
                    ))}
                  </select>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between">
                  <span className="text-xs text-slate-600">Mezon bo‘yicha ball:</span>
                  <span className="text-lg font-bold font-mono-num text-[#101B32]">
                    +{expectedPoints} ball
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Hujjat nomi *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: IELTS Academic 7.5 yoki Respublika matematika olimpiadasi"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Bergan tashkilot *
                  </label>
                  <input
                    type="text"
                    required
                    value={issuer}
                    onChange={(e) => setIssuer(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Berilgan sanasi *
                  </label>
                  <input
                    type="date"
                    required
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Amal qilish muddati
                  </label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Asoslovchi hujjat fayli (PDF, JPG, JPEG, PNG)
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handleFileChange}
                  className="w-full text-xs text-slate-600 file:mr-4 file:py-2 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-[#101B32] file:text-white hover:file:bg-[#182745]"
                />
                {uploadedFile && (
                  <p className="text-xs text-emerald-700 mt-1.5">
                    Tanlandi: {uploadedFile.fileName}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl bg-[#101B32] text-white text-xs font-semibold hover:bg-[#182745] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Yuklanmoqda...' : 'Komissiyaga yuborish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Score Override Modal */}
      {overrideOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A1120]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-md overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[#101B32] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">Ballni qo‘lda tuzatish</h3>
              <button
                onClick={() => setOverrideOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleManualOverride} className="p-6 space-y-4">
              {formErr && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {formErr}
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ball tuzatishi (-20 dan +20 gacha)
                </label>
                <input
                  type="number"
                  min={-20}
                  max={20}
                  value={adjValue}
                  onChange={(e) => setAdjValue(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  O‘zgartirish sababi (majburiy, tarixda saqlanadi) *
                </label>
                <textarea
                  rows={3}
                  required
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Komissiya bayonnomasi raqami va asos..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOverrideOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 rounded-xl bg-[#101B32] text-white text-xs font-semibold cursor-pointer"
                >
                  Saqlash
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DocumentPreviewModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
        canViewFile={canViewFile}
      />
    </div>
  );
};
