// Strict Input Sanitization & Schema Allowlist Validators (Anti-Mass-Assignment)

const VALID_YEARS = new Set(['FY', 'SY', 'TY']);
const VALID_DIVISIONS = new Set(['A', 'B', 'C']);
const VALID_ATTENDANCE_STATUS = new Set(['Present', 'Absent']);
const VALID_APP_STATUS = new Set(['Pending', 'Under Process', 'Approved', 'Rejected']);
const VALID_ELIGIBILITY = new Set(['Eligible', 'Provisional', 'Detained']);

export function cleanString(val: unknown, maxLen = 200): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/\0/g, '')
    .replace(/<[^>]*>?/gm, '')
    .trim()
    .slice(0, maxLen);
}

export function cleanId(val: unknown, maxLen = 80): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[^a-zA-Z0-9_.:-]/g, '').slice(0, maxLen);
}

export function sanitizeInputTree(value: unknown, depth = 0): any {
  if (depth > 8) return undefined;
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') {
    return value.replace(/\0/g, '').trim();
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return Number.isNaN(value) ? 0 : value;
  }
  if (Array.isArray(value)) {
    return value.slice(0, 1000).map(item => sanitizeInputTree(item, depth + 1));
  }
  if (typeof value === 'object') {
    const cleanObj: Record<string, any> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('$') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      cleanObj[key] = sanitizeInputTree(val, depth + 1);
    }
    return cleanObj;
  }
  return undefined;
}

export function detectMassAssignmentKeys(raw: unknown, allowedKeys: readonly string[]): string[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return [];
  const allowedSet = new Set(allowedKeys);
  // Ignore harmless Mongoose metadata if echoed back by frontend state hydration
  const ignorableKeys = new Set(['_id', '__v', 'createdAt', 'updatedAt']);
  return Object.keys(raw as Record<string, unknown>).filter(
    key => !allowedSet.has(key) && !ignorableKeys.has(key)
  );
}

export const STUDENT_ALLOWED_KEYS = [
  'id',
  'name',
  'mobile',
  'role',
  'rollNumber',
  'departmentId',
  'year',
  'division',
  'isGraduated',
  'graduationYear',
] as const;

export function pickStudentDto(raw: any): { ok: true; data: any } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid student object.' };
  const id = cleanId(raw.id);
  const name = cleanString(raw.name, 120);
  const mobile = cleanString(raw.mobile, 15).replace(/\D/g, '');
  const rollNumber = cleanString(raw.rollNumber, 40);
  const departmentId = cleanId(raw.departmentId, 32);
  const year = cleanString(raw.year, 8);
  const division = cleanString(raw.division, 8);

  if (!id || !name || !rollNumber || !departmentId) {
    return { ok: false, error: 'Student id, name, rollNumber, and departmentId are required.' };
  }
  if (!/^\d{10}$/.test(mobile)) {
    return { ok: false, error: `Invalid 10-digit mobile number for student ${name}.` };
  }
  if (!VALID_YEARS.has(year) || !VALID_DIVISIONS.has(division)) {
    return { ok: false, error: `Invalid year (${year}) or division (${division}) for student ${name}.` };
  }

  return {
    ok: true,
    data: {
      id,
      name,
      mobile,
      role: 'student', // Hard-locked server-side to prevent role escalation
      rollNumber,
      departmentId,
      year,
      division,
      isGraduated: Boolean(raw.isGraduated),
      ...(raw.graduationYear ? { graduationYear: cleanString(raw.graduationYear, 20) } : {}),
    },
  };
}

export const TEACHER_ALLOWED_KEYS = [
  'id',
  'name',
  'mobile',
  'role',
  'teacherCode',
  'departments',
  'assignedYears',
] as const;

