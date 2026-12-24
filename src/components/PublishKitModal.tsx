import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Chrome,
  Code2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Globe,
  Lock,
  Send,
  X,
} from 'lucide-react';
import { publishToWordPress } from '../engine/authClient';
import type { AuthUserProfile } from '../engine/plans';

interface PublishKitModalProps {
  open: boolean;
  onClose: () => void;
  articleMarkdown: string;
  keyword: string;
  seoTitle?: string;
  seoDescription?: string;
  user: AuthUserProfile | null;
  saasAuthEnabled: boolean;
  onRequireAuth: (reason: string) => void;
  onRequireUpgrade: (reason: string) => void;
  onToast: (msg: string) => void;
}

const WP_SITE_STORAGE_KEY = 'vh_wp_site_pref_v7';

function toSlug(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 80);
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatInlineMd(s: string): string {
  return escapeHtml(s)
    .replace(
      /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>'
    )
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*/g, '<em>$1</em>');
}

export function markdownToCleanWordPressHtml(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const blocks: string[] = [];
  let inList = false;
  let paraBuf: string[] = [];

  const flushPara = () => {
    if (paraBuf.length) {
      blocks.push(`<p>${formatInlineMd(paraBuf.join(' ').trim())}</p>`);
      paraBuf = [];
    }
  };
  const closeList = () => {
    if (inList) {
      blocks.push('</ul>');
      inList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushPara();
      closeList();
      continue;
    }
    const h1 = line.match(/^#\s+(.+)$/);
    if (h1) {
      flushPara();
      closeList();
      // WordPress renders Post Title as H1 automatically; keep content headings H2/H3 cleanly
      continue;
    }
    const h2 = line.match(/^##\s+(.+)$/);
    if (h2) {
      flushPara();
      closeList();
      blocks.push(`<h2>${formatInlineMd(h2[1])}</h2>`);
      continue;
    }
    const h3 = line.match(/^###\s+(.+)$/);
    if (h3) {
      flushPara();
      closeList();
      blocks.push(`<h3>${formatInlineMd(h3[1])}</h3>`);
      continue;
    }
    const li = line.match(/^[-*•]\s+(.+)$/);
    if (li) {
      flushPara();
      if (!inList) {
        blocks.push('<ul>');
        inList = true;
      }
      blocks.push(`  <li>${formatInlineMd(li[1])}</li>`);
      continue;
    }
    closeList();
    paraBuf.push(line);
  }
  flushPara();
  closeList();
  return blocks.join('\n');
}

function extractFaqPairs(md: string): Array<{ q: string; a: string }> {
  const pairs: Array<{ q: string; a: string }> = [];
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  for (let i = 0; i < lines.length; i++) {
    const ln = lines[i].trim();
    const qMatch = ln.match(/^(?:#{2,4}\s*|\*\*)(.+\?)\**$/);
    if (qMatch) {
      const q = qMatch[1].replace(/\*\*/g, '').trim();
      const ansLines: string[] = [];
      for (let j = i + 1; j < Math.min(lines.length, i + 6); j++) {
        const nxt = lines[j].trim();
        if (!nxt) {
          if (ansLines.length) break;
          continue;
        }
        if (/^#{1,4}\s/.test(nxt)) break;
        ansLines.push(nxt.replace(/\*\*/g, ''));
      }
      if (q.length >= 10 && ansLines.join(' ').length >= 20) {
        pairs.push({ q, a: ansLines.join(' ').slice(0, 400) });
      }
    }
  }
  return pairs.slice(0, 6);
}

export default function PublishKitModal({
  open,
  onClose,
  articleMarkdown,
  keyword,
  seoTitle,
  seoDescription,
  user,
  saasAuthEnabled,
  onRequireAuth,
  onRequireUpgrade,
  onToast,
}: PublishKitModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const allowWpPush = !saasAuthEnabled || Boolean(user?.limits.allowWordPressPush);

  const initialTitle = useMemo(() => {
    if (seoTitle?.trim()) return seoTitle.trim();
    const m = articleMarkdown.match(/^#\s+(.+)$/m);
    return (m ? m[1].trim() : keyword || 'Bài viết chuẩn SEO').slice(0, 75);
  }, [articleMarkdown, keyword, seoTitle]);

  const initialDesc = useMemo(() => {
    if (seoDescription?.trim()) return seoDescription.trim();
    const firstPara = articleMarkdown
      .replace(/^#.*$/gm, '')
      .split(/\n{2,}/)
      .map((p) => p.replace(/[*_`[\]()#]/g, '').trim())
      .find((p) => p.length > 45);
    return (firstPara || initialTitle).replace(/\s+/g, ' ').slice(0, 155);
  }, [articleMarkdown, initialTitle, seoDescription]);

  const [metaTitle, setMetaTitle] = useState(initialTitle);
  const [metaDesc, setMetaDesc] = useState(initialDesc);
  const [slug, setSlug] = useState(() => toSlug(keyword || initialTitle));
  const [activeTab, setActiveTab] = useState<'seo' | 'wordpress' | 'chrome'>('seo');

  const [wpSiteUrl, setWpSiteUrl] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(WP_SITE_STORAGE_KEY) || '{}') as { siteUrl?: string; username?: string };
      return saved.siteUrl || '';
    } catch {
      return '';
    }
  });
  const [wpUsername, setWpUsername] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(WP_SITE_STORAGE_KEY) || '{}') as { siteUrl?: string; username?: string };
      return saved.username || '';
    } catch {
      return '';
    }
  });
  // Application password kept strictly in React memory (never persisted to localStorage)
  const [wpAppPassword, setWpAppPassword] = useState('');
  const [wpStatus, setWpStatus] = useState<'draft' | 'publish'>('draft');
  const [isPushingWp, setIsPushingWp] = useState(false);
  const [wpError, setWpError] = useState<string | null>(null);
  const [wpSuccess, setWpSuccess] = useState<{ postId: number; editUrl: string; link: string; message: string } | null>(null);

  useEffect(() => {
    if (open) {
      setMetaTitle(initialTitle);
      setMetaDesc(initialDesc);
      setSlug(toSlug(keyword || initialTitle));
      setWpError(null);
      setWpSuccess(null);
    }
  }, [open, initialTitle, initialDesc, keyword]);

  useEffect(() => {
    if (!open) return;
    const prevFocused = document.activeElement as HTMLElement | null;
    window.setTimeout(() => dialogRef.current?.focus(), 0);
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
            'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        ).filter((el) => el.offsetParent !== null);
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
  }, [open]);

  const cleanHtml = useMemo(() => markdownToCleanWordPressHtml(articleMarkdown), [articleMarkdown]);
  const faqPairs = useMemo(() => extractFaqPairs(articleMarkdown), [articleMarkdown]);

  const schemaJsonLd = useMemo(() => {
    const graph: Record<string, unknown>[] = [
      {
        '@type': 'Article',
        headline: metaTitle,
        description: metaDesc,
        inLanguage: 'vi-VN',
        datePublished: new Date().toISOString().slice(0, 10),
        dateModified: new Date().toISOString().slice(0, 10),
        author: { '@type': 'Person', name: user?.fullName || 'Đội ngũ Biên tập' },
      },
    ];
    if (faqPairs.length > 0) {
      graph.push({
        '@type': 'FAQPage',
        mainEntity: faqPairs.map((fp) => ({
          '@type': 'Question',
          name: fp.q,
          acceptedAnswer: { '@type': 'Answer', text: fp.a },
        })),
      });
    }
    return `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)}\n</script>`;
  }, [metaTitle, metaDesc, faqPairs, user]);

  if (!open) return null;

  const handleCopyGoogleDocs = async () => {
    const richHtml = `<h1>${escapeHtml(metaTitle)}</h1>\n${cleanHtml}`;
    try {
      if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
        const htmlBlob = new Blob([richHtml], { type: 'text/html' });
        const txtBlob = new Blob([articleMarkdown], { type: 'text/plain' });
        await navigator.clipboard.write([new ClipboardItem({ 'text/html': htmlBlob, 'text/plain': txtBlob })]);
        onToast('Đã sao chép định dạng Google Docs / Word (giữ nguyên H1, H2, H3, in đậm) — chỉ cần Ctrl+V!');
        return;
      }
    } catch {
      // fallback below
    }
    await navigator.clipboard.writeText(articleMarkdown);
    onToast('Đã sao chép văn bản bài viết!');
  };

  const handlePushWordPress = async () => {
    if (saasAuthEnabled && !user) {
      onRequireAuth('Vui lòng đăng nhập tài khoản Pro / Premium / Agency để đẩy bài trực tiếp sang WordPress.');
      return;
    }
    if (!allowWpPush) {
      onRequireUpgrade('Tính năng Đẩy bài 1 chạm sang WordPress dành cho gói Pro / Premium / Agency.');
      return;
    }
    setWpError(null);
    setWpSuccess(null);
    setIsPushingWp(true);
    try {
      try {
        localStorage.setItem(WP_SITE_STORAGE_KEY, JSON.stringify({ siteUrl: wpSiteUrl.trim(), username: wpUsername.trim() }));
      } catch {
        // ignore storage quota
      }
      const res = await publishToWordPress({
        siteUrl: wpSiteUrl.trim(),
        username: wpUsername.trim(),
        appPassword: wpAppPassword.trim(),
        title: metaTitle.trim(),
        htmlContent: cleanHtml,
        slug: slug.trim(),
        excerpt: metaDesc.trim(),
        status: wpStatus,
      });
      setWpSuccess({ postId: res.postId, editUrl: res.editUrl, link: res.link, message: res.message });
      onToast(res.message);
    } catch (err) {
      const e = err as Error & { code?: string };
      if (e.code === 'AUTH_REQUIRED') onRequireAuth(e.message);
      else if (e.code === 'UPGRADE_REQUIRED') onRequireUpgrade(e.message);
      setWpError(e.message || 'Không thể đẩy bài sang WordPress.');
    } finally {
      setIsPushingWp(false);
    }
  };

  return (
    <div className="modal-backdrop" data-clarity-mask="true" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-card modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="publish-kit-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <div>
            <h3 id="publish-kit-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Globe size={18} color="#7444fd" /> Bộ Xuất bản WordPress, Google Docs &amp; SEO Kit
            </h3>
            <div style={{ fontSize: 13, color: '#667080', marginTop: 2 }}>
              Sẵn sàng Meta SEO, Schema JSON-LD, sao chép giữ định dạng Google Docs và đẩy bản nháp thẳng lên WordPress
            </div>
          </div>
          <button type="button" className="btn btn-secondary btn-sm" aria-label="Đóng bộ xuất bản" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div className="tabs publish-modal-tabs" role="tablist">
          <button type="button" role="tab" aria-selected={activeTab === 'seo'} className={`tab-btn ${activeTab === 'seo' ? 'active' : ''}`} onClick={() => setActiveTab('seo')}>
            <Code2 size={14} /> <span>Meta &amp; Schema</span>
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'wordpress'} className={`tab-btn ${activeTab === 'wordpress' ? 'active' : ''}`} onClick={() => setActiveTab('wordpress')}>
            <Send size={14} /> <span>Đẩy WordPress</span>
          </button>
          <button type="button" role="tab" aria-selected={activeTab === 'chrome'} className={`tab-btn ${activeTab === 'chrome' ? 'active' : ''}`} onClick={() => setActiveTab('chrome')}>
            <Chrome size={14} /> <span>Chrome PenBot</span>
          </button>
        </div>

        {activeTab === 'seo' && (
          <div className="publish-tab-pane">
            {/* Live Google SERP Preview */}
            <div className="serp-snippet-preview">
              <div className="serp-prev-url">
                https://website-cua-ban.vn/<strong>{slug || 'bai-viet-seo'}</strong>
              </div>
              <div className="serp-prev-title">{metaTitle || 'Tiêu đề bài viết chuẩn SEO'}</div>
              <div className="serp-prev-desc">{metaDesc || 'Mô tả ngắn hấp dẫn chuẩn SEO Google...'}</div>
            </div>

            <div className="publish-meta-grid">
              <div>
                <label className="field-label" htmlFor="pk-meta-title">
                  Meta Title ({metaTitle.length}/65 ký tự)
                </label>
                <input id="pk-meta-title" className="text-input" value={metaTitle} onChange={(e) => setMetaTitle(e.target.value)} />
              </div>
              <div>
                <label className="field-label" htmlFor="pk-slug">
                  Đường dẫn tĩnh (URL Slug)
                </label>
                <input id="pk-slug" className="text-input" value={slug} onChange={(e) => setSlug(e.target.value)} />
              </div>
            </div>

            <div>
              <label className="field-label" htmlFor="pk-meta-desc">
                Meta Description ({metaDesc.length}/155 ký tự)
              </label>
              <textarea
                id="pk-meta-desc"
                className="editor-textarea"
                style={{ minHeight: 68 }}
                value={metaDesc}
                onChange={(e) => setMetaDesc(e.target.value)}
              />
            </div>

            <div className="publish-copy-bar">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleCopyGoogleDocs()}>
                <Copy size={13} /> Copy dán vào Google Docs (Giữ H1/H2)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  void navigator.clipboard.writeText(cleanHtml);
                  onToast('Đã sao chép mã HTML sạch chuẩn WordPress Gutenberg!');
                }}
              >
                <FileCode2 size={13} /> Copy HTML WordPress sạch
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  void navigator.clipboard.writeText(schemaJsonLd);
                  onToast(`Đã sao chép Schema JSON-LD (Article${faqPairs.length ? ` + ${faqPairs.length} FAQ` : ''})!`);
                }}
              >
                <Code2 size={13} /> Copy Schema JSON-LD {faqPairs.length > 0 ? `(+${faqPairs.length} FAQ)` : ''}
              </button>
            </div>

            <div>
              <div className="field-label">Xem trước Schema JSON-LD (gắn vào khối Custom HTML / Yoast / RankMath)</div>
              <pre className="schema-code-box">{schemaJsonLd}</pre>
            </div>
          </div>
        )}

        {activeTab === 'wordpress' && (
          <div className="publish-tab-pane">
            {!allowWpPush && (
              <div className="auth-reason-box">
                <Lock size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>Tính năng Đẩy bài 1 chạm sang WordPress khả dụng từ gói <strong>Pro / Premium / Agency</strong>.</span>
              </div>
            )}

            <div className="publish-meta-grid">
              <div>
                <label className="field-label" htmlFor="wp-site-url">
                  Địa chỉ Website WordPress *
                </label>
                <input
                  id="wp-site-url"
                  className="text-input"
                  placeholder="https://website-cua-ban.vn"
                  value={wpSiteUrl}
                  onChange={(e) => setWpSiteUrl(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="wp-user">
                  Tên đăng nhập WordPress (Username) *
                </label>
                <input
                  id="wp-user"
                  className="text-input"
                  placeholder="admin hoặc bien-tap-vien"
                  value={wpUsername}
                  onChange={(e) => setWpUsername(e.target.value)}
                />
              </div>
            </div>

            <div className="publish-meta-grid">
              <div>
                <label className="field-label" htmlFor="wp-app-pass">
                  Application Password (Mật khẩu ứng dụng WordPress) *
                </label>
                <input
                  id="wp-app-pass"
                  type="password"
                  className="text-input"
                  placeholder="xxxx xxxx xxxx xxxx xxxx xxxx"
                  value={wpAppPassword}
                  onChange={(e) => setWpAppPassword(e.target.value)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="wp-post-status">
                  Trạng thái khi đẩy lên WordPress
                </label>
                <select
                  id="wp-post-status"
                  className="text-input"
                  value={wpStatus}
                  onChange={(e) => setWpStatus(e.target.value as 'draft' | 'publish')}
                >
                  <option value="draft">Lưu thành Bản nháp (Draft — Khuyên dùng để chèn ảnh)</option>
                  <option value="publish">Xuất bản công khai ngay (Publish)</option>
                </select>
              </div>
            </div>

            <div style={{ fontSize: 12.5, color: '#667080', lineHeight: 1.65 }}>
              <strong>Mẹo tạo Application Password (30 giây):</strong> Trong WordPress Admin → <em>Thành viên (Users)</em> → <em>Hồ sơ</em> → cuộn xuống <em>Application Passwords</em> → đặt tên <code>VietHumanizer</code> và bấm Tạo mới. Mật khẩu ứng dụng chỉ dùng cho phiên đẩy bài này, không lưu trữ trên máy chủ.
            </div>

            {wpError && <div className="error-box" style={{ marginBottom: 0 }}>{wpError}</div>}
            {wpSuccess && (
              <div className="plag-empty-ok" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <span>
                  <CheckCircle2 size={15} style={{ verticalAlign: '-3px', marginRight: 6 }} />
                  {wpSuccess.message}
                </span>
                <a href={wpSuccess.editUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                  <ExternalLink size={13} /> Mở bài trong WordPress Admin
                </a>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={isPushingWp}
                onClick={() => void handlePushWordPress()}
              >
                {allowWpPush ? <Send size={15} /> : <Lock size={15} />}{' '}
                {isPushingWp ? 'Đang đẩy sang WordPress...' : 'Đẩy bài lên WordPress ngay'}
              </button>
            </div>
          </div>
        )}

        {activeTab === 'chrome' && (
          <div className="publish-tab-pane">
            <div className="serp-intent-box">
              <div style={{ fontSize: 14, fontWeight: 800, color: '#282c32', marginBottom: 6 }}>
                Tiện ích Chrome PenBot (Manifest V3) — Bôi đen sửa nhanh ngay trên Google Docs &amp; WordPress!
              </div>
              <div style={{ fontSize: 13.5, color: '#525a69', lineHeight: 1.7 }}>
                Bôi đen bất kỳ đoạn văn nào trên Google Docs, trình soạn thảo WordPress, Facebook hay trang web → bấm chuột phải chọn <strong>“✨ Viết lại tự nhiên với PenBot”</strong> để mở nhanh trên Viet Humanizer mà không cần copy–paste thủ công.
              </div>
              <div style={{ marginTop: 12 }}>
                <a
                  href="/downloads/viet-humanizer-chrome-extension.zip"
                  download
                  className="btn btn-primary btn-sm"
                >
                  <Download size={14} /> Tải gói Chrome Extension PenBot (.zip)
                </a>
              </div>
            </div>
            <ol className="rec-list" style={{ marginTop: 4 }}>
              <li>Tải tệp <code>viet-humanizer-chrome-extension.zip</code> ở trên và giải nén ra 1 thư mục.</li>
              <li>Mở Chrome → gõ <code>chrome://extensions</code> → bật nút <strong>Chế độ cho nhà phát triển (Developer mode)</strong> ở góc trên phải.</li>
              <li>Bấm <strong>Tải tiện ích đã giải nén (Load unpacked)</strong> và chọn thư mục vừa giải nén là xong — biểu tượng Bút Bot sẽ xuất hiện ngay trên thanh trình duyệt!</li>
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
