import React, { useEffect, useState } from 'react';
import { Teacher, User } from '../types';
import TeacherLogin from './TeacherLogin';
import { apiRequest } from '../utils/errorMonitor';

interface LoginComponentProps {
  onAuthSuccess: (user: User) => void;
  teachers: Teacher[];
  onBackToGateway?: () => void;
}

const LoginComponent: React.FC<LoginComponentProps> = ({ onAuthSuccess, teachers, onBackToGateway }) => {
  const [view, setView] = useState<'main' | 'teacherLogin' | 'adminLogin'>('main');
  const [adminSetupRequired, setAdminSetupRequired] = useState<boolean>(false);
  const [passcode, setPasscode] = useState<string>('');
  const [confirmPasscode, setConfirmPasscode] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [attemptsRemaining, setAttemptsRemaining] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);

  useEffect(() => {
    apiRequest<any>('/api/auth/session', undefined, 'Check Session', true).then(res => {
      if (res.ok && res.data) {
        setAdminSetupRequired(Boolean(res.data.adminSetupRequired));
      }
    });
  }, []);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!passcode.trim()) {
      setError('Please enter your Principal security passcode.');
      return;
    }

    if (adminSetupRequired) {
      if (passcode.trim().length < 6) {
        setError('Passcode must be at least 6 characters long.');
        return;
      }
      if (passcode !== confirmPasscode) {
        setError('Passcodes do not match.');
        return;
      }
      setSubmitting(true);
      const res = await apiRequest<any>(
        '/api/auth/setup-admin',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ passcode: passcode.trim() }),
        },
        'Principal Setup',
        true
      );
      setSubmitting(false);
      if (res.ok && res.data?.user) {
        onAuthSuccess(res.data.user);
      } else {
        setError(res.error || 'Could not initialize Principal passcode.');
      }
      return;
    }

    setSubmitting(true);
    const res = await apiRequest<any>(
      '/api/auth/login',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'admin', passcode: passcode.trim() }),
      },
      'Principal Login',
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
      setError(res.error || 'Invalid Principal passcode.');
      setPasscode('');
    }
  };

  const renderMainView = () => (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="text-center space-y-1.5">
        <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Select Staff Persona
        </h3>
        <p className="text-xs sm:text-sm text-slate-500">
          Server-verified authentication required (3 wrong attempts trigger a 24h lock)
        </p>
      </div>

      {error && (
        <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-medium flex items-center gap-2">
          <span>⚠️</span>
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-3 pt-2">
        <button
          type="button"
          onClick={() => {
            setError('');
            setView('teacherLogin');
          }}
          className="w-full min-h-[56px] p-4 rounded-xl border border-slate-200 hover:border-slate-400 bg-white hover:bg-slate-50 shadow-2xs transition-all flex items-center justify-between text-left group cursor-pointer active:scale-98"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 group-hover:bg-slate-200 text-slate-800 flex items-center justify-center text-lg font-bold">
              👨‍🏫
            </div>
            <div>
              <p className="font-bold text-sm text-slate-900">Faculty / Teacher</p>
              <p className="text-xs text-slate-500">Attendance entry, marksheet grading &amp; reports</p>
            </div>
          </div>
          <span className="text-slate-400 group-hover:text-slate-900 font-bold text-sm">→</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setError('');
            setAttemptsRemaining(null);
            setPasscode('');
            setConfirmPasscode('');
            setView('adminLogin');
          }}
          className="w-full min-h-[56px] p-4 rounded-xl border border-slate-200 hover:border-emerald-400 bg-white hover:bg-emerald-50/40 shadow-2xs transition-all flex items-center justify-between text-left group cursor-pointer active:scale-98"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 flex items-center justify-center text-lg font-bold border border-emerald-100">
              🏛️
            </div>
            <div>
              <p className="font-bold text-sm text-slate-900">Administrator / Principal</p>
              <p className="text-xs text-slate-500">College governance, security center &amp; audits</p>
            </div>
          </div>
          <span className="text-slate-400 group-hover:text-emerald-700 font-bold text-sm">→</span>
        </button>
      </div>

      {onBackToGateway && (
        <div className="pt-4 border-t border-slate-100 text-center">
          <button
            type="button"
            onClick={onBackToGateway}
            className="text-xs font-semibold text-slate-500 hover:text-slate-900 transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>← Return to Public Student &amp; Parent Services</span>
          </button>
        </div>
      )}
    </div>
  );

  const renderTeacherLogin = () => (
    <div className="p-6 sm:p-8 space-y-6">
      <div className="text-center space-y-1.5">
        <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
          Teacher Authentication
        </h3>
        <p className="text-xs sm:text-sm text-slate-500">
          Select your faculty profile and enter your 4-digit security code
        </p>
      </div>
      <TeacherLogin onAuthSuccess={onAuthSuccess} onBack={() => setView('main')} teachers={teachers} />
    </div>
  );

  const renderAdminLogin = () => (
    <form onSubmit={handleAdminSubmit} className="p-6 sm:p-8 space-y-5">
      <div className="text-center space-y-1.5">
        <h3 className="text-xl font-black text-slate-900 tracking-tight">
          {adminSetupRequired ? 'Initialize Principal Passcode' : 'Principal Authentication'}
        </h3>
        <p className="text-xs text-slate-500 leading-relaxed">
          {adminSetupRequired
            ? 'Create your Principal security passcode (min 6 characters). It will be securely hashed and saved in MongoDB.'
            : 'Enter the Principal Administrator security passcode to unlock governance & security tools.'}
        </p>
      </div>

      <div>
        <label htmlFor="admin-passcode" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
          {adminSetupRequired ? 'New Principal Passcode' : 'Principal Security Passcode'}
        </label>
        <input
          id="admin-passcode"
          type="password"
          autoComplete="current-password"
          value={passcode}
          onChange={e => setPasscode(e.target.value)}
          placeholder="••••••••"
          className="w-full min-h-[48px] px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs"
          autoFocus
        />
      </div>

      {adminSetupRequired && (
        <div>
          <label htmlFor="admin-passcode-confirm" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
            Confirm Principal Passcode
          </label>
          <input
            id="admin-passcode-confirm"
            type="password"
            autoComplete="new-password"
            value={confirmPasscode}
            onChange={e => setConfirmPasscode(e.target.value)}
            placeholder="••••••••"
            className="w-full min-h-[48px] px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs"
          />
        </div>
      )}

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

      <div className="flex items-center justify-between gap-3 pt-2">
        <button
          type="button"
          onClick={() => setView('main')}
          className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-xl font-semibold text-xs text-slate-700 bg-white hover:bg-slate-50 transition-all cursor-pointer"
        >
          ← Back
        </button>
        <button
          type="submit"
          disabled={submitting}
          className="flex-1 min-h-[44px] flex items-center justify-center px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-xs transition-all cursor-pointer disabled:opacity-50"
        >
          {submitting
            ? 'Verifying...'
            : adminSetupRequired
            ? 'Save Passcode & Sign In →'
            : 'Verify & Sign In →'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-slate-100/90 p-4">
      {onBackToGateway && (
        <button
          type="button"
          onClick={onBackToGateway}
          className="mb-4 text-xs font-semibold text-slate-600 hover:text-slate-900 flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 shadow-2xs cursor-pointer"
        >
          <span>← Back to Academic Gateway</span>
        </button>
      )}

      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 flex items-center justify-center font-bold text-white shadow-md text-lg">
              🔐
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold tracking-tight">Staff &amp; Faculty Portal</h2>
              </div>
              <p className="text-[11px] text-slate-300">
                Polytechnic AMS Server-Verified Auth
              </p>
            </div>
          </div>
        </div>

        {view === 'main'
          ? renderMainView()
          : view === 'teacherLogin'
          ? renderTeacherLogin()
          : renderAdminLogin()}
      </div>
    </div>
  );
};

export default LoginComponent;
