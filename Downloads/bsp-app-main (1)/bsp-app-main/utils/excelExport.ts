import * as XLSX from 'xlsx';
import { Student, TermWorkRecord, Department, Teacher, StudentYear, StudentDivision } from '../types';
import { generateTermWorkForStudent } from '../constants';

export interface AIAnalysisResult {
  complianceSummary: string;
  overallComplianceRating: string;
  boardExamEligibility: 'Eligible' | 'Provisional' | 'Detained';
  statutoryTermsAudit: Array<{
    termName: string;
    requiredThreshold: string;
    studentMetric: string;
    status: string;
    auditorObservation: string;
  }>;
  keyStrengths: string[];
  identifiedRisksOrDeficits: string[];
  actionPlanBeforeSubmission: string[];
  officialCertificationRemark: string;
}

export interface ClassAIAnalysisResult {
  complianceSummary: string;
  overallComplianceRating: string;
  totalEligible: number;
  totalProvisional: number;
  totalDetained: number;
  statutoryTermsAudit: Array<{
    termName: string;
    requiredThreshold: string;
    classMetric: string;
    status: string;
    auditorObservation: string;
  }>;
  keyStrengths: string[];
  identifiedRisksOrDeficits: string[];
  actionPlanBeforeSubmission: string[];
  officialCertificationRemark: string;
}

