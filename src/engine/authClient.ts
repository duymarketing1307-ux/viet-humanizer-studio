import type { AuthUserProfile, BillingCycle, PlanId } from './plans';

export interface AuthResponse {
  authenticated: boolean;
  saasAuthEnabled?: boolean;
  user: AuthUserProfile | null;
  message?: string;
  error?: string;
  /** False when the server could not send the 6-digit code. */
  verificationEmailSent?: boolean;
}

export interface UpgradeOrderItem {
  id: string;
  order_code?: string;
  orderCode?: string;
  requested_plan?: string;
  requestedPlan?: string;
  planName?: string;
  billing_cycle?: string;
  billingCycle?: string;
  amount_vnd?: number;
  amountVnd?: number;
  paid_amount_vnd?: number;
  paidAmountVnd?: number;
  remainingVnd?: number;
  note?: string;
  status: 'pending' | 'underpaid' | 'approved' | 'rejected' | string;
  created_at?: string;
  createdAt?: string;
  resolved_at?: string | null;
  resolvedAt?: string | null;
}

export interface PaymentInstruction {
  configured: boolean;
  autoApproveActive: boolean;
  bankCode: string;
  bankLabel: string;
  accountNumber: string;
  accountName: string;
  qrUrl: string;
  fallbackQrUrl: string;
}

export interface AdminUserItem {
  id: string;
  email: string;
  fullName: string;
  role: string;
  plan: PlanId;
  planExpiresAt: string | null;
  createdAt: string;
  lastLoginAt: string;
  usage: {
    humanizeRuns: number;
    plagiarismWebRuns: number;
    serpRuns: number;
    wordsProcessed: number;
  };
}

export interface AdminOrderItem {
  id: string;
  orderCode: string;
  userId: string;
  email: string;
  fullName: string;
  requestedPlan: string;
  billingCycle: string;
  amountVnd: number;
  paidAmountVnd?: number;
  sepayTxId?: string;
  note: string;
  status: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface PaymentConfigAdmin {
  bankCode: string;
  accountNumber: string;
  accountName: string;
  /** Last four characters of the saved key. */
  webhookKeyHint: string;
  webhookConfigured: boolean;
  configured: boolean;
  webhookUrl: string;
  envSecretOverride?: boolean;
}

export interface PaymentTransactionItem {
  sepayTxId: string;
  orderCode: string;
  gateway: string;
  accountNumber: string;
  transferAmount: number;
  transferType: string;
  referenceCode: string;
  content: string;
  transactionDate: string;
  matchStatus: string;
  createdAt: string;
}

export interface GrowthConfigAdmin {
  zaloUrl: string;
  ga4Id: string;
  clarityId: string;
  googleClientId: string;
  emailFrom: string;
  resendConfigured: boolean;
}

export interface Funnel7dStats {
  pageViews: number;
  audits: number;
  humanizes: number;
  registrations: number;
  pricingViews: number;
  qrOrders: number;
  paymentsApproved: number;
  supportClicks: number;
  expiringSoonCount: number;
  topSources: Array<{ source: string; count: number }>;
}

export interface AiCostSummary {
  days: number;
  calls: number;
  costUsd: number;
  unpricedCalls: number;
  byFeature: Array<{ feature: string; calls: number; costUsd: number }>;
}

export interface AdminAuditItem {
  id: string;
  action: string;
  target: string;
  detail: string;
  createdAt: string;
}

export interface AdminDashboardData {
  summary: {
    monthKey: string;
    totalUsers: number;
    trialUsers: number;
    paidUsers: number;
    pendingOrders: number;
    totalHumanizeMonth: number;
    totalPlagiarismWebMonth: number;
    totalSerpMonth: number;
  };
  users: AdminUserItem[];
  orders: AdminOrderItem[];
  paymentConfig?: PaymentConfigAdmin;
  growthConfig?: GrowthConfigAdmin;
  funnel7d?: Funnel7dStats;
  aiCost?: AiCostSummary;
  recentTransactions?: PaymentTransactionItem[];
  auditLog?: AdminAuditItem[];
}

export async function fetchCurrentUser(signal?: AbortSignal): Promise<AuthResponse> {
  const res = await fetch('/api/auth/me', { credentials: 'same-origin', signal });
  if (res.ok && res.headers.get('content-type')?.includes('text/html') &&
      (import.meta.env.DEV || ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname))) {
    // A local Vite preview serves the app HTML for paths without a Pages Function.
    return { authenticated: false, saasAuthEnabled: false, user: null };
  }
  if (!res.ok) throw new Error('Không thể xác nhận phiên đăng nhập.');
  return (await res.json()) as AuthResponse;
}

