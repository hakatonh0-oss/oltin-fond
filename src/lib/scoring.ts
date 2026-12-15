import type {
  Certificate,
  CertificateCategory,
  CriteriaConfig,
  CuratorRecommendation,
  DisciplineStatus,
  FundStatus,
  Student,
  StudentEligibility,
  StudentScores,
} from '../types';
import { isCertificateExpired } from './dateUtils';

export const DEFAULT_CRITERIA_CONFIG: CriteriaConfig = {
  academicMax: 30,
  olympiadMax: 20,
  subjectCertMax: 20,
  itCertMax: 10,
  sportMax: 10,
  creativeMax: 10,
  oltinFondMin: 60,
  zaxiraMin: 50,
  minGradePercent: 80,
  activeQuarter: '2026-2027 · 2-chorak',
  updatedBy: 'Tizim standarti',
};

export interface RubricOption {
  subType: string;
  levelOrGrade: string;
  points: number;
}

export const RUBRIC_OPTIONS: Record<CertificateCategory, RubricOption[]> = {
  olympiad: [
    { subType: 'Xalqaro olimpiada', levelOrGrade: '1-o‘rin', points: 20 },
    { subType: 'Xalqaro olimpiada', levelOrGrade: '2-o‘rin', points: 20 },
    { subType: 'Xalqaro olimpiada', levelOrGrade: '3-o‘rin', points: 20 },
    { subType: 'Xalqaro olimpiada', levelOrGrade: 'Ishtirokchi', points: 12 },
    { subType: 'Respublika olimpiadasi', levelOrGrade: '1-o‘rin', points: 20 },
    { subType: 'Respublika olimpiadasi', levelOrGrade: '2-o‘rin', points: 18 },
    { subType: 'Respublika olimpiadasi', levelOrGrade: '3-o‘rin', points: 16 },
    { subType: 'Respublika olimpiadasi', levelOrGrade: 'Ishtirokchi', points: 8 },
    { subType: 'Viloyat olimpiadasi', levelOrGrade: '1-o‘rin', points: 14 },
    { subType: 'Viloyat olimpiadasi', levelOrGrade: '2-o‘rin', points: 12 },
    { subType: 'Viloyat olimpiadasi', levelOrGrade: '3-o‘rin', points: 10 },
    { subType: 'Viloyat olimpiadasi', levelOrGrade: 'Ishtirokchi', points: 4 },
    { subType: 'Tuman (shahar) bosqichi', levelOrGrade: '1-o‘rin', points: 8 },
    { subType: 'Tuman (shahar) bosqichi', levelOrGrade: '2-o‘rin', points: 6 },
    { subType: 'Tuman (shahar) bosqichi', levelOrGrade: '3-o‘rin', points: 5 },
    { subType: 'Tuman (shahar) bosqichi', levelOrGrade: 'Ishtirokchi', points: 2 },
    { subType: 'Litsey ichki bosqichi', levelOrGrade: '1-o‘rin', points: 4 },
    { subType: 'Litsey ichki bosqichi', levelOrGrade: '2-o‘rin', points: 3 },
    { subType: 'Litsey ichki bosqichi', levelOrGrade: '3-o‘rin', points: 2 },
  ],
  subject_cert: [
    { subType: 'Milliy sertifikat', levelOrGrade: 'A+', points: 10 },
    { subType: 'Milliy sertifikat', levelOrGrade: 'A', points: 8 },
    { subType: 'Milliy sertifikat', levelOrGrade: 'B+', points: 6 },
    { subType: 'Milliy sertifikat', levelOrGrade: 'B', points: 5 },
    { subType: 'Milliy sertifikat', levelOrGrade: 'C+ yoki C', points: 3 },
    { subType: 'IELTS / CEFR', levelOrGrade: 'IELTS 7.0+ yoki C1–C2', points: 10 },
    { subType: 'IELTS / CEFR', levelOrGrade: 'IELTS 6.0–6.5 yoki B2', points: 7 },
    { subType: 'IELTS / CEFR', levelOrGrade: 'IELTS 5.0–5.5 yoki B1', points: 4 },
    { subType: 'Boshqa xalqaro (SAT/TOEFL/TOPIK/JLPT/Goethe/DELF)', levelOrGrade: 'Yuqori daraja (B2+, SAT 1300+)', points: 10 },
    { subType: 'Boshqa xalqaro (SAT/TOEFL/TOPIK/JLPT/Goethe/DELF)', levelOrGrade: 'O‘rta daraja (B1, SAT 1100–1290)', points: 5 },
  ],
  it_cert: [
    { subType: 'Xalqaro IT sertifikati', levelOrGrade: 'Cisco / MOS / Google / Oracle / Python Institute', points: 6 },
    { subType: 'O‘quv markazi sertifikati', levelOrGrade: 'IT Park yoki akkreditatsiyadan o‘tgan markaz', points: 4 },
    { subType: 'Onlayn platforma kursi', levelOrGrade: 'Coursera / Stepik / Udemy tamomlaganlik', points: 2 },
    { subType: 'IT tanlovi va hakaton', levelOrGrade: 'Hakaton yoki dasturlash olimpiadasi sovrindori', points: 4 },
  ],
  sport: [
    { subType: 'Xalqaro musobaqa', levelOrGrade: 'Sovrindor yoki sport ustasi', points: 10 },
    { subType: 'Respublika musobaqasi', levelOrGrade: 'Sovrindor yoki sport ustaligiga nomzod', points: 8 },
    { subType: 'Viloyat musobaqasi', levelOrGrade: 'Sovrindor yoki 1-sport razryadi', points: 6 },
    { subType: 'Tuman (shahar) musobaqasi', levelOrGrade: 'Sovrindor', points: 4 },
    { subType: 'Litsey musobaqasi / Jismoniy tayyorgarlik', levelOrGrade: 'G‘olib yoki me’yorlar «a’lo»', points: 2 },
  ],
  creative: [
    { subType: 'Respublika ko‘rik-tanlovi', levelOrGrade: 'G‘olib', points: 10 },
    { subType: 'Viloyat ko‘rik-tanlovi', levelOrGrade: 'G‘olib', points: 7 },
    { subType: 'Tuman (shahar) ko‘rik-tanlovi', levelOrGrade: 'G‘olib', points: 4 },
    { subType: 'Ilmiy-ijodiy nashr', levelOrGrade: 'Ilmiy maqola yoki ijodiy ish nashr etilgan', points: 4 },
    { subType: 'Litsey madaniy-ijodiy faolligi', levelOrGrade: 'To‘garaklar va tadbirlarda faol ishtirok', points: 2 },
  ],
};

