import { useEffect, useRef, useState } from 'react';
import { Check, Chrome, Copy, Crown, Download, Gift, KeyRound, LogOut, QrCode, RefreshCw, Shield, User as UserIcon, X } from 'lucide-react';
import {
  adminResolveOrder,
  adminSaveGrowthConfig,
  adminSavePaymentConfig,
  adminSendExpiryReminders,
  adminSetUserPlan,
  fetchAdminDashboard,
  fetchMyUpgradeOrders,
  type AdminDashboardData,
  type UpgradeOrderItem,
} from '../engine/authClient';
import VerifyEmailForm from './VerifyEmailForm';
import { formatVnd, type AuthUserProfile, type PlanId } from '../engine/plans';

interface AccountModalProps {
  user: AuthUserProfile;
  onRefreshUser: () => Promise<void>;
  onOpenPricing: () => void;
  onLogout: () => Promise<void>;
  onToast: (msg: string) => void;
  onClose: () => void;
}

const AUDIT_LABELS: Record<string, string> = {
  set_plan: 'Đổi gói khách hàng',
  resolve_order: 'Xử lý đơn',
  save_payment_config: 'Lưu cấu hình thanh toán',
  save_growth_config: 'Lưu cấu hình tăng trưởng',
};

const AI_FEATURE_LABELS: Record<string, string> = {
  humanize: 'Viết lại',
  editor: 'Biên tập',
  outline_draft: 'Bài từ dàn ý',
  fix_sentence: 'Sửa câu',
  serp: 'Phân tích đối thủ',
  plagiarism: 'Kiểm tra đạo văn',
};

