import React, { useState } from 'react';
import { Student, AttendanceRecord, TermWorkRecord, StudentApplication, Department } from '../../types';
import { getParentPassword, getDepartmentCode } from '../../constants';
import PrintWardDossierModal from './PrintWardDossierModal';

interface ParentPortalModalProps {
  students: Student[];
  departments: Department[];
  attendanceRecords: AttendanceRecord[];
  termWorkRecords: TermWorkRecord[];
  applications: StudentApplication[];
  onClose: () => void;
}

type TabKey = 
  | 'student_access'
  | 'academics'
  | 'finance'
  | 'communication'
  | 'campus_services'
  | 'student_development'
  | 'security_admin';

interface GrievanceTicket {
  id: string;
  category: string;
  subject: string;
  details: string;
  date: string;
  status: 'Resolved' | 'Under Investigation' | 'Pending Review';
  assignedTo: string;
  resolution?: string;
}

interface MeetingBooking {
  id: string;
  facultyName: string;
  designation: string;
  date: string;
  timeSlot: string;
  agenda: string;
  status: 'Confirmed' | 'Pending Confirmation';
}

const ParentPortalModal: React.FC<ParentPortalModalProps> = ({
  students,
  departments,
  attendanceRecords,
  termWorkRecords,
  applications,
  onClose,
}) => {
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [enteredPassword, setEnteredPassword] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [authenticatedStudent, setAuthenticatedStudent] = useState<Student | null>(null);
  const [activeTab, setActiveTab] = useState<TabKey>('student_access');
  const [showPrintDossier, setShowPrintDossier] = useState<boolean>(false);

  // Interactive local states for parent portal
  const [grievances, setGrievances] = useState<GrievanceTicket[]>([
    {
      id: 'GRV-2025-084',
      category: 'Academics & Timetable',
      subject: 'Inquiry regarding extra coaching for Applied Mathematics',
      details: 'Requesting weekend remedial batch for clearing basic calculus concepts.',
      date: '2025-01-18',
      status: 'Resolved',
      assignedTo: 'Prof. R. S. Kulkarni (Class Advisor)',
      resolution: 'Enrolled in Saturday Remedial Clinic, Batch B at Room 204 from 10:00 AM.'
    },
    {
      id: 'GRV-2025-102',
      category: 'Hostel & Mess',
      subject: 'Hot water availability in Sahyadri Wing B',
      details: 'Solar water heater maintenance issue reported by ward.',
      date: '2025-02-04',
      status: 'Resolved',
      assignedTo: 'Mr. S. V. Jadhav (Chief Hostel Warden)',
      resolution: 'Solar backup coil replaced on Feb 5; normal hot water flow restored.'
    }
  ]);

  const [newGrievanceCategory, setNewGrievanceCategory] = useState<string>('Academics');
  const [newGrievanceSubject, setNewGrievanceSubject] = useState<string>('');
  const [newGrievanceDetails, setNewGrievanceDetails] = useState<string>('');
  const [grievanceSuccessMessage, setGrievanceSuccessMessage] = useState<string>('');

  const [meetingBookings, setMeetingBookings] = useState<MeetingBooking[]>([
    {
      id: 'MTG-881',
      facultyName: 'Dr. V. B. Shinde',
      designation: 'Head of Department',
      date: '2025-02-15',
      timeSlot: '03:30 PM - 04:00 PM',
      agenda: 'MSBTE Final Semester Capstone Project review and sponsorship',
      status: 'Confirmed'
    }
  ]);

  const [bookingTeacher, setBookingTeacher] = useState<string>('Class Teacher & Mentor');
  const [bookingDate, setBookingDate] = useState<string>('2025-02-22');
  const [bookingSlot, setBookingSlot] = useState<string>('03:00 PM - 03:30 PM');
  const [bookingAgenda, setBookingAgenda] = useState<string>('');
  const [bookingFeedback, setBookingFeedback] = useState<string>('');

  // Notification Preferences
  const [notifDailyAttendance, setNotifDailyAttendance] = useState<boolean>(true);
  const [notifWhatsAppExam, setNotifWhatsAppExam] = useState<boolean>(true);
  const [notifFeeDeadlines, setNotifFeeDeadlines] = useState<boolean>(true);
  const [notifEmergencyAlerts, setNotifEmergencyAlerts] = useState<boolean>(true);
  const [notifSavedToast, setNotifSavedToast] = useState<string>('');

  // Finance Simulation
  const [feePaidOutstanding, setFeePaidOutstanding] = useState<boolean>(false);
  const [paymentSuccessToast, setPaymentSuccessToast] = useState<string>('');
  const [receiptToast, setReceiptToast] = useState<string>('');

  // Quick helper to fill demo credentials
  const handleSelectDemoStudent = (st: Student) => {
    setSelectedStudentId(st.id);
    const code = getParentPassword(st);
    setEnteredPassword(code);
    setError('');
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const targetStudent = students.find(s => s.id === selectedStudentId);
    if (!targetStudent) {
      setError('Please select or search for your child from the student roster.');
      return;
    }

    const expectedPassword = getParentPassword(targetStudent).toUpperCase();
    const cleanEntered = enteredPassword.trim().toUpperCase();

    if (cleanEntered === expectedPassword) {
      setAuthenticatedStudent(targetStudent);
    } else {
      setError(`Invalid parent access password for ${targetStudent.name}. Expected format: ${getDepartmentCode(targetStudent.departmentId)}-XXXXXX`);
    }
  };

  const handleAddGrievance = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGrievanceSubject.trim() || !newGrievanceDetails.trim()) return;

    const newTicket: GrievanceTicket = {
      id: `GRV-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
      category: newGrievanceCategory,
      subject: newGrievanceSubject.trim(),
      details: newGrievanceDetails.trim(),
      date: new Date().toISOString().split('T')[0],
      status: 'Pending Review',
      assignedTo: 'Office of the Principal / Dean Academics',
    };

    setGrievances([newTicket, ...grievances]);
    setNewGrievanceSubject('');
    setNewGrievanceDetails('');
    setGrievanceSuccessMessage(`Grievance ticket #${newTicket.id} registered successfully. You will receive an SMS notification upon faculty assignment.`);
    setTimeout(() => setGrievanceSuccessMessage(''), 5000);
  };

  const handleBookMeeting = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bookingAgenda.trim()) return;

    const newBooking: MeetingBooking = {
      id: `MTG-${Math.floor(100 + Math.random() * 900)}`,
      facultyName: bookingTeacher,
      designation: bookingTeacher.includes('HOD') ? 'Head of Department' : 'Academic Class Counselor',
      date: bookingDate,
      timeSlot: bookingSlot,
      agenda: bookingAgenda.trim(),
      status: 'Confirmed'
    };

    setMeetingBookings([newBooking, ...meetingBookings]);
    setBookingAgenda('');
    setBookingFeedback(`Meeting confirmed for ${bookingDate} (${bookingSlot}) with ${bookingTeacher}. Passcode sent to registered parent mobile.`);
    setTimeout(() => setBookingFeedback(''), 5000);
  };

  const handlePayFee = () => {
    setFeePaidOutstanding(true);
    setPaymentSuccessToast('Payment of ₹13,500 successfully processed via Gateway. Receipt #AMS-REC-2025-9942 generated.');
    setTimeout(() => setPaymentSuccessToast(''), 6000);
  };

  const handleDownloadReceipt = (receiptNum: string) => {
    setReceiptToast(`Downloading official digital receipt ${receiptNum} with institute seal & digital signature...`);
    setTimeout(() => setReceiptToast(''), 4000);
  };

  // If authenticated, calculate all child data
  const student = authenticatedStudent;
  const department = student ? departments.find(d => d.id === student.departmentId) : undefined;
  const studentAttendance = student ? attendanceRecords.filter(r => r.studentId === student.id) : [];
  const totalClasses = studentAttendance.length;
  const presentClasses = studentAttendance.filter(r => r.status === 'Present').length;
  const attendancePct = totalClasses > 0 ? (presentClasses / totalClasses) * 100 : 0;
  const isDefaulter = attendancePct < 75 && totalClasses > 0;

  const termWork = student ? termWorkRecords.find(t => t.studentId === student.id) : null;
  const studentApps = student ? applications.filter(a => a.studentId === student.id) : [];

  // Generate realistic derived registration IDs based on student roll & dept
  const prnNumber = student ? `2023${student.departmentId.toUpperCase().slice(0, 3)}00${student.rollNumber}` : '';
  const enrollmentNumber = student ? `MSBTE/PN/${student.departmentId.toUpperCase().slice(0, 3)}/${student.rollNumber}` : '';

  interface TabConfig {
    key: TabKey;
    label: string;
    icon: string;
    tagline: string;
    badge?: string;
    badgeColor?: string;
    themeColor: string;
    accentBorder: string;
  }

  const tabs: TabConfig[] = [
    {
      key: 'student_access',
      label: 'Student & Access',
      icon: '👤',
      tagline: 'Candidate bio-data, board enrollment, verified guardian contacts & security boundary',
      themeColor: 'from-blue-600 to-indigo-700',
      accentBorder: 'border-blue-600',
    },
    {
      key: 'academics',
      label: 'Academics',
      icon: '📚',
      tagline: 'Cumulative lecture attendance, Rule 17 threshold alerts, sessional marks & timetable',
      badge: isDefaulter ? 'Defaulter' : 'Satisfactory',
      badgeColor: isDefaulter ? 'bg-red-500 text-white' : 'bg-emerald-600 text-white',
      themeColor: 'from-emerald-600 to-teal-700',
      accentBorder: 'border-emerald-600',
    },
    {
      key: 'finance',
      label: 'Finance & Fees',
      icon: '💳',
      tagline: 'FRA sanctioned fee ledger, online receipt downloads & MahaDBT scholarship status',
      badge: feePaidOutstanding ? 'Cleared' : '₹13,500 Due',
      badgeColor: feePaidOutstanding ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800',
      themeColor: 'from-teal-600 to-cyan-700',
      accentBorder: 'border-teal-600',
    },
    {
      key: 'communication',
      label: 'Communication',
      icon: '💬',
      tagline: 'Institutional notices, parent-teacher conference booking & grievance ticket desk',
      badge: `${grievances.length} Active`,
      badgeColor: 'bg-indigo-100 text-indigo-800',
      themeColor: 'from-indigo-600 to-violet-700',
      accentBorder: 'border-indigo-600',
    },
    {
      key: 'campus_services',
      label: 'Campus Services',
      icon: '🏫',
      tagline: 'Campus hostel warden contacts, college bus telematics, emergency SOS & library books',
      themeColor: 'from-purple-600 to-fuchsia-700',
      accentBorder: 'border-purple-600',
    },
    {
      key: 'student_development',
      label: 'Student Development',
      icon: '🌟',
      tagline: 'Disciplinary conduct rating, mental health counseling cell & summer internship logs',
      badge: 'Grade A+',
      badgeColor: 'bg-amber-100 text-amber-800',
      themeColor: 'from-amber-600 to-orange-700',
      accentBorder: 'border-amber-600',
    },
    {
      key: 'security_admin',
      label: 'Security & Admin',
      icon: '🛡️',
      tagline: 'Parent password verification, session audit logs, data privacy & notification controls',
      themeColor: 'from-slate-700 to-slate-900',
      accentBorder: 'border-slate-700',
    },
  ];

  const currentTabConfig = tabs.find(t => t.key === activeTab) || tabs[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[94vh] max-w-5xl sm:rounded-2xl rounded-none shadow-2xl border-0 sm:border border-slate-200 my-0 sm:my-2 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center font-bold text-white shadow-md text-base sm:text-lg shrink-0">
              👨‍👩‍👦
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-lg font-bold tracking-tight truncate">Parents & Guardians Academic Portal</h2>
                <span className="text-[9px] sm:text-[10px] font-mono uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-full font-semibold shrink-0">
                  Verified Ward Gateway
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate hidden xs:block">
                Direct Board Governance, Continuous Evaluation & Guardian Services
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors shrink-0 text-sm font-bold"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* View Switching: Login vs Authenticated Child Dashboard */}
        {!student ? (
          <div className="p-4 sm:p-8 overflow-y-auto space-y-5 sm:space-y-6 flex-1">
            <div className="text-center max-w-md mx-auto">
              <div className="w-12 h-12 bg-emerald-50 text-emerald-700 rounded-2xl flex items-center justify-center mx-auto mb-2 text-xl font-bold shadow-xs border border-emerald-200">
                🔐
              </div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">Parent Secure Authentication</h3>
              <p className="text-xs text-slate-500 mt-1">
                Enter your ward's name and the specialized institutional access password provided by the Registrar's Office to unlock their 360° academic profile.
              </p>
            </div>

            {error && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-medium max-w-md mx-auto flex items-center gap-2">
                <span>⚠️</span>
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="max-w-md mx-auto space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  1. Select Student Name & Roll Number
                </label>
                <select
                  value={selectedStudentId}
                  onChange={e => {
                    setSelectedStudentId(e.target.value);
                    setError('');
                  }}
                  className="w-full min-h-[48px] px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs"
                >
                  <option value="">-- Choose student from college roster --</option>
                  {students.map(s => {
                    const dept = departments.find(d => d.id === s.departmentId);
                    return (
                      <option key={s.id} value={s.id}>
                        {s.name} (Roll: {s.rollNumber}) · {dept?.name || 'Diploma'} · {s.year}-{s.division}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <div className="flex flex-wrap justify-between items-center gap-1 mb-1.5">
                  <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider">
                    2. Institutional Parent Security Password
                  </label>
                  <span className="text-[10px] text-slate-400 font-mono">Format: [DEPT]-6DIGITS</span>
                </div>
                <input
                  type="text"
                  placeholder="e.g. ME-849201 or CS-492104"
                  value={enteredPassword}
                  onChange={e => setEnteredPassword(e.target.value)}
                  className="w-full min-h-[48px] px-3.5 py-2.5 text-sm sm:text-base border border-slate-300 rounded-xl bg-white font-mono uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs"
                />
              </div>

              <button
                type="submit"
                className="w-full min-h-[48px] py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl transition-all shadow-sm hover:shadow flex items-center justify-center gap-2"
              >
                <span>Unlock Ward Academic & Services Portal</span>
                <span>→</span>
              </button>
            </form>

            {/* Quick Demo Helper */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 max-w-lg mx-auto">
              <div className="flex items-center justify-between pb-2 border-b border-slate-200">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <span>🧪</span> One-Click Test Parent Credentials
                </span>
                <span className="text-[10px] text-slate-500 font-mono">Tap To Autofill</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-2 mb-3">
                Click any student below to immediately populate their secure parent credentials and verify the post-login dashboard modules:
              </p>
              <div className="space-y-2 text-xs">
                {students.slice(0, 4).map(st => {
                  const demoCode = getParentPassword(st);
                  const dept = departments.find(d => d.id === st.departmentId);
                  return (
                    <div
                      key={st.id}
                      onClick={() => handleSelectDemoStudent(st)}
                      className="p-3 rounded-xl bg-white border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/30 cursor-pointer flex flex-col xs:flex-row xs:items-center justify-between gap-2 transition-all shadow-xs group min-h-[52px]"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900 group-hover:text-emerald-800 text-xs sm:text-sm truncate">{st.name}</p>
                        <p className="text-[11px] text-slate-500 truncate">{dept?.name} · Roll: {st.rollNumber} · Class: {st.year}-{st.division}</p>
                      </div>
                      <div className="flex items-center justify-between xs:justify-end gap-2 shrink-0">
                        <span className="font-mono text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-lg group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                          {demoCode}
                        </span>
                        <span className="text-[10px] text-slate-400">Autofill ↵</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ) : (
          /* Authenticated Parent Child Dashboard with 7 Requested Modules */
          <div className="flex flex-col flex-1 overflow-hidden">
            {/* Child Profile Ribbon */}
            <div className="bg-slate-50 px-4 sm:px-6 py-3 sm:py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center text-xs sm:text-sm shadow-xs border-2 border-white shrink-0">
                  {student.name.split(' ').map(n => n[0]).join('').slice(0, 2)}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 truncate">{student.name}</h3>
                    <span className="text-[10px] bg-slate-200 text-slate-800 font-mono font-bold px-1.5 py-0.5 rounded">
                      Roll: {student.rollNumber}
                    </span>
                    <span className="text-[10px] bg-blue-100 text-blue-800 font-semibold px-1.5 py-0.5 rounded">
                      {student.year} Div {student.division}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-600 mt-0.5">
                    <span className="font-medium text-slate-800 truncate">{department?.name || 'Diploma Engineering'}</span>
                    <span className="text-slate-300">·</span>
                    <span className="font-mono text-slate-600 text-[11px]">PRN: {prnNumber}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto">
                <div className="hidden md:block text-right mr-1">
                  <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold border border-emerald-200">
                    PIN: {getParentPassword(student)}
                  </span>
                  <p className="text-[9px] text-slate-400 mt-0.5">Verified Guardian Session</p>
                </div>
                <button
                  onClick={() => setShowPrintDossier(true)}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 text-xs font-bold text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded-xl transition-all shadow-2xs flex items-center justify-center gap-1.5"
                >
                  <span>🖨️</span>
                  <span>Print Dossier</span>
                </button>
                <button
                  onClick={() => {
                    setAuthenticatedStudent(null);
                    setEnteredPassword('');
                  }}
                  className="flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-xl transition-colors flex items-center justify-center"
                >
                  Logout
                </button>
              </div>
            </div>

            {/* Notification Toasts if any */}
            {paymentSuccessToast && (
              <div className="bg-emerald-600 text-white text-xs px-4 sm:px-6 py-2 flex items-center justify-between shrink-0">
                <span>✅ {paymentSuccessToast}</span>
                <button onClick={() => setPaymentSuccessToast('')} className="text-white hover:text-emerald-200 p-1">✕</button>
              </div>
            )}
            {receiptToast && (
              <div className="bg-blue-600 text-white text-xs px-4 sm:px-6 py-2 flex items-center justify-between shrink-0">
                <span>📄 {receiptToast}</span>
                <button onClick={() => setReceiptToast('')} className="text-white hover:text-blue-200 p-1">✕</button>
              </div>
            )}
            {grievanceSuccessMessage && (
              <div className="bg-amber-600 text-white text-xs px-4 sm:px-6 py-2 flex items-center justify-between shrink-0">
                <span>📬 {grievanceSuccessMessage}</span>
                <button onClick={() => setGrievanceSuccessMessage('')} className="text-white hover:text-amber-200 p-1">✕</button>
              </div>
            )}
            {bookingFeedback && (
              <div className="bg-teal-700 text-white text-xs px-4 sm:px-6 py-2 flex items-center justify-between shrink-0">
                <span>🗓️ {bookingFeedback}</span>
                <button onClick={() => setBookingFeedback('')} className="text-white hover:text-teal-200 p-1">✕</button>
              </div>
            )}
            {notifSavedToast && (
              <div className="bg-slate-800 text-emerald-400 text-xs px-4 sm:px-6 py-1.5 flex items-center justify-between font-mono shrink-0">
                <span>✓ {notifSavedToast}</span>
                <button onClick={() => setNotifSavedToast('')} className="text-white p-1">✕</button>
              </div>
            )}

            {/* 7 Modular Category Tabs Navigation: Mobile Pill Strip + Desktop Grid */}
            <div className="bg-slate-100/95 border-b border-slate-200 px-3 sm:px-6 py-2 shrink-0">
              {/* Mobile Horizontal Scrollable Pills (< lg) */}
              <div className="lg:hidden flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth py-0.5">
                {tabs.map(t => {
                  const isActive = activeTab === t.key;
                  return (
                    <button
                      key={t.key}
                      onClick={() => setActiveTab(t.key)}
                      className={`shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all min-h-[44px] ${
                        isActive
                          ? 'bg-slate-900 text-white shadow-md ring-2 ring-emerald-500/40'
                          : 'bg-white text-slate-700 hover:text-slate-900 border border-slate-200 hover:bg-slate-50 shadow-2xs'
                      }`}
                    >
                      <span className="text-base">{t.icon}</span>
                      <span className="whitespace-nowrap">{t.label}</span>
                      {t.badge && (
                        <span className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-full font-mono leading-none ${
                          isActive ? 'bg-white/20 text-white' : (t.badgeColor || 'bg-slate-200 text-slate-700')
                        }`}>
                          {t.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Desktop 7-Column Matrix (>= lg) */}
              <div className="hidden lg:grid grid-cols-7 gap-2">
                {tabs.map(t => {
                  const isActive = activeTab === t.key;
                  return (
                    <button
                      key={t.key}
                      onClick={() => setActiveTab(t.key)}
                      className={`group flex flex-col items-center justify-center p-2 rounded-xl text-center transition-all relative ${
                        isActive
                          ? 'bg-white text-slate-900 shadow-sm border border-slate-300 ring-2 ring-emerald-500/30'
                          : 'bg-white/60 hover:bg-white text-slate-600 hover:text-slate-900 border border-slate-200/70 hover:shadow-2xs'
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1.5 w-full">
                        <span className={`text-base transition-transform group-hover:scale-110 ${isActive ? 'scale-105' : ''}`}>
                          {t.icon}
                        </span>
                        {t.badge && (
                          <span className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded-full font-mono leading-none ${t.badgeColor || 'bg-slate-200 text-slate-700'}`}>
                            {t.badge}
                          </span>
                        )}
                      </div>
                      <span className={`text-[11px] mt-1 leading-tight tracking-tight ${
                        isActive ? 'font-extrabold text-slate-900' : 'font-medium text-slate-700'
                      }`}>
                        {t.label}
                      </span>
                      {isActive && (
                        <span className="absolute -bottom-1 left-3 right-3 h-0.5 bg-emerald-600 rounded-full"></span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Post-Login Tab Content Container */}
            <div className="flex-1 overflow-y-auto p-3.5 sm:p-6 bg-slate-50/50 space-y-4 sm:space-y-5">
              {/* Active Module Institutional Banner */}
              <div className="bg-white rounded-xl border border-slate-200 p-3.5 sm:p-4.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-gradient-to-br ${currentTabConfig.themeColor} text-white flex items-center justify-center text-lg sm:text-xl shadow-xs shrink-0`}>
                    {currentTabConfig.icon}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <h3 className="text-sm sm:text-base font-extrabold text-slate-900 tracking-tight">
                        {currentTabConfig.label}
                      </h3>
                      {currentTabConfig.badge && (
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full font-mono ${currentTabConfig.badgeColor}`}>
                          {currentTabConfig.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2 sm:line-clamp-none">
                      {currentTabConfig.tagline}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs shrink-0">
                  <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-2.5 py-1 rounded-lg border border-slate-200">
                    Ward: <strong>{student.name}</strong> (Roll: {student.rollNumber})
                  </span>
                </div>
              </div>

              {/* =============================================================== */}
              {/* TAB 1: STUDENT AND ACCESS */}
              {/* =============================================================== */}
              {activeTab === 'student_access' && (
                <div className="space-y-6">
                  {/* [ ] Student profile and enrollment */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          Student Profile & Board Enrollment
                        </h4>
                        <p className="text-xs text-slate-500">Official Board Registration & Admission Particulars</p>
                      </div>
                      <span className="text-xs bg-emerald-50 text-emerald-700 font-medium px-2.5 py-1 rounded-full border border-emerald-200">
                        Status: Active & Enrolled (AY 2024-2025)
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                        <span className="text-slate-500 font-medium">Permanent Reg. No (PRN)</span>
                        <p className="font-mono font-bold text-slate-900 text-sm mt-0.5">{prnNumber}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                        <span className="text-slate-500 font-medium">Board Enrollment Number</span>
                        <p className="font-mono font-bold text-slate-900 text-sm mt-0.5">{enrollmentNumber}</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                        <span className="text-slate-500 font-medium">Admission Quota / Category</span>
                        <p className="font-bold text-slate-900 text-sm mt-0.5">CAP Round I (General / OBC)</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                        <span className="text-slate-500 font-medium">Assigned Class Teacher & Mentor</span>
                        <p className="font-bold text-slate-900 text-sm mt-0.5">Prof. A. R. Deshmukh</p>
                        <p className="text-[11px] text-slate-500 font-mono mt-0.5">📞 +91 98221 44520</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                        <span className="text-slate-500 font-medium">Date of Admission</span>
                        <p className="font-bold text-slate-900 text-sm mt-0.5">24 August 2023</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80">
                        <span className="text-slate-500 font-medium">Blood Group & Medical Card</span>
                        <p className="font-bold text-slate-900 text-sm mt-0.5">B+ (Allergy Record: None)</p>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Verified parent/guardian accounts */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="mb-4 pb-3 border-b border-slate-100 flex items-center justify-between">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                          Verified Parent / Guardian Accounts
                        </h4>
                        <p className="text-xs text-slate-500">Aadhaar & Mobile-Verified Contacts Authorized for Board Disclosures</p>
                      </div>
                      <span className="text-[11px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded font-mono font-semibold">
                        2FA Authenticated
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {/* Primary Guardian */}
                      <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-emerald-900 uppercase tracking-wider text-[11px]">Primary Guardian (Father)</span>
                          <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            ✓ Verified Contact
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 mt-2">Mr. Suresh {student.name.split(' ').slice(1).join(' ') || 'Patil'}</p>
                        <p className="text-slate-600 mt-1">📞 Mobile: <strong>+91 94220 81923</strong></p>
                        <p className="text-slate-600">✉️ Email: <strong>guardian.{student.rollNumber.toLowerCase()}@polytechnic.mail</strong></p>
                        <p className="text-[11px] text-slate-500 mt-2">Emergency SMS Broadcast Priority: <strong>Level 1 (Direct Dispatch)</strong></p>
                      </div>

                      {/* Secondary Guardian */}
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Secondary Guardian (Mother)</span>
                          <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                            ✓ Verified Contact
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-900 mt-2">Mrs. Sunita {student.name.split(' ').slice(1).join(' ') || 'Patil'}</p>
                        <p className="text-slate-600 mt-1">📞 Mobile: <strong>+91 98901 32411</strong></p>
                        <p className="text-slate-600">✉️ Email: <strong>sunita.{student.rollNumber.toLowerCase()}@gmail.com</strong></p>
                        <p className="text-[11px] text-slate-500 mt-2">Authorized for: <strong>Medical Endorsement & Leave Sanction</strong></p>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Student-specific access permissions */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="mb-3 pb-3 border-b border-slate-100">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                        Student-Specific Access Permissions & Delegation Policy
                      </h4>
                      <p className="text-xs text-slate-500">Security boundary established for ward credential isolation</p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2.5">
                        <span className="text-emerald-600 font-bold">✓</span>
                        <div>
                          <p className="font-semibold text-slate-800">Attendance & Defaulter Log</p>
                          <p className="text-[11px] text-slate-500">Real-time daily sync enabled</p>
                        </div>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2.5">
                        <span className="text-emerald-600 font-bold">✓</span>
                        <div>
                          <p className="font-semibold text-slate-800">Sessional & Board Marks</p>
                          <p className="text-[11px] text-slate-500">Continuous grading visibility</p>
                        </div>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2.5">
                        <span className="text-emerald-600 font-bold">✓</span>
                        <div>
                          <p className="font-semibold text-slate-800">Fee Ledger & Online Payment</p>
                          <p className="text-[11px] text-slate-500">Challan generation authorized</p>
                        </div>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2.5">
                        <span className="text-emerald-600 font-bold">✓</span>
                        <div>
                          <p className="font-semibold text-slate-800">Faculty PTM Booking</p>
                          <p className="text-[11px] text-slate-500">Direct advisor appointment booking</p>
                        </div>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2.5">
                        <span className="text-amber-600 font-bold">🔒</span>
                        <div>
                          <p className="font-semibold text-slate-800">Change of Core Particulars</p>
                          <p className="text-[11px] text-slate-500">Restricted to Registrar Office In-Person</p>
                        </div>
                      </div>
                      <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-start gap-2.5">
                        <span className="text-amber-600 font-bold">🔒</span>
                        <div>
                          <p className="font-semibold text-slate-800">Exam Hall Ticket Download</p>
                          <p className="text-[11px] text-slate-500">Requires Student Portal Sign-off</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================== */}
              {/* TAB 2: ACADEMICS */}
              {/* =============================================================== */}
              {activeTab === 'academics' && (
                <div className="space-y-6">
                  {/* [ ] Attendance and absence alerts */}
                  <div className={`p-4 sm:p-5 rounded-xl border ${
                    isDefaulter ? 'bg-red-50/60 border-red-200' : 'bg-emerald-50/60 border-emerald-200'
                  } shadow-xs`}>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                      <div>
                        <span className={`text-[10px] sm:text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                          isDefaulter ? 'bg-red-200 text-red-900' : 'bg-emerald-200 text-emerald-900'
                        }`}>
                          {isDefaulter ? '⚠️ Defaulter List Warning (Rule 17 Violation)' : '✓ Attendance Standing: Satisfactory'}
                        </span>
                        <h4 className="text-base sm:text-lg font-extrabold text-slate-900 mt-1">
                          Cumulative Term Attendance: {attendancePct.toFixed(1)}%
                        </h4>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {isDefaulter 
                            ? 'Mandatory board threshold is 75.0%. Ward is currently at risk of term work detention for MSBTE winter/summer practicals.'
                            : 'Ward meets the institutional minimum requirement (>75%) for unconditional board examination hall ticket issue.'}
                        </p>
                      </div>

                      <div className="w-full sm:w-auto text-left sm:text-right bg-white p-3.5 rounded-xl border border-slate-200 shadow-xs flex sm:flex-col items-center sm:items-end justify-between">
                        <span className={`text-2xl sm:text-3xl font-extrabold font-mono tabular-nums ${
                          isDefaulter ? 'text-red-600' : 'text-emerald-600'
                        }`}>
                          {presentClasses} <span className="text-sm font-normal text-slate-500">/ {totalClasses}</span>
                        </span>
                        <p className="text-[11px] text-slate-500 font-medium">Lectures & Practical Sessions</p>
                      </div>
                    </div>

                    {/* Absence Alerts Log */}
                    <div className="mt-4 pt-4 border-t border-slate-200/60">
                      <h5 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-2">
                        Recent Absence Records & Alerts
                      </h5>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                        <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                          <div>
                            <span className="font-bold text-slate-800">Applied Mechanics (Lab)</span>
                            <p className="text-[11px] text-slate-500">Date: 2025-02-03 (02:00 PM - 04:00 PM)</p>
                          </div>
                          <span className="text-red-700 font-semibold bg-red-100 px-2 py-0.5 rounded text-[11px]">Marked Absent</span>
                        </div>
                        <div className="p-2.5 rounded-lg bg-white border border-slate-200 flex items-center justify-between">
                          <div>
                            <span className="font-bold text-slate-800">Engineering Mathematics</span>
                            <p className="text-[11px] text-slate-500">Date: 2025-01-29 (10:15 AM - 11:15 AM)</p>
                          </div>
                          <span className="text-red-700 font-semibold bg-red-100 px-2 py-0.5 rounded text-[11px]">Marked Absent</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Marks, grades, and results */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                          Marks, Internal Sessional Tests & Board Results
                        </h4>
                        <p className="text-xs text-slate-500">Continuous Assessment & Previous Semester MSBTE Transcript</p>
                      </div>
                      <span className="text-xs bg-slate-100 text-slate-700 font-mono font-semibold px-2.5 py-1 rounded-lg self-start sm:self-auto">
                        Scheme: I-Scheme / K-Scheme
                      </span>
                    </div>

                    {/* Mobile Card-Based Sessional Marks (< sm) */}
                    <div className="block sm:hidden space-y-2.5">
                      {termWork ? (
                        termWork.subjects.map(s => {
                          const ut1 = Math.round(14 + (s.subjectCode.charCodeAt(0) % 6));
                          const ut2 = Math.round(15 + (s.subjectCode.charCodeAt(1) % 5));
                          const avg = ((ut1 + ut2) / 2).toFixed(1);
                          return (
                            <div key={s.subjectCode} className="p-3 bg-slate-50/80 rounded-xl border border-slate-200 space-y-2 shadow-2xs">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <span className="font-mono text-[10px] font-bold text-slate-600 bg-white px-1.5 py-0.5 rounded border border-slate-200">
                                    {s.subjectCode}
                                  </span>
                                  <p className="font-bold text-slate-900 text-xs mt-1 leading-tight">{s.subjectName}</p>
                                </div>
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 shrink-0">
                                  Cleared
                                </span>
                              </div>
                              <div className="grid grid-cols-3 gap-2 text-center pt-1 border-t border-slate-200/60">
                                <div className="p-1.5 bg-white rounded-lg border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">UT-1 (20)</span>
                                  <span className="font-mono font-bold text-slate-800 text-xs">{ut1}</span>
                                </div>
                                <div className="p-1.5 bg-white rounded-lg border border-slate-200">
                                  <span className="text-[10px] text-slate-500 block">UT-2 (20)</span>
                                  <span className="font-mono font-bold text-slate-800 text-xs">{ut2}</span>
                                </div>
                                <div className="p-1.5 bg-emerald-50 rounded-lg border border-emerald-200">
                                  <span className="text-[10px] text-emerald-700 block font-semibold">Avg (20)</span>
                                  <span className="font-mono font-black text-emerald-800 text-xs">{avg}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })
                      ) : (
                        <div className="p-4 text-center text-slate-400 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                          Loading sessional evaluation table...
                        </div>
                      )}
                    </div>

                    {/* Desktop Table View (>= sm) */}
                    <div className="hidden sm:block overflow-x-auto">
                      <table className="w-full text-xs text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase text-[10px]">
                            <th className="py-2.5 px-3">Subject Code & Name</th>
                            <th className="py-2.5 px-3">UT-1 (20)</th>
                            <th className="py-2.5 px-3">UT-2 (20)</th>
                            <th className="py-2.5 px-3">Avg Sessional</th>
                            <th className="py-2.5 px-3">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {termWork ? (
                            termWork.subjects.map(s => {
                              const ut1 = Math.round(14 + (s.subjectCode.charCodeAt(0) % 6));
                              const ut2 = Math.round(15 + (s.subjectCode.charCodeAt(1) % 5));
                              const avg = ((ut1 + ut2) / 2).toFixed(1);
                              return (
                                <tr key={s.subjectCode} className="hover:bg-slate-50/50">
                                  <td className="py-2.5 px-3 font-medium text-slate-800">
                                    <span className="font-mono text-slate-500 font-bold mr-1.5">{s.subjectCode}</span>
                                    {s.subjectName}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-slate-700">{ut1} / 20</td>
                                  <td className="py-2.5 px-3 font-mono text-slate-700">{ut2} / 20</td>
                                  <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{avg} / 20</td>
                                  <td className="py-2.5 px-3">
                                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                      Cleared
                                    </span>
                                  </td>
                                </tr>
                              );
                            })
                          ) : (
                            <tr>
                              <td colSpan={5} className="py-4 text-center text-slate-400">
                                Loading sessional evaluation table...
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                      <div>
                        <span className="font-bold text-slate-800">Previous Semester Board Result:</span>
                        <span className="text-emerald-700 font-extrabold ml-1.5">First Class with Distinction (81.40%)</span>
                      </div>
                      <button 
                        onClick={() => handleDownloadReceipt('MSBTE-SEMESTER-TRANSCRIPT')}
                        className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-xl font-bold shadow-2xs flex items-center justify-center gap-1.5"
                      >
                        <span>📄</span>
                        <span>Download Certified Marksheet</span>
                      </button>
                    </div>
                  </div>

                  {/* [ ] Timetable and examination schedule */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                          Timetable & Upcoming Examination Schedule
                        </h4>
                        <p className="text-xs text-slate-500">Weekly Lecture Slots & MSBTE Winter/Summer Theory & Practical Dates</p>
                      </div>
                      <span className="text-xs bg-amber-50 text-amber-800 font-semibold px-2 py-0.5 rounded border border-amber-200">
                        Exam Center: Code 0018
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      {/* Daily Routine */}
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                        <h5 className="font-bold text-slate-800 uppercase text-[11px] mb-2 flex items-center gap-1.5">
                          <span>⏰</span> Daily Academic Routine
                        </h5>
                        <ul className="space-y-1.5 text-slate-600">
                          <li className="flex justify-between border-b border-slate-200/60 pb-1">
                            <span>09:15 AM - 10:15 AM</span>
                            <span className="font-medium text-slate-900">Theory Lecture (Classroom 204)</span>
                          </li>
                          <li className="flex justify-between border-b border-slate-200/60 pb-1">
                            <span>10:15 AM - 11:15 AM</span>
                            <span className="font-medium text-slate-900">Theory Lecture (Classroom 204)</span>
                          </li>
                          <li className="flex justify-between border-b border-slate-200/60 pb-1">
                            <span>11:15 AM - 11:45 AM</span>
                            <span className="text-amber-700 font-semibold">Tea & Recess Break</span>
                          </li>
                          <li className="flex justify-between border-b border-slate-200/60 pb-1">
                            <span>11:45 AM - 01:45 PM</span>
                            <span className="font-medium text-slate-900">Hands-on Lab Session (Lab 3)</span>
                          </li>
                          <li className="flex justify-between">
                            <span>02:30 PM - 04:30 PM</span>
                            <span className="font-medium text-slate-900">Micro-Project / Tutorial Work</span>
                          </li>
                        </ul>
                      </div>

                      {/* Board Exam Schedule */}
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50">
                        <h5 className="font-bold text-slate-800 uppercase text-[11px] mb-2 flex items-center gap-1.5">
                          <span>📋</span> MSBTE Theory & Practical Schedule
                        </h5>
                        <ul className="space-y-2 text-slate-600">
                          <li className="p-2 bg-white rounded-lg border border-slate-200">
                            <div className="flex justify-between font-bold text-slate-800">
                              <span>External Practical & Oral Exam</span>
                              <span className="text-emerald-700">April 12 - 20, 2025</span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">Assigned external examiner appointed by board</p>
                          </li>
                          <li className="p-2 bg-white rounded-lg border border-slate-200">
                            <div className="flex justify-between font-bold text-slate-800">
                              <span>MSBTE Board Theory Examination</span>
                              <span className="text-blue-700">April 28 - May 17, 2025</span>
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">Written 70-mark pen-and-paper center examination</p>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Assignments and academic progress */}
                  {termWork && (
                    <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                      <div className="mb-3 pb-3 border-b border-slate-100">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-teal-500"></span>
                          Continuous Term Work & Assignment Progress
                        </h4>
                        <p className="text-xs text-slate-500">Lab Manual Sign-offs, Notebook Checking & Capstone Milestones</p>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                          <p className="text-[11px] text-slate-500 font-semibold uppercase">Lab Manuals</p>
                          <p className="text-xl font-extrabold text-slate-900 font-mono mt-1">
                            {termWork.subjects.filter(s => s.manual.status === 'Completed').length} / {termWork.subjects.length}
                          </p>
                          <p className="text-[10px] text-slate-500">Fully Verified</p>
                        </div>

                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                          <p className="text-[11px] text-slate-500 font-semibold uppercase">Assignments</p>
                          <p className="text-xl font-extrabold text-slate-900 font-mono mt-1">
                            {termWork.subjects.reduce((a, s) => a + s.assignments.submitted, 0)} / {termWork.subjects.reduce((a, s) => a + s.assignments.total, 0)}
                          </p>
                          <p className="text-[10px] text-slate-500">Submitted on Time</p>
                        </div>

                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                          <p className="text-[11px] text-slate-500 font-semibold uppercase">Notebook Checks</p>
                          <p className="text-xl font-extrabold text-emerald-600 mt-1">
                            {termWork.subjects.filter(s => s.notebook.checked).length} / {termWork.subjects.length}
                          </p>
                          <p className="text-[10px] text-slate-500">Staff Endorsed</p>
                        </div>

                        <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                          <p className="text-[11px] text-slate-500 font-semibold uppercase">Exam Clearance</p>
                          <p className={`text-xl font-extrabold mt-1 ${
                            termWork.eligibilityForExam === 'Eligible' ? 'text-emerald-600' : 'text-amber-600'
                          }`}>
                            {termWork.eligibilityForExam}
                          </p>
                          <p className="text-[10px] text-slate-500">Overall Clearance</p>
                        </div>
                      </div>

                      <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 text-xs">
                        <span className="font-bold text-slate-800">Faculty Advisor Assessment: </span>
                        <span className="text-slate-700 italic">"{termWork.overallRemarks}"</span>
                        <div className="mt-2 text-[11px] text-slate-500 font-mono flex flex-wrap gap-4">
                          <span>Evaluated by: <strong>{termWork.evaluatedByTeacherName} ({termWork.teacherDesignation})</strong></span>
                          <span>HOD Verification: <strong>{termWork.verifiedByHodName}</strong></span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* =============================================================== */}
              {/* TAB 3: FINANCE */}
              {/* =============================================================== */}
              {activeTab === 'finance' && (
                <div className="space-y-6">
                  {/* [ ] Fee breakdown and outstanding balance */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          Academic Year Fee Structure & Outstanding Balance
                        </h4>
                        <p className="text-xs text-slate-500">Approved by Shikshan Shulka Samiti (Fees Regulating Authority)</p>
                      </div>
                      <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-slate-100 text-slate-800 self-start sm:self-auto">
                        AY 2024-2025
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4">
                      <div className="p-3.5 sm:p-4 rounded-xl border border-slate-200 bg-slate-50">
                        <span className="text-[11px] font-semibold text-slate-500 uppercase">Total Sanctioned Fee</span>
                        <p className="text-xl sm:text-2xl font-extrabold font-mono text-slate-900 mt-1">₹68,500</p>
                        <p className="text-[10px] text-slate-400 mt-0.5">Includes Tuition & Development</p>
                      </div>

                      <div className="p-3.5 sm:p-4 rounded-xl border border-emerald-200 bg-emerald-50/40">
                        <span className="text-[11px] font-semibold text-emerald-800 uppercase">Amount Paid So Far</span>
                        <p className="text-xl sm:text-2xl font-extrabold font-mono text-emerald-700 mt-1">
                          {feePaidOutstanding ? '₹68,500' : '₹55,000'}
                        </p>
                        <p className="text-[10px] text-emerald-600 mt-0.5">Verified via State Bank Collect</p>
                      </div>

                      <div className={`p-3.5 sm:p-4 rounded-xl border ${
                        feePaidOutstanding ? 'bg-slate-50 border-slate-200' : 'bg-amber-50 border-amber-300'
                      }`}>
                        <span className="text-[11px] font-semibold text-slate-600 uppercase">Outstanding Balance</span>
                        <p className={`text-xl sm:text-2xl font-extrabold font-mono mt-1 ${
                          feePaidOutstanding ? 'text-slate-600' : 'text-amber-700'
                        }`}>
                          {feePaidOutstanding ? '₹0.00' : '₹13,500'}
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {feePaidOutstanding ? 'No pending college dues' : 'Due by March 15, 2025'}
                        </p>
                      </div>
                    </div>

                    {/* Mobile Card-Based Fee Heads (< sm) */}
                    <div className="block sm:hidden space-y-2.5">
                      {[
                        { head: 'Tuition Fee (FRA Approved)', total: '₹58,000', paid: '₹50,000', due: feePaidOutstanding ? '₹0' : '₹8,000' },
                        { head: 'Development Fee', total: '₹6,500', paid: '₹5,000', due: feePaidOutstanding ? '₹0' : '₹1,500' },
                        { head: 'MSBTE Exam Fee & Enrollment Deposit', total: '₹2,500', paid: feePaidOutstanding ? '₹2,500' : '₹0', due: feePaidOutstanding ? '₹0' : '₹2,500' },
                        { head: 'Gymkhana, Internet & Library Deposit', total: '₹1,500', paid: feePaidOutstanding ? '₹1,500' : '₹0', due: feePaidOutstanding ? '₹0' : '₹1,500' },
                      ].map((item, idx) => (
                        <div key={idx} className="p-3 bg-slate-50/80 rounded-xl border border-slate-200 space-y-2 shadow-2xs">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-bold text-slate-900 text-xs leading-tight">{item.head}</p>
                            <span className="font-mono text-xs font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                              {item.total}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-center pt-1 border-t border-slate-200/60">
                            <div className="p-1.5 bg-emerald-50 rounded-lg border border-emerald-200">
                              <span className="text-[10px] text-emerald-700 block font-semibold">Paid Amount</span>
                              <span className="font-mono font-bold text-emerald-800 text-xs">{item.paid}</span>
                            </div>
                            <div className={`p-1.5 rounded-lg border ${feePaidOutstanding ? 'bg-slate-100 border-slate-200' : 'bg-amber-50 border-amber-200'}`}>
                              <span className={`text-[10px] block font-semibold ${feePaidOutstanding ? 'text-slate-600' : 'text-amber-700'}`}>Balance Due</span>
                              <span className={`font-mono font-bold text-xs ${feePaidOutstanding ? 'text-slate-700' : 'text-amber-800'}`}>{item.due}</span>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>

                    {/* Desktop Detailed Breakdown Table (>= sm) */}
                    <div className="hidden sm:block overflow-x-auto text-xs">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 font-semibold uppercase text-[10px]">
                            <th className="py-2 px-3">Head of Account</th>
                            <th className="py-2 px-3">Total Amount</th>
                            <th className="py-2 px-3">Paid Amount</th>
                            <th className="py-2 px-3">Balance Due</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          <tr>
                            <td className="py-2 px-3 font-medium text-slate-800">Tuition Fee (FRA Approved)</td>
                            <td className="py-2 px-3 font-mono">₹58,000</td>
                            <td className="py-2 px-3 font-mono text-emerald-700">₹50,000</td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-900">{feePaidOutstanding ? '₹0' : '₹8,000'}</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-3 font-medium text-slate-800">Development Fee</td>
                            <td className="py-2 px-3 font-mono">₹6,500</td>
                            <td className="py-2 px-3 font-mono text-emerald-700">₹5,000</td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-900">{feePaidOutstanding ? '₹0' : '₹1,500'}</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-3 font-medium text-slate-800">MSBTE Exam Fee & Enrollment Deposit</td>
                            <td className="py-2 px-3 font-mono">₹2,500</td>
                            <td className="py-2 px-3 font-mono text-emerald-700">{feePaidOutstanding ? '₹2,500' : '₹0'}</td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-900">{feePaidOutstanding ? '₹0' : '₹2,500'}</td>
                          </tr>
                          <tr>
                            <td className="py-2 px-3 font-medium text-slate-800">Gymkhana, Internet & Library Caution Deposit</td>
                            <td className="py-2 px-3 font-mono">₹1,500</td>
                            <td className="py-2 px-3 font-mono text-emerald-700">{feePaidOutstanding ? '₹1,500' : '₹0'}</td>
                            <td className="py-2 px-3 font-mono font-bold text-slate-900">{feePaidOutstanding ? '₹0' : '₹1,500'}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {!feePaidOutstanding && (
                      <div className="mt-4 p-3.5 sm:p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div>
                          <p className="font-bold text-amber-900">Outstanding Balance: ₹13,500</p>
                          <p className="text-amber-800 text-[11px]">Clear balance to ensure hall ticket clearance without late penalty.</p>
                        </div>
                        <button
                          onClick={handlePayFee}
                          className="w-full sm:w-auto min-h-[44px] sm:min-h-0 px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-colors shadow-xs flex items-center justify-center gap-1.5"
                        >
                          <span>Pay Outstanding Balance Now</span>
                          <span>→</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* [ ] Payments, receipts, and deadlines */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                          Payment Receipts & Fee Deadlines
                        </h4>
                        <p className="text-xs text-slate-500">Download official stamped receipts for Income Tax 80C rebate</p>
                      </div>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900">AMS-REC-2024-0812</span>
                            <span className="text-emerald-700 bg-emerald-100 font-bold px-2 py-0.5 rounded text-[10px]">SUCCESS</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">Paid on 24 Aug 2024 · Mode: SBI NetBanking · Ref: SBI-TXN-902144</p>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
                          <span className="font-mono font-bold text-slate-900 text-sm">₹35,000</span>
                          <button
                            onClick={() => handleDownloadReceipt('AMS-REC-2024-0812')}
                            className="min-h-[44px] sm:min-h-0 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-xl font-bold flex items-center justify-center gap-1 shadow-2xs"
                          >
                            <span>⬇</span>
                            <span>Download PDF</span>
                          </button>
                        </div>
                      </div>

                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900">AMS-REC-2024-1190</span>
                            <span className="text-emerald-700 bg-emerald-100 font-bold px-2 py-0.5 rounded text-[10px]">SUCCESS</span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-0.5">Paid on 10 Dec 2024 · Mode: UPI Payment · Ref: UPI-2940182741</p>
                        </div>
                        <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
                          <span className="font-mono font-bold text-slate-900 text-sm">₹20,000</span>
                          <button
                            onClick={() => handleDownloadReceipt('AMS-REC-2024-1190')}
                            className="min-h-[44px] sm:min-h-0 px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 rounded-xl font-bold flex items-center justify-center gap-1 shadow-2xs"
                          >
                            <span>⬇</span>
                            <span>Download PDF</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Scholarships and financial assistance */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                          MahaDBT Scholarships & Financial Assistance
                        </h4>
                        <p className="text-xs text-slate-500">Government of Maharashtra Directorate of Technical Education Benefits</p>
                      </div>
                      <span className="text-[11px] bg-purple-50 text-purple-700 font-mono font-semibold px-2 py-0.5 rounded border border-purple-200">
                        Direct Benefit Transfer (DBT)
                      </span>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-slate-900 text-sm">
                            Rajarshi Chhatrapati Shahu Maharaj Shikshan Shulkh Shishyavrutti Yojna (EBC)
                          </p>
                          <p className="text-[11px] text-slate-500 font-mono">Scheme Code: DTE-SCH-2024-EBC</p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          ✓ 1st Installment Disbursed
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-200/60">
                        <div>
                          <span className="text-slate-500">Application ID</span>
                          <p className="font-mono font-bold text-slate-800">2425DTE10084920</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Sanctioned Concession (50%)</span>
                          <p className="font-mono font-bold text-emerald-700">₹29,000.00</p>
                        </div>
                        <div>
                          <span className="text-slate-500">Credit Destination</span>
                          <p className="font-bold text-slate-800">Aadhaar Linked College Account</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================== */}
              {/* TAB 4: COMMUNICATION */}
              {/* =============================================================== */}
              {activeTab === 'communication' && (
                <div className="space-y-6">
                  {/* [ ] Announcements and notifications */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                          Official Announcements & Circulars
                        </h4>
                        <p className="text-xs text-slate-500">Notices published by College Directorate and Department Head</p>
                      </div>
                      <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">Live Broadcast</span>
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-3">
                        <span className="text-xl">📢</span>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">Mandatory Industrial Visit to Tata Motors Pune</span>
                            <span className="text-[11px] text-slate-400 font-mono">Feb 08, 2025</span>
                          </div>
                          <p className="text-slate-600 mt-1">All 2nd and 3rd year diploma students must submit parental consent slip before Friday for safety protocol clearance.</p>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-3">
                        <span className="text-xl">📋</span>
                        <div className="flex-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">MSBTE Winter Exam Hall Ticket Distribution</span>
                            <span className="text-[11px] text-slate-400 font-mono">Jan 26, 2025</span>
                          </div>
                          <p className="text-slate-600 mt-1">Clearance certificates from Library and respective Lab in-charges must be produced at the Department counter.</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Faculty contact and meeting booking */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          Faculty Directory & Parent-Teacher Meeting (PTM) Booking
                        </h4>
                        <p className="text-xs text-slate-500">Book in-person or video consultation with class professors</p>
                      </div>
                    </div>

                    {/* Book Meeting Form */}
                    <form onSubmit={handleBookMeeting} className="p-3.5 sm:p-4 rounded-xl border border-emerald-200 bg-emerald-50/30 mb-4 text-xs space-y-3">
                      <p className="font-bold text-emerald-900 uppercase tracking-wider text-[11px]">
                        📅 Schedule Parent-Teacher Conference Slot
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-slate-600 font-semibold mb-1">Select Professor / Mentor</label>
                          <select
                            value={bookingTeacher}
                            onChange={e => setBookingTeacher(e.target.value)}
                            className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 shadow-xs"
                          >
                            <option value="Dr. V. B. Shinde (HOD)">Dr. V. B. Shinde (Head of Department)</option>
                            <option value="Prof. A. R. Deshmukh (Class Advisor)">Prof. A. R. Deshmukh (Class Advisor)</option>
                            <option value="Prof. M. K. Kadam (Lab In-charge)">Prof. M. K. Kadam (Lab In-charge)</option>
                            <option value="Dr. S. P. Patil (Training & Placement)">Dr. S. P. Patil (T&P Officer)</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-slate-600 font-semibold mb-1">Preferred Date</label>
                          <input
                            type="date"
                            value={bookingDate}
                            onChange={e => setBookingDate(e.target.value)}
                            className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 shadow-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-slate-600 font-semibold mb-1">Available Time Slot</label>
                          <select
                            value={bookingSlot}
                            onChange={e => setBookingSlot(e.target.value)}
                            className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 shadow-xs"
                          >
                            <option value="03:00 PM - 03:30 PM">03:00 PM - 03:30 PM (Evening Slot)</option>
                            <option value="03:30 PM - 04:00 PM">03:30 PM - 04:00 PM (Evening Slot)</option>
                            <option value="11:30 AM - 12:00 PM">11:30 AM - 12:00 PM (Morning Slot)</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">Discussion Agenda / Topic</label>
                        <input
                          type="text"
                          placeholder="e.g. Discussing sessional performance and capstone guidance"
                          value={bookingAgenda}
                          onChange={e => setBookingAgenda(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-emerald-500 shadow-xs"
                        />
                      </div>

                      <button
                        type="submit"
                        className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-1.5"
                      >
                        <span>Confirm PTM Appointment</span>
                        <span>→</span>
                      </button>
                    </form>

                    {/* Booked Meetings List */}
                    <div className="space-y-2 text-xs">
                      <p className="font-semibold text-slate-700">Scheduled Appointments ({meetingBookings.length}):</p>
                      {meetingBookings.map(m => (
                        <div key={m.id} className="p-3 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-2xs">
                          <div>
                            <span className="font-bold text-slate-900">{m.facultyName}</span>
                            <span className="text-slate-500 ml-1">({m.designation})</span>
                            <p className="text-[11px] text-slate-500 mt-0.5">🗓️ {m.date} at {m.timeSlot} · Agenda: {m.agenda}</p>
                          </div>
                          <span className="self-start sm:self-auto px-2.5 py-1 rounded text-[10px] font-bold bg-teal-100 text-teal-800">
                            {m.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* [ ] Parent queries and grievance tracking */}
                  <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                          Parent Queries & Institutional Grievance Desk
                        </h4>
                        <p className="text-xs text-slate-500">Lodge academic, fee, or hostel concerns with guaranteed 48-hour principal review</p>
                      </div>
                    </div>

                    <form onSubmit={handleAddGrievance} className="p-3.5 sm:p-4 rounded-xl border border-slate-200 bg-slate-50 mb-4 text-xs space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-slate-600 font-semibold mb-1">Grievance Category</label>
                          <select
                            value={newGrievanceCategory}
                            onChange={e => setNewGrievanceCategory(e.target.value)}
                            className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-slate-500 shadow-xs"
                          >
                            <option value="Academics & Teaching">Academics & Teaching</option>
                            <option value="Attendance & Medical Exception">Attendance & Medical Exception</option>
                            <option value="Fee & MahaDBT Scholarship">Fee & MahaDBT Scholarship</option>
                            <option value="Hostel, Mess & Transport">Hostel, Mess & Transport</option>
                            <option value="Discipline & Campus Safety">Discipline & Campus Safety</option>
                          </select>
                        </div>
                        <div>
                          <label className="block text-slate-600 font-semibold mb-1">Subject</label>
                          <input
                            type="text"
                            placeholder="Brief summary of your query"
                            value={newGrievanceSubject}
                            onChange={e => setNewGrievanceSubject(e.target.value)}
                            className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-slate-500 shadow-xs"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-slate-600 font-semibold mb-1">Detailed Explanation</label>
                        <textarea
                          rows={2}
                          placeholder="Provide specific dates, roll numbers, or concerns..."
                          value={newGrievanceDetails}
                          onChange={e => setNewGrievanceDetails(e.target.value)}
                          className="w-full p-3 bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-slate-500 shadow-xs"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full sm:w-auto min-h-[44px] px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition-colors shadow-2xs flex items-center justify-center gap-1.5"
                      >
                        <span>Submit Grievance Ticket</span>
                        <span>→</span>
                      </button>
                    </form>

                    {/* Grievance Tracking List */}
                    <div className="space-y-3 text-xs">
                      {grievances.map(g => (
                        <div key={g.id} className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-1.5 shadow-2xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-bold text-slate-900">{g.id}</span>
                              <span className="text-[11px] font-semibold text-slate-500">[{g.category}]</span>
                            </div>
                            <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              g.status === 'Resolved' 
                                ? 'bg-emerald-100 text-emerald-800' 
                                : 'bg-amber-100 text-amber-800'
                            }`}>
                              {g.status}
                            </span>
                          </div>
                          <p className="font-semibold text-slate-800">{g.subject}</p>
                          <p className="text-slate-600 text-[11px]">{g.details}</p>
                          {g.resolution && (
                            <div className="mt-2 p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-[11px]">
                              <strong>Action Taken ({g.assignedTo}): </strong> {g.resolution}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================== */}
              {/* TAB 5: CAMPUS SERVICES */}
              {/* =============================================================== */}
              {activeTab === 'campus_services' && (
                <div className="space-y-6">
                  {/* [ ] Hostel and transport information */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          Hostel Accommodation & Fleet Transport Services
                        </h4>
                        <p className="text-xs text-slate-500">Resident safety, daily transport schedules, and warden contact points</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      {/* Hostel Details */}
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                            <span>🏠</span> Campus Hostel Facility
                          </span>
                          <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 rounded">
                            Resident Active
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-900">Sahyadri Boys Hostel (Wing B, Room 214)</p>
                        <div className="space-y-1 text-slate-600">
                          <p>Chief Rector / Warden: <strong>Prof. S. K. Narawade</strong></p>
                          <p>Emergency Warden Desk: <strong>+91 20 2550 7890 (24x7)</strong></p>
                          <p>Curfew & Biometric In-Time: <strong>08:30 PM (Daily)</strong></p>
                          <p>Mess Meal Plan: <strong>Unlimited Pure Veg (FSSAI Certified)</strong></p>
                        </div>
                      </div>

                      {/* Transport Details */}
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                            <span>🚌</span> Institutional Bus Fleet
                          </span>
                          <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded">
                            Route 07 (Swargate)
                          </span>
                        </div>
                        <p className="text-sm font-bold text-slate-900">Bus No: MH-12-Q-4820 (GPS Monitored)</p>
                        <div className="space-y-1 text-slate-600">
                          <p>Pickup Stop: <strong>Swargate Bus Depot (07:45 AM)</strong></p>
                          <p>Evening Departure: <strong>Campus Gate 1 (05:15 PM)</strong></p>
                          <p>Driver / Fleet Officer: <strong>Mr. Ramesh More (+91 97631 82910)</strong></p>
                          <p>GPS Telematics: <span className="text-emerald-700 font-bold">🟢 Live & On Schedule</span></p>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Safety and emergency notifications */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-rose-500"></span>
                          Campus Safety, Medical Infirmary & Emergency SOS
                        </h4>
                        <p className="text-xs text-slate-500">24x7 Emergency helpline numbers and healthcare support on campus</p>
                      </div>
                      <span className="text-[10px] bg-red-100 text-red-800 px-2 py-0.5 rounded font-bold font-mono">
                        EMERGENCY 24/7
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs mb-3">
                      <div className="p-3 bg-red-50 border border-red-200 rounded-xl">
                        <span className="text-red-800 font-bold uppercase text-[10px]">Campus Control Room</span>
                        <p className="font-mono font-bold text-red-900 text-base mt-1">+91 20 2550 7100</p>
                        <p className="text-[11px] text-red-700 mt-0.5">Direct Campus Security Desk</p>
                      </div>

                      <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl">
                        <span className="text-blue-800 font-bold uppercase text-[10px]">Medical Infirmary & Ambulance</span>
                        <p className="font-mono font-bold text-blue-900 text-base mt-1">+91 20 2550 7108</p>
                        <p className="text-[11px] text-blue-700 mt-0.5">Resident Doctor on Duty</p>
                      </div>

                      <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                        <span className="text-slate-800 font-bold uppercase text-[10px]">Anti-Ragging Squad</span>
                        <p className="font-mono font-bold text-slate-900 text-base mt-1">1800-180-5522</p>
                        <p className="text-[11px] text-slate-600 mt-0.5">National Toll-Free Helpline</p>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Library and administrative documents */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-teal-500"></span>
                          Central Library & Administrative Document Desk
                        </h4>
                        <p className="text-xs text-slate-500">Current book borrowings and digital certificate requests</p>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div>
                        <p className="font-bold text-slate-800 mb-2">Issued Library Volumes (Book Bank Scheme):</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between">
                            <div>
                              <span className="font-bold text-slate-800">Advanced Engineering Mathematics</span>
                              <p className="text-[11px] text-slate-500">Acc No: BK-94021 · Author: H. K. Dass</p>
                            </div>
                            <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono">
                              Due: 15 Mar 2025
                            </span>
                          </div>
                          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between">
                            <div>
                              <span className="font-bold text-slate-800">Applied Thermodynamics</span>
                              <p className="text-[11px] text-slate-500">Acc No: BK-88102 · Author: P. K. Nag</p>
                            </div>
                            <span className="text-[10px] bg-slate-200 text-slate-700 px-2 py-0.5 rounded font-mono">
                              Due: 22 Mar 2025
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <span className="text-slate-600">Need official administrative certificates for passport/loan?</span>
                        <div className="flex flex-col xs:flex-row gap-2 w-full sm:w-auto">
                          <button
                            onClick={() => handleDownloadReceipt('BONAFIDE-CERTIFICATE-2025')}
                            className="flex-1 xs:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold shadow-2xs flex items-center justify-center gap-1.5"
                          >
                            <span>📄</span>
                            <span>Download Bonafide</span>
                          </button>
                          <button
                            onClick={() => handleDownloadReceipt('FEE-STRUCTURE-ESTIMATE')}
                            className="flex-1 xs:flex-none min-h-[44px] sm:min-h-0 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl font-bold shadow-2xs flex items-center justify-center gap-1.5"
                          >
                            <span>📄</span>
                            <span>Bank Loan Estimation</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================== */}
              {/* TAB 6: STUDENT DEVELOPMENT */}
              {/* =============================================================== */}
              {activeTab === 'student_development' && (
                <div className="space-y-6">
                  {/* [ ] Discipline and authorized notices */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          Disciplinary Record & Institutional Conduct Rating
                        </h4>
                        <p className="text-xs text-slate-500">Proctorial Board Compliance, Ethics & Behavioral Evaluation</p>
                      </div>
                      <span className="text-xs bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold px-2.5 py-0.5 rounded-full">
                        Grade: A+ (Exemplary Conduct)
                      </span>
                    </div>

                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800">Proctorial Board Standing:</span>
                        <span className="text-emerald-700 font-bold">✓ Clear - Zero Adverse Remarks</span>
                      </div>
                      <p className="text-slate-600">
                        The ward maintains full adherence to institutional dress codes, laboratory apron protocols, and respectful conduct with faculty and fellow peers.
                      </p>
                    </div>
                  </div>

                  {/* [ ] Student support and well-being resources */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                          Student Support, Mentoring & Well-being Resources
                        </h4>
                        <p className="text-xs text-slate-500">Psychological Counseling, Stress Management & Remedial Tutoring</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                        <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                          🧠 Campus Well-Being & Counseling Cell
                        </span>
                        <p className="text-slate-600">
                          Free confidential guidance sessions available with institutional clinical counselor <strong>Dr. Ananya Roy</strong> every Tuesday & Thursday.
                        </p>
                        <p className="text-slate-500 text-[11px] font-mono">Confidential Booking: counseling@ams-polytechnic.edu</p>
                      </div>

                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-1.5">
                        <span className="font-bold text-slate-800 uppercase tracking-wider text-[11px]">
                          📖 Peer Tutoring & Remedial Clinics
                        </span>
                        <p className="text-slate-600">
                          Special weekend brush-up sessions for Applied Mathematics, Mechanics, and Programming Languages conducted by senior toppers.
                        </p>
                        <p className="text-slate-500 text-[11px] font-mono">Coordinator: Prof. Deshmukh (Dept Office)</p>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Internships, placements, and achievements */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                          Industrial Internships, Campus Placements & Achievements
                        </h4>
                        <p className="text-xs text-slate-500">MSBTE Mandatory 6-Week Summer Training & Corporate Drives</p>
                      </div>
                      <span className="text-[11px] bg-blue-50 text-blue-800 font-bold px-2 py-0.5 rounded border border-blue-200">
                        T&P Registered
                      </span>
                    </div>

                    <div className="space-y-3 text-xs">
                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">Mandatory 6-Week Summer Industrial Internship</span>
                          <p className="text-[11px] text-slate-500 mt-0.5">Organization: <strong>Tata AutoComp Systems Ltd, Pune</strong></p>
                          <p className="text-[11px] text-slate-500">Duration: June 01 - July 15, 2024 · Evaluation: Grade 'O' (Outstanding)</p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                          ✓ Completed & Logged
                        </span>
                      </div>

                      <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900">State-Level DIPEX Technical Model Competition</span>
                          <p className="text-[11px] text-slate-500 mt-0.5">Project: <em>Automated IoT Smart Irrigation System</em></p>
                          <p className="text-[11px] text-slate-500">Award: <strong>2nd Prize (Silver Trophy + ₹10,000 Cash Prize)</strong></p>
                        </div>
                        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px]">
                          🏆 Award Winner
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* =============================================================== */}
              {/* TAB 7: SECURITY AND ADMINISTRATION */}
              {/* =============================================================== */}
              {activeTab === 'security_admin' && (
                <div className="space-y-6">
                  {/* [ ] Authentication and account recovery */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                          Authentication Credentials & Recovery Phone
                        </h4>
                        <p className="text-xs text-slate-500">Parent gateway passcode and two-factor SMS security</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                        <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Parent Passcode</span>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-base font-extrabold text-emerald-800 bg-emerald-100 border border-emerald-300 px-3 py-1 rounded-lg">
                            {getParentPassword(student)}
                          </span>
                          <span className="text-emerald-700 font-semibold text-[11px]">Active & Verified</span>
                        </div>
                        <p className="text-slate-500 text-[11px] mt-1">
                          Passcode assigned during admission CAP confirmation. Linked exclusively to Roll {student.rollNumber}.
                        </p>
                      </div>

                      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                        <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">Emergency Recovery Mobile</span>
                        <p className="font-mono text-sm font-bold text-slate-900">+91 94220 81923 (Father)</p>
                        <p className="text-slate-500 text-[11px]">
                          OTP verification required if passcode reset is requested. Changes must be verified at Registrar counter.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Audit logs and data protection */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                          Session Audit Logs & Digital Data Protection
                        </h4>
                        <p className="text-xs text-slate-500">Immutable log of guardian portal access complying with IT Act 2000</p>
                      </div>
                      <span className="text-[10px] bg-slate-100 text-slate-700 font-mono px-2 py-0.5 rounded">
                        Encrypted SSL/TLS 1.3
                      </span>
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between font-mono">
                        <div>
                          <span className="font-bold text-slate-800">Current Login Session (Web Browser)</span>
                          <p className="text-[10px] text-slate-500">IP: 103.21.201.XX · User-Agent: Chrome Mobile/Desktop</p>
                        </div>
                        <span className="text-emerald-700 font-bold text-[11px]">ACTIVE NOW</span>
                      </div>

                      <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between font-mono">
                        <div>
                          <span className="font-bold text-slate-800">Fee Ledger & Receipt Query</span>
                          <p className="text-[10px] text-slate-500">2025-02-04 14:22:10 IST · Auth: Valid Passcode</p>
                        </div>
                        <span className="text-slate-500 text-[11px]">Logged</span>
                      </div>

                      <div className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between font-mono">
                        <div>
                          <span className="font-bold text-slate-800">Term Work Continuous Evaluation Access</span>
                          <p className="text-[10px] text-slate-500">2025-01-29 11:05:44 IST · Auth: Valid Passcode</p>
                        </div>
                        <span className="text-slate-500 text-[11px]">Logged</span>
                      </div>
                    </div>
                  </div>

                  {/* [ ] Notification preferences and support */}
                  <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
                    <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
                      <div>
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                          SMS & WhatsApp Notification Preferences
                        </h4>
                        <p className="text-xs text-slate-500">Configure instant institutional alerts delivered to registered mobile numbers</p>
                      </div>
                    </div>

                    <div className="space-y-3 text-xs">
                      <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-slate-900">Daily Lecture Absence Alert via SMS</p>
                          <p className="text-[11px] text-slate-500">Dispatched automatically at 04:30 PM if ward misses any session</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={notifDailyAttendance}
                          onChange={e => {
                            setNotifDailyAttendance(e.target.checked);
                            setNotifSavedToast('Daily absence alert preference saved.');
                            setTimeout(() => setNotifSavedToast(''), 3000);
                          }}
                          className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                        />
                      </label>

                      <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-slate-900">WhatsApp Alert for Unit Tests & Exam Timetable</p>
                          <p className="text-[11px] text-slate-500">Receive PDF timetable and marks notification directly on WhatsApp</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={notifWhatsAppExam}
                          onChange={e => {
                            setNotifWhatsAppExam(e.target.checked);
                            setNotifSavedToast('WhatsApp examination alert preference saved.');
                            setTimeout(() => setNotifSavedToast(''), 3000);
                          }}
                          className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                        />
                      </label>

                      <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-slate-900">Fee Installment & MahaDBT Status Alerts</p>
                          <p className="text-[11px] text-slate-500">7-day advance reminder before penalty deadlines and scholarship disbursements</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={notifFeeDeadlines}
                          onChange={e => {
                            setNotifFeeDeadlines(e.target.checked);
                            setNotifSavedToast('Fee deadline preference saved.');
                            setTimeout(() => setNotifSavedToast(''), 3000);
                          }}
                          className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                        />
                      </label>

                      <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer hover:bg-slate-100 transition-colors">
                        <div>
                          <p className="font-bold text-slate-900">Emergency & Weather Circular Broadcast</p>
                          <p className="text-[11px] text-slate-500">Immediate broadcast for sudden heavy rain, collector orders or bus delays</p>
                        </div>
                        <input
                          type="checkbox"
                          checked={notifEmergencyAlerts}
                          onChange={e => {
                            setNotifEmergencyAlerts(e.target.checked);
                            setNotifSavedToast('Emergency circular broadcast preference saved.');
                            setTimeout(() => setNotifSavedToast(''), 3000);
                          }}
                          className="w-4 h-4 text-emerald-600 rounded focus:ring-emerald-500"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* Footer */}
        <div className="bg-slate-100 px-4 sm:px-6 py-3 border-t border-slate-200 flex flex-col xs:flex-row items-center justify-between gap-2.5 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span className="text-slate-600 font-medium text-[11px] sm:text-xs">AMS Guardian Portal · Multi-Tier Security Active</span>
          </div>
          <div className="flex items-center gap-2 w-full xs:w-auto">
            {student && (
              <button
                onClick={() => setShowPrintDossier(true)}
                className="flex-1 xs:flex-none min-h-[44px] px-4 py-2 bg-white hover:bg-slate-200 text-slate-800 font-bold rounded-xl border border-slate-300 transition-colors shadow-2xs flex items-center justify-center gap-1.5"
              >
                <span>🖨️</span>
                <span>Print Ward Dossier</span>
              </button>
            )}
            <button
              onClick={onClose}
              className="flex-1 xs:flex-none min-h-[44px] px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl transition-colors shadow-2xs flex items-center justify-center"
            >
              Close Portal
            </button>
          </div>
        </div>
      </div>

      {/* Official Printable Ward Dossier Modal */}
      {showPrintDossier && student && (
        <PrintWardDossierModal
          student={student}
          department={department}
          totalClasses={totalClasses}
          presentClasses={presentClasses}
          attendancePct={attendancePct}
          isDefaulter={isDefaulter}
          termWork={termWork}
          prnNumber={prnNumber}
          enrollmentNumber={enrollmentNumber}
          feePaidOutstanding={feePaidOutstanding}
          onClose={() => setShowPrintDossier(false)}
        />
      )}
    </div>
  );
};

export default ParentPortalModal;
