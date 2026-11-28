import React, { useEffect, useState } from 'react';
import { Student, AttendanceRecord } from '../types';
import Card from './common/Card';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { fetchDataPage } from '../utils/dataApi';

interface StudentDashboardProps {
  student: Student;
  attendanceRecords: AttendanceRecord[];
}

const StudentDashboard: React.FC<StudentDashboardProps> = ({ student, attendanceRecords }) => {
  const [serverStats, setServerStats] = useState<{ total: number; present: number } | null>(null);
  useEffect(() => {
    let active = true;
    fetchDataPage<{ studentId: string; total: number; present: number }>(
      'attendanceStats',
      { studentId: student.id },
    ).then(page => {
      if (active && page) {
        const stats = page.items[0];
        setServerStats({ total: stats?.total || 0, present: stats?.present || 0 });
      }
    });
    return () => {
      active = false;
    };
  }, [student.id]);

  const studentRecords = attendanceRecords.filter(r => r.studentId === student.id);
  const totalClasses = serverStats?.total ?? studentRecords.length;
  const presentClasses = serverStats?.present ?? studentRecords.filter(r => r.status === 'Present').length;
  const overallPercentage = totalClasses > 0 ? (presentClasses / totalClasses) * 100 : 0;
  
  const COLORS = ['#22c55e', '#ef4444']; // green-500, red-500
  const pieData = [
      { name: 'Present', value: presentClasses },
      { name: 'Absent', value: totalClasses - presentClasses },
  ];
  
  const hasLowAttendance = overallPercentage < 75;

  return (
    <div className="space-y-6">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">Academic Attendance Dossier</h1>
          <span className="text-[10px] font-mono uppercase bg-emerald-500/10 text-emerald-700 border border-emerald-500/20 px-2 py-0.5 rounded-full font-semibold">
            AY 2026-27
          </span>
        </div>
        <p className="text-xs sm:text-sm text-slate-500">Curricular lecture presence and eligibility tracking</p>
      </div>
      
      {hasLowAttendance && totalClasses > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 sm:p-5 flex items-start gap-3.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-rose-500 to-red-700 flex items-center justify-center text-white text-base font-bold shadow-xs shrink-0">
            ⚠️
          </div>
          <div className="min-w-0">
            <h2 className="text-xs sm:text-sm font-bold text-rose-900">Mandatory Attendance Threshold Alert</h2>
            <p className="text-xs text-rose-700 mt-0.5 leading-relaxed">
              Your overall curricular attendance is currently <strong>{overallPercentage.toFixed(1)}%</strong>, which is below the mandatory MSBTE 75% norm. Please contact your Class Teacher to regularize practical submissions.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="md:col-span-1 flex flex-col items-center justify-center text-center p-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Overall Cumulative Attendance</span>
          <div className={`text-4xl sm:text-5xl font-mono font-bold tracking-tight ${overallPercentage >= 75 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {overallPercentage.toFixed(1)}%
          </div>
          <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 bg-slate-50 border border-slate-200 rounded-full text-xs font-medium text-slate-600">
            <span className="font-bold text-slate-900">{presentClasses}</span> / {totalClasses} Sessions Attended
          </div>
        </Card>
        
        <Card className="md:col-span-2 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-slate-900">Attendance Distribution</h2>
            <span className="text-xs text-slate-500">Live Semester Ratio</span>
          </div>
          <div className="w-full h-52">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" innerRadius={45} outerRadius={75} strokeWidth={2} stroke="#ffffff" label>
                  <Cell fill="#10b981" />
                  <Cell fill="#f43f5e" />
                </Pie>
                <Tooltip />
                <Legend verticalAlign="bottom" height={36} iconType="circle" />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default StudentDashboard;