export async function registerAccount(payload: {
  email: string;
  password: string;
  fullName: string;
  referralCode?: string;
}): Promise<AuthResponse> {
  const res = await fetch('/api/auth/register', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as AuthResponse;
  if (!res.ok) {
    throw new Error(data.error || `Không thể đăng ký tài khoản (HTTP ${res.status})`);
  }
  return data;
}

/** Confirms the signed-in account's email, or asks for a new code. */
export async function verifyEmail(
  payload: { code: string } | { resend: true }
): Promise<{ user: AuthUserProfile | null; message: string; trialDays?: number }> {
  const res = await fetch('/api/auth/verify', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    user?: AuthUserProfile | null;
    message?: string;
    trialDays?: number;
    error?: string;
  };
  if (!res.ok) throw new Error(data.error || `Không thể xác nhận email (HTTP ${res.status})`);
  return { user: data.user || null, message: data.message || '', trialDays: data.trialDays };
}

export async function loginAccount(payload: { email: string; password: string }): Promise<AuthResponse> {
  const res = await fetch('/api/auth/login', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as AuthResponse;
  if (!res.ok) {
    throw new Error(data.error || `Đăng nhập thất bại (HTTP ${res.status})`);
  }
  return data;
}

export async function loginWithGoogle(payload: {
  idToken: string;
  referralCode?: string;
}): Promise<AuthResponse & { isNewUser?: boolean }> {
  const res = await fetch('/api/auth/google', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as AuthResponse & { isNewUser?: boolean };
  if (!res.ok) {
    throw new Error(data.error || `Đăng nhập Google thất bại (HTTP ${res.status})`);
  }
  return data;
}

export async function logoutAccount(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
}

export async function createUpgradeRequest(payload: {
  requestedPlan: 'pro' | 'premium' | 'agency';
  billingCycle: BillingCycle;
  note?: string;
}): Promise<{ order: UpgradeOrderItem; payment?: PaymentInstruction; message: string }> {
  const res = await fetch('/api/billing/request', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    order?: UpgradeOrderItem;
    payment?: PaymentInstruction;
    message?: string;
    error?: string;
  };
  if (!res.ok || !data.order) {
    throw new Error(data.error || `Không thể tạo yêu cầu nâng cấp (HTTP ${res.status})`);
  }
  return { order: data.order, payment: data.payment, message: data.message || 'Đã tạo mã đơn thanh toán!' };
}

export async function checkUpgradeOrderStatus(orderCode: string): Promise<{
  order: UpgradeOrderItem;
  user?: AuthUserProfile;
}> {
  const res = await fetch(`/api/billing/status?orderCode=${encodeURIComponent(orderCode)}`, {
    credentials: 'same-origin',
  });
  const data = (await res.json()) as { order?: UpgradeOrderItem; user?: AuthUserProfile; error?: string };
  if (!res.ok || !data.order) {
    throw new Error(data.error || `Không kiểm tra được trạng thái đơn (HTTP ${res.status})`);
  }
  return { order: data.order, user: data.user };
}

export async function fetchMyUpgradeOrders(): Promise<UpgradeOrderItem[]> {
  const res = await fetch('/api/billing/request', { credentials: 'same-origin' });
  if (!res.ok) return [];
  const data = (await res.json()) as { orders?: UpgradeOrderItem[] };
  return data.orders || [];
}

export async function fetchAdminDashboard(): Promise<AdminDashboardData> {
  const res = await fetch('/api/admin/users', { credentials: 'same-origin' });
  const data = (await res.json()) as AdminDashboardData & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Không thể tải bảng quản trị (HTTP ${res.status})`);
  }
  return data;
}

export async function adminSavePaymentConfig(payload: {
  bankCode: string;
  accountNumber: string;
  accountName: string;
  webhookKey?: string;
}): Promise<string> {
  const res = await fetch('/api/admin/users', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'save_payment_config', ...payload }),
  });
  const data = (await res.json()) as { message?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Không thể lưu cấu hình thanh toán (HTTP ${res.status})`);
  }
  return data.message || 'Đã lưu cấu hình thanh toán!';
}

export async function adminSaveGrowthConfig(payload: {
  zaloUrl: string;
  ga4Id: string;
  clarityId: string;
  googleClientId: string;
  resendApiKey?: string;
  emailFrom?: string;
}): Promise<string> {
  const res = await fetch('/api/admin/users', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'save_growth_config', ...payload }),
  });
  const data = (await res.json()) as { message?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Không thể lưu cấu hình tăng trưởng (HTTP ${res.status})`);
  }
  return data.message || 'Đã lưu cấu hình tăng trưởng!';
}

export async function adminSendExpiryReminders(): Promise<string> {
  const res = await fetch('/api/admin/users', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'send_expiry_reminders' }),
  });
  const data = (await res.json()) as { message?: string; error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Không thể gửi email nhắc gia hạn (HTTP ${res.status})`);
  }
  return data.message || 'Đã xử lý gửi email nhắc gia hạn.';
}

