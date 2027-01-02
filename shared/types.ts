import type { TtsEngineId } from './engines';
import type {
  CreditPackage,
  PaymentFlow,
  PaymentGatewayId,
  PlanInterval,
  PlanTierId,
  SupportedCurrency,
} from './packages';

export type AppTarget = 'desktop' | 'web';
export type AuthSurface = 'web' | 'mobile' | 'desktop';
export type UserRole = 'user' | 'admin';
export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed';
export type ExportFormat = 'wav' | 'mp3' | 'flac';
export type TtsMode = 'voice_clone' | 'custom_voice' | 'voice_design';
export type PaymentStatus = 'pending' | 'succeeded' | 'failed' | 'expired';
export type CreditLedgerReason =
  | 'verified_bonus'
  | 'purchase'
  | 'plan_grant'
  | 'plan_expire'
  | 'promo_redeem'
  | 'tts_reserve'
  | 'tts_refund'
  | 'admin_adjust';

export type ApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'EMAIL_NOT_VERIFIED'
  | 'INSUFFICIENT_CREDITS'
  | 'RATE_LIMITED'
  | 'VALIDATION_ERROR'
  | 'ENGINE_BUSY'
  | 'NOT_FOUND'
  | 'NETWORK_ERROR'
  | 'TIMEOUT'
  | 'INTERNAL_ERROR';

export interface UserSubscriptionSummary {
  plan_tier: PlanTierId;
  plan_name: string;
  interval: PlanInterval;
  status: 'active' | 'expired';
  monthly_allowance: number;
  rollover_cap: number;
  current_period_start: string;
  current_period_end: string;
  next_credit_grant_at: string | null;
  grants_remaining: number;
}

export interface CloudUser {
  id: string;
  email: string;
  role: UserRole;
  email_verified: boolean;
  character_balance: number;
  plan_credits?: number;
  topup_credits?: number;
  subscription?: UserSubscriptionSummary | null;
  total_chars_generated: number;
  created_at: string;
}

export interface AuthResponse {
  user: CloudUser;
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  verification_email_sent?: boolean;
}

export interface SynthesisJob {
  id: string;
  status: JobStatus;
  engine?: TtsEngineId;
  mode?: TtsMode;
  voice_id: string;
  voice_name: string;
  text_preview?: string;
  char_count: number;
  credits_charged?: number;
  language: string;
  style_instruction?: string;
  audio_url?: string;
  audio_duration_sec?: number;
  error_code?: ApiErrorCode;
  error_message?: string;
  character_balance?: number;
  created_at: string;
  completed_at?: string;
  user_deleted_at?: string;
}

export interface CreateSynthesisJobRequest {
  text: string;
  mode: TtsMode;
  engine?: TtsEngineId;
  language: string;
  voice_id?: string;
  speaker?: string;
  second_speaker?: string;
  voice_description?: string;
  style_instruction?: string;
  emotion?: string;
  exaggeration?: number;
  pitch?: string | number;
  speed?: number;
  temperature?: number;
}

export type CasualiseTone = 'conversational' | 'podcast' | 'storyteller' | 'ad';

export interface CasualiseRequest {
  text: string;
  tone?: CasualiseTone;
  language?: string;
}

export interface CasualiseResponse {
  original_text: string;
  casualised_text: string;
}

export type AutoEmotionIntensity = 'subtle' | 'balanced' | 'expressive';

export interface AutoEmotionRequest {
  text: string;
  engine: TtsEngineId;
  intensity?: AutoEmotionIntensity;
}

export interface AutoEmotionResponse {
  original_text: string;
  annotated_text: string;
  suggested_style?: string;
  suggested_emotion?: string;
}

export interface ParsedScriptBlock {
  speaker_label: string;
  text: string;
}

export interface ParseScriptRequest {
  raw_text: string;
  strip_descriptions?: boolean;
}

export interface ParseScriptResponse {
  blocks: ParsedScriptBlock[];
  speakers: string[];
  method: 'deterministic' | 'llm';
}

export interface PaymentGatewayInfo {
  id: PaymentGatewayId;
  name: string;
  tagline: string;
  flow: PaymentFlow;
  currencies: readonly SupportedCurrency[];
  enabled: boolean;
  configured: boolean;
}

export interface BillingVirtualAccountDetails {
  bank_name: string;
  account_number: string;
  account_name: string;
  amount_major: number;
  expires_at?: string;
}

