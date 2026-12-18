import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Gift, LogIn, ShieldCheck, UserPlus, X } from 'lucide-react';
import { loginAccount, loginWithGoogle, registerAccount } from '../engine/authClient';
import { trackFunnelEvent } from '../engine/analytics';
import type { AuthUserProfile } from '../engine/plans';

interface AuthModalProps {
  initialMode?: 'login' | 'register';
  initialReferralCode?: string;
  googleClientId?: string;
  reason?: string | null;
  onSuccess: (user: AuthUserProfile, message?: string) => void;
  onClose: () => void;
}

export default function AuthModal({
  initialMode = 'register',
  initialReferralCode = '',
  googleClientId = '',
  reason,
  onSuccess,
  onClose,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [referralCode, setReferralCode] = useState(initialReferralCode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);
  const referralCodeRef = useRef(referralCode);
  referralCodeRef.current = referralCode;
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const hasReferralBonus = referralCode.trim().length >= 5;
  const trialDays = hasReferralBonus ? 10 : 7;

  // Render official Google 1-click Sign-In button when GOOGLE_CLIENT_ID is configured
  useEffect(() => {
    const cid = (googleClientId || '').trim();
    if (!cid || typeof window === 'undefined') return;
    let cancelled = false;

    const renderBtn = () => {
      if (cancelled || !googleBtnRef.current) return;
      const g = (
        window as unknown as {
          google?: {
            accounts?: {
              id?: {
                initialize: (cfg: {
                  client_id: string;
                  callback: (resp: { credential?: string }) => void;
                }) => void;
                renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
              };
            };
          };
        }
      ).google;
      if (!g?.accounts?.id) return;
      g.accounts.id.initialize({
        client_id: cid,
        callback: async (resp: { credential?: string }) => {
          if (!resp.credential) return;
          setError(null);
          setSubmitting(true);
          try {
            const res = await loginWithGoogle({
              idToken: resp.credential,
              referralCode: referralCodeRef.current.trim() || undefined,
            });
            if (!res.user) throw new Error('Không nhận được thông tin tài khoản Google.');
            if (res.isNewUser) {
              trackFunnelEvent('register_trial', { method: 'google', hasRef: referralCodeRef.current.trim().length >= 5 });
            }
            onSuccessRef.current(res.user, res.message);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Đăng nhập Google thất bại.');
          } finally {
            setSubmitting(false);
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      g.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 360,
        text: mode === 'register' ? 'signup_with' : 'signin_with',
        locale: 'vi',
        shape: 'pill',
      });
    };

    const existing = document.getElementById('vh-google-gsi-sdk') as HTMLScriptElement | null;
    if (existing) {
      renderBtn();
      existing.addEventListener('load', renderBtn);
      return () => {
        cancelled = true;
        existing.removeEventListener('load', renderBtn);
      };
    }

    const script = document.createElement('script');
    script.id = 'vh-google-gsi-sdk';
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = renderBtn;
    document.head.appendChild(script);
    return () => {
      cancelled = true;
    };
  }, [googleClientId, mode]);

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
            'button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }
    if (mode === 'register' && password.length < 6) {
      setError('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }
    setSubmitting(true);
    try {
      const res =
        mode === 'register'
          ? await registerAccount({
              email: trimmedEmail,
              password,
              fullName: fullName.trim(),
              referralCode: referralCode.trim() || undefined,
            })
          : await loginAccount({ email: trimmedEmail, password });
      if (!res.user) throw new Error('Không nhận được thông tin tài khoản.');
      if (mode === 'register') {
        trackFunnelEvent('register_trial', { method: 'email', hasRef: hasReferralBonus });
      }
      onSuccess(
        res.user,
        res.message ||
          (mode === 'register'
            ? `Đăng ký thành công! Đã kích hoạt gói Dùng thử Pro ${trialDays} ngày miễn phí.`
            : `Chào mừng quay trở lại, ${res.user.fullName}!`)
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra, vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3 id="auth-modal-title">
            {mode === 'register'
              ? `Tạo tài khoản & Nhận ${trialDays} ngày Pro miễn phí`
              : 'Đăng nhập Viet Humanizer Studio'}
          </h3>
          <button type="button" className="btn btn-secondary btn-sm" aria-label="Đóng hộp thoại tài khoản" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        {reason && (
          <div className="auth-reason-box">
            <ShieldCheck size={15} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{reason}</span>
          </div>
        )}

        <div className="tabs" role="tablist" aria-label="Chọn đăng ký hoặc đăng nhập" style={{ marginBottom: 14 }}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            <UserPlus size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            Đăng ký (Tặng {trialDays} ngày Pro)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            style={{ flex: 1 }}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            <LogIn size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
            Đăng nhập
          </button>
        </div>

        {mode === 'register' && (
          <div className="trial-gift-box">
            <Gift size={17} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>
                Tự động kích hoạt gói Dùng thử Pro {trialDays} ngày (0đ)
                {hasReferralBonus ? ' (gồm +3 ngày quà mời)' : ''}:
              </strong>{' '}
              15 lượt Viết lại tự nhiên, 10 lượt Kiểm tra Đạo văn Web + Exclude URLs, 5 lượt Phân tích Top 5 Google
              &amp; mở khóa xuất Word/PDF Scorecard. Không cần thẻ tín dụng!
            </div>
          </div>
        )}

        {error && <div className="error-box" style={{ marginBottom: 12 }}>{error}</div>}

        {googleClientId.trim().length > 10 && (
          <div style={{ marginBottom: 14 }}>
            <div ref={googleBtnRef} style={{ display: 'flex', justifyContent: 'center', minHeight: 42 }} />
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                marginTop: 12,
                fontSize: 12,
                color: '#94a3b8',
              }}
            >
              <span style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
              <span>hoặc dùng Email</span>
              <span style={{ flex: 1, height: 1, background: '#e2e8f0' }} />
            </div>
          </div>
        )}

        <form className="form-stack" onSubmit={(e) => void handleSubmit(e)}>
          {mode === 'register' && (
            <div>
              <label className="field-label" htmlFor="auth-fullname">
                Họ tên / Tên team của bạn
              </label>
              <input
                id="auth-fullname"
                type="text"
                className="text-input"
                autoComplete="name"
                placeholder="Ví dụ: Nguyễn Minh Anh — Team SEO"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          )}

          <div>
            <label className="field-label" htmlFor="auth-email">
              Email *
            </label>
            <input
              id="auth-email"
              type="email"
              required
              className="text-input"
              autoComplete="email"
              placeholder="ban@congty.vn"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="field-label" htmlFor="auth-password">
              Mật khẩu {mode === 'register' ? '(tối thiểu 6 ký tự) *' : '*'}
            </label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' ? 6 : 1}
              className="text-input"
              autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {mode === 'register' && (
            <div>
              <label className="field-label" htmlFor="auth-refcode">
                Mã giới thiệu (tùy chọn — nhập mã để nhận thêm +3 ngày Pro, tổng 10 ngày!)
              </label>
              <input
                id="auth-refcode"
                type="text"
                className="text-input"
                placeholder="Ví dụ: VH7A9C2F (bỏ trống nếu không có)"
                value={referralCode}
                onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              />
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting} style={{ width: '100%', marginTop: 4 }}>
            {submitting
              ? 'Đang xác thực...'
              : mode === 'register'
                ? hasReferralBonus
                  ? 'Tạo tài khoản & Nhận 10 ngày Pro 0đ'
                  : 'Tạo tài khoản & Kích hoạt 7 ngày Pro 0đ'
                : 'Đăng nhập ngay'}
          </button>
        </form>

        <div style={{ fontSize: 12, color: '#667080', marginTop: 14, textAlign: 'center', lineHeight: 1.65 }}>
          Thông tin tài khoản và dữ liệu bài viết của bạn được mã hóa và bảo vệ tuyệt đối.
        </div>
      </div>
    </div>
  );
}
