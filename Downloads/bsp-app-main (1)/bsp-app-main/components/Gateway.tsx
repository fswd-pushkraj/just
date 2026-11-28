import React, { useState } from 'react';
import { Student, Department, AttendanceRecord, TermWorkRecord, StudentApplication, Teacher, User } from '../types';
import { generateTermWorkForStudent } from '../constants';
import { apiRequest } from '../utils/errorMonitor';
import StudentSelectorModal from './gateway/StudentSelectorModal';
import TeacherReportLoginModal from './gateway/TeacherReportLoginModal';
import TermWorkModal from './gateway/TermWorkModal';
import AttendanceModal from './gateway/AttendanceModal';
import ApplicationsModal from './gateway/ApplicationsModal';
import ParentPortalModal from './gateway/ParentPortalModal';
import FacultyAdminLandingModal from './gateway/FacultyAdminLandingModal';
import StudentApplyLandingModal from './gateway/StudentApplyLandingModal';

interface GatewayProps {
  students: Student[];
  teachers: Teacher[];
  departments: Department[];
  attendanceRecords: AttendanceRecord[];
  termWorkRecords: TermWorkRecord[];
  applications: StudentApplication[];
  onAddApplication: (app: StudentApplication) => void;
  onUpdateApplication?: (app: StudentApplication) => Promise<boolean> | void;
  onUpdateTermWork?: (record: TermWorkRecord) => void;
  onStaffSessionSync?: (user: User) => void;
  onOpenStaffLogin: () => void;
}

type ActivePortalModal = 'none' | 'termWork' | 'attendance' | 'applications' | 'parents' | 'facultyAdminLanding' | 'studentApplyLanding';

