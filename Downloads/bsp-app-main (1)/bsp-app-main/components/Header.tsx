import React, { useState, useEffect, useRef } from 'react';
import { User, Notification, UserRole } from '../types';
import { BellIcon } from './common/Icons';

interface HeaderProps {
  user: User;
  onLogout: () => void;
  notifications: Notification[];
  setNotifications: React.Dispatch<React.SetStateAction<Notification[]>>;
  setActiveView: (view: string) => void;
}

const Header: React.FC<HeaderProps> = ({ user, onLogout, notifications, setNotifications, setActiveView }) => {
  const [isDropdownOpen, setDropdownOpen] = useState(false);
  const [isNotifOpen, setNotifOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const userNotifications = notifications.filter(n => n.userId === user.id).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  const unreadCount = userNotifications.filter(n => !n.read).length;

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [dropdownRef, notifRef]);

  const handleMarkAsRead = (notificationId: string) => {
    setNotifications(prev => prev.map(n => n.id === notificationId ? { ...n, read: true } : n));
  };
  
  const handleMarkAllAsRead = () => {
      setNotifications(prev => prev.map(n => n.userId === user.id ? { ...n, read: true } : n));
  }

  return (
    <header className="dashboard-header sticky top-0 z-30 flex items-center justify-between gap-2 px-3 sm:px-6 py-3 bg-white/90 border-b border-slate-200/80 shadow-sm backdrop-blur-xl">
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <h1 className="min-w-0 truncate text-sm sm:text-lg font-bold text-slate-900 tracking-tight">
            <span className="hidden sm:inline">Welcome, </span>{user.name}
          </h1>
          <span className="shrink-0 text-[9px] sm:text-[10px] font-mono uppercase bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 sm:px-2 py-0.5 rounded-full font-semibold">
            {user.role}
          </span>
        </div>
        <p className="hidden sm:block truncate text-[11px] text-slate-500 font-medium">AMS Polytechnic Management Console</p>
      </div>

      <div className="flex shrink-0 items-center space-x-2 sm:space-x-3">
        <div className="relative" ref={notifRef}>
            <button 
                onClick={() => setNotifOpen(!isNotifOpen)}
                className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 shadow-2xs transition-colors" 
                aria-label="Notifications"
            >
                <BellIcon className="w-5 h-5"/>
                {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 h-4 w-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
                        {unreadCount}
                    </span>
                )}
            </button>
            {isNotifOpen && (
                 <div className="notification-popover origin-top-right absolute right-0 mt-2 rounded-2xl shadow-xl bg-white border border-slate-200 focus:outline-none z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                    <div className="p-3.5 bg-slate-50 flex justify-between items-center border-b border-slate-200">
                        <h3 className="font-bold text-xs uppercase tracking-wider text-slate-800">Notifications</h3>
                        {unreadCount > 0 && (
                            <button onClick={handleMarkAllAsRead} className="text-xs font-semibold text-emerald-600 hover:text-emerald-700">Mark all as read</button>
                        )}
                    </div>
                    <div className="py-1 max-h-80 overflow-y-auto divide-y divide-slate-100">
                        {userNotifications.length > 0 ? (
                            userNotifications.map(notif => (
                                <div key={notif.id} className={`px-4 py-3 hover:bg-slate-50 transition-colors ${!notif.read ? 'bg-emerald-50/40' : ''}`}>
                                    <p className="text-xs text-slate-800 font-medium">{notif.message}</p>
                                    <div className="flex justify-between items-center mt-1.5">
                                      <p className="text-[10px] text-slate-400 font-mono">{new Date(notif.date).toLocaleString()}</p>
                                      {!notif.read && (
                                         <button onClick={() => handleMarkAsRead(notif.id)} className="text-[11px] font-semibold text-emerald-600 hover:underline">Mark read</button>
                                      )}
                                    </div>
                                </div>
                            ))
                        ) : (
                            <p className="text-center text-slate-400 py-6 text-xs">No notifications yet.</p>
                        )}
                    </div>
                 </div>
            )}
        </div>

        <div className="relative" ref={dropdownRef}>
          <button 
            onClick={() => setDropdownOpen(!isDropdownOpen)}
            className="flex items-center min-h-[44px] focus:outline-none rounded-xl"
            aria-label="User menu"
            aria-haspopup="true"
          >
            <img 
              className="object-cover w-10 h-10 rounded-xl ring-2 ring-slate-200 shadow-2xs" 
              src={`https://ui-avatars.com/api/?name=${encodeURIComponent(user.name)}&background=0f172a&color=fff&bold=true`}
              alt={`${user.name}'s avatar`}
            />
          </button>
          
          {isDropdownOpen && (
            <div className="origin-top-right absolute right-0 mt-2 w-52 rounded-2xl shadow-xl bg-white border border-slate-200 focus:outline-none z-50 overflow-hidden p-1.5 animate-in fade-in zoom-in-95 duration-150" role="menu">
              <div className="px-3 py-2 border-b border-slate-100 mb-1">
                <p className="font-bold text-xs text-slate-900 truncate">{user.name}</p>
                <p className="text-[11px] text-slate-500 capitalize">{user.role}</p>
              </div>
              {user.role === UserRole.Teacher && (
                 <a 
                   href="#" 
                   onClick={(e) => {
                       e.preventDefault();
                       setActiveView('My Profile');
                       setDropdownOpen(false);
                   }}
                   className="text-slate-700 block px-3 py-2 text-xs font-semibold rounded-xl hover:bg-slate-100 transition-colors" 
                   role="menuitem"
                 >👤 My Profile</a>
              )}
              <button
                onClick={() => {
                  setDropdownOpen(false);
                  onLogout();
                }}
                className="w-full text-left text-red-600 block px-3 py-2 text-xs font-semibold rounded-xl hover:bg-red-50 transition-colors"
                role="menuitem"
              >
                🚪 Logout
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;