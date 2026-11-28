import React, { useState } from 'react';
import { Teacher, User } from '../types';
import { apiRequest } from '../utils/errorMonitor';

interface TeacherLoginProps {
  onAuthSuccess: (user: User) => void;
  onBack: () => void;
  teachers: Teacher[];
}

const TeacherLogin: React.FC<TeacherLoginProps> = ({ onAuthSuccess, onBack, teachers }) => {
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('');
  const [teacherCode, setTeacherCode] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!selectedTeacherId) {
      setError('Please select your name from the dropdown.');
      return;
    }
    if (!teacherCode) {
      setError('Please enter your faculty security code.');
      return;
    }

    setSubmitting(true);
    const res = await apiRequest<any>(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'teacher',
          teacherId: selectedTeacherId,
          passcode: teacherCode,
        }),
      },
      'Teacher Login',
      true
    );
    setSubmitting(false);

    if (res.ok && res.data?.user) {
      setAttemptsRemaining(null);
      onAuthSuccess(res.data.user);
    } else {
      if (typeof res.data?.attemptsRemaining === 'number') {
        setAttemptsRemaining(res.data.attemptsRemaining);
      }
      setError(res.error || 'Invalid teacher code. Please try again.');
      setTeacherCode('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5 text-left">
      <div>
        <label htmlFor="teacher-select" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
          Select Faculty Name
        </label>
        <select
          id="teacher-select"
          value={selectedTeacherId}
          onChange={(e) => setSelectedTeacherId(e.target.value)}
          className="w-full min-h-[48px] px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs"
        >
          <option value="" disabled>-- Choose your name --</option>
          {teachers.map((teacher) => (
            <option key={teacher.id} value={teacher.id}>
              {teacher.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <div className="flex items-center justify-between mb-1.5">
          <label htmlFor="teacher-code" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider">
            Faculty 4-Digit Code
          </label>
          <span className="text-[10px] text-slate-500 font-mono">Server-verified</span>
        </div>
        <input
          id="teacher-code"
          name="teacher-code"
          type="password"
          autoComplete="current-password"
          maxLength={6}
          value={teacherCode}
          onChange={(e) => setTeacherCode(e.target.value.replace(/\D/g, ''))}
          placeholder="••••"
          className="w-full min-h-[48px] px-3.5 py-2.5 text-center text-lg tracking-widest font-mono border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs placeholder-slate-300"
        />
      </div>

      {error && (
        <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl font-medium space-y-1">
          <p>{error}</p>
          {attemptsRemaining !== null && (
            <p className="font-mono text-[11px] font-bold text-rose-700 tabular-nums">
              Attempts remaining before 24-hour block: {attemptsRemaining} / 3
            </p>
          )}
        </div>
      )}

      <div className="flex items-center justify-between gap-3 pt-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-xl font-semibold text-xs text-slate-700 bg-white hover:bg-slate-50 shadow-2xs transition-all cursor-pointer"
        >
          ← Back
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 min-h-[44px] flex items-center justify-center px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-xs active:scale-95 transition-all cursor-pointer disabled:opacity-50"
        >
          <span>{submitting ? 'Verifying...' : 'Verify & Login'}</span>
          {!submitting && <span className="ml-1.5">→</span>}
        </button>
      </div>
    </form>
  );
};

export default TeacherLogin;
