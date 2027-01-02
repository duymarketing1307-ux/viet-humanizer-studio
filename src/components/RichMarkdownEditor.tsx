import {
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type CSSProperties,
  type ReactEventHandler,
  type RefObject,
} from 'react';
import { Bold, Eye, Italic, List, PencilLine } from 'lucide-react';
import {
  applyRichPasteToTextarea,
  extractMarkdownFromHtmlAndPlain,
  summarizeMarkdownStructure,
  type RichPasteResult,
} from '../engine/richFormat';
import FormattedArticle from './FormattedArticle';

export interface RichMarkdownEditorProps {
  id?: string;
  ariaLabel: string;
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  className?: string;
  textareaClassName?: string;
  style?: CSSProperties;
  rows?: number;
  maxLength?: number;
  readOnly?: boolean;
  disabled?: boolean;
  textareaRef?: RefObject<HTMLTextAreaElement | null>;
  onSelect?: ReactEventHandler<HTMLTextAreaElement>;
  onRichPaste?: (result: RichPasteResult) => void;
  fallbackH1?: string;
  showFormatButtons?: boolean;
  showPreviewToggle?: boolean;
  viewMode?: 'edit' | 'preview';
  onViewModeChange?: (mode: 'edit' | 'preview') => void;
}

function applyHeadingLevelToSelection(
  el: HTMLTextAreaElement,
  value: string,
  level: 1 | 2 | 3 | 4,
  onChange: (next: string) => void,
  maxLength?: number
) {
  const start = el.selectionStart ?? 0;
  const end = el.selectionEnd ?? 0;
  const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const nextNl = value.indexOf('\n', end);
  const lineEnd = nextNl === -1 ? value.length : nextNl;
  const selectedBlock = value.slice(lineStart, lineEnd);
  const prefix = `${'#'.repeat(level)} `;

  const transformedLines = selectedBlock.split('\n').map((line) => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    const existing = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (existing) {
      if (existing[1].length === level) {
        return existing[2];
      }
      return `${prefix}${existing[2]}`;
    }
    return `${prefix}${trimmed}`;
  });

  const replacement = transformedLines.join('\n');
  let next = value.slice(0, lineStart) + replacement + value.slice(lineEnd);
  if (maxLength && next.length > maxLength) next = next.slice(0, maxLength);
  onChange(next);

  const nextCursor = Math.min(next.length, lineStart + replacement.length);
  window.requestAnimationFrame(() => {
    try {
      el.focus();
      el.setSelectionRange(lineStart, nextCursor);
    } catch {
      // ignore if unmounted
    }
  });
}

function applyInlineWrap(
  el: HTMLTextAreaElement,
  value: string,
  marker: '**' | '*',
  placeholderText: string,
  onChange: (next: string) => void,
  maxLength?: number
) {
  const start = el.selectionStart ?? value.length;
  const end = el.selectionEnd ?? value.length;
  const selected = value.slice(start, end);
  const core = selected || placeholderText;
  const alreadyWrapped =
    selected.length > marker.length * 2 && selected.startsWith(marker) && selected.endsWith(marker);
  const replacement = alreadyWrapped
    ? selected.slice(marker.length, -marker.length)
    : `${marker}${core}${marker}`;

  let next = value.slice(0, start) + replacement + value.slice(end);
  if (maxLength && next.length > maxLength) next = next.slice(0, maxLength);
  onChange(next);

  const selStart = alreadyWrapped ? start : start + marker.length;
  const selEnd = Math.min(next.length, alreadyWrapped ? start + replacement.length : selStart + core.length);
  window.requestAnimationFrame(() => {
    try {
      el.focus();
      el.setSelectionRange(selStart, selEnd);
    } catch {
      // ignore
    }
  });
}

