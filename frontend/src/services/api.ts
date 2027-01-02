import type { HealthStatus, ModelInfo, SynthesisRequest, SynthesisResult, VoiceProfile } from '../types';
import type {
  AbuseReportRecord,
  AbuseReportStatus,
  AdminAnalyticsResponse,
  AdminAuditLogsResponse,
  AdminCreditAdjustRequest,
  AdminOverviewResponse,
  AdminPaymentsResponse,
  AdminSessionsResponse,
  AdminSettingsState,
  AdminUserDetailResponse,
  AdminUserSort,
  AdminUserStatusFilter,
  AdminUserStatusRequest,
  AdminUsersResponse,
  ApiErrorCode,
  AuthResponse,
  AutoEmotionRequest,
  AutoEmotionResponse,
  BillingPackagesResponse,
  CasualiseRequest,
  CasualiseResponse,
  CloudUser,
  CreateAbuseReportRequest,
  CreateCheckoutRequest,
  CreateCheckoutResponse,
  CreatePromoCodeRequest,
  CreateSynthesisJobRequest,
  CreditLedgerEntry,
  ExportFormat,
  ParseScriptRequest,
  ParseScriptResponse,
  PaymentRecord,
  PresetSpeakerOption,
  PromoCodeRecord,
  RedeemPromoCodeResponse,
  SynthesisJob,
  UpdateAdminSettingsRequest,
  UpdatePromoCodeRequest,
} from '../../../shared';
import {
  DEFAULT_API_BASE_URL,
  IS_DESKTOP_TARGET,
  getActiveApiBaseUrlForMode,
  getStoredDesktopRefreshToken,
  isLocalEngineActive,
  setStoredDesktopRefreshToken,
} from '../config/runtime';
import { exportCloudAudioInBrowser, triggerBrowserAudioDownload } from '../utils/audioUtils';

let BASE_API_URL = (IS_DESKTOP_TARGET ? getActiveApiBaseUrlForMode() : DEFAULT_API_BASE_URL).replace(/\/+$/, '');

let authTokenGetter: (() => string | null) | null = null;
let authRefreshHandler: (() => Promise<string | null>) | null = null;

export function registerAuthBridge(hooks: {
  getToken: () => string | null;
  refreshAccessToken: () => Promise<string | null>;
}): void {
  authTokenGetter = hooks.getToken;
  authRefreshHandler = hooks.refreshAccessToken;
}

export const setApiBaseUrl = (url: string) => {
  BASE_API_URL = url.replace(/\/+$/, '');
};

export const getApiBaseUrl = () => BASE_API_URL;

export class ApiError extends Error {
  status: number;
  code: ApiErrorCode;

  constructor(message: string, status = 0, code: ApiErrorCode = 'INTERNAL_ERROR') {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

interface RequestOptions extends RequestInit {
  timeoutMs?: number;
}

const SKIP_REFRESH_PATHS = new Set([
  '/auth/login',
  '/auth/signup',
  '/auth/refresh',
  '/auth/logout',
  '/auth/verify-email',
  '/auth/forgot-password',
  '/auth/reset-password',
]);

function buildAuthHeaders(rawHeaders?: HeadersInit, overrideToken?: string | null): Headers {
  const merged = new Headers(rawHeaders);
  if (!isLocalEngineActive()) {
    const token = overrideToken ?? authTokenGetter?.();
    if (token && !merged.has('Authorization')) {
      merged.set('Authorization', `Bearer ${token}`);
    }
  }
  return merged;
}

async function requestJson<T>(
  path: string,
  options: RequestOptions = {},
  allowRefreshRetry = true
): Promise<T> {
  const { timeoutMs = 30_000, headers, ...init } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const mergedHeaders = buildAuthHeaders(headers);
    const res = await fetch(`${BASE_API_URL}${path}`, {
      ...init,
      headers: mergedHeaders,
      credentials: IS_DESKTOP_TARGET ? 'omit' : 'include',
      signal: controller.signal,
    });

    if (
      res.status === 401 &&
      allowRefreshRetry &&
      !isLocalEngineActive() &&
      !SKIP_REFRESH_PATHS.has(path) &&
      authRefreshHandler
    ) {
      const freshToken = await authRefreshHandler();
      if (freshToken) {
        return requestJson<T>(
          path,
          { ...options, headers: buildAuthHeaders(headers, freshToken) },
          false
        );
      }
    }

    if (!res.ok) {
      const payload = await res.json().catch(() => ({})) as {
        detail?: string;
        error?: { message?: string; code?: ApiErrorCode };
      };
      const message =
        payload.error?.message || payload.detail || res.statusText || `Request failed (${res.status})`;
      const code = payload.error?.code || 'INTERNAL_ERROR';
      throw new ApiError(message, res.status, code);
    }

    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new ApiError('Request timed out. Please try again.', 408, 'TIMEOUT');
    }
    throw new ApiError(
      err instanceof Error ? err.message : 'Network connection error.',
      0,
      'NETWORK_ERROR'
    );
  } finally {
    clearTimeout(timer);
  }
}

