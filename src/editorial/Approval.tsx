import { useEffect, useRef, useState } from 'react';
import { Check, Copy, FileCheck2, Link2, MessageSquare, RefreshCw, Unlink } from 'lucide-react';
import { copyArticleRichFormat } from '../engine/richFormat';
import './approval.css';

type Decision = 'approved' | 'changes';
type Permission = 'read' | 'comment' | 'review';
type Excerpt = { start: number; end: number };
interface Feedback extends Partial<Excerpt> {
  name: string;
  note: string;
  kind: Decision | 'comment';
  at: number;
}
interface Review {
  version: number;
  title: string;
  text: string;
  permission: Permission;
  brand: string;
  logo: string;
  createdAt: number;
  expiresAt: number;
  revokedAt: number | null;
  decision: Decision | null;
  comments: Feedback[];
}
interface ApprovalProps {
  articleId: string;
  title: string;
  text: string;
  isSignedIn: boolean;
  onLogin: () => void;
  onDecision: (status: Decision | 'review' | 'draft') => void;
}
interface HistoryData {
  reviews: Review[];
  canCreate: boolean;
  canBrand: boolean;
}

const permissions = { read: 'Chỉ xem', comment: 'Xem và nhận xét', review: 'Nhận xét và quyết định' };
const labels = { approved: 'Đã duyệt', changes: 'Yêu cầu sửa', comment: 'Nhận xét' };
const date = (time: number) =>
  new Date(time).toLocaleString('vi-VN', { dateStyle: 'short', timeStyle: 'short' });
const errorMessage = (error: unknown) =>
  error instanceof Error ? error.message : 'Không kết nối được máy chủ.';

async function api<T>(payload: Record<string, unknown>): Promise<T> {
  const res = await fetch('/api/approvals', {
    method: 'POST',
    credentials: 'token' in payload ? 'omit' : 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || 'Không tải được dữ liệu duyệt bài.');
  return data;
}

function Comments({ review }: { review: Review }) {
  return review.comments.map((item, i) => (
    <div key={i} className="rv-comment">
      <strong>{item.name}</strong> · <span data-kind={item.kind}>{labels[item.kind]}</span>
      <small>{date(item.at)}</small>
      {item.start !== undefined && <blockquote>{review.text.slice(item.start, item.end)}</blockquote>}
      {item.note && <div className="rv-text">{item.note}</div>}
    </div>
  ));
}

function Compare({ review, title, text }: Pick<ApprovalProps, 'text' | 'title'> & { review: Review }) {
  // Show the changed block with identical leading and trailing lines folded.
  const oldLines = review.text.split('\n');
  const newLines = text.split('\n');
  let start = 0;
  while (start < oldLines.length && oldLines[start] === newLines[start]) start++;
  let end = 0;
  while (
    end < Math.min(oldLines.length, newLines.length) - start &&
    oldLines.at(-end - 1) === newLines.at(-end - 1)
  )
    end++;
  const block = (lines: string[]) => lines.slice(start, lines.length - end).join('\n') || '(Trống)';
  return (
    <details>
      <summary>So sánh với bản đang sửa</summary>
      <div className="rv-diff">
        <div>
          <strong>Bản {review.version}</strong>
          {title !== review.title && <h4>{review.title}</h4>}
          {text !== review.text && <div className="rv-text">{block(oldLines)}</div>}
        </div>
        <div>
          <strong>Hiện tại</strong>
          {title !== review.title && <h4>{title}</h4>}
          {text !== review.text && <div className="rv-text">{block(newLines)}</div>}
        </div>
      </div>
      {text !== review.text && (
        <small>Phần thay đổi bắt đầu ở dòng {start + 1}. Các dòng giống nhau ở đầu và cuối đã được ẩn.</small>
      )}
    </details>
  );
}

async function resizeLogo(file: File) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 2_000_000) {
    throw new Error('Chọn logo PNG, JPG hoặc WebP tối đa 2 MB.');
  }
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 180 / image.width, 60 / image.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Không đọc được logo.');
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas.toDataURL('image/png');
}

export function ApprovalPanel(props: ApprovalProps) {
  if (!props.isSignedIn)
    return (
      <section className="ed-box rv">
        <h3>
          <FileCheck2 size={18} /> Gửi duyệt bài viết
        </h3>
        <p>
          Đăng nhập để lưu từng phiên bản và tạo liên kết có thời hạn. Người nhận có thể chọn đoạn cần sửa,
          nhận xét hoặc duyệt bài mà không cần tài khoản.
        </p>
        <button className="ed-btn primary" onClick={props.onLogin}>
          Đăng nhập
        </button>
      </section>
    );
  return <ReviewHistory key={props.articleId} {...props} />;
}