export interface PaymentRecord {
  id: string;
  gateway: PaymentGatewayId;
  gateway_reference: string;
  package_id: string;
  package_name: string;
  characters_granted: number;
  amount_minor: number;
  currency: SupportedCurrency;
  status: PaymentStatus;
  flow: PaymentFlow;
  checkout_url?: string;
  virtual_account?: BillingVirtualAccountDetails;
  raw_verified_at?: string;
  expires_at?: string;
  created_at: string;
}

export interface CreditLedgerEntry {
  id: string;
  delta: number;
  balance_after: number;
  reason: CreditLedgerReason;
  reference_id?: string;
  note?: string;
  created_at: string;
}

export interface BillingPackagesResponse {
  packages: readonly CreditPackage[];
  plans?: readonly CreditPackage[];
  topups?: readonly CreditPackage[];
  gateways: PaymentGatewayInfo[];
  signup_bonus_chars: number;
  registration_enabled: boolean;
}

export interface CreateCheckoutRequest {
  package_id: string;
  gateway: PaymentGatewayId;
  currency: SupportedCurrency;
}

export interface CreateCheckoutResponse {
  payment: PaymentRecord;
  sandbox_mode: boolean;
}

export type AbuseReportStatus = 'open' | 'reviewed' | 'dismissed';

export interface CreateAbuseReportRequest {
  target_voice_id?: string;
  target_job_id?: string;
  reason: string;
}

export interface AbuseReportRecord {
  id: string;
  reporter_user_id: string | null;
  reporter_email?: string;
  target_voice_id: string | null;
  target_voice_name?: string;
  target_job_id: string | null;
  target_job_preview?: string;
  reason: string;
  status: AbuseReportStatus;
  created_at: string;
}

