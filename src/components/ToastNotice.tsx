import { AlertCircle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

/**
 * Infers semantic notification tone when child components call `onToast(msg)` with a plain string.
 */
export function inferToastTone(message: string): ToastTone {
  const m = message.trim().toLowerCase();
  if (
    /^(không thể|không |lỗi |thất bại|từ chối|hết hạn|quá giới hạn)/.test(m) ||
    /(lỗi kết nối|không tải được|không xuất được|không tạo được)/.test(m)
  ) {
    return 'error';
  }
  if (
    /(cảnh báo|chú ý|cần rà|vượt quá|thiếu |chưa có|tối thiểu|đã xóa|đã đăng xuất|từ chối đơn|sao chép thủ công)/.test(m)
  ) {
    return 'warning';
  }
  if (/^(đã chuyển|đã đưa|đã nạp|đã mở|đã khôi phục|đang |đã tải scorecard html)/.test(m)) {
    return 'info';
  }
  return 'success';
}

interface ToastNoticeProps {
  toast: ToastItem | null;
  onDismiss: () => void;
}

export default function ToastNotice({ toast, onDismiss }: ToastNoticeProps) {
  if (!toast) return null;

  const isError = toast.tone === 'error';
  const Icon =
    toast.tone === 'error'
      ? XCircle
      : toast.tone === 'warning'
        ? AlertCircle
        : toast.tone === 'info'
          ? Info
          : CheckCircle2;

  return (
    <div
      key={toast.id}
      className={`toast toast-${toast.tone}`}
      role={isError ? 'alert' : 'status'}
      aria-live={isError ? 'assertive' : 'polite'}
      data-toast-tone={toast.tone}
      data-clarity-mask="true"
    >
      <span className="toast-icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <span className="toast-body">{toast.message}</span>
      <button
        type="button"
        className="toast-close"
        aria-label="Đóng thông báo"
        onClick={onDismiss}
      >
        <X size={15} />
      </button>
    </div>
  );
}
