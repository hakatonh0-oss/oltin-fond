import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import JSZip from 'jszip';
import {
  BorderStyle,
  Document,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import type { Certificate, QuarterSnapshot, Student } from '../types';
import { formatUzDate } from './dateUtils';
import {
  CATEGORY_LABELS,
  DISCIPLINE_LABELS,
  FUND_STATUS_LABELS,
  RECOMMENDATION_LABELS,
  sortStudentsForRanking,
} from './scoring';

function normalizePdfText(input: string): string {
  return (input || '')
    .replace(/[‘’ʻʼ`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/—/g, '-')
    .replace(/–/g, '-');
}

export type ReportType =
  | 'oltin_fond_list'
  | 'zaxira_list'
  | 'rejected_list'
  | 'student_sheet'
  | 'all_certificates'
  | 'course_stats'
  | 'quarterly_ranking'
  | 'commission_summary';

export interface ReportMetadata {
  id: ReportType;
  title: string;
  description: string;
}

export const REPORT_TYPES: ReportMetadata[] = [
  {
    id: 'oltin_fond_list',
    title: '1. Oltin fond a’zolarining to‘liq ro‘yxati',
    description: '60+ ball to‘plagan va barcha 3 ta kirish shartini bajargan o‘quvchilar.',
  },
  {
    id: 'zaxira_list',
    title: '2. Zaxiradagi o‘quvchilar ro‘yxati',
    description: '50–59 ball to‘plagan va kirish shartlariga javob beruvchi nomzodlar.',
  },
  {
    id: 'rejected_list',
    title: '3. Saralashdan o‘tmagan o‘quvchilar ro‘yxati',
    description: '50 balldan kam to‘plagan yoki majburiy kirish shartlarini bajarmaganlar.',
  },
  {
    id: 'student_sheet',
    title: '4. O‘quvchining batafsil baholash varaqasi',
    description: 'Tanlangan o‘quvchining 6 mezon bo‘yicha ballari va sertifikatlari.',
  },
  {
    id: 'all_certificates',
    title: '5. O‘quvchilarning barcha sertifikatlari ro‘yxati',
    description: 'Yuklangan barcha olimpiada, fan, IT, sport va ijodiy hujjatlar reestri.',
  },
  {
    id: 'course_stats',
    title: '6. Kurslar kesimidagi statistika',
    description: '1-kurs va 2-kurslar bo‘yicha natijalar hamda o‘rtacha ko‘rsatkichlar.',
  },
  {
    id: 'quarterly_ranking',
    title: '7. Choraklik reyting',
    description: 'Umumiy ball va ustuvorlik bo‘yicha kamayish tartibidagi rasmiy reyting.',
  },
  {
    id: 'commission_summary',
    title: '8. Komissiya uchun yakuniy hisobot',
    description: 'Umumiy statistik xulosa, tasdiqlangan hujjatlar va tavsiyalar.',
  },
];

export function exportReportToExcel(
  type: ReportType,
  students: Student[],
  certificates: Certificate[],
  snapshots: QuarterSnapshot[],
  selectedStudentId?: string,
  activeQuarter = '2026-2027 · 2-chorak'
): void {
  const wb = XLSX.utils.book_new();
  const ranked = sortStudentsForRanking(students);

  if (type === 'oltin_fond_list' || type === 'zaxira_list' || type === 'rejected_list' || type === 'quarterly_ranking') {
    const filtered =
      type === 'oltin_fond_list'
        ? ranked.filter((s) => s.fundStatus === 'OLTIN_FOND')
        : type === 'zaxira_list'
        ? ranked.filter((s) => s.fundStatus === 'ZAXIRA')
        : type === 'rejected_list'
        ? ranked.filter((s) => s.fundStatus === 'KIRITILMAYDI')
        : ranked;

    const rows = filtered.map((s, idx) => ({
      'O‘rin': idx + 1,
      'ID raqami': s.studentCode,
      'F.I.Sh.': `${s.lastName} ${s.firstName} ${s.middleName}`.trim(),
      'Kursi': s.course,
      'Guruhi': s.group,
      'O‘zlashtirish (%)': s.avgGradePercent,
      'O‘zlashtirish balli (30)': s.scores.academic,
      'Olimpiada (20)': s.scores.olympiad,
      'Fan sertifikatlari (20)': s.scores.subjectCert,
      'IT sertifikatlari (10)': s.scores.itCert,
      'Sport (10)': s.scores.sport,
      'Ijodiy faoliyat (10)': s.scores.creative,
      'Umumiy ball (100)': s.scores.total,
      'Sertifikatlar soni': s.approvedCertCount,
      'Kirish shartlari': s.eligibility.allPassed ? 'Bajarildi' : 'Bajarilmadi',
      'Maqomi': FUND_STATUS_LABELS[s.fundStatus],
      'Chorak': s.quarter || activeQuarter,
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Hisobot');
  } else if (type === 'student_sheet') {
    const student = ranked.find((s) => s.id === selectedStudentId) || ranked[0];
    if (!student) return;
    const studentCerts = certificates.filter((c) => c.studentId === student.id);
    const summaryRows = [
      { 'Ko‘rsatkich': 'F.I.Sh.', Qiymat: `${student.lastName} ${student.firstName} ${student.middleName}` },
      { 'Ko‘rsatkich': 'ID raqami', Qiymat: student.studentCode },
      { 'Ko‘rsatkich': 'Kurs va guruh', Qiymat: `${student.course} · ${student.group}` },
      { 'Ko‘rsatkich': 'Tug‘ilgan sana', Qiymat: formatUzDate(student.birthDate) },
      { 'Ko‘rsatkich': 'Kurs rahbari', Qiymat: student.curatorName },
      { 'Ko‘rsatkich': 'O‘zlashtirish darajasi', Qiymat: `${student.avgGradePercent}% (${student.scores.academic}/30 ball)` },
      { 'Ko‘rsatkich': 'Fan olimpiadalari', Qiymat: `${student.scores.olympiad}/20 ball` },
      { 'Ko‘rsatkich': 'Fan sertifikatlari', Qiymat: `${student.scores.subjectCert}/20 ball` },
      { 'Ko‘rsatkich': 'IT sertifikatlari', Qiymat: `${student.scores.itCert}/10 ball` },
      { 'Ko‘rsatkich': 'Sport yutuqlari', Qiymat: `${student.scores.sport}/10 ball` },
      { 'Ko‘rsatkich': 'Ijodiy faoliyat', Qiymat: `${student.scores.creative}/10 ball` },
      { 'Ko‘rsatkich': 'Umumiy ball', Qiymat: `${student.scores.total}/100 ball` },
      { 'Ko‘rsatkich': 'Intizomiy holat', Qiymat: DISCIPLINE_LABELS[student.disciplineStatus] },
      { 'Ko‘rsatkich': 'Tavsifnoma', Qiymat: RECOMMENDATION_LABELS[student.curatorRecommendation] },
      { 'Ko‘rsatkich': 'Oltin fond maqomi', Qiymat: FUND_STATUS_LABELS[student.fundStatus] },
    ];
    const ws1 = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, ws1, 'Baholash varaqasi');
    const certRows = studentCerts.map((c) => ({
      Nomi: c.title,
      Turi: CATEGORY_LABELS[c.category],
      Darajasi: `${c.subType} (${c.levelOrGrade})`,
      Tashkilot: c.issuer,
      'Berilgan sana': formatUzDate(c.issueDate),
      'Amal qilish muddati': c.expiryDate ? formatUzDate(c.expiryDate) : 'Muddatsiz',
      Holati: c.approvalStatus === 'approved' ? 'Tasdiqlangan' : c.approvalStatus === 'rejected' ? 'Rad etilgan' : 'Kutilmoqda',
      Ball: c.calculatedPoints,
    }));
    const ws2 = XLSX.utils.json_to_sheet(certRows);
    XLSX.utils.book_append_sheet(wb, ws2, 'Sertifikatlar');
  } else if (type === 'all_certificates') {
    const rows = certificates.map((c, idx) => ({
      '№': idx + 1,
      'O‘quvchi': c.studentName,
      'Kurs / Guruh': `${c.studentCourse} · ${c.studentGroup}`,
      'Hujjat nomi': c.title,
      'Toifa': CATEGORY_LABELS[c.category],
      'Daraja': `${c.subType} - ${c.levelOrGrade}`,
      'Bergan tashkilot': c.issuer,
      'Berilgan sana': formatUzDate(c.issueDate),
      'Muddati': c.expiryDate ? formatUzDate(c.expiryDate) : 'Muddatsiz',
      'Ball': c.calculatedPoints,
      'Holati': c.approvalStatus === 'approved' ? 'Tasdiqlangan' : c.approvalStatus === 'rejected' ? 'Rad etilgan' : 'Kutilmoqda',
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Sertifikatlar');
  } else if (type === 'course_stats') {
    const courses = Array.from(new Set(ranked.map((s) => s.course)));
    const rows = courses.map((course) => {
      const list = ranked.filter((s) => s.course === course);
      const avg = list.length ? Math.round((list.reduce((a, b) => a + b.scores.total, 0) / list.length) * 10) / 10 : 0;
      return {
        Kurs: course,
        'Jami o‘quvchilar': list.length,
        'Oltin fond': list.filter((s) => s.fundStatus === 'OLTIN_FOND').length,
        'Zaxira': list.filter((s) => s.fundStatus === 'ZAXIRA').length,
        'Kiritilmaydi': list.filter((s) => s.fundStatus === 'KIRITILMAYDI').length,
        'O‘rtacha ball': avg,
        'Eng yuqori ball': list.length ? Math.max(...list.map((s) => s.scores.total)) : 0,
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, 'Kurslar kesimida');
  } else {
    const summary = [
      { 'Ko‘rsatkich': 'Hisobot davri', Qiymat: activeQuarter },
      { 'Ko‘rsatkich': 'Jami o‘quvchilar', Qiymat: ranked.length },
      { 'Ko‘rsatkich': 'Oltin fond a’zolari', Qiymat: ranked.filter((s) => s.fundStatus === 'OLTIN_FOND').length },
      { 'Ko‘rsatkich': 'Zaxira tarkibi', Qiymat: ranked.filter((s) => s.fundStatus === 'ZAXIRA').length },
      { 'Ko‘rsatkich': 'Saralashdan o‘tmaganlar', Qiymat: ranked.filter((s) => s.fundStatus === 'KIRITILMAYDI').length },
      { 'Ko‘rsatkich': 'Tasdiqlangan sertifikatlar', Qiymat: certificates.filter((c) => c.approvalStatus === 'approved').length },
      { 'Ko‘rsatkich': 'Kutilayotgan hujjatlar', Qiymat: certificates.filter((c) => c.approvalStatus === 'pending').length },
      { 'Ko‘rsatkich': 'Rad etilgan hujjatlar', Qiymat: certificates.filter((c) => c.approvalStatus === 'rejected').length },
      { 'Ko‘rsatkich': 'Choraklik yozuvlar soni', Qiymat: snapshots.length },
    ];
    const ws = XLSX.utils.json_to_sheet(summary);
    XLSX.utils.book_append_sheet(wb, ws, 'Komissiya xulosasi');
  }

  XLSX.writeFile(wb, `OLTIN_FOND_${type}_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export function exportReportToPdf(
  type: ReportType,
  students: Student[],
  certificates: Certificate[],
  _snapshots: QuarterSnapshot[],
  selectedStudentId?: string,
  activeQuarter = '2026-2027 · 2-chorak'
): void {
  const isLandscape = type === 'quarterly_ranking' || type === 'all_certificates' || type === 'oltin_fond_list';
  const doc = new jsPDF({ orientation: isLandscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const ranked = sortStudentsForRanking(students);

  // Official Navy & Gold Institutional Header
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(16, 27, 50);
  doc.rect(0, 0, pageWidth, 26, 'F');
  doc.setFillColor(212, 175, 55);
  doc.rect(0, 26, pageWidth, 1.5, 'F');

  doc.setTextColor(212, 175, 55);
  doc.setFontSize(11);
  doc.text('ANDIJON AKADEMIK LITSEYI · OLTIN FOND', 14, 11);

  const meta = REPORT_TYPES.find((r) => r.id === type);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.text(normalizePdfText(meta?.title || 'Rasmiy hisobot'), 14, 19);

  doc.setFontSize(9);
  doc.setTextColor(200, 210, 225);
  doc.text(
    normalizePdfText(`Davr: ${activeQuarter} | Sana: ${formatUzDate(new Date().toISOString().slice(0, 10))}`),
    pageWidth - 14,
    19,
    { align: 'right' }
  );

  doc.setTextColor(16, 27, 50);

  if (type === 'oltin_fond_list' || type === 'zaxira_list' || type === 'rejected_list' || type === 'quarterly_ranking') {
    const filtered =
      type === 'oltin_fond_list'
        ? ranked.filter((s) => s.fundStatus === 'OLTIN_FOND')
        : type === 'zaxira_list'
        ? ranked.filter((s) => s.fundStatus === 'ZAXIRA')
        : type === 'rejected_list'
        ? ranked.filter((s) => s.fundStatus === 'KIRITILMAYDI')
        : ranked;

    autoTable(doc, {
      startY: 34,
      head: [[
        '#', 'ID', 'F.I.Sh.', 'Kurs/Guruh', "O'zl.%", 'Ozl.(30)', 'Olimp.(20)',
        'Fan(20)', 'IT(10)', 'Sport(10)', 'Ijod(10)', 'Jami', 'Maqomi',
      ]],
      body: filtered.map((s, idx) => [
        idx + 1,
        normalizePdfText(s.studentCode),
        normalizePdfText(`${s.lastName} ${s.firstName}`),
        normalizePdfText(`${s.course} / ${s.group}`),
        `${s.avgGradePercent}%`,
        s.scores.academic,
        s.scores.olympiad,
        s.scores.subjectCert,
        s.scores.itCert,
        s.scores.sport,
        s.scores.creative,
        s.scores.total,
        normalizePdfText(FUND_STATUS_LABELS[s.fundStatus]),
      ]),
      styles: { fontSize: 8, cellPadding: 2.2 },
      headStyles: { fillColor: [16, 27, 50], textColor: [212, 175, 55] },
      alternateRowStyles: { fillColor: [246, 248, 252] },
    });
  } else if (type === 'student_sheet') {
    const student = ranked.find((s) => s.id === selectedStudentId) || ranked[0];
    if (student) {
      doc.setFontSize(12);
      doc.text(
        normalizePdfText(`O'quvchi: ${student.lastName} ${student.firstName} ${student.middleName}`),
        14,
        36
      );
      doc.setFontSize(10);
      doc.text(
        normalizePdfText(
          `ID: ${student.studentCode} | ${student.course}, ${student.group} | Kurs rahbari: ${student.curatorName}`
        ),
        14,
        43
      );

      autoTable(doc, {
        startY: 48,
        head: [['Mezon nomi', 'Maksimal ball', 'Tasdiqlangan ball']],
        body: [
          ["1. O'zlashtirish darajasi (" + student.avgGradePercent + '%)', '30', String(student.scores.academic)],
          ['2. Fan olimpiadalari', '20', String(student.scores.olympiad)],
          ['3. Milliy va xalqaro fan sertifikatlari', '20', String(student.scores.subjectCert)],
          ['4. Axborot texnologiyalari sertifikatlari', '10', String(student.scores.itCert)],
          ['5. Sportdagi yutuqlar', '10', String(student.scores.sport)],
          ['6. Ijodiy faoliyat', '10', String(student.scores.creative)],
          ['UMUMIY NATIJA', '100', String(student.scores.total)],
        ],
        styles: { fontSize: 9.5, cellPadding: 3 },
        headStyles: { fillColor: [16, 27, 50], textColor: [212, 175, 55] },
      });

      const studentCerts = certificates.filter((c) => c.studentId === student.id);
      const afterY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
      autoTable(doc, {
        startY: afterY + 8,
        head: [['Hujjat nomi', 'Toifa', 'Daraja', 'Sana', 'Holati', 'Ball']],
        body: studentCerts.map((c) => [
          normalizePdfText(c.title),
          normalizePdfText(CATEGORY_LABELS[c.category]),
          normalizePdfText(c.levelOrGrade),
          formatUzDate(c.issueDate),
          c.approvalStatus === 'approved' ? 'Tasdiqlangan' : c.approvalStatus === 'rejected' ? 'Rad etilgan' : 'Kutilmoqda',
          String(c.calculatedPoints),
        ]),
        styles: { fontSize: 8.5, cellPadding: 2.5 },
        headStyles: { fillColor: [24, 39, 69], textColor: [255, 255, 255] },
      });
    }
  } else if (type === 'all_certificates') {
    autoTable(doc, {
      startY: 34,
      head: [['#', "O'quvchi", 'Hujjat nomi', 'Toifa', 'Daraja', 'Tashkilot', 'Sana', 'Holati', 'Ball']],
      body: certificates.map((c, idx) => [
        idx + 1,
        normalizePdfText(c.studentName),
        normalizePdfText(c.title),
        normalizePdfText(CATEGORY_LABELS[c.category]),
        normalizePdfText(c.levelOrGrade),
        normalizePdfText(c.issuer),
        formatUzDate(c.issueDate),
        c.approvalStatus === 'approved' ? 'Tasdiqlangan' : c.approvalStatus === 'rejected' ? 'Rad etilgan' : 'Kutilmoqda',
        c.calculatedPoints,
      ]),
      styles: { fontSize: 8, cellPadding: 2.2 },
      headStyles: { fillColor: [16, 27, 50], textColor: [212, 175, 55] },
    });
  } else if (type === 'course_stats') {
    const courses = Array.from(new Set(ranked.map((s) => s.course)));
    autoTable(doc, {
      startY: 34,
      head: [['Kurs', "O'quvchilar", 'Oltin fond', 'Zaxira', 'Kiritilmaydi', "O'rtacha ball", 'Maks. ball']],
      body: courses.map((course) => {
        const list = ranked.filter((s) => s.course === course);
        const avg = list.length ? Math.round((list.reduce((a, b) => a + b.scores.total, 0) / list.length) * 10) / 10 : 0;
        return [
          normalizePdfText(course),
          list.length,
          list.filter((s) => s.fundStatus === 'OLTIN_FOND').length,
          list.filter((s) => s.fundStatus === 'ZAXIRA').length,
          list.filter((s) => s.fundStatus === 'KIRITILMAYDI').length,
          avg,
          list.length ? Math.max(...list.map((s) => s.scores.total)) : 0,
        ];
      }),
      styles: { fontSize: 9.5, cellPadding: 3 },
      headStyles: { fillColor: [16, 27, 50], textColor: [212, 175, 55] },
    });
  } else {
    autoTable(doc, {
      startY: 34,
      head: [["Ko'rsatkich", 'Qiymat']],
      body: [
        ['Hisobot davri', normalizePdfText(activeQuarter)],
        ["Jami o'quvchilar", String(ranked.length)],
        ["Oltin fondga qabul qilinganlar", String(ranked.filter((s) => s.fundStatus === 'OLTIN_FOND').length)],
        ['Zaxiraga kiritilganlar', String(ranked.filter((s) => s.fundStatus === 'ZAXIRA').length)],
        ["Saralashdan o'tmaganlar", String(ranked.filter((s) => s.fundStatus === 'KIRITILMAYDI').length)],
        ['Tasdiqlangan sertifikatlar', String(certificates.filter((c) => c.approvalStatus === 'approved').length)],
        ['Tekshiruv kutilayotgan hujjatlar', String(certificates.filter((c) => c.approvalStatus === 'pending').length)],
      ],
      styles: { fontSize: 10, cellPadding: 3.5 },
      headStyles: { fillColor: [16, 27, 50], textColor: [212, 175, 55] },
    });
  }

  // Official Signature Footer
  const finalY = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 150) + 14;
  if (finalY < doc.internal.pageSize.getHeight() - 25) {
    doc.setFontSize(9.5);
    doc.text('Saralash komissiyasi raisi: ______________________', 14, finalY);
    doc.text('Litsey direktori: ______________________', pageWidth - 95, finalY);
  }

  doc.save(`OLTIN_FOND_${type}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

export interface ImportedStudentRow {
  studentCode: string;
  lastName: string;
  firstName: string;
  middleName: string;
  birthDate: string;
  course: string;
  group: string;
  avgGradePercent: number;
  curatorName: string;
  disciplineStatus: 'namunali' | 'yaxshi' | 'ogohlantirish' | 'intizomiy_jazo';
  curatorRecommendation: 'ijobiy' | 'kutilmoqda' | 'salbiy';
  psychologistConclusion: string;
}

function normalizeHeaderKey(key: string): string {
  return key
    .toLowerCase()
    .replace(/[‘’ʻʼ'`"]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export async function parseStudentsWord(
  arrayBuffer: ArrayBuffer
): Promise<ImportedStudentRow[]> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(arrayBuffer);
  } catch {
    throw new Error(
      'Fayl haqiqiy Word (.docx) formatida emas. Iltimos, .docx hujjatini yuklang.'
    );
  }

  const docXmlFile = zip.file('word/document.xml');
  if (!docXmlFile) {
    throw new Error('Word hujjati ichida asosiy matn (word/document.xml) topilmadi.');
  }

  const xmlText = await docXmlFile.async('string');
  const parser = new DOMParser();
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');

  const getParagraphText = (pEl: Element): string => {
    const texts = Array.from(pEl.getElementsByTagNameNS('*', 't'));
    return texts.map((t) => t.textContent || '').join('').trim();
  };

  const getCellText = (tcEl: Element): string => {
    const paragraphs = Array.from(tcEl.getElementsByTagNameNS('*', 'p'));
    if (paragraphs.length === 0) {
      const texts = Array.from(tcEl.getElementsByTagNameNS('*', 't'));
      return texts.map((t) => t.textContent || '').join('').trim();
    }
    return paragraphs
      .map(getParagraphText)
      .filter(Boolean)
      .join(' ')
      .trim();
  };

  const tables = Array.from(xmlDoc.getElementsByTagNameNS('*', 'tbl'));
  const results: ImportedStudentRow[] = [];

  if (tables.length > 0) {
    for (const tbl of tables) {
      const rows = Array.from(tbl.getElementsByTagNameNS('*', 'tr')).filter(
        (tr) => tr.parentElement === tbl
      );
      if (rows.length < 2) continue;

      const headerCells = Array.from(rows[0].getElementsByTagNameNS('*', 'tc')).filter(
        (tc) => tc.parentElement === rows[0]
      );
      const headers = headerCells.map((hc) => normalizeHeaderKey(getCellText(hc)));

      const findCol = (aliases: string[]): number => {
        for (const alias of aliases) {
          const norm = normalizeHeaderKey(alias);
          const idx = headers.findIndex((h) => h === norm || h.includes(norm));
          if (idx >= 0) return idx;
        }
        return -1;
      };

      const colLast = findCol(['familiyasi', 'familiya', 'lastname', 'last name']);
      const colFirst = findCol(['ismi', 'ism', 'firstname', 'first name']);
      const colFull = findCol(['f.i.sh', 'fish', 'fio', 'ism familiya']);

      if (colLast === -1 && colFirst === -1 && colFull === -1) {
        continue;
      }

      const colId = findCol(['id', 'oquvchi id', 'studentcode']);
      const colMiddle = findCol(['otasining ismi', 'sharifi', 'middlename']);
      const colBirth = findCol(['tugilgan sana', 'tugilgan', 'birthdate']);
      const colCourse = findCol(['kursi', 'kurs', 'course']);
      const colGroup = findCol(['guruhi', 'guruh', 'group']);
      const colGrade = findCol(['ozlashtirish', 'ortacha ozlashtirish', 'ball', 'grade']);
      const colCurator = findCol(['kurs rahbari', 'rahbar', 'curator']);
      const colPsych = findCol(['psixolog xulosasi', 'psixolog', 'xulosa']);

      for (let r = 1; r < rows.length; r++) {
        const cells = Array.from(rows[r].getElementsByTagNameNS('*', 'tc')).filter(
          (tc) => tc.parentElement === rows[r]
        );
        const vals = cells.map(getCellText);
        if (vals.every((v) => !v)) continue;

        let lastName = colLast >= 0 ? vals[colLast] || '' : '';
        let firstName = colFirst >= 0 ? vals[colFirst] || '' : '';
        let middleName = colMiddle >= 0 ? vals[colMiddle] || '' : '';

        if ((!lastName || !firstName) && colFull >= 0 && vals[colFull]) {
          const parts = vals[colFull].split(/\s+/).filter(Boolean);
          lastName = lastName || parts[0] || '';
          firstName = firstName || parts[1] || '';
          middleName = middleName || parts.slice(2).join(' ');
        }

        if (!lastName || !firstName) continue;

        const rawGradeText = colGrade >= 0 ? (vals[colGrade] || '').replace('%', '').replace(',', '.') : '85';
        const rawGrade = Number(rawGradeText);
        const avgGradePercent = Number.isFinite(rawGrade)
          ? Math.max(0, Math.min(100, rawGrade))
          : 85;

        results.push({
          studentCode:
            (colId >= 0 ? vals[colId] : '') ||
            `AL-2026-${String(results.length + 101).padStart(3, '0')}`,
          lastName,
          firstName,
          middleName,
          birthDate: (colBirth >= 0 ? vals[colBirth] : '') || '2009-05-15',
          course: (colCourse >= 0 ? vals[colCourse] : '') || '1-kurs',
          group: (colGroup >= 0 ? vals[colGroup] : '') || 'AT-101',
          avgGradePercent,
          curatorName: (colCurator >= 0 ? vals[colCurator] : '') || 'Biriktirilmagan',
          disciplineStatus: 'namunali',
          curatorRecommendation: 'ijobiy',
          psychologistConclusion:
            (colPsych >= 0 ? vals[colPsych] : '') ||
            'Moslashuvi yaxshi, intizomiy muammo yo‘q.',
        });
      }
    }
  }

  // Fallback: Parse structured paragraphs if no table rows were matched
  if (results.length === 0) {
    const paragraphs = Array.from(xmlDoc.getElementsByTagNameNS('*', 'p'))
      .map(getParagraphText)
      .filter(Boolean);

    for (const line of paragraphs) {
      if (line.toLowerCase().includes('oltin fond') || line.toLowerCase().includes('namuna')) {
        continue;
      }
      const sep = line.includes(';') ? ';' : line.includes('|') ? '|' : line.includes('\t') ? '\t' : null;
      if (sep) {
        const parts = line.split(sep).map((p) => p.trim());
        if (parts.length >= 2 && parts[0] && parts[1]) {
          const maybeGrade = Number((parts[5] || '85').replace('%', ''));
          results.push({
            studentCode: `AL-2026-${String(results.length + 101).padStart(3, '0')}`,
            lastName: parts[0],
            firstName: parts[1],
            middleName: parts[2] || '',
            birthDate: '2009-05-15',
            course: parts[3] || '1-kurs',
            group: parts[4] || 'AT-101',
            avgGradePercent: Number.isFinite(maybeGrade) ? Math.max(0, Math.min(100, maybeGrade)) : 85,
            curatorName: parts[6] || 'Biriktirilmagan',
            disciplineStatus: 'namunali',
            curatorRecommendation: 'ijobiy',
            psychologistConclusion: 'Word hujjati orqali import qilindi.',
          });
        }
      } else if (/^\d+[.)]\s+/.test(line)) {
        const cleaned = line.replace(/^\d+[.)]\s+/, '').trim();
        const words = cleaned.split(/\s+/).filter(Boolean);
        if (words.length >= 2) {
          results.push({
            studentCode: `AL-2026-${String(results.length + 101).padStart(3, '0')}`,
            lastName: words[0],
            firstName: words[1],
            middleName: words.slice(2).join(' '),
            birthDate: '2009-05-15',
            course: '1-kurs',
            group: 'AT-101',
            avgGradePercent: 85,
            curatorName: 'Biriktirilmagan',
            disciplineStatus: 'namunali',
            curatorRecommendation: 'ijobiy',
            psychologistConclusion: 'Word hujjati orqali import qilindi.',
          });
        }
      }
    }
  }

  return results;
}

export async function downloadWordImportTemplate(): Promise<void> {
  const headers = [
    'ID',
    'Familiyasi',
    'Ismi',
    'Otasining ismi',
    'Tug‘ilgan sana',
    'Kursi',
    'Guruhi',
    'O‘zlashtirish',
    'Kurs rahbari',
    'Psixolog xulosasi',
  ];

  const sampleRow = [
    'AL-2026-201',
    'Karimov',
    'Javohir',
    'Alisher o‘g‘li',
    '2009-04-12',
    '1-kurs',
    'AT-101',
    '96',
    'D. Rahmonova',
    'Yuqori motivatsiyali va mas’uliyatli.',
  ];

  const borderStyle = {
    style: BorderStyle.SINGLE,
    size: 4,
    color: 'CBD5E1',
  };

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            spacing: { after: 120 },
            children: [
              new TextRun({
                text: 'ANDIJON AKADEMIK LITSEYI · OLTIN FOND',
                bold: true,
                size: 24,
                color: '101B32',
              }),
            ],
          }),
          new Paragraph({
            spacing: { after: 200 },
            children: [
              new TextRun({
                text: 'O‘quvchilarni Word (.docx) jadvali orqali ommaviy import qilish namunasi. Jadval ustun nomlarini o‘zgartirmasdan yangi qatorlar qo‘shing.',
                size: 20,
                color: '475569',
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                children: headers.map(
                  (h) =>
                    new TableCell({
                      shading: { fill: '101B32', type: ShadingType.CLEAR, color: 'auto' },
                      borders: {
                        top: borderStyle,
                        bottom: borderStyle,
                        left: borderStyle,
                        right: borderStyle,
                      },
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: h,
                              bold: true,
                              size: 18,
                              color: 'D4AF37',
                            }),
                          ],
                        }),
                      ],
                    })
                ),
              }),
              new TableRow({
                children: sampleRow.map(
                  (val) =>
                    new TableCell({
                      borders: {
                        top: borderStyle,
                        bottom: borderStyle,
                        left: borderStyle,
                        right: borderStyle,
                      },
                      children: [
                        new Paragraph({
                          children: [new TextRun({ text: val, size: 18, color: '101B32' })],
                        }),
                      ],
                    })
                ),
              }),
            ],
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'OLTIN_FOND_import_namuna.docx';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
