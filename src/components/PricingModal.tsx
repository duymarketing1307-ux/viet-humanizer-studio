import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Crown, Gift, Lock, Sparkles, X } from 'lucide-react';
import {
  PLAN_CATALOG,
  formatVnd,
  type AuthUserProfile,
  type BillingCycle,
  type PlanId,
} from '../engine/plans';
import { createUpgradeRequest, type UpgradeOrderItem } from '../engine/authClient';

interface PricingModalProps {
  user: AuthUserProfile | null;
  reason?: string | null;
  onOpenAuth: (mode: 'login' | 'register', reason?: string) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

const COMPARE_ROWS: Array<{
  label: string;
  free: string;
  trial: string;
  pro: string;
  premium: string;
}> = [
  { label: 'Chấm điểm 5 trục AI & Google E-E-A-T cục bộ', free: 'Không giới hạn', trial: 'Không giới hạn', pro: 'Không giới hạn', premium: 'Không giới hạn' },
  { label: 'Humanize 0% AI + AI Critic / tháng', free: '3 lượt (≤1.000t)', trial: '15 lượt / 7 ngày (≤3.000t)', pro: '60 lượt (≤4.500t)', premium: '250 lượt (≤8.000t)' },
  { label: 'Check Đạo Văn Google Web DeepSearch™', free: '3 lượt (≤1.000t)', trial: '10 lượt / 7 ngày (≤3.500t)', pro: '50 lượt (≤6.000t)', premium: '200 lượt (≤8.000t)' },
  { label: 'Phân tích Đối thủ Top 5 Google & Query Fan-Out', free: '1 lượt / tháng', trial: '5 lượt / 7 ngày', pro: '30 lượt / tháng', premium: '120 lượt / tháng' },
  { label: 'Tải lên .docx / .pdf & Xuất Word / PDF Scorecard', free: 'Khóa', trial: 'Mở đầy đủ', pro: 'Mở đầy đủ', premium: 'Mở đầy đủ' },
  { label: 'Fetch URL tự động & Loại trừ URL (Exclude URLs)', free: 'Khóa', trial: 'Mở đầy đủ', pro: 'Mở đầy đủ', premium: 'Mở đầy đủ' },
  { label: 'So sánh nhiều nguồn đối thủ cùng lúc', free: '1 nguồn', trial: '5 nguồn', pro: '10 nguồn', premium: '25 nguồn' },
  { label: 'Brand Voice riêng + Export/Import JSON đồng bộ team', free: '1 hồ sơ (không xuất)', trial: '2 hồ sơ + JSON', pro: '3 hồ sơ + JSON', premium: '20 hồ sơ + JSON' },
  { label: 'Lưu lịch sử bài viết', free: '5 bài', trial: '15 bài', pro: '30 bài', premium: '100 bài' },
];

export default function PricingModal({ user, reason, onOpenAuth, onToast, onClose }: PricingModalProps) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('yearly');
  const [checkoutPlan, setCheckoutPlan] = useState<'pro' | 'premium' | null>(null);
  const [contactNote, setContactNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<UpgradeOrderItem | null>(null);
  const [error, setError] = useState<string | null>(null);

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
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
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

  const plansToShow: PlanId[] = ['free', 'pro', 'premium'];

  const handleSelectPlan = (planId: PlanId) => {
    setError(null);
    setCreatedOrder(null);
    if (planId === 'free') {
      if (!user) {
        onOpenAuth('register', 'Đăng ký miễn phí để nhận ngay gói Dùng thử Pro 7 ngày (sau 7 ngày tự chuyển về gói Free 0đ).');
      }
      return;
    }
    if (planId !== 'pro' && planId !== 'premium') return;
    if (!user) {
      onOpenAuth(
        'register',
        `Hãy tạo tài khoản trước (tặng sẵn 7 ngày dùng thử Pro miễn phí!) rồi bạn có thể nâng cấp lên gói ${PLAN_CATALOG[planId].name} bất kỳ lúc nào.`
      );
      return;
    }
    setCheckoutPlan(planId);
  };

  const handleCreateOrder = async () => {
    if (!checkoutPlan) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await createUpgradeRequest({
        requestedPlan: checkoutPlan,
        billingCycle,
        note: contactNote.trim(),
      });
      setCreatedOrder(res.order);
      onToast(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo đơn nâng cấp.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-card modal-pricing"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pricing-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h3 id="pricing-modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Crown size={18} color="#5b46f6" /> Bảng giá Viet Humanizer Studio (v6.0)
            </h3>
            <div style={{ fontSize: 12.5, color: '#64748b', marginTop: 2 }}>
              Tối ưu riêng cho SEOer &amp; Team Content Việt Nam — tiết kiệm ~70% so với Quetext (~400k–750k/tháng)
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" aria-label="Đóng bảng giá" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {reason && (
          <div className="auth-reason-box">
            <Lock size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{reason}</span>
          </div>
        )}

        {!user && (
          <div className="trial-gift-box" style={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', flex: 1, minWidth: 220 }}>
              <Gift size={18} style={{ flexShrink: 0, marginTop: 2 }} />
              <div>
                <strong>Chưa có tài khoản?</strong> Đăng ký ngay để nhận <strong>7 ngày Dùng thử Pro miễn phí (0đ)</strong>{' '}
                — mở khóa gần như trọn bộ tính năng Pro, hết 7 ngày tự về gói Free, không tự thu phí!
              </div>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onOpenAuth('register', 'Đăng ký trong 15 giây để kích hoạt ngay 7 ngày Dùng thử Pro 0đ!')}
            >
              <Sparkles size={13} /> Nhận 7 ngày Pro 0đ
            </button>
          </div>
        )}

        {/* Billing Cycle Toggle */}
        <div className="billing-toggle-row">
          <div className="tabs" role="tablist" aria-label="Chu kỳ thanh toán" style={{ marginBottom: 0 }}>
            <button
              type="button"
              role="tab"
              aria-selected={billingCycle === 'monthly'}
              className={`tab-btn ${billingCycle === 'monthly' ? 'active' : ''}`}
              onClick={() => setBillingCycle('monthly')}
            >
              Trả theo Tháng
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={billingCycle === 'yearly'}
              className={`tab-btn ${billingCycle === 'yearly' ? 'active' : ''}`}
              onClick={() => setBillingCycle('yearly')}
            >
              Trả theo Năm <span className="save-pill">-20%</span>
            </button>
          </div>
          {user && (
            <span className="meta-pill">
              Gói hiện tại: <strong>{user.planLabel}</strong>
              {user.daysLeft !== null ? ` (còn ${user.daysLeft} ngày)` : ''}
            </span>
          )}
        </div>

        {/* 3 Plan Cards */}
        <div className="pricing-grid">
          {plansToShow.map((planId) => {
            const def = PLAN_CATALOG[planId];
            const isCurrent = user?.role !== 'admin' && user?.plan === planId;
            const displayPrice =
              billingCycle === 'yearly' ? def.yearlyMonthlyEquivalentVnd : def.monthlyPriceVnd;

            return (
              <div key={planId} className={`plan-card ${def.highlight ? 'plan-card-featured' : ''}`}>
                <div className="plan-card-top">
                  <span className={`plan-badge ${def.highlight ? 'plan-badge-featured' : ''}`}>{def.badge}</span>
                  <h4>{def.name}</h4>
                  <p className="plan-tagline">{def.tagline}</p>
                </div>

                <div className="plan-price-block">
                  <div className="plan-price">
                    {formatVnd(displayPrice)}
                    <span>{planId === 'free' ? ' / mãi mãi' : ' / tháng'}</span>
                  </div>
                  <div className="plan-price-sub">
                    {planId === 'free'
                      ? 'Không cần thẻ · Tặng thêm 7 ngày Pro khi mới đăng ký'
                      : billingCycle === 'yearly'
                        ? `Thanh toán ${formatVnd(def.yearlyTotalVnd)}/năm (tiết kiệm ${formatVnd(def.monthlyPriceVnd * 12 - def.yearlyTotalVnd)})`
                        : 'Linh hoạt từng tháng · Có thể đổi sang gói năm giảm 20%'}
                  </div>
                </div>

                <ul className="plan-feature-list">
                  {def.highlights.map((h, i) => (
                    <li key={i}>
                      <Check size={14} color="#10b981" style={{ flexShrink: 0, marginTop: 2 }} />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className={`btn ${def.highlight ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ width: '100%', marginTop: 'auto' }}
                  disabled={isCurrent}
                  onClick={() => handleSelectPlan(planId)}
                >
                  {isCurrent
                    ? 'Đang sử dụng gói này'
                    : planId === 'free'
                      ? user
                        ? 'Gói cơ bản sau dùng thử'
                        : 'Bắt đầu miễn phí (Tặng 7 ngày Pro)'
                      : def.ctaLabel}
                </button>
              </div>
            );
          })}
        </div>

        {/* Inline Upgrade Order Creation Box */}
        {checkoutPlan && user && (
          <div className="checkout-box">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: 14, color: '#0f172a' }}>
                Đăng ký nâng cấp: {PLAN_CATALOG[checkoutPlan].name} —{' '}
                {billingCycle === 'yearly'
                  ? `${formatVnd(PLAN_CATALOG[checkoutPlan].yearlyTotalVnd)} / năm`
                  : `${formatVnd(PLAN_CATALOG[checkoutPlan].monthlyPriceVnd)} / tháng`}
              </strong>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCheckoutPlan(null)}>
                Đổi gói khác
              </button>
            </div>

            {error && <div className="error-box" style={{ marginTop: 10, marginBottom: 0 }}>{error}</div>}

            {!createdOrder ? (
              <div style={{ marginTop: 10, display: 'grid', gap: 10 }}>
                <div>
                  <label className="field-label" htmlFor="upgrade-contact-note">
                    Số Zalo / SĐT liên hệ hoặc yêu cầu xuất hóa đơn (tùy chọn)
                  </label>
                  <input
                    id="upgrade-contact-note"
                    className="text-input"
                    placeholder="Ví dụ: Zalo 09xx.xxx.xxx — kích hoạt cho team content 5 người"
                    value={contactNote}
                    onChange={(e) => setContactNote(e.target.value)}
                  />
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={submitting}
                    onClick={() => void handleCreateOrder()}
                  >
                    {submitting ? 'Đang tạo mã đơn...' : 'Xác nhận tạo mã đơn nâng cấp'}
                  </button>
                  <span style={{ fontSize: 12, color: '#64748b' }}>
                    Tài khoản nhận gói: <strong>{user.email}</strong>
                  </span>
                </div>
              </div>
            ) : (
              <div className="order-success-box">
                <div style={{ fontWeight: 800, color: '#065f46', marginBottom: 4 }}>
                  ✓ Đã tạo đơn nâng cấp thành công!
                </div>
                <div style={{ fontSize: 13, color: '#1e293b', lineHeight: 1.6 }}>
                  Mã đơn của bạn:{' '}
                  <strong className="mono-code">{createdOrder.orderCode || createdOrder.order_code}</strong> · Số tiền:{' '}
                  <strong>{formatVnd(createdOrder.amountVnd ?? createdOrder.amount_vnd ?? 0)}</strong>
                </div>
                <div style={{ fontSize: 12, color: '#475569', marginTop: 4, lineHeight: 1.5 }}>
                  Ghi đúng nội dung chuyển khoản là mã đơn trên và gửi cho Admin. Ngay khi Admin bấm <strong>Duyệt</strong>{' '}
                  trong bảng Quản trị, hạn mức gói <strong>{PLAN_CATALOG[checkoutPlan].name}</strong> sẽ mở tự động trên
                  tài khoản <strong>{user.email}</strong>!
                </div>
                <div style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      const code = createdOrder.orderCode || createdOrder.order_code || '';
                      void navigator.clipboard.writeText(code);
                      onToast(`Đã sao chép mã đơn ${code}!`);
                    }}
                  >
                    <Copy size={13} /> Copy mã đơn {createdOrder.orderCode || createdOrder.order_code}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Compact Comparison Matrix */}
        <details className="pricing-details" style={{ marginTop: 14 }}>
          <summary>Xem bảng so sánh chi tiết 9 tính năng giữa Free / Dùng thử 7 ngày / Pro / Premium</summary>
          <div className="pricing-table-wrap">
            <table className="pricing-table">
              <thead>
                <tr>
                  <th>Tính năng</th>
                  <th>Free (0đ)</th>
                  <th>Trial 7 ngày</th>
                  <th>Pro (149k)</th>
                  <th>Premium (349k)</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((r) => (
                  <tr key={r.label}>
                    <td>{r.label}</td>
                    <td>{r.free}</td>
                    <td>{r.trial}</td>
                    <td><strong>{r.pro}</strong></td>
                    <td><strong>{r.premium}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </div>
    </div>
  );
}
