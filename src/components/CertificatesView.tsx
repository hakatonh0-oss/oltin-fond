import React, { useMemo, useState } from 'react';
import { Eye, FileCheck, Search, Trash2 } from 'lucide-react';
import type { Certificate, CriteriaConfig, Student, UserAccount } from '../types';
import { formatUzDate, isCertificateExpired } from '../lib/dateUtils';
import { deleteCertificateAndFile } from '../lib/firestoreService';
import { CATEGORY_LABELS } from '../lib/scoring';
import { DocumentPreviewModal } from './DocumentPreviewModal';

interface CertificatesViewProps {
  certificates: Certificate[];
  students: Student[];
  criteria: CriteriaConfig;
  user: UserAccount;
  onSelectStudent: (id: string) => void;
  onRefresh: () => Promise<void>;
}

type CertFilterKey =
  | 'all'
  | 'subject_cert'
  | 'it_cert'
  | 'olympiad'
  | 'sport'
  | 'creative'
  | 'expired'
  | 'pending'
  | 'approved'
  | 'rejected';

const FILTER_TABS: Array<{ key: CertFilterKey; label: string }> = [
  { key: 'all', label: 'Barchasi' },
  { key: 'subject_cert', label: 'Fan sertifikatlari' },
  { key: 'it_cert', label: 'IT sertifikatlari' },
  { key: 'olympiad', label: 'Olimpiada diplomlari' },
  { key: 'sport', label: 'Sport diplomlari' },
  { key: 'creative', label: 'Ijodiy yutuqlar' },
  { key: 'expired', label: 'Muddati tugaganlar' },
  { key: 'pending', label: 'Tekshirilmaganlar' },
  { key: 'approved', label: 'Tasdiqlanganlar' },
  { key: 'rejected', label: 'Rad etilganlar' },
];

export const CertificatesView: React.FC<CertificatesViewProps> = ({
  certificates,
  students,
  criteria,
  user,
  onSelectStudent,
  onRefresh,
}) => {
  const [filter, setFilter] = useState<CertFilterKey>('all');
  const [search, setSearch] = useState('');
  const [previewCert, setPreviewCert] = useState<Certificate | null>(null);

  const canDelete = user.role === 'super_admin';
  const canViewFile = user.role !== 'observer' && user.role !== 'pending';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return certificates.filter((c) => {
      if (filter === 'expired' && !isCertificateExpired(c.expiryDate)) return false;
      if (filter === 'pending' && c.approvalStatus !== 'pending') return false;
      if (filter === 'approved' && c.approvalStatus !== 'approved') return false;
      if (filter === 'rejected' && c.approvalStatus !== 'rejected') return false;
      if (
        ['subject_cert', 'it_cert', 'olympiad', 'sport', 'creative'].includes(filter) &&
        c.category !== filter
      ) {
        return false;
      }
      if (!q) return true;
      return `${c.title} ${c.studentName} ${c.issuer} ${c.studentGroup}`
        .toLowerCase()
        .includes(q);
    });
  }, [certificates, filter, search]);

  const handleDelete = async (cert: Certificate) => {
    const stu = students.find((s) => s.id === cert.studentId);
    await deleteCertificateAndFile({
      cert,
      student: stu,
      allCertificates: certificates,
      criteria,
      actor: user,
    });
    await onRefresh();
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="relative flex-1 min-w-[240px] max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Sertifikat nomi, o‘quvchi yoki tashkilot bo‘yicha qidirish..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#101B32]"
            />
          </div>
          <span className="text-xs text-slate-500 font-medium">
            Topildi: <strong className="font-mono-num text-[#101B32]">{filtered.length}</strong> ta hujjat
          </span>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTER_TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setFilter(t.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === t.key
                  ? 'bg-[#101B32] text-[#D4AF37]'
                  : 'bg-slate-100 text-slate-600 hover:text-[#101B32]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-12 text-center">
            <FileCheck className="w-10 h-10 text-slate-300 mx-auto mb-3" />
            <p className="text-base font-semibold text-[#101B32]">
              Tanlangan toifa bo‘yicha hujjatlar topilmadi
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3.5 px-4">O‘quvchi</th>
                  <th className="py-3.5 px-4">Sertifikat / Diplom nomi</th>
                  <th className="py-3.5 px-4">Toifa · Daraja</th>
                  <th className="py-3.5 px-4">Tashkilot</th>
                  <th className="py-3.5 px-4">Sana · Muddati</th>
                  <th className="py-3.5 px-4 text-right">Ball</th>
                  <th className="py-3.5 px-4">Holati</th>
                  <th className="py-3.5 px-4 text-right">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((cert) => {
                  const expired = isCertificateExpired(cert.expiryDate);
                  return (
                    <tr key={cert.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <button
                          onClick={() => onSelectStudent(cert.studentId)}
                          className="text-left font-semibold text-[#101B32] hover:text-[#B8941F] cursor-pointer"
                        >
                          {cert.studentName}
                        </button>
                        <p className="text-xs text-slate-500">
                          {cert.studentCourse} · {cert.studentGroup}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[#101B32]">
                        {cert.title}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div className="font-semibold text-[#101B32]">
                          {CATEGORY_LABELS[cert.category]}
                        </div>
                        <div>{cert.levelOrGrade}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">{cert.issuer}</td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div>{formatUzDate(cert.issueDate)}</div>
                        <div className={expired ? 'text-red-600 font-semibold' : 'text-slate-400'}>
                          {cert.expiryDate
                            ? expired
                              ? `Tugagan (${formatUzDate(cert.expiryDate)})`
                              : formatUzDate(cert.expiryDate)
                            : 'Muddatsiz'}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono-num font-bold text-[#101B32]">
                        {expired ? 0 : cert.calculatedPoints}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-semibold">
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
                            : 'Tekshirilmagan'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => setPreviewCert(cert)}
                            className="p-2 rounded-lg text-slate-600 hover:text-[#101B32] hover:bg-slate-100 cursor-pointer"
                            title="Ko‘rish"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {canDelete && (
                            <button
                              onClick={() => handleDelete(cert)}
                              className="p-2 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 cursor-pointer"
                              title="O‘chirish"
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

      <DocumentPreviewModal
        certificate={previewCert}
        onClose={() => setPreviewCert(null)}
        canViewFile={canViewFile}
      />
    </div>
  );
};
