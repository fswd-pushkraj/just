import React, { lazy, Suspense, useState, useEffect, useRef } from 'react';
import { User, Student, Teacher, AttendanceRecord, UserRole, Department, Notification, DashboardDataSummary, StudentApplication } from '../types';
import { MOCK_DEPARTMENTS } from '../constants';
import Sidebar from './Sidebar';
import Header from './Header';
import StudentDashboard from './StudentDashboard';
import TeacherDashboard from './TeacherDashboard';
import AdminDashboard from './AdminDashboard';
import TeacherSelection from './TeacherSelection';
import TeacherProfile from './TeacherProfile';
import Toast from './common/Toast';
import ApplicationsModal from './gateway/ApplicationsModal';

const PortalShareModal = lazy(() => import('./common/PortalShareModal'));

interface DashboardProps {
  user: User;
  onLogout: () => void;
  students: Student[];
  setStudents: React.Dispatch<React.SetStateAction<Student[]>>;
  teachers: Teacher[];
  setTeachers: React.Dispatch<React.SetStateAction<Teacher[]>>;
  attendanceRecords: AttendanceRecord[];
  setAttendanceRecords: React.Dispatch<React.SetStateAction<AttendanceRecord[]>>;
  applications: StudentApplication[];
  onUpdateApplication: (application: StudentApplication) => Promise<boolean>;
  onStaffAuthSuccess: (user: User) => void;
  notifications: Notification[];
  setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>;
  departments?: Department[];
  dataSummary?: DashboardDataSummary | null;
  refreshData: () => Promise<void>;
}


type ToastMessage = {
    id: number;
    message: string;
    type: 'success' | 'error' | 'warning' | 'info';
};

const Dashboard: React.FC<DashboardProps> = ({ 
    user, 
    onLogout,
    students,
    setStudents,
    teachers,
    setTeachers,
    attendanceRecords,
    setAttendanceRecords,
    applications,
    onUpdateApplication,
    onStaffAuthSuccess,
    notifications,
    setNotifications,
    departments,
    dataSummary,
    refreshData,
}) => {
  const [activeView, setActiveView] = useState('Dashboard');
  const [showPortalSharing, setShowPortalSharing] = useState(false);
  const activeDepartments = (departments && departments.length > 0) ? departments : MOCK_DEPARTMENTS;
  
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const shownNotifIds = useRef(new Set<string>());

  useEffect(() => {
      const userNotifications = notifications.filter(n => n.userId === user.id && !n.read);
      const newNotifications = userNotifications.filter(n => !shownNotifIds.current.has(n.id));

      if (newNotifications.length > 0) {
          const newToasts: ToastMessage[] = newNotifications.map(n => ({
              id: Date.now() + Math.random(),
              message: n.message,
              type: 'info', 
          }));

          setToasts(prev => [...prev, ...newToasts]);
          newNotifications.forEach(n => shownNotifIds.current.add(n.id));
      }
  }, [notifications, user.id]);

  const removeToast = (id: number) => {
      setToasts(prev => prev.filter(toast => toast.id !== id));
  };


  const renderContent = () => {
    if (activeView === 'Approvals Desk' && user.role === UserRole.Admin) {
      return (
        <ApplicationsModal
          applications={applications}
          students={students}
          departments={activeDepartments}
          reviewingUser={user}
          onStaffAuthSuccess={onStaffAuthSuccess}
          onUpdateApplication={onUpdateApplication}
          onOpenStudentApply={() => {
            window.open(`${window.location.origin}/?portal=student`, '_blank', 'noopener,noreferrer');
          }}
          onClose={() => setActiveView('Dashboard')}
        />
      );
    }

    switch (user.role) {
      case UserRole.Student:
        return <StudentDashboard student={user as Student} attendanceRecords={attendanceRecords} />;
      
      case UserRole.Teacher: {
        const teacherUser = user as Teacher;
        if (activeView === 'My Profile') {
            return <TeacherProfile teacher={teacherUser} departments={activeDepartments} />;
        }
        if (activeView === 'Mark Attendance') {
            return <TeacherSelection 
                teacher={teacherUser} 
                students={students} 
                attendanceRecords={attendanceRecords} 
                setAttendanceRecords={setAttendanceRecords} 
                teacherDepartments={activeDepartments}
                notifications={notifications}
                setNotifications={setNotifications}
            />;
        }
        return <TeacherDashboard 
            activeView={activeView} 
            teacherDepartments={activeDepartments}
            dataSummary={dataSummary}
        />;
      }
      case UserRole.Admin:
        return <AdminDashboard 
            students={students} 
            teachers={teachers} 
            attendanceRecords={attendanceRecords} 
            activeView={activeView}
            setStudents={setStudents}
            setTeachers={setTeachers}
            notifications={notifications}
            setNotifications={setNotifications}
            departments={activeDepartments}
            dataSummary={dataSummary}
            refreshData={refreshData}
        />;
      default:
        return <div>Invalid user role</div>;
    }
  };

  return (
    <div className="app-shell flex bg-slate-50 font-sans">
      <Sidebar userRole={user.role} activeView={activeView} setActiveView={setActiveView} onLogout={onLogout} />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <Header
          user={user}
          onLogout={onLogout}
          notifications={notifications}
          setNotifications={setNotifications}
          setActiveView={setActiveView}
          onOpenPortalSharing={() => setShowPortalSharing(true)}
        />
        <main className="app-dashboard-main min-w-0 flex-1 overflow-x-hidden overflow-y-auto bg-slate-50 px-3 py-4 sm:p-6 fade-in">
          {renderContent()}
        </main>
      </div>
      {showPortalSharing && (
        <Suspense fallback={null}>
          <PortalShareModal onClose={() => setShowPortalSharing(false)} />
        </Suspense>
      )}
      {/* Toast Container */}
      <div aria-live="assertive" className="fixed inset-0 flex items-end px-4 py-6 pointer-events-none sm:p-6 sm:items-start z-50">
          <div className="w-full flex flex-col items-center space-y-4 sm:items-end">
              {toasts.map(toast => (
                  <Toast 
                      key={toast.id}
                      id={toast.id}
                      message={toast.message}
                      type={toast.type}
                      onDismiss={removeToast}
                  />
              ))}
          </div>
      </div>
    </div>
  );
};

export default Dashboard;