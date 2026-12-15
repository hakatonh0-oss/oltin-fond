import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  Download,
  Edit3,
  FileText,
  Plus,
  Search,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type {
  Certificate,
  CriteriaConfig,
  CuratorRecommendation,
  DisciplineStatus,
  Student,
  UserAccount,
} from '../types';
import { formatUzDate } from '../lib/dateUtils';
import { processAvatarImage } from '../lib/fileUtils';
import { createOrUpdateStudent, archiveStudent } from '../lib/firestoreService';
import { downloadWordImportTemplate, parseStudentsWord } from '../lib/reportsExport';
import {
  DISCIPLINE_LABELS,
  FUND_STATUS_LABELS,
  RECOMMENDATION_LABELS,
} from '../lib/scoring';
import { StudentAvatar } from './Avatar';

interface StudentsViewProps {
  user: UserAccount;
  students: Student[];
  certificates: Certificate[];
  criteria: CriteriaConfig;
  onSelectStudent: (id: string) => void;
  onRefresh: () => Promise<void>;
}

interface StudentFormState {
  id?: string;
  studentCode: string;
  lastName: string;
  firstName: string;
  middleName: string;
  birthDate: string;
  course: string;
  group: string;
  curatorName: string;
  avgGradePercent: number;
  disciplineStatus: DisciplineStatus;
  hasDisciplinaryPenalty: boolean;
  curatorRecommendation: CuratorRecommendation;
  curatorRecommendationText: string;
  psychologistConclusion: string;
  photoUrl: string;
  warningCount: number;
  monitoringStatus: Student['monitoringStatus'];
  archived: boolean;
  isDemo: boolean;
}

const EMPTY_FORM = (user: UserAccount): StudentFormState => ({
  studentCode: `AL-2026-${Math.floor(100 + Math.random() * 899)}`,
  lastName: '',
  firstName: '',
  middleName: '',
  birthDate: '2009-05-15',
  course: user.assignedCourse || '1-kurs',
  group: user.assignedGroup || 'AT-101',
  curatorName: user.role === 'curator' ? user.displayName : '',
  avgGradePercent: 88,
  disciplineStatus: 'namunali',
  hasDisciplinaryPenalty: false,
  curatorRecommendation: 'ijobiy',
  curatorRecommendationText: '',
  psychologistConclusion: '',
  photoUrl: '',
  warningCount: 0,
  monitoringStatus: 'faol',
  archived: false,
  isDemo: false,
});

