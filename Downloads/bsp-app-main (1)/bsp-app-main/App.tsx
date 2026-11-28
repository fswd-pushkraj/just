import React, { useState, useEffect, useRef } from 'react';
import Gateway from './components/Gateway';
import LoginComponent from './components/LoginComponent';
import Dashboard from './components/Dashboard';
import DbStatusBanner from './components/common/DbStatusBanner';
import AppAlertCenter from './components/common/AppAlertCenter';
import SecurityBlockOverlay from './components/common/SecurityBlockOverlay';
import {
  installGlobalErrorMonitor,
  reportAppError,
  apiRequest,
  setSecurityBlock,
  clearSecurityBlock,
  clearClientSessionToken,
} from './utils/errorMonitor';
import {
  MOCK_STUDENTS,
  MOCK_TEACHERS,
  MOCK_ATTENDANCE,
  MOCK_NOTIFICATIONS,
  MOCK_DEPARTMENTS,
  MOCK_TERM_WORK,
  MOCK_APPLICATIONS,
} from './constants';
import { User, Student, Teacher, AttendanceRecord, Notification, TermWorkRecord, StudentApplication, Department } from './types';
import './index.css';

// Helper hook for localStorage persistence
function usePersistentState<T>(key: string, defaultValue: T): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState(() => {
    try {
      const storedValue = window.localStorage.getItem(key);
      if (storedValue) {
        return JSON.parse(storedValue);
      }
    } catch (error) {
      console.error(`Error reading localStorage key "${key}":`, error);
    }
    return defaultValue;
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(state));
    } catch (error) {
      console.error(`Error setting localStorage key "${key}":`, error);
    }
  }, [key, state]);

  return [state, setState];
}

