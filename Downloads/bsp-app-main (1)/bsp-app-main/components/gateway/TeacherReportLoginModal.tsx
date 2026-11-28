import React, { useState, useEffect, useRef } from 'react';
import { Teacher, Department, Student, StudentYear, StudentDivision, User } from '../../types';
import { apiRequest } from '../../utils/errorMonitor';

interface TeacherReportLoginModalProps {
  teachers: Teacher[];
  departments: Department[];
  students: Student[];
  onSuccess: (teacher: Teacher, targetStudent: Student) => void;
  onAuthSessionSync?: (user: User) => void;
  onClose: () => void;
}

type AuthStep = 'pin_gate' | 'class_setup';

const TeacherReportLoginModal: React.FC<TeacherReportLoginModalProps> = ({
  teachers,
  departments,
  students,
  onSuccess,
  onAuthSessionSync,
  onClose,
}) => {
  const [step, setStep] = useState<AuthStep>('pin_gate');
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>(teachers[0]?.id || '');
  const [pinDigits, setPinDigits] = useState<string[]>(['', '', '', '']);
  const [showPin, setShowPin] = useState<boolean>(false);
  const [error, setError] = useState<string>('');
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [verifiedTeacher, setVerifiedTeacher] = useState<Teacher | null>(null);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);

  const hiddenInputRef = useRef<HTMLInputElement>(null);

  const activeTeacher = verifiedTeacher || teachers.find(t => t.id === selectedTeacherId) || teachers[0];
  const [selectedDeptId, setSelectedDeptId] = useState<string>(
    activeTeacher?.departments[0] || departments[0]?.id || ''
  );
  const [selectedYear, setSelectedYear] = useState<StudentYear>(StudentYear.SY);
  const [selectedDivision, setSelectedDivision] = useState<StudentDivision>(StudentDivision.B);

  useEffect(() => {
    if (verifiedTeacher && !verifiedTeacher.departments.includes(selectedDeptId)) {
      setSelectedDeptId(verifiedTeacher.departments[0] || departments[0]?.id || '');
    }
  }, [verifiedTeacher, selectedDeptId, departments]);

  useEffect(() => {
    if (step === 'pin_gate') {
      setTimeout(() => {
        hiddenInputRef.current?.focus();
      }, 100);
    }
  }, [step]);

  const teacherAssignedDepts = departments.filter(d =>
    activeTeacher?.departments.includes(d.id)
  );

  const classStudents = students.filter(
    s => s.departmentId === selectedDeptId && s.year === selectedYear && s.division === selectedDivision
  );

  const enteredPin = pinDigits.join('');

  // Verify PIN strictly against backend session/auth endpoint
  const verifyPin = async (pinToTest: string) => {
    if (!pinToTest || pinToTest.length < 4) return;
    setError('');
    setIsVerifying(true);

    const res = await apiRequest<any>(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'teacher',
          teacherId: selectedTeacherId || undefined,
          passcode: pinToTest,
        }),
      },
      'Faculty Security Clearance',
      true
    );

    setIsVerifying(false);

    if (res.ok && res.data?.user) {
      const serverTeacher: Teacher = res.data.user;
      setSelectedTeacherId(serverTeacher.id);
      setVerifiedTeacher(serverTeacher);
      setAttemptsRemaining(null);
      onAuthSessionSync?.(serverTeacher);
      setStep('class_setup');
      return;
    }

    if (typeof res.data?.attemptsRemaining === 'number') {
      setAttemptsRemaining(res.data.attemptsRemaining);
    }
    setError(res.error || 'Access Denied: Invalid Faculty Security PIN.');
    setPinDigits(['', '', '', '']);
    hiddenInputRef.current?.focus();
  };

  const handleHiddenInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value.replace(/\D/g, '').slice(0, 4);
    const newDigits = ['', '', '', ''];
    for (let i = 0; i < rawVal.length; i++) {
      newDigits[i] = rawVal[i];
    }
    setPinDigits(newDigits);
    setError('');

    if (rawVal.length === 4) {
      verifyPin(rawVal);
    }
  };

  const handleKeypadPress = (digit: string) => {
    if (isVerifying) return;
    setError('');
    const currentLength = pinDigits.filter(d => d !== '').length;
    if (currentLength < 4) {
      const newDigits = [...pinDigits];
      newDigits[currentLength] = digit;
      setPinDigits(newDigits);

      if (currentLength === 3) {
        verifyPin(newDigits.join(''));
      }
    }
  };

  const handleKeypadBackspace = () => {
    setError('');
    const currentLength = pinDigits.filter(d => d !== '').length;
    if (currentLength > 0) {
      const newDigits = [...pinDigits];
      newDigits[currentLength - 1] = '';
      setPinDigits(newDigits);
    }
  };

  const handleKeypadClear = () => {
    setError('');
    setPinDigits(['', '', '', '']);
    hiddenInputRef.current?.focus();
  };

  const handleEnterPortal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifiedTeacher) {
      setStep('pin_gate');
      return;
    }

    let targetStudent = classStudents[0];
    if (!targetStudent) {
      const teacherStudents = students.filter(s => verifiedTeacher.departments.includes(s.departmentId));
      targetStudent = teacherStudents[0] || students[0];
    }

    onSuccess(verifiedTeacher, targetStudent);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[92vh] max-w-lg sm:rounded-2xl rounded-none shadow-2xl border-0 sm:border border-slate-200 my-0 sm:my-2 overflow-hidden flex flex-col">
        {/* Top Header */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 flex items-center justify-center text-lg sm:text-xl font-bold text-white shadow-md shrink-0">
              🛡️
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-base font-bold tracking-tight truncate">Faculty Security Clearance</h2>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Server-Verified Term Work Assessment Access
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors shrink-0 text-sm font-bold cursor-pointer"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* STEP 1: Faculty Security PIN Gate */}
        {step === 'pin_gate' && (
          <div className="p-6 space-y-5">
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-start gap-3">
              <span className="text-xl shrink-0">🔒</span>
              <div className="text-xs text-amber-950">
                <p className="font-bold">Faculty Security PIN Required</p>
                <p className="text-amber-800 mt-0.5 leading-relaxed">
                  Only authorized faculty may unlock the Term Work Assessment Portal. Three failed attempts trigger an automatic 24-hour device lock.
                </p>
              </div>
            </div>

            {error && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-semibold space-y-1">
                <p>{error}</p>
                {attemptsRemaining !== null && (
                  <p className="text-[11px] text-rose-700 font-mono tabular-nums">
                    Attempts remaining before 24-hour block: {attemptsRemaining} / 3
                  </p>
                )}
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Faculty Member Identity
                </label>
              </div>
              <select
                value={selectedTeacherId}
                onChange={e => {
                  setSelectedTeacherId(e.target.value);
                  setError('');
                }}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-800"
              >
                {teachers.map(t => {
                  const deptNames = t.departments
                    .map(dId => departments.find(d => d.id === dId)?.name)
                    .filter(Boolean)
                    .join(', ');
                  return (
                    <option key={t.id} value={t.id}>
                      {t.name} — Department of {deptNames}
                    </option>
                  );
                })}
              </select>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Enter 4-Digit Faculty Security PIN
                </label>
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="text-[11px] text-slate-500 hover:text-indigo-600 font-medium cursor-pointer"
                >
                  {showPin ? '🙈 Mask PIN' : '👁️ Show Digits'}
                </button>
              </div>

              <input
                ref={hiddenInputRef}
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={4}
                value={enteredPin}
                onChange={handleHiddenInputChange}
                className="sr-only"
                autoFocus
              />

              <div
                onClick={() => hiddenInputRef.current?.focus()}
                className="flex items-center justify-center gap-3 py-2 cursor-pointer"
              >
                {[0, 1, 2, 3].map(idx => {
                  const digit = pinDigits[idx];
                  const isCurrent = pinDigits.findIndex(d => d === '') === idx || (idx === 3 && pinDigits[3] !== '');
                  return (
                    <div
                      key={idx}
                      className={`w-14 h-16 rounded-xl border-2 flex items-center justify-center text-2xl font-bold font-mono transition-all ${
                        digit
                          ? 'border-indigo-600 bg-indigo-50/50 text-indigo-950 shadow-xs'
                          : isCurrent
                          ? 'border-indigo-400 bg-white ring-2 ring-indigo-200'
                          : 'border-slate-200 bg-slate-50 text-slate-400'
                      }`}
                    >
                      {digit ? (showPin ? digit : '●') : ''}
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-3 gap-2 max-w-xs mx-auto pt-1">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map(num => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => handleKeypadPress(num)}
                    disabled={isVerifying}
                    className="h-11 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 border border-slate-200 text-slate-800 font-bold font-mono text-base transition-colors cursor-pointer active:scale-95"
                  >
                    {num}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleKeypadClear}
                  className="h-11 rounded-lg bg-slate-50 hover:bg-slate-200 border border-slate-200 text-slate-600 font-semibold text-xs transition-colors cursor-pointer"
                >
                  Clear
                </button>
                <button
                  type="button"
                  onClick={() => handleKeypadPress('0')}
                  disabled={isVerifying}
                  className="h-11 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 hover:border-indigo-300 border border-slate-200 text-slate-800 font-bold font-mono text-base transition-colors cursor-pointer active:scale-95"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={handleKeypadBackspace}
                  className="h-11 rounded-lg bg-slate-50 hover:bg-slate-200 border border-slate-200 text-slate-600 font-semibold text-xs transition-colors cursor-pointer"
                  title="Backspace"
                >
                  ⌫
                </button>
              </div>

              <div className="pt-2 flex gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => verifyPin(enteredPin)}
                  disabled={enteredPin.length < 4 || isVerifying}
                  className={`flex-1 py-2.5 text-xs font-bold rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2 shadow-xs ${
                    enteredPin.length === 4
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      : 'bg-slate-200 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isVerifying ? (
                    <span>Verifying PIN...</span>
                  ) : (
                    <>
                      <span>Verify Security PIN</span>
                      <span>→</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: Authorized Faculty Clearance & Target Batch Setup */}
        {step === 'class_setup' && verifiedTeacher && (
          <form onSubmit={handleEnterPortal} className="p-6 space-y-5">
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-lg shadow-xs">
                  ✓
                </div>
                <div>
                  <span className="text-xs font-bold text-emerald-950 block">Security Cleared: Authorized Faculty</span>
                  <p className="text-xs font-semibold text-emerald-900 mt-0.5">{verifiedTeacher.name}</p>
                  <p className="text-[11px] text-emerald-700">
                    Authorized Programs: {teacherAssignedDepts.map(d => d.name).join(', ')}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setVerifiedTeacher(null);
                  setPinDigits(['', '', '', '']);
                  setStep('pin_gate');
                }}
                className="text-[11px] text-slate-500 hover:text-slate-800 underline cursor-pointer whitespace-nowrap"
              >
                Lock PIN Gate
              </button>
            </div>

            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3.5">
              <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                <div>
                  <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                    Target Classroom Batch
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Select department and division to grade
                  </span>
                </div>
                <span className="text-xs font-mono font-bold text-indigo-700 tabular-nums">
                  {classStudents.length} Students
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Department / Academic Program
                </label>
                <select
                  value={selectedDeptId}
                  onChange={e => setSelectedDeptId(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {teacherAssignedDepts.map(d => (
                    <option key={d.id} value={d.id}>
                      Department of {d.name} Engineering
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Academic Year</label>
                  <div className="grid grid-cols-3 gap-1">
                    {[StudentYear.FY, StudentYear.SY, StudentYear.TY].map(y => (
                      <button
                        key={y}
                        type="button"
                        onClick={() => setSelectedYear(y)}
                        className={`py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                          selectedYear === y
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {y}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">Class Division</label>
                  <div className="grid grid-cols-3 gap-1">
                    {[StudentDivision.A, StudentDivision.B, StudentDivision.C].map(div => (
                      <button
                        key={div}
                        type="button"
                        onClick={() => setSelectedDivision(div)}
                        className={`py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                          selectedDivision === div
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        Div {div}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 cursor-pointer"
              >
                Exit
              </button>
              <button
                type="submit"
                className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer flex items-center gap-2"
              >
                <span>Enter Term Work Assessment Portal</span>
                <span aria-hidden="true">→</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default TeacherReportLoginModal;
