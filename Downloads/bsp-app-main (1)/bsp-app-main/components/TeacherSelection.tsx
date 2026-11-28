import React, { useState, useMemo, useEffect } from 'react';
import { Teacher, Student, AttendanceRecord, AttendanceStatus, Department, Notification, StudentYear, StudentDivision } from '../types';
import Card from './common/Card';
import { CheckCircleIcon, XCircleIcon } from './common/Icons';
import { MOCK_DEPARTMENTS } from '../constants';
import ConfirmationModal from './common/ConfirmationModal';
import { fetchDataPage } from '../utils/dataApi';

interface TeacherSelectionProps {
  teacher: Teacher;
  students: Student[];
  attendanceRecords: AttendanceRecord[];
  setAttendanceRecords: React.Dispatch<React.SetStateAction<AttendanceRecord[]>>;
  teacherDepartments: Department[];
  notifications: Notification[];
  setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>;
}

type StudentAttendance = {
    studentId: string;
    status: AttendanceStatus;
};

type StudentAttendanceStats = {
    studentId: string;
    total: number;
    present: number;
};

const TeacherSelection: React.FC<TeacherSelectionProps> = ({ teacher, students, attendanceRecords, setAttendanceRecords, teacherDepartments, notifications, setNotifications }) => {
    const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>('');
    const [selectedDate, setSelectedDate] = useState<string>(new Date().toISOString().split('T')[0]);
    const [isSubmitModalOpen, setSubmitModalOpen] = useState(false);
    const [selectedYear, setSelectedYear] = useState<StudentYear | ''>('');
    const [selectedStudents, setSelectedStudents] = useState<string[]>([]);
    const [submissionStatus, setSubmissionStatus] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
    const [classStudents, setClassStudents] = useState<Student[]>([]);
    const [classAttendanceRecords, setClassAttendanceRecords] = useState<AttendanceRecord[]>([]);
    const [classAttendanceStats, setClassAttendanceStats] = useState<Map<string, StudentAttendanceStats>>(new Map());
    const [studentCursor, setStudentCursor] = useState<string | null>(null);
    const [attendanceCursor, setAttendanceCursor] = useState<string | null>(null);
    const [statsCursor, setStatsCursor] = useState<string | null>(null);
    const [hasMoreStudents, setHasMoreStudents] = useState(false);
    const [isLoadingRoster, setIsLoadingRoster] = useState(false);
    
    const divisionsInClass = useMemo(() => {
        if (!selectedDepartmentId || !selectedYear) return [];
        return Object.values(StudentDivision);
    }, [selectedDepartmentId, selectedYear]);

    const [selectedDivision, setSelectedDivision] = useState<string>('');

    useEffect(() => {
        setSelectedDivision('');
    }, [selectedDepartmentId, selectedYear]);

    const studentsToDisplay = classStudents;

    useEffect(() => {
        let cancelled = false;
        if (!selectedDepartmentId || !selectedYear || !selectedDivision) {
            setClassStudents([]);
            setClassAttendanceRecords([]);
            setClassAttendanceStats(new Map());
            setAttendance([]);
            setStudentCursor(null);
            setAttendanceCursor(null);
            setStatsCursor(null);
            setHasMoreStudents(false);
            return;
        }

        const parameters = {
            departmentId: selectedDepartmentId,
            year: selectedYear,
            division: selectedDivision,
        };
        setClassStudents([]);
        setClassAttendanceRecords([]);
        setClassAttendanceStats(new Map());
        setAttendance([]);
        setSelectedStudents([]);
        setIsLoadingRoster(true);
        Promise.all([
            fetchDataPage<Student>('students', parameters),
            fetchDataPage<AttendanceRecord>('attendance', { ...parameters, date: selectedDate }),
            fetchDataPage<StudentAttendanceStats>('attendanceStats', parameters),
        ]).then(([studentPage, attendancePage, statsPage]) => {
            if (cancelled) return;
            if (studentPage) {
                setClassStudents(studentPage.items);
                setStudentCursor(studentPage.nextCursor);
                setHasMoreStudents(studentPage.hasMore);
            } else {
                setClassStudents(students.filter(student =>
                    student.departmentId === selectedDepartmentId &&
                    student.year === selectedYear &&
                    student.division === selectedDivision
                ));
                setStudentCursor(null);
                setHasMoreStudents(false);
            }
            if (attendancePage) {
                setClassAttendanceRecords(attendancePage.items);
                setAttendanceCursor(attendancePage.nextCursor);
            } else {
                setClassAttendanceRecords(attendanceRecords.filter(record =>
                    record.date === selectedDate &&
                    students.some(student =>
                        student.departmentId === selectedDepartmentId &&
                        student.year === selectedYear &&
                        student.division === selectedDivision &&
                        student.id === record.studentId
                    )
                ));
                setAttendanceCursor(null);
            }
            if (statsPage) {
                setClassAttendanceStats(new Map(statsPage.items.map(stat => [stat.studentId, stat])));
                setStatsCursor(statsPage.nextCursor);
            } else {
                setStatsCursor(null);
            }
            setIsLoadingRoster(false);
        }).catch(error => {
            if (cancelled) return;
            console.error('Unable to load attendance roster:', error);
            setIsLoadingRoster(false);
        });

        return () => {
            cancelled = true;
        };
    }, [selectedDepartmentId, selectedYear, selectedDivision, selectedDate]);

    const handleLoadMoreStudents = async () => {
        if (!studentCursor || isLoadingRoster) return;
        setIsLoadingRoster(true);
        const parameters = {
            departmentId: selectedDepartmentId,
            year: selectedYear,
            division: selectedDivision,
            cursor: studentCursor,
        };
        const [studentPage, attendancePage, statsPage] = await Promise.all([
            fetchDataPage<Student>('students', parameters),
            attendanceCursor
                ? fetchDataPage<AttendanceRecord>('attendance', {
                    departmentId: selectedDepartmentId,
                    year: selectedYear,
                    division: selectedDivision,
                    date: selectedDate,
                    cursor: attendanceCursor,
                  })
                : Promise.resolve(null),
            statsCursor
                  ? fetchDataPage<StudentAttendanceStats>('attendanceStats', { ...parameters, cursor: statsCursor })
                  : Promise.resolve(null),
        ]);
        if (studentPage) {
            setClassStudents(previous => [...previous, ...studentPage.items]);
            setStudentCursor(studentPage.nextCursor);
            setHasMoreStudents(studentPage.hasMore);
        }
        if (attendancePage) {
            setClassAttendanceRecords(previous => [...previous, ...attendancePage.items]);
            setAttendanceCursor(attendancePage.nextCursor);
        }
        if (statsPage) {
            setClassAttendanceStats(previous => {
                const next = new Map(previous);
                statsPage.items.forEach(stat => next.set(stat.studentId, stat));
                return next;
            });
            setStatsCursor(statsPage.nextCursor);
        }
        setIsLoadingRoster(false);
    };

    const [attendance, setAttendance] = useState<StudentAttendance[]>([]);
    
    useEffect(() => {
        const previousStatuses = new Map(attendance.map(record => [record.studentId, record.status]));
        setAttendance(studentsToDisplay.map(student => ({
            studentId: student.id,
            status: previousStatuses.get(student.id)
              || classAttendanceRecords.find(record => record.studentId === student.id && record.date === selectedDate)?.status
              || AttendanceStatus.Present,
        })));
        setSelectedStudents([]);
    }, [selectedDepartmentId, selectedDate, selectedDivision, selectedYear, studentsToDisplay, classAttendanceRecords]);


    const handleStatusChange = (studentId: string, status: AttendanceStatus) => {
        setAttendance(prev => prev.map(att => att.studentId === studentId ? { ...att, status } : att));
    };

    const markAll = (status: AttendanceStatus) => {
        setAttendance(prev => prev.map(att => ({ ...att, status })));
    };

    const handleBulkMark = (status: AttendanceStatus) => {
        setAttendance(prev => prev.map(att => selectedStudents.includes(att.studentId) ? { ...att, status } : att));
        setSelectedStudents([]);
    };

    const handleSelectStudent = (studentId: string) => {
        setSelectedStudents(prev => 
            prev.includes(studentId) 
                ? prev.filter(id => id !== studentId)
                : [...prev, studentId]
        );
    };

    const handleSelectAll = () => {
        if (selectedStudents.length === studentsToDisplay.length) {
            setSelectedStudents([]);
        } else {
            setSelectedStudents(studentsToDisplay.map(s => s.id));
        }
    };
    
    const handleSubmit = () => {
        setSubmissionStatus(null);
        if (studentsToDisplay.length === 0) {
            setSubmissionStatus({ message: "There are no students in this section to mark attendance for.", type: 'error' });
            setTimeout(() => setSubmissionStatus(null), 5000);
            return;
        }
        if (hasMoreStudents) {
            setSubmissionStatus({ message: 'Load all roster pages before submitting attendance for this class.', type: 'error' });
            setTimeout(() => setSubmissionStatus(null), 5000);
            return;
        }
        setSubmitModalOpen(true);
    };

    const confirmSubmit = () => {
        const newNotifications: Notification[] = [];
        const updatedRecords = [...attendanceRecords];
        
        attendance.forEach(({ studentId, status }) => {
            const recordIndex = updatedRecords.findIndex(r => r.studentId === studentId && r.date === selectedDate);
            const newRecord: AttendanceRecord = { id: `att-${studentId}-${selectedDate}`, studentId, date: selectedDate, status, markedByTeacherId: teacher.id };
            
            if (recordIndex > -1) updatedRecords[recordIndex] = newRecord;
            else updatedRecords.push(newRecord);

            const student = students.find(s => s.id === studentId);
            if (!student) return;

            const existingRecord = classAttendanceRecords.find(r => r.studentId === studentId && r.date === selectedDate);
            const stats = classAttendanceStats.get(studentId);
            const previousRecords = attendanceRecords.filter(r => r.studentId === studentId);
            const prevTotal = stats?.total ?? previousRecords.length;
            const prevPresent = stats?.present ?? previousRecords.filter(r => r.status === AttendanceStatus.Present).length;
            const prevPercentage = prevTotal > 0 ? (prevPresent / prevTotal) * 100 : 100;

            const currentTotal = prevTotal + (existingRecord ? 0 : 1);
            const currentPresent = prevPresent
                - (existingRecord?.status === AttendanceStatus.Present ? 1 : 0)
                + (status === AttendanceStatus.Present ? 1 : 0);
            const newPercentage = currentTotal > 0 ? (currentPresent / currentTotal) * 100 : 100;
            
            if (newPercentage < 75 && prevPercentage >= 75) {
                const todayStr = new Date().toISOString();
                const studentDepartment = MOCK_DEPARTMENTS.find(c => c.id === student.departmentId);

                newNotifications.push({ id: `notif-stu-${Date.now()}-${student.id}`, userId: student.id, message: `Your attendance has dropped to ${newPercentage.toFixed(1)}%. Please attend classes regularly.`, date: todayStr, read: false });
                if (studentDepartment?.teacherId) {
                    newNotifications.push({ id: `notif-tea-${Date.now()}-${studentDepartment.teacherId}`, userId: studentDepartment.teacherId, message: `Attendance for ${student.name} (${student.rollNumber}) has dropped to ${newPercentage.toFixed(1)}%.`, date: todayStr, read: false });
                }
            }
        });

        if (newNotifications.length > 0) setNotifications(prev => [...prev, ...newNotifications]);
        setAttendanceRecords(updatedRecords);
        setSubmissionStatus({ message: 'Attendance submitted successfully!', type: 'success' });
        setTimeout(() => setSubmissionStatus(null), 5000);
    };

    const selectedDeptName = useMemo(() => {
        return teacherDepartments.find(c => c.id === selectedDepartmentId)?.name || 'Department';
    }, [teacherDepartments, selectedDepartmentId]);

    const presentStudentsCount = useMemo(() => {
        return attendance.filter(a => a.status === AttendanceStatus.Present).length;
    }, [attendance]);

    const absentStudentsCount = useMemo(() => {
        return attendance.filter(a => a.status === AttendanceStatus.Absent).length;
    }, [attendance]);

    return (
        <div className="space-y-6">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-800">Mark Attendance</h1>
            
            {submissionStatus && (
                <div className={`p-4 mb-4 rounded-md text-sm ${submissionStatus.type === 'success' ? 'bg-green-100 text-green-800 border border-green-200' : 'bg-red-100 text-red-800 border border-red-200'}`}>
                    {submissionStatus.message}
                </div>
            )}
            
            <Card>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-2">
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Department</label>
                        <select 
                            value={selectedDepartmentId} 
                            onChange={e => setSelectedDepartmentId(e.target.value)} 
                            className="w-full min-h-[48px] px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs font-medium text-slate-800"
                        >
                           <option value="">Choose Department</option>
                           {teacherDepartments.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Year</label>
                        <select 
                            value={selectedYear} 
                            onChange={e => setSelectedYear(e.target.value as StudentYear)} 
                            className="w-full min-h-[48px] px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs font-medium text-slate-800"
                        >
                           <option value="">Choose Year</option>
                           {Object.values(StudentYear).map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </div>
                     <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Division</label>
                        <select 
                            value={selectedDivision} 
                            onChange={e => setSelectedDivision(e.target.value)} 
                            className="w-full min-h-[48px] px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs font-medium text-slate-800 disabled:opacity-50" 
                            disabled={divisionsInClass.length === 0}
                        >
                           <option value="">Choose Division</option>
                           {divisionsInClass.map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Date</label>
                        <input 
                            type="date" 
                            value={selectedDate} 
                            onChange={e => setSelectedDate(e.target.value)} 
                            className="w-full min-h-[48px] px-3.5 py-2.5 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500 shadow-xs font-medium text-slate-800" 
                        />
                    </div>
                </div>
            </Card>
            
            {selectedDepartmentId && selectedYear && selectedDivision && (
            <Card>
                <div className="flex flex-col sm:flex-row justify-between sm:items-center mb-4 gap-3">
                    <div className="flex items-center gap-2">
                        <h2 className="text-base sm:text-lg font-bold text-slate-900">Student Attendance Roster</h2>
                        <span className="text-xs font-mono bg-slate-100 text-slate-700 px-2 py-0.5 rounded-full border border-slate-200">
                            {studentsToDisplay.length} Students
                        </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {selectedStudents.length > 0 && (
                            <div className="flex items-center gap-2 border-r border-slate-200 pr-2 mr-2">
                                <span className="text-xs font-semibold text-slate-500">{selectedStudents.length} sel</span>
                                <button onClick={() => handleBulkMark(AttendanceStatus.Present)} className="min-h-[38px] px-3 py-1.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-colors">Mark Present</button>
                                <button onClick={() => handleBulkMark(AttendanceStatus.Absent)} className="min-h-[38px] px-3 py-1.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs font-bold hover:bg-rose-100 transition-colors">Mark Absent</button>
                            </div>
                        )}
                        <button onClick={() => markAll(AttendanceStatus.Present)} className="min-h-[38px] px-3 py-1.5 bg-emerald-100/70 text-emerald-800 hover:bg-emerald-100 border border-emerald-200 rounded-xl text-xs font-bold transition-colors">All Present</button>
                        <button onClick={() => markAll(AttendanceStatus.Absent)} className="min-h-[38px] px-3 py-1.5 bg-rose-100/70 text-rose-800 hover:bg-rose-100 border border-rose-200 rounded-xl text-xs font-bold transition-colors">All Absent</button>
                    </div>
                </div>
                {hasMoreStudents && (
                    <button
                        type="button"
                        onClick={handleLoadMoreStudents}
                        disabled={isLoadingRoster}
                        className="mb-3 w-full min-h-[40px] rounded-xl border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                        {isLoadingRoster ? 'Loading roster…' : 'Load next 100 students'}
                    </button>
                )}
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-900 text-white">
                            <tr>
                                <th className="px-4 py-3 text-left text-xs font-semibold uppercase">
                                    <input 
                                        type="checkbox"
                                        className="w-4 h-4 text-emerald-600 rounded border-slate-700 focus:ring-emerald-500"
                                        onChange={handleSelectAll}
                                        checked={studentsToDisplay.length > 0 && selectedStudents.length === studentsToDisplay.length}
                                        aria-label="Select all students"
                                    />
                                </th>
                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300">Roll No.</th>
                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300">Name & Contact</th>
                                <th className="px-5 py-3 text-center text-xs font-semibold uppercase tracking-wider text-slate-300">Status</th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                            {studentsToDisplay.map(student => {
                                const currentStatus = attendance.find(a => a.studentId === student.id)?.status;
                                return (
                                    <tr key={student.id} className={selectedStudents.includes(student.id) ? 'bg-emerald-50/40' : 'hover:bg-slate-50/70 transition-colors'}>
                                        <td className="px-4 py-3.5 whitespace-nowrap">
                                            <input 
                                                type="checkbox"
                                                className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                                                onChange={() => handleSelectStudent(student.id)}
                                                checked={selectedStudents.includes(student.id)}
                                                aria-label={`Select ${student.name}`}
                                            />
                                        </td>
                                        <td className="px-5 py-3.5 whitespace-nowrap text-xs font-mono font-bold text-slate-700">{student.rollNumber}</td>
                                        <td className="px-5 py-3.5 whitespace-nowrap">
                                            <div className="text-xs sm:text-sm font-bold text-slate-900">{student.name}</div>
                                            <div className="text-[11px] font-mono text-slate-500">{student.mobile}</div>
                                        </td>
                                        <td className="px-5 py-3.5 whitespace-nowrap text-center">
                                            <div className="inline-flex items-center gap-2">
                                                <button 
                                                    onClick={() => handleStatusChange(student.id, AttendanceStatus.Present)}
                                                    className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 active:scale-95 ${
                                                        currentStatus === AttendanceStatus.Present 
                                                            ? 'bg-emerald-600 text-white shadow-xs' 
                                                            : 'bg-slate-100 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700'
                                                    }`}
                                                >
                                                    <CheckCircleIcon className="w-4 h-4" />
                                                    <span>Present</span>
                                                </button>
                                                <button 
                                                    onClick={() => handleStatusChange(student.id, AttendanceStatus.Absent)}
                                                    className={`min-h-[36px] px-3 py-1 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 active:scale-95 ${
                                                        currentStatus === AttendanceStatus.Absent 
                                                            ? 'bg-rose-600 text-white shadow-xs' 
                                                            : 'bg-slate-100 text-slate-500 hover:bg-rose-50 hover:text-rose-700'
                                                    }`}
                                                >
                                                    <XCircleIcon className="w-4 h-4" />
                                                    <span>Absent</span>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                     {studentsToDisplay.length === 0 && <p className="text-center text-slate-500 py-6 text-xs sm:text-sm">No students found for this selection.</p>}
                </div>
                 <div className="mt-5 flex justify-end mb-16 lg:mb-0">
                    <button 
                        onClick={handleSubmit} 
                        className="min-h-[48px] px-6 py-2.5 rounded-xl shadow-sm text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 transition-all active:scale-98"
                    >
                        Submit Attendance
                    </button>
                </div>
            </Card>
            )}

            <ConfirmationModal
                isOpen={isSubmitModalOpen}
                onClose={() => setSubmitModalOpen(false)}
                onConfirm={confirmSubmit}
                title="Confirm Attendance Submission"
                confirmButtonText="Confirm & Submit Attendance"
                confirmButtonColor="slate"
            >
                <div className="space-y-4">
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                        Are you sure you want to submit this attendance roster? The records will be permanently saved and verified for academic audit.
                    </p>

                    {/* Attendance Roster Summary Details */}
                    <div className="bg-slate-50/90 rounded-xl p-3.5 border border-slate-200 space-y-2">
                        <div className="flex items-center justify-between text-xs border-b border-slate-200/70 pb-1.5">
                            <span className="text-slate-500 font-medium">Department</span>
                            <span className="font-bold text-slate-800 text-right">{selectedDeptName}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs border-b border-slate-200/70 pb-1.5">
                            <span className="text-slate-500 font-medium">Class & Division</span>
                            <span className="font-bold text-slate-800">{selectedYear} • Division {selectedDivision}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs border-b border-slate-200/70 pb-1.5">
                            <span className="text-slate-500 font-medium">Session Date</span>
                            <span className="font-mono font-bold text-slate-800">{selectedDate}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                            <div className="bg-white p-2 rounded-lg border border-slate-200 shadow-2xs">
                                <div className="text-[10px] uppercase font-semibold text-slate-500">Total</div>
                                <div className="text-sm sm:text-base font-mono font-bold text-slate-900">{studentsToDisplay.length}</div>
                            </div>
                            <div className="bg-emerald-50/70 p-2 rounded-lg border border-emerald-200/80 shadow-2xs">
                                <div className="text-[10px] uppercase font-semibold text-emerald-700">Present</div>
                                <div className="text-sm sm:text-base font-mono font-bold text-emerald-700">{presentStudentsCount}</div>
                            </div>
                            <div className="bg-rose-50/70 p-2 rounded-lg border border-rose-200/80 shadow-2xs">
                                <div className="text-[10px] uppercase font-semibold text-rose-700">Absent</div>
                                <div className="text-sm sm:text-base font-mono font-bold text-rose-700">{absentStudentsCount}</div>
                            </div>
                        </div>
                    </div>

                    <div className="text-[11px] text-slate-600 flex items-start gap-2 bg-amber-50/90 text-amber-900 border border-amber-200/80 p-2.5 rounded-xl">
                        <span className="text-xs">⚠️</span>
                        <span>Students whose overall attendance drops below 75% will automatically receive an official academic warning notification.</span>
                    </div>
                </div>
            </ConfirmationModal>
        </div>
    );
};

export default TeacherSelection;