import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Gift,
  Lock,
  QrCode,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import {
  PLAN_CATALOG,
  formatVnd,
  type AuthUserProfile,
  type BillingCycle,
  type PlanId,
} from '../engine/plans';
import {
  checkUpgradeOrderStatus,
  createUpgradeRequest,
  type PaymentInstruction,
  type UpgradeOrderItem,
} from '../engine/authClient';
import { trackFunnelEvent } from '../engine/analytics';

interface PricingModalProps {
  user: AuthUserProfile | null;
  zaloUrl?: string;
  reason?: string | null;
  onOpenAuth: (mode: 'login' | 'register', reason?: string) => void;
  onPlanActivated?: (updatedUser: AuthUserProfile) => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

const COMPARE_ROWS: Array<{
  label: string;
  free: string;
  pro: string;
  premium: string;
  agency: string;
}> = [
  { label: 'Kiểm tra độ tự nhiên & độ tin cậy SEO miễn phí', free: 'Không giới hạn', pro: 'Không giới hạn', premium: 'Không giới hạn', agency: 'Không giới hạn' },
  { label: 'Viết lại tự nhiên & Tạo bài SEO từ dàn ý / tháng (mỗi 1.500 từ tính 1 lượt)', free: '3 lượt (≤1.000t)', pro: '60 lượt (≤4.500t)', premium: '250 lượt (≤4.500t)', agency: '600 lượt (≤4.500t)' },
  { label: 'Kiểm tra Đạo văn trực tuyến toàn diện', free: '3 lượt (≤1.000t)', pro: '50 lượt (≤6.000t)', premium: '200 lượt (≤8.000t)', agency: '500 lượt (≤12.000t)' },
  { label: 'Sửa riêng từng câu Đạo văn & mùi AI 1 chạm (~4 giây)', free: 'Khóa', pro: 'Mở đầy đủ', premium: 'Mở đầy đủ', agency: 'Ưu tiên cao nhất' },
  { label: 'Phân tích Đối thủ Top 5 Google & Làm mới bài cũ URL', free: '1 lượt / tháng', pro: '30 lượt / tháng', premium: '120 lượt / tháng', agency: '300 lượt / tháng' },
  { label: 'Xuất Word / PDF & Link báo cáo duyệt bài công khai', free: 'Khóa', pro: 'Mở đầy đủ', premium: 'Mở đầy đủ', agency: 'White-Label Agency' },
  { label: 'Đăng nháp WordPress 1 chạm + Tiện ích Chrome PenBot', free: 'Khóa', pro: 'Mở đầy đủ', premium: 'Mở đầy đủ', agency: 'Mở cho cả đội ngũ' },
  { label: 'Brand Voice riêng + Đồng bộ JSON', free: '1 hồ sơ', pro: '3 hồ sơ + JSON', premium: '20 hồ sơ + JSON', agency: '50 hồ sơ + JSON' },
  { label: 'Lưu lịch sử bài viết', free: '5 bài', pro: '30 bài', premium: '100 bài', agency: '300 bài' },
];

export default function PricingModal({
  user,
  zaloUrl = 'https://zalo.me/0919113630',
  reason,
  onOpenAuth,
  onPlanActivated,
  onToast,
  onClose,
}: PricingModalProps) {
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('yearly');
  const [checkoutPlan, setCheckoutPlan] = useState<'pro' | 'premium' | 'agency' | null>(null);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [checkingNow, setCheckingNow] = useState(false);
  const [createdOrder, setCreatedOrder] = useState<UpgradeOrderItem | null>(null);
  const [paymentInfo, setPaymentInfo] = useState<PaymentInstruction | null>(null);
  const [useFallbackQr, setUseFallbackQr] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const checkoutBoxRef = useRef<HTMLDivElement | null>(null);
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

  const orderCode = createdOrder?.orderCode || createdOrder?.order_code || '';
  const orderStatus = createdOrder?.status || '';

  // Auto-poll every 4s while payment QR is waiting for bank transfer confirmation
  useEffect(() => {
    if (!orderCode || (orderStatus !== 'pending' && orderStatus !== 'underpaid')) return;
    let cancelled = false;
    const poll = async () => {
      try {
        const res = await checkUpgradeOrderStatus(orderCode);
        if (cancelled) return;
        setCreatedOrder((prev) => (prev ? { ...prev, ...res.order } : res.order));
        if (res.order.status === 'approved' && res.user) {
          onPlanActivated?.(res.user);
          onToast(`Thanh toán thành công! Gói ${res.user.planLabel} đã tự động kích hoạt.`);
        }
      } catch {
        // Ignore transient network hiccups during polling
      }
    };
    const timer = window.setInterval(() => void poll(), 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orderCode, orderStatus]);

  const plansToShow: PlanId[] = ['free', 'pro', 'premium', 'agency'];

  const handleSelectPlan = async (planId: PlanId) => {
    setError(null);
    if (planId === 'free') {
      if (!user) {
        onOpenAuth('register', 'Đăng ký miễn phí để nhận ngay gói Dùng thử Pro 7 ngày (sau 7 ngày tự chuyển về gói Free 0đ).');
      }
      return;
    }
    if (planId !== 'pro' && planId !== 'premium' && planId !== 'agency') return;
    if (!user) {
      onOpenAuth(
        'register',
        `Hãy tạo tài khoản trước (tặng sẵn 7 ngày dùng thử Pro miễn phí!) rồi bạn có thể nâng cấp lên gói ${PLAN_CATALOG[planId].name} bất kỳ lúc nào.`
      );
      return;
    }

    setCheckoutPlan(planId);
    setCreatingOrder(true);
    setUseFallbackQr(false);
    setCreatedOrder(null);
    setPaymentInfo(null);
    try {
      const res = await createUpgradeRequest({
        requestedPlan: planId,
        billingCycle,
      });
      setCreatedOrder(res.order);
      setPaymentInfo(res.payment || null);
      trackFunnelEvent('create_qr_order', { plan: planId, cycle: billingCycle });
      window.setTimeout(() => checkoutBoxRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể khởi tạo mã thanh toán VietQR.');
    } finally {
      setCreatingOrder(false);
    }
  };

  const handleManualCheckNow = async () => {
    if (!orderCode) return;
    setCheckingNow(true);
    try {
      const res = await checkUpgradeOrderStatus(orderCode);
      setCreatedOrder((prev) => (prev ? { ...prev, ...res.order } : res.order));
      if (res.order.status === 'approved' && res.user) {
        onPlanActivated?.(res.user);
        onToast(`Đã xác nhận thanh toán! Gói ${res.user.planLabel} đã mở khóa ngay.`);
      } else if (res.order.status === 'underpaid') {
        onToast(`Đã nhận ${formatVnd(res.order.paidAmountVnd || 0)} — còn thiếu ${formatVnd(res.order.remainingVnd || 0)}.`);
      } else {
        onToast('Chưa ghi nhận giao dịch về tài khoản. Nếu bạn vừa chuyển, vui lòng đợi thêm 5–10 giây nhé!');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không kiểm tra được trạng thái lúc này.');
    } finally {
      setCheckingNow(false);
    }
  };

  const copyValue = (val: string, label: string) => {
    void navigator.clipboard.writeText(val);
    onToast(`Đã sao chép ${label}: ${val}`);
  };

  const activeQrUrl = paymentInfo
    ? useFallbackQr
      ? paymentInfo.fallbackQrUrl
      : paymentInfo.qrUrl
    : '';
  const totalAmount = createdOrder?.amountVnd ?? createdOrder?.amount_vnd ?? 0;
  const paidAmount = createdOrder?.paidAmountVnd ?? createdOrder?.paid_amount_vnd ?? 0;
  const remainingAmount = Math.max(0, totalAmount - paidAmount);

  return (
    <div className="modal-backdrop" data-clarity-mask="true" onClick={onClose}>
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
              <Crown size={19} color="#7444fd" /> Bảng giá gói dịch vụ Viet Humanizer
            </h3>
            <div style={{ fontSize: 13.5, color: '#667080', marginTop: 4, lineHeight: 1.6 }}>
              Linh hoạt theo nhu cầu cá nhân và đội ngũ Content SEO — thanh toán VietQR tự động kích hoạt trong vài giây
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
              onClick={() => onOpenAuth('register', 'Đăng ký và xác nhận email để mở 7 ngày Dùng thử Pro 0đ!')}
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
              onClick={() => {
                setBillingCycle('monthly');
                setCreatedOrder(null);
                setCheckoutPlan(null);
              }}
            >
              Trả theo Tháng
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={billingCycle === 'yearly'}
              className={`tab-btn ${billingCycle === 'yearly' ? 'active' : ''}`}
              onClick={() => {
                setBillingCycle('yearly');
                setCreatedOrder(null);
                setCheckoutPlan(null);
              }}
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
                      <Check size={14} color="#10b981" style={{ flexShrink: 0, marginTop: 3 }} />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  className={`btn ${def.highlight ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ width: '100%', marginTop: 'auto' }}
                  disabled={isCurrent || (creatingOrder && checkoutPlan === planId)}
                  onClick={() => void handleSelectPlan(planId)}
                >
                  {creatingOrder && checkoutPlan === planId
                    ? 'Đang tạo mã VietQR...'
                    : isCurrent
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

        {error && <div className="error-box" style={{ marginTop: 14, marginBottom: 0 }}>{error}</div>}

        {/* Instant VietQR Dynamic Checkout Box */}
        {checkoutPlan && createdOrder && user && (
          <div ref={checkoutBoxRef} className="checkout-box anim-up">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <QrCode size={18} color="#7444fd" />
                <strong style={{ fontSize: 15, color: '#282c32' }}>
                  Thanh toán VietQR tự động — {PLAN_CATALOG[checkoutPlan].name} (
                  {billingCycle === 'yearly' ? '1 năm' : '1 tháng'})
                </strong>
              </div>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setCheckoutPlan(null);
                  setCreatedOrder(null);
                }}
              >
                Đổi gói khác
              </button>
            </div>

            {orderStatus === 'approved' ? (
              <div className="order-success-box" style={{ textAlign: 'center', padding: '22px 18px' }}>
                <CheckCircle2 size={36} color="#059669" style={{ marginBottom: 8 }} />
                <div style={{ fontSize: 17, fontWeight: 800, color: '#065f46', marginBottom: 6 }}>
                  Thanh toán thành công! Gói {PLAN_CATALOG[checkoutPlan].name} đã được kích hoạt tự động!
                </div>
                <div style={{ fontSize: 13.5, color: '#334155', marginBottom: 14 }}>
                  Mã đơn <strong className="mono-code">{orderCode}</strong> đã được đối soát hoàn tất cho tài khoản{' '}
                  <strong>{user.email}</strong>.
                </div>
                <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
                  Bắt đầu sử dụng ngay
                </button>
              </div>
            ) : (
              <div className="qr-pay-grid">
                {/* Left: VietQR Image */}
                <div className="qr-card-frame">
                  {paymentInfo?.configured && activeQrUrl ? (
                    <>
                      <img
                        src={activeQrUrl}
                        alt={`Mã VietQR thanh toán đơn ${orderCode}`}
                        className="qr-img"
                        onError={() => {
                          if (!useFallbackQr) setUseFallbackQr(true);
                        }}
                      />
                      <div style={{ fontSize: 12, color: '#667080', marginTop: 8, textAlign: 'center', lineHeight: 1.5 }}>
                        Mở App Ngân hàng bất kỳ và quét mã — đã tự điền sẵn số tiền &amp; nội dung
                      </div>
                    </>
                  ) : (
                    <div className="empty-box" style={{ textAlign: 'center', padding: 18 }}>
                      Quản trị viên chưa nhập số tài khoản ngân hàng nhận tiền trong bảng Quản trị. Bạn vẫn có thể giữ mã
                      đơn <strong className="mono-code">{orderCode}</strong> để được hỗ trợ kích hoạt.
                    </div>
                  )}
                </div>

                {/* Right: Copyable Bank Details + Live Polling Status */}
                <div className="qr-info-col">
                  {orderStatus === 'underpaid' && (
                    <div className="auth-reason-box" style={{ marginBottom: 10 }}>
                      <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                      <div>
                        Đã nhận <strong>{formatVnd(paidAmount)}</strong> — còn thiếu{' '}
                        <strong>{formatVnd(remainingAmount)}</strong>. Vui lòng chuyển bổ sung đúng{' '}
                        <strong>{formatVnd(remainingAmount)}</strong> với cùng nội dung{' '}
                        <strong className="mono-code">{orderCode}</strong> để hệ thống tự kích hoạt!
                      </div>
                    </div>
                  )}

                  <div className="qr-detail-list">
                    {paymentInfo?.configured && (
                      <>
                        <div className="qr-detail-row">
                          <span>Ngân hàng</span>
                          <strong>{paymentInfo.bankCode}</strong>
                        </div>
                        <div className="qr-detail-row">
                          <span>Số tài khoản</span>
                          <div className="qr-copy-inline">
                            <strong className="mono-code">{paymentInfo.accountNumber}</strong>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ padding: '4px 10px', fontSize: 11.5 }}
                              onClick={() => copyValue(paymentInfo.accountNumber, 'số tài khoản')}
                            >
                              <Copy size={12} /> Copy
                            </button>
                          </div>
                        </div>
                        {paymentInfo.accountName && (
                          <div className="qr-detail-row">
                            <span>Chủ tài khoản</span>
                            <strong>{paymentInfo.accountName}</strong>
                          </div>
                        )}
                      </>
                    )}
                    <div className="qr-detail-row">
                      <span>{orderStatus === 'underpaid' ? 'Số tiền cần chuyển thêm' : 'Số tiền chính xác'}</span>
                      <div className="qr-copy-inline">
                        <strong style={{ color: '#7444fd', fontSize: 16 }}>
                          {formatVnd(orderStatus === 'underpaid' ? remainingAmount : totalAmount)}
                        </strong>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '4px 10px', fontSize: 11.5 }}
                          onClick={() =>
                            copyValue(String(orderStatus === 'underpaid' ? remainingAmount : totalAmount), 'số tiền')
                          }
                        >
                          <Copy size={12} /> Copy
                        </button>
                      </div>
                    </div>
                    <div className="qr-detail-row">
                      <span>Nội dung CK (Bắt buộc)</span>
                      <div className="qr-copy-inline">
                        <strong className="mono-code" style={{ color: '#b91c1c', borderColor: '#fca5a5' }}>
                          {orderCode}
                        </strong>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          style={{ padding: '4px 10px', fontSize: 11.5 }}
                          onClick={() => copyValue(orderCode, 'nội dung chuyển khoản')}
                        >
                          <Copy size={12} /> Copy
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="qr-status-bar">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5, color: '#4c2ac8', fontWeight: 700 }}>
                      <span className="pulse-dot" />
                      <span>
                        {paymentInfo?.autoApproveActive
                          ? 'Đang chờ nhận chuyển khoản (tự động kiểm tra mỗi 4 giây — mở gói ngay sau 5–15 giây)...'
                          : 'Sau khi chuyển khoản đúng mã đơn trên, gói sẽ được kích hoạt cho tài khoản của bạn.'}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={checkingNow}
                      onClick={() => void handleManualCheckNow()}
                    >
                      <RefreshCw size={13} /> {checkingNow ? 'Đang kiểm tra...' : 'Tôi đã chuyển khoản — Kiểm tra ngay'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Compact Comparison Matrix */}
        <details className="pricing-details" style={{ marginTop: 14 }}>
          <summary>Xem bảng so sánh chi tiết 9 tính năng giữa Free / Pro / Premium / Agency</summary>
          <div className="pricing-table-wrap">
            <table className="pricing-table">
              <thead>
                <tr>
                  <th>Tính năng</th>
                  <th>Free (0đ)</th>
                  <th>Pro (149k)</th>
                  <th>Premium (349k)</th>
                  <th>Agency (699k)</th>
                </tr>
              </thead>
              <tbody>
                {COMPARE_ROWS.map((r) => (
                  <tr key={r.label}>
                    <td>{r.label}</td>
                    <td>{r.free}</td>
                    <td><strong>{r.pro}</strong></td>
                    <td><strong>{r.premium}</strong></td>
                    <td><strong style={{ color: '#5e2ce8' }}>{r.agency}</strong></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>

        <div className="pricing-zalo-bar">
          <span>
            Cần tư vấn gói <strong>Premium / Agency</strong> cho đội nhóm hoặc hỗ trợ nâng cấp nhanh?
          </span>
          <a
            href={zaloUrl || 'https://zalo.me/0919113630'}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary btn-sm"
            onClick={() => trackFunnelEvent('click_support', { source: 'pricing_modal' })}
          >
            Nhắn Zalo hỗ trợ (0919 113 630)
          </a>
        </div>
      </div>
    </div>
  );
}
