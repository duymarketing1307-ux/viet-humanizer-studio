import type { AuthUserProfile, BillingCycle, PlanId } from './plans';

export interface AuthResponse {
  authenticated: boolean;
  saasAuthEnabled?: boolean;
  user: AuthUserProfile | null;
  message?: string;
  error?: string;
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
  webhookKey: string;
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
  recentTransactions?: PaymentTransactionItem[];
}

export async function fetchCurrentUser(): Promise<AuthResponse> {
  const res = await fetch('/api/auth/me', { credentials: 'same-origin' });
  if (!res.ok) {
    return { authenticated: false, saasAuthEnabled: false, user: null };
  }
  return (await res.json()) as AuthResponse;
}

export async function registerAccount(payload: {
  email: string;
  password: string;
  fullName: string;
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

export async function logoutAccount(): Promise<void> {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
}

export async function createUpgradeRequest(payload: {
  requestedPlan: 'pro' | 'premium';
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
