import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type {
  AuditLog,
  Certificate,
  CertificateCategory,
  CertificateFile,
  CriteriaConfig,
  MonitoringDecision,
  QuarterSnapshot,
  StaffInvite,
  Student,
  UserAccount,
  UserRole,
} from '../types';
import { makeSafeId, sanitizeEmailDocId } from './dateUtils';
import { DEMO_STUDENTS_SEED } from './demoSeed';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  calculateCertificatePoints,
  computeStudentEvaluation,
  DEFAULT_CRITERIA_CONFIG,
} from './scoring';

const BOOTSTRAPPED_ADMIN_EMAIL = 'hakatonh0@gmail.com';

export async function syncCurrentUserProfile(): Promise<UserAccount | null> {
  const fbUser = auth.currentUser;
  if (!fbUser || !fbUser.email) return null;

  const uid = fbUser.uid;
  const email = fbUser.email;
  const userRef = doc(db, 'users', uid);

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserAccount;
    }

    let assignedRole: UserRole = 'pending';
    let assignedCourse = '';
    let assignedGroup = '';

    if (email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
      assignedRole = 'super_admin';
    } else {
      const inviteId = sanitizeEmailDocId(email);
      try {
        const inviteSnap = await getDoc(doc(db, 'staffInvites', inviteId));
        if (inviteSnap.exists()) {
          const inv = inviteSnap.data() as StaffInvite;
          assignedRole = inv.role;
          assignedCourse = inv.assignedCourse || '';
          assignedGroup = inv.assignedGroup || '';
        }
      } catch {
        // No invite found or not readable
      }
    }

    const newProfile: UserAccount = {
      uid,
      email,
      displayName: (fbUser.displayName || email.split('@')[0]).slice(0, 120),
      role: assignedRole,
      assignedCourse,
      assignedGroup,
      status: 'active',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(userRef, newProfile);
    return newProfile;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function fetchCriteriaConfig(): Promise<CriteriaConfig> {
  try {
    const snap = await getDoc(doc(db, 'criteriaConfig', 'official'));
    if (snap.exists()) {
      return snap.data() as CriteriaConfig;
    }
    return DEFAULT_CRITERIA_CONFIG;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'criteriaConfig/official');
  }
}

export async function saveCriteriaConfig(
  config: CriteriaConfig,
  actor: UserAccount
): Promise<void> {
  try {
    await setDoc(doc(db, 'criteriaConfig', 'official'), {
      ...config,
      updatedBy: actor.displayName,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'CRITERIA_UPDATED',
      targetType: 'criteria',
      targetId: 'official',
      targetName: 'Baholash mezonlari',
      details: `Faol chorak: ${config.activeQuarter}, Oltin fond chegarasi: ${config.oltinFondMin} ball, Zaxira: ${config.zaxiraMin} ball`,
      actor,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'criteriaConfig/official');
  }
}

export async function fetchStudents(user: UserAccount): Promise<Student[]> {
  try {
    let q;
    if (user.role === 'observer') {
      q = query(
        collection(db, 'students'),
        where('archived', '==', false),
        limit(300)
      );
    } else if (user.role === 'curator' && user.assignedCourse) {
      q = query(
        collection(db, 'students'),
        where('course', '==', user.assignedCourse),
        limit(300)
      );
    } else {
      q = query(collection(db, 'students'), limit(400));
    }

    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Student);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'students');
  }
}

export async function fetchCertificates(user: UserAccount): Promise<Certificate[]> {
  try {
    const q =
      user.role === 'observer'
        ? query(
            collection(db, 'certificates'),
            where('approvalStatus', '==', 'approved'),
            limit(500)
          )
        : query(collection(db, 'certificates'), limit(600));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Certificate);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'certificates');
  }
}

export async function fetchQuarterSnapshots(): Promise<QuarterSnapshot[]> {
  try {
    const q = query(collection(db, 'quarterSnapshots'), limit(500));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as QuarterSnapshot);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'quarterSnapshots');
  }
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const q = query(
      collection(db, 'auditLogs'),
      orderBy('createdAt', 'desc'),
      limit(150)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AuditLog);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'auditLogs');
  }
}