export function calculateCertificatePoints(
  category: CertificateCategory,
  subType: string,
  levelOrGrade: string
): number {
  const options = RUBRIC_OPTIONS[category] || [];
  const exact = options.find(
    (o) => o.subType === subType && o.levelOrGrade === levelOrGrade
  );
  if (exact) return exact.points;
  const byLevel = options.find((o) => o.levelOrGrade === levelOrGrade);
  return byLevel ? byLevel.points : 0;
}

export function calculateAcademicScore(avgGradePercent: number): number {
  if (avgGradePercent >= 96) return 30;
  if (avgGradePercent >= 89) return 25;
  if (avgGradePercent >= 86) return 20;
  if (avgGradePercent >= 80) return 15;
  return 0;
}

export function evaluateEligibility(params: {
  avgGradePercent: number;
  hasDisciplinaryPenalty: boolean;
  disciplineStatus: DisciplineStatus;
  curatorRecommendation: CuratorRecommendation;
  minGradePercent?: number;
}): StudentEligibility {
  const threshold = params.minGradePercent ?? 80;
  const academicPassed = params.avgGradePercent >= threshold;
  const disciplinePassed =
    !params.hasDisciplinaryPenalty && params.disciplineStatus !== 'intizomiy_jazo';
  const recommendationPassed = params.curatorRecommendation === 'ijobiy';

  return {
    academicPassed,
    disciplinePassed,
    recommendationPassed,
    allPassed: academicPassed && disciplinePassed && recommendationPassed,
  };
}