function applyBulletListToSelection(
  el: HTMLTextAreaElement,
  value: string,
  onChange: (next: string) => void,
  maxLength?: number
) {
  const start = el.selectionStart ?? 0;
  const end = el.selectionEnd ?? 0;
  const lineStart = value.lastIndexOf('\n', Math.max(0, start - 1)) + 1;
  const nextNl = value.indexOf('\n', end);
  const lineEnd = nextNl === -1 ? value.length : nextNl;
  const selectedBlock = value.slice(lineStart, lineEnd);

  const lines = selectedBlock.split('\n');
  const nonEmpty = lines.filter((l) => l.trim().length > 0);
  const allBullets = nonEmpty.length > 0 && nonEmpty.every((l) => /^\s*[-*•+]\s+/.test(l));

  const replacement = lines
    .map((line) => {
      if (!line.trim()) return line;
      if (allBullets) return line.replace(/^(\s*)[-*•+]\s+/, '$1');
      if (/^\s*[-*•+]\s+/.test(line)) return line;
      return `- ${line.trim()}`;
    })
    .join('\n');

  let next = value.slice(0, lineStart) + replacement + value.slice(lineEnd);
  if (maxLength && next.length > maxLength) next = next.slice(0, maxLength);
  onChange(next);

  const nextEnd = Math.min(next.length, lineStart + replacement.length);
  window.requestAnimationFrame(() => {
    try {
      el.focus();
      el.setSelectionRange(lineStart, nextEnd);
    } catch {
      // ignore
    }
  });
}

/**
 * Rich-paste-aware Markdown editor keeping a native `<textarea>` (full Vietnamese IME/UniKey support,
 * selection offsets, and test compatibility) paired with a compact H1–H4 formatting toolbar,
 * live heading badges, and 1-click visual Word/Docs formatted preview.
 */
