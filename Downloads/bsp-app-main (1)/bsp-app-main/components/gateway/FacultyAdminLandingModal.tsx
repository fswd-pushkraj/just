import React, { useState, useMemo } from 'react';
import { Student, Teacher, Department, AttendanceRecord, TermWorkRecord } from '../../types';

interface FacultyAdminLandingModalProps {
  students: Student[];
  teachers: Teacher[];
  departments: Department[];
  attendanceRecords: AttendanceRecord[];
  termWorkRecords: TermWorkRecord[];
  authenticatedTeacher?: Teacher | null;
  onOpenStaffLogin: () => void;
  onInspectStudentAttendance: (student: Student) => void;
  onClose: () => void;
}

const FacultyAdminLandingModal: React.FC<FacultyAdminLandingModalProps> = ({
  students,
  departments,
  attendanceRecords,
  termWorkRecords,
  onOpenStaffLogin,
  onInspectStudentAttendance,
  onClose,
}) => {
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>('all');
  const [defaultersOnly, setDefaultersOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Compute student stats for administrator overview
  const studentStats = useMemo(() => {
    return students.map(st => {
      const recs = attendanceRecords.filter(r => r.studentId === st.id);
      const total = recs.length;
      const present = recs.filter(r => r.status === 'Present').length;
      const pct = total > 0 ? (present / total) * 100 : 0;
      const dept = departments.find(d => d.id === st.departmentId);
      const tw = termWorkRecords.find(t => t.studentId === st.id);

      return {
        student: st,
        departmentName: dept?.name || 'Engineering',
        totalDays: total,
        presentDays: present,
        attendancePct: pct,
        isDefaulter: pct < 75 && total > 0,
        hasTermWork: !!tw,
      };
    });
  }, [students, attendanceRecords, departments, termWorkRecords]);

  // Overall college metrics
  const totalStudents = studentStats.length;
  const defaulterCount = studentStats.filter(s => s.isDefaulter).length;
  const avgAttendance = studentStats.length > 0
    ? studentStats.reduce((sum, s) => sum + s.attendancePct, 0) / studentStats.length
    : 0;
  const termWorkCertifiedCount = studentStats.filter(s => s.hasTermWork).length;

  // Filtered students for administrator audit table
  const filteredStudents = useMemo(() => {
    return studentStats.filter(item => {
      if (selectedDeptFilter !== 'all' && item.student.departmentId !== selectedDeptFilter) {
        return false;
      }
      if (defaultersOnly && !item.isDefaulter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = item.student.name.toLowerCase().includes(q);
        const matchRoll = item.student.rollNumber.toLowerCase().includes(q);
        const matchDept = item.departmentName.toLowerCase().includes(q);
        if (!matchName && !matchRoll && !matchDept) return false;
      }
      return true;
    });
  }, [studentStats, selectedDeptFilter, defaultersOnly, searchQuery]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[94vh] max-w-6xl sm:rounded-2xl rounded-none shadow-2xl border-0 sm:border border-slate-200 my-0 sm:my-2 overflow-hidden flex flex-col">
        
        {/* Top Header Banner */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center font-bold text-white shadow-md text-base sm:text-lg shrink-0">
              🏛️
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-lg font-bold tracking-tight truncate">
                  Administrator / HOD Portal
                </h2>
                <span className="text-[9px] sm:text-[10px] font-mono uppercase bg-sky-500/20 text-sky-300 border border-sky-400/30 px-2 py-0.5 rounded-full font-semibold shrink-0">
                  Principal & HOD Governance Desk
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Executive Attendance Surveillance, 75% Board Defaulter Tracking & Term Work Certification
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                onClose();
                onOpenStaffLogin();
              }}
              className="hidden sm:inline-flex min-h-[40px] px-3.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-xs active:scale-95 items-center justify-center"
            >
              Staff / Admin Login →
            </button>
            <button
              onClick={onClose}
              className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors text-sm font-bold"
              aria-label="Close"
              title="Close Portal"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Sub-header Context Bar */}
        <div className="bg-slate-100 px-6 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              MSBTE Curriculum Framework (K-Scheme)
            </span>
            <span className="text-slate-300">|</span>
            <span>Academic Year: <strong>2025–2026</strong></span>
            <span className="text-slate-300">|</span>
            <span>Institute Code: <strong>6013</strong></span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-500">
              Access Role: <strong className="text-slate-800">College Principal & Department Heads (HOD)</strong>
            </span>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50">

          {/* ======================================================== */}
          {/* SINGLE SECTION: ADMINISTRATOR / HOD PORTAL */}
          {/* ======================================================== */}
          <div className="bg-white rounded-xl border border-sky-200 shadow-xs p-6 flex flex-col justify-between hover:border-sky-400 transition-all">
            <div className="space-y-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-sky-50 border border-sky-100 text-sky-700 flex items-center justify-center text-2xl font-bold">
                    🏛️
                  </div>
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-sky-600 block">
                      Executive Governance Hub
                    </span>
                    <h3 className="text-xl font-bold text-slate-900">
                      College Administrator & HOD Portal
                    </h3>
                  </div>
                </div>
                <span className="text-xs bg-sky-50 text-sky-700 border border-sky-200 px-3 py-1 rounded-full font-semibold">
                  Principal · Vice-Principal · HOD · Exam Cell
                </span>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">
                Centralized executive surveillance and board compliance desk. Monitor college-wide biometric attendance rates, enforce statutory 75% examination eligibility requirements, review continuous term work marks, and approve departmental registers before submission to the MSBTE portal.
              </p>

              {/* High Level Metrics Bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  <span className="text-[11px] text-slate-500 font-medium block">Total Students</span>
                  <strong className="text-lg sm:text-xl font-bold text-slate-900">{totalStudents}</strong>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Across 5 Departments</span>
                </div>
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl">
                  <span className="text-[11px] text-emerald-700 font-medium block">College Avg %</span>
                  <strong className="text-lg sm:text-xl font-bold text-emerald-800">{avgAttendance.toFixed(1)}%</strong>
                  <span className="text-[10px] text-emerald-600 block mt-0.5">Board Benchmark &ge; 75%</span>
                </div>
                <div className={`p-3 rounded-xl border ${defaulterCount > 0 ? 'bg-amber-50 border-amber-200' : 'bg-slate-50 border-slate-200'}`}>
                  <span className="text-[11px] text-amber-700 font-medium block">Defaulters (&lt;75%)</span>
                  <strong className="text-lg sm:text-xl font-bold text-amber-900">{defaulterCount}</strong>
                  <span className="text-[10px] text-amber-700 block mt-0.5">Detention Notices Flagged</span>
                </div>
                <div className="p-3 bg-sky-50 border border-sky-200 rounded-xl">
                  <span className="text-[11px] text-sky-700 font-medium block">TW Marksheets</span>
                  <strong className="text-lg sm:text-xl font-bold text-sky-900">{termWorkCertifiedCount}</strong>
                  <span className="text-[10px] text-sky-600 block mt-0.5">Continuous Records</span>
                </div>
              </div>

              {/* Administrative Responsibilities & Capabilities */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-700">
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    <span>🚨</span>
                    <span>75% Defaulter Surveillance</span>
                  </div>
                  <p className="text-slate-600 leading-tight">
                    Instant identification of students below board eligibility threshold requiring parent notification and detention warnings.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    <span>📋</span>
                    <span>Department Roster Oversight</span>
                  </div>
                  <p className="text-slate-600 leading-tight">
                    Review attendance patterns and laboratory submissions across Mechanical, Computer, Civil, ENTC, and IT departments.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-bold text-slate-900 text-sm">
                    <span>✍️</span>
                    <span>HOD Term Work Sign-Off</span>
                  </div>
                  <p className="text-slate-600 leading-tight">
                    Statutory authorization and sign-off seal on continuous marks before final submission to MSBTE official portal.
                  </p>
                </div>
              </div>

              {/* Full Admin Quick Launcher */}
              <div className="p-4 bg-slate-900 text-white rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 shadow-sm">
                <div className="text-xs space-y-0.5">
                  <span className="font-bold text-sm text-white block">Official Staff & Admin Management Desk</span>
                  <span className="text-slate-300 text-xs">
                    Access master faculty assignments, student leave approvals, timetable logs, and institutional reporting.
                  </span>
                </div>
                <button
                  onClick={() => {
                    onClose();
                    onOpenStaffLogin();
                  }}
                  className="px-4 py-2 bg-sky-400 hover:bg-sky-300 text-slate-950 font-bold text-xs rounded-lg transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                >
                  Enter Executive Dashboard →
                </button>
              </div>
            </div>
          </div>

          {/* ======================================================== */}
          {/* LIVE INSTITUTIONAL ATTENDANCE & DEFAULTER AUDIT CONSOLE */}
          {/* ======================================================== */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="text-lg">📊</span>
                <div>
                  <h4 className="text-sm font-bold">College-Wide Attendance & Defaulter Surveillance Console</h4>
                  <p className="text-[11px] text-slate-300">
                    Direct board compliance monitoring. Filter by department or inspect students at risk of exam hall ticket detention.
                  </p>
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {/* Department filter */}
                <select
                  value={selectedDeptFilter}
                  onChange={e => setSelectedDeptFilter(e.target.value)}
                  className="bg-slate-800 text-slate-200 border border-slate-700 rounded-lg px-2.5 py-1 text-xs focus:ring-1 focus:ring-sky-400 focus:outline-none"
                >
                  <option value="all">All Departments</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>

                {/* Defaulters toggle */}
                <button
                  onClick={() => setDefaultersOnly(!defaultersOnly)}
                  className={`px-2.5 py-1 rounded-lg font-semibold text-xs transition-colors cursor-pointer flex items-center gap-1 border ${
                    defaultersOnly
                      ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:text-white'
                  }`}
                >
                  <span>⚠️</span>
                  <span>Defaulters Only (&lt;75%)</span>
                </button>

                {/* Search query input */}
                <input
                  type="text"
                  placeholder="Search student or roll..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="bg-slate-800 text-slate-200 placeholder-slate-400 border border-slate-700 rounded-lg px-2.5 py-1 text-xs focus:ring-1 focus:ring-sky-400 focus:outline-none w-36 sm:w-44"
                />
              </div>
            </div>

            {/* Attendance Table */}
            <div className="overflow-x-auto max-h-72">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 uppercase tracking-wider text-[10px] font-bold sticky top-0 border-b border-slate-200">
                  <tr>
                    <th className="py-2.5 px-4">Student & Roll No.</th>
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Year / Div</th>
                    <th className="py-2.5 px-3 text-center">Sessions (P / Total)</th>
                    <th className="py-2.5 px-3 text-center">Attendance %</th>
                    <th className="py-2.5 px-3 text-center">Board Status</th>
                    <th className="py-2.5 px-4 text-right">Direct Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-slate-400 text-xs">
                        No students match the selected filter criteria.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map(item => (
                      <tr key={item.student.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-4">
                          <span className="font-bold text-slate-900 block">{item.student.name}</span>
                          <span className="font-mono text-[11px] text-slate-500">{item.student.rollNumber}</span>
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-700">{item.departmentName}</td>
                        <td className="py-2.5 px-3 text-slate-600">
                          {item.student.year} · Div {item.student.division}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono text-slate-700">
                          {item.presentDays} / {item.totalDays}
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`font-mono font-bold px-2 py-0.5 rounded text-xs ${
                            item.isDefaulter
                              ? 'bg-red-100 text-red-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}>
                            {item.attendancePct.toFixed(1)}%
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {item.isDefaulter ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full">
                              <span>⚠️</span> Defaulter Notice
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full">
                              <span>✓</span> Eligible for Exams
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            onClick={() => {
                              onInspectStudentAttendance(item.student);
                            }}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors cursor-pointer"
                          >
                            Inspect Log →
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Footer Summary of Table */}
            <div className="bg-slate-50 px-5 py-2.5 border-t border-slate-200 text-xs text-slate-500 flex flex-wrap items-center justify-between gap-3">
              <span>
                Showing <strong>{filteredStudents.length}</strong> of {studentStats.length} students across 5 MSBTE diploma courses.
              </span>
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  &ge;75% Board Approved
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-red-500"></span>
                  &lt;75% Detention Warning
                </span>
              </div>
            </div>
          </div>

          {/* Statutory Notice */}
          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3.5 text-xs text-amber-900 flex items-start gap-3">
            <span className="text-base leading-none">⚖️</span>
            <div>
              <strong className="font-semibold text-amber-950">MSBTE Statutory Regulation Clause 14:</strong>
              <p className="mt-0.5 text-amber-800 leading-relaxed">
                Attendance records and continuous assessment marks are subject to external academic monitoring by the Maharashtra State Board of Technical Education. College Administrators and HODs are legally authorized to review all entries before final sign-off.
              </p>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="bg-white px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            DTE Code: <strong className="font-mono text-slate-800">6013</strong> · Autonomous Polytechnic Academic Cell
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Back to Services Gateway
            </button>
            <button
              onClick={() => {
                onClose();
                onOpenStaffLogin();
              }}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold transition-colors cursor-pointer"
            >
              Staff & Admin Login →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default FacultyAdminLandingModal;