export async function fetchUsersAndInvites(): Promise<{
  users: UserAccount[];
  invites: StaffInvite[];
}> {
  try {
    const [uSnap, iSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(200))),
      getDocs(query(collection(db, 'staffInvites'), limit(200))),
    ]);
    return {
      users: uSnap.docs.map((d) => d.data() as UserAccount),
      invites: iSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StaffInvite, 'id'>) })),
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }
}

export async function appendAuditLog(params: {
  action: string;
  targetType: AuditLog['targetType'];
  targetId: string;
  targetName: string;
  details: string;
  reason?: string;
  actor: UserAccount;
}): Promise<void> {
  const logId = makeSafeId('log');
  try {
    await setDoc(doc(db, 'auditLogs', logId), {
      id: logId,
      action: params.action.slice(0, 80),
      targetType: params.targetType,
      targetId: params.targetId.slice(0, 128),
      targetName: params.targetName.slice(0, 200),
      details: params.details.slice(0, 1000),
      ...(params.reason ? { reason: params.reason.slice(0, 500) } : {}),
      actorUid: params.actor.uid,
      actorName: params.actor.displayName.slice(0, 120),
      actorRole: params.actor.role,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `auditLogs/${logId}`);
  }
}

export async function createOrUpdateStudent(
  input: Omit<
    Student,
    | 'id'
    | 'scores'
    | 'eligibility'
    | 'fundStatus'
    | 'approvedCertCount'
    | 'pendingCertCount'
    | 'createdBy'
    | 'createdAt'
    | 'updatedAt'
  > & { id?: string },
  existingCerts: Certificate[],
  criteria: CriteriaConfig,
  actor: UserAccount,
  manualOverride?: { adjustment: number; reason: string }
): Promise<Student> {
  const isNew = !input.id;
  const studentId = input.id || makeSafeId('stu');
  const evaluation = computeStudentEvaluation({
    avgGradePercent: input.avgGradePercent,
    hasDisciplinaryPenalty: input.hasDisciplinaryPenalty,
    disciplineStatus: input.disciplineStatus,
    curatorRecommendation: input.curatorRecommendation,
    certificates: existingCerts,
    manualAdjustment: manualOverride?.adjustment,
    manualAdjustmentReason: manualOverride?.reason,
    manualAdjustedBy: manualOverride ? actor.displayName : undefined,
    criteria,
  });

  const payload: Record<string, unknown> = {
    id: studentId,
    studentCode: input.studentCode.trim().slice(0, 40),
    lastName: input.lastName.trim().slice(0, 80),
    firstName: input.firstName.trim().slice(0, 80),
    middleName: (input.middleName || '').trim().slice(0, 80),
    birthDate: input.birthDate || '',
    course: input.course,
    group: input.group.trim().slice(0, 40),
    curatorName: input.curatorName.trim().slice(0, 120),
    avgGradePercent: Number(input.avgGradePercent),
    disciplineStatus: input.disciplineStatus,
    hasDisciplinaryPenalty: Boolean(
      input.hasDisciplinaryPenalty || input.disciplineStatus === 'intizomiy_jazo'
    ),
    curatorRecommendation: input.curatorRecommendation,
    curatorRecommendationText: (input.curatorRecommendationText || '').slice(0, 1500),
    psychologistConclusion: (input.psychologistConclusion || '').slice(0, 1500),
    photoUrl: (input.photoUrl || '').slice(0, 250000),
    quarter: input.quarter || criteria.activeQuarter,
    scores: evaluation.scores,
    eligibility: evaluation.eligibility,
    fundStatus: evaluation.fundStatus,
    approvedCertCount: evaluation.approvedCertCount,
    pendingCertCount: evaluation.pendingCertCount,
    warningCount: input.warningCount ?? 0,
    monitoringStatus: input.monitoringStatus ?? 'faol',
    archived: Boolean(input.archived),
    isDemo: Boolean(input.isDemo),
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      payload.createdBy = actor.uid;
      payload.createdAt = serverTimestamp();
      await setDoc(doc(db, 'students', studentId), payload);
      await appendAuditLog({
        action: 'STUDENT_CREATED',
        targetType: 'student',
        targetId: studentId,
        targetName: `${input.lastName} ${input.firstName}`,
        details: `Yangi o‘quvchi qo‘shildi (${input.course}, ${input.group}, ${input.avgGradePercent}%)`,
        actor,
      });
    } else {
      await updateDoc(doc(db, 'students', studentId), payload);
      await appendAuditLog({
        action: manualOverride ? 'SCORE_MANUAL_EDIT' : 'STUDENT_UPDATED',
        targetType: 'student',
        targetId: studentId,
        targetName: `${input.lastName} ${input.firstName}`,
        details: manualOverride
          ? `Ball qo‘lda tuzatildi (${manualOverride.adjustment >= 0 ? '+' : ''}${manualOverride.adjustment} ball). Yangi jami: ${evaluation.scores.total}`
          : `O‘quvchi ma’lumotlari yangilandi (o‘zlashtirish: ${input.avgGradePercent}%, jami: ${evaluation.scores.total})`,
        reason: manualOverride?.reason,
        actor,
      });
    }
    return payload as unknown as Student;
  } catch (err) {
    handleFirestoreError(
      err,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      `students/${studentId}`
    );
  }
}

