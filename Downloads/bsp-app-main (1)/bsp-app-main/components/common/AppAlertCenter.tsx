import React, { useEffect, useState } from 'react';
import {
  AppErrorAlert,
  AppErrorCategory,
  subscribeToAppErrors,
  dismissAppError,
  clearAllAppErrors,
  openErrorModal,
  closeErrorModal,
} from '../../utils/errorMonitor';

const CATEGORY_LABELS: Record<AppErrorCategory, string> = {
  server: 'Server Issue',
  database: 'Database Sync',
  network: 'Connection Issue',
  application: 'Application Error',
  security: 'Security Policy',
};

export const AppAlertCenter: React.FC = () => {
  const [alerts, setAlerts] = useState<AppErrorAlert[]>([]);
  const [modalAlert, setModalAlert] = useState<AppErrorAlert | null>(null);
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    return subscribeToAppErrors((nextAlerts, nextModal) => {
      setAlerts(nextAlerts);
      setModalAlert(prev => {
        if (nextModal?.id !== prev?.id) {
          setShowTechnicalDetails(false);
        }
        return nextModal;
      });
    });
  }, []);

  // Auto-dismiss non-critical warning notifications after 10 seconds
  useEffect(() => {
    const warnings = alerts.filter(a => a.severity === 'warning');
    if (warnings.length === 0) return;

    const timers = warnings.map(w =>
      window.setTimeout(() => {
        dismissAppError(w.id);
      }, 10000)
    );

    return () => {
      timers.forEach(t => window.clearTimeout(t));
    };
  }, [alerts]);

  // Close pop-up modal with Escape key
  useEffect(() => {
    if (!modalAlert) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeErrorModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalAlert]);

  const handleRetry = async (alert: AppErrorAlert) => {
    if (!alert.retryAction) return;
    setRetryingId(alert.id);
    try {
      await alert.retryAction();
      dismissAppError(alert.id);
    } catch {
      // Any new error is captured automatically by the error monitor
    } finally {
      setRetryingId(null);
    }
  };

  const handleCopyDetails = async (alert: AppErrorAlert) => {
    const text = [
      `Title: ${alert.title}`,
      `Category: ${CATEGORY_LABELS[alert.category]}`,
      `Severity: ${alert.severity.toUpperCase()}`,
      alert.statusCode ? `HTTP Status: ${alert.statusCode}` : null,
      alert.endpoint ? `Endpoint: ${alert.endpoint}` : null,
      `Time: ${alert.timestamp}`,
      `Message: ${alert.message}`,
      alert.details ? `Details:\n${alert.details}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(alert.id);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard blocked in restricted sandbox
    }
  };

  if (alerts.length === 0 && !modalAlert) {
    return null;
  }

  return (
    <>
      {/* In-App Floating Notification Stack */}
      {alerts.length > 0 && (
        <section
          aria-label="System error notifications"
          aria-live="assertive"
          className="fixed bottom-4 right-4 z-[99990] flex flex-col gap-2.5 w-[calc(100vw-2rem)] max-w-md pointer-events-none"
        >
          {alerts.length > 1 && (
            <div className="flex justify-end pointer-events-auto">
              <button
                type="button"
                onClick={clearAllAppErrors}
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg shadow-sm hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
              >
                Dismiss All ({alerts.length})
              </button>
            </div>
          )}

          {alerts.slice(0, 3).map(alert => {
            const isWarning = alert.severity === 'warning';
            const iconBg = isWarning
              ? 'bg-amber-50 text-amber-700 border border-amber-200'
              : 'bg-rose-50 text-rose-700 border border-rose-200';

            return (
              <div
                key={alert.id}
                role="alert"
                className="pointer-events-auto bg-white border border-slate-200 rounded-xl shadow-xl p-4 scale-up"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${iconBg}`}
                    aria-hidden="true"
                  >
                    {isWarning ? (
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900 truncate">
                        {alert.title}
                      </h4>
                      <button
                        type="button"
                        onClick={() => dismissAppError(alert.id)}
                        className="text-slate-400 hover:text-slate-700 p-1 rounded-md transition-colors shrink-0"
                        aria-label={`Dismiss ${alert.title}`}
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
                      <span className={isWarning ? 'text-amber-700 font-semibold' : 'text-rose-700 font-semibold'}>
                        {CATEGORY_LABELS[alert.category]}
                      </span>
                      {alert.statusCode && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>HTTP {alert.statusCode}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{alert.timestamp}</span>
                    </div>

                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed break-words">
                      {alert.message}
                    </p>

                    <div className="flex items-center gap-2 mt-3">
                      {alert.retryAction && (
                        <button
                          type="button"
                          onClick={() => handleRetry(alert)}
                          disabled={retryingId === alert.id}
                          className="min-h-[34px] px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                        >
                          {retryingId === alert.id ? 'Retrying...' : 'Retry'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openErrorModal(alert)}
                        className="min-h-[34px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
                      >
                        View Details
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Critical Error / Backend Issue Pop-Up Modal */}
      {modalAlert && (
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm fade-in"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="app-error-modal-title"
          aria-describedby="app-error-modal-desc"
          onClick={e => {
            if (e.target === e.currentTarget) {
              closeErrorModal();
            }
          }}
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden scale-up">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between gap-4 border-b border-slate-800">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    modalAlert.severity === 'warning'
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'bg-rose-500/20 text-rose-400'
                  }`}
                  aria-hidden="true"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <h3 id="app-error-modal-title" className="text-base font-bold text-white truncate">
                    {modalAlert.title}
                  </h3>
                  <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5 truncate">
                    {CATEGORY_LABELS[modalAlert.category]}
                    {modalAlert.statusCode ? ` · HTTP ${modalAlert.statusCode}` : ''}
                    {` · ${modalAlert.timestamp}`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={closeErrorModal}
                className="w-9 h-9 rounded-lg bg-slate-800 text-slate-300 hover:text-white hover:bg-slate-700 flex items-center justify-center transition-colors shrink-0"
                aria-label="Close alert dialog"
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              <p id="app-error-modal-desc" className="text-sm text-slate-700 leading-relaxed">
                {modalAlert.message}
              </p>

              {modalAlert.endpoint && (
                <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-700">Affected Service</span>
                  <code className="font-mono text-slate-800 truncate">{modalAlert.endpoint}</code>
                </div>
              )}

              <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3.5 space-y-1.5">
                <p className="font-semibold text-slate-800">Recommended Actions</p>
                <ul className="list-disc pl-4 space-y-1 text-slate-600">
                  {modalAlert.category === 'network' && (
                    <>
                      <li>Verify your internet connection and ensure the backend server is running.</li>
                      <li>Click Retry Request below once connectivity is restored.</li>
                    </>
                  )}
                  {modalAlert.category === 'server' && (
                    <>
                      <li>The backend server encountered an unexpected error while processing this request.</li>
                      <li>Retry the operation or check server logs if the problem persists.</li>
                    </>
                  )}
                  {modalAlert.category === 'database' && (
                    <>
                      <li>Your local view remains active, but cloud database synchronization is paused.</li>
                      <li>Verify MongoDB Atlas network access and credentials, then retry sync.</li>
                    </>
                  )}
                  {modalAlert.category === 'application' && (
                    <>
                      <li>Review the input values or reload the page if an interface error persists.</li>
                      <li>Copy technical diagnostics below if reporting this issue.</li>
                    </>
                  )}
                  {modalAlert.category === 'security' && (
                    <>
                      <li>Sign in with valid Principal Admin or Faculty credentials if authentication expired.</li>
                      <li>If blocked after repeated wrong attempts or suspicious inputs, contact the Principal Admin to unblock your Device ID.</li>
                    </>
                  )}
                </ul>
              </div>

              {modalAlert.details && (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowTechnicalDetails(prev => !prev)}
                    className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline underline-offset-2"
                  >
                    {showTechnicalDetails ? 'Hide Technical Diagnostics' : 'Show Technical Diagnostics'}
                  </button>
                  {showTechnicalDetails && (
                    <pre className="mt-2 p-3 rounded-lg bg-slate-900 text-slate-200 text-xs font-mono overflow-x-auto max-h-40 whitespace-pre-wrap break-words">
                      {modalAlert.details}
                    </pre>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => handleCopyDetails(modalAlert)}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                {copiedId === modalAlert.id ? 'Copied Diagnostics' : 'Copy Error Details'}
              </button>

              <div className="flex items-center gap-2.5 ml-auto">
                <button
                  type="button"
                  onClick={() => dismissAppError(modalAlert.id)}
                  className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  Dismiss
                </button>
                {modalAlert.retryAction ? (
                  <button
                    type="button"
                    onClick={() => handleRetry(modalAlert)}
                    disabled={retryingId === modalAlert.id}
                    className="min-h-[40px] px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 disabled:opacity-50"
                  >
                    {retryingId === modalAlert.id ? 'Retrying...' : 'Retry Request'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={closeErrorModal}
                    className="min-h-[40px] px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Understood
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default AppAlertCenter;
