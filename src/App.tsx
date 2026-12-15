import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  BarChart3,
  CalendarCheck,
  CheckSquare,
  FileBadge2,
  FileSpreadsheet,
  LogOut,
  Menu,
  RefreshCw,
  Settings,
  ShieldAlert,
  Users,
  X,
} from 'lucide-react';
import type {
  ActivePage,
  AuditLog,
  Certificate,
  CriteriaConfig,
  QuarterSnapshot,
  StaffInvite,
  Student,
  UserAccount,
} from './types';
import { auth } from './lib/firebase';
import {
  clearDemoDataset,
  fetchAuditLogs,
  fetchCertificates,
  fetchCriteriaConfig,
  fetchQuarterSnapshots,
  fetchStudents,
  fetchUsersAndInvites,
  seedDemoDataset,
  syncCurrentUserProfile,
} from './lib/firestoreService';
import { DEFAULT_CRITERIA_CONFIG, ROLE_LABELS } from './lib/scoring';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { DashboardView } from './components/DashboardView';
import { StudentsView } from './components/StudentsView';
import { StudentProfileView } from './components/StudentProfileView';
import { RankingView } from './components/RankingView';
import { CertificatesView } from './components/CertificatesView';
import { CommissionView } from './components/CommissionView';
import { MonitoringView } from './components/MonitoringView';
import { ReportsView } from './components/ReportsView';
import { AdminView } from './components/AdminView';

type DataScope = 'all' | 'real' | 'demo';

const PAGE_TITLES: Record<ActivePage, string> = {
  dashboard: 'Boshqaruv paneli',
  students: 'O‘quvchilar bazasi',
  profile: 'O‘quvchining shaxsiy profili',
  ranking: 'Oltin fond reytingi',
  certificates: 'Sertifikatlar markazi',
  commission: 'Komissiya paneli',
  monitoring: 'Choraklik monitoring',
  reports: 'Hisobotlar markazi',
  admin: 'Tizim va huquqlar',
};