async function readUploadError(res: Response): Promise<ApiError> {
  const payload = (await res.json().catch(() => ({}))) as { error?: { message?: string } };
  return new ApiError(
    payload.error?.message || `Failed to upload voice sample (${res.status}).`,
    res.status
  );
}

export interface VoiceUploadTarget {
  upload_mode: 'presigned_r2' | 'worker_proxy';
  upload_url: string;
  r2_key: string;
  voice_id: string;
  content_type: string;
  byte_size?: number;
}

export const apiService = {
  async getHealth(): Promise<HealthStatus> {
    return requestJson<HealthStatus>('/health', { timeoutMs: 5_000 });
  },

  async getModels(): Promise<ModelInfo[]> {
    return requestJson<ModelInfo[]>('/models', { timeoutMs: 10_000 });
  },

  // ── Desktop Local Synchronous Synthesis ─────────────────────────────────────
  async synthesize(data: SynthesisRequest): Promise<SynthesisResult> {
    const result = await requestJson<SynthesisResult>('/tts/synthesize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 180_000,
    });

    if (result.audio_url.startsWith('/')) {
      const origin = new URL(BASE_API_URL, window.location.origin).origin;
      result.audio_url = `${origin}${result.audio_url}`;
    }
    return result;
  },

  // ── Web SaaS Async Synthesis Jobs & Cloud History ───────────────────────────
  async createSynthesisJob(
    data: CreateSynthesisJobRequest,
    idempotencyKey?: string
  ): Promise<SynthesisJob> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }

    const attempt = (): Promise<SynthesisJob> =>
      requestJson<SynthesisJob>('/tts/jobs', {
        method: 'POST',
        headers,
        body: JSON.stringify(data),
        timeoutMs: 25_000,
      });

    try {
      return await attempt();
    } catch (err) {
      // Retry once on transport/5xx failures — safe because the same key replays the same job,
      // so a timeout after the server already queued work cannot double-charge.
      const retriable =
        err instanceof ApiError &&
        (err.status === 0 || err.status === 408 || err.status >= 500);
      if (retriable) {
        return attempt();
      }
      throw err;
    }
  },

  async getSynthesisJob(jobId: string): Promise<SynthesisJob> {
    return requestJson<SynthesisJob>(`/tts/jobs/${encodeURIComponent(jobId)}`, {
      timeoutMs: 20_000,
    });
  },

  async getCloudHistory(): Promise<SynthesisJob[]> {
    const res = await requestJson<{ items: SynthesisJob[] }>('/tts/history', {
      timeoutMs: 15_000,
    });
    return res.items || [];
  },

  async deleteCloudHistoryItem(jobId: string): Promise<void> {
    await requestJson(`/tts/history/${encodeURIComponent(jobId)}`, {
      method: 'DELETE',
      timeoutMs: 15_000,
    });
  },

  async casualiseScript(data: CasualiseRequest): Promise<CasualiseResponse> {
    return requestJson<CasualiseResponse>('/text-tools/casualise', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 45_000,
    });
  },

  async autoAnnotateEmotions(data: AutoEmotionRequest): Promise<AutoEmotionResponse> {
    return requestJson<AutoEmotionResponse>('/text-tools/auto-emotion', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 45_000,
    });
  },

  async parseImportedScript(data: ParseScriptRequest): Promise<ParseScriptResponse> {
    return requestJson<ParseScriptResponse>('/text-tools/parse-script', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 45_000,
    });
  },

  /** Best-effort removal of a single local generation WAV (desktop local mode only). */
  async deleteLocalGenerationFile(genId: string): Promise<void> {
    const res = await fetch(
      `${BASE_API_URL}/tts/audio/${encodeURIComponent(genId)}.wav`,
      { method: 'DELETE', credentials: 'omit' }
    );
    if (!res.ok && res.status !== 404) {
      throw new ApiError(`Could not delete local audio file (${res.status}).`, res.status);
    }
  },

  // ── Cloud Voices (R2 Upload + Whisper Transcribe) ───────────────────────────
  async requestVoiceUploadUrl(params: {
    filename: string;
    content_type?: string;
    byte_size: number;
  }): Promise<VoiceUploadTarget> {
    return requestJson<VoiceUploadTarget>('/voices/upload-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      timeoutMs: 15_000,
    });
  },

  async uploadVoiceToTarget(target: VoiceUploadTarget, file: File): Promise<void> {
    const origin = BASE_API_URL.replace(/\/api\/v1$/, '');
    const proxyUrl = `${origin}/api/v1/voices/upload-direct?key=${encodeURIComponent(target.r2_key)}`;

    const uploadViaProxy = async (): Promise<Response> => {
      try {
        return await fetch(proxyUrl, {
          method: 'PUT',
          headers: buildAuthHeaders({ 'Content-Type': target.content_type }),
          body: file,
          credentials: IS_DESKTOP_TARGET ? 'omit' : 'include',
        });
      } catch (err) {
        throw new ApiError(
          err instanceof Error ? err.message : 'Voice sample upload failed.',
          0,
          'NETWORK_ERROR'
        );
      }
    };

    // Worker proxy path already enforces the 10 MB ceiling on the server.
    if (target.upload_mode === 'worker_proxy') {
      const res = await uploadViaProxy();
      if (!res.ok) throw await readUploadError(res);
      return;
    }

    // Never send our internal JWT header to S3 presigned URLs (SigV4 only signs signed headers)
    let res: Response | null = null;
    try {
      res = await fetch(target.upload_url, {
        method: 'PUT',
        headers: new Headers({ 'Content-Type': target.content_type }),
        body: file,
        credentials: 'omit',
      });
    } catch {
      // Network failure: `res` stays null and the proxy fallback below handles it.
    }

    // Presigned URLs now pin the exact byte length. If the computed Content-Length differs,
    // the signature is rejected — fall back to the Worker proxy, which enforces the same limit.
    if (!res || !res.ok) {
      const proxyRes = await uploadViaProxy();
      if (!proxyRes.ok) throw await readUploadError(proxyRes);
    }
  },

  async transcribeCloudVoice(r2Key: string): Promise<{
    transcript: string;
    detected_language: string;
  }> {
    return requestJson('/voices/transcribe', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ r2_key: r2Key }),
      timeoutMs: 95_000,
    });
  },

  async createCloudVoice(params: {
    voice_id?: string;
    r2_key: string;
    name: string;
    language: string;
    reference_text?: string;
    duration_seconds: number;
    sample_rate: number;
    consent_acknowledged: boolean;
    auto_transcribe?: boolean;
  }): Promise<VoiceProfile> {
    return requestJson<VoiceProfile>('/voices', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
      timeoutMs: 90_000,
    });
  },

  async getCloudVoices(): Promise<{ voices: VoiceProfile[]; presets: PresetSpeakerOption[] }> {
    return requestJson<{ voices: VoiceProfile[]; presets: PresetSpeakerOption[] }>('/voices', {
      timeoutMs: 15_000,
    });
  },

  async validateVoiceAudio(file: File): Promise<{
    valid: boolean;
    duration?: number;
    sample_rate?: number;
    channels?: number;
    error?: string;
  }> {
    const formData = new FormData();
    formData.append('file', file);
    return requestJson('/voices/validate', {
      method: 'POST',
      body: formData,
      timeoutMs: 30_000,
    });
  },

  async transcribeAudio(file: File): Promise<{
    transcript: string;
    detected_language: string;
  }> {
    const formData = new FormData();
    formData.append('file', file);
    return requestJson('/voices/transcribe', {
      method: 'POST',
      body: formData,
      timeoutMs: 60_000,
    });
  },

  async saveReferenceVoice(
    name: string,
    language: string,
    consent: boolean,
    file: File,
    referenceText?: string
  ): Promise<VoiceProfile> {
    const formData = new FormData();
    formData.append('name', name);
    formData.append('language', language);
    formData.append('consent', consent.toString());
    formData.append('file', file);
    if (referenceText) formData.append('reference_text', referenceText);

    return requestJson<VoiceProfile>('/voices/save-reference', {
      method: 'POST',
      body: formData,
      timeoutMs: 60_000,
    });
  },

  async exportAudio(
    genId: string,
    format: ExportFormat,
    label?: string,
    speed: number = 1.0,
    cloudAudioUrl?: string
  ): Promise<void> {
    if (!isLocalEngineActive() && cloudAudioUrl) {
      const resolvedUrl = cloudAudioUrl.startsWith('http')
        ? cloudAudioUrl
        : `${BASE_API_URL.replace(/\/api\/v1$/, '')}${cloudAudioUrl}`;
      await exportCloudAudioInBrowser(resolvedUrl, format, label || `voicey_${genId}`, speed);
      return;
    }

    const url = `${BASE_API_URL}/tts/export/${encodeURIComponent(genId)}?format=${format}&speed=${speed}`;
    const res = await fetch(url, {
      headers: buildAuthHeaders(),
      credentials: IS_DESKTOP_TARGET ? 'omit' : 'include',
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: res.statusText })) as { detail?: string };
      throw new ApiError(err.detail || `Export failed (${res.status})`, res.status);
    }

    const blob = await res.blob();
    const servedFormat = res.headers.get('X-Audio-Format')?.toLowerCase() ?? format;
    const speedTag = Math.abs(speed - 1.0) >= 0.02 ? `_${speed}x` : '';
    const filename = label
      ? `${label.replace(/[^a-z0-9_-]/gi, '_')}${speedTag}.${servedFormat}`
      : `voicey_${genId}${speedTag}.${servedFormat}`;

    await triggerBrowserAudioDownload(blob, filename, blob.type || `audio/${servedFormat}`);
  },

  getVoiceAudioUrl(voiceId: string): string {
    return `${BASE_API_URL}/voices/audio/${encodeURIComponent(voiceId)}`;
  },

  async deleteVoice(voiceId: string): Promise<void> {
    try {
      await fetch(`${BASE_API_URL}/voices/${encodeURIComponent(voiceId)}`, {
        method: 'DELETE',
        headers: buildAuthHeaders(),
        credentials: IS_DESKTOP_TARGET ? 'omit' : 'include',
      });
    } catch (e) {
      console.warn('Backend voice file cleanup error:', e);
    }
  },

  // ── Cloud SaaS Auth Endpoints (Web cookies + Desktop token body) ───────────
  async authSignup(data: {
    email: string;
    password: string;
    turnstile_token?: string;
  }): Promise<AuthResponse> {
    const surface = IS_DESKTOP_TARGET ? 'desktop' : 'web';
    const res = await requestJson<AuthResponse>('/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, surface }),
      timeoutMs: 20_000,
    });
    if (IS_DESKTOP_TARGET && res.refresh_token) {
      setStoredDesktopRefreshToken(res.refresh_token);
    }
    return res;
  },

  async authLogin(data: {
    email: string;
    password: string;
    turnstile_token?: string;
  }): Promise<AuthResponse> {
    const surface = IS_DESKTOP_TARGET ? 'desktop' : 'web';
    const res = await requestJson<AuthResponse>('/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, surface }),
      timeoutMs: 20_000,
    });
    if (IS_DESKTOP_TARGET && res.refresh_token) {
      setStoredDesktopRefreshToken(res.refresh_token);
    }
    return res;
  },

  async authVerifyEmail(token: string): Promise<{
    ok: boolean;
    user: CloudUser;
    granted_bonus_chars: number;
  }> {
    return requestJson('/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token }),
      timeoutMs: 15_000,
    });
  },

  async authResendVerification(data: {
    email?: string;
    turnstile_token?: string;
  } = {}): Promise<{ ok: boolean; message: string }> {
    return requestJson('/auth/resend-verification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 15_000,
    });
  },

  async authRefresh(): Promise<AuthResponse> {
    if (IS_DESKTOP_TARGET) {
      const refreshToken = getStoredDesktopRefreshToken();
      if (!refreshToken) {
        throw new ApiError('No saved desktop session.', 401, 'UNAUTHORIZED');
      }
      try {
        const res = await requestJson<AuthResponse>('/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken, surface: 'desktop' }),
          timeoutMs: 15_000,
        });
        if (res.refresh_token) {
          setStoredDesktopRefreshToken(res.refresh_token);
        }
        return res;
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          setStoredDesktopRefreshToken(null);
        }
        throw err;
      }
    }

    return requestJson<AuthResponse>('/auth/refresh', {
      method: 'POST',
      timeoutMs: 15_000,
    });
  },

  async authLogout(): Promise<{ ok: boolean }> {
    const refreshToken = IS_DESKTOP_TARGET ? getStoredDesktopRefreshToken() : null;
    try {
      return await requestJson('/auth/logout', {
        method: 'POST',
        ...(refreshToken
          ? {
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ refresh_token: refreshToken }),
            }
          : {}),
        timeoutMs: 10_000,
      });
    } finally {
      if (IS_DESKTOP_TARGET) {
        setStoredDesktopRefreshToken(null);
      }
    }
  },

  async authMe(): Promise<{ user: CloudUser }> {
    return requestJson('/auth/me', { timeoutMs: 10_000 });
  },

  async authForgotPassword(data: {
    email: string;
    turnstile_token?: string;
  }): Promise<{ ok: boolean; message: string }> {
    return requestJson('/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 15_000,
    });
  },

  async authResetPassword(data: {
    token: string;
    new_password: string;
  }): Promise<{ ok: boolean; message: string }> {
    return requestJson('/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 15_000,
    });
  },

  async getVoices(): Promise<VoiceProfile[]> {
    return requestJson<VoiceProfile[]>('/voices', { timeoutMs: 15_000 });
  },

  async getStorageStats(): Promise<{
    generations_bytes: number;
    generations_count: number;
    voices_bytes: number;
    voices_count: number;
    total_bytes: number;
  }> {
    return requestJson('/tts/storage/stats', { timeoutMs: 10_000 });
  },

  async clearGenerations(): Promise<{
    status: string;
    deleted_count: number;
    freed_bytes: number;
    message: string;
  }> {
    return requestJson('/tts/storage/generations', {
      method: 'DELETE',
      timeoutMs: 30_000,
    });
  },

  // ── Web SaaS Billing & Credits Endpoints ────────────────────────────────────
  async getBillingPackages(): Promise<BillingPackagesResponse> {
    return requestJson<BillingPackagesResponse>('/billing/packages', {
      timeoutMs: 15_000,
    });
  },

  async createBillingCheckout(data: CreateCheckoutRequest): Promise<CreateCheckoutResponse> {
    return requestJson<CreateCheckoutResponse>('/billing/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 25_000,
    });
  },

  async getBillingPaymentStatus(
    paymentId: string,
    sync = false
  ): Promise<{
    payment: PaymentRecord;
    character_balance: number;
    verified_just_now: boolean;
  }> {
    const query = sync ? '?sync=1' : '';
    return requestJson(`/billing/payments/${encodeURIComponent(paymentId)}${query}`, {
      timeoutMs: 15_000,
    });
  },

  async verifyBillingPayment(paymentId: string): Promise<{
    payment: PaymentRecord;
    character_balance: number;
    verified_just_now: boolean;
  }> {
    return requestJson(`/billing/payments/${encodeURIComponent(paymentId)}/verify`, {
      method: 'POST',
      timeoutMs: 20_000,
    });
  },

  async getBillingPayments(limit = 25): Promise<{ payments: PaymentRecord[] }> {
    return requestJson(`/billing/payments?limit=${Math.max(1, Math.min(50, limit))}`, {
      timeoutMs: 15_000,
    });
  },

  async getCreditLedger(limit = 30): Promise<{ entries: CreditLedgerEntry[] }> {
    return requestJson(`/billing/ledger?limit=${Math.max(1, Math.min(100, limit))}`, {
      timeoutMs: 15_000,
    });
  },

  async redeemPromoCode(code: string): Promise<RedeemPromoCodeResponse> {
    return requestJson<RedeemPromoCodeResponse>('/billing/promo/redeem', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
      timeoutMs: 15_000,
    });
  },

  async createAbuseReport(data: CreateAbuseReportRequest): Promise<{ report: AbuseReportRecord }> {
    return requestJson('/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 15_000,
    });
  },

  async getAdminOverview(): Promise<AdminOverviewResponse> {
    return requestJson('/admin/overview', { timeoutMs: 20_000 });
  },

  async getAdminAnalytics(days = 30): Promise<AdminAnalyticsResponse> {
    const safeDays = [7, 14, 30].includes(days) ? days : 30;
    return requestJson(`/admin/analytics?days=${safeDays}`, { timeoutMs: 25_000 });
  },

  async getAdminUsers(
    options: {
      q?: string;
      status?: AdminUserStatusFilter;
      sort?: AdminUserSort;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<AdminUsersResponse> {
    const params = new URLSearchParams();
    if (options.q?.trim()) params.set('q', options.q.trim());
    if (options.status && options.status !== 'all') params.set('status', options.status);
    if (options.sort && options.sort !== 'recent') params.set('sort', options.sort);
    params.set('limit', String(Math.max(1, Math.min(100, options.limit ?? 25))));
    if (options.offset) params.set('offset', String(Math.max(0, options.offset)));
    return requestJson(`/admin/users?${params.toString()}`, { timeoutMs: 20_000 });
  },

  async getAdminUserDetail(userId: string): Promise<AdminUserDetailResponse> {
    return requestJson(`/admin/users/${encodeURIComponent(userId)}`, { timeoutMs: 20_000 });
  },

  async adjustAdminUserCredits(
    userId: string,
    data: AdminCreditAdjustRequest
  ): Promise<{
    user_id: string;
    delta: number;
    character_balance: number;
    ledger_entry_id: string;
  }> {
    return requestJson(`/admin/users/${encodeURIComponent(userId)}/credits`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 20_000,
    });
  },

  async updateAdminUserStatus(
    userId: string,
    data: AdminUserStatusRequest
  ): Promise<{ user_id: string; is_suspended: boolean }> {
    return requestJson(`/admin/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 20_000,
    });
  },

  async purgeAdminUser(
    userId: string,
    confirmEmail: string
  ): Promise<{ purged_user_id: string; email: string; deleted_r2_objects: number }> {
    return requestJson(`/admin/users/${encodeURIComponent(userId)}`, {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ confirm_email: confirmEmail }),
      timeoutMs: 30_000,
    });
  },

  async getAdminSettings(): Promise<AdminSettingsState> {
    return requestJson('/admin/settings', { timeoutMs: 15_000 });
  },

  async updateAdminSettings(data: UpdateAdminSettingsRequest): Promise<AdminSettingsState> {
    return requestJson('/admin/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 20_000,
    });
  },

  async getAdminAuditLogs(
    options: { limit?: number; offset?: number; action?: string; q?: string } = {}
  ): Promise<AdminAuditLogsResponse> {
    const params = new URLSearchParams();
    params.set('limit', String(Math.max(1, Math.min(100, options.limit ?? 50))));
    if (options.offset) params.set('offset', String(Math.max(0, options.offset)));
    if (options.action) params.set('action', options.action);
    if (options.q) params.set('q', options.q);
    return requestJson(`/admin/audit-logs?${params.toString()}`, { timeoutMs: 15_000 });
  },

  async getAdminSessions(
    options: { limit?: number; offset?: number; state?: string } = {}
  ): Promise<AdminSessionsResponse> {
    const params = new URLSearchParams();
    params.set('limit', String(Math.max(1, Math.min(100, options.limit ?? 50))));
    if (options.offset) params.set('offset', String(Math.max(0, options.offset)));
    if (options.state) params.set('state', options.state);
    return requestJson(`/admin/sessions?${params.toString()}`, { timeoutMs: 15_000 });
  },

  async getAdminPayments(
    options: { limit?: number; offset?: number; status?: string; q?: string } = {}
  ): Promise<AdminPaymentsResponse> {
    const params = new URLSearchParams();
    params.set('limit', String(Math.max(1, Math.min(100, options.limit ?? 50))));
    if (options.offset) params.set('offset', String(Math.max(0, options.offset)));
    if (options.status) params.set('status', options.status);
    if (options.q) params.set('q', options.q);
    return requestJson(`/admin/payments?${params.toString()}`, { timeoutMs: 15_000 });
  },

  async getAdminAbuseReports(status = '', limit = 50): Promise<{ reports: AbuseReportRecord[] }> {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    params.set('limit', String(Math.max(1, Math.min(100, limit))));
    return requestJson(`/admin/abuse-reports?${params.toString()}`, { timeoutMs: 15_000 });
  },

  async updateAdminAbuseReportStatus(
    reportId: string,
    status: AbuseReportStatus
  ): Promise<{ id: string; status: AbuseReportStatus }> {
    return requestJson(`/admin/abuse-reports/${encodeURIComponent(reportId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
      timeoutMs: 15_000,
    });
  },

  async getAdminPromoCodes(limit = 50): Promise<{ promo_codes: PromoCodeRecord[] }> {
    return requestJson(`/admin/promo-codes?limit=${Math.max(1, Math.min(100, limit))}`, {
      timeoutMs: 15_000,
    });
  },

  async createAdminPromoCode(
    data: CreatePromoCodeRequest
  ): Promise<{ promo_code: PromoCodeRecord }> {
    return requestJson('/admin/promo-codes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 15_000,
    });
  },

  async updateAdminPromoCode(
    promoId: string,
    data: UpdatePromoCodeRequest
  ): Promise<{ promo_code: PromoCodeRecord }> {
    return requestJson(`/admin/promo-codes/${encodeURIComponent(promoId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
      timeoutMs: 15_000,
    });
  },
};
