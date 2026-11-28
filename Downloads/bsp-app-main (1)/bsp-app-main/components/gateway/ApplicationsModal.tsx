import React, { useState, useMemo } from 'react';
import { Student, StudentApplication, Department, Teacher, ApplicationStatus, User } from '../../types';
import { apiRequest } from '../../utils/errorMonitor';

interface ApplicationsModalProps {
  applications: StudentApplication[];
  students: Student[];
  departments: Department[];
  teachers: Teacher[];
  authenticatedTeacher?: Teacher | null;
  onStaffAuthSuccess?: (user: User) => void;
  onUpdateApplication: (app: StudentApplication) => Promise<boolean> | void;
  onOpenStudentApply: () => void;
  onClose: () => void;
}

type FilterStatus = 'Pending' | 'Under Process' | 'Approved' | 'Rejected' | 'All';
type ReviewerRole = 'Teacher' | 'HOD' | 'Principal';

const ApplicationsModal: React.FC<ApplicationsModalProps> = ({
  applications,
  departments,
  teachers,
  onStaffAuthSuccess,
  onUpdateApplication,
  onOpenStudentApply,
  onClose,
}) => {
  // Requirement: Summarize all options into a filter option and ONLY show pending applications by default
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('Pending');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Authority Persona Selector (Teacher, HOD, or Principal)
  const [activeAuthorityRole, setActiveAuthorityRole] = useState<ReviewerRole>('HOD');
  const [authorityName, setAuthorityName] = useState<string>('Mr. Smith (HOD / Faculty)');
  const [customRemarks, setCustomRemarks] = useState<{ [appId: string]: string }>({});
  const [pendingReviewAction, setPendingReviewAction] = useState<{
    app: StudentApplication;
    status: ApplicationStatus;
    updated: StudentApplication;
  } | null>(null);
  const [authRole, setAuthRole] = useState<'teacher' | 'admin'>('teacher');
  const [authTeacherId, setAuthTeacherId] = useState<string>(teachers[0]?.id || '');
  const [authPasscode, setAuthPasscode] = useState<string>('');
  const [authError, setAuthError] = useState<string>('');
  const [authAttemptsLeft, setAuthAttemptsLeft] = useState<number | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(false);

  // Summary counts across all applications
  const counts = useMemo(() => {
    return {
      pending: applications.filter(a => a.status === 'Pending').length,
      underProcess: applications.filter(a => a.status === 'Under Process').length,
      approved: applications.filter(a => a.status === 'Approved').length,
      rejected: applications.filter(a => a.status === 'Rejected').length,
      total: applications.length,
    };
  }, [applications]);

  // Filter applications according to statusFilter, departmentFilter, and searchQuery
  const filteredApplications = useMemo(() => {
    return applications.filter(app => {
      // Status filter
      if (statusFilter !== 'All' && app.status !== statusFilter) {
        return false;
      }

      // Department filter
      if (departmentFilter !== 'all' && app.departmentId !== departmentFilter) {
        return false;
      }

      // Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = app.studentName.toLowerCase().includes(q);
        const matchRoll = app.rollNumber.toLowerCase().includes(q);
        const matchSubj = app.subject.toLowerCase().includes(q);
        const matchId = app.id.toLowerCase().includes(q);
        if (!matchName && !matchRoll && !matchSubj && !matchId) return false;
      }

      return true;
    });
  }, [applications, statusFilter, departmentFilter, searchQuery]);

  // Handle authority action (Approve, Under Process, or Reject)
  const handleAction = async (app: StudentApplication, newStatus: ApplicationStatus) => {
    const defaultRemark =
      newStatus === 'Approved'
        ? `Sanctioned by ${activeAuthorityRole}. Official clearance / attendance credit endorsed.`
        : newStatus === 'Under Process'
        ? `Placed Under Process by ${activeAuthorityRole}. Academic records and documents are under verification.`
        : `Rejected by ${activeAuthorityRole}. Does not satisfy technical board eligibility criteria.`;

    const userRemark = customRemarks[app.id]?.trim() || defaultRemark;

    const updated: StudentApplication = {
      ...app,
      status: newStatus,
      reviewedBy: authorityName,
      reviewerRole: activeAuthorityRole,
      reviewedDate: new Date().toISOString().split('T')[0],
      remarks: userRemark,
    };

    // Check server session first before mutating
    const sessionRes = await apiRequest<any>('/api/auth/session', undefined, 'Verify Staff Session', true);
    if (!sessionRes.ok || !sessionRes.data?.authenticated) {
      setAuthRole(activeAuthorityRole === 'Principal' ? 'admin' : 'teacher');
      setAuthPasscode('');
      setAuthError('');
      setAuthAttemptsLeft(null);
      setPendingReviewAction({ app, status: newStatus, updated });
      return;
    }

    await onUpdateApplication(updated);

    setCustomRemarks(prev => {
      const copy = { ...prev };
      delete copy[app.id];
      return copy;
    });
  };

  const handleConfirmStaffAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingReviewAction) return;
    setAuthError('');

    if (!authPasscode.trim()) {
      setAuthError('Security PIN or passcode is required.');
      return;
    }

    setAuthLoading(true);
    const res = await apiRequest<any>(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: authRole,
          ...(authRole === 'teacher' ? { teacherId: authTeacherId } : {}),
          passcode: authPasscode.trim(),
        }),
      },
      'Verify Review Authority',
      true
    );
    setAuthLoading(false);

    if (res.ok && res.data?.user) {
      onStaffAuthSuccess?.(res.data.user);
      const pending = pendingReviewAction;
      setPendingReviewAction(null);
      setAuthPasscode('');
      await onUpdateApplication(pending.updated);
      setCustomRemarks(prev => {
        const copy = { ...prev };
        delete copy[pending.app.id];
        return copy;
      });
    } else {
      if (typeof res.data?.attemptsRemaining === 'number') {
        setAuthAttemptsLeft(res.data.attemptsRemaining);
      }
      setAuthError(res.error || 'Authentication failed.');
      setAuthPasscode('');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      {pendingReviewAction && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs">
          <form
            onSubmit={handleConfirmStaffAuth}
            className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-md w-full overflow-hidden"
          >
            <div className="bg-slate-900 text-white px-5 py-4 border-b border-slate-800">
              <h3 className="text-sm font-bold">Staff Authority Verification Required</h3>
              <p className="text-xs text-slate-300 mt-0.5">
                Authenticate as Faculty or Principal to set status to {pendingReviewAction.status}.
              </p>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAuthRole('teacher')}
                  className={`py-2 px-3 rounded-lg border font-semibold cursor-pointer ${
                    authRole === 'teacher'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  Faculty / HOD PIN
                </button>
                <button
                  type="button"
                  onClick={() => setAuthRole('admin')}
                  className={`py-2 px-3 rounded-lg border font-semibold cursor-pointer ${
                    authRole === 'admin'
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  Principal Passcode
                </button>
              </div>

              {authRole === 'teacher' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Faculty Member</label>
                  <select
                    value={authTeacherId}
                    onChange={e => setAuthTeacherId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white text-slate-800"
                  >
                    {teachers.map(t => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  {authRole === 'teacher' ? 'Faculty 4-Digit Security PIN' : 'Principal Security Passcode'}
                </label>
                <input
                  type="password"
                  value={authPasscode}
                  onChange={e => setAuthPasscode(e.target.value)}
                  placeholder="••••"
                  className="w-full px-3 py-2.5 border border-slate-300 rounded-lg font-mono text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  autoFocus
                />
              </div>

              {authError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-medium space-y-0.5">
                  <p>{authError}</p>
                  {authAttemptsLeft !== null && (
                    <p className="font-mono text-[11px] font-bold">
                      Attempts remaining before 24h block: {authAttemptsLeft} / 3
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingReviewAction(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={authLoading}
                className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {authLoading ? 'Verifying...' : 'Verify & Confirm Action'}
              </button>
            </div>
          </form>
        </div>
      )}
      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[94vh] max-w-5xl sm:rounded-2xl rounded-none shadow-2xl border-0 sm:border border-slate-200 my-0 sm:my-2 overflow-hidden flex flex-col">
        
        {/* Header */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-sky-600 flex items-center justify-center font-bold text-white shadow-md text-base sm:text-lg shrink-0">
              ⚖️
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-lg font-bold tracking-tight truncate">
                  Approvals Desk
                </h2>
                <span className="text-[9px] sm:text-[10px] font-mono uppercase bg-indigo-500/20 text-indigo-300 border border-indigo-400/30 px-2 py-0.5 rounded-full font-semibold shrink-0">
                  Teacher & HOD Authority
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Statutory sanction authority for Leave, Medical, Bonafide & On-Duty Requests
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => {
                onClose();
                onOpenStudentApply();
              }}
              className="hidden sm:inline-flex min-h-[40px] px-3.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs rounded-xl transition-all shadow-xs active:scale-95 items-center gap-1.5 cursor-pointer"
            >
              <span>✍️ Apply Online (All Depts)</span>
            </button>
            <button
              onClick={onClose}
              className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors text-sm font-bold"
              aria-label="Close"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Authority Persona & Approval Permission Bar */}
        <div className="bg-slate-100 px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-slate-700 uppercase tracking-wider text-[11px]">
              Acting Sanction Authority:
            </span>
            
            {/* Authority Role Buttons */}
            <div className="inline-flex rounded-lg bg-white border border-slate-300 p-0.5 shadow-xs">
              <button
                onClick={() => {
                  setActiveAuthorityRole('Teacher');
                  setAuthorityName(teachers[0]?.name ? `${teachers[0].name} (Class Teacher)` : 'Mr. Smith (Teacher)');
                }}
                className={`px-3 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                  activeAuthorityRole === 'Teacher'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                👨‍🏫 Teacher
              </button>
              <button
                onClick={() => {
                  setActiveAuthorityRole('HOD');
                  setAuthorityName(teachers[0]?.name ? `${teachers[0].name} (HOD)` : 'Mr. Smith (HOD)');
                }}
                className={`px-3 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                  activeAuthorityRole === 'HOD'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                🏛️ HOD
              </button>
              <button
                onClick={() => {
                  setActiveAuthorityRole('Principal');
                  setAuthorityName('Dr. S. K. Kulkarni (Principal)');
                }}
                className={`px-3 py-1 rounded-md font-semibold text-xs transition-colors cursor-pointer ${
                  activeAuthorityRole === 'Principal'
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                🎓 Principal
              </button>
            </div>

            <span className="text-slate-500 font-medium">
              Signing as: <strong className="text-slate-900">{authorityName}</strong>
            </span>
          </div>

          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
            <span>Authorized to Approve, Process, or Reject</span>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50">
          
          {/* ======================================================== */}
          {/* FILTER OPTION BAR (ONLY SHOWS PENDING BY DEFAULT) */}
          {/* ======================================================== */}
          <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Filter by Status:
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  (Default view: Only Pending applications)
                </span>
              </div>

              {/* Department Dropdown */}
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-500 font-medium">Department:</span>
                <select
                  value={departmentFilter}
                  onChange={e => setDepartmentFilter(e.target.value)}
                  className="px-2.5 py-1 text-xs border border-slate-200 rounded-lg bg-slate-50 text-slate-800 font-semibold focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="all">All Departments</option>
                  {departments.map(d => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Status Filter Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-100">
              <button
                onClick={() => setStatusFilter('Pending')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === 'Pending'
                    ? 'bg-amber-500 text-slate-950 shadow-xs ring-2 ring-amber-300 font-extrabold'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>⏳ Pending Applications</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${statusFilter === 'Pending' ? 'bg-amber-700 text-white' : 'bg-slate-200 text-slate-800'}`}>
                  {counts.pending}
                </span>
              </button>

              <button
                onClick={() => setStatusFilter('Under Process')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === 'Under Process'
                    ? 'bg-sky-500 text-slate-950 shadow-xs ring-2 ring-sky-300 font-extrabold'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>🔄 Under Process</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${statusFilter === 'Under Process' ? 'bg-sky-700 text-white' : 'bg-slate-200 text-slate-800'}`}>
                  {counts.underProcess}
                </span>
              </button>

              <button
                onClick={() => setStatusFilter('Approved')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === 'Approved'
                    ? 'bg-emerald-600 text-white shadow-xs ring-2 ring-emerald-300 font-extrabold'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>✓ Approved</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${statusFilter === 'Approved' ? 'bg-emerald-800 text-white' : 'bg-slate-200 text-slate-800'}`}>
                  {counts.approved}
                </span>
              </button>

              <button
                onClick={() => setStatusFilter('Rejected')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === 'Rejected'
                    ? 'bg-red-600 text-white shadow-xs ring-2 ring-red-300 font-extrabold'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>✕ Rejected</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${statusFilter === 'Rejected' ? 'bg-red-800 text-white' : 'bg-slate-200 text-slate-800'}`}>
                  {counts.rejected}
                </span>
              </button>

              <button
                onClick={() => setStatusFilter('All')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  statusFilter === 'All'
                    ? 'bg-slate-900 text-white shadow-xs ring-2 ring-slate-400 font-extrabold'
                    : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                }`}
              >
                <span>Show All Applications</span>
                <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono ${statusFilter === 'All' ? 'bg-slate-700 text-white' : 'bg-slate-200 text-slate-800'}`}>
                  {counts.total}
                </span>
              </button>
            </div>

            {/* Quick Search */}
            <div className="pt-2 flex items-center gap-2">
              <span className="text-slate-400 text-xs">🔍</span>
              <input
                type="text"
                placeholder="Search by student name, roll number, or application ID..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full text-xs text-slate-800 placeholder-slate-400 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-indigo-400"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="text-xs text-slate-400 hover:text-slate-600 px-1"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* ======================================================== */}
          {/* APPLICATIONS LIST WITH TEACHER / HOD / PRINCIPAL APPROVAL ACTIONS */}
          {/* ======================================================== */}
          <div className="space-y-4">
            {filteredApplications.length === 0 ? (
              <div className="text-center py-14 bg-white rounded-xl border border-slate-200 space-y-2">
                <span className="text-3xl block">📋</span>
                <p className="text-slate-700 font-bold text-sm">
                  {statusFilter === 'Pending'
                    ? 'No Pending Applications in Queue!'
                    : `No applications found with status: ${statusFilter}`}
                </p>
                <p className="text-slate-500 text-xs max-w-md mx-auto">
                  {statusFilter === 'Pending'
                    ? 'All submitted applications have been reviewed and sanctioned. Switch status filter above to inspect Under Process or Approved records.'
                    : 'Try changing your department or status filter to see other student applications.'}
                </p>
              </div>
            ) : (
              filteredApplications.map(app => {
                const dept = departments.find(d => d.id === app.departmentId);
                const isPending = app.status === 'Pending';
                const isUnderProcess = app.status === 'Under Process';
                const isApproved = app.status === 'Approved';
                const isRejected = app.status === 'Rejected';

                return (
                  <div
                    key={app.id}
                    className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4 hover:border-slate-300 transition-colors"
                  >
                    {/* Top Row: Meta & Current Status */}
                    <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded">
                            {app.id}
                          </span>
                          <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                            {app.type}
                          </span>
                          <span className="text-xs text-slate-500">
                            Applied: <strong className="font-mono text-slate-700">{app.appliedDate}</strong>
                          </span>
                          <span className="text-xs text-slate-500">
                            Dept: <strong className="text-slate-700">{dept?.name || 'Diploma'}</strong>
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-slate-900 mt-1.5">
                          {app.subject}
                        </h4>
                      </div>

                      {/* Status Tag */}
                      <div>
                        {isPending && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                            <span>⏳</span>
                            <span>Pending Review</span>
                          </span>
                        )}
                        {isUnderProcess && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-sky-100 text-sky-900 border border-sky-300">
                            <span>🔄</span>
                            <span>Under Process</span>
                          </span>
                        )}
                        {isApproved && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                            <span>✓</span>
                            <span>Approved</span>
                          </span>
                        )}
                        {isRejected && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-100 text-red-900 border border-red-300">
                            <span>✕</span>
                            <span>Rejected</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Middle Row: Student & Reason Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs bg-slate-50/70 p-3 rounded-lg border border-slate-100">
                      <div>
                        <span className="text-slate-400 block text-[11px]">Applicant Student</span>
                        <strong className="text-slate-900 text-sm block font-semibold">{app.studentName}</strong>
                        <span className="font-mono text-slate-600 font-medium">{app.rollNumber}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Duration / Date Range</span>
                        <span className="font-mono text-slate-900 font-bold block">{app.fromDate} to {app.toDate}</span>
                        <span className="text-slate-500 text-[11px]">Official college records</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block text-[11px]">Current Review Record</span>
                        {app.reviewedBy ? (
                          <span className="text-slate-800 font-semibold block">
                            {app.reviewedBy} ({app.reviewerRole || 'Authority'})
                          </span>
                        ) : (
                          <span className="text-amber-700 italic block">Awaiting First Authority Review</span>
                        )}
                        {app.reviewedDate && (
                          <span className="text-slate-500 font-mono text-[11px]">Date: {app.reviewedDate}</span>
                        )}
                      </div>
                    </div>

                    <div className="text-xs space-y-1">
                      <strong className="text-slate-800">Student Reason:</strong>
                      <p className="text-slate-700 bg-white p-2.5 rounded-lg border border-slate-200">
                        {app.reason}
                      </p>
                    </div>

                    {app.remarks && (
                      <div className="p-2.5 rounded-lg bg-indigo-50/60 border border-indigo-100 text-xs text-indigo-950">
                        <strong className="font-bold text-indigo-900">Current Authority Remarks: </strong>
                        <span className="italic">{app.remarks}</span>
                      </div>
                    )}

                    {/* ======================================================== */}
                    {/* AUTHORITY ACTION CONTROLS: TEACHER / HOD / PRINCIPAL */}
                    {/* ======================================================== */}
                    <div className="pt-3 border-t border-slate-200/80 bg-slate-50/50 -mx-5 -mb-5 p-5 rounded-b-xl space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                          <span>✍️</span>
                          <span>Authority Sanction & Endorsement ({activeAuthorityRole}):</span>
                        </span>
                        <span className="text-[11px] text-slate-500 font-medium">
                          Select action to record decision with digital timestamp
                        </span>
                      </div>

                      {/* Optional Custom Remark Input */}
                      <div>
                        <input
                          type="text"
                          placeholder={`Add optional ${activeAuthorityRole} remark before approving or processing...`}
                          value={customRemarks[app.id] ?? ''}
                          onChange={e => setCustomRemarks({ ...customRemarks, [app.id]: e.target.value })}
                          className="w-full text-xs px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>

                      {/* Action Buttons */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Approve Button */}
                          <button
                            onClick={() => handleAction(app, 'Approved')}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                            title={`Approve as ${activeAuthorityRole}`}
                          >
                            <span>✓</span>
                            <span>Approve as {activeAuthorityRole}</span>
                          </button>

                          {/* Under Process Button */}
                          <button
                            onClick={() => handleAction(app, 'Under Process')}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                            title={`Mark Under Process as ${activeAuthorityRole}`}
                          >
                            <span>🔄</span>
                            <span>Mark Under Process</span>
                          </button>

                          {/* Reject Button */}
                          <button
                            onClick={() => handleAction(app, 'Rejected')}
                            className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors cursor-pointer flex items-center gap-1.5 shadow-xs"
                            title={`Reject as ${activeAuthorityRole}`}
                          >
                            <span>✕</span>
                            <span>Reject</span>
                          </button>
                        </div>

                        {app.status !== 'Pending' && (
                          <button
                            onClick={() => handleAction(app, 'Pending')}
                            className="text-xs text-slate-500 hover:text-slate-800 font-semibold underline cursor-pointer"
                          >
                            Reset to Pending
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-white px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-slate-500">
            AMS Statutory Approvals Desk · MSBTE Regulation Clause 11 · Institute Code: <strong>6013</strong>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                onClose();
                onOpenStudentApply();
              }}
              className="px-4 py-2 bg-sky-50 text-sky-800 border border-sky-200 rounded-lg font-bold hover:bg-sky-100 transition-colors cursor-pointer"
            >
              + Open Student Application Portal
            </button>
            <button
              onClick={onClose}
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold transition-colors cursor-pointer"
            >
              Close Approvals Desk
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ApplicationsModal;
