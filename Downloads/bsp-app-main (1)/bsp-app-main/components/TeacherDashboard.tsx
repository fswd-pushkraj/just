import React, { useState, useMemo } from 'react';
import { Teacher, Student, AttendanceRecord, Department, StudentDivision, StudentYear } from '../types';
import Card from './common/Card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { DownloadIcon } from './common/Icons';
import DownloadReportModal from './common/DownloadReportModal';

interface TeacherDashboardProps {
  teacher: Teacher;
  students: Student[];
  teachers: Teacher[];
  attendanceRecords: AttendanceRecord[];
  activeView: string;
  teacherDepartments: Department[];
}

const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ teacher, students, teachers, attendanceRecords, activeView, teacherDepartments }) => {
  const [reportDepartmentId, setReportDepartmentId] = useState<string>('');
  const [reportYear, setReportYear] = useState<string>('');
  const [reportDate, setReportDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [isDownloadModalOpen, setDownloadModalOpen] = useState(false);
  
  const divisionsInClass = useMemo(() => {
    if (!reportDepartmentId || !reportYear) return [];
    return Object.values(StudentDivision);
  }, [reportDepartmentId, reportYear]);

  const [reportDivision, setReportDivision] = useState<string>('');

  React.useEffect(() => {
    setReportDivision('');
  }, [reportDepartmentId, reportYear]);


  const departmentIds = teacherDepartments.map(c => c.id);
  const teacherStudents = students.filter(s => departmentIds.includes(s.departmentId));

  const overallAttendanceByDept = teacherDepartments.map(c => {
    const classStudents = students.filter(s => s.departmentId === c.id);
    const studentIds = classStudents.map(s => s.id);
    const relevantRecords = attendanceRecords.filter(r => studentIds.includes(r.studentId));
    const presentCount = relevantRecords.filter(r => r.status === 'Present').length;
    const total = relevantRecords.length;
    return {
        name: c.name,
        attendance: total > 0 ? parseFloat(((presentCount / total) * 100).toFixed(2)) : 0,
    }
  });

  const reportData = useMemo(() => {
    if (!reportDepartmentId || !reportDivision || !reportYear) return [];
    const studentsForReport = students.filter(s => 
        s.departmentId === reportDepartmentId && 
        s.division === reportDivision &&
        s.year === reportYear
    );
    return studentsForReport.map(student => {
        const record = attendanceRecords.find(r => r.studentId === student.id && r.date === reportDate);
        
        const allStudentRecords = attendanceRecords.filter(r => r.studentId === student.id);
        const totalRecords = allStudentRecords.length;
        const presentRecords = allStudentRecords.filter(r => r.status === 'Present').length;
        const percentage = totalRecords > 0 ? (presentRecords / totalRecords) * 100 : 0;

        const markedByTeacher = record ? teachers.find(t => t.id === record.markedByTeacherId) : null;

        return {
            ...student,
            status: record?.status || 'Not Marked',
            attendancePercentage: percentage,
            hasRecords: totalRecords > 0,
            markedBy: markedByTeacher ? markedByTeacher.name : 'N/A',
        };
    });
  }, [students, teachers, attendanceRecords, reportDepartmentId, reportDivision, reportDate, reportYear]);

  const dataForDownload = useMemo(() => {
    return reportData.map(student => ({
        "Roll No.": student.rollNumber,
        "Name": student.name,
        "Mobile": student.mobile,
        "Status": student.status,
        "Overall Attendance (%)": student.hasRecords ? student.attendancePercentage.toFixed(2) : 'N/A',
        "Marked By": student.markedBy,
    }));
  }, [reportData]);
  
  const filenamePrefix = useMemo(() => {
    if (!reportDepartmentId || !reportYear || !reportDivision) return 'attendance-report';
    const department = teacherDepartments.find(d => d.id === reportDepartmentId)?.name || 'Dept';
    return `Attendance-Report-${department}-${reportYear}-${reportDivision}-${reportDate}`;
  }, [reportDepartmentId, reportYear, reportDivision, reportDate, teacherDepartments]);

  const renderDashboard = () => (
    <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Card>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Assigned Departments</span>
                <p className="text-3xl sm:text-4xl font-mono font-bold text-slate-900 tracking-tight mt-1.5">{teacherDepartments.length}</p>
                <p className="text-xs text-slate-500 mt-1 truncate">{teacherDepartments.map(c => c.name).join(', ')}</p>
            </Card>
            <Card>
                <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Enrolled Students</span>
                <p className="text-3xl sm:text-4xl font-mono font-bold text-slate-900 tracking-tight mt-1.5">{teacherStudents.length}</p>
                <p className="text-xs text-slate-500 mt-1">Across assigned academic programs</p>
            </Card>
        </div>

        <div>
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">Enrolled Roster by Department</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {teacherDepartments.map(department => {
                    const studentCount = students.filter(s => s.departmentId === department.id).length;
                    return (
                        <Card key={department.id}>
                            <h3 className="text-xs sm:text-sm font-bold text-slate-800">{department.name}</h3>
                            <p className="text-2xl sm:text-3xl font-mono font-bold text-slate-900 mt-1.5">{studentCount}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">Active candidates</p>
                        </Card>
                    );
                })}
            </div>
        </div>
        
        <Card>
            <div className="flex items-center justify-between mb-4">
                <h2 className="text-sm font-bold text-slate-900">Overall Attendance by Department</h2>
                <span className="text-xs text-slate-500">Curricular Benchmark</span>
            </div>
            <ResponsiveContainer width="100%" height={280}>
                <BarChart data={overallAttendanceByDept} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis unit="%" domain={[0, 100]} />
                    <Tooltip formatter={(value: number) => `${value}%`} />
                    <Legend verticalAlign="bottom" height={36} iconType="circle" />
                    <Bar dataKey="attendance" name="Attendance Rate" fill="#047857" radius={[6, 6, 0, 0]} />
                </BarChart>
            </ResponsiveContainer>
        </Card>
    </div>
  );

  const renderReports = () => (
    <>
    <Card>
        <div className="flex flex-col sm:flex-row justify-between sm:items-center mb-4 gap-3">
            <div>
                <h2 className="text-base sm:text-lg font-bold text-slate-900">Academic Attendance Log & Reports</h2>
                <p className="text-xs text-slate-500">Filter and export institutional register by department, year, and section</p>
            </div>
            <button
                onClick={() => setDownloadModalOpen(true)}
                disabled={reportData.length === 0}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 transition-all active:scale-98 flex items-center justify-center gap-2 shadow-xs"
            >
                <DownloadIcon className="w-4 h-4" />
                Download Report
            </button>
        </div>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6 p-4 border rounded-2xl bg-slate-50/70 border-slate-200">
            <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Department</label>
                <select 
                    value={reportDepartmentId} 
                    onChange={e => setReportDepartmentId(e.target.value)} 
                    className="w-full min-h-[48px] px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs font-medium text-slate-800"
                >
                    <option value="">Choose Department</option>
                    {teacherDepartments.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
            </div>
            <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Year</label>
                <select 
                    value={reportYear} 
                    onChange={e => setReportYear(e.target.value)} 
                    className="w-full min-h-[48px] px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs font-medium text-slate-800"
                >
                   <option value="">Choose Year</option>
                   {Object.values(StudentYear).map(y => <option key={y} value={y}>{y}</option>)}
                </select>
            </div>
             <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Division</label>
                <select 
                    value={reportDivision} 
                    onChange={e => setReportDivision(e.target.value)} 
                    className="w-full min-h-[48px] px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs font-medium text-slate-800 disabled:opacity-50" 
                    disabled={!reportDepartmentId || !reportYear}
                >
                   <option value="">Choose Division</option>
                   {divisionsInClass.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
            </div>
            <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Date</label>
                <input 
                    type="date" 
                    value={reportDate} 
                    onChange={e => setReportDate(e.target.value)} 
                    className="w-full min-h-[48px] px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs font-medium text-slate-800" 
                />
            </div>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200">
                <thead className="bg-slate-900 text-white">
                    <tr>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300">Roll No.</th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300">Name & Contact</th>
                        <th className="px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-300">Status ({reportDate})</th>
                        <th className="px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-300">Attendance (%)</th>
                        <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300">Marked By</th>
                    </tr>
                </thead>
                <tbody className="bg-white divide-y divide-slate-100">
                    {reportData.map(student => (
                        <tr key={student.id} className="hover:bg-slate-50/70 transition-colors">
                            <td className="px-5 py-3.5 whitespace-nowrap text-xs font-mono font-bold text-slate-700">{student.rollNumber}</td>
                            <td className="px-5 py-3.5 whitespace-nowrap">
                                <div className="text-xs sm:text-sm font-bold text-slate-900">{student.name}</div>
                                <span className="block text-[11px] font-mono text-slate-500">{student.mobile}</span>
                            </td>
                            <td className="px-5 py-3.5 whitespace-nowrap text-center">
                                {student.status === 'Present' ? (
                                    <span className="font-mono uppercase px-2.5 py-1 text-[10px] font-bold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                        ✓ Present
                                    </span>
                                ) : student.status === 'Absent' ? (
                                    <span className="font-mono uppercase px-2.5 py-1 text-[10px] font-bold rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                                        ✕ Absent
                                    </span>
                                ) : (
                                     <span className="font-mono uppercase px-2.5 py-1 text-[10px] font-bold rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                                        Not Marked
                                    </span>
                                )}
                            </td>
                            <td className="px-5 py-3.5 whitespace-nowrap text-center text-xs font-mono font-bold">
                                {student.hasRecords ? (
                                    <span className={student.attendancePercentage >= 75 ? 'text-emerald-600' : 'text-rose-600'}>
                                        {student.attendancePercentage.toFixed(1)}%
                                    </span>
                                ) : (
                                    <span className="text-slate-400">N/A</span>
                                )}
                            </td>
                            <td className="px-5 py-3.5 whitespace-nowrap text-xs text-slate-600 font-medium">{student.markedBy}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            {reportData.length === 0 && <p className="text-center text-slate-500 py-6 text-xs sm:text-sm">No students found for this selection.</p>}
        </div>
    </Card>
    <DownloadReportModal 
        isOpen={isDownloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        data={dataForDownload}
        filenamePrefix={filenamePrefix}
    />
    </>
  );

  return (
    <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800 mb-6">{activeView}</h1>
        {activeView === 'Dashboard' && renderDashboard()}
        {activeView === 'View Reports' && renderReports()}
    </div>
  );
};

export default TeacherDashboard;