const Gateway: React.FC<GatewayProps> = ({
  students,
  teachers,
  departments,
  attendanceRecords,
  termWorkRecords,
  applications,
  onAddApplication,
  onUpdateApplication,
  onUpdateTermWork,
  onStaffSessionSync,
  onOpenStaffLogin,
}) => {
  const [activePortal, setActivePortal] = useState<ActivePortalModal>('none');
  const [showTeacherReportLogin, setShowTeacherReportLogin] = useState<boolean>(false);
  const [showStudentSelector, setShowStudentSelector] = useState<boolean>(false);
  const [pendingPortalAfterStudentSelect, setPendingPortalAfterStudentSelect] = useState<'attendance' | 'applications' | 'none'>('none');
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  const [authenticatedTeacher, setAuthenticatedTeacher] = useState<Teacher | null>(null);

  // Active student for term work or student lookup
  const activeStudent = selectedStudent || students[0];
  const activeDepartment = departments.find(d => d.id === activeStudent?.departmentId);
  const activeTermWork = activeStudent
    ? (termWorkRecords.find(t => t.studentId === activeStudent.id) || generateTermWorkForStudent(activeStudent))
    : termWorkRecords[0];

  // Option 1 opens Teacher Login exclusively (Zero student lookup)
  const handleOpenOptionOne = () => {
    if (authenticatedTeacher) {
      setActivePortal('termWork');
    } else {
      setShowTeacherReportLogin(true);
    }
  };

  // Option 2 & 3 open student selector
  const handleOpenStudentService = (portalType: 'attendance' | 'applications') => {
    setPendingPortalAfterStudentSelect(portalType);
    setShowStudentSelector(true);
  };

  const handleStudentSelected = (student: Student) => {
    setSelectedStudent(student);
    setShowStudentSelector(false);
    if (pendingPortalAfterStudentSelect !== 'none') {
      setActivePortal(pendingPortalAfterStudentSelect);
      setPendingPortalAfterStudentSelect('none');
    }
  };

  const handleTeacherLoginSuccess = (teacher: Teacher, targetStudent: Student) => {
    setAuthenticatedTeacher(teacher);
    setSelectedStudent(targetStudent);
    setShowTeacherReportLogin(false);
    setActivePortal('termWork');
  };

  const handleTeacherLogout = () => {
    setAuthenticatedTeacher(null);
    setActivePortal('none');
    apiRequest('/api/auth/logout', { method: 'POST' }, 'Faculty Logout', true);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-40 shadow-sm backdrop-blur-md bg-slate-900/98">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 min-h-16 flex items-center justify-between gap-2 sm:gap-8">
          {/* Zone 1: Brand Wordmark with vibrant gradient icon matching Parent Portal */}
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <div className="w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex items-center justify-center font-black text-sm tracking-wider shadow-md">
              AMS
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm sm:text-base font-extrabold tracking-tight text-white block leading-tight truncate">
                  Polytechnic Academic Portal
                </span>
                <span className="hidden lg:inline-block shrink-0 text-[10px] font-mono uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold">
                  MSBTE K-Scheme
                </span>
              </div>
              <span className="hidden sm:block text-[10px] lg:text-[11px] text-slate-300 font-medium truncate">
                College Attendance & Continuous Evaluation System · Institute Code: 6013
              </span>
            </div>
          </div>

          {/* Zone 2: Navigation Links (Desktop) */}
          <nav className="hidden md:flex items-center gap-5 text-xs font-semibold uppercase tracking-wider text-slate-300">
            <button
              onClick={handleOpenOptionOne}
              className="hover:text-white hover:bg-slate-800/80 px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5"
            >
              <span>🔒 Faculty Term Work</span>
            </button>
            <button
              onClick={() => setActivePortal('facultyAdminLanding')}
              className="hover:text-white hover:bg-slate-800/80 px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5"
            >
              <span>🏛️ Admin / HOD</span>
            </button>
            <button
              onClick={() => setActivePortal('studentApplyLanding')}
              className="text-sky-300 hover:text-white bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/30 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 font-bold"
            >
              <span>✍️ Student Apply</span>
            </button>
            <button
              onClick={() => setActivePortal('applications')}
              className="hover:text-white hover:bg-slate-800/80 px-2.5 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5"
            >
              <span>⚖️ Approvals Desk</span>
            </button>
            <button
              onClick={() => setActivePortal('parents')}
              className="text-emerald-300 hover:text-white bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 px-3 py-1.5 rounded-lg transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 font-bold"
            >
              <span>👨‍👩‍👦 Parent Desk</span>
            </button>
          </nav>

          {/* Zone 3: Primary Action (Staff & Faculty Login) */}
          <div className="flex shrink-0 items-center">
            <button
              onClick={onOpenStaffLogin}
              className="px-3 sm:px-4 py-2 min-h-[44px] text-[11px] sm:text-xs font-bold text-slate-900 bg-white hover:bg-slate-100 rounded-xl shadow-xs hover:shadow transition-all whitespace-nowrap flex items-center gap-1.5 sm:gap-2 cursor-pointer active:scale-95"
            >
              <span className="sm:hidden">Sign In</span>
              <span className="hidden sm:inline">Staff &amp; Faculty Login</span>
              <span className="hidden sm:inline" aria-hidden="true">→</span>
            </button>
          </div>
        </div>

        {/* Mobile Quick Navigation Strip (Matching Parent Portal Mobile Strip) */}
        <div className="md:hidden bg-slate-950 border-t border-slate-800 px-3 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <button
            onClick={handleOpenOptionOne}
            className="px-3.5 py-2 min-h-[44px] rounded-xl bg-slate-800/90 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shadow-2xs active:bg-slate-700 flex items-center gap-1.5"
          >
            <span>🔒</span>
            <span>Faculty PIN</span>
          </button>
          <button
            onClick={() => setActivePortal('facultyAdminLanding')}
            className="px-3.5 py-2 min-h-[44px] rounded-xl bg-slate-800/90 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shadow-2xs active:bg-slate-700 flex items-center gap-1.5"
          >
            <span>🏛️</span>
            <span>Admin/HOD</span>
          </button>
          <button
            onClick={() => setActivePortal('studentApplyLanding')}
            className="px-3.5 py-2 min-h-[44px] rounded-xl bg-sky-600 text-white text-xs font-bold whitespace-nowrap shadow-xs active:bg-sky-700 flex items-center gap-1.5"
          >
            <span>✍️</span>
            <span>Apply Online</span>
          </button>
          <button
            onClick={() => setActivePortal('applications')}
            className="px-3.5 py-2 min-h-[44px] rounded-xl bg-slate-800/90 border border-slate-700 text-xs font-semibold text-slate-200 whitespace-nowrap shadow-2xs active:bg-slate-700 flex items-center gap-1.5"
          >
            <span>⚖️</span>
            <span>Approvals</span>
          </button>
          <button
            onClick={() => setActivePortal('parents')}
            className="px-3.5 py-2 min-h-[44px] rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 text-white text-xs font-bold whitespace-nowrap shadow-xs active:scale-95 flex items-center gap-1.5"
          >
            <span>👨‍👩‍👦</span>
            <span>Parent Portal</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-8 sm:space-y-12">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mx-auto space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-slate-100 text-xs text-slate-700 font-medium border border-slate-200/80 shadow-2xs">
            <span className="font-semibold text-slate-900">Official Diploma Portal</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>MSBTE Curriculum (K-Scheme)</span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span>Institute Code: 6013</span>
          </div>

          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-slate-900 tracking-tight leading-tight">
            Diploma Student & Academic Services Gateway
          </h1>

          <p className="text-xs sm:text-sm md:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed">
            Faculty assessment grading and term work certification, student biometric attendance surveillance, digital leave approval desk, and the secure 360° parent portal.
          </p>

          {/* Department Chips */}
          <div className="pt-1 flex flex-wrap justify-center items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold text-slate-800">Departments:</span>
            {departments.map((dept, idx) => (
              <React.Fragment key={dept.id}>
                <span className="font-medium text-slate-700">{dept.name}</span>
                {idx < departments.length - 1 && <span className="text-slate-300">·</span>}
              </React.Fragment>
            ))}
          </div>
        </div>

        {/* 4 Interactive Service Cards Grid */}
        <div className="gateway-service-grid grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 lg:gap-8">
          
          {/* Card 1: Faculty Login for Student Report & Term Work */}
          <div className="app-card bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 hover:border-indigo-500 hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white flex items-center justify-center font-bold text-xl shadow-xs group-hover:scale-105 transition-transform">
                  🛡️
                </div>
                <span className="text-xs font-bold text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 flex items-center gap-1 font-mono">
                  <span>🔒</span>
                  <span>Faculty PIN Required</span>
                </span>
              </div>

              <span className="text-xs font-bold uppercase tracking-wider text-indigo-600 block mb-1">Option 01</span>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-2 group-hover:text-indigo-700 transition-colors">
                Faculty Term Work Assessment Portal
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-4">
                Restricted continuous evaluation desk for authorized faculty members. Requires <strong>Faculty Security PIN</strong> verification first before access is granted. Grade laboratory manuals, notebook submissions, viva defense, and export 2-sheet MSBTE registers.
              </p>

              <div className="space-y-2 text-xs text-slate-600 pt-3 border-t border-slate-100">
                <div className="flex items-start gap-2">
                  <span className="text-indigo-600 font-bold">✓</span>
                  <span><strong>Faculty Security PIN First:</strong> Only authorized personnel can enter</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-indigo-600 font-bold">✓</span>
                  <span>Continuous Lab Manual, Assignment & Viva Voce Grading</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-indigo-600 font-bold">✓</span>
                  <span>AI MSBTE Statutory Term Audit & Two-Sheet Excel Register</span>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              {authenticatedTeacher ? (
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                  <span className="text-xs font-semibold text-emerald-800">
                    Authorized: <strong>{authenticatedTeacher.name}</strong>
                  </span>
                </div>
              ) : (
                <span className="text-xs font-medium text-slate-500">Requires 4-digit faculty PIN</span>
              )}
              
              <div className="flex items-center gap-2 w-full sm:w-auto">
                {authenticatedTeacher && (
                  <button
                    onClick={() => setShowTeacherReportLogin(true)}
                    className="px-3 py-2 min-h-[44px] text-xs font-semibold text-slate-700 hover:text-slate-900 border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors cursor-pointer"
                    title="Change Faculty or Class Setup"
                  >
                    Setup
                  </button>
                )}
                <button
                  onClick={handleOpenOptionOne}
                  className="flex-1 sm:flex-initial px-5 py-2.5 min-h-[44px] bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-95"
                >
                  <span>{authenticatedTeacher ? 'Enter Portal' : 'Faculty PIN Login'}</span>
                  <span>→</span>
                </button>
              </div>
            </div>
          </div>

          {/* Card 2: Administrator / HOD Portal */}
          <div className="app-card bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 hover:border-sky-500 hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center font-bold text-xl shadow-xs group-hover:scale-105 transition-transform">
                  🏛️
                </div>
                <span className="text-xs font-bold text-sky-800 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-200">
                  Principal & HOD Desk
                </span>
              </div>
              
              <span className="text-xs font-bold uppercase tracking-wider text-sky-600 block mb-1">Option 02</span>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-2 group-hover:text-sky-700 transition-colors">
                Administrator / HOD Portal
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-4">
                Official executive governance desk for <strong>Principal, Vice-Principal, and Department Heads (HOD)</strong>. Surveillance of college-wide biometric attendance registers, 75% defaulter detection, term work marksheet certification, and MSBTE regulatory compliance.
              </p>

              <div className="p-3.5 rounded-xl bg-sky-50/70 border border-sky-100 space-y-2 text-xs text-sky-950">
                <div className="flex items-start gap-2">
                  <span className="text-sky-600 font-bold text-sm leading-none mt-0.5">🚨</span>
                  <div>
                    <strong>Mandatory 75% Defaulter Surveillance:</strong> Real-time detection of students below board eligibility threshold.
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-sky-600 font-bold text-sm leading-none mt-0.5">📋</span>
                  <div>
                    <strong>College-Wide Attendance Registers:</strong> Live surveillance across Mechanical, Computer, Civil, ENTC, and IT departments.
                  </div>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-sky-600 font-bold text-sm leading-none mt-0.5">✍️</span>
                  <div>
                    <strong>HOD Term Work Sign-Off Seal:</strong> Review and endorse continuous assessment marks before MSBTE submission.
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-500">Executive board oversight & logs</span>
              <button
                onClick={() => setActivePortal('facultyAdminLanding')}
                className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-95"
              >
                <span>Enter Administrator Desk</span>
                <span>→</span>
              </button>
            </div>
          </div>

          {/* Card 3: Approvals Desk */}
          <div className="app-card bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 hover:border-blue-500 hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center font-bold text-xl shadow-xs group-hover:scale-105 transition-transform">
                  📝
                </div>
                <span className="text-xs font-bold text-sky-800 bg-sky-50 px-2.5 py-1 rounded-lg border border-sky-200">
                  All Departments E-Services
                </span>
              </div>

              <span className="text-xs font-bold uppercase tracking-wider text-sky-600 block mb-1">Option 03</span>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-2 group-hover:text-sky-700 transition-colors">
                Approvals Desk
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-4">
                Primary gateway for <strong>All-Department Online Student Applications</strong> (Leave, Medical, Bonafide, OD, Concession) with instant unique approval IDs, alongside the statutory <strong>Faculty, HOD & Principal Review Desk</strong> for pending sanctions.
              </p>

              <div className="space-y-2 text-xs text-slate-600 pt-3 border-t border-slate-100">
                <div className="flex items-start gap-2">
                  <span className="text-sky-600 font-bold">✓</span>
                  <span><strong>Primary Option:</strong> Apply Online (All Depts) — Instant Unique Approval ID</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-sky-600 font-bold">✓</span>
                  <span><strong>Review Queue:</strong> Filtered by Pending, Under Process & Approved records</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-sky-600 font-bold">✓</span>
                  <span><strong>Sanction Authorities:</strong> Authorized Class Teacher, HOD & Principal sign-offs</span>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                onClick={() => setActivePortal('studentApplyLanding')}
                className="w-full sm:w-auto flex-1 px-5 py-2.5 min-h-[44px] bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-700 hover:to-indigo-700 text-white text-xs font-extrabold rounded-xl shadow-xs hover:shadow transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-95"
              >
                <span>✍️ Apply Online (All Depts)</span>
                <span>→</span>
              </button>
              <button
                onClick={() => setActivePortal('applications')}
                className="w-full sm:w-auto px-4 py-2.5 min-h-[44px] text-xs font-semibold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                title="Open Review & Sanctions Queue"
              >
                <span>⚖️ Approvals Desk</span>
              </button>
            </div>
          </div>

          {/* Card 4: Parents & Guardian Portal */}
          <div className="app-card bg-white rounded-2xl border border-slate-200 p-5 sm:p-8 hover:border-emerald-500 hover:shadow-xl transition-all duration-300 flex flex-col justify-between group">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex items-center justify-center font-bold text-xl shadow-xs group-hover:scale-105 transition-transform">
                  👨‍👩‍👦
                </div>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  7-Module Ward Dossier
                </span>
              </div>

              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 block mb-1">Option 04</span>
              <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 mb-2 group-hover:text-emerald-700 transition-colors">
                Parents & Guardian Portal
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-4">
                Secure overview for parents to monitor their child's holistic progress across <strong>7 core institutional modules</strong>: Student Profile, Academics, Finance & Fees, Communication & PTM, Campus Services, Conduct, and Security Admin.
              </p>

              <div className="space-y-2 text-xs text-slate-600 pt-3 border-t border-slate-100">
                <div className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span><strong>7 Structured Modules:</strong> Academics, Finance, Hostel, Safety, PTM</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span><strong>Password Protected:</strong> Deterministic codes [DEPT]-6DIGITS</span>
                </div>
                <div className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold">✓</span>
                  <span><strong>Official Ward Dossier:</strong> Direct PDF download and verified records</span>
                </div>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-500">Requires college parent code</span>
              <button
                onClick={() => setActivePortal('parents')}
                className="w-full sm:w-auto px-5 py-2.5 min-h-[44px] bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 active:scale-95"
              >
                <span>Enter Parent Portal</span>
                <span>→</span>
              </button>
            </div>
          </div>

        </div>

      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-6 text-center text-xs text-slate-500 px-4">
        <p>© 2026 Diploma Polytechnic Academic Portal · Aligned with MSBTE Curriculum (msbte.gov.in) · Institute Code: 6013</p>
      </footer>

      {/* Dedicated Teacher Login for Option 1 (No student lookup) */}
      {showTeacherReportLogin && (
        <TeacherReportLoginModal
          teachers={teachers}
          departments={departments}
          students={students}
          onSuccess={handleTeacherLoginSuccess}
          onAuthSessionSync={onStaffSessionSync}
          onClose={() => setShowTeacherReportLogin(false)}
        />
      )}

      {/* Student Selector for Attendance & Applications */}
      {showStudentSelector && (
        <StudentSelectorModal
          title={pendingPortalAfterStudentSelect === 'attendance' ? 'Student Attendance Record Lookup' : 'Student Application & Approvals Desk'}
          description="Identify student by Department, Year, Division, and Roll Number."
          students={students}
          departments={departments}
          initialStudent={selectedStudent}
          onSelectStudent={handleStudentSelected}
          onClose={() => setShowStudentSelector(false)}
        />
      )}

      {/* Term Work Modal (Teacher Evaluator Mode only) */}
      {activePortal === 'termWork' && activeStudent && activeTermWork && authenticatedTeacher && (
        <TermWorkModal
          student={activeStudent}
          termWork={activeTermWork}
          department={activeDepartment}
          departments={departments}
          termWorkRecords={termWorkRecords}
          teachers={teachers}
          students={students}
          authenticatedTeacher={authenticatedTeacher}
          onUpdateTermWork={onUpdateTermWork}
          onSelectStudent={st => setSelectedStudent(st)}
          onClose={() => setActivePortal('none')}
          onTeacherLogout={handleTeacherLogout}
        />
      )}

      {activePortal === 'attendance' && activeStudent && (
        <AttendanceModal
          student={activeStudent}
          attendanceRecords={attendanceRecords}
          department={activeDepartment}
          onClose={() => setActivePortal('none')}
          onChangeStudent={() => {
            setActivePortal('none');
            setPendingPortalAfterStudentSelect('attendance');
            setShowStudentSelector(true);
          }}
        />
      )}

      {/* Student Application & Approvals Desk (Filtered queue with Teacher/HOD/Principal sanction) */}
      {activePortal === 'applications' && (
        <ApplicationsModal
          applications={applications}
          students={students}
          departments={departments}
          teachers={teachers}
          authenticatedTeacher={authenticatedTeacher}
          onStaffAuthSuccess={onStaffSessionSync}
          onUpdateApplication={onUpdateApplication || onAddApplication}
          onOpenStudentApply={() => setActivePortal('studentApplyLanding')}
          onClose={() => setActivePortal('none')}
        />
      )}

      {/* New Landing Page: All-Department Student Application Portal */}
      {activePortal === 'studentApplyLanding' && (
        <StudentApplyLandingModal
          students={students}
          departments={departments}
          applications={applications}
          onAddApplication={onAddApplication}
          onOpenApprovalsDesk={() => setActivePortal('applications')}
          onClose={() => setActivePortal('none')}
        />
      )}

      {activePortal === 'parents' && (
        <ParentPortalModal
          students={students}
          departments={departments}
          attendanceRecords={attendanceRecords}
          termWorkRecords={termWorkRecords}
          applications={applications}
          onClose={() => setActivePortal('none')}
        />
      )}

      {/* Administrator / HOD Portal */}
      {activePortal === 'facultyAdminLanding' && (
        <FacultyAdminLandingModal
          students={students}
          teachers={teachers}
          departments={departments}
          attendanceRecords={attendanceRecords}
          termWorkRecords={termWorkRecords}
          authenticatedTeacher={authenticatedTeacher}
          onOpenStaffLogin={onOpenStaffLogin}
          onInspectStudentAttendance={(student) => {
            setSelectedStudent(student);
            setActivePortal('attendance');
          }}
          onClose={() => setActivePortal('none')}
        />
      )}
    </div>
  );
};

export default Gateway;