function ReviewHistory({ articleId, title, text, onDecision }: ApprovalProps) {
  const [history, setHistory] = useState<HistoryData>();
  const [link, setLink] = useState<{ url: string; version: number }>();
  const [permission, setPermission] = useState<Permission>('review');
  const [days, setDays] = useState(7);
  const [logo, setLogo] = useState('');
  const [brand, setBrand] = useState('');
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [now, setNow] = useState(Date.now);
  const latest = history?.reviews[0];
  const last = history?.reviews.at(-1);
  const live = latest && !latest.revokedAt && latest.expiresAt > now;
  const changed = latest && (latest.text !== text || latest.title !== title);
  const status =
    latest && (!latest.revokedAt && !changed ? latest.decision || (live ? 'review' : 'draft') : 'draft');
  const callback = useRef(onDecision);
  useEffect(() => {
    callback.current = onDecision;
  }, [onDecision]);
  useEffect(() => {
    if (status) callback.current(status);
  }, [status, latest?.version]);

  const run = async (work: () => Promise<void>) => {
    setError('');
    setBusy(true);
    try {
      await work();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
      setNow(Date.now());
    }
  };

  async function load(before?: number) {
    const result = await api<HistoryData>({ action: 'history', articleId, before });
    setHistory((prev) =>
      before && prev ? { ...result, reviews: [...prev.reviews, ...result.reviews] } : result,
    );
  }
  useEffect(() => {
    let active = true;
    api<HistoryData>({ action: 'history', articleId })
      .then((data) => {
        if (active) setHistory(data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [articleId]);

  const create = () => {
    if (live && !window.confirm('Tạo bản mới sẽ vô hiệu hóa ngay liên kết cũ. Tiếp tục?')) return;
    void run(async () => {
      const data = await api<{ token: string; review: Review }>({
        action: 'create',
        articleId,
        baseVersion: latest?.version || 0,
        title,
        text,
        days,
        permission,
        brand,
        logo,
      });
      setLink({ url: location.origin + '/duyet/#review=' + data.token, version: data.review.version });
      setCopied(false);
      setHistory((prev) => prev && { ...prev, reviews: [data.review, ...prev.reviews] });
    });
  };

  const revoke = () => {
    if (
      !latest ||
      !window.confirm('Thu hồi liên kết và hủy trạng thái duyệt của phiên bản này? Lịch sử vẫn được lưu.')
    )
      return;
    void run(async () => {
      await api({ action: 'revoke', articleId, version: latest.version });
      setLink(undefined);
      setHistory(
        (prev) =>
          prev && { ...prev, reviews: [{ ...latest, revokedAt: Date.now() }, ...prev.reviews.slice(1)] },
      );
    });
  };

  return (
    <section className="ed-box rv" data-clarity-mask="true">
      <div className="rv-row">
        <h3>
          <FileCheck2 size={18} /> Duyệt bài viết
        </h3>
        <button className="ed-btn" disabled={busy} onClick={() => void run(() => load())}>
          <RefreshCw size={15} /> {busy ? 'Đang xử lý…' : 'Cập nhật phản hồi'}
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {live && link?.version === latest.version && (
        <div className="rv-link" data-clarity-mask="true">
          <strong>Liên kết bản {latest.version}</strong>
          <div className="rv-row">
            <input
              aria-label="Liên kết duyệt bài"
              readOnly
              value={link.url}
              onFocus={(e) => e.target.select()}
            />
            <button
              className="ed-btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link.url);
                  setCopied(true);
                } catch {
                  setError('Hãy chọn và sao chép liên kết thủ công.');
                }
              }}
            >
              <Copy size={15} /> {copied ? 'Đã sao chép' : 'Sao chép'}
            </button>
          </div>
          <small>
            Hãy lưu liên kết trước khi rời mục này. Máy chủ chỉ lưu mã băm và không thể hiển thị lại liên kết.
          </small>
        </div>
      )}
      {changed && (
        <p className="rv-warning">
          Bản đang sửa khác bản {latest.version}. Mọi phản hồi trước đó chỉ áp dụng cho bản đã gửi.
        </p>
      )}
      {history?.canCreate && (
        <div className="rv-create">
          <p className="ed-note">
            Tiêu đề và toàn văn sẽ được lưu trên máy chủ. Bất kỳ ai có liên kết đều được xem bài và phản hồi
            của mọi người. Tên người duyệt do họ tự nhập.
          </p>
          <div className="rv-row">
            <label className="ed-field">
              Quyền của người nhận
              <select value={permission} onChange={(e) => setPermission(e.target.value as Permission)}>
                {Object.entries(permissions).map(([key, value]) => (
                  <option key={key} value={key}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
            <label className="ed-field">
              Thời hạn
              <select value={days} onChange={(e) => setDays(Number(e.target.value))}>
                {[1, 3, 7, 14, 30].map((n) => (
                  <option key={n} value={n}>
                    {n} ngày
                  </option>
                ))}
              </select>
            </label>
          </div>
          {history.canBrand && (
            <details>
              <summary>Thương hiệu Agency</summary>
              <label className="ed-field">
                Tên hiển thị
                <input value={brand} onChange={(e) => setBrand(e.target.value)} maxLength={80} />
              </label>
              <label className="ed-field">
                Logo (PNG, JPG hoặc WebP, tối đa 2 MB)
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.currentTarget.files?.[0];
                    e.currentTarget.value = '';
                    if (file) void run(async () => setLogo(await resizeLogo(file)));
                  }}
                />
              </label>
              {logo && (
                <div className="rv-row">
                  <img src={logo} alt="Logo" />
                  <button className="ed-btn" onClick={() => setLogo('')}>
                    Bỏ logo
                  </button>
                </div>
              )}
            </details>
          )}
          <div className="rv-row">
            <button
              className="ed-btn primary"
              disabled={busy || !title.trim() || !text.trim()}
              onClick={create}
            >
              <Link2 size={16} /> {latest ? 'Tạo liên kết cho bản mới' : 'Tạo liên kết duyệt bài'}
            </button>
            {(!title.trim() || !text.trim()) && <small>Hãy nhập tiêu đề và nội dung trước.</small>}
          </div>
        </div>
      )}
      {history && !history.canCreate && (
        <p>Tạo liên kết duyệt bài dành cho gói dùng thử Pro, Pro, Premium và Agency.</p>
      )}
      {history?.reviews.map((review, i) => (
        <div key={review.version} className="rv-entry">
          <div className="rv-row">
            <strong>
              Bản {review.version} ·{' '}
              <span data-kind={review.decision}>
                {review.decision ? labels[review.decision] : permissions[review.permission]}
              </span>
            </strong>
            {i === 0 && live && (
              <button className="ed-btn" disabled={busy} onClick={revoke}>
                <Unlink size={14} /> Thu hồi
              </button>
            )}
          </div>
          <small>
            Tạo lúc {date(review.createdAt)} ·{' '}
            {review.revokedAt
              ? 'Đã thu hồi'
              : i
                ? 'Đã thay thế'
                : (live ? 'Hết hạn lúc ' : 'Đã hết hạn lúc ') + date(review.expiresAt)}
          </small>
          <Comments review={review} />
          <details>
            <summary>Xem bản đã gửi</summary>
            <h4>{review.title}</h4>
            <div className="rv-text">{review.text}</div>
          </details>
          {(review.title !== title || review.text !== text) && (
            <Compare review={review} title={title} text={text} />
          )}
        </div>
      ))}
      {last && last.version > 1 && (
        <button className="ed-btn" disabled={busy} onClick={() => void run(() => load(last.version))}>
          Xem phiên bản cũ hơn
        </button>
      )}
    </section>
  );
}

export function PublicApproval({ token }: { token: string }) {
  return <PublicReview key={token} token={token} />;
}

function PublicReview({ token }: { token: string }) {
  const [review, setReview] = useState<Review>();
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const [excerpt, setExcerpt] = useState<Excerpt>();
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const content = useRef<HTMLElement>(null);
  const editable = review && !review.decision && review.permission !== 'read';

  useEffect(() => {
    let active = true;
    api<{ review: Review }>({ action: 'open', token })
      .then((data) => {
        if (active) setReview(data.review);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (!editable) return;
    const capture = () => {
      const root = content.current;
      const selection = window.getSelection();
      if (!root || !selection?.rangeCount || selection.isCollapsed) return;
      const range = selection.getRangeAt(0);
      if (!root.contains(range.commonAncestorContainer)) return;
      const length = range.toString().length;
      if (length > 500) {
        setExcerpt(undefined);
        setError('Hãy chọn tối đa 500 ký tự.');
        return;
      }
      const prefix = range.cloneRange();
      prefix.selectNodeContents(root);
      prefix.setEnd(range.startContainer, range.startOffset);
      const start = prefix.toString().length;
      setError('');
      setExcerpt({ start, end: start + length });
    };
    document.addEventListener('selectionchange', capture);
    return () => document.removeEventListener('selectionchange', capture);
  }, [editable]);

  const respond = async (kind: Feedback['kind']) => {
    if (kind !== 'comment' && !window.confirm('Ghi nhận quyết định và đóng phần phản hồi của phiên bản này?'))
      return;
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = await api<{ review: Review }>({ action: 'respond', token, kind, name, note, ...excerpt });
      setReview(data.review);
      setNote('');
      setExcerpt(undefined);
      setNotice('Đã ghi nhận phản hồi.');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (!review)
    return (
      <main className="rv rv-public">
        <section className="rv-card">
          <h1>Duyệt bài viết</h1>
          {busy ? (
            <p role="status">Đang tải bản duyệt…</p>
          ) : (
            <>
              <p role="alert">{error}</p>
              <a href="/">Quay về trang chủ</a>
            </>
          )}
        </section>
      </main>
    );
  return (
    <main className="rv rv-public" data-clarity-mask="true">
      <header className="rv-row">
        {review.logo && <img src={review.logo} alt="Logo" />}
        <strong>{review.brand || (review.logo ? '' : 'Viet Humanizer')}</strong>
        <span>
          Bản {review.version} · Hết hạn lúc {date(review.expiresAt)}
        </span>
      </header>
      <div className="rv-layout">
        <section className="rv-card">
          <div className="rv-row" style={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <h1 style={{ margin: 0 }}>{review.title}</h1>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={async () => {
                try {
                  const { rich } = await copyArticleRichFormat(review.text, { fallbackH1: review.title });
                  setNotice(
                    rich
                      ? 'Đã sao chép định dạng Word / Google Docs (giữ H1, H2, H3) — chỉ cần Ctrl+V!'
                      : 'Đã sao chép nội dung bài viết.'
                  );
                } catch {
                  setError('Hãy bôi đen văn bản và sao chép thủ công.');
                }
              }}
            >
              <Copy size={14} /> Copy dán Word / Docs
            </button>
          </div>
          <article ref={content} className="rv-text">
            {review.text}
          </article>
        </section>
        <aside className="rv-card">
          <h2>
            <MessageSquare size={19} />{' '}
            {review.decision ? labels[review.decision] : permissions[review.permission]}
          </h2>
          {editable && (
            <>
              <p>
                Chọn một đoạn trong bài để nhận xét riêng. Tên và phản hồi của bạn sẽ hiển thị với người có
                liên kết.
              </p>
              <label>
                Tên của bạn
                <input
                  value={name}
                  maxLength={80}
                  autoComplete="name"
                  onChange={(e) => setName(e.target.value)}
                  disabled={busy}
                />
              </label>
              {excerpt && (
                <>
                  <blockquote>{review.text.slice(excerpt.start, excerpt.end)}</blockquote>
                  <button className="btn btn-sm btn-secondary" onClick={() => setExcerpt(undefined)}>
                    Bỏ trích đoạn
                  </button>
                </>
              )}
              <label>
                Nhận xét
                <textarea
                  rows={4}
                  value={note}
                  maxLength={1500}
                  disabled={busy}
                  onChange={(e) => setNote(e.target.value)}
                />
              </label>
              <div className="rv-row">
                <button
                  className="btn btn-secondary"
                  disabled={busy || !name.trim() || !note.trim()}
                  onClick={() => void respond('comment')}
                >
                  Gửi nhận xét
                </button>
                {review.permission === 'review' && (
                  <>
                    <button
                      className="btn btn-secondary"
                      disabled={busy || !name.trim() || !note.trim()}
                      onClick={() => void respond('changes')}
                    >
                      Yêu cầu sửa
                    </button>
                    <button
                      className="btn btn-primary"
                      disabled={busy || !name.trim()}
                      onClick={() => void respond('approved')}
                    >
                      <Check size={16} /> Duyệt bài
                    </button>
                  </>
                )}
              </div>
              {review.permission === 'review' && (
                <small>
                  Duyệt bài hoặc yêu cầu sửa sẽ kết thúc lượt phản hồi. Bài viết chưa được xuất bản.
                </small>
              )}
            </>
          )}
          {error && <p role="alert">{error}</p>}
          {notice && <p role="status">{notice}</p>}
          <Comments review={review} />
        </aside>
      </div>
    </main>
  );
}