export interface AdminAuditLogRecord {
  id: string;
  actor_user_id: string;
  actor_email: string;
  action: string;
  target_user_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface AdminAuditLogQuery {
  limit?: number;
  offset?: number;
  action?: string;
  q?: string;
}

export interface AdminAuditLogsResponse {
  logs: AdminAuditLogRecord[];
  total: number;
  limit: number;
  offset: number;
  actions: string[];
}

export interface AdminSessionRecord {
  id: string;
  user_id: string;
  user_email?: string;
  surface: string;
  user_agent: string | null;
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
}

export interface AdminSessionsResponse {
  sessions: AdminSessionRecord[];
  total: number;
  limit: number;
  offset: number;
  active_count: number;
}

export interface AdminPaymentRow extends PaymentRecord {
  user_email?: string;
}

export interface AdminPaymentsResponse {
  payments: AdminPaymentRow[];
  total: number;
  limit: number;
  offset: number;
  status_counts: {
    all: number;
    succeeded: number;
    pending: number;
    failed: number;
    expired: number;
  };
}

export interface AdminDailyPoint {
  date: string;
  revenue_ngn_minor: number;
  revenue_usd_minor: number;
  succeeded_payments: number;
  total_jobs: number;
  completed_jobs: number;
  failed_jobs: number;
  chars_generated: number;
  signups: number;
  verified_signups: number;
  active_users: number;
}

export interface AdminPackageRevenue {
  package_id: string;
  package_name: string;
  currency: SupportedCurrency;
  total_amount_minor: number;
  transaction_count: number;
}

export interface AdminModePerformance {
  mode: TtsMode;
  total_jobs: number;
  completed_jobs: number;
  failed_jobs: number;
  chars_generated: number;
  avg_latency_sec: number | null;
}

export interface AdminEnginePerformance {
  engine: TtsEngineId;
  engine_name: string;
  total_jobs: number;
  completed_jobs: number;
  failed_jobs: number;
  chars_generated: number;
  credits_charged: number;
  avg_latency_sec: number | null;
}

export interface AdminTopSpender {
  user_id: string;
  email: string | null;
  revenue_ngn_minor: number;
  revenue_usd_minor: number;
  payment_count: number;
}

export interface AdminTopCreator {
  user_id: string;
  email: string | null;
  completed_jobs: number;
  chars_generated: number;
}

export interface AdminPaymentFunnel {
  started: number;
  succeeded: number;
  failed: number;
  expired: number;
  pending: number;
  conversion_pct: number;
}

export interface AdminAnalyticsSummary {
  revenue_ngn_minor: number;
  revenue_usd_minor: number;
  succeeded_payments: number;
  completed_jobs: number;
  failed_jobs: number;
  total_jobs: number;
  chars_generated: number;
  avg_latency_sec: number | null;
  new_users: number;
  verified_users: number;
  active_users: number;
  paying_users: number;
  prev_revenue_ngn_minor: number;
  prev_revenue_usd_minor: number;
  prev_succeeded_payments: number;
  prev_completed_jobs: number;
  prev_failed_jobs: number;
  prev_total_jobs: number;
  prev_chars_generated: number;
  prev_new_users: number;
  prev_active_users: number;
  prev_paying_users: number;
}

export interface AdminAnalyticsResponse {
  days: number;
  range_start: string;
  range_end: string;
  series: AdminDailyPoint[];
  summary: AdminAnalyticsSummary;
  revenue_by_gateway: AdminRevenueBreakdown[];
  revenue_by_package: AdminPackageRevenue[];
  mode_performance: AdminModePerformance[];
  engine_performance?: AdminEnginePerformance[];
  payment_funnel: AdminPaymentFunnel;
  top_spenders: AdminTopSpender[];
  top_creators: AdminTopCreator[];
  active_sessions: number;
}

export interface AdminRevenueBreakdown {
  gateway: PaymentGatewayId;
  currency: SupportedCurrency;
  total_amount_minor: number;
  transaction_count: number;
}

export interface AdminFunnelModeBreakdown {
  mode: TtsMode;
  total_jobs: number;
  completed_jobs: number;
  failed_jobs: number;
}

export interface AdminFunnelMetrics {
  signed_up_users: number;
  verified_users: number;
  cloned_voice_users: number;
  synthesized_users: number;
  paid_users: number;
  avg_job_latency_sec: number | null;
  by_mode: AdminFunnelModeBreakdown[];
}

export interface PromoCodeRecord {
  id: string;
  code: string;
  bonus_chars: number;
  max_redemptions: number | null;
  redeemed_count: number;
  is_active: boolean;
  note?: string;
  expires_at?: string;
  created_at: string;
  updated_at: string;
}

export interface CreatePromoCodeRequest {
  code: string;
  bonus_chars: number;
  max_redemptions?: number | null;
  expires_in_days?: number | null;
  note?: string;
}

export interface UpdatePromoCodeRequest {
  is_active: boolean;
}

export interface RedeemPromoCodeResponse {
  ok: true;
  code: string;
  bonus_chars: number;
  character_balance: number;
  ledger_entry_id: string;
}

export interface AdminOverviewResponse {
  users: {
    total: number;
    verified: number;
    suspended: number;
    admins: number;
  };
  synthesis: {
    total_jobs: number;
    completed_jobs: number;
    failed_jobs: number;
    failed_rate_pct: number;
    total_chars_generated: number;
  };
  revenue: {
    succeeded_count: number;
    by_gateway_currency: AdminRevenueBreakdown[];
  };
  moderation: {
    open_abuse_reports: number;
  };
  funnel?: AdminFunnelMetrics;
  recent_payments: Array<PaymentRecord & { user_email?: string }>;
  recent_audit_logs: AdminAuditLogRecord[];
  zero_trust_configured: boolean;
  environment: string;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  role: UserRole;
  email_verified: boolean;
  character_balance: number;
  plan_credits?: number;
  topup_credits?: number;
  active_plan_tier?: PlanTierId | null;
  active_plan_ends_at?: string | null;
  total_chars_generated: number;
  is_suspended: boolean;
  voice_count: number;
  job_count: number;
  payment_count: number;
  created_at: string;
  updated_at: string;
}

export interface AdminUserDetailResponse {
  user: AdminUserSummary;
  ledger: CreditLedgerEntry[];
  payments: PaymentRecord[];
  recent_jobs: SynthesisJob[];
}

export type AdminUserStatusFilter = 'all' | 'active' | 'suspended' | 'unverified' | 'admin';

export type AdminUserSort = 'recent' | 'email' | 'balance' | 'activity' | 'payments';

export interface AdminUsersCounts {
  all: number;
  active: number;
  suspended: number;
  unverified: number;
  admin: number;
}

export interface AdminUsersResponse {
  users: AdminUserSummary[];
  total: number;
  limit: number;
  offset: number;
  counts: AdminUsersCounts;
}

export interface AdminCreditAdjustRequest {
  delta: number;
  note: string;
}

export interface AdminUserStatusRequest {
  is_suspended: boolean;
  reason?: string;
}

export interface AdminSettingsState {
  registration_enabled: boolean;
  signup_bonus_chars: number;
  gateways: PaymentGatewayInfo[];
}

export interface UpdateAdminSettingsRequest {
  registration_enabled?: boolean;
  signup_bonus_chars?: number;
  gateway_squad_enabled?: boolean;
  gateway_bachs_enabled?: boolean;
  gateway_nexapay_enabled?: boolean;
}
