import React, { useEffect } from 'react';

interface ConfirmationModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message?: string;
  confirmButtonText?: string;
  confirmButtonColor?: 'red' | 'slate' | 'emerald';
  children?: React.ReactNode;
}

const ConfirmationModal: React.FC<ConfirmationModalProps> = ({ 
  isOpen, 
  onClose, 
  onConfirm, 
  title, 
  message,
  confirmButtonText = 'Confirm',
  confirmButtonColor = 'slate',
  children
}) => {
  // Lock scroll completely on body and documentElement when modal is open
  useEffect(() => {
    if (!isOpen) return;

    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;
    const originalTouchAction = document.body.style.touchAction;

    // Lock scrolling
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    document.body.style.touchAction = 'none';

    // Handle Escape key to close
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
      document.body.style.touchAction = originalTouchAction;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const colorClasses = {
    red: 'bg-rose-600 hover:bg-rose-700 focus:ring-rose-500 shadow-sm shadow-rose-600/30 text-white',
    slate: 'bg-slate-900 hover:bg-slate-800 focus:ring-slate-500 shadow-sm shadow-slate-900/30 text-white',
    emerald: 'bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-500 shadow-sm shadow-emerald-600/30 text-white',
  };

  const badgeIcons = {
    red: (
      <svg className="w-5 h-5 text-rose-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
      </svg>
    ),
    slate: (
      <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
    emerald: (
      <svg className="w-5 h-5 text-emerald-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
      </svg>
    ),
  };

  return (
    <div 
      className="fixed inset-0 z-[99999] flex items-center justify-center p-4 sm:p-6 bg-slate-950/85 backdrop-blur-md overflow-y-auto overscroll-contain animate-fadeIn"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
      style={{ touchAction: 'none' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div 
        className="bg-white rounded-2xl shadow-2xl border border-slate-200/90 w-full max-w-md overflow-hidden relative z-10 my-auto transform transition-all duration-200"
        style={{ touchAction: 'auto' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-slate-800/90 border border-slate-700/70 flex items-center justify-center shadow-xs shrink-0">
              {badgeIcons[confirmButtonColor || 'slate']}
            </div>
            <div className="min-w-0">
              <h3 id="modal-title" className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                {title}
              </h3>
              <p className="text-[11px] text-slate-400 font-medium">Please review before proceeding</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl bg-slate-800/90 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors text-xs font-bold shrink-0 focus:outline-none focus:ring-2 focus:ring-slate-500"
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        {/* Modal Content Body */}
        <div className="p-5 sm:p-6 bg-white space-y-4">
          {children ? (
            children
          ) : (
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">{message}</p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="bg-slate-50 px-5 py-3.5 flex flex-col-reverse sm:flex-row items-center justify-end gap-2.5 border-t border-slate-200">
          <button
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto min-h-[44px] px-5 py-2.5 border border-slate-300 rounded-xl shadow-2xs text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-slate-400"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`w-full sm:w-auto min-h-[44px] px-6 py-2.5 rounded-xl shadow-xs text-xs sm:text-sm font-bold transition-all active:scale-98 focus:outline-none focus:ring-2 ${colorClasses[confirmButtonColor || 'slate']}`}
          >
            {confirmButtonText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmationModal;