export enum UserRole {
  Student = 'student',
  Teacher = 'teacher',
  Admin = 'admin',
}

export enum AttendanceStatus {
  Present = 'Present',
  Absent = 'Absent',
}

export enum StudentYear {
  FY = 'FY', // First Year
  SY = 'SY', // Second Year
  TY = 'TY', // Third Year
}

export enum StudentDivision {
  A = 'A',
  B = 'B',
  C = 'C',
}

interface BaseUser {
  id: string;
  name: string;
  mobile: string;
  role: UserRole;
}

export interface Student extends BaseUser {
  role: UserRole.Student;
  rollNumber: string;
  departmentId: string;
  year: StudentYear;
  division: StudentDivision;
  isGraduated?: boolean;
  graduationYear?: string;
}

export interface Teacher extends BaseUser {
  role: UserRole.Teacher;
  teacherCode: string;
  departments: string[];
  assignedYears: StudentYear[];
}

export interface Admin extends BaseUser {
  role: UserRole.Admin;
}

export type User = Student | Teacher | Admin;

export interface Department {
  id: string;
  name: string;
  teacherId: string;
}

export interface DashboardDataSummary {
  counts: {
    students: number;
    teachers: number;
    attendanceRecords: number;
    notifications: number;
    termWorkRecords: number;
    applications: number;
    departments: number;
  };
  studentsByDepartment: { _id: string; total: number; active: number; graduated: number }[];
  studentsByYear: { _id: string; total: number }[];
  studentsByDepartmentYear: { _id: { departmentId: string; year: string }; total: number }[];
  teachersByDepartment: { _id: string; total: number }[];
  teachersByYear: { _id: string; total: number }[];
  attendanceByDepartment: { departmentId: string; total: number; present: number }[];
}

export interface AttendanceRecord {
  id: string;
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  markedByTeacherId: string;
}

export interface Notification {
    id: string;
    userId: string;
    message: string;
    date: string; // ISO String
    read: boolean;
}

export interface TermWorkSubject {
  subjectCode: string;
  subjectName: string;
  assignments: {
    total: number;
    submitted: number;
    score: number;
    maxScore: number;
  };
  manual: {
    totalExperiments: number;
    completedExperiments: number;
    status: 'Completed' | 'Pending Verification' | 'Incomplete';
  };
  notebook: {
    checked: boolean;
    lastCheckedDate: string;
    remarks: string;
  };
  microProject: {
    title: string;
    guideTeacher: string;
    status: 'Approved' | 'Under Review' | 'In Progress' | 'Submitted';
    marks: number;
    maxMarks: number;
  };
  viva: {
    obtained: number;
    maxMarks: number;
    feedback: string;
  };
  oral: {
    obtained: number;
    maxMarks: number;
  };
}

export interface TermWorkRecord {
  id: string;
  studentId: string;
  subjects: TermWorkSubject[];
  overallRemarks: string;
  eligibilityForExam: 'Eligible' | 'Provisional' | 'Detained';
  evaluatedByTeacherName: string;
  teacherDesignation: string;
  verifiedByHodName: string;
  evaluationDate: string;
}

export type ApplicationType = 
  | 'Leave Application' 
  | 'Medical Leave' 
  | 'Bonafide Certificate' 
  | 'OD / Event Permission' 
  | 'Railway / Bus Concession';

export type ApplicationStatus = 'Pending' | 'Under Process' | 'Approved' | 'Rejected';

export interface StudentApplication {
  id: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  departmentId: string;
  type: ApplicationType;
  subject: string;
  reason: string;
  fromDate: string;
  toDate: string;
  appliedDate: string;
  status: ApplicationStatus;
  reviewedBy?: string;
  reviewerRole?: 'Teacher' | 'HOD' | 'Principal';
  reviewedDate?: string;
  remarks?: string;
}


