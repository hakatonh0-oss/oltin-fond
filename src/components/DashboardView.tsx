import React, { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Database,
  FileCheck2,
  Plus,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { Certificate, CriteriaConfig, QuarterSnapshot, Student, UserAccount } from '../types';
import { CATEGORY_LABELS, FUND_STATUS_LABELS, sortStudentsForRanking } from '../lib/scoring';
import { StudentAvatar } from './Avatar';

interface DashboardViewProps {
  user: UserAccount;
  students: Student[];
  certificates: Certificate[];
  snapshots: QuarterSnapshot[];
  criteria: CriteriaConfig;
  onSelectStudent: (studentId: string) => void;
  onNavigate: (page: 'students' | 'ranking' | 'commission' | 'certificates') => void;
  onSeedDemo: () => Promise<void>;
  onClearDemo: () => Promise<void>;
  hasDemoRecords: boolean;
  seeding: boolean;
}

const AnimatedNumber: React.FC<{ value: number; decimals?: number; suffix?: string }> = ({
  value,
  decimals = 0,
  suffix = '',
}) => {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let raf = 0;
    const duration = 380;
    const start = performance.now();
    const from = 0;

    const tick = (now: number) => {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplay(from + (value - from) * eased);
      if (elapsed < 1) raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return (
    <span className="font-mono-num tabular-nums">
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({
  user,
  students,
  certificates,
  snapshots,
  criteria,
  onSelectStudent,
  onNavigate,
  onSeedDemo,
  onClearDemo,
  hasDemoRecords,
  seeding,
}) => {
  const activeStudents = useMemo(() => students.filter((s) => !s.archived), [students]);
  const ranked = useMemo(() => sortStudentsForRanking(activeStudents), [activeStudents]);

  const stats = useMemo(() => {
    const totalStudents = activeStudents.length;
    const oltinFond = activeStudents.filter((s) => s.fundStatus === 'OLTIN_FOND').length;
    const zaxira = activeStudents.filter((s) => s.fundStatus === 'ZAXIRA').length;
    const rejected = activeStudents.filter((s) => s.fundStatus === 'KIRITILMAYDI').length;
    const underReviewStudents = new Set(
      certificates.filter((c) => c.approvalStatus === 'pending').map((c) => c.studentId)
    ).size;
    const approvedCerts = certificates.filter((c) => c.approvalStatus === 'approved').length;
    const pendingCerts = certificates.filter((c) => c.approvalStatus === 'pending').length;
    const avgScore =
      totalStudents > 0
        ? Math.round((activeStudents.reduce((acc, s) => acc + s.scores.total, 0) / totalStudents) * 10) / 10
        : 0;
    const maxScore =
      totalStudents > 0 ? Math.max(...activeStudents.map((s) => s.scores.total)) : 0;

    return {
      totalStudents,
      oltinFond,
      zaxira,
      rejected,
      underReviewStudents,
      approvedCerts,
      pendingCerts,
      avgScore,
      maxScore,
    };
  }, [activeStudents, certificates]);

  // Chart 1: Kurslar kesimida Oltin fond a'zolari
  const courseChartData = useMemo(() => {
    const courses = Array.from(new Set(activeStudents.map((s) => s.course))).sort();
    return courses.map((course) => {
      const list = activeStudents.filter((s) => s.course === course);
      return {
        course,
        oltinFond: list.filter((s) => s.fundStatus === 'OLTIN_FOND').length,
        zaxira: list.filter((s) => s.fundStatus === 'ZAXIRA').length,
        kiritilmaydi: list.filter((s) => s.fundStatus === 'KIRITILMAYDI').length,
      };
    });
  }, [activeStudents]);

  // Chart 2: Guruhlar kesimida o'quvchilar natijalari
  const groupChartData = useMemo(() => {
    const groups = Array.from(new Set(activeStudents.map((s) => s.group))).sort();
    return groups.map((group) => {
      const list = activeStudents.filter((s) => s.group === group);
      const avg =
        list.length > 0
          ? Math.round((list.reduce((a, b) => a + b.scores.total, 0) / list.length) * 10) / 10
          : 0;
      const top = list.length > 0 ? Math.max(...list.map((s) => s.scores.total)) : 0;
      return { group, avg, top };
    });
  }, [activeStudents]);

  // Chart 3: Oltita mezon bo'yicha umumiy ball statistikasi (% of max)
  const criteriaChartData = useMemo(() => {
    const len = activeStudents.length || 1;
    const avgOf = (fn: (s: Student) => number) =>
      Math.round((activeStudents.reduce((a, s) => a + fn(s), 0) / len) * 10) / 10;

    return [
      { name: 'O‘zlashtirish (30)', ball: avgOf((s) => s.scores.academic), max: 30, foiz: Math.round((avgOf((s) => s.scores.academic) / 30) * 100) },
      { name: 'Olimpiada (20)', ball: avgOf((s) => s.scores.olympiad), max: 20, foiz: Math.round((avgOf((s) => s.scores.olympiad) / 20) * 100) },
      { name: 'Fan sert. (20)', ball: avgOf((s) => s.scores.subjectCert), max: 20, foiz: Math.round((avgOf((s) => s.scores.subjectCert) / 20) * 100) },
      { name: 'IT sert. (10)', ball: avgOf((s) => s.scores.itCert), max: 10, foiz: Math.round((avgOf((s) => s.scores.itCert) / 10) * 100) },
      { name: 'Sport (10)', ball: avgOf((s) => s.scores.sport), max: 10, foiz: Math.round((avgOf((s) => s.scores.sport) / 10) * 100) },
      { name: 'Ijodiy (10)', ball: avgOf((s) => s.scores.creative), max: 10, foiz: Math.round((avgOf((s) => s.scores.creative) / 10) * 100) },
    ];
  }, [activeStudents]);

  // Chart 4: Choraklar bo'yicha o'sish va pasayish
  const quarterTrendData = useMemo(() => {
    const map = new Map<string, { sum: number; count: number; oltin: number }>();
    snapshots.forEach((snap) => {
      const cur = map.get(snap.quarter) || { sum: 0, count: 0, oltin: 0 };
      cur.sum += snap.scores?.total || 0;
      cur.count += 1;
      if (snap.fundStatus === 'OLTIN_FOND') cur.oltin += 1;
      map.set(snap.quarter, cur);
    });
    const list = Array.from(map.entries()).map(([quarter, v]) => ({
      quarter,
      ortachaBall: Math.round((v.sum / v.count) * 10) / 10,
      oltinFond: v.oltin,
    }));
    if (activeStudents.length > 0 && !map.has(criteria.activeQuarter)) {
      list.push({
        quarter: criteria.activeQuarter,
        ortachaBall: stats.avgScore,
        oltinFond: stats.oltinFond,
      });
    }
    return list;
  }, [snapshots, activeStudents.length, criteria.activeQuarter, stats.avgScore, stats.oltinFond]);

  // Chart 5: Sertifikat turlari bo'yicha diagramma
  const certCategoryData = useMemo(() => {
    const colors = ['#101B32', '#D4AF37', '#2563EB', '#059669', '#D97706'];
    const keys = Object.keys(CATEGORY_LABELS) as Array<keyof typeof CATEGORY_LABELS>;
    return keys
      .map((cat, idx) => ({
        name: CATEGORY_LABELS[cat],
        value: certificates.filter((c) => c.category === cat).length,
        color: colors[idx % colors.length],
      }))
      .filter((item) => item.value > 0);
  }, [certificates]);

  if (activeStudents.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center max-w-2xl mx-auto my-8">
        <div className="w-16 h-16 rounded-2xl bg-[#101B32] text-[#D4AF37] flex items-center justify-center mx-auto mb-5">
          <Database className="w-8 h-8" />
        </div>
        <h2 className="text-2xl font-bold text-[#101B32] mb-2">
          Oltin fond bazasi hozircha bo‘sh
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed mb-6">
          Andijon akademik litseyi o‘quvchilarini qo‘shishni boshlang, Word (.docx) fayldan import qiling yoki tizim imkoniyatlarini tekshirish uchun alohida belgilangan namuna ma’lumotlarini yuklang.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          {(user.role === 'super_admin' || user.role === 'curator') && (
            <button
              onClick={() => onNavigate('students')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#101B32] text-white text-sm font-semibold hover:bg-[#182745] transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-[#D4AF37]" />
              O‘quvchi qo‘shish
            </button>
          )}
          {user.role === 'super_admin' && (
            <button
              onClick={onSeedDemo}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D4AF37]/15 text-[#101B32] border border-[#D4AF37]/40 text-sm font-semibold hover:bg-[#D4AF37]/25 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <Database className="w-4 h-4 text-[#B8941F]" />
              {seeding ? 'Yuklanmoqda...' : 'Namuna bazani yuklash (8 o‘quvchi)'}
            </button>
          )}
        </div>
      </div>
    );
  }

  const kpiCards = [
    { label: 'Jami o‘quvchilar', value: stats.totalStudents, decimals: 0, accent: 'text-[#101B32]' },
    { label: 'Oltin fondga qabul', value: stats.oltinFond, decimals: 0, accent: 'text-[#B8941F]' },
    { label: 'Zaxiraga kiritilgan', value: stats.zaxira, decimals: 0, accent: 'text-amber-700' },
    { label: 'Saralashdan o‘tmagan', value: stats.rejected, decimals: 0, accent: 'text-red-700' },
    { label: 'Tekshiruvdagi o‘quvchi', value: stats.underReviewStudents, decimals: 0, accent: 'text-blue-700' },
    { label: 'Tasdiqlangan sertifikat', value: stats.approvedCerts, decimals: 0, accent: 'text-emerald-700' },
    { label: 'Kutilayotgan hujjatlar', value: stats.pendingCerts, decimals: 0, accent: 'text-amber-600' },
    { label: 'O‘rtacha umumiy ball', value: stats.avgScore, decimals: 1, accent: 'text-[#101B32]' },
    { label: 'Eng yuqori natija', value: stats.maxScore, decimals: 0, suffix: ' ball', accent: 'text-[#B8941F]' },
  ];

  const topThree = ranked.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Top Banner: Active Quarter + Demo Controls if Super Admin */}
      <div className="bg-[#101B32] text-white rounded-2xl p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#D4AF37] font-medium mb-1">
            <span>Joriy chorak reytingi</span>
            <span aria-hidden="true">·</span>
            <span>{criteria.activeQuarter}</span>
          </div>
          <h2 className="text-xl lg:text-2xl font-bold text-white">
            Andijon akademik litseyi — Oltin fond analitik markazi
          </h2>
          <p className="text-sm text-slate-300 mt-1">
            {ranked[0]
              ? `1-o‘rin yetakchisi: ${ranked[0].lastName} ${ranked[0].firstName} (${ranked[0].course}, ${ranked[0].group}) — ${ranked[0].scores.total} ball`
              : 'Reyting shakllantirilmoqda'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {user.role === 'super_admin' && !hasDemoRecords && (
            <button
              onClick={onSeedDemo}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 text-white text-xs font-medium hover:bg-white/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5 text-[#D4AF37]" />
              {seeding ? 'Yuklanmoqda...' : 'Namuna ma’lumot qo‘shish'}
            </button>
          )}
          {user.role === 'super_admin' && hasDemoRecords && (
            <button
              onClick={onClearDemo}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-500/20 text-red-200 border border-red-400/30 text-xs font-medium hover:bg-red-500/30 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Namuna (Demo) yozuvlarni tozalash
            </button>
          )}
          {(user.role === 'super_admin' || user.role === 'commission') && stats.pendingCerts > 0 && (
            <button
              onClick={() => onNavigate('commission')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4AF37] text-[#101B32] text-xs font-semibold hover:bg-[#c6a12d] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Clock className="w-3.5 h-3.5" />
              Komissiya tekshiruvi ({stats.pendingCerts})
            </button>
          )}
          <button
            onClick={() => onNavigate('ranking')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-[#101B32] text-xs font-semibold hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Award className="w-3.5 h-3.5 text-[#B8941F]" />
            To‘liq reyting
          </button>
        </div>
      </div>

      {/* 10 KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-5 gap-4">
        {kpiCards.map((item) => (
          <div
            key={item.label}
            className="bg-white border border-slate-200 rounded-xl p-4 hover:border-[#D4AF37]/60 transition-colors"
          >
            <p className="text-xs text-slate-500 mb-2 truncate">{item.label}</p>
            <p className={`text-2xl font-bold ${item.accent}`}>
              <AnimatedNumber value={item.value} decimals={item.decimals} suffix={item.suffix} />
            </p>
          </div>
        ))}
        <div className="bg-white border border-slate-200 rounded-xl p-4 hover:border-[#D4AF37]/60 transition-colors">
          <p className="text-xs text-slate-500 mb-2 truncate">Joriy chorak reytingi</p>
          <p className="text-sm font-bold text-[#101B32] truncate">{criteria.activeQuarter}</p>
          <p className="text-xs text-slate-500 mt-1 font-mono-num">
            Qamrov: {stats.totalStudents} o‘quvchi
          </p>
        </div>
      </div>

      {/* Top 3 Podium Spotlight */}
      {topThree.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#101B32]">
                Joriy chorak yetakchilari (Top 3)
              </h3>
              <p className="text-xs text-slate-500">
                Tasdiqlangan 100 ballik baholash tizimi bo‘yicha eng yuqori ko‘rsatkichlar
              </p>
            </div>
            <button
              onClick={() => onNavigate('ranking')}
              className="text-xs font-semibold text-[#101B32] hover:text-[#B8941F] transition-colors cursor-pointer"
            >
              Barchasini ko‘rish →
            </button>
          </div>

          <div className="grid md:grid-cols-3 gap-4">
            {topThree.map((st, idx) => {
              const rankStyles = [
                { bg: 'bg-[#D4AF37]/10 border-[#D4AF37]/50', crown: 'text-[#B8941F]', label: '1-o‘rin · Oltin' },
                { bg: 'bg-slate-100/80 border-slate-300', crown: 'text-slate-500', label: '2-o‘rin · Kumush' },
                { bg: 'bg-amber-50/70 border-amber-300/80', crown: 'text-amber-700', label: '3-o‘rin · Bronza' },
              ][idx];

              return (
                <button
                  key={st.id}
                  onClick={() => onSelectStudent(st.id)}
                  className={`text-left border rounded-xl p-4 transition-transform hover:-translate-y-0.5 cursor-pointer ${rankStyles.bg}`}
                >
                  <div className="flex items-center justify-between mb-3">
                    <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${rankStyles.crown}`}>
                      <Crown className="w-4 h-4" />
                      {rankStyles.label}
                    </span>
                    <span className="text-lg font-bold text-[#101B32] font-mono-num">
                      {st.scores.total} ball
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <StudentAvatar
                      src={st.photoUrl}
                      firstName={st.firstName}
                      lastName={st.lastName}
                      size="md"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#101B32] truncate">
                        {st.lastName} {st.firstName}
                      </p>
                      <p className="text-xs text-slate-600 truncate">
                        {st.course} · {st.group} · {st.avgGradePercent}%
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {FUND_STATUS_LABELS[st.fundStatus]} · {st.approvedCertCount} ta sertifikat
                      </p>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Charts Row 1: Kurslar kesimi + Guruhlar natijalari */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#101B32]">
                Kurslar kesimida Oltin fond a’zolari
              </h3>
              <p className="text-xs text-slate-500">1-kurs va 2-kurslar bo‘yicha taqsimot</p>
            </div>
            <Users className="w-4 h-4 text-slate-400" />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courseChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="course" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="oltinFond" name="Oltin fond" fill="#D4AF37" radius={[6, 6, 0, 0]} />
                <Bar dataKey="zaxira" name="Zaxira" fill="#101B32" radius={[6, 6, 0, 0]} />
                <Bar dataKey="kiritilmaydi" name="Kiritilmaydi" fill="#94A3B8" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#101B32]">
                Guruhlar kesimida o‘quvchilar natijalari
              </h3>
              <p className="text-xs text-slate-500">O‘rtacha va eng yuqori umumiy ballar</p>
            </div>
            <TrendingUp className="w-4 h-4 text-slate-400" />
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={groupChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="group" tick={{ fontSize: 12, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="avg" name="O‘rtacha ball" fill="#101B32" radius={[6, 6, 0, 0]} />
                <Bar dataKey="top" name="Eng yuqori ball" fill="#D4AF37" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: 6 mezon + Choraklar dinamikasi + Sertifikat turlari */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-bold text-[#101B32]">
              Oltita mezon bo‘yicha ball statistikasi
            </h3>
            <p className="text-xs text-slate-500">Maksimal ballga nisbatan o‘rtacha ko‘rsatkich (%)</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={criteriaChartData}>
                <PolarGrid stroke="#CBD5E1" />
                <PolarAngleAxis dataKey="name" tick={{ fontSize: 11, fill: '#334155' }} />
                <PolarRadiusAxis domain={[0, 100]} tick={{ fontSize: 10 }} />
                <Radar
                  name="O‘rtacha o‘zlashtirish (%)"
                  dataKey="foiz"
                  stroke="#101B32"
                  fill="#D4AF37"
                  fillOpacity={0.45}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="mb-4">
            <h3 className="text-base font-bold text-[#101B32]">
              Choraklar bo‘yicha o‘sish va pasayish
            </h3>
            <p className="text-xs text-slate-500">O‘rtacha umumiy ball dinamikasi</p>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={quarterTrendData}>
                <defs>
                  <linearGradient id="goldArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#D4AF37" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#D4AF37" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="quarter" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="ortachaBall"
                  name="O‘rtacha ball"
                  stroke="#101B32"
                  strokeWidth={2.5}
                  fill="url(#goldArea)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-[#101B32]">
                Sertifikat turlari bo‘yicha diagramma
              </h3>
              <p className="text-xs text-slate-500">Jami {certificates.length} ta hujjat</p>
            </div>
            <FileCheck2 className="w-4 h-4 text-slate-400" />
          </div>
          <div className="h-72">
            {certCategoryData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={certCategoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="46%"
                    innerRadius={48}
                    outerRadius={82}
                    paddingAngle={3}
                  >
                    {certCategoryData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-slate-400">
                Hali sertifikatlar yuklanmagan
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Action Bar */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <span>
            Barcha ballar rasmiy 100 ballik mezon va komissiya tasdiqlagan hujjatlar asosida real vaqtda hisoblanadi.
          </span>
        </div>
        <button
          onClick={() => onNavigate('certificates')}
          className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#101B32] hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          Sertifikatlar markaziga o‘tish
        </button>
      </div>
    </div>
  );
};
