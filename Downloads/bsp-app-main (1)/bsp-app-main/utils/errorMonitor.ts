export type AppErrorCategory = 'server' | 'database' | 'network' | 'application' | 'security';
export type AppErrorSeverity = 'critical' | 'error' | 'warning';

export interface AppErrorAlert {
  id: string;
  title: string;
  message: string;
  category: AppErrorCategory;
  severity: AppErrorSeverity;
  statusCode?: number;
  endpoint?: string;
  details?: string;
  timestamp: string;
  showPopupModal?: boolean;
  retryAction?: () => Promise<void> | void;
}

export interface SecurityBlockInfo {
  blocked: boolean;
  reason?: string;
  offenseCount?: number;
  blockDurationHours?: number;
  blockedUntil?: string | null;
  ip?: string;
  deviceId?: string;
}

export type NewAppErrorInput = Omit<AppErrorAlert, 'id' | 'timestamp'>;

type ErrorListener = (alerts: AppErrorAlert[], latestModalAlert: AppErrorAlert | null) => void;
type BlockListener = (blockInfo: SecurityBlockInfo | null) => void;

let alerts: AppErrorAlert[] = [];
let activeModalAlert: AppErrorAlert | null = null;
let activeSecurityBlock: SecurityBlockInfo | null = null;
const listeners = new Set<ErrorListener>();
const blockListeners = new Set<BlockListener>();
const recentSignatures = new Map<string, number>();

let nativeFetchRef: typeof window.fetch | null = null;
let monitorInstalled = false;
let lastDbOnlineState: boolean | null = null;

/**
 * Generates and persists a stable per-browser Device ID sent in X-Device-ID header.
 */
export function getClientDeviceId(): string {
  if (typeof window === 'undefined') return 'server-ssr';
  const STORAGE_KEY = 'ams_device_id';
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && /^[a-zA-Z0-9_-]{8,64}$/.test(existing)) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `dev-${crypto.randomUUID()}`
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(STORAGE_KEY, generated);
    return generated;
  } catch {
    return 'dev-ephemeral';
  }
}

const SESSION_TOKEN_STORAGE_KEY = 'ams_session_token';