export default function RichMarkdownEditor({
  id,
  ariaLabel,
  value,
  onChange,
  placeholder,
  className,
  textareaClassName = 'editor-textarea',
  style,
  rows,
  maxLength,
  readOnly = false,
  disabled = false,
  textareaRef,
  onSelect,
  onRichPaste,
  fallbackH1,
  showFormatButtons = true,
  showPreviewToggle = true,
  viewMode: controlledViewMode,
  onViewModeChange,
}: RichMarkdownEditorProps) {
  const internalRef = useRef<HTMLTextAreaElement | null>(null);
  const activeRef = textareaRef ?? internalRef;
  const [uncontrolledMode, setUncontrolledMode] = useState<'edit' | 'preview'>('edit');
  const viewMode = controlledViewMode ?? uncontrolledMode;

  const setViewMode = (mode: 'edit' | 'preview') => {
    if (controlledViewMode === undefined) setUncontrolledMode(mode);
    onViewModeChange?.(mode);
  };

  const summary = useMemo(() => summarizeMarkdownStructure(value), [value]);

  const handleTextareaPaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    if (readOnly || disabled) return;
    applyRichPasteToTextarea(e, value, onChange, { maxLength, onRichPaste });
  };

  const handlePreviewPaste = (e: ClipboardEvent<HTMLDivElement>) => {
    if (readOnly || disabled) return;
    const dt = e.clipboardData;
    if (!dt) return;
    const html = dt.getData('text/html') || '';
    const plain = dt.getData('text/plain') || '';
    if (!html && !plain) return;
    e.preventDefault();
    const res = extractMarkdownFromHtmlAndPlain(html, plain);
    let next = res.text;
    if (maxLength && next.length > maxLength) next = next.slice(0, maxLength);
    onChange(next);
    if (res.preservedRich) onRichPaste?.(res);
  };

  const runFormat = (action: (el: HTMLTextAreaElement) => void) => {
    if (readOnly || disabled) return;
    if (viewMode !== 'edit') {
      setViewMode('edit');
      window.requestAnimationFrame(() => {
        if (activeRef.current) action(activeRef.current);
      });
      return;
    }
    if (activeRef.current) action(activeRef.current);
  };

  const minHeight = style?.minHeight ?? 360;

  return (
    <div className={className ? `rich-editor-shell ${className}` : 'rich-editor-shell'}>
      {(showFormatButtons || showPreviewToggle) && (
        <div className="rich-editor-bar">
          <div className="rich-editor-tools">
            {showFormatButtons && !readOnly && (
              <>
                {([1, 2, 3, 4] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    className="rich-tool-btn"
                    disabled={disabled}
                    title={`Đặt hoặc bỏ tiêu đề H${lvl} cho dòng đang chọn`}
                    onClick={() =>
                      runFormat((el) => applyHeadingLevelToSelection(el, value, lvl, onChange, maxLength))
                    }
                  >
                    H{lvl}
                  </button>
                ))}
                <span className="rich-tool-sep" aria-hidden="true" />
                <button
                  type="button"
                  className="rich-tool-btn"
                  disabled={disabled}
                  title="In đậm (Bold)"
                  aria-label="In đậm"
                  onClick={() =>
                    runFormat((el) => applyInlineWrap(el, value, '**', 'in đậm', onChange, maxLength))
                  }
                >
                  <Bold size={13} />
                </button>
                <button
                  type="button"
                  className="rich-tool-btn"
                  disabled={disabled}
                  title="In nghiêng (Italic)"
                  aria-label="In nghiêng"
                  onClick={() =>
                    runFormat((el) => applyInlineWrap(el, value, '*', 'in nghiêng', onChange, maxLength))
                  }
                >
                  <Italic size={13} />
                </button>
                <button
                  type="button"
                  className="rich-tool-btn"
                  disabled={disabled}
                  title="Danh sách gạch đầu dòng"
                  aria-label="Danh sách gạch đầu dòng"
                  onClick={() => runFormat((el) => applyBulletListToSelection(el, value, onChange, maxLength))}
                >
                  <List size={13} />
                </button>
              </>
            )}

            {summary.totalHeadings > 0 ? (
              <div className="rich-heading-badges" aria-label="Tiêu đề đã nhận diện">
                {summary.h1 > 0 && <span className="rich-h-badge rich-h1">H1: {summary.h1}</span>}
                {summary.h2 > 0 && <span className="rich-h-badge rich-h2">H2: {summary.h2}</span>}
                {summary.h3 > 0 && <span className="rich-h-badge rich-h3">H3: {summary.h3}</span>}
                {summary.h4Plus > 0 && <span className="rich-h-badge rich-h4">H4+: {summary.h4Plus}</span>}
              </div>
            ) : (
              !readOnly && (
                <span className="rich-paste-hint">Dán từ Word / Google Docs tự giữ H1–H4</span>
              )
            )}
          </div>

          {showPreviewToggle && (
            <div className="rich-mode-switch" role="group" aria-label="Chế độ hiển thị nội dung">
              <button
                type="button"
                className={`rich-mode-btn ${viewMode === 'edit' ? 'active' : ''}`}
                aria-pressed={viewMode === 'edit'}
                onClick={() => setViewMode('edit')}
              >
                <PencilLine size={12} /> Soạn thảo
              </button>
              <button
                type="button"
                className={`rich-mode-btn ${viewMode === 'preview' ? 'active' : ''}`}
                aria-pressed={viewMode === 'preview'}
                onClick={() => setViewMode('preview')}
              >
                <Eye size={12} /> Xem định dạng
              </button>
            </div>
          )}
        </div>
      )}

      {viewMode === 'edit' ? (
        <textarea
          ref={activeRef}
          id={id}
          aria-label={ariaLabel}
          className={`${textareaClassName} rich-editor-textarea`}
          style={style}
          rows={rows}
          maxLength={maxLength}
          placeholder={placeholder}
          value={value}
          readOnly={readOnly}
          disabled={disabled}
          onSelect={onSelect}
          onPaste={handleTextareaPaste}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <div
          className="rich-editor-preview"
          style={{ minHeight }}
          tabIndex={0}
          aria-label={`${ariaLabel} (xem trước định dạng)`}
          onPaste={handlePreviewPaste}
        >
          {value.trim() ? (
            <FormattedArticle markdown={value} fallbackH1={fallbackH1} renderH1AsTitleDiv />
          ) : (
            <div className="rich-preview-empty">
              Chưa có nội dung để xem định dạng. Bạn có thể bấm <strong>Ctrl+V</strong> để dán bài từ Word / Google Docs ngay vào đây hoặc chuyển sang tab <strong>Soạn thảo</strong>.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
