import { useState, type FormEvent } from 'react';
import { verifyEmail } from '../engine/authClient';
import type { AuthUserProfile } from '../engine/plans';

interface VerifyEmailFormProps {
  email: string;
  /** False when the server could not send the first code. */
  emailSent?: boolean;
  onVerified: (user: AuthUserProfile, message: string) => void;
}

export default function VerifyEmailForm({ email, emailSent = true, onVerified }: VerifyEmailFormProps) {
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(
    emailSent ? null : 'Chưa gửi được email. Hãy đăng nhập bằng Google với cùng email, hoặc bấm gửi lại mã.'
  );

  const submit = async (payload: { code: string } | { resend: true }) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await verifyEmail(payload);
      if (res.user && !res.user.needsEmailVerification) onVerified(res.user, res.message);
      else setNotice(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể xác nhận email lúc này.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form
      className="form-stack"
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void submit({ code });
      }}
    >
      <div className="info-box">
        Xác nhận email <strong>{email}</strong> để nhận gói Dùng thử Pro. Mã gồm 6 số và có hiệu lực trong 15 phút.
      </div>
      {error && <div className="error-box" role="alert">{error}</div>}
      {notice && <div className="info-box" role="status">{notice}</div>}
      <div>
        <label className="field-label" htmlFor="verify-code">Mã xác nhận trong email</label>
        <input
          id="verify-code"
          className="text-input"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="6 chữ số"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
        />
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button type="submit" className="btn btn-primary" disabled={busy || code.length !== 6}>
          {busy ? 'Đang xử lý...' : 'Xác nhận email'}
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => void submit({ resend: true })}>
          Gửi lại mã
        </button>
      </div>
    </form>
  );
}