export async function adminSetUserPlan(payload: {
  userId: string;
  plan: PlanId;
  durationDays?: number;
}): Promise<void> {
  const res = await fetch('/api/admin/users', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'set_plan', ...payload }),
  });
  const data = (await res.json()) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Không thể cập nhật gói (HTTP ${res.status})`);
  }
}

export async function adminResolveOrder(orderId: string, approve: boolean): Promise<void> {
  const res = await fetch('/api/admin/users', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'resolve_order', orderId, approve }),
  });
  const data = (await res.json()) as { error?: string };
  if (!res.ok) {
    throw new Error(data.error || `Không thể xử lý đơn nâng cấp (HTTP ${res.status})`);
  }
}

export interface SharedReportData {
  slug: string;
  brandName: string;
  title: string;
  articleText: string;
  humanScore: number;
  falseFlagRiskPct: number;
  axes: Record<string, number>;
  plagiarismSummary?: {
    uniquePct: number;
    overallPlagiarismPct: number;
    sourcesScannedCount: number;
  } | null;
  views: number;
  createdAt: string;
  expiresAt: string;
}

export async function createSharedReport(payload: {
  title: string;
  brandName?: string;
  articleText: string;
  humanScore: number;
  falseFlagRiskPct: number;
  axes: Record<string, number>;
  plagiarismSummary?: {
    uniquePct: number;
    overallPlagiarismPct: number;
    sourcesScannedCount: number;
  } | null;
}): Promise<{ slug: string; shareUrl: string; expiresAt: string; message: string }> {
  const res = await fetch('/api/reports', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    slug?: string;
    shareUrl?: string;
    expiresAt?: string;
    message?: string;
    error?: string;
    code?: string;
  };
  if (!res.ok || !data.shareUrl || !data.slug) {
    const err = new Error(data.error || `Không thể tạo link báo cáo (HTTP ${res.status})`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return {
    slug: data.slug,
    shareUrl: data.shareUrl,
    expiresAt: data.expiresAt || '',
    message: data.message || 'Đã tạo link báo cáo duyệt bài!',
  };
}

export async function fetchSharedReport(slug: string): Promise<SharedReportData> {
  const res = await fetch(`/api/reports?slug=${encodeURIComponent(slug)}`);
  const data = (await res.json()) as { report?: SharedReportData; error?: string };
  if (!res.ok || !data.report) {
    throw new Error(data.error || `Không tìm thấy báo cáo (HTTP ${res.status})`);
  }
  return data.report;
}

export async function publishToWordPress(payload: {
  siteUrl: string;
  username: string;
  appPassword: string;
  title: string;
  htmlContent: string;
  slug?: string;
  excerpt?: string;
  status?: 'draft' | 'publish';
}): Promise<{ postId: number; status: string; link: string; editUrl: string; message: string }> {
  const res = await fetch('/api/wp-publish', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = (await res.json()) as {
    postId?: number;
    status?: string;
    link?: string;
    editUrl?: string;
    message?: string;
    error?: string;
    code?: string;
  };
  if (!res.ok || !data.postId) {
    const err = new Error(data.error || `Không thể đẩy bài lên WordPress (HTTP ${res.status})`) as Error & {
      status?: number;
      code?: string;
    };
    err.status = res.status;
    err.code = data.code;
    throw err;
  }
  return {
    postId: data.postId,
    status: data.status || 'draft',
    link: data.link || '',
    editUrl: data.editUrl || '',
    message: data.message || 'Đã đẩy bài lên WordPress!',
  };
}
