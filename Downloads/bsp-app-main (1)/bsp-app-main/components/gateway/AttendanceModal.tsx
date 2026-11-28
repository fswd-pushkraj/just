import React, { useEffect, useState } from 'react';
import { Student, AttendanceRecord, Department } from '../../types';
import { fetchDataPage } from '../../utils/dataApi';

interface AttendanceModalProps {
  student: Student;
  attendanceRecords: AttendanceRecord[];
  department?: Department;
  onClose: () => void;
  onChangeStudent: () => void;
}

const AttendanceModal: React.FC<AttendanceModalProps> = ({
  student,
  attendanceRecords,
  department,
  onClose,
  onChangeStudent,
}) => {
  const [remoteRecords, setRemoteRecords] = useState<AttendanceRecord[] | null>(null);
  const [serverStats, setServerStats] = useState<{ total: number; present: number } | null>(null);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setRemoteRecords(null);
    setServerStats(null);
    setNextCursor(null);
    setHasMore(false);
    setIsLoading(true);
    Promise.all([
      fetchDataPage<AttendanceRecord>('attendance', { studentId: student.id }),
      fetchDataPage<{ studentId: string; total: number; present: number }>(
        'attendanceStats',
        { studentId: student.id },
      ),
    ]).then(([recordsPage, statsPage]) => {
      if (!active) return;
      if (recordsPage) {
        setRemoteRecords(recordsPage.items);
        setNextCursor(recordsPage.nextCursor);
        setHasMore(recordsPage.hasMore);
      }
      const stats = statsPage?.items[0];
      if (statsPage) setServerStats({ total: stats?.total || 0, present: stats?.present || 0 });
      setIsLoading(false);
    });
    return () => {
      active = false;
    };
  }, [student.id]);

  const records = remoteRecords || attendanceRecords.filter(r => r.studentId === student.id);
  const totalDays = serverStats?.total ?? records.length;
  const presentDays = serverStats?.present ?? records.filter(r => r.status === 'Present').length;
  const absentDays = totalDays - presentDays;
  const percentage = totalDays > 0 ? (presentDays / totalDays) * 100 : 0;
  const isDefaulter = percentage < 75 && totalDays > 0;

  // Sort records by date descending
  const sortedRecords = [...records].sort((a, b) => b.date.localeCompare(a.date));

  const handleLoadMore = async () => {
    if (!nextCursor || isLoading) return;
    setIsLoading(true);
    const page = await fetchDataPage<AttendanceRecord>('attendance', {
      studentId: student.id,
      cursor: nextCursor,
    });
    if (page) {
      setRemoteRecords(previous => [...(previous || []), ...page.items]);
      setNextCursor(page.nextCursor);
      setHasMore(page.hasMore);
    }
    setIsLoading(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-0 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white w-full h-full sm:h-auto sm:max-h-[94vh] max-w-3xl sm:rounded-2xl rounded-none shadow-2xl border-0 sm:border border-slate-200 my-0 sm:my-2 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="bg-slate-900 text-white px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <div className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center font-bold text-white shadow-md text-base sm:text-lg shrink-0 ${
              isDefaulter ? 'bg-gradient-to-br from-red-500 to-rose-700' : 'bg-gradient-to-br from-emerald-500 to-teal-700'
            }`}>
              📊
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <h2 className="text-sm sm:text-base font-bold tracking-tight truncate">Student Official Attendance</h2>
                <span className={`text-[9px] sm:text-[10px] font-mono uppercase px-2 py-0.5 rounded-full font-semibold shrink-0 border ${
                  isDefaulter 
                    ? 'bg-red-500/20 text-red-300 border-red-500/30' 
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                }`}>
                  {isDefaulter ? 'Defaulter Warning' : 'Nominal Standing'}
                </span>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                Official Biometric & Roll-Call Registry Record
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onChangeStudent}
              className="min-h-[40px] text-xs px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl border border-slate-700 font-semibold transition-colors"
            >
              Change Student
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

        {/* Profile Ribbon */}
        <div className="bg-slate-50/90 px-4 sm:px-6 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center text-xs">
              {student.name.charAt(0)}
            </span>
            <div>
              <span className="font-bold text-slate-900 text-sm block leading-tight">{student.name}</span>
              <span className="text-[11px] text-slate-500 font-mono">Roll: {student.rollNumber}</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span>Dept: <strong className="text-slate-900">{department?.name || 'Engineering'}</strong></span>
            <span>·</span>
            <span>Year: <strong className="text-slate-900">{student.year}</strong></span>
            <span>·</span>
            <span>Div: <strong className="text-slate-900">{student.division}</strong></span>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-slate-50/50">
          {/* Defaulter Warning Banner */}
          {isDefaulter ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-900 flex items-start gap-3 shadow-2xs">
              <span className="text-lg">⚠️</span>
              <div>
                <p className="font-bold text-sm text-red-800">Defaulter Alert (Below 75% Requirement)</p>
                <p className="mt-1 text-red-700 leading-relaxed">
                  Attendance is currently <strong className="font-mono font-bold">{percentage.toFixed(1)}%</strong>. 
                  Board regulations mandate a minimum of 75% attendance for final examination hall ticket issuance.
                  Please consult with your class coordinator immediately.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-start gap-3 shadow-2xs">
              <span className="text-lg">✓</span>
              <div>
                <p className="font-bold text-sm text-emerald-800">Nominal Attendance Standing</p>
                <p className="mt-1 text-emerald-700 leading-relaxed">
                  Current attendance is <strong className="font-mono font-bold">{percentage.toFixed(1)}%</strong>, satisfying technical board eligibility criteria for regular semester examinations.
                </p>
              </div>
            </div>
          )}

          {/* Stats Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-4 rounded-xl border border-slate-200 bg-white text-center shadow-2xs">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Overall Attendance</p>
              <p className={`text-3xl sm:text-4xl font-black font-mono tabular-nums mt-1.5 ${
                isDefaulter ? 'text-red-600' : 'text-emerald-600'
              }`}>
                {percentage.toFixed(1)}%
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Required: 75.0%</p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white text-center shadow-2xs">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Days Attended</p>
              <p className="text-3xl sm:text-4xl font-black font-mono text-emerald-600 tabular-nums mt-1.5">
                {presentDays}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Out of {totalDays} working days</p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-white text-center shadow-2xs">
              <p className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Days Absent</p>
              <p className="text-3xl sm:text-4xl font-black font-mono text-red-500 tabular-nums mt-1.5">
                {absentDays}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">Absences logged</p>
            </div>
          </div>

          {/* Attendance Log Table */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Daily Attendance Register
              </h3>
              <span className="text-xs text-slate-500 font-mono font-semibold">
                {records.length} Recorded Sessions
              </span>
            </div>

            {records.length === 0 ? (
              <div className="text-center py-8 text-xs text-slate-500">
                No attendance logs found for this student.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-slate-200 text-xs">
                  <thead className="bg-slate-50/80 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 text-left font-semibold uppercase text-[10px] tracking-wider">Date</th>
                      <th className="px-4 py-3 text-left font-semibold uppercase text-[10px] tracking-wider">Session Status</th>
                      <th className="px-4 py-3 text-left font-semibold uppercase text-[10px] tracking-wider">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {sortedRecords.map(record => {
                      const isPresent = record.status === 'Present';
                      return (
                        <tr key={record.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="px-4 py-3 font-mono text-slate-900 font-medium">
                            {record.date}
                          </td>
                          <td className="px-4 py-3">
                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              isPresent ? 'bg-emerald-100 text-emerald-800 border border-emerald-200' : 'bg-red-100 text-red-800 border border-red-200'
                            }`}>
                              {isPresent ? '● Present' : '○ Absent'}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-slate-500">
                            {isPresent ? 'Verified in classroom session' : 'Absent without advance sanction'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {hasMore && (
              <button
                type="button"
                onClick={handleLoadMore}
                disabled={isLoading}
                className="w-full min-h-[40px] border-t border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                {isLoading ? 'Loading attendance…' : 'Load more attendance history'}
              </button>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="bg-slate-100 px-4 sm:px-6 py-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span className="text-[11px]">AMS Official Register · Verified Biometric & Roster Log</span>
          <button
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold rounded-xl shadow-xs active:scale-95 transition-all"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default AttendanceModal;