function MainApplication() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activePage, setActivePage] = useState<ActivePage>('dashboard');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [dataScope, setDataScope] = useState<DataScope>('all');

  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const [criteria, setCriteria] = useState<CriteriaConfig>(DEFAULT_CRITERIA_CONFIG);
  const [students, setStudents] = useState<Student[]>([]);
  const [certificates, setCertificates] = useState<Certificate[]>([]);
  const [snapshots, setSnapshots] = useState<QuarterSnapshot[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [usersList, setUsersList] = useState<UserAccount[]>([]);
  const [invitesList, setInvitesList] = useState<StaffInvite[]>([]);

  const loadWorkspaceData = useCallback(async (currentUser: UserAccount) => {
    if (currentUser.role === 'pending' || currentUser.status === 'disabled') {
      return;
    }
    setLoadingData(true);
    setDataError(null);
    try {
      const [cfg, stuList, certList, snapList] = await Promise.all([
        fetchCriteriaConfig(),
        fetchStudents(currentUser),
        fetchCertificates(currentUser),
        fetchQuarterSnapshots(),
      ]);
      setCriteria(cfg);
      setStudents(stuList);
      setCertificates(certList);
      setSnapshots(snapList);

      if (currentUser.role === 'super_admin' || currentUser.role === 'commission') {
        const logs = await fetchAuditLogs();
        setAuditLogs(logs);
      }
      if (currentUser.role === 'super_admin') {
        const { users, invites } = await fetchUsersAndInvites();
        setUsersList(users);
        setInvitesList(invites);
      }
    } catch (err) {
      let msg = 'Ma’lumotlarni yuklashda xatolik yuz berdi.';
      if (err instanceof Error) {
        try {
          const parsed = JSON.parse(err.message);
          if (parsed?.error) msg = parsed.error;
        } catch {
          msg = err.message;
        }
      }
      setDataError(msg);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setAuthReady(true);
        return;
      }
      try {
        const profile = await syncCurrentUserProfile();
        setUser(profile);
        setAuthError(null);
        if (profile) {
          await loadWorkspaceData(profile);
        }
      } catch (err) {
        setAuthError(
          err instanceof Error ? err.message : 'Foydalanuvchi profilini tekshirishda xatolik.'
        );
      } finally {
        setAuthReady(true);
      }
    });
    return unsubscribe;
  }, [loadWorkspaceData]);

  const handleRefresh = useCallback(async () => {
    if (user) {
      await loadWorkspaceData(user);
    }
  }, [user, loadWorkspaceData]);

  const handleSeedDemo = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await seedDemoDataset(criteria, user);
      await loadWorkspaceData(user);
    } finally {
      setSeeding(false);
    }
  };

  const handleClearDemo = async () => {
    if (!user) return;
    setSeeding(true);
    try {
      await clearDemoDataset(user);
      setDataScope('all');
      await loadWorkspaceData(user);
    } finally {
      setSeeding(false);
    }
  };

  const hasDemoRecords = useMemo(
    () => students.some((s) => s.isDemo),
    [students]
  );

  const scopedStudents = useMemo(() => {
    if (dataScope === 'real') return students.filter((s) => !s.isDemo);
    if (dataScope === 'demo') return students.filter((s) => s.isDemo);
    return students;
  }, [students, dataScope]);

  const scopedCertificates = useMemo(() => {
    const ids = new Set(scopedStudents.map((s) => s.id));
    return certificates.filter((c) => ids.has(c.studentId));
  }, [certificates, scopedStudents]);

  const scopedSnapshots = useMemo(() => {
    if (dataScope === 'real') return snapshots.filter((s) => !s.isDemo);
    if (dataScope === 'demo') return snapshots.filter((s) => s.isDemo);
    return snapshots;
  }, [snapshots, dataScope]);

  const selectedStudent = useMemo(
    () => students.find((s) => s.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  const openStudentProfile = (studentId: string) => {
    setSelectedStudentId(studentId);
    setActivePage('profile');
    setMobileMenuOpen(false);
  };

  const pendingCertCount = useMemo(
    () => scopedCertificates.filter((c) => c.approvalStatus === 'pending').length,
    [scopedCertificates]
  );

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0A1120] text-white flex flex-col items-center justify-center gap-4">
        <img
          src="/src/assets/images/lyceum_emblem_gold_1797312069547.jpg"
          alt="OLTIN FOND"
          referrerPolicy="no-referrer"
          className="w-16 h-16 rounded-2xl border border-[#D4AF37]/50"
        />
        <p className="text-sm text-slate-300">OLTIN FOND tizimi yuklanmoqda...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginView externalError={authError} />;
  }

  if (user.status === 'disabled' || user.role === 'pending') {
    return (
      <div className="min-h-screen bg-[#F4F6FA] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm">
          <div className="w-14 h-14 rounded-2xl bg-[#101B32] text-[#D4AF37] flex items-center justify-center mx-auto mb-5">
            <ShieldAlert className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-[#101B32] mb-2">
            {user.status === 'disabled'
              ? 'Hisobingiz vaqtincha bloklangan'
              : 'Administrator tasdig‘i kutilmoqda'}
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">
            {user.email} hisobi tizimda ro‘yxatdan o‘tgan. Maxfiy o‘quvchi hujjatlari xavfsizligi uchun Super administrator tomonidan rol biriktirilishini kuting.
          </p>
          <div className="flex items-center justify-center gap-3">
            <button
              onClick={async () => {
                const updated = await syncCurrentUserProfile();
                if (updated) {
                  setUser(updated);
                  await loadWorkspaceData(updated);
                }
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#101B32] text-white text-xs font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Holatni tekshirish
            </button>
            <button
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Chiqish
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: Array<{
    id: ActivePage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    visible: boolean;
    badge?: number;
  }> = [
    { id: 'dashboard', label: 'Boshqaruv paneli', icon: BarChart3, visible: true },
    { id: 'students', label: 'O‘quvchilar bazasi', icon: Users, visible: true },
    { id: 'ranking', label: 'Oltin fond reytingi', icon: Award, visible: true },
    {
      id: 'certificates',
      label: 'Sertifikatlar markazi',
      icon: FileBadge2,
      visible: true,
    },
    {
      id: 'commission',
      label: 'Komissiya paneli',
      icon: CheckSquare,
      visible: user.role === 'super_admin' || user.role === 'commission',
      badge: pendingCertCount > 0 ? pendingCertCount : undefined,
    },
    {
      id: 'monitoring',
      label: 'Choraklik monitoring',
      icon: CalendarCheck,
      visible: user.role !== 'observer',
    },
    {
      id: 'reports',
      label: 'Hisobotlar',
      icon: FileSpreadsheet,
      visible: true,
    },
    {
      id: 'admin',
      label: 'Tizim va huquqlar',
      icon: Settings,
      visible: user.role === 'super_admin' || user.role === 'commission',
    },
  ];

  const handleNavClick = (page: ActivePage) => {
    setActivePage(page);
    setMobileMenuOpen(false);
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#101B32] text-white">
      {/* Institutional Brand */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center gap-3.5">
        <img
          src="/src/assets/images/lyceum_emblem_gold_1797312069547.jpg"
          alt="OLTIN FOND"
          referrerPolicy="no-referrer"
          className="w-11 h-11 rounded-xl object-cover border border-[#D4AF37]/50 shrink-0"
        />
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-[#D4AF37] uppercase truncate">
            Andijon akademik litseyi
          </p>
          <p className="text-lg font-bold tracking-tight text-white truncate">
            OLTIN FOND
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-3.5 space-y-1 overflow-y-auto">
        {navItems
          .filter((i) => i.visible)
          .map((item) => {
            const Icon = item.icon;
            const active =
              activePage === item.id ||
              (activePage === 'profile' && item.id === 'students');
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#D4AF37] text-[#101B32] font-semibold'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${
                      active ? 'text-[#101B32]' : 'text-[#D4AF37]'
                    }`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`text-xs font-mono-num font-bold px-2 py-0.5 rounded-md ${
                      active
                        ? 'bg-[#101B32] text-[#D4AF37]'
                        : 'bg-[#D4AF37]/20 text-[#D4AF37]'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
      </nav>

      {/* Current User Footer */}
      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="text-xs">
          <p className="font-semibold text-white truncate">{user.displayName}</p>
          <p className="text-[#D4AF37] truncate">{ROLE_LABELS[user.role]}</p>
          {user.assignedCourse && (
            <p className="text-slate-400 truncate">
              {user.assignedCourse} {user.assignedGroup ? `· ${user.assignedGroup}` : ''}
            </p>
          )}
        </div>
        <button
          onClick={() => signOut(auth)}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 text-xs font-semibold text-slate-200 hover:bg-white/20 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Tizimdan chiqish
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F6FA] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 h-full">{sidebarContent}</div>
          <div
            className="flex-1 bg-black/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-slate-200 px-4 sm:px-8 py-3.5 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-[#101B32] cursor-pointer"
              aria-label="Menyu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-bold text-[#101B32] truncate">
                {PAGE_TITLES[activePage]}
              </h1>
              <p className="text-xs text-slate-500 hidden sm:block truncate">
                Andijon akademik litseyi · {criteria.activeQuarter}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {hasDemoRecords && (
              <div className="hidden md:flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                {(
                  [
                    { key: 'all', label: 'Barchasi' },
                    { key: 'real', label: 'Haqiqiy' },
                    { key: 'demo', label: 'Namuna' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.key}
                    onClick={() => setDataScope(opt.key)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      dataScope === opt.key
                        ? 'bg-white text-[#101B32] shadow-xs'
                        : 'text-slate-500 hover:text-[#101B32]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            )}

            <button
              onClick={handleRefresh}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-[#101B32] hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              Yangilash
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-[1440px] w-full mx-auto">
          {dataError && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
              {dataError}
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div
              key={`${activePage}_${selectedStudentId || ''}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16 }}
            >
              {activePage === 'dashboard' && (
                <DashboardView
                  user={user}
                  students={scopedStudents}
                  certificates={scopedCertificates}
                  snapshots={scopedSnapshots}
                  criteria={criteria}
                  onSelectStudent={openStudentProfile}
                  onNavigate={(p) => handleNavClick(p)}
                  onSeedDemo={handleSeedDemo}
                  onClearDemo={handleClearDemo}
                  hasDemoRecords={hasDemoRecords}
                  seeding={seeding}
                />
              )}

              {activePage === 'students' && (
                <StudentsView
                  user={user}
                  students={scopedStudents}
                  certificates={scopedCertificates}
                  criteria={criteria}
                  onSelectStudent={openStudentProfile}
                  onRefresh={handleRefresh}
                />
              )}

              {activePage === 'profile' && selectedStudent && (
                <StudentProfileView
                  student={selectedStudent}
                  allStudents={scopedStudents}
                  certificates={scopedCertificates}
                  snapshots={scopedSnapshots}
                  criteria={criteria}
                  user={user}
                  onBack={() => handleNavClick('students')}
                  onRefresh={handleRefresh}
                />
              )}

              {activePage === 'profile' && !selectedStudent && (
                <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
                  <p className="text-sm text-slate-600 mb-4">O‘quvchi profili topilmadi.</p>
                  <button
                    onClick={() => handleNavClick('students')}
                    className="px-4 py-2 rounded-xl bg-[#101B32] text-white text-xs font-semibold cursor-pointer"
                  >
                    O‘quvchilar ro‘yxatiga qaytish
                  </button>
                </div>
              )}

              {activePage === 'ranking' && (
                <RankingView
                  students={scopedStudents}
                  snapshots={scopedSnapshots}
                  criteria={criteria}
                  onSelectStudent={openStudentProfile}
                />
              )}

              {activePage === 'certificates' && (
                <CertificatesView
                  certificates={scopedCertificates}
                  students={scopedStudents}
                  criteria={criteria}
                  user={user}
                  onSelectStudent={openStudentProfile}
                  onRefresh={handleRefresh}
                />
              )}

              {activePage === 'commission' && (
                <CommissionView
                  user={user}
                  students={scopedStudents}
                  certificates={scopedCertificates}
                  snapshots={scopedSnapshots}
                  auditLogs={auditLogs}
                  criteria={criteria}
                  onSelectStudent={openStudentProfile}
                  onRefresh={handleRefresh}
                />
              )}

              {activePage === 'monitoring' && (
                <MonitoringView
                  user={user}
                  students={scopedStudents}
                  snapshots={scopedSnapshots}
                  criteria={criteria}
                  onSelectStudent={openStudentProfile}
                  onRefresh={handleRefresh}
                />
              )}

              {activePage === 'reports' && (
                <ReportsView
                  students={scopedStudents}
                  certificates={scopedCertificates}
                  snapshots={scopedSnapshots}
                  criteria={criteria}
                />
              )}

              {activePage === 'admin' && (
                <AdminView
                  user={user}
                  criteria={criteria}
                  usersList={usersList}
                  invitesList={invitesList}
                  auditLogs={auditLogs}
                  onRefresh={handleRefresh}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MainApplication />
    </ErrorBoundary>
  );
}