export function getClientSessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(SESSION_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setClientSessionToken(token: string | null | undefined): void {
  if (typeof window === 'undefined') return;
  try {
    if (token && token.includes('.')) {
      window.sessionStorage.setItem(SESSION_TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(SESSION_TOKEN_STORAGE_KEY);
    }
  } catch {
    // ignore storage restriction
  }
}

export function clearClientSessionToken(): void {
  setClientSessionToken(null);
}

function emit() {
  const snapshot = [...alerts];
  listeners.forEach(listener => {
    try {
      listener(snapshot, activeModalAlert);
    } catch (_) {
      // Never throw inside error subscriber
    }
  });
}

function emitBlock() {
  blockListeners.forEach(listener => {
    try {
      listener(activeSecurityBlock);
    } catch (_) {
      // ignore
    }
  });
}

export function subscribeToSecurityBlock(listener: BlockListener): () => void {
  blockListeners.add(listener);
  listener(activeSecurityBlock);
  return () => {
    blockListeners.delete(listener);
  };
}

export function setSecurityBlock(info: SecurityBlockInfo | null): void {
  activeSecurityBlock = info && info.blocked ? info : null;
  emitBlock();
}

export function clearSecurityBlock(): void {
  activeSecurityBlock = null;
  emitBlock();
}

function buildSignature(input: NewAppErrorInput): string {
  return `${input.category}|${input.statusCode ?? ''}|${input.endpoint ?? ''}|${input.title}|${input.message}`;
}

export function subscribeToAppErrors(listener: ErrorListener): () => void {
  listeners.add(listener);
  listener([...alerts], activeModalAlert);
  return () => {
    listeners.delete(listener);
  };
}

export function reportAppError(input: NewAppErrorInput): AppErrorAlert | null {
  const now = Date.now();
  const signature = buildSignature(input);
  const lastSeen = recentSignatures.get(signature);

  if (lastSeen && now - lastSeen < 5000) {
    return null;
  }
  recentSignatures.set(signature, now);

  if (recentSignatures.size > 40) {
    for (const [key, ts] of recentSignatures.entries()) {
      if (now - ts > 30000) recentSignatures.delete(key);
    }
  }

  const alert: AppErrorAlert = {
    ...input,
    id: `err-${now}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }),
  };

  alerts = [alert, ...alerts].slice(0, 8);

  if (input.showPopupModal || input.severity === 'critical') {
    activeModalAlert = alert;
  }

  emit();
  return alert;
}

export function openErrorModal(alert: AppErrorAlert): void {
  activeModalAlert = alert;
  emit();
}

export function closeErrorModal(): void {
  activeModalAlert = null;
  emit();
}

export function dismissAppError(id: string): void {
  alerts = alerts.filter(a => a.id !== id);
  if (activeModalAlert?.id === id) {
    activeModalAlert = null;
  }
  emit();
}

export function clearAllAppErrors(): void {
  alerts = [];
  activeModalAlert = null;
  emit();
}

function formatEndpointLabel(urlStr: string): string {
  try {
    const u = new URL(urlStr, window.location.origin);
    return u.pathname;
  } catch {
    return urlStr;
  }
}

function shouldIgnoreRuntimeMessage(msg: string): boolean {
  const lower = msg.toLowerCase();
  return (
    lower.includes('resizeobserver loop') ||
    lower.includes('websocket') ||
    lower.includes('hmr') ||
    lower.includes('vite')
  );
}

function attachSecurityHeaders(init?: RequestInit): RequestInit {
  const headers = new Headers(init?.headers || undefined);
  if (!headers.has('X-Device-ID')) {
    headers.set('X-Device-ID', getClientDeviceId());
  }
  const token = getClientSessionToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  return {
    ...init,
    credentials: init?.credentials || 'same-origin',
    headers,
  };
}

/**
 * Helper for explicit backend API calls with automatic Device-ID & popup notifications
 */
export async function apiRequest<T = any>(
  url: string,
  options?: RequestInit,
  contextLabel?: string,
  suppressInlineAuthPopup = false
): Promise<{ ok: boolean; status?: number; data?: T; error?: string }> {
  const fetchFn = nativeFetchRef || window.fetch.bind(window);
  const secureInit = attachSecurityHeaders(options);

  try {
    const response = await fetchFn(url, secureInit);
    let payload: any = null;
    try {
      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('application/json')) {
        payload = await response.json();
      } else {
        const text = await response.text();
        if (text) payload = { message: text.slice(0, 300) };
      }
    } catch {
      // Non-JSON response
    }

    if (response.ok && (url.includes('/api/auth/login') || url.includes('/api/auth/setup-admin')) && payload?.token) {
      setClientSessionToken(payload.token);
    }
    if (url.includes('/api/auth/logout') || (response.status === 401 && !url.includes('/api/auth/login'))) {
      clearClientSessionToken();
    }

    if (response.status === 403 && payload?.blocked) {
      setSecurityBlock({
        blocked: true,
        reason: payload.reason,
        offenseCount: payload.offenseCount,
        blockDurationHours: payload.blockDurationHours,
        blockedUntil: payload.blockedUntil,
        ip: payload.ip,
        deviceId: payload.deviceId || getClientDeviceId(),
      });
    }

    if (!response.ok) {
      const serverMsg =
        payload?.error ||
        payload?.message ||
        `Server responded with HTTP ${response.status} ${response.statusText}`;

      const isExpectedAuthFail = suppressInlineAuthPopup && response.status === 401;
      if (!isExpectedAuthFail) {
        reportAppError({
          title:
            response.status === 403 && payload?.blocked
              ? 'Security Block Activated'
              : contextLabel
              ? `${contextLabel} Failed`
              : 'Backend Server Error',
          message: serverMsg,
          category:
            response.status === 401 || response.status === 403 || response.status === 429
              ? 'security'
              : response.status >= 500
              ? 'server'
              : 'application',
          severity:
            response.status >= 500 || (response.status === 403 && payload?.blocked) ? 'critical' : 'error',
          statusCode: response.status,
          endpoint: formatEndpointLabel(url),
          details: payload ? JSON.stringify(payload, null, 2) : undefined,
          showPopupModal: response.status >= 500 || Boolean(payload?.blocked),
          retryAction:
            response.status === 403 || response.status === 401
              ? undefined
              : async () => {
                  await apiRequest(url, options, contextLabel, suppressInlineAuthPopup);
                },
        });
      }
      return { ok: false, status: response.status, data: payload, error: serverMsg };
    }

    if (payload && payload.persistedToDb === false) {
      reportAppError({
        title: 'Database Sync Warning',
        message:
          payload.warning ||
          'Database is currently offline. Your changes were saved locally in this browser only.',
        category: 'database',
        severity: 'warning',
        endpoint: formatEndpointLabel(url),
        details: JSON.stringify(payload, null, 2),
        retryAction: async () => {
          await apiRequest(url, options, contextLabel);
        },
      });
    }

    return { ok: true, status: response.status, data: payload };
  } catch (err: any) {
    const errMsg = err?.message || 'Unable to reach the backend server.';
    reportAppError({
      title: contextLabel ? `${contextLabel} Unreachable` : 'Backend Connection Lost',
      message: navigator.onLine
        ? 'Could not connect to the backend server. Please verify the server is running and try again.'
        : 'Your device appears to be offline. Changes could not reach the server.',
      category: 'network',
      severity: 'critical',
      endpoint: formatEndpointLabel(url),
      details: errMsg,
      showPopupModal: true,
      retryAction: async () => {
        await apiRequest(url, options, contextLabel);
      },
    });
    return { ok: false, error: errMsg };
  }
}

/**
 * Installs global listeners for /api/* fetch headers/failures, JS runtime errors,
 * unhandled promise rejections, and offline/online transitions.
 */
export function installGlobalErrorMonitor(): () => void {
  if (monitorInstalled || typeof window === 'undefined') {
    return () => {};
  }
  monitorInstalled = true;

  const originalFetch = window.fetch.bind(window);
  nativeFetchRef = originalFetch;

  const wrappedFetch: typeof window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const isApiCall = urlStr.startsWith('/api/') || urlStr.includes('/api/');
    const isBackgroundStatusPoll = urlStr.includes('/api/db-status');
    const isLoginAttempt = urlStr.includes('/api/auth/login');

    const finalInit = isApiCall ? attachSecurityHeaders(init) : init;

    try {
      const response = await originalFetch(input, finalInit);

      if (isApiCall) {
        const endpoint = formatEndpointLabel(urlStr);

        if (!response.ok) {
          let errPayload: any = null;
          try {
            const cloned = response.clone();
            const contentType = cloned.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
              errPayload = await cloned.json();
            } else {
              const txt = await cloned.text();
              if (txt) errPayload = { message: txt.slice(0, 300) };
            }
          } catch {
            // ignore parse failure
          }

          if (response.status === 403 && errPayload?.blocked) {
            setSecurityBlock({
              blocked: true,
              reason: errPayload.reason,
              offenseCount: errPayload.offenseCount,
              blockDurationHours: errPayload.blockDurationHours,
              blockedUntil: errPayload.blockedUntil,
              ip: errPayload.ip,
              deviceId: errPayload.deviceId || getClientDeviceId(),
            });
          }

          const message =
            errPayload?.error ||
            errPayload?.message ||
            `Backend server returned HTTP ${response.status} (${response.statusText || 'Request Failed'}).`;

          if (!(isLoginAttempt && response.status === 401)) {
            reportAppError({
              title:
                response.status === 403 && errPayload?.blocked
                  ? 'Access Blocked by Security Policy'
                  : response.status >= 500
                  ? 'Server Error Detected'
                  : 'Backend Request Error',
              message,
              category:
                response.status === 401 || response.status === 403 || response.status === 429
                  ? 'security'
                  : response.status >= 500
                  ? 'server'
                  : 'application',
              severity:
                response.status >= 500 || Boolean(errPayload?.blocked) ? 'critical' : 'error',
              statusCode: response.status,
              endpoint,
              details: errPayload ? JSON.stringify(errPayload, null, 2) : undefined,
              showPopupModal: !isBackgroundStatusPoll && (response.status >= 500 || Boolean(errPayload?.blocked)),
              retryAction:
                !isBackgroundStatusPoll && response.status !== 401 && response.status !== 403
                  ? async () => {
                      await window.fetch(input, finalInit);
                    }
                  : undefined,
            });
          }
        } else {
          try {
            const cloned = response.clone();
            const contentType = cloned.headers.get('content-type') || '';
            if (contentType.includes('application/json')) {
              const data = await cloned.json();

              if (isBackgroundStatusPoll) {
                if (typeof data?.connected === 'boolean') {
                  if (lastDbOnlineState === true && data.connected === false) {
                    reportAppError({
                      title: 'MongoDB Connection Interrupted',
                      message:
                        data.message ||
                        'Connection to MongoDB Atlas was interrupted. Running in local fallback mode.',
                      category: 'database',
                      severity: 'warning',
                      endpoint,
                      details: data.error || undefined,
                      showPopupModal: true,
                    });
                  }
                  lastDbOnlineState = data.connected;
                }
              } else if (data && data.persistedToDb === false) {
                reportAppError({
                  title: 'Database Offline — Saved Locally',
                  message:
                    data.warning ||
                    'Backend database is offline. Your update could not be saved to MongoDB.',
                  category: 'database',
                  severity: 'warning',
                  endpoint,
                  details: JSON.stringify(data, null, 2),
                });
              } else if (data && data.error && data.success === false) {
                reportAppError({
                  title: 'Backend Operation Error',
                  message: String(data.error),
                  category: 'server',
                  severity: 'error',
                  endpoint,
                  details: JSON.stringify(data, null, 2),
                  showPopupModal: true,
                });
              }
            }
          } catch {
            // Ignore non-JSON or clone issues
          }
        }
      }

      return response;
    } catch (networkErr: any) {
      if (isApiCall) {
        const endpoint = formatEndpointLabel(urlStr);
        const errMsg = networkErr?.message || 'Network request failed';
        reportAppError({
          title: 'Server Connection Failed',
          message: navigator.onLine
            ? `Cannot reach backend server (${endpoint}). The server may be restarting or unreachable.`
            : 'No internet connection detected. Backend synchronization paused.',
          category: 'network',
          severity: isBackgroundStatusPoll ? 'error' : 'critical',
          endpoint,
          details: errMsg,
          showPopupModal: !isBackgroundStatusPoll,
          retryAction: !isBackgroundStatusPoll
            ? async () => {
                await window.fetch(input, finalInit);
              }
            : undefined,
        });
      }
      throw networkErr;
    }
  };

  try {
    window.fetch = wrappedFetch;
  } catch (e) {
    console.warn('Could not wrap global fetch:', e);
  }

  const handleWindowError = (event: ErrorEvent) => {
    const msg = event.message || 'An unexpected application error occurred.';
    if (shouldIgnoreRuntimeMessage(msg)) return;
    reportAppError({
      title: 'Application Runtime Error',
      message: msg,
      category: 'application',
      severity: 'error',
      details: event.error?.stack || `${event.filename || ''}:${event.lineno || ''}`,
      showPopupModal: true,
    });
  };

  const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
    const reason = event.reason;
    const msg =
      reason instanceof Error
        ? reason.message
        : typeof reason === 'string'
        ? reason
        : 'An unexpected background operation failed.';
    if (shouldIgnoreRuntimeMessage(msg)) return;

    reportAppError({
      title: 'Unexpected Operation Error',
      message: msg,
      category: 'application',
      severity: 'error',
      details: reason instanceof Error ? reason.stack : undefined,
    });
  };

  const handleOffline = () => {
    reportAppError({
      title: 'Network Connection Lost',
      message: 'Your browser is offline. Server and database updates cannot be synced until connection returns.',
      category: 'network',
      severity: 'critical',
      showPopupModal: true,
    });
  };

  const handleOnline = () => {
    alerts = alerts.filter(a => a.category !== 'network');
    if (activeModalAlert?.category === 'network') {
      activeModalAlert = null;
    }
    emit();
  };

  window.addEventListener('error', handleWindowError);
  window.addEventListener('unhandledrejection', handleUnhandledRejection);
  window.addEventListener('offline', handleOffline);
  window.addEventListener('online', handleOnline);

  return () => {
    monitorInstalled = false;
    try {
      if (nativeFetchRef) window.fetch = nativeFetchRef;
    } catch {
      // ignore
    }
    window.removeEventListener('error', handleWindowError);
    window.removeEventListener('unhandledrejection', handleUnhandledRejection);
    window.removeEventListener('offline', handleOffline);
    window.removeEventListener('online', handleOnline);
  };
}
