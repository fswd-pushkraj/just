import React from 'react';
import { UserRole } from '../types';
import { DashboardIcon, UsersIcon, BookOpenIcon, ClipboardListIcon, LogoutIcon, ShieldCheckIcon } from './common/Icons';

interface SidebarProps {
  userRole: UserRole;
  activeView: string;
  setActiveView: (view: string) => void;
  onLogout: () => void;
}

const NavLink: React.FC<{
  icon: React.ReactNode;
  label: string;
  isActive: boolean;
  onClick: () => void;
}> = ({ icon, label, isActive, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className={`app-nav-link flex min-w-0 flex-1 flex-col items-center justify-center h-full w-full p-1.5 sm:p-2 text-slate-400 transition-all duration-200 cursor-pointer
                lg:flex-row lg:flex-none lg:justify-start lg:w-auto lg:h-auto lg:px-4 lg:py-3 lg:rounded-xl relative
                hover:bg-slate-800 hover:text-white 
                ${isActive ? 'text-white bg-slate-800 font-bold shadow-xs' : 'font-medium'}`}
  >
    <div className={`transition-transform duration-150 ${isActive ? 'scale-110 text-emerald-400' : ''}`}>
      {icon}
    </div>
    <span className="max-w-full text-[10px] sm:text-[11px] mt-1 lg:text-sm lg:mt-0 lg:ml-3 tracking-tight truncate">{label}</span>
    {isActive && (
      <span className="hidden lg:block absolute left-0 top-2 bottom-2 w-1 bg-gradient-to-b from-emerald-400 to-teal-500 rounded-r-full"></span>
    )}
  </button>
);

const Sidebar: React.FC<SidebarProps> = ({ userRole, activeView, setActiveView, onLogout }) => {
    const getNavItems = () => {
        const baseItems = [{ label: 'Dashboard', icon: <DashboardIcon className="w-5 h-5" />, view: 'Dashboard' }];
        
        switch (userRole) {
            case UserRole.Student:
                return baseItems;
            case UserRole.Teacher:
                return [
                    ...baseItems,
                    { label: 'Manage Students', icon: <UsersIcon className="w-5 h-5" />, view: 'Manage Students' },
                    { label: 'Mark Attendance', icon: <ClipboardListIcon className="w-5 h-5" />, view: 'Mark Attendance' },
                    { label: 'View Reports', icon: <BookOpenIcon className="w-5 h-5" />, view: 'View Reports' },
                ];
            case UserRole.Admin:
                return [
                    ...baseItems,
                { label: 'Approvals Desk', icon: <ClipboardListIcon className="w-5 h-5" />, view: 'Approvals Desk' },
                    { label: 'Manage Students', icon: <UsersIcon className="w-5 h-5" />, view: 'Manage Students' },
                    { label: 'Manage Teachers', icon: <UsersIcon className="w-5 h-5" />, view: 'Manage Teachers' },
                    { label: 'All Reports', icon: <ClipboardListIcon className="w-5 h-5" />, view: 'All Reports' },
                    { label: 'Security Center', icon: <ShieldCheckIcon className="w-5 h-5" />, view: 'Security Center' },
                ];
            default:
                return [];
        }
    };

    const navItems = getNavItems();

    return (
        <aside className="
            mobile-safe-bottom fixed bottom-0 inset-x-0 z-30 bg-slate-950/95 border-t border-slate-800/80 shadow-[0_-8px_24px_rgba(15,23,42,0.12)] backdrop-blur-xl
            lg:relative lg:flex lg:flex-col lg:h-screen lg:w-64 lg:inset-y-0 lg:border-t-0 lg:border-r lg:border-slate-800 lg:px-4 lg:py-6
        ">
            {/* Desktop Brand Header */}
            <div className="hidden lg:flex items-center gap-3 px-2 pb-6 border-b border-slate-800">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 text-white flex items-center justify-center font-black text-sm tracking-wider shadow-md">
                    AMS
                </div>
                <div>
                    <h2 className="text-base font-extrabold text-white tracking-tight leading-tight">
                        AMS Portal
                    </h2>
                    <p className="text-[10px] text-emerald-400 font-mono uppercase tracking-wider font-semibold">
                        MSBTE Governance
                    </p>
                </div>
            </div>

            <nav className="flex justify-between sm:justify-around items-center h-full overflow-x-auto px-1 lg:h-auto lg:min-h-0 lg:px-0 lg:overflow-y-auto lg:overflow-x-visible lg:flex-col lg:items-stretch lg:mt-6 lg:flex-1 lg:space-y-1">
                {navItems.map((item) => (
                    <NavLink
                        key={item.view}
                        icon={item.icon}
                        label={item.label}
                        isActive={activeView === item.view}
                        onClick={() => setActiveView(item.view)}
                    />
                ))}

                {/* Mobile-only logout tab */}
                <div className="flex min-w-0 flex-1 lg:hidden">
                    <NavLink
                        icon={<LogoutIcon className="w-5 h-5" />}
                        label="Logout"
                        isActive={false}
                        onClick={onLogout}
                    />
                </div>
            </nav>
            
            {/* Desktop-only logout button */}
            <div className="hidden lg:block pt-4 border-t border-slate-800">
                 <button
                    type="button"
                    onClick={onLogout}
                    className="flex items-center w-full px-4 py-3 rounded-xl text-slate-400 hover:text-red-400 hover:bg-slate-800/80 text-sm font-semibold transition-colors cursor-pointer"
                 >
                    <LogoutIcon className="w-5 h-5 text-slate-400" />
                    <span className="ml-3">Sign Out</span>
                 </button>
            </div>
        </aside>
    );
};

export default Sidebar;