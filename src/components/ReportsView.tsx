import React, { useMemo, useState } from 'react';
import { FileDown, FileSpreadsheet, Printer } from 'lucide-react';
import type { Certificate, CriteriaConfig, QuarterSnapshot, Student } from '../types';
import {
  exportReportToExcel,
  exportReportToPdf,
  REPORT_TYPES,
  type ReportType,
} from '../lib/reportsExport';
import { sortStudentsForRanking } from '../lib/scoring';

interface ReportsViewProps {
  students: Student[];
  certificates: Certificate[];
  snapshots: QuarterSnapshot[];
  criteria: CriteriaConfig;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  students,
  certificates,
  snapshots,
  criteria,
}) => {
  const ranked = useMemo(() => sortStudentsForRanking(students), [students]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>(ranked[0]?.id || '');

  const handlePdf = (type: ReportType) => {
    exportReportToPdf(
      type,
      students,
      certificates,
      snapshots,
      selectedStudentId || ranked[0]?.id,
      criteria.activeQuarter
    );
  };

  const handleExcel = (type: ReportType) => {
    exportReportToExcel(
      type,
      students,
      certificates,
      snapshots,
      selectedStudentId || ranked[0]?.id,
      criteria.activeQuarter
    );
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#101B32]">
            Rasmiy hisobotlar va eksport markazi
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Barcha 8 turdagi hujjatlar avtomatik shakllantiriladi, PDF va Excel formatlarida chop etishga tayyor holda yuklanadi.
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#101B32] hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0 no-print"
        >
          <Printer className="w-4 h-4" />
          Sahifani chop etish
        </button>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {REPORT_TYPES.map((rep) => (
          <div
            key={rep.id}
            className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-col justify-between gap-4 hover:border-[#D4AF37]/60 transition-colors"
          >
            <div>
              <h3 className="text-base font-bold text-[#101B32]">{rep.title}</h3>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">{rep.description}</p>

              {rep.id === 'student_sheet' && (
                <div className="mt-4">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    O‘quvchini tanlang:
                  </label>
                  <select
                    value={selectedStudentId || ranked[0]?.id || ''}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
                  >
                    {ranked.length === 0 ? (
                      <option value="">O‘quvchilar mavjud emas</option>
                    ) : (
                      ranked.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.lastName} {s.firstName} ({s.course} · {s.group} · {s.scores.total} ball)
                        </option>
                      ))
                    )}
                  </select>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-slate-100">
              <button
                onClick={() => handlePdf(rep.id)}
                disabled={ranked.length === 0 && rep.id !== 'commission_summary'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#101B32] text-white text-xs font-semibold hover:bg-[#182745] disabled:opacity-50 cursor-pointer"
              >
                <FileDown className="w-3.5 h-3.5 text-[#D4AF37]" />
                PDF yuklab olish
              </button>
              <button
                onClick={() => handleExcel(rep.id)}
                disabled={ranked.length === 0 && rep.id !== 'commission_summary'}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4AF37]/15 text-[#101B32] border border-[#D4AF37]/40 text-xs font-semibold hover:bg-[#D4AF37]/25 disabled:opacity-50 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#B8941F]" />
                Excel (.xlsx)
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