const App: React.FC = () => {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [showStaffLogin, setShowStaffLogin] = useState<boolean>(false);

  const [students, setStudents] = usePersistentState<Student[]>('students', MOCK_STUDENTS);
  const [teachers, setTeachers] = usePersistentState<Teacher[]>('teachers', MOCK_TEACHERS);
  const [attendanceRecords, setAttendanceRecords] = usePersistentState<AttendanceRecord[]>('attendanceRecords', MOCK_ATTENDANCE);
  const [notifications, setNotifications] = usePersistentState<Notification[]>('notifications', MOCK_NOTIFICATIONS);
  const [termWorkRecords, setTermWorkRecords] = usePersistentState<TermWorkRecord[]>('termWorkRecords', MOCK_TERM_WORK);
  const [applications, setApplications] = usePersistentState<StudentApplication[]>('applications', MOCK_APPLICATIONS);
  const [departments, setDepartments] = usePersistentState<Department[]>('departments', MOCK_DEPARTMENTS);

  const [, setIsDbConnected] = useState<boolean>(false);

  // Refs to compute next state cleanly outside StrictMode double-invoked updaters
  const studentsRef = useRef(students);
  studentsRef.current = students;
  const teachersRef = useRef(teachers);
  teachersRef.current = teachers;
  const attendanceRef = useRef(attendanceRecords);
  attendanceRef.current = attendanceRecords;
  const notificationsRef = useRef(notifications);
  notificationsRef.current = notifications;

  useEffect(() => {
    return installGlobalErrorMonitor();
  }, []);

  const verifyServerSession = async () => {
    const res = await apiRequest<any>('/api/auth/session', undefined, 'Verify Session', true);
    if (res.ok && res.data) {
      if (res.data.blocked && res.data.blockInfo) {
        setSecurityBlock({ blocked: true, ...res.data.blockInfo });
        setCurrentUser(null);
        return;
      }
      clearSecurityBlock();
      if (res.data.authenticated && res.data.user) {
        setCurrentUser(res.data.user);
      } else {
        clearClientSessionToken();
        setCurrentUser(null);
      }
    }
  };

  const loadDataFromDb = async () => {
    const result = await apiRequest<any>('/api/data', undefined, 'Database Hydration');
    if (result.ok && result.data) {
      const data = result.data;
      if (data.connected) {
        setIsDbConnected(true);
        if (Array.isArray(data.students) && data.students.length > 0) setStudents(data.students);
        if (Array.isArray(data.teachers) && data.teachers.length > 0) setTeachers(data.teachers);
        if (Array.isArray(data.attendanceRecords) && data.attendanceRecords.length > 0) setAttendanceRecords(data.attendanceRecords);
        if (Array.isArray(data.notifications) && data.notifications.length > 0) setNotifications(data.notifications);
        if (Array.isArray(data.termWorkRecords) && data.termWorkRecords.length > 0) setTermWorkRecords(data.termWorkRecords);
        if (Array.isArray(data.applications) && data.applications.length > 0) setApplications(data.applications);
        if (Array.isArray(data.departments) && data.departments.length > 0) setDepartments(data.departments);
      } else {
        setIsDbConnected(false);
        if (data.error) {
          reportAppError({
            title: 'Database Connection Issue',
            message: `Unable to load live records from MongoDB (${data.error}). Showing cached local records.`,
            category: 'database',
            severity: 'warning',
            endpoint: '/api/data',
            details: data.error,
            retryAction: loadDataFromDb,
          });
        }
      }
    }
  };

  useEffect(() => {
    // Clean up any legacy unverified user key
    try {
      window.localStorage.removeItem('currentUser');
    } catch {
      // ignore
    }
    verifyServerSession().then(() => {
      loadDataFromDb();
    });
  }, []);

  const handleAuthSuccess = (user: User) => {
    setCurrentUser(user);
    setShowStaffLogin(false);
    // Re-hydrate database records with authenticated session privileges
    loadDataFromDb();
  };

  const handleLogout = async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }, 'Sign Out', true);
    clearClientSessionToken();
    setCurrentUser(null);
    setShowStaffLogin(false);
    loadDataFromDb();
  };

  const handleAddApplication = (newApp: StudentApplication) => {
    setApplications(prev => [newApp, ...prev]);
    apiRequest(
      '/api/applications',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ application: newApp }),
      },
      'Submit Application'
    );
  };

  const handleUpdateApplication = async (updatedApp: StudentApplication): Promise<boolean> => {
    const res = await apiRequest(
      '/api/applications',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ application: updatedApp }),
      },
      'Update Application'
    );
    if (res.ok) {
      setApplications(prev => prev.map(a => (a.id === updatedApp.id ? updatedApp : a)));
      return true;
    }
    return false;
  };

  const handleUpdateTermWork = (updatedRecord: TermWorkRecord) => {
    setTermWorkRecords(prev => {
      const idx = prev.findIndex(r => r.studentId === updatedRecord.studentId);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = updatedRecord;
        return copy;
      }
      return [updatedRecord, ...prev];
    });
    apiRequest(
      '/api/term-work',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ termWork: updatedRecord }),
      },
      'Save Term Work'
    );
  };

  const handleSetAttendanceRecords: React.Dispatch<React.SetStateAction<AttendanceRecord[]>> = (action) => {
    const next = typeof action === 'function' ? action(attendanceRef.current) : action;
    attendanceRef.current = next;
    setAttendanceRecords(next);
    apiRequest(
      '/api/attendance',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ records: next }),
      },
      'Save Attendance'
    );
  };

  const handleSetStudents: React.Dispatch<React.SetStateAction<Student[]>> = (action) => {
    const next = typeof action === 'function' ? action(studentsRef.current) : action;
    studentsRef.current = next;
    setStudents(next);
    apiRequest(
      '/api/students',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ students: next }),
      },
      'Save Student Records'
    );
  };

  const handleSetTeachers: React.Dispatch<React.SetStateAction<Teacher[]>> = (action) => {
    const next = typeof action === 'function' ? action(teachersRef.current) : action;
    teachersRef.current = next;
    setTeachers(next);
    apiRequest(
      '/api/teachers',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ teachers: next }),
      },
      'Save Faculty Records'
    );
  };

  const handleSetNotifications: React.Dispatch<React.SetStateAction<Notification[]>> = (action) => {
    const next = typeof action === 'function' ? action(notificationsRef.current) : action;
    notificationsRef.current = next;
    setNotifications(next);
    apiRequest(
      '/api/notifications',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notifications: next }),
      },
      'Save Notifications'
    );
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <DbStatusBanner />
      <AppAlertCenter />
      <SecurityBlockOverlay />
      {currentUser ? (
        <Dashboard
          user={currentUser}
          onLogout={handleLogout}
          students={students}
          setStudents={handleSetStudents}
          teachers={teachers}
          setTeachers={handleSetTeachers}
          attendanceRecords={attendanceRecords}
          setAttendanceRecords={handleSetAttendanceRecords}
          notifications={notifications}
          setNotifications={handleSetNotifications}
          departments={departments}
        />
      ) : showStaffLogin ? (
        <LoginComponent
          onAuthSuccess={handleAuthSuccess}
          teachers={teachers}
          onBackToGateway={() => setShowStaffLogin(false)}
        />
      ) : (
        <Gateway
          students={students}
          teachers={teachers}
          departments={departments}
          attendanceRecords={attendanceRecords}
          termWorkRecords={termWorkRecords}
          applications={applications}
          onAddApplication={handleAddApplication}
          onUpdateApplication={handleUpdateApplication}
          onUpdateTermWork={handleUpdateTermWork}
          onStaffSessionSync={() => loadDataFromDb()}
          onOpenStaffLogin={() => setShowStaffLogin(true)}
        />
      )}
    </div>
  );
};

export default App;
