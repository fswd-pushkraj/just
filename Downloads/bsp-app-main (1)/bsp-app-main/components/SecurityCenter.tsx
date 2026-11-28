import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Card from './common/Card';
import { apiRequest, getClientDeviceId } from '../utils/errorMonitor';

interface BlockRecord {
  clientKey: string;
  ip: string;
  deviceId: string;
  failedAttempts: number;
  offenseCount: number;
  isBlocked: boolean;
  blockedAt: string | null;
  blockedUntil: string | null;
  blockDurationHours: number;
  reason: string;
  lastAttemptAt: string;
  lastRoute: string;
  unblockedBy: string;
  unblockedAt: string | null;
}

interface SecurityEventItem {
  id: string;
  timestamp: string;
  eventType: string;
  severity: 'info' | 'warning' | 'critical';
  ip: string;
  deviceId: string;
  route: string;
  details: string;
  offenseCount: number;
}

interface SecurityStats {
  activeBlocks: number;
  totalRecordedClients: number;
  repeatOffenders: number;
  failedLoginsCount: number;
  suspiciousEventsCount: number;
}

type StatusFilter = 'all' | 'blocked' | 'unblocked' | 'warning';

export const SecurityCenter: React.FC = () => {
  const [clients, setClients] = useState<BlockRecord[]>([]);
  const [events, setEvents] = useState<SecurityEventItem[]>([]);
  const [stats, setStats] = useState<SecurityStats>({
    activeBlocks: 0,
    totalRecordedClients: 0,
    repeatOffenders: 0,
    failedLoginsCount: 0,
    suspiciousEventsCount: 0,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [unblockingKey, setUnblockingKey] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  const currentDeviceId = useMemo(() => getClientDeviceId(), []);

  const loadOverview = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setErrorMsg('');
    const res = await apiRequest<any>('/api/admin/security/overview', undefined, 'Load Security Center');
    if (res.ok && res.data) {
      setClients(res.data.clients || []);
      setEvents(res.data.events || []);
      if (res.data.stats) setStats(res.data.stats);
    } else if (!silent) {
      setErrorMsg(res.error || 'Unable to load security telemetry. Ensure you are signed in as Principal Admin.');
    }
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    loadOverview(false);
    const interval = window.setInterval(() => {
      loadOverview(true);
    }, 10000);
    return () => window.clearInterval(interval);
  }, [loadOverview]);

  const handleUnblock = async (clientKey: string, resetOffenses: boolean) => {
    setUnblockingKey(clientKey);
    setErrorMsg('');
    setToastMsg('');
    const res = await apiRequest<any>(
      '/api/admin/security/unblock',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientKey, resetOffenses }),
      },
      'Unblock Client'
    );
    if (res.ok) {
      setToastMsg(
        resetOffenses
          ? 'Client unblocked and offense escalation counter reset.'
          : 'Client unblocked immediately. Repeat offense multiplier history retained.'
      );
      await loadOverview();
      window.setTimeout(() => setToastMsg(''), 5000);
    } else {
      setErrorMsg(res.error || 'Failed to unblock client.');
    }
    setUnblockingKey(null);
  };

  const filteredClients = useMemo(() => {
    return clients.filter(c => {
      if (statusFilter === 'blocked' && !c.isBlocked) return false;
      if (statusFilter === 'unblocked' && (c.isBlocked || !c.unblockedAt)) return false;
      if (statusFilter === 'warning' && (c.isBlocked || c.failedAttempts === 0)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          c.ip.toLowerCase().includes(q) ||
          c.deviceId.toLowerCase().includes(q) ||
          c.reason.toLowerCase().includes(q) ||
          c.lastRoute.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [clients, statusFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
            Security &amp; Intrusion Control Center
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Monitor 3-strike brute-force lockouts, suspicious payload blocks, escalating 24h cooldowns, and unblock devices.
          </p>
        </div>
        <button
          type="button"
          onClick={() => loadOverview(false)}
          disabled={loading}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition-colors disabled:opacity-50 self-start sm:self-auto cursor-pointer"
        >
          {loading ? 'Refreshing...' : 'Refresh Security Data'}
        </button>
      </div>

      {stats.activeBlocks > 0 && statusFilter !== 'blocked' && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div>
            <p className="font-bold text-rose-950">
              {stats.activeBlocks} device{stats.activeBlocks === 1 ? '' : 's'} / IP{stats.activeBlocks === 1 ? '' : 's'} currently blocked
            </p>
            <p className="text-rose-800 mt-0.5">
              Blocked clients appear at the top of the table below. Use &ldquo;Unblock Now&rdquo; to restore access immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setStatusFilter('blocked')}
            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-800 text-white font-semibold text-xs shrink-0 self-start sm:self-auto cursor-pointer"
          >
            Show Active Blocks Only
          </button>
        </div>
      )}

      {toastMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between">
          <span>{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg('')} className="text-emerald-700 hover:text-emerald-950 px-2">
            ✕
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 text-xs font-semibold">
          {errorMsg}
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Active Blocks</p>
          <p className="text-3xl font-mono font-bold text-rose-700 tabular-nums mt-2">
            {stats.activeBlocks}
          </p>
          <p className="text-xs text-slate-500 mt-1">IP / Devices currently locked</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Repeat Offenders</p>
          <p className="text-3xl font-mono font-bold text-amber-700 tabular-nums mt-2">
            {stats.repeatOffenders}
          </p>
          <p className="text-xs text-slate-500 mt-1">Clients with 2x+ escalated duration</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Failed Auth Strikes</p>
          <p className="text-3xl font-mono font-bold text-slate-900 tabular-nums mt-2">
            {stats.failedLoginsCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">3 wrong attempts trigger 24h lock</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Blocked Threats</p>
          <p className="text-3xl font-mono font-bold text-slate-900 tabular-nums mt-2">
            {stats.suspiciousEventsCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">Injection &amp; mass-assignment probes</p>
        </Card>
      </div>

      {/* Blocked Clients Table */}
      <Card>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div>
            <h3 className="text-base font-bold text-slate-900">Tracked Devices &amp; Blocked IPs</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Base lockout is 24h on 3 wrong attempts or suspicious payload; repeats double (24h → 48h → 96h).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Search IP, Device ID, reason..."
              className="min-h-[38px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value as StatusFilter)}
              className="min-h-[38px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <option value="all">All Clients ({clients.length})</option>
              <option value="blocked">Active Blocks ({clients.filter(c => c.isBlocked).length})</option>
              <option value="warning">With Failed Strikes</option>
              <option value="unblocked">Manually Unblocked</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto mt-4">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 uppercase tracking-wider">IP &amp; Device ID</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 uppercase tracking-wider">Escalation</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 uppercase tracking-wider">Reason / Last Activity</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-600 uppercase tracking-wider">Blocked Until</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-600 uppercase tracking-wider">Admin Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No client security records match this filter.
                  </td>
                </tr>
              ) : (
                filteredClients.map(client => (
                  <tr
                    key={client.clientKey}
                    className={client.isBlocked ? 'bg-rose-50/40 hover:bg-rose-50/70' : 'hover:bg-slate-50/80'}
                  >
                    <td className="px-4 py-3 font-mono text-slate-900">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{client.ip}</span>
                        {client.deviceId === currentDeviceId && (
                          <span className="text-[10px] font-sans font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded">
                            This Browser
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 break-all max-w-[230px]" title={client.deviceId}>
                        {client.deviceId}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums">
                      {client.isBlocked ? (
                        <span className="text-rose-700 font-bold">BLOCKED</span>
                      ) : client.unblockedAt ? (
                        <span className="text-emerald-700 font-semibold">UNBLOCKED</span>
                      ) : (
                        <span className="text-slate-600 font-medium">ACTIVE</span>
                      )}
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Strikes: {client.failedAttempts}/3
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums text-slate-800">
                      <div>Offense #{client.offenseCount}</div>
                      <div className="text-[11px] text-slate-500">
                        Next/Curr: {client.blockDurationHours}h
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 max-w-xs">
                      <div className="font-medium text-slate-900 break-words">
                        {client.reason || 'Normal auth tracking'}
                      </div>
                      {client.lastRoute && (
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                          Route: {client.lastRoute}
                        </div>
                      )}
                      {client.unblockedBy && !client.isBlocked && (
                        <div className="text-[11px] text-emerald-700 mt-0.5">
                          Unblocked by {client.unblockedBy}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap font-mono tabular-nums text-slate-700">
                      {client.isBlocked && client.blockedUntil
                        ? new Date(client.blockedUntil).toLocaleString()
                        : '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-2">
                        {client.isBlocked && (
                          <button
                            type="button"
                            onClick={() => handleUnblock(client.clientKey, false)}
                            disabled={unblockingKey === client.clientKey}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                          >
                            {unblockingKey === client.clientKey ? 'Unblocking...' : 'Unblock Now'}
                          </button>
                        )}
                        {(client.isBlocked || client.offenseCount > 0 || client.failedAttempts > 0) && (
                          <button
                            type="button"
                            onClick={() => handleUnblock(client.clientKey, true)}
                            disabled={unblockingKey === client.clientKey}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                            title="Unblock and reset repeat offense multiplier back to 0"
                          >
                            Reset Strikes
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Recent Security Audit Events */}
      <Card>
        <div className="pb-3 border-b border-slate-200">
          <h3 className="text-base font-bold text-slate-900">Security Audit Trail</h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time server telemetry stored in MongoDB covering auth attempts, blocked injections, and unblocks.
          </p>
        </div>

        <div className="overflow-x-auto mt-4">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider">Time</th>
                <th className="px-4 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider">Event</th>
                <th className="px-4 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider">Client</th>
                <th className="px-4 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider">Route</th>
                <th className="px-4 py-2.5 text-left font-semibold text-slate-600 uppercase tracking-wider">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 bg-white">
              {events.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                    No security events recorded yet.
                  </td>
                </tr>
              ) : (
                events.slice(0, 40).map(evt => (
                  <tr key={evt.id} className="hover:bg-slate-50/80">
                    <td className="px-4 py-2.5 whitespace-nowrap font-mono tabular-nums text-slate-500">
                      {new Date(evt.timestamp).toLocaleString()}
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap font-mono font-bold">
                      <span
                        className={
                          evt.severity === 'critical'
                            ? 'text-rose-700'
                            : evt.severity === 'warning'
                            ? 'text-amber-700'
                            : 'text-slate-700'
                        }
                      >
                        {evt.eventType}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap font-mono text-slate-700">
                      <div>{evt.ip}</div>
                      <div className="text-[10px] text-slate-400 truncate max-w-[140px]">{evt.deviceId}</div>
                    </td>
                    <td className="px-4 py-2.5 whitespace-nowrap font-mono text-slate-600">{evt.route}</td>
                    <td className="px-4 py-2.5 text-slate-700 break-words max-w-md">{evt.details}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};

export default SecurityCenter;
