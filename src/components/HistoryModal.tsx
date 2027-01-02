import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Download, RotateCcw, Search, Trash2, X } from 'lucide-react';
import type { ArticleHistoryItem } from '../engine/studioStorage';

interface HistoryModalProps {
  items: ArticleHistoryItem[];
  onRestore: (item: ArticleHistoryItem) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export default function HistoryModal({
  items,
  onRestore,
  onDelete,
  onClearAll,
  onClose,
}: HistoryModalProps) {
  const [query, setQuery] = useState('');
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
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
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      prevFocused?.focus?.();
    };
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.title.toLowerCase().includes(q) ||
        it.keywords.some((k) => k.toLowerCase().includes(q)) ||
        it.voiceLabel.toLowerCase().includes(q)
    );
  }, [items, query]);

  const handleExportBackup = () => {
    const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `viet-humanizer-history-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="modal-backdrop" data-clarity-mask="true" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-card modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="history-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3 id="history-modal-title">
            <Clock size={17} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            Lịch sử bài viết đã lưu ({items.length}/30)
          </h3>
          <button type="button" className="btn btn-secondary btn-sm" aria-label="Đóng hộp thoại Lịch sử" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 200, position: 'relative' }}>
            <label htmlFor="history-search-input" className="sr-only">Tìm bài viết trong lịch sử</label>
            <input
              id="history-search-input"
              className="text-input"
              placeholder="Tìm theo tiêu đề, từ khóa SEO hoặc giọng văn..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          {items.length > 0 && (
            <>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportBackup}>
                <Download size={13} /> Sao lưu JSON
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={onClearAll}>
                <Trash2 size={13} /> Xóa hết
              </button>
            </>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="empty-box">
            <Search size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            {items.length === 0
              ? 'Chưa có bài viết nào trong lịch sử. Hệ thống sẽ tự động lưu mỗi khi bạn bấm "Viết lại tự nhiên" hoặc "Lưu vào lịch sử".'
              : 'Không tìm thấy bài viết nào khớp từ khóa tìm kiếm.'}
          </div>
        ) : (
          <div className="brand-list">
            {filtered.map((it) => (
              <div key={it.id} className="brand-item">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontWeight: 800, fontSize: 13.5, color: '#0f172a', wordBreak: 'break-word' }}>
                    {it.title}
                  </div>
                  <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 3 }}>
                    {new Date(it.savedAt).toLocaleString('vi-VN', { hour12: false })} · {it.wordCount} từ · {it.voiceLabel}
                  </div>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    {typeof it.afterScore === 'number' && (
                      <span className="meta-pill">Điểm văn phong: {it.afterScore}/100</span>
                    )}
                    {it.keywords.length > 0 && (
                      <span className="meta-pill">KW: {it.keywords.slice(0, 2).join(', ')}</span>
                    )}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      onRestore(it);
                      onClose();
                    }}
                  >
                    <RotateCcw size={13} /> Mở lại
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    aria-label={`Xóa bài ${it.title}`}
                    onClick={() => onDelete(it.id)}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
