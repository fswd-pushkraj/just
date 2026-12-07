import React, { useState, useMemo, useRef } from 'react';
import { Department, StudentDivision, StudentYear, DashboardDataSummary } from '../types';
import Card from './common/Card';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';
import { DownloadIcon } from './common/Icons';
import DownloadReportModal from './common/DownloadReportModal';
import { fetchDataPage } from '../utils/dataApi';
import { getParentPassword } from '../constants';

interface TeacherDashboardProps {
  activeView: string;
  teacherDepartments: Department[];
  dataSummary?: DashboardDataSummary | null;
}

type TeacherAttendanceRow = {
  id: string;
  name: string;
  mobile: string;
  rollNumber: string;
  departmentId: string;
  year: string;
  division: string;
  status: 'Present' | 'Absent' | 'Not Marked';
  attendancePercentage: number;
  hasRecords: boolean;
  markedBy: string;
};

const TeacherDashboard: React.FC<TeacherDashboardProps> = ({ activeView, teacherDepartments, dataSummary }) => {
  const [reportDepartmentId, setReportDepartmentId] = useState<string>('');
  const [reportYear, setReportYear] = useState<string>('');
  const [reportDate, setReportDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [isDownloadModalOpen, setDownloadModalOpen] = useState(false);
  const [reportRows, setReportRows] = useState<TeacherAttendanceRow[]>([]);
  const [reportCursor, setReportCursor] = useState<string | null>(null);
  const [reportHasMore, setReportHasMore] = useState(false);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const reportQueryId = useRef(0);
  const [manageDepartmentId, setManageDepartmentId] = useState('');
  const [manageYear, setManageYear] = useState('');
  const [manageDivision, setManageDivision] = useState('');
  const [managedStudents, setManagedStudents] = useState<TeacherAttendanceRow[]>([]);
  const [manageStudentsCursor, setManageStudentsCursor] = useState<string | null>(null);
  const [hasMoreManagedStudents, setHasMoreManagedStudents] = useState(false);
  const [isLoadingManagedStudents, setIsLoadingManagedStudents] = useState(false);
  const [manageStudentsError, setManageStudentsError] = useState('');
  const manageStudentsQueryId = useRef(0);

  React.useEffect(() => {
    if (!manageDepartmentId && teacherDepartments.length > 0) {
      setManageDepartmentId(teacherDepartments[0].id);
    }
  }, [manageDepartmentId, teacherDepartments]);

  React.useEffect(() => {
    let cancelled = false;
    const queryId = ++manageStudentsQueryId.current;
    if (!manageDepartmentId || !manageYear || !manageDivision) {
      setManagedStudents([]);
      setManageStudentsCursor(null);
      setHasMoreManagedStudents(false);
      setManageStudentsError('');
      setIsLoadingManagedStudents(false);
      return;
    }

    setIsLoadingManagedStudents(true);
    setManageStudentsError('');
    setManagedStudents([]);
    setManageStudentsCursor(null);
    setHasMoreManagedStudents(false);
    fetchDataPage<TeacherAttendanceRow>('teacherReport', {
      departmentId: manageDepartmentId,
      year: manageYear,
      division: manageDivision,
      date: new Date().toISOString().split('T')[0],
    }).then(page => {
      if (cancelled || queryId !== manageStudentsQueryId.current) return;
      if (!page) {
        setManagedStudents([]);
        setManageStudentsCursor(null);
        setHasMoreManagedStudents(false);
        setManageStudentsError('Unable to load students. Please try again.');
        return;
      }
      setManagedStudents(page.items);
      setManageStudentsCursor(page.nextCursor);
      setHasMoreManagedStudents(page.hasMore);
    }).catch(error => {
      if (cancelled || queryId !== manageStudentsQueryId.current) return;
      console.error('Unable to load teacher student list:', error);
      setManageStudentsError('Unable to load students. Please try again.');
    }).finally(() => {
      if (!cancelled && queryId === manageStudentsQueryId.current) setIsLoadingManagedStudents(false);
    });

    return () => {
      cancelled = true;
    };
  }, [manageDepartmentId, manageYear, manageDivision]);

  const handleLoadMoreManagedStudents = async () => {
    if (!manageStudentsCursor || isLoadingManagedStudents) return;
    const queryId = manageStudentsQueryId.current;
    setIsLoadingManagedStudents(true);
    setManageStudentsError('');
    try {
      const page = await fetchDataPage<TeacherAttendanceRow>('teacherReport', {
        departmentId: manageDepartmentId,
        year: manageYear,
        division: manageDivision,
        date: new Date().toISOString().split('T')[0],
        cursor: manageStudentsCursor,
      });
      if (queryId !== manageStudentsQueryId.current) return;
      if (!page) {
        setManageStudentsError('Unable to load more students. Please try again.');
        return;
      }
      setManagedStudents(current => [...current, ...page.items]);
      setManageStudentsCursor(page.nextCursor);
      setHasMoreManagedStudents(page.hasMore);
    } catch (error) {
      if (queryId !== manageStudentsQueryId.current) return;
      console.error('Unable to load more teacher student records:', error);
      setManageStudentsError('Unable to load more students. Please try again.');
    } finally {
      if (queryId === manageStudentsQueryId.current) setIsLoadingManagedStudents(false);
    }
  };
  
  const divisionsInClass = useMemo(() => {
    if (!reportDepartmentId || !reportYear) return [];
    return Object.values(StudentDivision);
  }, [reportDepartmentId, reportYear]);

  const [reportDivision, setReportDivision] = useState<string>('');

  React.useEffect(() => {
    setReportDivision('');
  }, [reportDepartmentId, reportYear]);

  const reportParameters = () => ({
    departmentId: reportDepartmentId,
    year: reportYear,
    division: reportDivision,
    date: reportDate,
  });

  React.useEffect(() => {
    const queryId = ++reportQueryId.current;
    if (!reportDepartmentId || !reportYear || !reportDivision) {
      setReportRows([]);
      setReportCursor(null);
      setReportHasMore(false);
      setIsLoadingReport(false);
      return;
    }

    setIsLoadingReport(true);
    setReportRows([]);
    setReportCursor(null);
    setReportHasMore(false);
    fetchDataPage<TeacherAttendanceRow>('teacherReport', reportParameters())
      .then(page => {
        if (queryId !== reportQueryId.current) return;
        setReportRows(page?.items || []);
        setReportCursor(page?.nextCursor || null);
        setReportHasMore(page?.hasMore || false);
      })
      .finally(() => {
        if (queryId === reportQueryId.current) setIsLoadingReport(false);
      });

    return () => {
      reportQueryId.current += 1;
    };
  }, [reportDepartmentId, reportYear, reportDivision, reportDate]);

  const departmentIds = teacherDepartments.map(c => c.id);
  const teacherStudents = departmentIds.reduce(
    (total, departmentId) => total + (dataSummary?.studentsByDepartment.find(item => item._id === departmentId)?.active || 0),
    0,
  );
  const overallAttendanceByDept = teacherDepartments.map(department => {
    const summary = dataSummary?.attendanceByDepartment.find(item => item.departmentId === department.id);
    return {
      name: department.name,
      attendance: summary?.total
        ? parseFloat(((summary.present / summary.total) * 100).toFixed(2))
        : 0,
    };
  });
  const reportData = reportRows;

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

  const handleLoadMoreReportRows = async () => {
    if (!reportHasMore || !reportCursor || isLoadingReport) return;
    const queryId = reportQueryId.current;
    setIsLoadingReport(true);
    const page = await fetchDataPage<TeacherAttendanceRow>('teacherReport', {
      ...reportParameters(),
      cursor: reportCursor,
    });
    if (queryId === reportQueryId.current && page) {
      setReportRows(current => [...current, ...page.items]);
      setReportCursor(page.nextCursor);
      setReportHasMore(page.hasMore);
    }
    if (queryId === reportQueryId.current) setIsLoadingReport(false);
  };

  const handlePrepareDownload = async () => {
    if (!reportDepartmentId || !reportYear || !reportDivision || isLoadingReport) return;
    const queryId = reportQueryId.current;
    let rows = reportRows;
    let cursor = reportCursor;
    let hasMore = reportHasMore;
    setIsLoadingReport(true);
    while (hasMore && cursor && queryId === reportQueryId.current) {
      const page = await fetchDataPage<TeacherAttendanceRow>('teacherReport', {
        ...reportParameters(),
        cursor,
      });
      if (!page) {
        if (queryId === reportQueryId.current) setIsLoadingReport(false);
        return;
      }
      rows = [...rows, ...page.items];
      cursor = page.nextCursor;
      hasMore = page.hasMore;
    }
    if (queryId === reportQueryId.current) {
      setReportRows(rows);
      setReportCursor(cursor);
      setReportHasMore(hasMore);
      setDownloadModalOpen(true);
      setIsLoadingReport(false);
    }
  };
  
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
                <p className="text-3xl sm:text-4xl font-mono font-bold text-slate-900 tracking-tight mt-1.5">{teacherStudents}</p>
                <p className="text-xs text-slate-500 mt-1">Across assigned academic programs</p>
            </Card>
        </div>

        <div>
            <h2 className="text-sm font-bold text-slate-900 uppercase tracking-wider mb-3">Enrolled Roster by Department</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {teacherDepartments.map(department => {
                    const studentCount = dataSummary?.studentsByDepartment.find(item => item._id === department.id)?.active || 0;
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
                onClick={handlePrepareDownload}
                disabled={reportData.length === 0 || isLoadingReport}
                className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 transition-all active:scale-98 flex items-center justify-center gap-2 shadow-xs"
            >
                <DownloadIcon className="w-4 h-4" />
                {isLoadingReport ? 'Loading Report…' : 'Download Report'}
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
        {reportHasMore && (
            <button
                type="button"
                onClick={handleLoadMoreReportRows}
                disabled={isLoadingReport}
                className="w-full min-h-[42px] mt-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
                {isLoadingReport ? 'Loading records…' : 'Load next 100 students'}
            </button>
        )}
    </Card>
    <DownloadReportModal 
        isOpen={isDownloadModalOpen}
        onClose={() => setDownloadModalOpen(false)}
        data={dataForDownload}
        filenamePrefix={filenamePrefix}
    />
    </>
  );

  const renderManageStudents = () => (
    <Card>
      <div className="mb-4">
        <h2 className="text-base sm:text-lg font-bold text-slate-900">Manage Students</h2>
        <p className="text-xs text-slate-500 mt-1">Share each parent portal authentication code directly with that student's parent or guardian.</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5 p-4 border rounded-2xl bg-slate-50/70 border-slate-200">
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Department</label>
          <select
            value={manageDepartmentId}
            onChange={event => {
              setManageDepartmentId(event.target.value);
              setManageYear('');
              setManageDivision('');
            }}
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
          >
            <option value="">Choose Department</option>
            {teacherDepartments.map(department => <option key={department.id} value={department.id}>{department.name}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Year</label>
          <select
            value={manageYear}
            onChange={event => setManageYear(event.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
          >
            <option value="">All Years</option>
            {Object.values(StudentYear).map(year => <option key={year} value={year}>{year}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Division</label>
          <select
            value={manageDivision}
            onChange={event => setManageDivision(event.target.value)}
            className="w-full min-h-[44px] px-3 py-2 text-sm border border-slate-300 rounded-xl bg-white"
          >
            <option value="">All Divisions</option>
            {Object.values(StudentDivision).map(division => <option key={division} value={division}>{division}</option>)}
          </select>
        </div>
      </div>
      {manageStudentsError && (
        <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-700">
          {manageStudentsError}
        </p>
      )}
      <div className="overflow-x-auto rounded-xl border border-slate-200">
        <table className="min-w-full divide-y divide-slate-200">
          <thead className="bg-slate-900 text-white">
            <tr>
              <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300">Roll No.</th>
              <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300">Student</th>
              <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300">Year / Division</th>
              <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300">Parent Secure Authentication Code</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-slate-100">
            {managedStudents.map(student => (
              <tr key={student.id}>
                <td className="px-5 py-3 whitespace-nowrap text-xs font-mono font-semibold text-slate-700">{student.rollNumber}</td>
                <td className="px-5 py-3 whitespace-nowrap text-sm font-medium text-slate-900">{student.name}</td>
                <td className="px-5 py-3 whitespace-nowrap text-xs text-slate-600">{student.year} / {student.division}</td>
                <td className="px-5 py-3 whitespace-nowrap text-sm font-mono font-bold text-emerald-800">
                  {getParentPassword({
                    id: student.id,
                    name: student.name,
                    departmentId: student.departmentId,
                    rollNumber: student.rollNumber,
                  })}
                </td>
              </tr>
            ))}
            {!manageDepartmentId || !manageYear || !manageDivision ? (
              <tr><td colSpan={4} className="px-5 py-6 text-center text-sm text-slate-500">Choose a department, year, and division to view students.</td></tr>
            ) : !isLoadingManagedStudents && !manageStudentsError && managedStudents.length === 0 && (
              <tr><td colSpan={4} className="px-5 py-6 text-center text-sm text-slate-500">No students found for these filters.</td></tr>
            )}
            {isLoadingManagedStudents && managedStudents.length === 0 && (
              <tr><td colSpan={4} className="px-5 py-6 text-center text-sm text-slate-500">Loading student records…</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {hasMoreManagedStudents && (
        <button
          type="button"
          onClick={handleLoadMoreManagedStudents}
          disabled={isLoadingManagedStudents}
          className="w-full min-h-[42px] mt-3 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {isLoadingManagedStudents ? 'Loading records…' : 'Load next 100 students'}
        </button>
      )}
    </Card>
  );

  return (
    <div>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-800 mb-6">{activeView}</h1>
        {activeView === 'Dashboard' && renderDashboard()}
        {activeView === 'Manage Students' && renderManageStudents()}
        {activeView === 'View Reports' && renderReports()}
    </div>
  );
};

export default TeacherDashboard;