export function pickTeacherDto(raw: any): { ok: true; data: any } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid teacher object.' };
  const id = cleanId(raw.id);
  const name = cleanString(raw.name, 120);
  const mobile = cleanString(raw.mobile, 15).replace(/\D/g, '');
  const teacherCode = cleanString(raw.teacherCode, 8).replace(/\D/g, '');

  if (!id || !name) {
    return { ok: false, error: 'Teacher id and name are required.' };
  }
  if (!/^\d{10}$/.test(mobile)) {
    return { ok: false, error: `Invalid 10-digit mobile number for teacher ${name}.` };
  }
  if (!/^\d{4,6}$/.test(teacherCode)) {
    return { ok: false, error: `Teacher security code for ${name} must be 4-6 digits.` };
  }

  const departments = Array.isArray(raw.departments)
    ? raw.departments.map((d: any) => cleanId(d, 32)).filter(Boolean).slice(0, 20)
    : [];
  const assignedYears = Array.isArray(raw.assignedYears)
    ? raw.assignedYears.map((y: any) => cleanString(y, 8)).filter((y: string) => VALID_YEARS.has(y))
    : [];

  return {
    ok: true,
    data: {
      id,
      name,
      mobile,
      role: 'teacher', // Hard-locked server-side
      teacherCode,
      departments,
      assignedYears,
    },
  };
}

export const ATTENDANCE_ALLOWED_KEYS = [
  'id',
  'studentId',
  'date',
  'status',
  'markedByTeacherId',
] as const;

export function pickAttendanceDto(raw: any): { ok: true; data: any } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid attendance record.' };
  const id = cleanId(raw.id);
  const studentId = cleanId(raw.studentId);
  const date = cleanString(raw.date, 25);
  const status = cleanString(raw.status, 15);
  const markedByTeacherId = cleanId(raw.markedByTeacherId);

  if (!id || !studentId || !date || !markedByTeacherId) {
    return { ok: false, error: 'Attendance record missing required fields.' };
  }
  if (!VALID_ATTENDANCE_STATUS.has(status)) {
    return { ok: false, error: `Invalid attendance status: ${status}` };
  }

  return {
    ok: true,
    data: { id, studentId, date, status, markedByTeacherId },
  };
}

export const NOTIFICATION_ALLOWED_KEYS = ['id', 'userId', 'message', 'date', 'read'] as const;

export function pickNotificationDto(raw: any): { ok: true; data: any } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid notification record.' };
  const id = cleanId(raw.id);
  const userId = cleanId(raw.userId);
  const message = cleanString(raw.message, 500);
  const date = cleanString(raw.date, 40) || new Date().toISOString();

  if (!id || !userId || !message) {
    return { ok: false, error: 'Notification requires id, userId, and message.' };
  }

  return {
    ok: true,
    data: {
      id,
      userId,
      message,
      date,
      read: Boolean(raw.read),
    },
  };
}

export const APPLICATION_ALLOWED_KEYS = [
  'id',
  'studentId',
  'studentName',
  'rollNumber',
  'departmentId',
  'type',
  'subject',
  'reason',
  'fromDate',
  'toDate',
  'appliedDate',
  'status',
  'reviewedBy',
  'reviewerRole',
  'reviewedDate',
  'remarks',
] as const;

export function pickApplicationDto(
  raw: any,
  isStaffReviewer: boolean
): { ok: true; data: any } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid application payload.' };
  const id = cleanId(raw.id);
  const studentId = cleanId(raw.studentId);
  const studentName = cleanString(raw.studentName, 120);
  const rollNumber = cleanString(raw.rollNumber, 40);
  const departmentId = cleanId(raw.departmentId, 32);
  const type = cleanString(raw.type, 60);
  const subject = cleanString(raw.subject, 160);
  const reason = cleanString(raw.reason, 1000);
  const fromDate = cleanString(raw.fromDate, 25);
  const toDate = cleanString(raw.toDate, 25);
  const appliedDate = cleanString(raw.appliedDate, 25) || new Date().toISOString().split('T')[0];

  if (!id || !studentId || !studentName || !rollNumber || !departmentId || !type || !reason) {
    return { ok: false, error: 'Application is missing required student or reason details.' };
  }

  if (!isStaffReviewer) {
    // Public student submissions MUST ALWAYS start as Pending without reviewer spoofing
    return {
      ok: true,
      data: {
        id,
        studentId,
        studentName,
        rollNumber,
        departmentId,
        type,
        subject,
        reason,
        fromDate,
        toDate,
        appliedDate,
        status: 'Pending',
      },
    };
  }

  const status = VALID_APP_STATUS.has(String(raw.status)) ? String(raw.status) : 'Pending';
  return {
    ok: true,
    data: {
      id,
      studentId,
      studentName,
      rollNumber,
      departmentId,
      type,
      subject,
      reason,
      fromDate,
      toDate,
      appliedDate,
      status,
      ...(raw.reviewedBy ? { reviewedBy: cleanString(raw.reviewedBy, 120) } : {}),
      ...(raw.reviewerRole ? { reviewerRole: cleanString(raw.reviewerRole, 40) } : {}),
      ...(raw.reviewedDate ? { reviewedDate: cleanString(raw.reviewedDate, 25) } : {}),
      ...(raw.remarks ? { remarks: cleanString(raw.remarks, 500) } : {}),
    },
  };
}

