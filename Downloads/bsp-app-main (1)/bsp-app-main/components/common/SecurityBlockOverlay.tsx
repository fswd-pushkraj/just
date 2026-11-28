import React, { useEffect, useState } from 'react';
import {
  SecurityBlockInfo,
  subscribeToSecurityBlock,
  clearSecurityBlock,
  getClientDeviceId,
} from '../../utils/errorMonitor';

function formatCountdown(targetIso: string | null | undefined): string {
  if (!targetIso) return '24:00:00';
  const diff = new Date(targetIso).getTime() - Date.now();
  if (diff <= 0) return '00:00:00';
  const totalSeconds = Math.floor(diff / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return [hours, minutes, seconds].map(n => String(n).padStart(2, '0')).join(':');
}

export const SecurityBlockOverlay: React.FC = () => {
  const [blockInfo, setBlockInfo] = useState<SecurityBlockInfo | null>(null);
  const [countdown, setCountdown] = useState<string>('24:00:00');
  const [checking, setChecking] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [copiedDeviceId, setCopiedDeviceId] = useState<boolean>(false);

  useEffect(() => {
    return subscribeToSecurityBlock(info => {
      setBlockInfo(info);
      setStatusMessage('');
      if (info?.blockedUntil) {
        setCountdown(formatCountdown(info.blockedUntil));
      }
    });
  }, []);

  useEffect(() => {
    if (!blockInfo?.blocked) return;
    let ticks = 0;
    const timer = window.setInterval(() => {
      const formatted = formatCountdown(blockInfo.blockedUntil);
      setCountdown(formatted);
      ticks += 1;
      if (formatted === '00:00:00' || ticks % 10 === 0) {
        handleCheckStatus(true);
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [blockInfo]);

  const handleCheckStatus = async (silent = false) => {
    if (!silent) {
      setChecking(true);
      setStatusMessage('');
    }
    try {
      const res = await fetch('/api/auth/session', {
        headers: { 'X-Device-ID': getClientDeviceId() },
        credentials: 'same-origin',
      });
      if (res.ok) {
        const data = await res.json();
        if (!data.blocked) {
          clearSecurityBlock();
          return;
        }
        if (!silent) {
          setStatusMessage('Block is still active. Ask the Principal Administrator to unblock this Device ID.');
        }
      }
    } catch {
      if (!silent) {
        setStatusMessage('Unable to verify unblock status with server.');
      }
    } finally {
      if (!silent) {
        setChecking(false);
      }
    }
  };

  const handleCopyDeviceId = async () => {
    const id = blockInfo?.deviceId || getClientDeviceId();
    try {
      await navigator.clipboard.writeText(id);
      setCopiedDeviceId(true);
      window.setTimeout(() => setCopiedDeviceId(false), 2500);
    } catch {
      // ignore clipboard fallback
    }
  };

  if (!blockInfo?.blocked) {
    return null;
  }

  const unlockFormatted = blockInfo.blockedUntil
    ? new Date(blockInfo.blockedUntil).toLocaleString()
    : '24 hours from block time';

  return (
    <div
      className="fixed inset-0 z-[100000] bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="security-block-title"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden">
        <div className="bg-slate-900 text-white px-6 py-5 border-b border-slate-800 flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
            <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
              />
            </svg>
          </div>
          <div>
            <h2 id="security-block-title" className="text-lg font-bold tracking-tight text-white">
              Access Temporarily Blocked
            </h2>
            <p className="text-xs text-rose-300 font-mono tabular-nums mt-0.5">
              SECURITY LOCK · OFFENSE #{blockInfo.offenseCount || 1} · {blockInfo.blockDurationHours || 24}H DURATION
            </p>
          </div>
        </div>

        <div className="p-6 space-y-5">
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 space-y-1">
            <p className="font-bold text-sm text-rose-950">Security Policy Triggered</p>
            <p className="leading-relaxed">
              {blockInfo.reason || 'Suspicious activity or 3 consecutive incorrect login attempts detected.'}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Time Remaining
              </p>
              <p className="text-2xl font-mono font-bold text-slate-900 tabular-nums mt-1">
                {countdown}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                Unlocks Automatically
              </p>
              <p className="text-xs font-mono font-semibold text-slate-900 mt-2">
                {unlockFormatted}
              </p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <span className="font-semibold text-slate-600">Detected Device ID</span>
              <div className="flex items-center gap-1.5">
                <code className="font-mono text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200 break-all">
                  {blockInfo.deviceId || getClientDeviceId()}
                </code>
                <button
                  type="button"
                  onClick={handleCopyDeviceId}
                  className="px-2 py-0.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold text-[11px] cursor-pointer"
                >
                  {copiedDeviceId ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            {blockInfo.ip && (
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-600">Client IP Address</span>
                <code className="font-mono text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
                  {blockInfo.ip}
                </code>
              </div>
            )}
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            If you are an authorized faculty member or student locked out by mistake, share your{' '}
            <strong className="text-slate-900">Device ID</strong> with the Principal Administrator to unblock access immediately from the Admin Security Center. Repeat violations multiply lock duration.
          </p>

          {statusMessage && (
            <p className="text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
              {statusMessage}
            </p>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => handleCheckStatus(false)}
            disabled={checking}
            className="min-h-[42px] px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
          >
            {checking ? 'Checking Server...' : 'Check If Unblocked'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SecurityBlockOverlay;