export const StudentsView: React.FC<StudentsViewProps> = ({
  user,
  students,
  certificates,
  criteria,
  onSelectStudent,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [showArchived, setShowArchived] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<StudentFormState>(() => EMPTY_FORM(user));
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const wordInputRef = useRef<HTMLInputElement>(null);

  const canEdit =
    user.role === 'super_admin' || user.role === 'curator';

  const groups = useMemo(() => {
    const filteredByCourse =
      courseFilter === 'ALL'
        ? students
        : students.filter((s) => s.course === courseFilter);
    return Array.from(new Set(filteredByCourse.map((s) => s.group))).sort();
  }, [students, courseFilter]);

  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      if (!showArchived && s.archived) return false;
      if (showArchived && !s.archived) return false;
      if (courseFilter !== 'ALL' && s.course !== courseFilter) return false;
      if (groupFilter !== 'ALL' && s.group !== groupFilter) return false;
      if (!q) return true;
      const full = `${s.lastName} ${s.firstName} ${s.middleName} ${s.studentCode} ${s.group}`.toLowerCase();
      return full.includes(q);
    });
  }, [students, showArchived, courseFilter, groupFilter, search]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM(user));
    setErrorMsg(null);
    setModalOpen(true);
  };

  const openEditModal = (st: Student, e: React.MouseEvent) => {
    e.stopPropagation();
    setForm({
      id: st.id,
      studentCode: st.studentCode,
      lastName: st.lastName,
      firstName: st.firstName,
      middleName: st.middleName,
      birthDate: st.birthDate,
      course: st.course,
      group: st.group,
      curatorName: st.curatorName,
      avgGradePercent: st.avgGradePercent,
      disciplineStatus: st.disciplineStatus,
      hasDisciplinaryPenalty: st.hasDisciplinaryPenalty,
      curatorRecommendation: st.curatorRecommendation,
      curatorRecommendationText: st.curatorRecommendationText || '',
      psychologistConclusion: st.psychologistConclusion || '',
      photoUrl: st.photoUrl || '',
      warningCount: st.warningCount,
      monitoringStatus: st.monitoringStatus,
      archived: st.archived,
      isDemo: st.isDemo,
    });
    setErrorMsg(null);
    setModalOpen(true);
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await processAvatarImage(file);
      setForm((prev) => ({ ...prev, photoUrl: dataUrl }));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Rasm yuklashda xatolik.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!form.lastName.trim() || !form.firstName.trim()) {
      setErrorMsg('Familiya va ism kiritilishi shart.');
      return;
    }
    setSaving(true);
    try {
      const existingCerts = form.id
        ? certificates.filter((c) => c.studentId === form.id)
        : [];
      await createOrUpdateStudent(
        {
          ...form,
          quarter: criteria.activeQuarter,
        },
        existingCerts,
        criteria,
        user
      );
      await onRefresh();
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Saqlashda xatolik yuz berdi.');
    } finally {
      setSaving(false);
    }
  };

  const handleWordImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportStatus('Word (.docx) fayl o‘qilmoqda...');
    try {
      const buffer = await file.arrayBuffer();
      const parsed = await parseStudentsWord(buffer);
      if (parsed.length === 0) {
        setImportStatus('Word hujjatida mos o‘quvchi jadvali yoki qatorlari topilmadi.');
        return;
      }
      let imported = 0;
      for (const row of parsed) {
        await createOrUpdateStudent(
          {
            ...row,
            hasDisciplinaryPenalty: false,
            curatorRecommendationText: 'Word (.docx) import orqali kiritildi.',
            photoUrl: '',
            quarter: criteria.activeQuarter,
            warningCount: 0,
            monitoringStatus: 'faol',
            archived: false,
            isDemo: false,
          },
          [],
          criteria,
          user
        );
        imported++;
      }
      await onRefresh();
      setImportStatus(`${imported} nafar o‘quvchi Word fayldan muvaffaqiyatli import qilindi.`);
    } catch (err) {
      setImportStatus(err instanceof Error ? err.message : 'Word importida xatolik yuz berdi.');
    } finally {
      if (wordInputRef.current) wordInputRef.current.value = '';
    }
  };

  const handleArchiveToggle = async (st: Student, e: React.MouseEvent) => {
    e.stopPropagation();
    await archiveStudent(st, !st.archived, user);
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[240px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="F.I.Sh., ID yoki guruh bo‘yicha qidirish..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#101B32]"
            />
          </div>

          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setGroupFilter('ALL');
            }}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#101B32]"
          >
            <option value="ALL">Barcha kurslar</option>
            <option value="1-kurs">1-kurs</option>
            <option value="2-kurs">2-kurs</option>
          </select>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm bg-white focus:outline-none focus:border-[#101B32]"
          >
            <option value="ALL">Barcha guruhlar</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          {user.role === 'super_admin' && (
            <button
              onClick={() => setShowArchived((v) => !v)}
              className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                showArchived
                  ? 'bg-[#101B32] text-white border-[#101B32]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {showArchived ? 'Arxivlanganlar' : 'Faol o‘quvchilar'}
            </button>
          )}
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              onClick={() => downloadWordImportTemplate()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Word namuna (.docx)
            </button>
            <input
              ref={wordInputRef}
              type="file"
              accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleWordImport}
              className="hidden"
            />
            <button
              onClick={() => wordInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-[#D4AF37]/60 bg-[#D4AF37]/10 text-xs font-semibold text-[#101B32] hover:bg-[#D4AF37]/20 cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-[#B8941F]" />
              Word import (.docx)
            </button>
            <button
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#101B32] text-white text-xs font-semibold hover:bg-[#182745] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4 text-[#D4AF37]" />
              O‘quvchi qo‘shish
            </button>
          </div>
        )}
      </div>

      {importStatus && (
        <div className="bg-white border border-[#D4AF37]/50 rounded-xl px-4 py-3 flex items-center justify-between text-sm text-[#101B32]">
          <span>{importStatus}</span>
          <button onClick={() => setImportStatus(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Students Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filteredStudents.length === 0 ? (
          <div className="p-12 text-center">
            <UserPlus className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-base font-semibold text-[#101B32]">
              Mezonlarga mos o‘quvchilar topilmadi
            </p>
            <p className="text-sm text-slate-500 mt-1">
              Qidiruv so‘zini o‘zgartiring yoki yangi o‘quvchi qo‘shing.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">O‘quvchi</th>
                  <th className="py-3.5 px-4">ID · Tug‘ilgan sana</th>
                  <th className="py-3.5 px-4">Kurs · Guruh</th>
                  <th className="py-3.5 px-4 text-right">O‘zlashtirish</th>
                  <th className="py-3.5 px-4 text-right">Umumiy ball</th>
                  <th className="py-3.5 px-4">Kirish shartlari</th>
                  <th className="py-3.5 px-4">Maqomi</th>
                  {canEdit && <th className="py-3.5 px-4 text-right">Amallar</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredStudents.map((st) => (
                  <tr
                    key={st.id}
                    onClick={() => onSelectStudent(st.id)}
                    className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <StudentAvatar
                          src={st.photoUrl}
                          firstName={st.firstName}
                          lastName={st.lastName}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="font-semibold text-[#101B32] truncate">
                            {st.lastName} {st.firstName} {st.middleName}
                          </p>
                          <p className="text-xs text-slate-500 truncate">
                            Rahbar: {st.curatorName || '—'}
                            {st.isDemo ? ' · Namuna' : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <div className="font-mono-num font-medium text-[#101B32]">{st.studentCode}</div>
                      <div>{formatUzDate(st.birthDate)}</div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-700">
                      <span className="font-medium">{st.course}</span> · {st.group}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-semibold text-[#101B32]">
                      {st.avgGradePercent}%
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[#101B32]">
                      {st.scores.total} / 100
                    </td>
                    <td className="py-3.5 px-4 text-xs">
                      <span
                        className={
                          st.eligibility.allPassed
                            ? 'text-emerald-700 font-medium'
                            : 'text-red-700 font-medium'
                        }
                      >
                        {st.eligibility.allPassed ? 'Bajarildi (3/3)' : 'Bajarilmadi'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-bold">
                      <span
                        className={
                          st.fundStatus === 'OLTIN_FOND'
                            ? 'text-[#B8941F]'
                            : st.fundStatus === 'ZAXIRA'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }
                      >
                        {FUND_STATUS_LABELS[st.fundStatus]}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={(e) => openEditModal(st, e)}
                            className="p-2 rounded-lg text-slate-500 hover:text-[#101B32] hover:bg-slate-100 cursor-pointer"
                            title="Tahrirlash"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          {user.role === 'super_admin' && (
                            <button
                              onClick={(e) => handleArchiveToggle(st, e)}
                              className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                              title={st.archived ? 'Tiklash' : 'Arxivlash'}
                            >
                              {st.archived ? (
                                <ArchiveRestore className="w-4 h-4" />
                              ) : (
                                <Archive className="w-4 h-4" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-[#0A1120]/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 bg-[#101B32] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">
                {form.id ? 'O‘quvchi ma’lumotlarini tahrirlash' : 'Yangi o‘quvchi qo‘shish'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
              {errorMsg && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
                  {errorMsg}
                </div>
              )}

              {/* Photo + Code */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-4 border-b border-slate-100">
                <StudentAvatar
                  src={form.photoUrl}
                  firstName={form.firstName || 'O'}
                  lastName={form.lastName || 'F'}
                  size="lg"
                />
                <div className="flex-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    O‘quvchining rasmi (JPG, PNG)
                  </label>
                  <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#101B32] hover:bg-slate-50 cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    Rasm yuklash
                    <input
                      type="file"
                      accept="image/jpeg,image/jpg,image/png"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                <div className="sm:w-48">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    O‘quvchi ID raqami *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.studentCode}
                    onChange={(e) => setForm({ ...form, studentCode: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Familiyasi *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.lastName}
                    onChange={(e) => setForm({ ...form, lastName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Ismi *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.firstName}
                    onChange={(e) => setForm({ ...form, firstName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Otasining ismi
                  </label>
                  <input
                    type="text"
                    value={form.middleName}
                    onChange={(e) => setForm({ ...form, middleName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tug‘ilgan sanasi
                  </label>
                  <input
                    type="date"
                    value={form.birthDate}
                    onChange={(e) => setForm({ ...form, birthDate: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kursi *
                  </label>
                  <select
                    value={form.course}
                    onChange={(e) => setForm({ ...form, course: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    <option value="1-kurs">1-kurs</option>
                    <option value="2-kurs">2-kurs</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guruhi *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.group}
                    onChange={(e) => setForm({ ...form, group: e.target.value })}
                    placeholder="Masalan: AT-101"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    O‘rtacha o‘zlashtirish (%) *
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.1}
                    required
                    value={form.avgGradePercent}
                    onChange={(e) =>
                      setForm({ ...form, avgGradePercent: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kurs rahbari
                  </label>
                  <input
                    type="text"
                    value={form.curatorName}
                    onChange={(e) => setForm({ ...form, curatorName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Intizomiy holati
                  </label>
                  <select
                    value={form.disciplineStatus}
                    onChange={(e) => {
                      const val = e.target.value as DisciplineStatus;
                      setForm({
                        ...form,
                        disciplineStatus: val,
                        hasDisciplinaryPenalty: val === 'intizomiy_jazo',
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {Object.entries(DISCIPLINE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kurs rahbari tavsifnomasi
                  </label>
                  <select
                    value={form.curatorRecommendation}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        curatorRecommendation: e.target.value as CuratorRecommendation,
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                  >
                    {Object.entries(RECOMMENDATION_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kurs rahbari tavsifnomasi (batafsil matn)
                </label>
                <textarea
                  rows={2}
                  value={form.curatorRecommendationText}
                  onChange={(e) =>
                    setForm({ ...form, curatorRecommendationText: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Psixolog xulosasi
                </label>
                <textarea
                  rows={2}
                  value={form.psychologistConclusion}
                  onChange={(e) =>
                    setForm({ ...form, psychologistConclusion: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-[#101B32] text-white text-xs font-semibold hover:bg-[#182745] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Saqlanmoqda...' : 'Saqlash'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