function QuotaBar({ label, used, limit, isAdmin }: { label: string; used: number; limit: number; isAdmin: boolean }) {
  const pct = isAdmin ? 10 : Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  const color = isAdmin ? '#5b46f6' : pct >= 95 ? '#ef4444' : pct >= 75 ? '#f59e0b' : '#10b981';
  return (
    <div className="quota-row">
      <div className="quota-head">
        <span>{label}</span>
        <strong>{isAdmin ? `${used} lượt · Không giới hạn` : `${used} / ${limit} lượt`}</strong>
      </div>
      <div className="ax-track">
        <div className="ax-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
}

export default function AccountModal({
  user,
  onRefreshUser,
  onOpenPricing,
  onLogout,
  onToast,
  onClose,
}: AccountModalProps) {
  const [activeTab, setActiveTab] = useState<'account' | 'admin'>('account');
  const [myOrders, setMyOrders] = useState<UpgradeOrderItem[]>([]);
  const [adminData, setAdminData] = useState<AdminDashboardData | null>(null);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminErr, setAdminErr] = useState<string | null>(null);
  const [planDraftByUser, setPlanDraftByUser] = useState<Record<string, PlanId>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [payBankCode, setPayBankCode] = useState('VPBank');
  const [payAccountNumber, setPayAccountNumber] = useState('');
  const [payAccountName, setPayAccountName] = useState('');
  const [payWebhookKey, setPayWebhookKey] = useState('');
  const [savingPayCfg, setSavingPayCfg] = useState(false);
  const [growthZaloUrl, setGrowthZaloUrl] = useState('https://zalo.me/0919113630');
  const [growthGa4Id, setGrowthGa4Id] = useState('');
  const [growthClarityId, setGrowthClarityId] = useState('');
  const [growthGoogleClientId, setGrowthGoogleClientId] = useState('');
  const [growthResendKey, setGrowthResendKey] = useState('');
  const [growthEmailFrom, setGrowthEmailFrom] = useState('Viet Humanizer <hello@viethumanizer.io.vn>');
  const [savingGrowthCfg, setSavingGrowthCfg] = useState(false);
  const [sendingNurture, setSendingNurture] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prevFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;
        if (e.shiftKey) {
          if (!active || active === first || !dialogRef.current.contains(active)) {
            e.preventDefault();
            last.focus();
          }
        } else if (!active || active === last || !dialogRef.current.contains(active)) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      prevFocused?.focus?.();
    };
  }, []);

  useEffect(() => {
    void fetchMyUpgradeOrders().then(setMyOrders);
  }, []);

  const loadAdmin = async () => {
    if (user.role !== 'admin') return;
    setAdminLoading(true);
    setAdminErr(null);
    try {
      const data = await fetchAdminDashboard();
      setAdminData(data);
      const drafts: Record<string, PlanId> = {};
      for (const u of data.users) drafts[u.id] = u.plan;
      setPlanDraftByUser(drafts);
      if (data.paymentConfig) {
        setPayBankCode(data.paymentConfig.bankCode || 'VPBank');
        setPayAccountNumber(data.paymentConfig.accountNumber || '');
        setPayAccountName(data.paymentConfig.accountName || '');
        setPayWebhookKey('');
      }
      if (data.growthConfig) {
        setGrowthZaloUrl(data.growthConfig.zaloUrl || 'https://zalo.me/0919113630');
        setGrowthGa4Id(data.growthConfig.ga4Id || '');
        setGrowthClarityId(data.growthConfig.clarityId || '');
        setGrowthGoogleClientId(data.growthConfig.googleClientId || '');
        setGrowthEmailFrom(data.growthConfig.emailFrom || 'Viet Humanizer <hello@viethumanizer.io.vn>');
      }
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Không tải được dữ liệu quản trị.');
    } finally {
      setAdminLoading(false);
    }
  };

  useEffect(() => {
    if (activeTab === 'admin' && user.role === 'admin') {
      void loadAdmin();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab]);

  const handleSetPlan = async (userId: string) => {
    const targetPlan = planDraftByUser[userId] || 'free';
    setBusyId(userId);
    try {
      const days = targetPlan === 'trial' ? 7 : targetPlan === 'free' ? 0 : 30;
      await adminSetUserPlan({ userId, plan: targetPlan, durationDays: days });
      onToast(`Đã cập nhật gói người dùng sang "${targetPlan.toUpperCase()}"!`);
      await loadAdmin();
      await onRefreshUser();
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Lỗi cập nhật gói.');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolveOrder = async (orderId: string, approve: boolean) => {
    setBusyId(orderId);
    try {
      await adminResolveOrder(orderId, approve);
      onToast(approve ? 'Đã duyệt đơn & tự động kích hoạt gói cho khách!' : 'Đã từ chối đơn nâng cấp.');
      await loadAdmin();
      await onRefreshUser();
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Lỗi xử lý đơn.');
    } finally {
      setBusyId(null);
    }
  };

  const handleGenerateWebhookKey = () => {
    const arr = new Uint8Array(20);
    crypto.getRandomValues(arr);
    const key =
      'vh_sepay_' +
      Array.from(arr)
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    setPayWebhookKey(key);
    onToast('Đã sinh khóa bảo mật SePay Webhook mới — nhớ bấm "Lưu cấu hình"!');
  };

  const handleSavePaymentCfg = async () => {
    setSavingPayCfg(true);
    setAdminErr(null);
    try {
      const msg = await adminSavePaymentConfig({
        bankCode: payBankCode,
        accountNumber: payAccountNumber,
        accountName: payAccountName,
        webhookKey: payWebhookKey.trim() || undefined,
      });
      onToast(msg);
      await loadAdmin();
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Không thể lưu cấu hình thanh toán.');
    } finally {
      setSavingPayCfg(false);
    }
  };

  const handleSaveGrowthCfg = async () => {
    setSavingGrowthCfg(true);
    setAdminErr(null);
    try {
      const msg = await adminSaveGrowthConfig({
        zaloUrl: growthZaloUrl,
        ga4Id: growthGa4Id,
        clarityId: growthClarityId,
        googleClientId: growthGoogleClientId,
        resendApiKey: growthResendKey.trim() || undefined,
        emailFrom: growthEmailFrom,
      });
      setGrowthResendKey('');
      onToast(msg);
      await loadAdmin();
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Không thể lưu cấu hình tăng trưởng.');
    } finally {
      setSavingGrowthCfg(false);
    }
  };

  const handleSendExpiryReminders = async () => {
    setSendingNurture(true);
    setAdminErr(null);
    try {
      const msg = await adminSendExpiryReminders();
      onToast(msg);
    } catch (err) {
      setAdminErr(err instanceof Error ? err.message : 'Không gửi được email nhắc gia hạn.');
    } finally {
      setSendingNurture(false);
    }
  };

  const isAdmin = user.role === 'admin';

  return (
    <div className="modal-backdrop" data-clarity-mask="true" onClick={onClose}>
      <div
        ref={dialogRef}
        className={`modal-card ${activeTab === 'admin' ? 'modal-pricing' : 'modal-wide'}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="account-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
            <div className="account-avatar">
              {isAdmin ? <Shield size={18} /> : <UserIcon size={18} />}
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 id="account-modal-title" style={{ margin: 0 }}>{user.fullName}</h3>
              <div style={{ fontSize: 12, color: '#64748b', overflowWrap: 'anywhere' }}>{user.email}</div>
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" aria-label="Đóng hộp thoại tài khoản" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {isAdmin && (
          <div className="tabs" role="tablist" aria-label="Tab tài khoản và quản trị" style={{ marginBottom: 14 }}>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'account'}
              className={`tab-btn ${activeTab === 'account' ? 'active' : ''}`}
              onClick={() => setActiveTab('account')}
            >
              <UserIcon size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} /> Tài khoản &amp; Hạn mức
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'admin'}
              className={`tab-btn ${activeTab === 'admin' ? 'active' : ''}`}
              onClick={() => setActiveTab('admin')}
            >
              <Shield size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} /> Quản trị SaaS (Users &amp; Đơn)
            </button>
          </div>
        )}

        {activeTab === 'account' ? (
          <div className="form-stack">
            {user.needsEmailVerification && (
              <VerifyEmailForm
                email={user.email}
                onVerified={(_user, message) => {
                  onToast(message);
                  void onRefreshUser();
                }}
              />
            )}
            <div className="account-plan-banner">
              <div>
                <div style={{ fontSize: 11.5, fontWeight: 700, color: '#4338ca', textTransform: 'uppercase' }}>
                  Gói dịch vụ hiện tại
                </div>
                <div style={{ fontSize: 17, fontWeight: 800, color: '#0f172a', marginTop: 2 }}>
                  {user.planLabel}
                </div>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                  {isAdmin
                    ? 'Tài khoản chủ sở hữu — không giới hạn lượt API & toàn quyền duyệt gói khách hàng.'
                    : user.daysLeft !== null
                      ? `Còn ${user.daysLeft} ngày sử dụng (hết hạn ${new Date(user.planExpiresAt!).toLocaleDateString('vi-VN')}).`
                      : 'Gói Miễn phí vĩnh viễn — có thể nâng cấp bất kỳ lúc nào để mở khóa toàn bộ công cụ.'}
                </div>
              </div>
              {!isAdmin && (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    onClose();
                    onOpenPricing();
                  }}
                >
                  <Crown size={14} /> Nâng cấp gói
                </button>
              )}
            </div>

            <div className="panel" style={{ padding: 14, boxShadow: 'none' }}>
              <div className="field-label" style={{ marginBottom: 10 }}>
                Hạn mức sử dụng kỳ {user.usage.monthKey} (làm mới mùng 1 hàng tháng)
              </div>
              <QuotaBar
                label={`Viết lại tự nhiên chuẩn SEO (tối đa ${user.limits.maxHumanizeWords.toLocaleString('vi-VN')} từ/bài)`}
                used={user.usage.humanizeRuns}
                limit={user.limits.humanizeRunsPerMonth}
                isAdmin={isAdmin}
              />
              <QuotaBar
                label={`Kiểm tra Đạo văn trực tuyến (tối đa ${user.limits.maxPlagiarismWords.toLocaleString('vi-VN')} từ/bài)`}
                used={user.usage.plagiarismWebRuns}
                limit={user.limits.plagiarismWebRunsPerMonth}
                isAdmin={isAdmin}
              />
              <QuotaBar
                label="Phân tích Đối thủ Top Google & Lập dàn ý"
                used={user.usage.serpRuns}
                limit={user.limits.serpRunsPerMonth}
                isAdmin={isAdmin}
              />
              <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 8 }}>
                Quyền tính năng đang mở:{' '}
                <strong>{user.limits.allowUploadDocxPdf ? '✓' : '✗'} .docx/.pdf</strong> ·{' '}
                <strong>{user.limits.allowSurgicalFix ? '✓' : '✗'} Sửa câu 1 chạm</strong> ·{' '}
                <strong>{user.limits.allowWordPressPush ? '✓' : '✗'} Đẩy WordPress</strong> ·{' '}
                <strong>{user.limits.allowPublicReport ? '✓' : '✗'} Link duyệt bài</strong> ·{' '}
                <strong>{user.limits.maxBrandVoices} Brand Voice</strong>
              </div>
            </div>

            {/* Upgrade #5: Referral / Affiliate Program Card */}
            {user.referralCode && (
              <div className="referral-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ fontWeight: 800, fontSize: 14, color: '#282c32', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Gift size={16} color="#7444fd" /> Mời bạn bè — Nhận ngay +7 ngày Pro miễn phí!
                  </div>
                  <span className="status-tick-pill">
                    Đã mời: {user.referralStats?.invitedCount ?? 0} bạn · Thưởng: +{user.referralStats?.bonusDaysEarned ?? 0} ngày
                  </span>
                </div>
                <div style={{ fontSize: 12.5, color: '#525a69', marginTop: 6, lineHeight: 1.65 }}>
                  Chia sẻ link riêng của bạn cho đồng nghiệp SEO / Content: mỗi người đăng ký thành công, bạn được <strong>cộng tự động +7 ngày</strong> dùng gói Pro, còn bạn của bạn nhận ngay <strong>10 ngày Dùng thử Pro</strong>!
                </div>
                <div className="referral-link-row">
                  <input
                    readOnly
                    aria-label="Đường dẫn giới thiệu bạn bè"
                    className="text-input mono-code"
                    style={{ fontSize: 12.5, padding: '8px 11px' }}
                    value={`${window.location.origin}/?ref=${user.referralCode}`}
                  />
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      const link = `${window.location.origin}/?ref=${user.referralCode}`;
                      void navigator.clipboard.writeText(link);
                      onToast(`Đã sao chép link giới thiệu (${user.referralCode})!`);
                    }}
                  >
                    <Copy size={13} /> Copy link mời
                  </button>
                </div>
              </div>
            )}

            {/* Upgrade #4: Chrome Extension PenBot Quick Download */}
            <div className="panel" style={{ padding: '12px 14px', boxShadow: 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 12.5, color: '#475569' }}>
                <strong style={{ color: '#282c32' }}>
                  <Chrome size={14} style={{ verticalAlign: '-2px', marginRight: 5, color: '#7444fd' }} />
                  Tiện ích Chrome PenBot (Google Docs &amp; WordPress)
                </strong>
                <div style={{ marginTop: 2 }}>Bôi đen chữ trên web → chuột phải sửa tự nhiên ngay với Viet Humanizer.</div>
              </div>
              <a href="/downloads/viet-humanizer-chrome-extension.zip" download className="btn btn-secondary btn-sm">
                <Download size={13} /> Tải Extension (.zip)
              </a>
            </div>

            {myOrders.length > 0 && (
              <div>
                <div className="field-label">Lịch sử yêu cầu nâng cấp gói của bạn</div>
                <div className="brand-list" style={{ maxHeight: 160 }}>
                  {myOrders.map((o) => (
                    <div key={o.id} className="brand-item" style={{ padding: '8px 12px' }}>
                      <div style={{ fontSize: 12.5 }}>
                        <strong className="mono-code">{o.order_code || o.orderCode}</strong> — Gói{' '}
                        <strong>{String(o.requested_plan || o.requestedPlan || '').toUpperCase()}</strong> (
                        {o.billing_cycle === 'yearly' || o.billingCycle === 'yearly' ? 'Năm' : 'Tháng'}) ·{' '}
                        <strong>{formatVnd(o.amount_vnd ?? o.amountVnd ?? 0)}</strong>
                      </div>
                      <span
                        className={`seo-chip ${
                          o.status === 'approved' ? 'seo-ok' : o.status === 'rejected' ? 'seo-bad' : 'seo-warn'
                        }`}
                      >
                        {o.status === 'approved' ? 'Đã kích hoạt' : o.status === 'rejected' ? 'Đã từ chối' : 'Chờ duyệt'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => void onLogout()}>
                <LogOut size={14} /> Đăng xuất
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClose}>
                Đóng
              </button>
            </div>
          </div>
        ) : (
          <div className="form-stack">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ fontSize: 13, color: '#475569' }}>
                Quản lý người dùng, lưu lượng API tháng và duyệt kích hoạt gói trực tiếp trên Cloudflare D1.
              </div>
              <button type="button" className="btn btn-secondary btn-sm" disabled={adminLoading} onClick={() => void loadAdmin()}>
                <RefreshCw size={13} /> {adminLoading ? 'Đang tải...' : 'Làm mới'}
              </button>
            </div>

            {adminErr && <div className="error-box">{adminErr}</div>}

            {adminData && (
              <>
                <div className="kpi-row">
                  <div className="kpi-box">
                    <div className="kpi-label">Tổng tài khoản</div>
                    <div className="kpi-val">{adminData.summary.totalUsers}</div>
                    <div className="kpi-note">
                      Trial: {adminData.summary.trialUsers} · Trả phí: {adminData.summary.paidUsers}
                    </div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">Đơn chờ duyệt</div>
                    <div className="kpi-val" style={{ color: adminData.summary.pendingOrders > 0 ? '#d97706' : '#10b981' }}>
                      {adminData.summary.pendingOrders}
                    </div>
                    <div className="kpi-note">Kỳ {adminData.summary.monthKey}</div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">Lượt Humanize tháng</div>
                    <div className="kpi-val">{adminData.summary.totalHumanizeMonth}</div>
                    <div className="kpi-note">Gemini API Server</div>
                  </div>
                  <div className="kpi-box">
                    <div className="kpi-label">Lượt Google Search</div>
                    <div className="kpi-val">
                      {adminData.summary.totalPlagiarismWebMonth + adminData.summary.totalSerpMonth}
                    </div>
                    <div className="kpi-note">
                      Đạo văn: {adminData.summary.totalPlagiarismWebMonth} · SERP: {adminData.summary.totalSerpMonth}
                    </div>
                  </div>
                </div>

                {/* SePay VPBank Auto-Approve Payment Settings */}
                <details className="tech-details" style={{ padding: '14px 16px', borderRadius: 16, boxShadow: 'none' }} open={!adminData.paymentConfig?.configured || !adminData.paymentConfig?.webhookConfigured}>
                  <summary style={{ fontSize: 13.5 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                      <QrCode size={15} color="#7444fd" />
                      Cấu hình Thanh toán VietQR Tự Duyệt (SePay · {payBankCode})
                    </span>
                    <span
                      className={`seo-chip ${
                        adminData.paymentConfig?.configured && adminData.paymentConfig?.webhookConfigured
                          ? 'seo-ok'
                          : 'seo-warn'
                      }`}
                    >
                      {adminData.paymentConfig?.configured && adminData.paymentConfig?.webhookConfigured
                        ? '✓ Tự duyệt SePay ĐANG BẬT'
                        : 'Cần nhập TK & Webhook Key'}
                    </span>
                  </summary>

                  <div className="form-stack" style={{ gap: 10 }}>
                    <div className="pay-cfg-grid">
                      <div>
                        <label className="field-label" htmlFor="adm-bank-code">Ngân hàng nhận tiền</label>
                        <select
                          id="adm-bank-code"
                          className="text-input"
                          value={payBankCode}
                          onChange={(e) => setPayBankCode(e.target.value)}
                        >
                          <option value="VPBank">VPBank</option>
                          <option value="MBBank">MB Bank</option>
                          <option value="Vietcombank">Vietcombank</option>
                          <option value="ACB">ACB</option>
                          <option value="Techcombank">Techcombank</option>
                          <option value="BIDV">BIDV</option>
                          <option value="VietinBank">VietinBank</option>
                          <option value="TPBank">TPBank</option>
                          <option value="OCB">OCB</option>
                          <option value="MSB">MSB</option>
                        </select>
                      </div>
                      <div>
                        <label className="field-label" htmlFor="adm-bank-acc">Số tài khoản (hoặc TK ảo VA SePay) *</label>
                        <input
                          id="adm-bank-acc"
                          className="text-input"
                          placeholder="Ví dụ: 0912345678 hoặc số TK VPBank"
                          value={payAccountNumber}
                          onChange={(e) => setPayAccountNumber(e.target.value)}
                        />
                      </div>
                      <div>
                        <label className="field-label" htmlFor="adm-bank-name">Tên chủ tài khoản (IN HOA KHÔNG DẤU)</label>
                        <input
                          id="adm-bank-name"
                          className="text-input"
                          placeholder="NGUYEN QUOC DUY"
                          value={payAccountName}
                          onChange={(e) => setPayAccountName(e.target.value)}
                        />
                      </div>
                    </div>

                    <div>
                      <label className="field-label" htmlFor="adm-sepay-key">
                        SePay Webhook API Key (dán trùng khớp vào mục Webhook trên my.sepay.vn)
                      </label>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <input
                          id="adm-sepay-key"
                          className="text-input"
                          style={{ flex: '1 1 220px' }}
                          placeholder={
                            adminData.paymentConfig?.webhookKeyHint
                              ? `Đã lưu khóa có đuôi ${adminData.paymentConfig.webhookKeyHint}. Để trống nếu giữ nguyên.`
                              : "Bấm 'Tạo khóa' để sinh mã bảo mật ngẫu nhiên"
                          }
                          value={payWebhookKey}
                          onChange={(e) => setPayWebhookKey(e.target.value)}
                        />
                        <button type="button" className="btn btn-secondary btn-sm" onClick={handleGenerateWebhookKey}>
                          <KeyRound size={13} /> Tạo khóa
                        </button>
                        {payWebhookKey && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => {
                              void navigator.clipboard.writeText(payWebhookKey);
                              onToast('Đã sao chép SePay Webhook API Key!');
                            }}
                          >
                            <Copy size={13} /> Copy Key
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="info-box" style={{ fontSize: 12.5 }}>
                      <div>
                        <strong>Webhook URL để dán vào my.sepay.vn:</strong>{' '}
                        <span className="mono-code">{adminData.paymentConfig?.webhookUrl || 'https://viethumanizer.io.vn/api/billing/webhook'}</span>{' '}
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '2px 9px', fontSize: 11.5, marginLeft: 4 }}
                          onClick={() => {
                            void navigator.clipboard.writeText(
                              adminData.paymentConfig?.webhookUrl || 'https://viethumanizer.io.vn/api/billing/webhook'
                            );
                            onToast('Đã sao chép Webhook URL!');
                          }}
                        >
                          Copy URL
                        </button>
                      </div>
                      <div style={{ marginTop: 4, color: '#334155' }}>
                        Trên <strong>my.sepay.vn → Tích hợp Webhooks → Thêm Webhook</strong>: Chọn sự kiện{' '}
                        <strong>Có tiền vào</strong> · Kiểu chứng thực: <strong>API Key</strong> · Dán đúng API Key ở trên.
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={savingPayCfg}
                        onClick={() => void handleSavePaymentCfg()}
                      >
                        {savingPayCfg ? 'Đang lưu...' : 'Lưu cấu hình VietQR & SePay'}
                      </button>
                    </div>
                  </div>
                </details>

                {Boolean(adminData.auditLog?.length) && (
                  <details className="tech-details" style={{ padding: '14px 16px', borderRadius: 16, boxShadow: 'none' }}>
                    <summary style={{ fontSize: 13.5 }}>Nhật ký thao tác quản trị (20 lần gần nhất)</summary>
                    <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, lineHeight: 1.7 }}>
                      {adminData.auditLog!.map((a) => (
                        <li key={a.id}>
                          {new Date(a.createdAt).toLocaleString('vi-VN')} · {AUDIT_LABELS[a.action] || a.action}
                          {a.target && ` · ${adminData.users.find((u) => u.id === a.target)?.email || a.target}`}
                          {a.detail && ` · ${a.detail}`}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                {/* 7-Day Conversion Funnel & Growth Stack (Zalo, GA4, Clarity, Google 1-Click, Email) */}
                {adminData.funnel7d && (
                  <div className="funnel-admin-box">
                    <div className="funnel-admin-head">
                      <strong>Phễu chuyển đổi 7 ngày gần nhất (D1 nội bộ)</strong>
                      <span style={{ fontSize: 12, color: '#64748b' }}>
                        Sắp hết hạn ≤48h: <strong>{adminData.funnel7d.expiringSoonCount}</strong>
                      </span>
                    </div>
                    <div className="funnel-mini-grid">
                      <div><span>Lượt vào</span><strong>{adminData.funnel7d.pageViews}</strong></div>
                      <div><span>Kiểm tra</span><strong>{adminData.funnel7d.audits}</strong></div>
                      <div><span>Đăng ký</span><strong>{adminData.funnel7d.registrations}</strong></div>
                      <div><span>Xem giá</span><strong>{adminData.funnel7d.pricingViews}</strong></div>
                      <div><span>Tạo QR</span><strong>{adminData.funnel7d.qrOrders}</strong></div>
                      <div><span>Đã mua</span><strong style={{ color: '#059669' }}>{adminData.funnel7d.paymentsApproved}</strong></div>
                    </div>
                    {adminData.funnel7d.topSources.length > 0 && (
                      <div style={{ fontSize: 12, color: '#475569', marginTop: 8 }}>
                        Nguồn UTM: {adminData.funnel7d.topSources.map((s) => `${s.source} (${s.count})`).join(' · ')}
                      </div>
                    )}
                  </div>
                )}

                {adminData.aiCost && (
                  <div className="funnel-admin-box">
                    <div className="funnel-admin-head">
                      <strong>Chi phí AI {adminData.aiCost.days} ngày gần nhất (ước tính)</strong>
                      <span style={{ fontSize: 12, color: '#64748b' }}>
                        {adminData.aiCost.calls.toLocaleString('vi-VN')} lần gọi ·{' '}
                        <strong>{adminData.aiCost.costUsd.toFixed(2)} USD</strong>
                      </span>
                    </div>
                    <div style={{ fontSize: 12, color: '#475569' }}>
                      {adminData.aiCost.byFeature.length
                        ? adminData.aiCost.byFeature
                            .map((f) => `${AI_FEATURE_LABELS[f.feature] || f.feature}: ${f.costUsd.toFixed(3)} USD (${f.calls})`)
                            .join(' · ')
                        : 'Chưa có lượt gọi AI nào được ghi nhận.'}
                      {adminData.aiCost.unpricedCalls > 0 &&
                        ` · ${adminData.aiCost.unpricedCalls} lần gọi chưa có đơn giá nên chưa tính tiền`}
                    </div>
                  </div>
                )}

                <details className="tech-details" style={{ padding: '14px 16px', borderRadius: 16, boxShadow: 'none' }}>
                  <summary style={{ fontSize: 13.5 }}>
                    <span>Cấu hình Tăng trưởng (Zalo · GA4 · Clarity · Google Login · Email tự động)</span>
                    <span className={`seo-chip ${adminData.growthConfig?.resendConfigured || adminData.growthConfig?.googleClientId ? 'seo-ok' : 'seo-warn'}`}>
                      Zalo ✓ {adminData.growthConfig?.ga4Id ? '· GA4 ✓' : ''}{adminData.growthConfig?.googleClientId ? ' · Google ✓' : ''}{adminData.growthConfig?.resendConfigured ? ' · Email ✓' : ''}
                    </span>
                  </summary>
                  <div className="form-stack" style={{ gap: 10 }}>
                    <div className="pay-cfg-grid">
                      <div>
                        <label className="field-label" htmlFor="adm-zalo-url">Link Zalo hỗ trợ nổi</label>
                        <input
                          id="adm-zalo-url"
                          className="text-input"
                          value={growthZaloUrl}
                          onChange={(e) => setGrowthZaloUrl(e.target.value)}
                          placeholder="https://zalo.me/0919113630"
                        />
                      </div>
                      <div>
                        <label className="field-label" htmlFor="adm-ga4-id">Google Analytics 4 ID</label>
                        <input
                          id="adm-ga4-id"
                          className="text-input"
                          value={growthGa4Id}
                          onChange={(e) => setGrowthGa4Id(e.target.value)}
                          placeholder="G-XXXXXXXXXX"
                        />
                      </div>
                      <div>
                        <label className="field-label" htmlFor="adm-clarity-id">Microsoft Clarity ID</label>
                        <input
                          id="adm-clarity-id"
                          className="text-input"
                          value={growthClarityId}
                          onChange={(e) => setGrowthClarityId(e.target.value)}
                          placeholder="Ví dụ: p8abc12def"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="field-label" htmlFor="adm-google-cid">
                        Google OAuth Web Client ID (bật nút "Tiếp tục với Google" 1 chạm)
                      </label>
                      <input
                        id="adm-google-cid"
                        className="text-input"
                        value={growthGoogleClientId}
                        onChange={(e) => setGrowthGoogleClientId(e.target.value)}
                        placeholder="1234567890-xxxx.apps.googleusercontent.com"
                      />
                    </div>
                    <div className="pay-cfg-grid">
                      <div>
                        <label className="field-label" htmlFor="adm-resend-key">
                          Resend API Key {adminData.growthConfig?.resendConfigured ? '(Đã cấu hình — để trống nếu giữ nguyên)' : '(miễn phí 3.000 mail/tháng)'}
                        </label>
                        <input
                          id="adm-resend-key"
                          name="vh_resend_api_key_secret"
                          type="password"
                          autoComplete="new-password"
                          className="text-input"
                          value={growthResendKey}
                          onChange={(e) => setGrowthResendKey(e.target.value)}
                          placeholder="re_xxxxxxxx..."
                        />
                      </div>
                      <div>
                        <label className="field-label" htmlFor="adm-email-from">Email người gửi (From)</label>
                        <input
                          id="adm-email-from"
                          className="text-input"
                          value={growthEmailFrom}
                          onChange={(e) => setGrowthEmailFrom(e.target.value)}
                          placeholder="Viet Humanizer <hello@viethumanizer.io.vn>"
                        />
                      </div>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={sendingNurture || !adminData.growthConfig?.resendConfigured}
                        onClick={() => void handleSendExpiryReminders()}
                      >
                        {sendingNurture
                          ? 'Đang gửi nhắc...'
                          : `Gửi email nhắc hết hạn ≤48h (${adminData.funnel7d?.expiringSoonCount ?? 0})`}
                      </button>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={savingGrowthCfg}
                        onClick={() => void handleSaveGrowthCfg()}
                      >
                        {savingGrowthCfg ? 'Đang lưu...' : 'Lưu cấu hình Tăng trưởng'}
                      </button>
                    </div>
                  </div>
                </details>

                {/* Orders Queue */}
                <div>
                  <div className="field-label">Yêu cầu nâng cấp gói ({adminData.orders.length})</div>
                  {adminData.orders.length === 0 ? (
                    <div className="empty-box" style={{ padding: 12 }}>
                      Chưa có đơn nâng cấp nào.
                    </div>
                  ) : (
                    <div className="brand-list" style={{ maxHeight: 190 }}>
                      {adminData.orders.map((ord) => (
                        <div key={ord.id} className="brand-item" style={{ padding: '10px 12px' }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 13, fontWeight: 700 }}>
                              <span className="mono-code">{ord.orderCode}</span> · {ord.email}
                            </div>
                            <div style={{ fontSize: 12, color: '#475569', marginTop: 2 }}>
                              Gói <strong>{ord.requestedPlan.toUpperCase()}</strong> (
                              {ord.billingCycle === 'yearly' ? '1 năm' : '1 tháng'}) ·{' '}
                              <strong>{formatVnd(ord.amountVnd)}</strong>
                              {ord.paidAmountVnd ? ` · Đã nhận: ${formatVnd(ord.paidAmountVnd)}` : ''}
                              {ord.sepayTxId ? ` · SePay #${ord.sepayTxId}` : ''}
                              {ord.note ? ` · ${ord.note}` : ''}
                            </div>
                          </div>
                          {ord.status === 'pending' || ord.status === 'underpaid' ? (
                            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                              {ord.status === 'underpaid' && <span className="seo-chip seo-warn">Chuyển thiếu</span>}
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                disabled={busyId === ord.id}
                                onClick={() => void handleResolveOrder(ord.id, true)}
                              >
                                <Check size={13} /> Duyệt &amp; Mở gói
                              </button>
                              <button
                                type="button"
                                className="btn btn-secondary btn-sm"
                                disabled={busyId === ord.id}
                                onClick={() => void handleResolveOrder(ord.id, false)}
                              >
                                Từ chối
                              </button>
                            </div>
                          ) : (
                            <span className={`seo-chip ${ord.status === 'approved' ? 'seo-ok' : 'seo-bad'}`}>
                              {ord.status === 'approved' ? 'Đã kích hoạt' : 'Từ chối'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Recent SePay Webhook Log */}
                {adminData.recentTransactions && adminData.recentTransactions.length > 0 && (
                  <div>
                    <div className="field-label">Lịch sử giao dịch SePay Webhook ({adminData.recentTransactions.length})</div>
                    <div className="brand-list" style={{ maxHeight: 150 }}>
                      {adminData.recentTransactions.map((tx) => (
                        <div key={tx.sepayTxId} className="brand-item" style={{ padding: '8px 12px' }}>
                          <div style={{ fontSize: 12 }}>
                            <strong>+{formatVnd(tx.transferAmount)}</strong> ({tx.gateway || 'Bank'}) ·{' '}
                            {tx.orderCode ? <span className="mono-code">{tx.orderCode}</span> : 'Không có mã đơn'} ·{' '}
                            <span style={{ color: '#64748b' }}>{tx.content.slice(0, 60)}</span>
                          </div>
                          <span
                            className={`seo-chip ${
                              tx.matchStatus === 'matched'
                                ? 'seo-ok'
                                : tx.matchStatus === 'underpaid'
                                  ? 'seo-warn'
                                  : 'seo-bad'
                            }`}
                          >
                            {tx.matchStatus === 'matched'
                              ? 'Khớp tự động'
                              : tx.matchStatus === 'underpaid'
                                ? 'Thiếu tiền'
                                : tx.matchStatus}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Users Management */}
                <div>
                  <div className="field-label">Danh sách tài khoản ({adminData.users.length})</div>
                  <div className="brand-list" style={{ maxHeight: 240 }}>
                    {adminData.users.map((u) => (
                      <div key={u.id} className="brand-item" style={{ padding: '10px 12px', alignItems: 'center' }}>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: 13, fontWeight: 700, overflowWrap: 'anywhere' }}>
                            {u.email} {u.role === 'admin' && <span className="meta-pill">ADMIN</span>}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 2 }}>
                            {u.fullName} · H:{u.usage.humanizeRuns} / ĐV:{u.usage.plagiarismWebRuns} / SERP:{u.usage.serpRuns}
                            {u.planExpiresAt ? ` · Hạn: ${new Date(u.planExpiresAt).toLocaleDateString('vi-VN')}` : ''}
                          </div>
                        </div>
                        {u.role !== 'admin' && (
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                            <select
                              aria-label={`Chọn gói cho ${u.email}`}
                              className="text-input"
                              style={{ width: 'auto', padding: '5px 8px', fontSize: 12 }}
                              value={planDraftByUser[u.id] || u.plan}
                              onChange={(e) =>
                                setPlanDraftByUser((prev) => ({ ...prev, [u.id]: e.target.value as PlanId }))
                              }
                            >
                              <option value="free">Free (0đ)</option>
                              <option value="trial">Trial (7 ngày)</option>
                              <option value="pro">Pro (30 ngày)</option>
                              <option value="premium">Premium (30 ngày)</option>
                              <option value="agency">Agency (30 ngày)</option>
                            </select>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              disabled={busyId === u.id}
                              onClick={() => void handleSetPlan(u.id)}
                            >
                              Lưu gói
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
