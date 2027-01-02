import { useMemo, useRef, useState } from 'react';
import { FileUp, ScanText, Sparkles, TextCursorInput } from 'lucide-react';
import type { LlmConfig } from '../engine/humanizerClient';
import { applyRichPasteToTextarea } from '../engine/richFormat';
import {
  applySuggestion,
  checkWriting,
  compareQuantities,
  rewriteActions,
  replacementWarnings,
  type EditorialReport,
  type Evidence,
  type Suggestion,
} from './deep';
import './deep.css';

interface EditorProps {
  text: string;
  title: string;
  keyword: string;
  brief: string;
  audience: string;
  brand: string;
  selection: { start: number; end: number };
  onSelect: (start: number, end: number) => void;
  onChange: (text: string) => void;
  isSignedIn: boolean;
  onLogin: () => void;
  onRefresh: () => void;
  allowUploadDocxPdf?: boolean;
  config?: LlmConfig;
  factSheet?: string;
}

const anchor = (issue: Suggestion) => [issue.category, issue.start, issue.original].join(':');

function EvidenceList({ rows, onLocate }: { rows: Evidence[]; onLocate: (issue: Suggestion) => void }) {
  return rows.map((row, index) => (
    <div className="deep-evidence" key={anchor(row) + index}>
      <strong className={row.state}>
        {
          {
            match: 'Khớp',
            partial: 'Cần đối chiếu phạm vi',
            conflict: 'Có thể mâu thuẫn',
            missing: 'Chưa tìm thấy',
          }[row.state]
        }
      </strong>
      <button className="deep-locate" onClick={() => onLocate(row)}>
        {row.original}
      </button>
      {row.quote && <blockquote>“{row.quote}”</blockquote>}
      <div className="ed-note">{row.reason}</div>
    </div>
  ));
}

interface Snapshot {
  text: string;
  context: string;
  report: EditorialReport;
  edited?: boolean;
}

