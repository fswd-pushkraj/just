import React, { useState, useEffect } from 'react';
import { reportAppError } from '../../utils/errorMonitor';

interface MaskedMongoTarget {
  username: string;
  host: string;
  dbName: string;
}

interface DbStatus {
  connected: boolean;
  uriConfigured: boolean;
  error?: string | null;
  message?: string;
  target?: MaskedMongoTarget | null;
}

export const DbStatusBanner: React.FC = () => {
  const [status, setStatus] = useState<DbStatus | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [retryFeedback, setRetryFeedback] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const fetchStatus = async () => {
    try {
      const res = await fetch('/api/db-status');
      if (res.ok) {
        const data = await res.json();
        setStatus(data);
      }
    } catch (_) {}
  };

  useEffect(() => {
    fetchStatus();
    // Poll status occasionally if trying to connect
    const interval = setInterval(fetchStatus, 15000);
    return () => clearInterval(interval);
  }, []);

  const handleRetry = async (fromModal = false) => {
    setRetrying(true);
    setRetryFeedback(null);
    try {
      const res = await fetch('/api/db-retry', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data.status) {
          setStatus(data.status);
        }
        if (data.success) {
          setRetryFeedback(null);
          setShowModal(false);
          return;
        }

        const errText = String(data.status?.error || data.error || '');
        const isConfigOrAuthIssue =
          errText.toLowerCase().includes('auth') ||
          errText.includes('whitelist') ||
          errText.includes('Could not connect') ||
          data.status?.uriConfigured === false;

        if (isConfigOrAuthIssue) {
          setRetryFeedback(
            data.status?.message ||
              errText ||
              'MongoDB Atlas rejected the configured credentials. Verify Database Access & MONGODB_URI.'
          );
          if (!fromModal) {
            setShowModal(true);
          }
        } else {
          reportAppError({
            title: 'Database Reconnection Failed',
            message:
              data.status?.message ||
              errText ||
              'Unable to connect to MongoDB Atlas. Please check Atlas Network Access and Database Access settings.',
            category: 'database',
            severity: 'error',
            endpoint: '/api/db-retry',
            details: errText || undefined,
            showPopupModal: true,
            retryAction: () => handleRetry(false),
          });
        }
      }
    } catch (err: any) {
      reportAppError({
        title: 'Backend Server Unreachable',
        message: err?.message || 'Unable to reach backend server to retry MongoDB connection.',
        category: 'network',
        severity: 'critical',
        endpoint: '/api/db-retry',
        showPopupModal: true,
        retryAction: () => handleRetry(false),
      });
    } finally {
      setRetrying(false);
      fetchStatus();
    }
  };

  // Wait for first status poll or user dismiss
  if (!status || dismissed) {
    return null;
  }

  if (!status.uriConfigured) {
    return (
      <aside aria-label="MongoDB environment secret notice" className="bg-slate-900 text-slate-200 border-b border-slate-800 px-3.5 py-2 text-xs">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-amber-300">Environment Secret Required:</span>
            <span className="text-slate-300">
              Set <code className="font-mono text-white bg-slate-800 px-1.5 py-0.5 rounded">MONGODB_URI</code> in Environment Secrets to connect MongoDB Atlas securely. Running in local fallback mode.
            </span>
          </div>
          <button
            onClick={() => setDismissed(true)}
            className="text-slate-400 hover:text-white px-1.5 py-0.5 text-xs shrink-0"
            aria-label="Dismiss banner"
          >
            ✕
          </button>
        </div>
      </aside>
    );
  }

  // If connected, show a brief success bar
  if (status.connected) {
    return (
      <aside aria-label="MongoDB live sync notice" className="bg-emerald-900 text-emerald-100 text-[11px] px-3.5 py-1.5 flex items-center justify-between border-b border-emerald-800 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
          <span className="font-semibold text-white">MongoDB Atlas Connected:</span>
          <span className="text-emerald-200">
            Live cloud database active & auto-syncing{status.target ? ` (${status.target.host})` : ''}.
          </span>
        </div>
        <button 
          onClick={() => setDismissed(true)} 
          className="text-emerald-300 hover:text-white text-xs px-1.5 py-0.5 rounded transition-colors"
          aria-label="Dismiss banner"
        >
          ✕
        </button>
      </aside>
    );
  }

  // If URI configured but not connected (IP whitelist, authentication, or unreachable)
  const isWhitelistIssue = Boolean(status.error?.includes('whitelist') || status.error?.includes('Could not connect'));
  const isAuthIssue = Boolean(status.error?.toLowerCase().includes('auth'));

  return (
    <>
      <aside aria-label="MongoDB Atlas connection status warning" className="bg-amber-950 text-amber-100 border-b border-amber-800/80 px-3.5 py-2.5 text-xs shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5">
          <div className="flex items-start gap-2.5">
            <span className="text-base shrink-0 leading-none mt-0.5">⚠️</span>
            <div>
              <p className="font-bold text-amber-200 leading-tight">
                {isWhitelistIssue 
                  ? 'MongoDB Atlas IP Whitelist Required' 
                  : isAuthIssue 
                  ? 'MongoDB Atlas Authentication Failed' 
                  : 'MongoDB Connection Notice'}
              </p>
              <p className="text-[11px] text-amber-300/90 leading-tight mt-0.5">
                {isWhitelistIssue 
                  ? 'Atlas is blocking the connection because IP 0.0.0.0/0 is missing. App is safely operating in offline local-storage fallback.' 
                  : isAuthIssue
                  ? `Atlas rejected password for user "${status.target?.username || 'configured user'}" on "${status.target?.host || 'cluster'}". App is safely operating in local-storage fallback.`
                  : status.message || 'Connecting to database...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {(isWhitelistIssue || isAuthIssue) && (
              <button
                onClick={() => {
                  setRetryFeedback(null);
                  setShowModal(true);
                }}
                className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors shadow-2xs"
              >
                Quick Fix ({isAuthIssue ? 'Database Access' : '3 Steps'})
              </button>
            )}
            <button
              onClick={() => handleRetry(false)}
              disabled={retrying}
              className="px-2.5 py-1 text-[11px] font-semibold rounded-lg bg-amber-900/80 hover:bg-amber-800 text-amber-200 border border-amber-700/80 transition-colors disabled:opacity-50"
            >
              {retrying ? 'Retrying...' : 'Retry Connection'}
            </button>
            <button
              onClick={() => setDismissed(true)}
              className="text-amber-400 hover:text-white px-1.5 py-1 text-xs"
              title="Dismiss for this session"
            >
              ✕
            </button>
          </div>
        </div>
      </aside>

      {/* Quick Fix Instructions Modal */}
      {showModal && (
        <div 
          className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-fadeIn"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold text-sm">
                  ⚡
                </div>
                <div>
                  <h3 className="font-bold text-white text-sm sm:text-base">
                    {isAuthIssue ? 'Fix MongoDB Atlas Database Credentials' : 'Allow MongoDB Atlas Cloud Access'}
                  </h3>
                  <p className="text-[11px] text-slate-400">Live connection diagnostics &amp; resolution steps</p>
                </div>
              </div>
              <button 
                onClick={() => setShowModal(false)}
                className="w-7 h-7 rounded-lg bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center text-xs"
              >
                ✕
              </button>
            </div>

            <div className="p-5 sm:p-6 space-y-4 text-xs sm:text-sm text-slate-700">
              {status.target && (
                <div className="bg-slate-900 text-slate-200 rounded-xl p-3 border border-slate-800 text-[11px] font-mono space-y-1">
                  <div className="text-slate-400 uppercase tracking-wider text-[10px] font-sans font-semibold">
                    Active Server Secret Target (Password Hidden)
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    <span>User: <strong className="text-amber-300">{status.target.username}</strong></span>
                    <span>Cluster: <strong className="text-emerald-300">{status.target.host}</strong></span>
                    <span>DB: <strong className="text-sky-300">{status.target.dbName}</strong></span>
                  </div>
                </div>
              )}

              {retryFeedback && (
                <div className="bg-rose-50 text-rose-800 p-3 rounded-xl border border-rose-200 text-xs leading-relaxed">
                  <strong>Retry Result:</strong> {retryFeedback}
                </div>
              )}

              {isAuthIssue ? (
                <>
                  <p className="text-slate-600 leading-relaxed">
                    MongoDB Atlas returned <code className="font-mono text-rose-600 bg-rose-50 px-1 py-0.5 rounded">bad auth : authentication failed</code>. That means the username or password inside your <code className="font-mono bg-slate-100 px-1 py-0.5 rounded">MONGODB_URI</code> secret does not match Atlas:
                  </p>

                  <ol className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                    <li className="flex gap-2.5 items-start">
                      <span className="w-5 h-5 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">1</span>
                      <span>Sign in at <strong><a href="https://cloud.mongodb.com" target="_blank" rel="noreferrer" className="text-emerald-700 underline">cloud.mongodb.com</a></strong> and open <strong>Security → Database Access</strong>.</span>
                    </li>
                    <li className="flex gap-2.5 items-start">
                      <span className="w-5 h-5 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">2</span>
                      <span>Locate user <strong>{status.target?.username || 'your DB user'}</strong>, click <strong>Edit → Edit Password</strong>, set a new alphanumeric password (avoid <code className="font-mono bg-white px-1 rounded">@ : / ? #</code>), and save with <strong>Read and write to any database</strong>.</span>
                    </li>
                    <li className="flex gap-2.5 items-start">
                      <span className="w-5 h-5 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">3</span>
                      <span>Wait ~30 seconds for Atlas to propagate, then update <code className="font-mono bg-white px-1 rounded">MONGODB_URI</code> in <strong>Environment Secrets</strong> with that new password and restart the app.</span>
                    </li>
                  </ol>
                </>
              ) : (
                <>
                  <p className="text-slate-600 leading-relaxed">
                    MongoDB Atlas clusters block external connections by default until you add an IP rule:
                  </p>

                  <ol className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs">
                    <li className="flex gap-2.5 items-start">
                      <span className="w-5 h-5 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">1</span>
                      <span>Open <strong><a href="https://cloud.mongodb.com" target="_blank" rel="noreferrer" className="text-emerald-700 underline">cloud.mongodb.com</a></strong> and sign in.</span>
                    </li>
                    <li className="flex gap-2.5 items-start">
                      <span className="w-5 h-5 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">2</span>
                      <span>In the left sidebar under <strong>Security</strong>, click <strong>Network Access</strong>.</span>
                    </li>
                    <li className="flex gap-2.5 items-start">
                      <span className="w-5 h-5 rounded-full bg-slate-900 text-white font-bold flex items-center justify-center shrink-0 text-[10px]">3</span>
                      <span>Click <strong>+ Add IP Address</strong>, then click <strong>ALLOW ACCESS FROM ANYWHERE</strong> (<code className="bg-white px-1.5 py-0.5 rounded border border-slate-300 font-mono text-[11px]">0.0.0.0/0</code>) and click <strong>Confirm</strong>.</span>
                    </li>
                  </ol>

                  <div className="bg-emerald-50 text-emerald-800 p-3 rounded-xl border border-emerald-200 text-xs flex items-center gap-2">
                    <span>✅</span>
                    <span>Once added in Atlas, click <strong>Retry Connection Now</strong> below to immediately sync your database!</span>
                  </div>
                </>
              )}
            </div>

            <div className="bg-slate-50 px-5 py-3.5 flex items-center justify-end gap-2.5 border-t border-slate-200">
              <button
                onClick={() => setShowModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => handleRetry(true)}
                disabled={retrying}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors disabled:opacity-50"
              >
                {retrying ? 'Connecting...' : 'Retry Connection Now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default DbStatusBanner;
