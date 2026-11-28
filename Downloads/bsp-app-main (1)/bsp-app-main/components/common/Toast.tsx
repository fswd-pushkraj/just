import React, { useEffect } from 'react';
import { CheckCircleIcon, XCircleIcon, BellIcon, InformationCircleIcon } from './Icons';

interface ToastProps {
    id: number;
    message: string;
    type: 'success' | 'error' | 'warning' | 'info';
    onDismiss: (id: number) => void;
}

const Toast: React.FC<ToastProps> = ({ id, message, type, onDismiss }) => {
    useEffect(() => {
        const timer = setTimeout(() => {
            onDismiss(id);
        }, 6000); // Auto-dismiss after 6 seconds

        return () => {
            clearTimeout(timer);
        };
    }, [id, onDismiss]);

    const ICONS = {
        success: <CheckCircleIcon className="w-6 h-6 text-green-500" />,
        error: <XCircleIcon className="w-6 h-6 text-red-500" />,
        warning: <BellIcon className="w-6 h-6 text-amber-500" />,
        info: <InformationCircleIcon className="w-6 h-6 text-sky-500" />
    };

    const BORDER_COLORS = {
        success: 'border-green-400',
        error: 'border-red-400',
        warning: 'border-amber-400',
        info: 'border-sky-400'
    };
    
    const TITLE = {
        success: 'Success!',
        error: 'Error',
        warning: 'Alert',
        info: 'Information'
    }

    return (
        <div className={`max-w-sm w-full bg-white shadow-lg rounded-lg pointer-events-auto ring-1 ring-black ring-opacity-5 overflow-hidden border-l-4 ${BORDER_COLORS[type]} scale-up`}>
            <div className="p-4">
                <div className="flex items-start">
                    <div className="flex-shrink-0">
                        {ICONS[type]}
                    </div>
                    <div className="ml-3 w-0 flex-1 pt-0.5">
                        <p className="text-sm font-medium text-slate-900">{TITLE[type]}</p>
                        <p className="mt-1 text-sm text-slate-500">{message}</p>
                    </div>
                    <div className="ml-4 flex-shrink-0 flex">
                        <button onClick={() => onDismiss(id)} className="bg-white rounded-md inline-flex text-slate-400 hover:text-slate-500 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500">
                            <span className="sr-only">Close</span>
                            <svg className="h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                                <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                            </svg>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Toast;
