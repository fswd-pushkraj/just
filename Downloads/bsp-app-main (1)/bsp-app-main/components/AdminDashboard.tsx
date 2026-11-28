import React, { useState, useEffect, useMemo } from 'react';
import { Student, Teacher, AttendanceRecord, UserRole, StudentYear, StudentDivision, AttendanceStatus, Notification, Department } from '../types';
import Card from './common/Card';
import { PlusIcon, TrashIcon, UploadIcon, DownloadIcon } from './common/Icons';
import { MOCK_DEPARTMENTS } from '../constants';
import ConfirmationModal from './common/ConfirmationModal';
import BulkImportModal from './common/BulkImportModal';
import DownloadReportModal from './common/DownloadReportModal';
import StudentPromotionModal from './common/StudentPromotionModal';
import SecurityCenter from './SecurityCenter';
import { PieChart, Pie, Cell, Tooltip, Legend, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';

let currentDepartments: Department[] = MOCK_DEPARTMENTS;
export const getAdminDepartments = (): Department[] => currentDepartments;

interface AdminDashboardProps {
  students: Student[];
  teachers: Teacher[];
  attendanceRecords: AttendanceRecord[];
  activeView: string;
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  setTeachers: React.Dispatch<React.SetStateAction<Teacher[]>>;
  notifications: Notification[];
  setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>;
  departments?: Department[];
}

const UserForm: React.FC<{
    userType: 'Student' | 'Teacher';
    onSave: (user: Student | Teacher) => void;
    onCancel: () => void;
    existingUser?: Student | Teacher;
    allStudents: Student[];
    allTeachers: Teacher[];
}> = ({ userType, onSave, onCancel, existingUser, allStudents, allTeachers }) => {
    const isEditing = !!existingUser;
    
    const [name, setName] = useState('');
    const [mobile, setMobile] = useState('');
    const [rollNumber, setRollNumber] = useState('');
    const [departmentId, setDepartmentId] = useState('');
    const [year, setYear] = useState<StudentYear | ''>('');
    const [division, setDivision] = useState<StudentDivision | ''>('');
    const [departmentIds, setDepartmentIds] = useState<string[]>([]);
    const [assignedYears, setAssignedYears] = useState<StudentYear[]>([]);
    const [errors, setErrors] = useState<{ [key: string]: string }>({});

    useEffect(() => {
        if (existingUser) {
            setName(existingUser.name);
            setMobile(existingUser.mobile);
            if (existingUser.role === UserRole.Student) {
                setRollNumber(existingUser.rollNumber);
                setDepartmentId(existingUser.departmentId);
                setYear(existingUser.year);
                setDivision(existingUser.division);
            }
            if (existingUser.role === UserRole.Teacher) {
                setDepartmentIds(existingUser.departments || []);
                setAssignedYears(existingUser.assignedYears || []);
            }
        }
    }, [existingUser]);

    const validate = () => {
        const newErrors: { [key: string]: string } = {};
        if (!name.trim()) newErrors.name = 'Name is required.';
        if (!mobile.trim()) newErrors.mobile = 'Mobile number is required.';
        else if (!/^\d{10}$/.test(mobile)) newErrors.mobile = 'Mobile number must be 10 digits.';

        const allUsers = [...allStudents, ...allTeachers];
        if (allUsers.some(u => u.mobile === mobile && u.id !== existingUser?.id)) {
            newErrors.mobile = 'This mobile number is already in use.';
        }

        if (userType === 'Student') {
            if (!rollNumber.trim()) newErrors.rollNumber = 'Roll number is required.';
            if (allStudents.some(s => s.rollNumber === rollNumber && s.id !== existingUser?.id)) {
                newErrors.rollNumber = 'This roll number is already in use.';
            }
            if (!departmentId) newErrors.departmentId = 'Department is required.';
            if (!year) newErrors.year = 'Year is required.';
            if (!division) newErrors.division = 'Division is required.';
        } else {
            if (departmentIds.length === 0) newErrors.departmentIds = 'At least one department must be selected.';
            if (assignedYears.length === 0) newErrors.assignedYears = 'At least one year must be assigned.';
        }
        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!validate()) return;

        const id = existingUser ? existingUser.id : `${userType.toLowerCase()}-${Date.now()}`;
        if (userType === 'Student') {
            const student: Student = { id, name, mobile, rollNumber, departmentId, role: UserRole.Student, year: year as StudentYear, division: division as StudentDivision };
            onSave(student);
        } else {
            const teacherCode = existingUser ? (existingUser as Teacher).teacherCode : Math.floor(1000 + Math.random() * 9000).toString();
            const teacher: Teacher = { id, name, mobile, role: UserRole.Teacher, departments: departmentIds, teacherCode, assignedYears };
            onSave(teacher);
        }
    };
    
    const ErrorMessage: React.FC<{ message?: string }> = ({ message }) => message ? <p className="text-red-600 text-xs mt-1">{message}</p> : null;

    return (
        <Card className="mb-6 border border-slate-200">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
                <span className="text-lg">{isEditing ? '✏️' : '➕'}</span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">{isEditing ? `Edit ${userType}` : `Enroll New ${userType}`}</h3>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Full Name</label>
                    <input 
                        type="text" 
                        value={name} 
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.currentTarget.value)} 
                        className={`w-full min-h-[44px] px-3.5 py-2 text-xs sm:text-sm border ${errors.name ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-300'} rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none`} 
                        placeholder="e.g. Rahul Sharma"
                    />
                    <ErrorMessage message={errors.name} />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Mobile Number (10 Digits)</label>
                    <input 
                        type="tel" 
                        value={mobile} 
                        onChange={(e: React.ChangeEvent<HTMLInputElement>) => setMobile(e.currentTarget.value)} 
                        className={`w-full min-h-[44px] px-3.5 py-2 text-xs sm:text-sm border ${errors.mobile ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-300'} rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none`} 
                        placeholder="9876543210"
                    />
                    <ErrorMessage message={errors.mobile} />
                </div>

                {userType === 'Teacher' && (
                     <>
                        {isEditing && existingUser && (
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Faculty Code</label>
                                <input type="text" value={(existingUser as Teacher).teacherCode} readOnly className="w-full min-h-[44px] px-3.5 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl bg-slate-100 font-mono text-slate-600 cursor-not-allowed" />
                            </div>
                        )}
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Departments</label>
                            <select 
                                multiple 
                                value={departmentIds} 
                                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setDepartmentIds(Array.from(e.currentTarget.selectedOptions, (option: HTMLOptionElement) => option.value))} 
                                className={`w-full p-2.5 border ${errors.departmentIds ? 'border-rose-500' : 'border-slate-300'} rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none h-32 text-xs sm:text-sm`}
                            >
                                {getAdminDepartments().map(c => <option key={c.id} value={c.id} className="p-1">{c.name}</option>)}
                            </select>
                            <p className="text-[11px] text-slate-500 mt-1">Hold Ctrl / Cmd to select multiple departments.</p>
                            <ErrorMessage message={errors.departmentIds} />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Assigned Years</label>
                            <select 
                                multiple 
                                value={assignedYears} 
                                onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setAssignedYears(Array.from(e.currentTarget.selectedOptions, (option: HTMLOptionElement) => option.value as StudentYear))} 
                                className={`w-full p-2.5 border ${errors.assignedYears ? 'border-rose-500' : 'border-slate-300'} rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none h-24 text-xs sm:text-sm`}
                            >
                                {Object.values(StudentYear).map(y => <option key={y} value={y} className="p-1">{y}</option>)}
                            </select>
                            <p className="text-[11px] text-slate-500 mt-1">Hold Ctrl / Cmd to select multiple years.</p>
                            <ErrorMessage message={errors.assignedYears} />
                        </div>
                    </>
                )}

                {userType === 'Student' && (
                    <>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Roll Number</label>
                            <input 
                                type="text" 
                                value={rollNumber} 
                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRollNumber(e.currentTarget.value)} 
                                className={`w-full min-h-[44px] px-3.5 py-2 text-xs sm:text-sm border ${errors.rollNumber ? 'border-rose-500 ring-1 ring-rose-500' : 'border-slate-300'} rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none font-mono`} 
                                placeholder="CO-FY-A-01"
                            />
                            <ErrorMessage message={errors.rollNumber} />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Department</label>
                                <select 
                                    value={departmentId} 
                                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setDepartmentId(e.currentTarget.value)} 
                                    className={`w-full min-h-[44px] px-3 py-2 border ${errors.departmentId ? 'border-rose-500' : 'border-slate-300'} rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none text-xs sm:text-sm bg-white`}
                                >
                                    <option value="" disabled>Choose Department</option>
                                    {getAdminDepartments().map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                                </select>
                                <ErrorMessage message={errors.departmentId} />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Year</label>
                                <select 
                                    value={year} 
                                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setYear(e.currentTarget.value as StudentYear)} 
                                    className={`w-full min-h-[44px] px-3 py-2 border ${errors.year ? 'border-rose-500' : 'border-slate-300'} rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none text-xs sm:text-sm bg-white`}
                                >
                                    <option value="" disabled>Choose Year</option>
                                    {Object.values(StudentYear).map(y => <option key={y} value={y}>{y}</option>)}
                                </select>
                                <ErrorMessage message={errors.year} />
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">Division</label>
                                <select 
                                    value={division} 
                                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setDivision(e.currentTarget.value as StudentDivision)} 
                                    className={`w-full min-h-[44px] px-3 py-2 border ${errors.division ? 'border-rose-500' : 'border-slate-300'} rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none text-xs sm:text-sm bg-white`}
                                >
                                    <option value="" disabled>Choose Division</option>
                                    {Object.values(StudentDivision).map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                                <ErrorMessage message={errors.division} />
                            </div>
                        </div>
                    </>
                )}
                <div className="flex justify-end gap-2.5 pt-2">
                    <button 
                        type="button" 
                        onClick={onCancel} 
                        className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-xl shadow-2xs text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 transition-colors"
                    >
                        Cancel
                    </button>
                    <button 
                        type="submit" 
                        className="min-h-[44px] px-5 py-2 rounded-xl shadow-xs text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 transition-all active:scale-98"
                    >
                        {isEditing ? 'Save Changes' : `Enroll ${userType}`}
                    </button>
                </div>
            </form>
        </Card>
    );
};