// =========================================================================
// 1. EXPORT SINGLE ACTIVE STUDENT (.xlsx) - 2 Sheets
// =========================================================================
export function exportTermWorkToExcel(
  student: Student,
  termWork: TermWorkRecord,
  department: Department | undefined,
  teacher: Teacher,
  aiAnalysis?: AIAnalysisResult | null
) {
  const wb = XLSX.utils.book_new();

  // WORKSHEET 1: MSBTE Term Work Marks Register
  const ws1Data: (string | number)[][] = [
    ['MAHARASHTRA STATE BOARD OF TECHNICAL EDUCATION, MUMBAI'],
    ['INSTITUTIONAL CONTINUOUS EVALUATION & TERM WORK ASSESSMENT REGISTER'],
    ['ACADEMIC YEAR 2025-2026 · REGULAR DIPLOMA PROGRAMME'],
    [],
    ['STUDENT CANDIDATE PROFILE', '', '', '', 'ACADEMIC & EVALUATION CONTEXT'],
    ['Candidate Full Name:', student.name, '', '', 'Department / Program:', `${department?.name || 'Engineering'} Department`],
    ['Roll Number:', student.rollNumber, '', '', 'Academic Class:', `Year ${student.year} - Division ${student.division}`],
    ['Mobile Contact:', student.mobile, '', '', 'Faculty Evaluator:', teacher.name],
    ['Board Exam Clearance:', termWork.eligibilityForExam.toUpperCase(), '', '', 'Evaluation Date:', termWork.evaluationDate || new Date().toISOString().split('T')[0]],
    ['HOD Approval:', termWork.verifiedByHodName, '', '', 'Curriculum Code:', 'MSBTE I/K-Scheme Standard'],
    [],
    // Table Header
    [
      'Sr.',
      'Course Code',
      'Course Title',
      'Exp Prescribed',
      'Exp Completed',
      'Lab Status',
      'Assign Total',
      'Assign Submitted',
      'Assign Score',
      'Max Score',
      'Notebook Check',
      'Notebook Remarks',
      'Micro-Project Title',
      'Project Status',
      'Project Marks (/25)',
      'Viva Marks (/25)',
      'Oral Marks (/25)',
      'Total Internal',
    ],
  ];

  let totalExpPrescribed = 0;
  let totalExpDone = 0;
  let totalAssignCount = 0;
  let totalAssignSubmitted = 0;
  let totalAssignScore = 0;
  let totalAssignMax = 0;
  let totalProjectMarks = 0;
  let totalVivaMarks = 0;
  let totalOralMarks = 0;

  termWork.subjects.forEach((sub, idx) => {
    totalExpPrescribed += sub.manual.totalExperiments;
    totalExpDone += sub.manual.completedExperiments;
    totalAssignCount += sub.assignments.total;
    totalAssignSubmitted += sub.assignments.submitted;
    totalAssignScore += sub.assignments.score;
    totalAssignMax += sub.assignments.maxScore;
    totalProjectMarks += sub.microProject.marks;
    totalVivaMarks += sub.viva.obtained;
    totalOralMarks += sub.oral.obtained;

    const rowTotalInternal =
      sub.assignments.score +
      sub.microProject.marks +
      sub.viva.obtained +
      sub.oral.obtained;

    ws1Data.push([
      idx + 1,
      sub.subjectCode,
      sub.subjectName,
      sub.manual.totalExperiments,
      sub.manual.completedExperiments,
      sub.manual.status,
      sub.assignments.total,
      sub.assignments.submitted,
      sub.assignments.score,
      sub.assignments.maxScore,
      sub.notebook.checked ? 'VERIFIED' : 'PENDING',
      sub.notebook.remarks || '-',
      sub.microProject.title,
      sub.microProject.status,
      sub.microProject.marks,
      sub.viva.obtained,
      sub.oral.obtained,
      rowTotalInternal,
    ]);
  });

  // Totals Row
  ws1Data.push([]);
  ws1Data.push([
    'TOTALS',
    '',
    `Total Courses: ${termWork.subjects.length}`,
    totalExpPrescribed,
    totalExpDone,
    `${Math.round((totalExpDone / (totalExpPrescribed || 1)) * 100)}% Complete`,
    totalAssignCount,
    totalAssignSubmitted,
    totalAssignScore,
    totalAssignMax,
    `${termWork.subjects.filter(s => s.notebook.checked).length}/${termWork.subjects.length} Stamped`,
    '',
    'Cumulative Marks:',
    '',
    totalProjectMarks,
    totalVivaMarks,
    totalOralMarks,
    totalAssignScore + totalProjectMarks + totalVivaMarks + totalOralMarks,
  ]);

  ws1Data.push([]);
  ws1Data.push(['FACULTY ADVISOR & EVALUATION REMARKS:']);
  ws1Data.push([`"${termWork.overallRemarks}"`]);
  ws1Data.push([]);
  ws1Data.push(['CERTIFICATION & APPROVAL STAMPS']);
  ws1Data.push(['Evaluated By:', termWork.evaluatedByTeacherName, 'Designation:', termWork.teacherDesignation]);
  ws1Data.push(['Verified By:', termWork.verifiedByHodName, 'Authority:', 'Head of Academic Department']);
  ws1Data.push(['Clearance Status:', termWork.eligibilityForExam, 'Exam Controller:', 'Office of Dean & Principal']);

  const ws1 = XLSX.utils.aoa_to_sheet(ws1Data);

  ws1['!cols'] = [
    { wch: 6 },  // Sr
    { wch: 14 }, // Code
    { wch: 32 }, // Title
    { wch: 14 }, // Exp Pres
    { wch: 14 }, // Exp Done
    { wch: 16 }, // Lab Status
    { wch: 12 }, // Assign Total
    { wch: 14 }, // Assign Sub
    { wch: 12 }, // Assign Score
    { wch: 12 }, // Max Score
    { wch: 14 }, // Notebook
    { wch: 24 }, // Notebook Remarks
    { wch: 30 }, // MicroProject Title
    { wch: 16 }, // Project Status
    { wch: 16 }, // Project Marks
    { wch: 14 }, // Viva Marks
    { wch: 14 }, // Oral Marks
    { wch: 16 }, // Total Internal
  ];

  XLSX.utils.book_append_sheet(wb, ws1, 'Term_Work_Marks');

  // WORKSHEET 2: AI Academic Compliance & Terms Audit
  if (aiAnalysis) {
    const ws2Data: (string | number)[][] = [
      ['MAHARASHTRA STATE BOARD OF TECHNICAL EDUCATION, MUMBAI'],
      ['MSBTE STATUTORY TERMS & CONTINUOUS ASSESSMENT AI AUDIT REPORT'],
      ['GENERATED VIA GEMINI AI ACADEMIC AUDITOR ENGINE'],
      [],
      ['AUDIT METRICS & SUMMARY'],
      ['Student Candidate:', student.name, 'Roll Number:', student.rollNumber],
      ['Compliance Rating:', aiAnalysis.overallComplianceRating, 'Exam Eligibility:', aiAnalysis.boardExamEligibility],
      ['Audit Timestamp:', new Date().toLocaleString()],
      [],
      ['EXECUTIVE SUMMARY OBSERVATION:'],
      [aiAnalysis.complianceSummary],
      [],
      ['MANDATORY REGULATORY TERMS AUDIT CHECKLIST:'],
      [
        'Sr.',
        'Regulatory Statutory Term',
        'Prescribed Board Threshold',
        'Student Candidate Metric',
        'Compliance Status',
        'Auditor Findings & Observations',
      ],
    ];

    aiAnalysis.statutoryTermsAudit.forEach((term, idx) => {
      ws2Data.push([
        idx + 1,
        term.termName,
        term.requiredThreshold,
        term.studentMetric,
        term.status.toUpperCase(),
        term.auditorObservation,
      ]);
    });

    ws2Data.push([]);
    ws2Data.push(['KEY PERFORMANCE STRENGTHS:']);
    aiAnalysis.keyStrengths.forEach((st, i) => {
      ws2Data.push([`${i + 1}.`, st]);
    });

    ws2Data.push([]);
    ws2Data.push(['IDENTIFIED DEFICITS & AREAS OF CONCERN:']);
    if (aiAnalysis.identifiedRisksOrDeficits.length > 0) {
      aiAnalysis.identifiedRisksOrDeficits.forEach((r, i) => {
        ws2Data.push([`${i + 1}.`, r]);
      });
    } else {
      ws2Data.push(['-', 'No regulatory deficits flagged. Candidate in full compliance with MSBTE norms.']);
    }

    ws2Data.push([]);
    ws2Data.push(['MANDATORY ACTION PLAN BEFORE BOARD EXAM SUBMISSION:']);
    aiAnalysis.actionPlanBeforeSubmission.forEach((act, i) => {
      ws2Data.push([`${i + 1}.`, act]);
    });

    ws2Data.push([]);
    ws2Data.push(['OFFICIAL CERTIFICATION REMARK:']);
    ws2Data.push([aiAnalysis.officialCertificationRemark]);

    const ws2 = XLSX.utils.aoa_to_sheet(ws2Data);

    ws2['!cols'] = [
      { wch: 6 },  // Sr
      { wch: 34 }, // Term Name
      { wch: 28 }, // Required Threshold
      { wch: 28 }, // Candidate Metric
      { wch: 18 }, // Status
      { wch: 55 }, // Observations
    ];

    XLSX.utils.book_append_sheet(wb, ws2, 'AI_Regulatory_Audit');
  }

  // Trigger Excel file download in browser
  const sanitizedRoll = student.rollNumber.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `${sanitizedRoll}_MSBTE_TermWork_Assessment.xlsx`;

  XLSX.writeFile(wb, filename);
}