export function AIEditor({
  text,
  title,
  keyword,
  audience,
  brand,
  brief,
  selection,
  onChange,
  onSelect,
  onLogin,
  isSignedIn,
  onRefresh,
  allowUploadDocxPdf,
  config,
  factSheet,
}: EditorProps) {
  const [source, setSource] = useState('');
  const [action, setAction] = useState(rewriteActions[0]);
  const [custom, setCustom] = useState('');
  const [pending, setPending] = useState<'review' | 'rewrite' | 'file' | null>(null);
  const [error, setError] = useState('');
  const [hidden, setHidden] = useState<string[]>([]);
  const [snapshot, setSnapshot] = useState<Snapshot>();
  const fileInput = useRef<HTMLInputElement>(null);
  const local = useMemo(() => checkWriting(text), [text]);
  const remaining = local.filter((issue) => !hidden.includes(anchor(issue)));
  const evidence = useMemo(() => compareQuantities(text, source), [text, source]);
  const selected = text.slice(selection.start, selection.end);
  const excerpt = selected.trim();
  const context = JSON.stringify({ title, keyword, audience, brand, brief, source });
  const current = snapshot?.text === text && snapshot.context === context ? snapshot.report : undefined;
  const ownKey = Boolean(config?.customApiKey?.trim());
  const busy = pending !== null;
  const locate = (issue: Suggestion) => onSelect(issue.start, issue.start + issue.original.length);

  async function readSource(file: File) {
    if (busy) return;
    setError('');
    if (/\.(pdf|docx)$/i.test(file.name) && !allowUploadDocxPdf) {
      setError('Tệp Word và PDF mở từ gói Dùng thử Pro. Bạn có thể dán tài liệu hoặc dùng TXT, MD.');
      return;
    }
    setPending('file');
    try {
      const { importDocumentFile } = await import('../engine/docFiles');
      const doc = await importDocumentFile(file);
      setSource(doc.text);
      if (doc.pages && doc.pages > 60)
        setError('Chỉ đọc 60 trang đầu của tệp PDF. Kiểm tra nội dung trước khi đối chiếu.');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Không đọc được tài liệu này.');
    } finally {
      setPending(null);
    }
  }

  async function requestAI(mode: 'review' | 'rewrite') {
    if (busy) return;
    if (!isSignedIn && !ownKey) return onLogin();
    setError('');
    setPending(mode);
    const rewrite = mode === 'rewrite';
    const headers = new Headers({ 'Content-Type': 'application/json' });
    try {
      if (ownKey) headers.set('X-Custom-Api-Key', config!.customApiKey!.trim());
      const response = await fetch('/api/editor', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          mode,
          title,
          keyword,
          audience,
          brand,
          provider: config?.provider,
          model: config?.model,
          ...(rewrite
            ? { text: excerpt, action, custom: action === 'Yêu cầu riêng' ? custom : '' }
            : { text, brief, source }),
        }),
      });
      const data = (await response.json()) as { report?: EditorialReport; error?: string };
      if (!response.ok || !data.report) {
        if (response.status === 401) onLogin();
        setError(data.error || 'Không lấy được kết quả biên tập.');
        return;
      }
      if (rewrite) data.report.suggestions[0].start = selection.start + selected.indexOf(excerpt);
      setSnapshot({ text, context, report: data.report });
    } catch {
      setError('Chưa nhận được kết quả. Kiểm tra kết nối và hạn mức trước khi gửi lại.');
    } finally {
      setPending(null);
      if (!ownKey) onRefresh();
    }
  }

  function apply(issue: Suggestion) {
    const next = applySuggestion(text, issue);
    if (next === text) return;
    if (current) {
      // Rebase only unmodified, unambiguous quotes after accepting a suggestion.
      const suggestions = current.suggestions.flatMap((row) => {
        if (row === issue) return [];
        const start = next.indexOf(row.original);
        return start >= 0 && start === next.lastIndexOf(row.original) ? [{ ...row, start }] : [];
      });
      setSnapshot(
        suggestions.length
          ? {
              text: next,
              context,
              edited: true,
              report: { suggestions, summary: '', intent: '', requirements: [], evidence: [] },
            }
          : undefined,
      );
    }
    onChange(next);
  }

  function dismiss(issue: Suggestion, ai: boolean) {
    if (!ai) return setHidden((prev) => [...prev, anchor(issue)]);
    if (snapshot && current) {
      const suggestions = current.suggestions.filter((item) => item !== issue);
      setSnapshot(
        !suggestions.length &&
          !current.summary &&
          !current.intent &&
          !current.evidence.length &&
          !current.requirements.length
          ? undefined
          : { ...snapshot, report: { ...current, suggestions } },
      );
    }
  }

  function suggestionCard(issue: Suggestion, ai = false) {
    const { original, category, reason, replacement } = issue;
    const changed = replacement && replacement !== original;
    const warnings = changed ? replacementWarnings(original, replacement) : [];
    const safe = changed && !warnings.length;
    return (
      <div className="deep-issue" key={anchor(issue)}>
        <div className="deep-row">
          <strong>{category}</strong>
          <button className="deep-locate" onClick={() => locate(issue)}>
            Xem vị trí
          </button>
        </div>
        <blockquote>{original}</blockquote>
        {changed && <div className={safe ? 'deep-new' : 'deep-caution'}>{replacement}</div>}
        <div>{reason}</div>
        {changed && !safe && (
          <span className="deep-alert">
            Cần đối chiếu {warnings.join(', ')}. Hãy kiểm tra bản gốc trước khi sửa thủ công.
          </span>
        )}
        <div className="deep-row">
          {safe && (
            <button className="ed-btn" disabled={busy} onClick={() => apply(issue)}>
              Chấp nhận
            </button>
          )}
          <button className="deep-skip" disabled={busy} onClick={() => dismiss(issue, ai)}>
            Bỏ qua
          </button>
        </div>
      </div>
    );
  }

  const customAction = action === 'Yêu cầu riêng';
  return (
    <section className="deep-editor" aria-label="Biên tập chuyên sâu">
      <div className="deep-row">
        <strong>
          <Sparkles size={16} /> Biên tập chuyên sâu
        </strong>
        <button
          className="ed-btn primary"
          disabled={busy || !text.trim()}
          onClick={() => requestAI('review')}
        >
          {pending === 'review' ? 'Đang đọc bài…' : 'Phân tích AI'}
        </button>
      </div>
      <p className="ed-note">
        {ownKey ? 'Dùng khóa AI riêng.' : 'Mỗi lần gửi AI dùng 1 lượt Viết lại, kể cả khi AI gặp lỗi.'} Phân
        tích gửi bài, brief và nguồn đã nhập. Sửa đoạn chỉ gửi phần chọn và thông tin biên tập.
      </p>
      <details className="deep-source">
        <summary>Đối chiếu tài liệu gốc{source.trim() && ` · ${evidence.length} số liệu`}</summary>
        <textarea
          value={source}
          rows={4}
          disabled={busy}
          placeholder="Dán phần nguồn cần đối chiếu (tự giữ định dạng Word / Docs)…"
          aria-label="Tài liệu gốc"
          onPaste={(event) => applyRichPasteToTextarea(event, source, setSource)}
          onChange={(event) => setSource(event.target.value)}
        />
        <div className="deep-row">
          <input
            type="file"
            hidden
            ref={fileInput}
            accept=".txt,.md,.markdown,.docx,.pdf"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void readSource(file);
            }}
          />
          <button className="ed-btn" disabled={busy} onClick={() => fileInput.current?.click()}>
            <FileUp size={15} /> {pending === 'file' ? 'Đang đọc…' : source ? 'Thay bằng tệp' : 'Nhập tệp'}
          </button>
          {factSheet && (
            <button className="ed-btn" disabled={busy} onClick={() => setSource(factSheet)}>
              Dùng Fact-Sheet
            </button>
          )}
          {source && (
            <button className="deep-skip" disabled={busy} onClick={() => setSource('')}>
              Xóa nguồn
            </button>
          )}
        </div>
        <p className="ed-note">
          TXT, MD, DOCX, PDF tối đa 15 MB. Nguồn chỉ giữ trong phiên biên tập này.
          {source.trim() && ' So nhanh tối đa 30 số liệu có đơn vị. Bấm Phân tích AI để đối chiếu ngữ nghĩa.'}
        </p>
        <EvidenceList rows={evidence} onLocate={locate} />
      </details>
      {excerpt ? (
        <div className="deep-selection">
          <strong>
            <TextCursorInput size={16} /> Đã chọn {excerpt.length.toLocaleString('vi-VN')} ký tự
          </strong>
          <div className="deep-row">
            <select
              value={action}
              disabled={busy}
              aria-label="Cách sửa đoạn đã chọn"
              onChange={(event) => setAction(event.target.value)}
            >
              {rewriteActions.map((label) => (
                <option key={label}>{label}</option>
              ))}
            </select>
            <button
              className="ed-btn"
              disabled={busy || excerpt.length > 4000 || (customAction && !custom.trim())}
              onClick={() => requestAI('rewrite')}
            >
              {pending === 'rewrite' ? 'Đang sửa…' : 'Sửa bằng AI'}
            </button>
          </div>
          {customAction && (
            <textarea
              rows={2}
              value={custom}
              maxLength={500}
              disabled={busy}
              aria-label="Yêu cầu chỉnh sửa"
              placeholder="Ví dụ, đổi cách xưng hô sang “quý khách”…"
              onChange={(event) => setCustom(event.target.value)}
            />
          )}
          {excerpt.length > 4000 && <span className="deep-alert">Chọn tối đa 4.000 ký tự mỗi lần.</span>}
        </div>
      ) : (
        <p className="ed-note">Bôi đen một đoạn trong bài để rút gọn, sửa chính tả hoặc viết theo yêu cầu.</p>
      )}
      {error && (
        <div role="alert" className="deep-alert">
          {error}
        </div>
      )}
      {snapshot && !current && (
        <p role="status" className="ed-note">
          Nội dung hoặc tài liệu đã thay đổi. Kết quả AI cũ đã được ẩn.
        </p>
      )}
      {current && (
        <div className="deep-result" aria-live="polite">
          <strong>Nhận xét của AI</strong>
          {snapshot?.edited && (
            <p className="ed-note">Chỉ giữ các đoạn chưa thay đổi từ lần phân tích trước.</p>
          )}
          {current.summary && <p>{current.summary}</p>}
          {current.intent && (
            <p>
              <b>Ý định tìm kiếm</b> · {current.intent}
            </p>
          )}
          {current.requirements.length > 0 && (
            <details open>
              <summary>Yêu cầu của bài viết</summary>
              {current.requirements.map(({ item, result }, i) => (
                <p key={i}>
                  <b>{item}</b> · {result}
                </p>
              ))}
            </details>
          )}
          {current.evidence.length > 0 && (
            <details open>
              <summary>Đối chiếu với nguồn</summary>
              <EvidenceList rows={current.evidence} onLocate={locate} />
            </details>
          )}
          {current.suggestions.map((issue) => suggestionCard(issue, true))}
        </div>
      )}
      <div className="deep-row">
        <strong>
          <ScanText size={16} /> Kiểm tra nhanh · {remaining.length}
        </strong>
        {hidden.length > 0 && (
          <button className="deep-locate" onClick={() => setHidden([])}>
            Xem lại mục đã bỏ
          </button>
        )}
      </div>
      {remaining.length === 0 && (
        <p className="ed-note">
          {text.trim()
            ? 'Không còn gợi ý theo các quy tắc tại chỗ. Bạn vẫn cần kiểm tra dữ kiện và lập luận.'
            : 'Nhập bài để rà chính tả, lặp từ, câu chung chung và số liệu ngay trên máy, miễn phí.'}
        </p>
      )}
      {remaining.slice(0, 30).map((issue) => suggestionCard(issue))}
      {remaining.length > 30 && (
        <p className="ed-note">Hiển thị 30 gợi ý đầu tiên. Xử lý từng mục để xem tiếp.</p>
      )}
    </section>
  );
}
