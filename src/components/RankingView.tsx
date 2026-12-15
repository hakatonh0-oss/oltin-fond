import React, { useMemo, useState } from 'react';
import { Crown, Search } from 'lucide-react';
import type { CriteriaConfig, QuarterSnapshot, Student } from '../types';
import { FUND_STATUS_LABELS, sortStudentsForRanking } from '../lib/scoring';
import { StudentAvatar } from './Avatar';

interface RankingViewProps {
  students: Student[];
  snapshots: QuarterSnapshot[];
  criteria: CriteriaConfig;
  onSelectStudent: (id: string) => void;
}

export const RankingView: React.FC<RankingViewProps> = ({
  students,
  snapshots,
  criteria,
  onSelectStudent,
}) => {
  const [courseFilter, setCourseFilter] = useState('ALL');
  const [groupFilter, setGroupFilter] = useState('ALL');
  const [quarterFilter, setQuarterFilter] = useState<string>(criteria.activeQuarter);
  const [search, setSearch] = useState('');

  const availableQuarters = useMemo(() => {
    const qs = new Set<string>([criteria.activeQuarter]);
    snapshots.forEach((s) => qs.add(s.quarter));
    return Array.from(qs);
  }, [snapshots, criteria.activeQuarter]);

  const groups = useMemo(() => {
    const base =
      courseFilter === 'ALL'
        ? students
        : students.filter((s) => s.course === courseFilter);
    return Array.from(new Set(base.map((s) => s.group))).sort();
  }, [students, courseFilter]);

  const rankedRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (quarterFilter === criteria.activeQuarter) {
      return sortStudentsForRanking(students)
        .filter((s) => (courseFilter === 'ALL' ? true : s.course === courseFilter))
        .filter((s) => (groupFilter === 'ALL' ? true : s.group === groupFilter))
        .filter((s) =>
          !q
            ? true
            : `${s.lastName} ${s.firstName} ${s.studentCode} ${s.group}`
                .toLowerCase()
                .includes(q)
        )
        .map((s) => ({
          id: s.id,
          photoUrl: s.photoUrl,
          fullName: `${s.lastName} ${s.firstName} ${s.middleName}`.trim(),
          firstName: s.firstName,
          lastName: s.lastName,
          course: s.course,
          group: s.group,
          scores: s.scores,
          certCount: s.approvedCertCount,
          fundStatus: s.fundStatus,
          eligibilityPassed: s.eligibility.allPassed,
          clickable: true,
        }));
    }

    // Historical quarter view from snapshots
    return snapshots
      .filter((sn) => sn.quarter === quarterFilter)
      .filter((sn) => (courseFilter === 'ALL' ? true : sn.course === courseFilter))
      .filter((sn) => (groupFilter === 'ALL' ? true : sn.group === groupFilter))
      .filter((sn) =>
        !q ? true : `${sn.studentName} ${sn.studentCode} ${sn.group}`.toLowerCase().includes(q)
      )
      .sort((a, b) => {
        if (b.scores.total !== a.scores.total) return b.scores.total - a.scores.total;
        return b.scores.academic - a.scores.academic;
      })
      .map((sn) => {
        const stu = students.find((st) => st.id === sn.studentId);
        const parts = sn.studentName.split(' ');
        return {
          id: sn.studentId,
          photoUrl: stu?.photoUrl || '',
          fullName: sn.studentName,
          lastName: parts[0] || sn.studentName,
          firstName: parts[1] || '',
          course: sn.course,
          group: sn.group,
          scores: sn.scores,
          certCount: stu?.approvedCertCount ?? 0,
          fundStatus: sn.fundStatus,
          eligibilityPassed: !sn.hasDisciplinaryPenalty && sn.avgGradePercent >= 80,
          clickable: Boolean(stu),
        };
      });
  }, [students, snapshots, quarterFilter, criteria.activeQuarter, courseFilter, groupFilter, search]);

  return (
    <div className="space-y-6">
      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Reytingdan qidirish..."
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#101B32]"
            />
          </div>

          <select
            value={quarterFilter}
            onChange={(e) => setQuarterFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            {availableQuarters.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>

          <select
            value={courseFilter}
            onChange={(e) => {
              setCourseFilter(e.target.value);
              setGroupFilter('ALL');
            }}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="ALL">Barcha kurslar</option>
            <option value="1-kurs">1-kurs</option>
            <option value="2-kurs">2-kurs</option>
          </select>

          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3.5 py-2 rounded-xl border border-slate-200 text-sm bg-white"
          >
            <option value="ALL">Barcha guruhlar</option>
            {groups.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Jami: <span className="font-mono-num font-bold text-[#101B32]">{rankedRows.length}</span> o‘quvchi
        </div>
      </div>

      {/* Ranking Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        {rankedRows.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Tanlangan filtrlar bo‘yicha reyting ma’lumotlari topilmadi.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#101B32] text-[#D4AF37] text-xs font-semibold">
                  <th className="py-3.5 px-3 text-center">O‘rin</th>
                  <th className="py-3.5 px-3">Rasm</th>
                  <th className="py-3.5 px-3">F.I.Sh.</th>
                  <th className="py-3.5 px-3">Kurs</th>
                  <th className="py-3.5 px-3">Guruh</th>
                  <th className="py-3.5 px-2 text-right">O‘zl. (30)</th>
                  <th className="py-3.5 px-2 text-right">Olimp. (20)</th>
                  <th className="py-3.5 px-2 text-right">Fan (20)</th>
                  <th className="py-3.5 px-2 text-right">IT (10)</th>
                  <th className="py-3.5 px-2 text-right">Sport (10)</th>
                  <th className="py-3.5 px-2 text-right">Ijod (10)</th>
                  <th className="py-3.5 px-3 text-right">Umumiy ball</th>
                  <th className="py-3.5 px-3 text-right">Sertifikatlar</th>
                  <th className="py-3.5 px-3">Maqomi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {rankedRows.map((row, idx) => {
                  const pos = idx + 1;
                  const topClass =
                    pos === 1
                      ? 'bg-[#D4AF37]/12'
                      : pos === 2
                      ? 'bg-slate-100/90'
                      : pos === 3
                      ? 'bg-amber-50/70'
                      : 'hover:bg-slate-50';

                  const medalColor =
                    pos === 1
                      ? 'text-[#B8941F]'
                      : pos === 2
                      ? 'text-slate-500'
                      : pos === 3
                      ? 'text-amber-700'
                      : 'text-slate-600';

                  return (
                    <tr
                      key={`${row.id}_${idx}`}
                      onClick={() => row.clickable && onSelectStudent(row.id)}
                      className={`${topClass} transition-colors ${
                        row.clickable ? 'cursor-pointer' : ''
                      }`}
                    >
                      <td className="py-3 px-3 text-center font-mono-num font-bold">
                        <span className={`inline-flex items-center gap-1 ${medalColor}`}>
                          {pos <= 3 && <Crown className="w-4 h-4" />}
                          {pos}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <StudentAvatar
                          src={row.photoUrl}
                          firstName={row.firstName}
                          lastName={row.lastName}
                          size="sm"
                        />
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#101B32] whitespace-nowrap">
                        {row.fullName}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {row.course}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 whitespace-nowrap">
                        {row.group}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-num text-slate-700">
                        {row.scores.academic}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-num text-slate-700">
                        {row.scores.olympiad}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-num text-slate-700">
                        {row.scores.subjectCert}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-num text-slate-700">
                        {row.scores.itCert}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-num text-slate-700">
                        {row.scores.sport}
                      </td>
                      <td className="py-3 px-2 text-right font-mono-num text-slate-700">
                        {row.scores.creative}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num font-bold text-[#101B32]">
                        {row.scores.total}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-num text-slate-600">
                        {row.certCount}
                      </td>
                      <td className="py-3 px-3 text-xs font-bold whitespace-nowrap">
                        <span
                          className={
                            row.fundStatus === 'OLTIN_FOND'
                              ? 'text-[#B8941F]'
                              : row.fundStatus === 'ZAXIRA'
                              ? 'text-amber-700'
                              : 'text-slate-500'
                          }
                        >
                          {FUND_STATUS_LABELS[row.fundStatus]}
                        </span>
                        {!row.eligibilityPassed && row.scores.total >= 60 && (
                          <span className="block text-[10px] font-normal text-red-600">
                            Kirish sharti bajarilmagan
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