export async function archiveStudent(
  student: Student,
  archived: boolean,
  actor: UserAccount
): Promise<void> {
  try {
    await updateDoc(doc(db, 'students', student.id), {
      archived,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: archived ? 'STUDENT_ARCHIVED' : 'STUDENT_RESTORED',
      targetType: 'student',
      targetId: student.id,
      targetName: `${student.lastName} ${student.firstName}`,
      details: archived ? 'O‘quvchi arxivlandi' : 'O‘quvchi arxivdan tiklandi',
      actor,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `students/${student.id}`);
  }
}

export async function recalculateAndSaveStudent(
  student: Student,
  allCertificates: Certificate[],
  criteria: CriteriaConfig
): Promise<void> {
  const studentCerts = allCertificates.filter((c) => c.studentId === student.id);
  const evaluation = computeStudentEvaluation({
    avgGradePercent: student.avgGradePercent,
    hasDisciplinaryPenalty: student.hasDisciplinaryPenalty,
    disciplineStatus: student.disciplineStatus,
    curatorRecommendation: student.curatorRecommendation,
    certificates: studentCerts,
    manualAdjustment: student.scores.manualAdjustment,
    manualAdjustmentReason: student.scores.manualAdjustmentReason,
    manualAdjustedBy: student.scores.manualAdjustedBy,
    criteria,
  });

  try {
    await updateDoc(doc(db, 'students', student.id), {
      scores: evaluation.scores,
      eligibility: evaluation.eligibility,
      fundStatus: evaluation.fundStatus,
      approvedCertCount: evaluation.approvedCertCount,
      pendingCertCount: evaluation.pendingCertCount,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `students/${student.id}`);
  }
}

export async function uploadCertificateWithFile(params: {
  student: Student;
  existingCertificates: Certificate[];
  title: string;
  category: CertificateCategory;
  subType: string;
  levelOrGrade: string;
  issuer: string;
  issueDate: string;
  expiryDate?: string;
  file?: {
    dataUrl: string;
    mimeType: 'application/pdf' | 'image/jpeg' | 'image/jpg' | 'image/png';
    fileName: string;
    fileSize: number;
  };
  criteria: CriteriaConfig;
  actor: UserAccount;
}): Promise<Certificate> {
  const dedupeKey = `${params.student.id}::${params.category}::${params.title
    .trim()
    .toLowerCase()}::${params.issueDate}`.slice(0, 250);

  const duplicate = params.existingCertificates.find(
    (c) => c.studentId === params.student.id && c.dedupeKey === dedupeKey
  );
  if (duplicate) {
    throw new Error(
      'Diqqat! Ushbu o‘quvchiga aynan shu nomdagi va sanadagi hujjat avval kiritilgan (takroriy hujjat taqiqlangan).'
    );
  }

  const certId = makeSafeId('cert');
  const fileId = params.file ? makeSafeId('file') : '';
  const calculatedPoints = calculateCertificatePoints(
    params.category,
    params.subType,
    params.levelOrGrade
  );

  try {
    if (params.file && fileId) {
      await setDoc(doc(db, 'certificateFiles', fileId), {
        id: fileId,
        studentId: params.student.id,
        fileName: params.file.fileName.slice(0, 200),
        mimeType: params.file.mimeType,
        dataUrl: params.file.dataUrl,
        uploadedBy: params.actor.uid,
        createdAt: serverTimestamp(),
      });
    }

    const certPayload: Record<string, unknown> = {
      id: certId,
      studentId: params.student.id,
      studentName: `${params.student.lastName} ${params.student.firstName}`.slice(0, 200),
      studentCourse: params.student.course,
      studentGroup: params.student.group,
      title: params.title.trim().slice(0, 200),
      category: params.category,
      subType: params.subType.slice(0, 100),
      levelOrGrade: params.levelOrGrade.slice(0, 100),
      issuer: params.issuer.trim().slice(0, 160),
      issueDate: params.issueDate,
      expiryDate: params.expiryDate || '',
      dedupeKey,
      calculatedPoints,
      approvalStatus: 'pending',
      rejectionReason: '',
      fileId,
      fileName: params.file?.fileName || '',
      fileMimeType: params.file?.mimeType || '',
      fileSize: params.file?.fileSize || 0,
      quarter: params.criteria.activeQuarter,
      isDemo: params.student.isDemo,
      uploadedBy: params.actor.uid,
      uploadedByName: params.actor.displayName.slice(0, 120),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };

    await setDoc(doc(db, 'certificates', certId), certPayload);
    await updateDoc(doc(db, 'students', params.student.id), {
      pendingCertCount: (params.student.pendingCertCount || 0) + 1,
      updatedAt: serverTimestamp(),
    });

    await appendAuditLog({
      action: 'CERT_UPLOADED',
      targetType: 'certificate',
      targetId: certId,
      targetName: params.title,
      details: `${params.student.lastName} ${params.student.firstName} uchun yangi hujjat yuklandi (${calculatedPoints} ballga da’vo)`,
      actor: params.actor,
    });

    return certPayload as unknown as Certificate;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `certificates/${certId}`);
  }
}

export async function reviewCertificate(params: {
  cert: Certificate;
  student: Student;
  allCertificates: Certificate[];
  decision: 'approved' | 'rejected';
  rejectionReason?: string;
  adjustedPoints?: number;
  criteria: CriteriaConfig;
  actor: UserAccount;
}): Promise<void> {
  const newPoints =
    params.adjustedPoints !== undefined
      ? Math.max(0, Math.min(20, params.adjustedPoints))
      : params.cert.calculatedPoints;

  try {
    await updateDoc(doc(db, 'certificates', params.cert.id), {
      approvalStatus: params.decision,
      rejectionReason:
        params.decision === 'rejected'
          ? (params.rejectionReason || 'Mezonga mos emas').slice(0, 500)
          : '',
      reviewedBy: params.actor.displayName.slice(0, 120),
      reviewedByUid: params.actor.uid,
      reviewedAt: new Date().toISOString().slice(0, 10),
      calculatedPoints: newPoints,
      updatedAt: serverTimestamp(),
    });

    const updatedCerts = params.allCertificates.map((c) =>
      c.id === params.cert.id
        ? { ...c, approvalStatus: params.decision, calculatedPoints: newPoints }
        : c
    );

    await recalculateAndSaveStudent(params.student, updatedCerts, params.criteria);

    await appendAuditLog({
      action: params.decision === 'approved' ? 'CERT_APPROVED' : 'CERT_REJECTED',
      targetType: 'certificate',
      targetId: params.cert.id,
      targetName: params.cert.title,
      details:
        params.decision === 'approved'
          ? `${params.cert.studentName} hujjati tasdiqlandi (+${newPoints} ball)`
          : `${params.cert.studentName} hujjati rad etildi`,
      reason: params.decision === 'rejected' ? params.rejectionReason : undefined,
      actor: params.actor,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `certificates/${params.cert.id}`);
  }
}

export async function deleteCertificateAndFile(params: {
  cert: Certificate;
  student?: Student;
  allCertificates: Certificate[];
  criteria: CriteriaConfig;
  actor: UserAccount;
}): Promise<void> {
  try {
    await deleteDoc(doc(db, 'certificates', params.cert.id));
    if (params.cert.fileId) {
      try {
        await deleteDoc(doc(db, 'certificateFiles', params.cert.fileId));
      } catch {
        // File might not exist for demo records
      }
    }
    if (params.student) {
      const remaining = params.allCertificates.filter((c) => c.id !== params.cert.id);
      await recalculateAndSaveStudent(params.student, remaining, params.criteria);
    }
    await appendAuditLog({
      action: 'CERT_DELETED',
      targetType: 'certificate',
      targetId: params.cert.id,
      targetName: params.cert.title,
      details: `${params.cert.studentName} hujjati tizimdan o‘chirildi`,
      actor: params.actor,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `certificates/${params.cert.id}`);
  }
}

export async function fetchCertificateFile(fileId: string): Promise<CertificateFile | null> {
  if (!fileId) return null;
  try {
    const snap = await getDoc(doc(db, 'certificateFiles', fileId));
    return snap.exists() ? (snap.data() as CertificateFile) : null;
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `certificateFiles/${fileId}`);
  }
}

export async function recordQuarterMonitoringBatch(params: {
  quarterName: string;
  students: Student[];
  actor: UserAccount;
}): Promise<number> {
  let count = 0;
  for (const s of params.students.filter((st) => !st.archived)) {
    const lowGradeOrScore = s.avgGradePercent < 80 || s.scores.total < 60;
    let nextWarnings = s.warningCount || 0;
    let decision: MonitoringDecision = 'saqlandi';
    let nextStatus = s.monitoringStatus || 'faol';

    if (s.hasDisciplinaryPenalty || s.disciplineStatus === 'intizomiy_jazo') {
      decision = 'chiqarishga_tavsiya';
      nextStatus = 'chiqarishga_tavsiya';
      nextWarnings = nextWarnings + 1;
    } else if (lowGradeOrScore && s.fundStatus === 'OLTIN_FOND') {
      nextWarnings = nextWarnings + 1;
      if (nextWarnings >= 2) {
        decision = 'chiqarishga_tavsiya';
        nextStatus = 'chiqarishga_tavsiya';
      } else {
        decision = 'ogohlantirish';
        nextStatus = 'ogohlantirish';
      }
    } else if (s.fundStatus === 'ZAXIRA' && s.scores.total >= 60 && s.eligibility.allPassed) {
      decision = 'zaxiradan_qabul';
      nextStatus = 'faol';
      nextWarnings = 0;
    } else if (!lowGradeOrScore && s.eligibility.allPassed) {
      nextWarnings = 0;
      nextStatus = 'faol';
      decision = 'saqlandi';
    } else if (lowGradeOrScore) {
      nextWarnings = nextWarnings + 1;
      decision = nextWarnings >= 2 ? 'chiqarishga_tavsiya' : 'ogohlantirish';
      nextStatus = nextWarnings >= 2 ? 'chiqarishga_tavsiya' : 'ogohlantirish';
    }

    const snapId = makeSafeId('qsnap');
    try {
      await setDoc(doc(db, 'quarterSnapshots', snapId), {
        id: snapId,
        quarter: params.quarterName.slice(0, 40),
        studentId: s.id,
        studentName: `${s.lastName} ${s.firstName}`.slice(0, 200),
        studentCode: s.studentCode,
        course: s.course,
        group: s.group,
        avgGradePercent: s.avgGradePercent,
        scores: s.scores,
        fundStatus: s.fundStatus,
        monitoringDecision: decision,
        warningStreak: nextWarnings,
        hasDisciplinaryPenalty: s.hasDisciplinaryPenalty,
        note: `Avtomatik choraklik hisob-kitob (${params.quarterName})`,
        recordedBy: params.actor.displayName,
        recordedByUid: params.actor.uid,
        isDemo: s.isDemo,
        createdAt: serverTimestamp(),
      });

      await updateDoc(doc(db, 'students', s.id), {
        warningCount: nextWarnings,
        monitoringStatus: nextStatus,
        quarter: params.quarterName,
        updatedAt: serverTimestamp(),
      });
      count++;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `quarterSnapshots/${snapId}`);
    }
  }

  await appendAuditLog({
    action: 'QUARTER_CLOSED',
    targetType: 'quarter',
    targetId: makeSafeId('q'),
    targetName: params.quarterName,
    details: `${count} nafar o‘quvchi bo‘yicha choraklik monitoring natijalari saqlandi`,
    actor: params.actor,
  });

  return count;
}

export async function executeExclusionDecision(params: {
  student: Student;
  decision: 'chiqarildi' | 'faol';
  reason: string;
  actor: UserAccount;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'students', params.student.id), {
      monitoringStatus: params.decision,
      ...(params.decision === 'chiqarildi' ? { fundStatus: 'KIRITILMAYDI' } : {}),
      ...(params.decision === 'faol' ? { warningCount: 0 } : {}),
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'MONITORING_DECISION',
      targetType: 'student',
      targetId: params.student.id,
      targetName: `${params.student.lastName} ${params.student.firstName}`,
      details:
        params.decision === 'chiqarildi'
          ? 'O‘quvchi Oltin fond tarkibidan chiqarildi'
          : 'O‘quvchining Oltin fond maqomi tiklandi / saqlandi',
      reason: params.reason,
      actor: params.actor,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `students/${params.student.id}`);
  }
}

