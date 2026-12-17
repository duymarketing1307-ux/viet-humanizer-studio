import { useEffect, useRef, useState } from 'react';
import { Check, Crown, LogOut, RefreshCw, Shield, User as UserIcon, X } from 'lucide-react';
import {
  adminResolveOrder,
  adminSetUserPlan,
  fetchAdminDashboard,
  fetchMyUpgradeOrders,
  type AdminDashboardData,
  type UpgradeOrderItem,
} from '../engine/authClient';
import { formatVnd, type AuthUserProfile, type PlanId } from '../engine/plans';

interface AccountModalProps {
  user: AuthUserProfile;
  onRefreshUser: () => Promise<void>;
  onOpenPricing: () => void;
  onLogout: () => Promise<void>;
  onToast: (msg: string) => void;
  onClose: () => void;
}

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

  const isAdmin = user.role === 'admin';

  return (
    <div className="modal-backdrop" onClick={onClose}>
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
                label={`Humanize 0% AI & AI Critic (tối đa ${user.limits.maxHumanizeWords.toLocaleString('vi-VN')} từ/bài)`}
                used={user.usage.humanizeRuns}
                limit={user.limits.humanizeRunsPerMonth}
                isAdmin={isAdmin}
              />
              <QuotaBar
                label={`Check Đạo Văn Google Web DeepSearch™ (tối đa ${user.limits.maxPlagiarismWords.toLocaleString('vi-VN')} từ/bài)`}
                used={user.usage.plagiarismWebRuns}
                limit={user.limits.plagiarismWebRunsPerMonth}
                isAdmin={isAdmin}
              />
              <QuotaBar
                label="Phân tích Đối thủ Top 5 Google & Query Fan-Out"
                used={user.usage.serpRuns}
                limit={user.limits.serpRunsPerMonth}
                isAdmin={isAdmin}
              />
              <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 8 }}>
                Quyền tính năng đang mở:{' '}
                <strong>{user.limits.allowUploadDocxPdf ? '✓' : '✗'} .docx/.pdf</strong> ·{' '}
                <strong>{user.limits.allowExcludeUrls ? '✓' : '✗'} Exclude URLs</strong> ·{' '}
                <strong>{user.limits.allowFetchUrl ? '✓' : '✗'} Fetch URL</strong> ·{' '}
                <strong>{user.limits.maxBrandVoices} Brand Voice</strong> ·{' '}
                <strong>{user.limits.maxHistoryItems} bài lịch sử</strong>
              </div>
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
                              {ord.note ? ` · Ghi chú: ${ord.note}` : ''}
                            </div>
                          </div>
                          {ord.status === 'pending' ? (
                            <div style={{ display: 'flex', gap: 6 }}>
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
                              {ord.status === 'approved' ? 'Đã duyệt' : 'Từ chối'}
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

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
