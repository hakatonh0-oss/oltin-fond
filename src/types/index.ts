export type UserRole = 'super_admin' | 'commission' | 'curator' | 'observer' | 'pending';

export interface UserAccount {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  assignedCourse?: string;
  assignedGroup?: string;
  status: 'active' | 'disabled';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffInvite {
  id: string;
  email: string;
  displayName: string;
  role: Exclude<UserRole, 'pending'>;
  assignedCourse?: string;
  assignedGroup?: string;
  createdBy: string;
  createdAt?: unknown;
}

export type DisciplineStatus = 'namunali' | 'yaxshi' | 'ogohlantirish' | 'intizomiy_jazo';
export type CuratorRecommendation = 'ijobiy' | 'kutilmoqda' | 'salbiy';
export type FundStatus = 'OLTIN_FOND' | 'ZAXIRA' | 'KIRITILMAYDI';
export type MonitoringStatus = 'faol' | 'ogohlantirish' | 'chiqarishga_tavsiya' | 'chiqarilgan';

export interface StudentScores {
  academic: number; // max 30
  olympiad: number; // max 20
  subjectCert: number; // max 20
  itCert: number; // max 10
  sport: number; // max 10
  creative: number; // max 10
  total: number; // max 100
  manualAdjustment?: number;
  manualAdjustmentReason?: string;
  manualAdjustedBy?: string;
}

export interface StudentEligibility {
  academicPassed: boolean;
  disciplinePassed: boolean;
  recommendationPassed: boolean;
  allPassed: boolean;
}

export interface Student {
  id: string;
  studentCode: string;
  lastName: string;
  firstName: string;
  middleName: string;
  birthDate: string; // YYYY-MM-DD
  course: string; // e.g. '1-kurs', '2-kurs'
  group: string; // e.g. 'AT-101'
  curatorName: string;
  avgGradePercent: number;
  disciplineStatus: DisciplineStatus;
  hasDisciplinaryPenalty: boolean;
  curatorRecommendation: CuratorRecommendation;
  curatorRecommendationText?: string;
  psychologistConclusion?: string;
  photoUrl?: string;
  quarter: string;
  scores: StudentScores;
  eligibility: StudentEligibility;
  fundStatus: FundStatus;
  approvedCertCount: number;
  pendingCertCount: number;
  warningCount: number;
  monitoringStatus: MonitoringStatus;
  archived: boolean;
  isDemo: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CertificateCategory = 'olympiad' | 'subject_cert' | 'it_cert' | 'sport' | 'creative';
export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface Certificate {
  id: string;
  studentId: string;
  studentName: string;
  studentCourse: string;
  studentGroup: string;
  title: string;
  category: CertificateCategory;
  subType: string;
  levelOrGrade: string;
  issuer: string;
  issueDate: string; // YYYY-MM-DD
  expiryDate?: string; // YYYY-MM-DD or ''
  dedupeKey: string;
  calculatedPoints: number;
  approvalStatus: ApprovalStatus;
  rejectionReason?: string;
  reviewedBy?: string;
  reviewedByUid?: string;
  reviewedAt?: string;
  fileId?: string;
  fileName?: string;
  fileMimeType?: string;
  fileSize?: number;
  quarter: string;
  isDemo: boolean;
  uploadedBy: string;
  uploadedByName: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CertificateFile {
  id: string;
  studentId: string;
  fileName: string;
  mimeType: 'application/pdf' | 'image/jpeg' | 'image/jpg' | 'image/png';
  dataUrl: string;
  uploadedBy: string;
  createdAt?: unknown;
}

export type MonitoringDecision =
  | 'saqlandi'
  | 'ogohlantirish'
  | 'chiqarishga_tavsiya'
  | 'chiqarildi'
  | 'zaxiradan_qabul';

export interface QuarterSnapshot {
  id: string;
  quarter: string;
  studentId: string;
  studentName: string;
  studentCode: string;
  course: string;
  group: string;
  avgGradePercent: number;
  scores: StudentScores;
  fundStatus: FundStatus;
  monitoringDecision: MonitoringDecision;
  warningStreak: number;
  hasDisciplinaryPenalty: boolean;
  note?: string;
  recordedBy: string;
  recordedByUid: string;
  isDemo: boolean;
  createdAt?: unknown;
}

export interface AuditLog {
  id: string;
  action: string;
  targetType: 'student' | 'certificate' | 'user' | 'quarter' | 'criteria';
  targetId: string;
  targetName: string;
  details: string;
  reason?: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  createdAt?: unknown;
}

export interface CriteriaConfig {
  academicMax: number;
  olympiadMax: number;
  subjectCertMax: number;
  itCertMax: number;
  sportMax: number;
  creativeMax: number;
  oltinFondMin: number;
  zaxiraMin: number;
  minGradePercent: number;
  activeQuarter: string;
  updatedBy: string;
  updatedAt?: unknown;
}

export type ActivePage =
  | 'dashboard'
  | 'students'
  | 'profile'
  | 'ranking'
  | 'certificates'
  | 'commission'
  | 'monitoring'
  | 'reports'
  | 'admin';