export async function inviteOrUpdateStaff(params: {
  email: string;
  displayName: string;
  role: Exclude<UserRole, 'pending'>;
  assignedCourse?: string;
  assignedGroup?: string;
  actor: UserAccount;
}): Promise<void> {
  const emailLower = params.email.trim().toLowerCase();
  const inviteId = sanitizeEmailDocId(emailLower);
  try {
    const inviteRef = doc(db, 'staffInvites', inviteId);
    const existing = await getDoc(inviteRef);
    if (existing.exists()) {
      await updateDoc(inviteRef, {
        displayName: params.displayName.trim().slice(0, 120),
        role: params.role,
        assignedCourse: params.assignedCourse || '',
        assignedGroup: params.assignedGroup || '',
      });
    } else {
      await setDoc(inviteRef, {
        email: emailLower,
        displayName: params.displayName.trim().slice(0, 120),
        role: params.role,
        assignedCourse: params.assignedCourse || '',
        assignedGroup: params.assignedGroup || '',
        createdBy: params.actor.uid,
        createdAt: serverTimestamp(),
      });
    }
    await appendAuditLog({
      action: 'STAFF_INVITED',
      targetType: 'user',
      targetId: inviteId,
      targetName: emailLower,
      details: `Xodimga «${params.role}» roli biriktirildi`,
      actor: params.actor,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `staffInvites/${inviteId}`);
  }
}

export async function updateUserAccountRole(params: {
  targetUser: UserAccount;
  role: UserRole;
  status: 'active' | 'disabled';
  assignedCourse: string;
  assignedGroup: string;
  actor: UserAccount;
}): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', params.targetUser.uid), {
      role: params.role,
      status: params.status,
      assignedCourse: params.assignedCourse,
      assignedGroup: params.assignedGroup,
      updatedAt: serverTimestamp(),
    });
    await appendAuditLog({
      action: 'ROLE_UPDATED',
      targetType: 'user',
      targetId: params.targetUser.uid,
      targetName: params.targetUser.email,
      details: `Rol: ${params.role}, Holat: ${params.status}`,
      actor: params.actor,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${params.targetUser.uid}`);
  }
}

export async function seedDemoDataset(
  criteria: CriteriaConfig,
  actor: UserAccount
): Promise<void> {
  try {
    for (const seed of DEMO_STUDENTS_SEED) {
      const builtCerts: Certificate[] = seed.certificates.map((c, idx) => {
        const pts = calculateCertificatePoints(c.category, c.subType, c.levelOrGrade);
        const certId = `${seed.id}_cert_${idx + 1}`;
        return {
          id: certId,
          studentId: seed.id,
          studentName: `${seed.lastName} ${seed.firstName}`,
          studentCourse: seed.course,
          studentGroup: seed.group,
          title: c.title,
          category: c.category,
          subType: c.subType,
          levelOrGrade: c.levelOrGrade,
          issuer: c.issuer,
          issueDate: c.issueDate,
          expiryDate: c.expiryDate,
          dedupeKey: `${seed.id}::${c.category}::${c.title.toLowerCase()}::${c.issueDate}`,
          calculatedPoints: pts,
          approvalStatus: c.approvalStatus,
          rejectionReason: c.rejectionReason || '',
          reviewedBy: c.approvalStatus !== 'pending' ? actor.displayName : '',
          reviewedByUid: c.approvalStatus !== 'pending' ? actor.uid : '',
          reviewedAt: c.approvalStatus !== 'pending' ? '2026-11-15' : '',
          fileId: '',
          fileName: `${seed.studentCode}_hujjat_${idx + 1}.pdf`,
          fileMimeType: 'application/pdf',
          fileSize: 0,
          quarter: criteria.activeQuarter,
          isDemo: true,
          uploadedBy: actor.uid,
          uploadedByName: actor.displayName,
        };
      });

      const evaluation = computeStudentEvaluation({
        avgGradePercent: seed.avgGradePercent,
        hasDisciplinaryPenalty: seed.hasDisciplinaryPenalty,
        disciplineStatus: seed.disciplineStatus,
        curatorRecommendation: seed.curatorRecommendation,
        certificates: builtCerts,
        criteria,
      });

      const monitoringStatus =
        seed.hasDisciplinaryPenalty || seed.warningCount >= 2
          ? 'chiqarishga_tavsiya'
          : seed.warningCount === 1
          ? 'ogohlantirish'
          : 'faol';

      await setDoc(doc(db, 'students', seed.id), {
        id: seed.id,
        studentCode: seed.studentCode,
        lastName: seed.lastName,
        firstName: seed.firstName,
        middleName: seed.middleName,
        birthDate: seed.birthDate,
        course: seed.course,
        group: seed.group,
        curatorName: seed.curatorName,
        avgGradePercent: seed.avgGradePercent,
        disciplineStatus: seed.disciplineStatus,
        hasDisciplinaryPenalty: seed.hasDisciplinaryPenalty,
        curatorRecommendation: seed.curatorRecommendation,
        curatorRecommendationText: seed.curatorRecommendationText,
        psychologistConclusion: seed.psychologistConclusion,
        photoUrl: seed.photoUrl,
        quarter: criteria.activeQuarter,
        scores: evaluation.scores,
        eligibility: evaluation.eligibility,
        fundStatus: evaluation.fundStatus,
        approvedCertCount: evaluation.approvedCertCount,
        pendingCertCount: evaluation.pendingCertCount,
        warningCount: seed.warningCount,
        monitoringStatus,
        archived: false,
        isDemo: true,
        createdBy: actor.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      const batch = writeBatch(db);
      for (const cert of builtCerts) {
        batch.set(doc(db, 'certificates', cert.id), {
          ...cert,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      seed.previousQuarters.forEach((pq, idx) => {
        const snapId = `${seed.id}_q_${idx + 1}`;
        batch.set(doc(db, 'quarterSnapshots', snapId), {
          id: snapId,
          quarter: pq.quarter,
          studentId: seed.id,
          studentName: `${seed.lastName} ${seed.firstName}`,
          studentCode: seed.studentCode,
          course: seed.course,
          group: seed.group,
          avgGradePercent: pq.avgGradePercent,
          scores: {
            ...evaluation.scores,
            total: pq.totalScore,
          },
          fundStatus:
            pq.totalScore >= 60
              ? 'OLTIN_FOND'
              : pq.totalScore >= 50
              ? 'ZAXIRA'
              : 'KIRITILMAYDI',
          monitoringDecision: pq.decision,
          warningStreak: pq.warningStreak,
          hasDisciplinaryPenalty: seed.hasDisciplinaryPenalty,
          note: 'Namuna tarixiy chorak natijasi',
          recordedBy: actor.displayName,
          recordedByUid: actor.uid,
          isDemo: true,
          createdAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }

    await appendAuditLog({
      action: 'DEMO_SEEDED',
      targetType: 'student',
      targetId: 'demo_batch',
      targetName: 'Namuna ma’lumotlar bazasi',
      details: '8 nafar namuna o‘quvchi va ularning sertifikatlari alohida «Namuna» belgisi bilan yuklandi',
      actor,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'students');
  }
}

export async function clearDemoDataset(actor: UserAccount): Promise<void> {
  try {
    const [stuSnap, certSnap, qSnap] = await Promise.all([
      getDocs(query(collection(db, 'students'), where('isDemo', '==', true), limit(100))),
      getDocs(query(collection(db, 'certificates'), where('isDemo', '==', true), limit(200))),
      getDocs(query(collection(db, 'quarterSnapshots'), where('isDemo', '==', true), limit(200))),
    ]);

    const batch = writeBatch(db);
    stuSnap.docs.forEach((d) => batch.delete(d.ref));
    certSnap.docs.forEach((d) => batch.delete(d.ref));
    qSnap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();

    await appendAuditLog({
      action: 'DEMO_CLEARED',
      targetType: 'student',
      targetId: 'demo_batch',
      targetName: 'Namuna ma’lumotlar',
      details: 'Barcha namuna (demo) yozuvlar tozalandi',
      actor,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'students');
  }
}
