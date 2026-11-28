import React, { useState, useMemo } from 'react';
import { Student, Department, StudentApplication, ApplicationType, StudentYear, StudentDivision } from '../../types';
import { getDepartmentCode } from '../../constants';

interface StudentApplyLandingModalProps {
  students: Student[];
  departments: Department[];
  applications?: StudentApplication[];
  onAddApplication: (app: StudentApplication) => void;
  onOpenApprovalsDesk?: () => void;
  onClose: () => void;
}

const StudentApplyLandingModal: React.FC<StudentApplyLandingModalProps> = ({
  students,
  departments,
  onAddApplication,
  onClose,
}) => {
  // Form State
  const [selectedDeptId, setSelectedDeptId] = useState<string>(departments[0]?.id || 'c1');
  const [selectedYear, setSelectedYear] = useState<StudentYear>(StudentYear.SY);
  const [selectedDivision, setSelectedDivision] = useState<StudentDivision>(StudentDivision.B);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [studentName, setStudentName] = useState<string>('');
  const [rollNumber, setRollNumber] = useState<string>('');

  const [appType, setAppType] = useState<ApplicationType>('Leave Application');
  const [subject, setSubject] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [docReference, setDocReference] = useState<string>('');
  const [fromDate, setFromDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  const [toDate, setToDate] = useState<string>(() => new Date().toISOString().split('T')[0]);
  
  // Submission Feedback & Unique Approval ID
  const [submissionSuccess, setSubmissionSuccess] = useState<StudentApplication | null>(null);
  const [copiedId, setCopiedId] = useState<boolean>(false);

  // Filter students for the selected department, year, and division
  const matchingStudents = useMemo(() => {
    return students.filter(
      s => s.departmentId === selectedDeptId && s.year === selectedYear && s.division === selectedDivision
    );
  }, [students, selectedDeptId, selectedYear, selectedDivision]);

  // Handle student selection from dropdown
  const handleSelectStudent = (stId: string) => {
    setSelectedStudentId(stId);
    const found = students.find(s => s.id === stId);
    if (found) {
      setStudentName(found.name);
      setRollNumber(found.rollNumber);
    }
  };

  // Form Submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentName.trim() || !rollNumber.trim() || !subject.trim() || !reason.trim()) {
      return;
    }

    const deptCode = getDepartmentCode(selectedDeptId);
    const randomSuffix = Math.floor(100000 + Math.random() * 900000);
    const uniqueApprovalId = `APP-${deptCode}-${randomSuffix}`;

    const newApp: StudentApplication = {
      id: uniqueApprovalId,
      studentId: selectedStudentId || `custom-${Date.now()}`,
      studentName: studentName.trim(),
      rollNumber: rollNumber.trim(),
      departmentId: selectedDeptId,
      type: appType,
      subject: subject.trim(),
      reason: reason.trim() + (docReference.trim() ? ` [Ref: ${docReference.trim()}]` : ''),
      fromDate,
      toDate,
      appliedDate: new Date().toISOString().split('T')[0],
      status: 'Pending',
      remarks: 'Submitted via Online All-Department Student Portal. Awaiting review and sanction.',
    };

    onAddApplication(newApp);
    setSubmissionSuccess(newApp);
    setCopiedId(false);

    // Reset fields
    setSubject('');
    setReason('');
    setDocReference('');
  };

  const handleCopyId = (id: string) => {
    navigator.clipboard?.writeText(id);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 3000);
  };

  const activeDepartment = departments.find(d => d.id === selectedDeptId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[94vh] max-w-4xl sm:rounded-2xl rounded-none shadow-2xl border-0 sm:border border-slate-200 my-0 sm:my-2 overflow-hidden flex flex-col">
        
        {/* Header */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-sky-500 to-indigo-600 flex items-center justify-center font-bold text-white shadow-md text-base sm:text-lg shrink-0">
              📝
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-lg font-bold tracking-tight truncate">
                  All-Department Student Application Portal
                </h2>
                <span className="text-[9px] sm:text-[10px] font-mono uppercase bg-sky-500/20 text-sky-300 border border-sky-400/30 px-2 py-0.5 rounded-full font-semibold shrink-0">
                  Online Student Desk
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Official E-Services Desk for Mechanical, Civil, Computer, ENTC & IT Diploma Students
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

        {/* Sub-header Navigation / Department Bar */}
        <div className="bg-slate-100 px-6 py-2.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-semibold text-slate-800">Participating Departments:</span>
            {departments.map(d => (
              <span
                key={d.id}
                className={`px-2 py-0.5 rounded font-medium ${
                  selectedDeptId === d.id
                    ? 'bg-sky-100 text-sky-800 border border-sky-300 font-bold'
                    : 'bg-white text-slate-600 border border-slate-200'
                }`}
              >
                {d.name}
              </span>
            ))}
          </div>
          <span className="text-[11px] text-slate-500 font-mono">
            Direct Autonomous Submission
          </span>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50">
          
          {/* Submission Success Screen */}
          {submissionSuccess ? (
            <div className="p-6 sm:p-8 rounded-2xl bg-white border-2 border-emerald-500 text-slate-900 space-y-6 shadow-md animate-in zoom-in-95">
              <div className="text-center space-y-2">
                <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-3xl mx-auto shadow-xs border border-emerald-200">
                  ✓
                </div>
                <span className="text-xs font-bold uppercase tracking-widest text-emerald-700 block">
                  Official Confirmation
                </span>
                <h3 className="text-2xl font-black text-slate-900 tracking-tight">
                  Form Submitted Successfully!
                </h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Your application has been registered in the departmental records and queued for official review.
                </p>
              </div>

              {/* Prominent Unique Approval ID Token */}
              <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50/60 border-2 border-emerald-300 max-w-lg mx-auto text-center space-y-2 shadow-xs">
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 block">
                  Unique ID for Approval
                </span>
                <div className="flex items-center justify-center gap-3">
                  <span className="text-2xl sm:text-3xl font-black font-mono tracking-wider text-emerald-900 bg-white px-4 py-2 rounded-xl border border-emerald-300 shadow-xs select-all">
                    {submissionSuccess.id}
                  </span>
                  <button
                    onClick={() => handleCopyId(submissionSuccess.id)}
                    className="px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>{copiedId ? '✓' : '📋'}</span>
                    <span>{copiedId ? 'Copied!' : 'Copy ID'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-emerald-800 font-medium pt-1">
                  💡 Note down or provide this <strong>Unique Approval ID</strong> to your <strong>Class Teacher, HOD, or Principal</strong> to approve your application.
                </p>
              </div>

              {/* Application Details Summary */}
              <div className="bg-slate-50 rounded-xl border border-slate-200 p-4 sm:p-5 max-w-xl mx-auto text-xs space-y-3">
                <h4 className="font-bold text-slate-800 uppercase tracking-wider text-[11px] border-b border-slate-200 pb-2">
                  Application Particulars
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-slate-700">
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Student Name</span>
                    <strong className="text-slate-900">{submissionSuccess.studentName}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Roll Number</span>
                    <strong className="font-mono text-slate-900">{submissionSuccess.rollNumber}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Department</span>
                    <span>{activeDepartment?.name || 'Diploma Engineering'}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Category</span>
                    <strong className="text-indigo-700">{submissionSuccess.type}</strong>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Date of Application</span>
                    <span className="font-mono">{submissionSuccess.appliedDate}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px] uppercase font-semibold">Duration / Schedule</span>
                    <span className="font-mono">{submissionSuccess.fromDate} to {submissionSuccess.toDate}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-200/60">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Subject</span>
                  <p className="text-slate-900 font-medium">{submissionSuccess.subject}</p>
                </div>

                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Reason & Justification</span>
                  <p className="text-slate-700 italic">{submissionSuccess.reason}</p>
                </div>

                <div className="pt-2 flex items-center justify-between border-t border-slate-200">
                  <span className="text-slate-500">Initial Approval State:</span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300">
                    ⏳ Pending Sanction
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <button
                  onClick={() => setSubmissionSuccess(null)}
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-2"
                >
                  <span>+</span>
                  <span>Submit Another Application</span>
                </button>
                <button
                  onClick={onClose}
                  className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all shadow-xs cursor-pointer"
                >
                  Close Window
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-6">
              
              {/* Step 1: Department Selection */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center text-[10px] font-bold">1</span>
                    <span>Select Student Department</span>
                  </h3>
                  <span className="text-[11px] text-slate-500 font-medium">Step 1 of 3</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  {departments.map(dept => {
                    const isSelected = selectedDeptId === dept.id;
                    return (
                      <button
                        type="button"
                        key={dept.id}
                        onClick={() => {
                          setSelectedDeptId(dept.id);
                          setSelectedStudentId('');
                          setStudentName('');
                          setRollNumber('');
                        }}
                        className={`p-3 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-1.5 ${
                          isSelected
                            ? 'bg-sky-50 border-sky-500 text-sky-900 font-bold ring-2 ring-sky-400/20 shadow-xs'
                            : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <span className="text-xl">
                          {dept.name.includes('Mech') ? '⚙️' :
                           dept.name.includes('Civil') ? '🏗️' :
                           dept.name.includes('ENTC') ? '📡' :
                           dept.name.includes('IT') ? '💻' : '🖥️'}
                        </span>
                        <span className="text-xs leading-tight block">{dept.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Step 2: Student Identification */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center text-[10px] font-bold">2</span>
                    <span>Student Identification & Class Details</span>
                  </h3>
                  <span className="text-[11px] text-slate-500 font-medium">Step 2 of 3</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Academic Year
                    </label>
                    <select
                      value={selectedYear}
                      onChange={e => {
                        setSelectedYear(e.target.value as StudentYear);
                        setSelectedStudentId('');
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                    >
                      <option value={StudentYear.FY}>First Year (FY - 1st/2nd Sem)</option>
                      <option value={StudentYear.SY}>Second Year (SY - 3rd/4th Sem)</option>
                      <option value={StudentYear.TY}>Third Year (TY - 5th/6th Sem)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Class Division
                    </label>
                    <select
                      value={selectedDivision}
                      onChange={e => {
                        setSelectedDivision(e.target.value as StudentDivision);
                        setSelectedStudentId('');
                      }}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                    >
                      <option value={StudentDivision.A}>Division A</option>
                      <option value={StudentDivision.B}>Division B</option>
                      <option value={StudentDivision.C}>Division C</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Auto-Select Registered Student
                    </label>
                    <select
                      value={selectedStudentId}
                      onChange={e => handleSelectStudent(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                    >
                      <option value="">-- Choose from class roster ({matchingStudents.length}) --</option>
                      {matchingStudents.map(st => (
                        <option key={st.id} value={st.id}>
                          {st.rollNumber} - {st.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Student Full Name <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Aditya Mahamulkar"
                      value={studentName}
                      onChange={e => setStudentName(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Official Roll Number <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. ME-SY-B-01"
                      value={rollNumber}
                      onChange={e => setRollNumber(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Step 3: Application Details */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-2">
                    <span className="w-5 h-5 rounded-full bg-sky-600 text-white flex items-center justify-center text-[10px] font-bold">3</span>
                    <span>Application Type & Supporting Details</span>
                  </h3>
                  <span className="text-[11px] text-slate-500 font-medium">Step 3 of 3</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Application Category
                    </label>
                    <select
                      value={appType}
                      onChange={e => setAppType(e.target.value as ApplicationType)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                    >
                      <option value="Leave Application">🌴 Leave of Absence (Sick / Urgent Personal)</option>
                      <option value="Medical Leave">🏥 Medical Condonation (Doctor Prescription Attached)</option>
                      <option value="Bonafide Certificate">📜 Bonafide Certificate (Scholarship / Passport / Bank)</option>
                      <option value="OD / Event Permission">🏆 On-Duty (OD) Permission (Paper / Sports / Fest)</option>
                      <option value="Railway / Bus Concession">🚆 Railway / MSRTC Bus Concession Endorsement</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Subject / Request Title <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Leave for family marriage ceremony / Medical absence"
                      value={subject}
                      onChange={e => setSubject(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Start Date
                    </label>
                    <input
                      type="date"
                      value={fromDate}
                      onChange={e => setFromDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      End Date
                    </label>
                    <input
                      type="date"
                      value={toDate}
                      onChange={e => setToDate(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Detailed Reason & Justification <span className="text-red-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Provide detailed academic reasons, event names, or medical conditions..."
                    value={reason}
                    onChange={e => setReason(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-medium"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Attached Document Number / Certificate Reference (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Hospital Reg #MED-94021 or Event Invitation #EVT-481"
                    value={docReference}
                    onChange={e => setDocReference(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-sky-500 font-mono"
                  />
                </div>
              </div>

              {/* Submit Button */}
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 bg-sky-600 hover:bg-sky-700 text-white font-bold text-xs rounded-xl transition-all shadow-sm hover:shadow flex items-center gap-2 cursor-pointer"
                >
                  <span>Submit Application for Approval</span>
                  <span>→</span>
                </button>
              </div>
            </form>
          )}

        </div>

        {/* Footer */}
        <div className="bg-white px-6 py-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="text-slate-500">
            AMS Student Portal · Official MSBTE E-Services Desk · Institute Code: <strong>6013</strong>
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold transition-colors cursor-pointer"
          >
            Close Portal
          </button>
        </div>
      </div>
    </div>
  );
};

export default StudentApplyLandingModal;