// =========================================================================
// 2. EXPORT WHOLE CLASS BATCH (.xlsx) - 3 Comprehensive Sheets
// =========================================================================
export function exportClassBatchToExcel(
  students: Student[],
  termWorkRecords: TermWorkRecord[],
  department: Department | undefined,
  teacher: Teacher,
  classInfo: { year: StudentYear; division: StudentDivision },
  classAiAnalysis?: ClassAIAnalysisResult | null
) {
  const wb = XLSX.utils.book_new();

  // -------------------------------------------------------------------------
  // SHEET 1: Class Master Term Work Register
  // -------------------------------------------------------------------------
  const deptName = department?.name || 'Engineering';
  const ws1Data: (string | number)[][] = [
    ['MAHARASHTRA STATE BOARD OF TECHNICAL EDUCATION, MUMBAI'],
    ['INSTITUTIONAL CONTINUOUS EVALUATION & TERM WORK ASSESSMENT REGISTER — FULL CLASS BATCH'],
    ['ACADEMIC YEAR 2025-2026 · REGULAR DIPLOMA COURSE'],
    [],
    ['DEPARTMENT / PROGRAM:', `Department of ${deptName} Engineering`, '', 'ACADEMIC CLASS:', `Year ${classInfo.year} - Division ${classInfo.division}`],
    ['FACULTY EVALUATOR:', teacher.name, '', 'TOTAL ENROLLED STUDENTS:', students.length],
    ['REGISTER GENERATION DATE:', new Date().toLocaleDateString(), '', 'CURRICULUM STANDARD:', 'MSBTE I/K-Scheme Regulations'],
    [],
    // Table Headers
    [
      'Sr.',
      'Roll Number',
      'Student Candidate Name',
      'Mobile Contact',
      'Manuals Done',
      'Total Exp',
      'Manual %',
      'Assignment Score',
      'Max Assign',
      'Notebook Check',
      'Micro-Project (/25)',
      'Viva Score (/25)',
      'Oral Score (/25)',
      'Total Internal Marks',
      'MSBTE Exam Clearance',
      'Evaluator Remarks',
    ],
  ];

  let batchTotalExpDone = 0;
  let batchTotalExpPrescribed = 0;
  let batchTotalAssignScore = 0;
  let batchTotalAssignMax = 0;
  let batchTotalInternal = 0;
  let eligibleCount = 0;
  let provisionalCount = 0;
  let detainedCount = 0;

  // Track subject codes for Sheet 2
  const allSubjectCodesMap = new Map<string, string>();

  students.forEach((st, idx) => {
    const record: TermWorkRecord =
      termWorkRecords.find(t => t.studentId === st.id) || generateTermWorkForStudent(st);

    let stExpDone = 0;
    let stExpTotal = 0;
    let stAssignScore = 0;
    let stAssignMax = 0;
    let stProjectMarks = 0;
    let stVivaMarks = 0;
    let stOralMarks = 0;
    let notebooksCheckedCount = 0;

    record.subjects.forEach(sub => {
      stExpDone += sub.manual.completedExperiments;
      stExpTotal += sub.manual.totalExperiments;
      stAssignScore += sub.assignments.score;
      stAssignMax += sub.assignments.maxScore;
      stProjectMarks += sub.microProject.marks;
      stVivaMarks += sub.viva.obtained;
      stOralMarks += sub.oral.obtained;
      if (sub.notebook.checked) notebooksCheckedCount++;

      if (!allSubjectCodesMap.has(sub.subjectCode)) {
        allSubjectCodesMap.set(sub.subjectCode, sub.subjectName);
      }
    });

    const stTotalInternal = stAssignScore + stProjectMarks + stVivaMarks + stOralMarks;
    const stManualPct = stExpTotal > 0 ? Math.round((stExpDone / stExpTotal) * 100) : 0;
    const status = record.eligibilityForExam || 'Eligible';

    if (status === 'Eligible') eligibleCount++;
    else if (status === 'Provisional') provisionalCount++;
    else detainedCount++;

    batchTotalExpDone += stExpDone;
    batchTotalExpPrescribed += stExpTotal;
    batchTotalAssignScore += stAssignScore;
    batchTotalAssignMax += stAssignMax;
    batchTotalInternal += stTotalInternal;

    ws1Data.push([
      idx + 1,
      st.rollNumber,
      st.name,
      st.mobile,
      stExpDone,
      stExpTotal,
      `${stManualPct}%`,
      stAssignScore,
      stAssignMax,
      `${notebooksCheckedCount}/${record.subjects.length} Verified`,
      stProjectMarks,
      stVivaMarks,
      stOralMarks,
      stTotalInternal,
      status.toUpperCase(),
      record.overallRemarks || 'Regular performance',
    ]);
  });

  // Batch Averages & Summary Row
  const batchAvgManualPct =
    batchTotalExpPrescribed > 0
      ? Math.round((batchTotalExpDone / batchTotalExpPrescribed) * 100)
      : 0;
  const batchAvgInternalMarks =
    students.length > 0 ? Math.round(batchTotalInternal / students.length) : 0;

  ws1Data.push([]);
  ws1Data.push([
    'BATCH TOTALS & AVERAGES',
    '',
    `Total Candidates: ${students.length}`,
    '',
    batchTotalExpDone,
    batchTotalExpPrescribed,
    `Avg ${batchAvgManualPct}%`,
    batchTotalAssignScore,
    batchTotalAssignMax,
    '',
    '',
    '',
    'Class Avg:',
    batchAvgInternalMarks,
    `Eligible: ${eligibleCount} | Prov: ${provisionalCount} | Det: ${detainedCount}`,
    '',
  ]);

  ws1Data.push([]);
  ws1Data.push(['INSTITUTIONAL ENDORSEMENT & STATUTORY SIGNATURES']);
  ws1Data.push(['Faculty Evaluator:', teacher.name, 'Date Signed:', new Date().toLocaleDateString()]);
  ws1Data.push(['Head of Department (HOD):', `HOD - Department of ${deptName}`, 'Authority:', 'Department Academic Board']);
  ws1Data.push(['Principal / Dean:', 'Government Polytechnic Institute', 'Seal:', 'MSBTE Institutional Seal Affixed']);

  const ws1 = XLSX.utils.aoa_to_sheet(ws1Data);
  ws1['!cols'] = [
    { wch: 6 },  // Sr
    { wch: 16 }, // Roll
    { wch: 28 }, // Name
    { wch: 14 }, // Mobile
    { wch: 14 }, // Manual Done
    { wch: 12 }, // Total Exp
    { wch: 12 }, // Manual %
    { wch: 14 }, // Assign Score
    { wch: 12 }, // Max Assign
    { wch: 18 }, // Notebook
    { wch: 16 }, // Project
    { wch: 14 }, // Viva
    { wch: 14 }, // Oral
    { wch: 18 }, // Total Internal
    { wch: 20 }, // MSBTE Status
    { wch: 32 }, // Remarks
  ];
  XLSX.utils.book_append_sheet(wb, ws1, 'Class_Master_Register');

  // -------------------------------------------------------------------------
  // SHEET 2: Course-Wise Internal Marks Matrix
  // -------------------------------------------------------------------------
  const subjectList = Array.from(allSubjectCodesMap.entries());
  const ws2Header1: (string | number)[] = [
    'MAHARASHTRA STATE BOARD OF TECHNICAL EDUCATION — COURSE-WISE CONTINUOUS ASSESSMENT MATRIX',
  ];
  const ws2Header2: (string | number)[] = [
    `Class: ${deptName} Year ${classInfo.year} - Division ${classInfo.division} · Total Candidates: ${students.length}`,
  ];
  const ws2ColHeaders: string[] = ['Sr.', 'Roll Number', 'Student Candidate Name'];

  subjectList.forEach(([code, name]) => {
    ws2ColHeaders.push(`${code} (${name.slice(0, 15)})`);
  });
  ws2ColHeaders.push('Grand Total Internal', 'Board Exam Status');

  const ws2Data: (string | number)[][] = [
    ws2Header1,
    ws2Header2,
    [],
    ws2ColHeaders,
  ];

  students.forEach((st, idx) => {
    const record: TermWorkRecord =
      termWorkRecords.find(t => t.studentId === st.id) || generateTermWorkForStudent(st);

    const row: (string | number)[] = [idx + 1, st.rollNumber, st.name];
    let stGrandTotal = 0;

    subjectList.forEach(([code]) => {
      const sub = record.subjects.find(s => s.subjectCode === code);
      if (sub) {
        const subTotal = sub.assignments.score + sub.microProject.marks + sub.viva.obtained + sub.oral.obtained;
        stGrandTotal += subTotal;
        row.push(subTotal);
      } else {
        row.push('-');
      }
    });

    row.push(stGrandTotal);
    row.push((record.eligibilityForExam || 'Eligible').toUpperCase());
    ws2Data.push(row);
  });

  const ws2 = XLSX.utils.aoa_to_sheet(ws2Data);
  ws2['!cols'] = [
    { wch: 6 },
    { wch: 16 },
    { wch: 28 },
    ...subjectList.map(() => ({ wch: 18 })),
    { wch: 18 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, ws2, 'Course_Wise_Marks');

  // -------------------------------------------------------------------------
  // SHEET 3: AI Academic Audit for the Whole Class Batch
  // -------------------------------------------------------------------------
  if (classAiAnalysis) {
    const ws3Data: (string | number)[][] = [
      ['MAHARASHTRA STATE BOARD OF TECHNICAL EDUCATION, MUMBAI'],
      ['MSBTE STATUTORY TERMS & CONTINUOUS ASSESSMENT AI AUDIT REPORT — WHOLE CLASS BATCH'],
      ['GENERATED VIA GEMINI AI ACADEMIC AUDITOR ENGINE'],
      [],
      ['CLASS BATCH SUMMARY & AUDIT CONTEXT'],
      ['Department / Program:', `Department of ${deptName} Engineering`, 'Class Batch:', `Year ${classInfo.year} - Division ${classInfo.division}`],
      ['Total Batch Size:', students.length, 'Audit Date:', new Date().toLocaleString()],
      ['Board Eligibility Clearance:', `${classAiAnalysis.totalEligible} Eligible | ${classAiAnalysis.totalProvisional} Provisional | ${classAiAnalysis.totalDetained} Detained`],
      ['Class Overall Compliance:', classAiAnalysis.overallComplianceRating, 'Auditor Engine:', 'Gemini 3.8 Flash AI'],
      [],
      ['EXECUTIVE CLASS AUDIT OBSERVATION:'],
      [classAiAnalysis.complianceSummary],
      [],
      ['MANDATORY BOARD STATUTORY TERMS AUDIT CHECKLIST:'],
      [
        'Sr.',
        'Board Regulatory Term',
        'Prescribed Board Norm',
        'Class Batch Metric',
        'Compliance Status',
        'Auditor Findings & Observations',
      ],
    ];

    classAiAnalysis.statutoryTermsAudit.forEach((term, idx) => {
      ws3Data.push([
        idx + 1,
        term.termName,
        term.requiredThreshold,
        term.classMetric,
        term.status.toUpperCase(),
        term.auditorObservation,
      ]);
    });

    ws3Data.push([]);
    ws3Data.push(['KEY BATCH ACADEMIC STRENGTHS:']);
    classAiAnalysis.keyStrengths.forEach((st, i) => {
      ws3Data.push([`${i + 1}.`, st]);
    });

    ws3Data.push([]);
    ws3Data.push(['IDENTIFIED BATCH DEFICITS & AT-RISK STUDENTS:']);
    if (classAiAnalysis.identifiedRisksOrDeficits.length > 0) {
      classAiAnalysis.identifiedRisksOrDeficits.forEach((r, i) => {
        ws3Data.push([`${i + 1}.`, r]);
      });
    } else {
      ws3Data.push(['-', 'No batch-wide deficits flagged. All candidates in compliance with MSBTE board norms.']);
    }

    ws3Data.push([]);
    ws3Data.push(['MANDATORY REMEDIAL ACTION PLAN BEFORE BOARD EXAM SUBMISSION:']);
    classAiAnalysis.actionPlanBeforeSubmission.forEach((act, i) => {
      ws3Data.push([`${i + 1}.`, act]);
    });

    ws3Data.push([]);
    ws3Data.push(['OFFICIAL INSTITUTIONAL CERTIFICATION REMARK:']);
    ws3Data.push([classAiAnalysis.officialCertificationRemark]);

    const ws3 = XLSX.utils.aoa_to_sheet(ws3Data);
    ws3['!cols'] = [
      { wch: 6 },
      { wch: 38 },
      { wch: 30 },
      { wch: 30 },
      { wch: 18 },
      { wch: 55 },
    ];
    XLSX.utils.book_append_sheet(wb, ws3, 'AI_Class_Regulatory_Audit');
  }

  // Trigger Excel file download in browser
  const sanitizedDept = deptName.replace(/[^a-zA-Z0-9_-]/g, '_');
  const filename = `MSBTE_${sanitizedDept}_${classInfo.year}_Div_${classInfo.division}_Full_Class_Register.xlsx`;

  XLSX.writeFile(wb, filename);
}