type SortableKeys = keyof Student | keyof Teacher | 'attendancePercentage';
type SortConfig = { key: SortableKeys; direction: 'asc' | 'desc' } | null;

const UserManagement: React.FC<{ 
    users: (Student | Teacher)[], 
    setUsers: any, 
    userType: 'Student' | 'Teacher',
    attendanceRecords?: AttendanceRecord[],
    allStudents: Student[],
    allTeachers: Teacher[],
    setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>;
}> = ({ users, setUsers, userType, attendanceRecords, allStudents, allTeachers, setNotifications }) => {
    const [showAddForm, setShowAddForm] = useState(false);
    const [editingUser, setEditingUser] = useState<Student | Teacher | null>(null);
    const [isDeleteModalOpen, setDeleteModalOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState<string | null>(null);
    const [isImportModalOpen, setImportModalOpen] = useState(false);
    const [isPromotionModalOpen, setPromotionModalOpen] = useState(false);
    const [promotionSuccessToast, setPromotionSuccessToast] = useState('');
    const [filterEnrollmentStatus, setFilterEnrollmentStatus] = useState<'all' | 'active' | 'graduated'>('all');
    
    const [searchQuery, setSearchQuery] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [filterYear, setFilterYear] = useState('');
    const [filterDivision, setFilterDivision] = useState('');
    const [sortConfig, setSortConfig] = useState<SortConfig>(null);

    const handleConfirmPromotion = () => {
        const currentYearNum = new Date().getFullYear();
        const gradCohort = `${currentYearNum - 1}-${currentYearNum.toString().slice(-2)}`;
        
        let fyCount = 0;
        let syCount = 0;
        let tyCount = 0;

        setUsers((prevUsers: (Student | Teacher)[]) => {
            return prevUsers.map(u => {
                if (u.role !== UserRole.Student) return u;
                const student = u as Student;
                if (student.isGraduated) return student;

                if (student.year === StudentYear.TY) {
                    tyCount++;
                    return {
                        ...student,
                        isGraduated: true,
                        graduationYear: gradCohort,
                    };
                } else if (student.year === StudentYear.SY) {
                    syCount++;
                    return {
                        ...student,
                        year: StudentYear.TY,
                    };
                } else if (student.year === StudentYear.FY) {
                    fyCount++;
                    return {
                        ...student,
                        year: StudentYear.SY,
                    };
                }
                return student;
            });
        });

        const totalPromoted = fyCount + syCount + tyCount;
        const todayStr = new Date().toISOString();
        
        // Broadcast notification for executive audit
        const promotionNotification: Notification = {
            id: `notif-prom-${Date.now()}`,
            userId: 'admin',
            message: `Academic Year Upgrade executed: ${fyCount} students advanced FY ➔ SY, ${syCount} advanced SY ➔ TY, and ${tyCount} graduated. Total: ${totalPromoted} student records updated.`,
            date: todayStr,
            read: false,
        };
        setNotifications(prev => [promotionNotification, ...prev]);

        setPromotionModalOpen(false);
        setPromotionSuccessToast(`Academic Year Upgrade executed successfully! ${totalPromoted} students updated across all departments.`);
        setTimeout(() => {
            setPromotionSuccessToast('');
        }, 6000);
    };

    const handleRemoveClick = (userId: string) => {
        setUserToDelete(userId);
        setDeleteModalOpen(true);
    };

    const confirmRemoveUser = () => {
        if (userToDelete) {
            const userToRemove = users.find(user => user.id === userToDelete);
            
            setUsers((prevUsers: (Student | Teacher)[]) => prevUsers.filter(user => user.id !== userToDelete));
            setUserToDelete(null);

            if (!userToRemove) return;

            const todayStr = new Date().toISOString();
            const newNotifications: Notification[] = [];

            if (userToRemove.role === UserRole.Student) {
                const student = userToRemove as Student;
                const department = getAdminDepartments().find(d => d.id === student.departmentId);
                if (department && department.teacherId) {
                    const hodNotification: Notification = {
                        id: `notif-stu-rem-hod-${student.id}-${Date.now()}`,
                        userId: department.teacherId,
                        message: `Student '${student.name}' (${student.rollNumber}) has been removed from your department (${department.name} ${student.year}-${student.division}).`,
                        date: todayStr,
                        read: false,
                    };
                    newNotifications.push(hodNotification);
                }
            } else if (userToRemove.role === UserRole.Teacher) {
                const teacher = userToRemove as Teacher;
                teacher.departments.forEach(deptId => {
                    const department = getAdminDepartments().find(d => d.id === deptId);
                    const studentsInDept = allStudents.filter(s => s.departmentId === deptId);
                    studentsInDept.forEach(student => {
                        const studentNotification: Notification = {
                            id: `notif-tea-rem-stu-${student.id}-${teacher.id}-${deptId}-${Date.now()}`,
                            userId: student.id,
                            message: `Teacher ${teacher.name} has been removed from your department (${department?.name}).`,
                            date: todayStr,
                            read: false,
                        };
                        newNotifications.push(studentNotification);
                    });
                });
            }
            
            if (newNotifications.length > 0) {
                setNotifications(prev => [...prev, ...newNotifications]);
            }
        }
    };

    const handleAddUser = (newUser: Student | Teacher) => {
        setUsers((prevUsers: (Student | Teacher)[]) => [...prevUsers, newUser]);
        setShowAddForm(false);
    
        const todayStr = new Date().toISOString();
    
        const welcomeNotification: Notification = {
            id: `notif-add-${newUser.id}-${Date.now()}`,
            userId: newUser.id,
            message: `Welcome! You have been added to the AMS Portal as a ${newUser.role}.`,
            date: todayStr,
            read: false,
        };
        
        const newNotifications: Notification[] = [welcomeNotification];
    
        if (newUser.role === UserRole.Student) {
            const student = newUser as Student;
            const department = getAdminDepartments().find(d => d.id === student.departmentId);
            if (department && department.teacherId) {
                const hodNotification: Notification = {
                    id: `notif-stu-add-hod-${student.id}-${Date.now()}`,
                    userId: department.teacherId,
                    message: `New student '${student.name}' (${student.rollNumber}) has been added to your department (${department.name} ${student.year}-${student.division}).`,
                    date: todayStr,
                    read: false,
                };
                newNotifications.push(hodNotification);
            }
        } else if (newUser.role === UserRole.Teacher) {
            const teacher = newUser as Teacher;
            teacher.departments.forEach(deptId => {
                const department = getAdminDepartments().find(d => d.id === deptId);
                const studentsInDept = allStudents.filter(s => s.departmentId === deptId);
                studentsInDept.forEach(student => {
                    const studentNotification: Notification = {
                        id: `notif-tea-add-stu-${student.id}-${teacher.id}-${deptId}-${Date.now()}`,
                        userId: student.id,
                        message: `A new teacher, ${teacher.name}, has been assigned to your department (${department?.name}).`,
                        date: todayStr,
                        read: false,
                    };
                    newNotifications.push(studentNotification);
                });
            });
        }
    
        setNotifications(prev => [...prev, ...newNotifications]);
    };

    const handleImportStudents = (newStudents: Student[]) => {
        setUsers((prevUsers: (Student | Teacher)[]) => [...prevUsers, ...newStudents]);
        
        const todayStr = new Date().toISOString();
        const newNotifications: Notification[] = [];
        const departmentHodMap = new Map<string, string>();
        getAdminDepartments().forEach(d => { if(d.teacherId) departmentHodMap.set(d.id, d.teacherId) });
    
        newStudents.forEach(student => {
            newNotifications.push({
                id: `notif-add-${student.id}-${Date.now()}`,
                userId: student.id,
                message: `Welcome! You have been added to the AMS Portal as a ${student.role}.`,
                date: todayStr,
                read: false,
            });
    
            const hodId = departmentHodMap.get(student.departmentId);
            const department = getAdminDepartments().find(d => d.id === student.departmentId);
            if (hodId && department) {
                newNotifications.push({
                    id: `notif-stu-add-hod-${student.id}-${Date.now()}`,
                    userId: hodId,
                    message: `New student '${student.name}' (${student.rollNumber}) has been added to your department (${department.name} ${student.year}-${student.division}).`,
                    date: todayStr,
                    read: false,
                });
            }
        });
    
        if (newNotifications.length > 0) {
            setNotifications(prev => [...prev, ...newNotifications]);
        }
    };

    const handleUpdateUser = (updatedUser: Student | Teacher) => {
        setUsers((prevUsers: (Student | Teacher)[]) => 
            prevUsers.map(user => user.id === updatedUser.id ? updatedUser : user)
        );
        setEditingUser(null);
    };

    const handleEditClick = (user: Student | Teacher) => {
        setShowAddForm(false);
        setEditingUser(user);
    };

    const requestSort = (key: SortableKeys) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
        setSortConfig({ key, direction });
    };
    
    const sortedAndFilteredUsers = useMemo(() => {
        let filteredUsers = users.filter(user => {
            const searchMatch = user.name.toLowerCase().includes(searchQuery.toLowerCase()) || user.mobile.includes(searchQuery);
            if (!searchMatch) return false;
            if (filterDepartment) {
                if (user.role === UserRole.Student) {
                    if ((user as Student).departmentId !== filterDepartment) return false;
                }
                if (user.role === UserRole.Teacher) {
                    if (!(user as Teacher).departments?.includes(filterDepartment)) return false;
                }
            }
            if (user.role === UserRole.Student) {
                const student = user as Student;
                if (filterEnrollmentStatus === 'active' && student.isGraduated) return false;
                if (filterEnrollmentStatus === 'graduated' && !student.isGraduated) return false;
                if (filterYear && student.year !== filterYear) return false;
                if (filterDivision && student.division !== filterDivision) return false;
            }
            return true;
        });
        
        const usersWithAttendance = filteredUsers.map(user => {
             let percentage = 0, totalCount = 0;
             if (user.role === UserRole.Student && attendanceRecords) {
                 const studentRecords = attendanceRecords.filter(r => r.studentId === user.id);
                 totalCount = studentRecords.length;
                 if (totalCount > 0) percentage = (studentRecords.filter(r => r.status === AttendanceStatus.Present).length / totalCount) * 100;
             }
             return { ...user, attendancePercentage: percentage, hasRecords: totalCount > 0 };
        });

        if (sortConfig !== null) {
            usersWithAttendance.sort((a, b) => {
                const aValue = a[sortConfig.key as keyof typeof a], bValue = b[sortConfig.key as keyof typeof b];
                if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }
        return usersWithAttendance;
    }, [users, searchQuery, filterDepartment, filterYear, filterDivision, filterEnrollmentStatus, sortConfig, attendanceRecords]);

    const resetFilters = () => {
        setSearchQuery('');
        setFilterDepartment('');
        setFilterYear('');
        setFilterDivision('');
        setFilterEnrollmentStatus('all');
        setSortConfig(null);
    };
    
    const getSortIndicator = (key: string) => {
        if (!sortConfig || sortConfig.key !== key) return null;
        return sortConfig.direction === 'asc' ? ' ▲' : ' ▼';
    };

    return (
        <Card>
            <div className="flex flex-col sm:flex-row justify-between sm:items-center mb-4 gap-4">
                <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900">Manage {userType}s</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                        {userType === 'Student' 
                            ? 'Enrollment records, academic cohort status, and annual progression.' 
                            : 'Faculty directory, department assignments, and teaching responsibilities.'}
                    </p>
                </div>
                 <div className="flex flex-wrap items-center gap-2">
                    {userType === 'Student' && !showAddForm && !editingUser && (
                        <>
                            <button 
                                onClick={() => setPromotionModalOpen(true)} 
                                className="min-h-[44px] px-4 py-2 border border-emerald-600/30 rounded-xl shadow-xs text-xs sm:text-sm font-bold text-white bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 transition-all active:scale-98 flex items-center justify-center gap-1.5"
                                title="Promote all students to next academic year (FY ➔ SY, SY ➔ TY, TY ➔ Graduated)"
                            >
                                <span className="text-base">🎓</span>
                                <span>Upgrade Students (Next Year)</span>
                            </button>
                            <button 
                                onClick={() => setImportModalOpen(true)} 
                                className="min-h-[44px] px-4 py-2 border border-slate-300 rounded-xl shadow-2xs text-xs sm:text-sm font-bold text-slate-700 bg-white hover:bg-slate-50 transition-all active:scale-98 flex items-center justify-center gap-2"
                            >
                                <UploadIcon className="w-4 h-4 text-emerald-600" />
                                <span>Import Students</span>
                            </button>
                        </>
                    )}
                    {!showAddForm && !editingUser && (
                        <button 
                            onClick={() => { setShowAddForm(true); setEditingUser(null); }} 
                            className="min-h-[44px] px-4 py-2 rounded-xl shadow-xs text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 transition-all active:scale-98 flex items-center justify-center gap-2"
                        >
                            <PlusIcon className="w-4 h-4" />
                            <span>Add New {userType}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Success toast after academic upgrade */}
            {promotionSuccessToast && (
                <div className="mb-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start justify-between shadow-xs">
                    <div className="flex items-center gap-3">
                        <span className="text-xl">✅</span>
                        <div>
                            <p className="font-bold text-xs sm:text-sm">Upgrade Complete</p>
                            <p className="text-xs text-emerald-700">{promotionSuccessToast}</p>
                        </div>
                    </div>
                    <button 
                        onClick={() => setPromotionSuccessToast('')}
                        className="text-emerald-700 hover:text-emerald-900 font-bold text-sm ml-3 p-1"
                        aria-label="Dismiss message"
                    >
                        ✕
                    </button>
                </div>
            )}
            
            {showAddForm && <UserForm userType={userType} onSave={handleAddUser} onCancel={() => setShowAddForm(false)} allStudents={allStudents} allTeachers={allTeachers} />}
            {editingUser && <UserForm userType={userType} existingUser={editingUser} onSave={handleUpdateUser} onCancel={() => setEditingUser(null)} allStudents={allStudents} allTeachers={allTeachers} />}

            <div className="my-5 p-4 border rounded-2xl bg-slate-50/70 border-slate-200">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                     <div className="sm:col-span-2 lg:col-span-4">
                        <label htmlFor="user-search" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Search</label>
                        <input 
                            id="user-search" 
                            type="text" 
                            value={searchQuery} 
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.currentTarget.value)} 
                            placeholder={`By name or mobile...`} 
                            className="w-full min-h-[44px] px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium" 
                        />
                    </div>
                    <div>
                        <label htmlFor="dept-filter" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Department</label>
                        <select 
                            id="dept-filter" 
                            value={filterDepartment} 
                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterDepartment(e.currentTarget.value)} 
                            className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                        >
                            <option value="">All Departments</option>
                            {getAdminDepartments().map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                     {userType === 'Student' && (
                        <>
                            <div>
                                <label htmlFor="enrollment-filter" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Enrollment Status</label>
                                <select 
                                    id="enrollment-filter" 
                                    value={filterEnrollmentStatus} 
                                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterEnrollmentStatus(e.currentTarget.value as any)} 
                                    className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                                >
                                    <option value="all">All (Active & Graduated)</option>
                                    <option value="active">Active Enrolled (FY, SY, TY)</option>
                                    <option value="graduated">🎓 Graduated Alumni</option>
                                </select>
                            </div>
                            <div>
                                <label htmlFor="year-filter" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Year</label>
                                <select 
                                    id="year-filter" 
                                    value={filterYear} 
                                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterYear(e.currentTarget.value)} 
                                    className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                                >
                                    <option value="">All Years</option>
                                    {Object.values(StudentYear).map(y => <option key={y} value={y}>{y}</option>)}
                                </select>
                            </div>
                             <div>
                                <label htmlFor="div-filter" className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Division</label>
                                <select 
                                    id="div-filter" 
                                    value={filterDivision} 
                                    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterDivision(e.currentTarget.value)} 
                                    className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none bg-white font-medium"
                                >
                                    <option value="">All Divisions</option>
                                    {Object.values(StudentDivision).map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                        </>
                    )}
                </div>
                 <div className="mt-3.5 pt-2.5 border-t border-slate-200/70 flex items-center justify-between">
                    <button onClick={resetFilters} className="text-xs font-semibold text-slate-600 hover:text-emerald-700 transition-colors">Clear Filters</button>
                    {userType === 'Student' && (
                        <div className="flex items-center gap-3 text-[11px] font-mono text-slate-500">
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                                Active: {allStudents.filter(s => !s.isGraduated).length}
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                                <span className="w-2 h-2 rounded-full bg-slate-400"></span>
                                Graduated: {allStudents.filter(s => s.isGraduated).length}
                            </span>
                        </div>
                    )}
                </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-900 text-white">
                        <tr>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase"><button onClick={() => requestSort('name')} className="w-full text-left font-medium">Name{getSortIndicator('name')}</button></th>
                            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase"><button onClick={() => requestSort('mobile')} className="w-full text-left font-medium">Mobile No.{getSortIndicator('mobile')}</button></th>
                            {userType === 'Teacher' && <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase"><button onClick={() => requestSort('teacherCode')} className="w-full text-left font-medium">Teacher Code{getSortIndicator('teacherCode')}</button></th>}
                            {userType === 'Teacher' && <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Departments</th>}
                            {userType === 'Teacher' && <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Assigned Years</th>}

                            {userType === 'Student' && <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase"><button onClick={() => requestSort('rollNumber')} className="w-full text-left font-medium">Roll No.{getSortIndicator('rollNumber')}</button></th>}
                            {userType === 'Student' && <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase"><button onClick={() => requestSort('year')} className="w-full text-left font-medium">Academic Status{getSortIndicator('year')}</button></th>}
                            {userType === 'Student' && <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase"><button onClick={() => requestSort('division')} className="w-full text-left font-medium">Division{getSortIndicator('division')}</button></th>}
                            {userType === 'Student' && <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase"><button onClick={() => requestSort('attendancePercentage')} className="w-full text-left font-medium">Attendance (%){getSortIndicator('attendancePercentage')}</button></th>}
                            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-slate-200">
                        {sortedAndFilteredUsers.length > 0 ? (
                            sortedAndFilteredUsers.map(user => (
                                    <tr key={user.id} className="hover:bg-slate-50/80 transition-colors">
                                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">
                                            <div className="flex items-center gap-2">
                                                <span>{user.name}</span>
                                                {user.role === UserRole.Student && (user as Student).isGraduated && (
                                                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-normal">Alumni</span>
                                                )}
                                            </div>
                                        </td>
                                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{user.mobile}</td>
                                        {user.role === UserRole.Teacher && <>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{(user as Teacher).teacherCode}</td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                                {(user as Teacher).departments?.map(deptId => <span key={deptId} className="mr-2 mb-1 inline-block px-2 py-1 text-xs font-semibold text-sky-800 bg-sky-100 rounded-full">{getAdminDepartments().find(d => d.id === deptId)?.name}</span>)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                                {(user as Teacher).assignedYears?.map(year => <span key={year} className="mr-2 mb-1 inline-block px-2 py-1 text-xs font-semibold text-green-800 bg-green-100 rounded-full">{year}</span>)}
                                            </td>
                                        </>}
                                        {user.role === UserRole.Student && <>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{(user as Student).rollNumber}</td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                                {(user as Student).isGraduated ? (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                        🎓 Graduated {(user as Student).graduationYear ? `(${(user as Student).graduationYear})` : ''}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-800 border border-slate-200">
                                                        {(user as Student).year}
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{(user as Student).division}</td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                                                {user.hasRecords ? <span className={user.attendancePercentage >= 75 ? 'text-green-600 font-semibold' : 'text-red-600 font-semibold'}>{user.attendancePercentage.toFixed(2)}%</span> : <span>N/A</span>}
                                            </td>
                                        </>}
                                        <td className="px-6 py-4 whitespace-nowrap text-right text-xs font-semibold">
                                            <div className="inline-flex items-center justify-end gap-2">
                                                <button 
                                                    onClick={(e) => { e.preventDefault(); handleEditClick(user); }} 
                                                    className="min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 transition-colors active:scale-95"
                                                >
                                                    Edit
                                                </button>
                                                <button 
                                                    onClick={() => handleRemoveClick(user.id)} 
                                                    className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg bg-rose-50 text-rose-600 hover:bg-rose-100 transition-colors active:scale-95"
                                                    title={`Remove ${user.name}`}
                                                    aria-label={`Remove ${user.name}`}
                                                >
                                                    <TrashIcon className="w-4 h-4"/>
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                )
                            )) : (
                             <tr><td colSpan={userType === 'Student' ? 7 : 6} className="px-6 py-4 text-center text-slate-500">No {userType.toLowerCase()}s found matching your filters.</td></tr>
                        )}
                    </tbody>
                </table>
            </div>
             <ConfirmationModal isOpen={isDeleteModalOpen} onClose={() => setDeleteModalOpen(false)} onConfirm={confirmRemoveUser} title={`Delete ${userType}`} message={`Are you sure you want to permanently delete this ${userType.toLowerCase()}? This action cannot be undone.`} confirmButtonText="Delete" confirmButtonColor="red"/>
             {userType === 'Student' && (
                <>
                    <BulkImportModal 
                        isOpen={isImportModalOpen} 
                        onClose={() => setImportModalOpen(false)}
                        onImport={handleImportStudents}
                        existingStudents={allStudents as Student[]}
                    />
                    <StudentPromotionModal
                        isOpen={isPromotionModalOpen}
                        onClose={() => setPromotionModalOpen(false)}
                        onConfirmPromotion={handleConfirmPromotion}
                        students={allStudents as Student[]}
                        departments={getAdminDepartments()}
                    />
                </>
            )}
        </Card>
    );
};

type LowAttendanceStudent = Student & { attendancePercentage: number };
type LowAttendanceSortKeys = keyof LowAttendanceStudent;
type LowAttendanceSortConfig = { key: LowAttendanceSortKeys; direction: 'asc' | 'desc' } | null;


const AllReportsDashboard: React.FC<{ students: Student[], attendanceRecords: AttendanceRecord[] }> = ({ students, attendanceRecords }) => {
    const [timeRange, setTimeRange] = useState<'7d' | '30d' | 'all'>('30d');
    const [searchQuery, setSearchQuery] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [filterYear, setFilterYear] = useState('');
    const [filterDivision, setFilterDivision] = useState('');
    const [filterAttendanceRange, setFilterAttendanceRange] = useState('');
    const [sortConfig, setSortConfig] = useState<LowAttendanceSortConfig>({ key: 'attendancePercentage', direction: 'asc' });
    const [isDownloadModalOpen, setDownloadModalOpen] = useState(false);

    const filteredRecords = useMemo(() => {
        if (timeRange === 'all') return attendanceRecords;
        const days = timeRange === '7d' ? 7 : 30;
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - days);
        return attendanceRecords.filter(r => new Date(r.date) >= cutoffDate);
    }, [attendanceRecords, timeRange]);

    const studentStats = useMemo(() => {
        const stats = new Map<string, { present: number, total: number }>();
        filteredRecords.forEach(record => {
            const stat = stats.get(record.studentId) || { present: 0, total: 0 };
            stat.total++;
            if (record.status === AttendanceStatus.Present) stat.present++;
            stats.set(record.studentId, stat);
        });
        return stats;
    }, [filteredRecords]);

    const kpiData = useMemo(() => {
        let totalPresent = 0;
        let lowCount = 0;
        let criticalCount = 0;
        
        students.forEach(student => {
            const stats = studentStats.get(student.id);
            if (stats && stats.total > 0) {
                totalPresent += stats.present;
                const percentage = (stats.present / stats.total) * 100;
                if (percentage < 75) lowCount++;
                if (percentage < 50) criticalCount++;
            }
        });

        const today = new Date().toISOString().split('T')[0];
        const todaysAbsences = attendanceRecords.filter(r => r.date === today && r.status === AttendanceStatus.Absent).length;

        const overallPercentage = filteredRecords.length > 0 ? (totalPresent / filteredRecords.length) * 100 : 0;

        return {
            overallPercentage: overallPercentage.toFixed(2),
            todaysAbsences,
            lowCount,
            criticalCount,
        };
    }, [students, studentStats, filteredRecords, attendanceRecords]);

    const lowAttendanceStudents = useMemo(() => {
        return students.map(student => {
            const stats = studentStats.get(student.id);
            const percentage = (stats && stats.total > 0) ? (stats.present / stats.total) * 100 : -1; // -1 for no records
            return { ...student, attendancePercentage: percentage };
        }).filter(s => s.attendancePercentage !== -1 && s.attendancePercentage < 75);
    }, [students, studentStats]);

    const sortedAndFilteredLowAttendanceStudents = useMemo(() => {
        let filtered = lowAttendanceStudents.filter(s => 
            s.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
            (!filterDepartment || s.departmentId === filterDepartment) &&
            (!filterYear || s.year === filterYear) &&
            (!filterDivision || s.division === filterDivision)
        );
        
        if (filterAttendanceRange) {
            if (filterAttendanceRange === '<50') {
                filtered = filtered.filter(s => s.attendancePercentage < 50);
            } else if (filterAttendanceRange === '50-75') {
                filtered = filtered.filter(s => s.attendancePercentage >= 50 && s.attendancePercentage < 75);
            }
        }

        if (sortConfig) {
            filtered.sort((a, b) => {
                const aValue = a[sortConfig.key], bValue = b[sortConfig.key];
                if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
                if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
                return 0;
            });
        }
        return filtered;
    }, [lowAttendanceStudents, searchQuery, filterDepartment, filterYear, filterDivision, filterAttendanceRange, sortConfig]);

    const dataForDownload = useMemo(() => {
        return sortedAndFilteredLowAttendanceStudents.map(student => ({
            "Name": student.name,
            "Roll No.": student.rollNumber,
            "Department": getAdminDepartments().find(d => d.id === student.departmentId)?.name || 'N/A',
            "Year": student.year,
            "Division": student.division,
            "Attendance (%)": student.attendancePercentage.toFixed(2),
        }));
    }, [sortedAndFilteredLowAttendanceStudents]);

    const requestSort = (key: LowAttendanceSortKeys) => {
        let direction: 'asc' | 'desc' = 'asc';
        if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') direction = 'desc';
        setSortConfig({ key, direction });
    };

    const getSortIndicator = (key: LowAttendanceSortKeys) => {
        if (!sortConfig || sortConfig.key !== key) return null;
        return sortConfig.direction === 'asc' ? ' ▲' : ' ▼';
    };

    const chartDataByDept = useMemo(() => {
        const deptStats = getAdminDepartments().map(dept => {
            const deptStudents = students.filter(s => s.departmentId === dept.id);
            let totalPresent = 0;
            let totalRecords = 0;
            deptStudents.forEach(student => {
                const stats = studentStats.get(student.id);
                if (stats) {
                    totalPresent += stats.present;
                    totalRecords += stats.total;
                }
            });
            const attendance = totalRecords > 0 ? (totalPresent / totalRecords) * 100 : 0;
            return { name: dept.name, attendance: parseFloat(attendance.toFixed(2)) };
        });
        return deptStats;
    }, [students, studentStats]);

    const chartDataByYear = useMemo(() => {
        return Object.values(StudentYear).map(year => {
            const yearStudents = students.filter(s => s.year === year);
            let totalPresent = 0, totalRecords = 0;
            yearStudents.forEach(student => {
                const stats = studentStats.get(student.id);
                if (stats) {
                    totalPresent += stats.present;
                    totalRecords += stats.total;
                }
            });
            const attendance = totalRecords > 0 ? (totalPresent / totalRecords) * 100 : 0;
            return { name: year, attendance: parseFloat(attendance.toFixed(2)) };
        });
    }, [students, studentStats]);

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <div>
                    <h2 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">Institutional Consolidated Reports</h2>
                    <p className="text-xs text-slate-500">Curricular monitoring, MSBTE compliance, and student risk identification</p>
                </div>
                <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
                    {(['7d', '30d', 'all'] as const).map(range => (
                        <button 
                            key={range} 
                            onClick={() => setTimeRange(range)} 
                            className={`min-h-[38px] px-3.5 py-1 text-xs font-bold rounded-lg transition-all ${
                                timeRange === range 
                                    ? 'bg-white text-slate-900 shadow-2xs' 
                                    : 'text-slate-600 hover:text-slate-900'
                            }`}
                        >
                            {range === '7d' ? 'Past 7 Days' : range === '30d' ? 'Past 30 Days' : 'Full Academic Year'}
                        </button>
                    ))}
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Overall Attendance</span>
                    <p className="text-2xl sm:text-3xl font-mono font-bold text-slate-900 mt-1">{kpiData.overallPercentage}%</p>
                </Card>
                <Card>
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Absences Today</span>
                    <p className="text-2xl sm:text-3xl font-mono font-bold text-slate-900 mt-1">{kpiData.todaysAbsences}</p>
                </Card>
                <Card>
                    <span className="text-xs font-semibold text-amber-700 uppercase tracking-wider">Defaulter Risk (&lt;75%)</span>
                    <p className="text-2xl sm:text-3xl font-mono font-bold text-amber-600 mt-1">{kpiData.lowCount}</p>
                </Card>
                <Card>
                    <span className="text-xs font-semibold text-rose-700 uppercase tracking-wider">Critical Detained (&lt;50%)</span>
                    <p className="text-2xl sm:text-3xl font-mono font-bold text-rose-600 mt-1">{kpiData.criticalCount}</p>
                </Card>
            </div>
            
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                 <Card>
                    <h3 className="text-sm font-bold text-slate-900 mb-4">Average Attendance by Department</h3>
                    <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={chartDataByDept} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis unit="%" domain={[0, 100]} /><Tooltip formatter={(value: number) => `${value}%`} /><Bar dataKey="attendance" fill="#0f766e" radius={[6, 6, 0, 0]} name="Attendance" /></BarChart>
                    </ResponsiveContainer>
                 </Card>
                 <Card>
                    <h3 className="text-sm font-bold text-slate-900 mb-4">Average Attendance by Year</h3>
                    <ResponsiveContainer width="100%" height={280}>
                        <BarChart data={chartDataByYear} margin={{ top: 5, right: 20, left: -10, bottom: 5 }}><CartesianGrid strokeDasharray="3 3" /><XAxis dataKey="name" /><YAxis unit="%" domain={[0, 100]} /><Tooltip formatter={(value: number) => `${value}%`} /><Bar dataKey="attendance" fill="#047857" radius={[6, 6, 0, 0]} name="Attendance" /></BarChart>
                    </ResponsiveContainer>
                 </Card>
            </div>

            <Card>
                <div className="flex flex-col sm:flex-row justify-between sm:items-center mb-4 gap-3">
                    <div>
                        <h3 className="text-sm sm:text-base font-bold text-slate-900">Students with Low Attendance (&lt;75%)</h3>
                        <p className="text-xs text-slate-500">Defaulter list requiring guardian alerts and remediation</p>
                    </div>
                    <button
                        onClick={() => setDownloadModalOpen(true)}
                        disabled={sortedAndFilteredLowAttendanceStudents.length === 0}
                        className="min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 transition-all active:scale-98 flex items-center justify-center gap-2 shadow-xs"
                    >
                        <DownloadIcon className="w-4 h-4" />
                        Download Report
                    </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4 p-4 border rounded-2xl bg-slate-50/70 border-slate-200">
                    <div className="sm:col-span-2 lg:col-span-4">
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Search Student</label>
                        <input 
                            type="text" 
                            value={searchQuery} 
                            onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchQuery(e.currentTarget.value)} 
                            placeholder="Search by name..." 
                            className="w-full min-h-[44px] px-3.5 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        />
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Department</label>
                        <select 
                            value={filterDepartment} 
                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterDepartment(e.currentTarget.value)} 
                            className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        >
                            <option value="">All Departments</option>
                            {getAdminDepartments().map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Year</label>
                        <select 
                            value={filterYear} 
                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterYear(e.currentTarget.value)} 
                            className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        >
                            <option value="">All Years</option>
                            {Object.values(StudentYear).map(y => <option key={y} value={y}>{y}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Division</label>
                        <select 
                            value={filterDivision} 
                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterDivision(e.currentTarget.value)} 
                            className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        >
                            <option value="">All Divisions</option>
                            {Object.values(StudentDivision).map(d => <option key={d} value={d}>{d}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1">Attendance Range</label>
                        <select 
                            value={filterAttendanceRange} 
                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setFilterAttendanceRange(e.currentTarget.value)} 
                            className="w-full min-h-[44px] px-3 py-2 text-xs sm:text-sm border border-slate-300 rounded-xl bg-white shadow-2xs focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                        >
                            <option value="">All &lt; 75%</option>
                            <option value="<50">Critical Detained (&lt; 50%)</option>
                            <option value="50-75">Warning Risk (50% - 75%)</option>
                        </select>
                    </div>
                </div>
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200">
                        <thead className="bg-slate-900 text-white">
                            <tr>
                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300"><button onClick={() => requestSort('name')} className="w-full text-left font-semibold">Name{getSortIndicator('name')}</button></th>
                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300"><button onClick={() => requestSort('rollNumber')} className="w-full text-left font-semibold">Roll No.{getSortIndicator('rollNumber')}</button></th>
                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300"><button onClick={() => requestSort('departmentId')} className="w-full text-left font-semibold">Department{getSortIndicator('departmentId')}</button></th>
                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300"><button onClick={() => requestSort('year')} className="w-full text-left font-semibold">Year{getSortIndicator('year')}</button></th>
                                <th className="px-5 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-300"><button onClick={() => requestSort('attendancePercentage')} className="w-full text-left font-semibold">Attendance (%){getSortIndicator('attendancePercentage')}</button></th>
                            </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                            {sortedAndFilteredLowAttendanceStudents.map(student => (
                                <tr key={student.id}>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">{student.name}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{student.rollNumber}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{getAdminDepartments().find(d => d.id === student.departmentId)?.name}</td>
                                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{student.year}</td>
                                    <td className={`px-6 py-4 whitespace-nowrap text-sm font-bold ${student.attendancePercentage < 50 ? 'text-red-600' : 'text-amber-600'}`}>{student.attendancePercentage.toFixed(2)}%</td>
                                </tr>
                            ))}
                            {sortedAndFilteredLowAttendanceStudents.length === 0 && (
                                <tr><td colSpan={5} className="text-center py-4 text-slate-500">No students with low attendance match your criteria.</td></tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </Card>
            <DownloadReportModal
                isOpen={isDownloadModalOpen}
                onClose={() => setDownloadModalOpen(false)}
                data={dataForDownload}
                filenamePrefix={`Low-Attendance-Report-${new Date().toISOString().split('T')[0]}`}
            />
        </div>
    );
};


const AdminDashboard: React.FC<AdminDashboardProps> = ({ 
  students, 
  teachers, 
  attendanceRecords, 
  activeView, 
  setStudents, 
  setTeachers, 
  notifications, 
  setNotifications,
  departments 
}) => {
  const depts = (departments && departments.length > 0) ? departments : MOCK_DEPARTMENTS;
  currentDepartments = depts;
  
  const studentDeptData = useMemo(() => depts.map(dept => ({ name: dept.name, value: students.filter(s => s.departmentId === dept.id && !s.isGraduated).length })), [students, depts]);
  const studentYearData = useMemo(() => Object.values(StudentYear).map(year => ({ name: year, value: students.filter(s => s.year === year && !s.isGraduated).length })), [students]);
  const teacherDeptData = useMemo(() => {
    const counts = depts.reduce((acc, dept) => ({ ...acc, [dept.name]: 0 }), {} as Record<string, number>);
    teachers.forEach(teacher => teacher.departments.forEach(deptId => { const dept = depts.find(d => d.id === deptId); if (dept) counts[dept.name]++; }));
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [teachers, depts]);
  const teacherYearData = useMemo(() => {
    const counts = Object.values(StudentYear).reduce((acc, year) => ({...acc, [year]: 0}), {} as Record<string, number>);
    teachers.forEach(teacher => teacher.assignedYears.forEach(year => counts[year]++));
    return Object.entries(counts).map(([name, value]) => ({ name, value }));
  }, [teachers]);

  const COLORS_DEPT = ['#0ea5e9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
  const COLORS_YEAR = ['#6366f1', '#22c55e', '#facc15'];

  const RADIAN = Math.PI / 180;
  const renderCustomizedLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, value, percent }: any) => {
    if (percent < 0.05) return null; // Do not render labels for small slices
    const radius = innerRadius + (outerRadius - innerRadius) * 0.5;
    const x = cx + radius * Math.cos(-midAngle * RADIAN);
    const y = cy + radius * Math.sin(-midAngle * RADIAN);

    return (
        <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" fontWeight="bold">
            {value}
        </text>
    );
  };


  const renderContent = () => {
    switch (activeView) {
      case 'Dashboard':
        return (
            <div className="space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Card>
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Total Enrolled Students</span>
                        <div className="flex flex-wrap items-baseline gap-2 mt-2">
                            <p className="text-3xl sm:text-4xl font-mono font-bold text-slate-900 tracking-tight">{students.filter(s => !s.isGraduated).length}</p>
                            {students.some(s => s.isGraduated) && (
                                <span className="text-xs font-mono font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                                    +{students.filter(s => s.isGraduated).length} Graduated Alumni
                                </span>
                            )}
                        </div>
                        <p className="text-xs text-slate-500 mt-1">Active candidates across all polytechnic departments</p>
                    </Card>
                    <Card>
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Faculty & Lecturers</span>
                        <p className="text-3xl sm:text-4xl font-mono font-bold text-slate-900 tracking-tight mt-2">{teachers.length}</p>
                        <p className="text-xs text-slate-500 mt-1">Appointed teaching and review faculty members</p>
                    </Card>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                    <Card>
                        <h3 className="text-sm font-bold text-slate-900 mb-3">Student Distribution by Department</h3>
                        <ResponsiveContainer width="100%" height={260}><PieChart><Pie data={studentDeptData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} labelLine={false} label={renderCustomizedLabel}><Tooltip formatter={(value: number, name) => [`${value} students`, name]} />{studentDeptData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS_DEPT[index % COLORS_DEPT.length]} />)}</Pie><Legend verticalAlign="bottom" height={36} iconType="circle" /></PieChart></ResponsiveContainer>
                    </Card>
                    <Card>
                        <h3 className="text-sm font-bold text-slate-900 mb-3">Student Distribution by Year</h3>
                        <ResponsiveContainer width="100%" height={260}><PieChart><Pie data={studentYearData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} labelLine={false} label={renderCustomizedLabel}><Tooltip formatter={(value: number, name) => [`${value} students`, name]} />{studentYearData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS_YEAR[index % COLORS_YEAR.length]} />)}</Pie><Legend verticalAlign="bottom" height={36} iconType="circle" /></PieChart></ResponsiveContainer>
                    </Card>
                    <Card>
                        <h3 className="text-sm font-bold text-slate-900 mb-3">Teacher Assignments by Department</h3>
                        <ResponsiveContainer width="100%" height={260}><PieChart><Pie data={teacherDeptData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} labelLine={false} label={renderCustomizedLabel}><Tooltip formatter={(value: number, name) => [`${value} assignments`, name]} />{teacherDeptData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS_DEPT[index % COLORS_DEPT.length]} />)}</Pie><Legend verticalAlign="bottom" height={36} iconType="circle" /></PieChart></ResponsiveContainer>
                    </Card>
                    <Card>
                        <h3 className="text-sm font-bold text-slate-900 mb-3">Teacher Assignments by Year</h3>
                        <ResponsiveContainer width="100%" height={260}><PieChart><Pie data={teacherYearData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} labelLine={false} label={renderCustomizedLabel}><Tooltip formatter={(value: number, name) => [`${value} assignments`, name]} />{teacherYearData.map((entry, index) => <Cell key={`cell-${index}`} fill={COLORS_YEAR[index % COLORS_YEAR.length]} />)}</Pie><Legend verticalAlign="bottom" height={36} iconType="circle" /></PieChart></ResponsiveContainer>
                    </Card>
                </div>
            </div>
        );
      case 'Manage Students':
        return <UserManagement users={students} setUsers={setStudents} userType="Student" attendanceRecords={attendanceRecords} allStudents={students} allTeachers={teachers} setNotifications={setNotifications} />;
      case 'Manage Teachers':
        return <UserManagement users={teachers} setUsers={setTeachers} userType="Teacher" allStudents={students} allTeachers={teachers} setNotifications={setNotifications} />;
      case 'All Reports':
        return <AllReportsDashboard students={students} attendanceRecords={attendanceRecords} />;
      case 'Security Center':
        return <SecurityCenter />;
      default:
        return <Card><h2 className="text-lg sm:text-xl font-bold">Dashboard</h2></Card>;
    }
  };

  return <div className="space-y-6">{renderContent()}</div>;
};

export default AdminDashboard;