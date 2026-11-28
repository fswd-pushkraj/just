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
import { chunkCollectionDelta, getCollectionDelta } from './utils/collectionDelta';
import {
  MOCK_STUDENTS,
  MOCK_TEACHERS,
  MOCK_ATTENDANCE,
  MOCK_NOTIFICATIONS,
  MOCK_DEPARTMENTS,
  MOCK_TERM_WORK,
  MOCK_APPLICATIONS,
} from './constants';
import { User, Student, Teacher, AttendanceRecord, Notification, TermWorkRecord, StudentApplication, Department, DashboardDataSummary } from './types';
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
  const [dataSummary, setDataSummary] = useState<DashboardDataSummary | null>(null);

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
    const resources = [
      'students',
      'teachers',
      'attendance',
      'notifications',
      'termWork',
      'applications',
      'departments',
    ] as const;
    const [summaryResult, ...pageResults] = await Promise.all([
      apiRequest<any>('/api/data', undefined, 'Database Summary'),
      ...resources.map(resource =>
        apiRequest<any>(`/api/data?resource=${resource}&limit=100`, undefined, `Load ${resource}`),
      ),
    ]);

    if (summaryResult.ok && summaryResult.data) {
      const data = summaryResult.data;
      if (data.connected) {
        setIsDbConnected(true);
        setDataSummary(data.summary || null);
      } else {
        setIsDbConnected(false);
        setDataSummary(null);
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

    const [studentsPage, teachersPage, attendancePage, notificationsPage, termWorkPage, applicationsPage, departmentsPage] =
      pageResults.map(result => result.ok && result.data?.connected ? result.data.items : null);
    if (Array.isArray(studentsPage)) setStudents(studentsPage);
    if (Array.isArray(teachersPage)) setTeachers(teachersPage);
    if (Array.isArray(attendancePage)) setAttendanceRecords(attendancePage);
    if (Array.isArray(notificationsPage)) setNotifications(notificationsPage);
    if (Array.isArray(termWorkPage)) setTermWorkRecords(termWorkPage);
    if (Array.isArray(applicationsPage)) setApplications(applicationsPage);
    if (Array.isArray(departmentsPage)) setDepartments(departmentsPage);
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

  const persistCollectionDelta = async <T extends { id: string }>(
    endpoint: string,
    collectionKey: string,
    previous: T[],
    next: T[],
    label: string,
  ) => {
    const delta = getCollectionDelta(previous, next);
    for (const batch of chunkCollectionDelta(delta)) {
      const records = batch.upserts;
      const deletedIds = batch.deletedIds;
      const payload = {
        [collectionKey]: records,
        deletedIds,
      };
      await apiRequest(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
        label,
      );
    }
  };

  const handleSetAttendanceRecords: React.Dispatch<React.SetStateAction<AttendanceRecord[]>> = (action) => {
    const previous = attendanceRef.current;
    const next = typeof action === 'function' ? action(previous) : action;
    attendanceRef.current = next;
    setAttendanceRecords(next);
    void persistCollectionDelta('/api/attendance', 'records', previous, next, 'Save Attendance');
  };

  const handleSetStudents: React.Dispatch<React.SetStateAction<Student[]>> = (action) => {
    const previous = studentsRef.current;
    const next = typeof action === 'function' ? action(previous) : action;
    studentsRef.current = next;
    setStudents(next);
    void persistCollectionDelta('/api/students', 'students', previous, next, 'Save Student Records');
  };

  const handleSetTeachers: React.Dispatch<React.SetStateAction<Teacher[]>> = (action) => {
    const previous = teachersRef.current;
    const next = typeof action === 'function' ? action(previous) : action;
    teachersRef.current = next;
    setTeachers(next);
    void persistCollectionDelta('/api/teachers', 'teachers', previous, next, 'Save Faculty Records');
  };

  const handleSetNotifications: React.Dispatch<React.SetStateAction<Notification[]>> = (action) => {
    const previous = notificationsRef.current;
    const next = typeof action === 'function' ? action(previous) : action;
    notificationsRef.current = next;
    setNotifications(next);
    void persistCollectionDelta('/api/notifications', 'notifications', previous, next, 'Save Notifications');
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
          dataSummary={dataSummary}
          refreshData={loadDataFromDb}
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