export function computeStudentEvaluation(params: {
  avgGradePercent: number;
  hasDisciplinaryPenalty: boolean;
  disciplineStatus: DisciplineStatus;
  curatorRecommendation: CuratorRecommendation;
  certificates: Certificate[];
  manualAdjustment?: number;
  manualAdjustmentReason?: string;
  manualAdjustedBy?: string;
  criteria?: CriteriaConfig;
}): {
  scores: StudentScores;
  eligibility: StudentEligibility;
  fundStatus: FundStatus;
  approvedCertCount: number;
  pendingCertCount: number;
} {
  const cfg = params.criteria ?? DEFAULT_CRITERIA_CONFIG;
  const academic = Math.min(cfg.academicMax, calculateAcademicScore(params.avgGradePercent));

  const validApproved = params.certificates.filter(
    (c) => c.approvalStatus === 'approved' && !isCertificateExpired(c.expiryDate)
  );
  const pendingCount = params.certificates.filter((c) => c.approvalStatus === 'pending').length;

  // Criterion 2: Olympiad — sum, max 20
  const olympiadSum = validApproved
    .filter((c) => c.category === 'olympiad')
    .reduce((acc, c) => acc + c.calculatedPoints, 0);
  const olympiad = Math.min(cfg.olympiadMax, olympiadSum);

  // Criterion 3: Subject Certs — sum, max 20 (non-expired only)
  const subjectSum = validApproved
    .filter((c) => c.category === 'subject_cert')
    .reduce((acc, c) => acc + c.calculatedPoints, 0);
  const subjectCert = Math.min(cfg.subjectCertMax, subjectSum);

  // Criterion 4: IT Certs — sum, max 10
  const itSum = validApproved
    .filter((c) => c.category === 'it_cert')
    .reduce((acc, c) => acc + c.calculatedPoints, 0);
  const itCert = Math.min(cfg.itCertMax, itSum);

  // Criterion 5: Sport — highest single result only, max 10
  const sportMaxVal = validApproved
    .filter((c) => c.category === 'sport')
    .reduce((max, c) => Math.max(max, c.calculatedPoints), 0);
  const sport = Math.min(cfg.sportMax, sportMaxVal);

  // Criterion 6: Creative — highest single result only, max 10
  const creativeMaxVal = validApproved
    .filter((c) => c.category === 'creative')
    .reduce((max, c) => Math.max(max, c.calculatedPoints), 0);
  const creative = Math.min(cfg.creativeMax, creativeMaxVal);

  const adj = params.manualAdjustment ?? 0;
  const rawTotal = academic + olympiad + subjectCert + itCert + sport + creative + adj;
  const total = Math.max(0, Math.min(100, rawTotal));

  const scores: StudentScores = {
    academic,
    olympiad,
    subjectCert,
    itCert,
    sport,
    creative,
    total,
    ...(adj !== 0
      ? {
          manualAdjustment: adj,
          manualAdjustmentReason: params.manualAdjustmentReason || '',
          manualAdjustedBy: params.manualAdjustedBy || '',
        }
      : {}),
  };

  const eligibility = evaluateEligibility({
    avgGradePercent: params.avgGradePercent,
    hasDisciplinaryPenalty: params.hasDisciplinaryPenalty,
    disciplineStatus: params.disciplineStatus,
    curatorRecommendation: params.curatorRecommendation,
    minGradePercent: cfg.minGradePercent,
  });

  let fundStatus: FundStatus = 'KIRITILMAYDI';
  if (eligibility.allPassed) {
    if (total >= cfg.oltinFondMin) {
      fundStatus = 'OLTIN_FOND';
    } else if (total >= cfg.zaxiraMin) {
      fundStatus = 'ZAXIRA';
    }
  } else {
    fundStatus = 'KIRITILMAYDI';
  }

  return {
    scores,
    eligibility,
    fundStatus,
    approvedCertCount: validApproved.length,
    pendingCertCount: pendingCount,
  };
}

export function sortStudentsForRanking(students: Student[]): Student[] {
  return [...students]
    .filter((s) => !s.archived)
    .sort((a, b) => {
      if (b.scores.total !== a.scores.total) {
        return b.scores.total - a.scores.total;
      }
      if (b.scores.academic !== a.scores.academic) {
        return b.scores.academic - a.scores.academic;
      }
      if (b.avgGradePercent !== a.avgGradePercent) {
        return b.avgGradePercent - a.avgGradePercent;
      }
      return a.lastName.localeCompare(b.lastName, 'uz');
    });
}

export const CATEGORY_LABELS: Record<CertificateCategory, string> = {
  olympiad: 'Fan olimpiadasi',
  subject_cert: 'Fan sertifikati',
  it_cert: 'IT sertifikati',
  sport: 'Sport yutug‘i',
  creative: 'Ijodiy faoliyat',
};

export const FUND_STATUS_LABELS: Record<FundStatus, string> = {
  OLTIN_FOND: 'OLTIN FOND',
  ZAXIRA: 'ZAXIRA',
  KIRITILMAYDI: 'KIRITILMAYDI',
};

export const DISCIPLINE_LABELS: Record<DisciplineStatus, string> = {
  namunali: 'Namunali',
  yaxshi: 'Yaxshi',
  ogohlantirish: 'Ogohlantirish mavjud',
  intizomiy_jazo: 'Intizomiy jazo / Huquqbuzarlik',
};

export const RECOMMENDATION_LABELS: Record<CuratorRecommendation, string> = {
  ijobiy: 'Ijobiy tavsifnoma',
  kutilmoqda: 'Kutilmoqda',
  salbiy: 'Salbiy tavsifnoma',
};

export const ROLE_LABELS = {
  super_admin: 'Super administrator',
  commission: 'Saralash komissiyasi',
  curator: 'Kurs rahbari',
  observer: 'Kuzatuvchi',
  pending: 'Tasdiq kutilmoqda',
} as const;
