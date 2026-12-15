import React, { useState } from 'react';
import { History, Scale, ShieldCheck, UserPlus, Users } from 'lucide-react';
import type { AuditLog, CriteriaConfig, StaffInvite, UserAccount, UserRole } from '../types';
import { formatUzTimestamp } from '../lib/dateUtils';
import {
  inviteOrUpdateStaff,
  saveCriteriaConfig,
  updateUserAccountRole,
} from '../lib/firestoreService';
import { ROLE_LABELS } from '../lib/scoring';

interface AdminViewProps {
  user: UserAccount;
  criteria: CriteriaConfig;
  usersList: UserAccount[];
  invitesList: StaffInvite[];
  auditLogs: AuditLog[];
  onRefresh: () => Promise<void>;
}

export const AdminView: React.FC<AdminViewProps> = ({
  user,
  criteria,
  usersList,
  invitesList,
  auditLogs,
  onRefresh,
}) => {
  const isSuper = user.role === 'super_admin';
  const [tab, setTab] = useState<'criteria' | 'users' | 'audit'>(
    isSuper ? 'users' : 'audit'
  );

  // Criteria state
  const [cfg, setCfg] = useState<CriteriaConfig>(criteria);
  const [savingCfg, setSavingCfg] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Invite form state
  const [invEmail, setInvEmail] = useState('');
  const [invName, setInvName] = useState('');
  const [invRole, setInvRole] = useState<Exclude<UserRole, 'pending'>>('curator');
  const [invCourse, setInvCourse] = useState('1-kurs');
  const [invGroup, setInvGroup] = useState('');
  const [inviting, setInviting] = useState(false);

  const handleSaveCriteria = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCfg(true);
    setStatusMsg(null);
    try {
      await saveCriteriaConfig(cfg, user);
      await onRefresh();
      setStatusMsg('Baholash mezonlari va faol chorak saqlandi.');
    } finally {
      setSavingCfg(false);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invEmail.trim() || !invName.trim()) return;
    setInviting(true);
    setStatusMsg(null);
    try {
      await inviteOrUpdateStaff({
        email: invEmail,
        displayName: invName,
        role: invRole,
        assignedCourse: invRole === 'curator' ? invCourse : '',
        assignedGroup: invRole === 'curator' ? invGroup : '',
        actor: user,
      });
      await onRefresh();
      setInvEmail('');
      setInvName('');
      setInvGroup('');
      setStatusMsg('Xodim taklifnomasi va roli saqlandi.');
    } finally {
      setInviting(false);
    }
  };

  const handleUserUpdate = async (
    targetUser: UserAccount,
    newRole: UserRole,
    newStatus: 'active' | 'disabled',
    assignedCourse: string,
    assignedGroup: string
  ) => {
    await updateUserAccountRole({
      targetUser,
      role: newRole,
      status: newStatus,
      assignedCourse,
      assignedGroup,
      actor: user,
    });
    await onRefresh();
    setStatusMsg(`${targetUser.email} huquqlari yangilandi.`);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {isSuper && (
            <>
              <button
                onClick={() => setTab('users')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  tab === 'users'
                    ? 'bg-[#101B32] text-[#D4AF37]'
                    : 'bg-slate-100 text-slate-600 hover:text-[#101B32]'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                Foydalanuvchilar va huquqlar
              </button>
              <button
                onClick={() => setTab('criteria')}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  tab === 'criteria'
                    ? 'bg-[#101B32] text-[#D4AF37]'
                    : 'bg-slate-100 text-slate-600 hover:text-[#101B32]'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                Baholash mezonlari (100 ball)
              </button>
            </>
          )}
          <button
            onClick={() => setTab('audit')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
              tab === 'audit'
                ? 'bg-[#101B32] text-[#D4AF37]'
                : 'bg-slate-100 text-slate-600 hover:text-[#101B32]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            Harakatlar tarixi (Audit log)
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800">
          {statusMsg}
        </div>
      )}

      {tab === 'users' && isSuper && (
        <div className="space-y-6">
          {/* Invite Staff Form */}
          <form
            onSubmit={handleInviteSubmit}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[#B8941F]" />
              <h3 className="text-base font-bold text-[#101B32]">
                Yangi xodimga rol biriktirish (Google Email orqali)
              </h3>
            </div>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="email"
                required
                value={invEmail}
                onChange={(e) => setInvEmail(e.target.value)}
                placeholder="Google email manzili"
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="text"
                required
                value={invName}
                onChange={(e) => setInvName(e.target.value)}
                placeholder="F.I.Sh."
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
              <select
                value={invRole}
                onChange={(e) => setInvRole(e.target.value as Exclude<UserRole, 'pending'>)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
              >
                <option value="commission">Saralash komissiyasi</option>
                <option value="curator">Kurs rahbari</option>
                <option value="observer">Kuzatuvchi</option>
                <option value="super_admin">Super administrator</option>
              </select>
              {invRole === 'curator' ? (
                <div className="flex gap-2">
                  <select
                    value={invCourse}
                    onChange={(e) => setInvCourse(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs bg-white w-1/2"
                  >
                    <option value="">Barcha kurs</option>
                    <option value="1-kurs">1-kurs</option>
                    <option value="2-kurs">2-kurs</option>
                  </select>
                  <input
                    type="text"
                    value={invGroup}
                    onChange={(e) => setInvGroup(e.target.value)}
                    placeholder="Guruh (ixt.)"
                    className="px-2.5 py-2 rounded-xl border border-slate-200 text-xs w-1/2"
                  />
                </div>
              ) : (
                <div className="text-xs text-slate-400 flex items-center px-2">
                  Umumiy vakolat
                </div>
              )}
              <button
                type="submit"
                disabled={inviting}
                className="px-4 py-2 rounded-xl bg-[#101B32] text-white text-xs font-semibold hover:bg-[#182745] cursor-pointer"
              >
                {inviting ? 'Saqlanmoqda...' : 'Huquq berish'}
              </button>
            </div>
          </form>

          {/* Active Users Table */}
          <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h3 className="text-base font-bold text-[#101B32]">
                Tizimga kirgan foydalanuvchilar ({usersList.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">F.I.Sh. · Email</th>
                    <th className="py-3 px-4">Rol</th>
                    <th className="py-3 px-4">Kurs / Guruh</th>
                    <th className="py-3 px-4">Holat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {usersList.map((u) => (
                    <tr key={u.uid}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#101B32]">{u.displayName}</div>
                        <div className="text-xs text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={u.role}
                          disabled={u.email === 'hakatonh0@gmail.com'}
                          onChange={(e) =>
                            handleUserUpdate(
                              u,
                              e.target.value as UserRole,
                              u.status,
                              u.assignedCourse || '',
                              u.assignedGroup || ''
                            )
                          }
                          className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs bg-white"
                        >
                          {Object.entries(ROLE_LABELS).map(([k, v]) => (
                            <option key={k} value={k}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {u.assignedCourse || 'Barcha'} {u.assignedGroup ? `· ${u.assignedGroup}` : ''}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          disabled={u.email === 'hakatonh0@gmail.com'}
                          onClick={() =>
                            handleUserUpdate(
                              u,
                              u.role,
                              u.status === 'active' ? 'disabled' : 'active',
                              u.assignedCourse || '',
                              u.assignedGroup || ''
                            )
                          }
                          className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                            u.status === 'active'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-red-50 text-red-700'
                          }`}
                        >
                          {u.status === 'active' ? 'Faol' : 'Bloklangan'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pending Staff Invites */}
          {invitesList.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h3 className="text-base font-bold text-[#101B32]">
                  Oldindan biriktirilgan xodimlar ({invitesList.length})
                </h3>
              </div>
              <div className="divide-y divide-slate-100 text-sm">
                {invitesList.map((inv) => (
                  <div key={inv.id} className="px-6 py-3 flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-[#101B32]">{inv.displayName}</span>
                      <span className="text-xs text-slate-500 ml-2">{inv.email}</span>
                    </div>
                    <span className="text-xs font-semibold text-[#B8941F]">
                      {ROLE_LABELS[inv.role]}
                      {inv.assignedCourse ? ` (${inv.assignedCourse})` : ''}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'criteria' && isSuper && (
        <form
          onSubmit={handleSaveCriteria}
          className="bg-white border border-slate-200 rounded-2xl p-6 space-y-6"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#B8941F]" />
            <div>
              <h3 className="text-base font-bold text-[#101B32]">
                Rasmiy 100 ballik baholash mezonlari va chegaralar
              </h3>
              <p className="text-xs text-slate-500">
                Mezonlarning maksimal ballari yig‘indisi 100 ballni tashkil etishi lozim.
              </p>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Faol o‘quv choragi
              </label>
              <input
                type="text"
                value={cfg.activeQuarter}
                onChange={(e) => setCfg({ ...cfg, activeQuarter: e.target.value })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Oltin fond minimal balli
              </label>
              <input
                type="number"
                value={cfg.oltinFondMin}
                onChange={(e) => setCfg({ ...cfg, oltinFondMin: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Zaxira minimal balli
              </label>
              <input
                type="number"
                value={cfg.zaxiraMin}
                onChange={(e) => setCfg({ ...cfg, zaxiraMin: Number(e.target.value) })}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {[
              { key: 'academicMax', label: '1. O‘zlashtirish' },
              { key: 'olympiadMax', label: '2. Olimpiada' },
              { key: 'subjectCertMax', label: '3. Fan sert.' },
              { key: 'itCertMax', label: '4. IT sert.' },
              { key: 'sportMax', label: '5. Sport' },
              { key: 'creativeMax', label: '6. Ijodiy' },
            ].map((item) => (
              <div key={item.key}>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  {item.label}
                </label>
                <input
                  type="number"
                  value={cfg[item.key as keyof CriteriaConfig] as number}
                  onChange={(e) =>
                    setCfg({ ...cfg, [item.key]: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-mono-num"
                />
              </div>
            ))}
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingCfg}
              className="px-5 py-2.5 rounded-xl bg-[#101B32] text-white text-xs font-semibold hover:bg-[#182745] cursor-pointer"
            >
              {savingCfg ? 'Saqlanmoqda...' : 'Mezonlarni saqlash'}
            </button>
          </div>
        </form>
      )}

      {tab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-base font-bold text-[#101B32]">
              Tizim harakatlari va o‘zgartirishlar tarixi ({auditLogs.length})
            </h3>
            <p className="text-xs text-slate-500">
              Barcha tasdiqlash, rad etish, ball tuzatish va o‘chirish amallari qayd etiladi
            </p>
          </div>
          {auditLogs.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Harakatlar tarixi bo‘sh.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Sana va vaqt</th>
                    <th className="py-3 px-4">Harakat</th>
                    <th className="py-3 px-4">Ob’ekt</th>
                    <th className="py-3 px-4">Tafsilotlar</th>
                    <th className="py-3 px-4">Mas’ul</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-3 px-4 text-xs font-mono-num text-slate-500 whitespace-nowrap">
                        {formatUzTimestamp(log.createdAt)}
                      </td>
                      <td className="py-3 px-4 text-xs font-bold text-[#101B32]">{log.action}</td>
                      <td className="py-3 px-4 font-medium text-[#101B32]">{log.targetName}</td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        {log.details}
                        {log.reason && <div className="text-amber-700 font-medium">Sabab: {log.reason}</div>}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {log.actorName} ({log.actorRole})
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