export const TERM_WORK_ALLOWED_KEYS = [
  'id',
  'studentId',
  'subjects',
  'overallRemarks',
  'eligibilityForExam',
  'evaluatedByTeacherName',
  'teacherDesignation',
  'verifiedByHodName',
  'evaluationDate',
] as const;

export function pickTermWorkDto(raw: any): { ok: true; data: any } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Invalid termWork payload.' };
  const id = cleanId(raw.id || `tw-${raw.studentId}`);
  const studentId = cleanId(raw.studentId);
  if (!id || !studentId) {
    return { ok: false, error: 'Term work record requires studentId.' };
  }

  const eligibilityForExam = VALID_ELIGIBILITY.has(String(raw.eligibilityForExam))
    ? String(raw.eligibilityForExam)
    : 'Eligible';

  const subjects = Array.isArray(raw.subjects)
    ? raw.subjects.slice(0, 20).map((s: any) => ({
        subjectCode: cleanString(s?.subjectCode, 20),
        subjectName: cleanString(s?.subjectName, 120),
        assignments: {
          total: Number(s?.assignments?.total || 0),
          submitted: Number(s?.assignments?.submitted || 0),
          score: Number(s?.assignments?.score || 0),
          maxScore: Number(s?.assignments?.maxScore || 125),
        },
        manual: {
          totalExperiments: Number(s?.manual?.totalExperiments || 0),
          completedExperiments: Number(s?.manual?.completedExperiments || 0),
          status: cleanString(s?.manual?.status, 30),
        },
        notebook: {
          checked: Boolean(s?.notebook?.checked),
          lastCheckedDate: cleanString(s?.notebook?.lastCheckedDate, 25),
          remarks: cleanString(s?.notebook?.remarks, 250),
        },
        microProject: {
          title: cleanString(s?.microProject?.title, 150),
          status: cleanString(s?.microProject?.status, 30),
          marks: Number(s?.microProject?.marks || 0),
          maxMarks: Number(s?.microProject?.maxMarks || 25),
        },
        viva: {
          obtained: Number(s?.viva?.obtained || 0),
          maxMarks: Number(s?.viva?.maxMarks || 25),
          feedback: cleanString(s?.viva?.feedback, 250),
        },
        oral: {
          obtained: Number(s?.oral?.obtained || 0),
          maxMarks: Number(s?.oral?.maxMarks || 25),
        },
        termWorkMarks: Number(s?.termWorkMarks || 0),
        maxTermWorkMarks: Number(s?.maxTermWorkMarks || 25),
      }))
    : [];

  return {
    ok: true,
    data: {
      id,
      studentId,
      subjects,
      overallRemarks: cleanString(raw.overallRemarks, 500),
      eligibilityForExam,
      evaluatedByTeacherName: cleanString(raw.evaluatedByTeacherName, 120),
      teacherDesignation: cleanString(raw.teacherDesignation, 120),
      verifiedByHodName: cleanString(raw.verifiedByHodName, 120),
      evaluationDate: cleanString(raw.evaluationDate, 25),
    },
  };
}
