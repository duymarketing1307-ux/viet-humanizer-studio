import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { get, update } from 'idb-keyval';
import {
  BookOpen,
  ClipboardCheck,
  Folder,
  Image,
  LayoutList,
  PencilLine,
  Settings2,
  Undo2,
} from 'lucide-react';
import { analyzeText } from '../engine/analyzer';
import { exportArticleOnlyToDocx, exportReportToDocx, importDocumentFile } from '../engine/docFiles';
import { applyRichPasteToTextarea, copyArticleRichFormat, formatRichPasteNotice } from '../engine/richFormat';
import RichMarkdownEditor from '../components/RichMarkdownEditor';
import type { AuthUserProfile } from '../engine/plans';
import type { BrandVoiceProfile } from '../engine/studioStorage';
import type { LlmConfig } from '../engine/humanizerClient';
import type { PlagiarismReport } from '../engine/plagiarism';
import { AIEditor } from './AIEditor';
import { ApprovalPanel } from './Approval';
import { Images } from './Images';
import { clearArticleImages } from './imageStore';
import { Audit } from './Audit';
import { Links } from './Links';
import { Plan, saveFile } from './Plan';
import {
  articleName,
  blank,
  newArticle,
  newBook,
  revise,
  siteUrl,
  stages,
  type Article,
  type Book,
  type Project,
  type Seed,
} from './model';
import './workspace.css';

export type Transfer = { id: string; seed: Seed; target?: string };
interface Props {
  user: AuthUserProfile | null;
  brand: BrandVoiceProfile | null;
  config?: LlmConfig;
  transfer: Transfer | null;
  consumed: () => void;
  onLogin: (a?: Article) => void;
  onUpgrade: () => void;
  onRefresh: () => void;
  onTool: (tool: 'humanizer' | 'serp' | 'plagiarism' | 'publish', a: Article) => void;
  onToast?: (msg: string, tone?: 'success' | 'error' | 'warning' | 'info') => void;
  plagiarism: { text: string; report: PlagiarismReport } | null;
}
type Saved = { book: Book; version: number };
const tabs = [
  ['edit', 'Bản thảo', PencilLine],
  ['plan', 'Kế hoạch', LayoutList],
  ['images', 'Ảnh SEO', Image],
  ['approval', 'Duyệt bài', ClipboardCheck],
] as const;
type Tab = (typeof tabs)[number][0];

export default function Workspace(props: Props) {
  const key = 'vh-content-studio-v1/' + (props.user?.id || 'guest');
  const [record, setRecord] = useState<Saved>();
  const [failure, setFailure] = useState('');
  useEffect(() => {
    let current = true;
    get<Saved>(key)
      .then((value) => {
        if (current) setRecord(value || { book: newBook(), version: 0 });
      })
      .catch(() => {
        if (current) {
          setFailure('Trình duyệt chưa mở được kho lưu trữ. Hãy tải bản thảo xuống trước khi đóng trang.');
          setRecord({ book: newBook(), version: 0 });
        }
      });
    return () => {
      current = false;
    };
  }, [key]);
  if (!record) return <p role="status">Đang mở không gian biên tập…</p>;
  return <Studio {...props} storageKey={key} initial={record} initialFailure={failure} />;
}

function Studio(props: Props & { storageKey: string; initial: Saved; initialFailure: string }) {
  const [book, setBook] = useState(props.initial.book);
  const [tab, setTab] = useState<Tab>('edit'),
    [panel, setPanel] = useState<'ai' | 'audit' | 'links'>('ai');
  const [saved, setSaved] = useState(props.initialFailure || 'Lưu trên trình duyệt này');
  const [error, setError] = useState(''),
    [settings, setSettings] = useState(false);
  const [selection, setSelection] = useState({ start: 0, end: 0 });
  const [editorView, setEditorView] = useState<'edit' | 'preview'>('edit');
  const [undo, setUndo] = useState<{ id: string; before: string; after: string } | null>(null);
  const [newName, setNewName] = useState('');
  const queue = useRef(Promise.resolve()),
    version = useRef(props.initial.version);
  const current = useRef(book),
    editor = useRef<HTMLTextAreaElement>(null),
    received = useRef('');
  const project = book.projects.find((p) => p.id === book.projectId) || book.projects[0];
  const article = project.articles.find((a) => a.id === book.articleId) || project.articles[0];
  const limits = props.user?.limits;
  const gate = () => (props.user ? props.onUpgrade() : props.onLogin(article));
  const [domain, setDomain] = useState(project.site);
  useEffect(() => {
    setDomain(project.site);
  }, [project.id, project.site]);

  const change = useCallback(
    (fn: (b: Book) => Book) => {
      const next = fn(current.current);
      if (next === current.current) return;
      current.current = next;
      setBook(next);
      setSaved('Đang lưu…');
      queue.current = queue.current
        .then(async () => {
          await update<Saved>(props.storageKey, (old) => {
            if ((old?.version || 0) !== version.current)
              throw new Error('Dự án đã đổi ở tab khác. Tải bài đang sửa xuống và mở lại trang.');
            return { book: next, version: version.current + 1 };
          });
          version.current++;
          if (current.current === next) setSaved('Đã lưu trên trình duyệt này');
        })
        .catch((e) => setSaved(e.message || 'Chưa lưu được. Hãy tải bản thảo xuống.'));
    },
    [props.storageKey],
  );

  const editProject = (patch: Partial<Project>) =>
    change((b) => ({
      ...b,
      projects: b.projects.map((p) => (p.id === project.id ? { ...p, ...patch } : p)),
    }));
  const edit = (patch: Partial<Article>) =>
    change((b) => ({
      ...b,
      projects: b.projects.map((p) =>
        p.id === project.id
          ? { ...p, articles: p.articles.map((a) => (a.id === article.id ? revise(a, patch) : a)) }
          : p,
      ),
    }));
  function add(items: Article[], openFirst: boolean) {
    const existing = project.articles.filter((a) => !blank(a));
    if (existing.length + items.length > 500) {
      setError('Mỗi dự án chứa tối đa 500 bài.');
      return;
    }
    change((b) => ({
      ...b,
      articleId: openFirst || !existing.some((a) => a.id === b.articleId) ? items[0].id : b.articleId,
      projects: b.projects.map((p) =>
        p.id === project.id ? { ...p, articles: [...existing, ...items] } : p,
      ),
    }));
    if (openFirst) setTab('edit');
  }
  useEffect(() => {
    const transfer = props.transfer;
    if (!transfer || received.current === transfer.id) return;
    received.current = transfer.id;
    const bookNow = current.current;
    const p = bookNow.projects.find((p) => p.id === bookNow.projectId)!;
    const target = p.articles.find((a) => a.id === transfer.target);
    const replace =
      target &&
      (!target.text.trim() ||
        confirm('Cập nhật bài đang mở bằng nội dung chuyển về? Chọn Hủy để tạo một bài riêng.'));
    if (replace) {
      change((b) => ({
        ...b,
        articleId: target.id,
        projects: b.projects.map((x) =>
          x.id === p.id
            ? {
                ...x,
                articles: x.articles.map((a) =>
                  a.id === target.id
                    ? { ...revise(a, transfer.seed), stage: transfer.seed.stage || 'draft' }
                    : a,
                ),
              }
            : x,
        ),
      }));
    } else {
      const a = newArticle(transfer.seed);
      if (p.articles.filter((x) => !blank(x)).length >= 500)
        setError('Dự án đã đủ 500 bài. Hãy tạo dự án mới rồi chuyển lại.');
      else
        change((b) => ({
          ...b,
          articleId: a.id,
          projects: b.projects.map((x) =>
            x.id === p.id ? { ...x, articles: [...x.articles.filter((i) => !blank(i)), a] } : x,
          ),
        }));
    }
    setTab('edit');
    props.consumed();
  }, [props.transfer, props.consumed, change]);
  useEffect(() => {
    setSelection({ start: 0, end: 0 });
    setUndo(null);
    setError('');
  }, [article.id]);

  const report = useMemo(
    () =>
      article.text.trim()
        ? analyzeText(
            article.text,
            undefined,
            [article.keyword, ...article.secondary.split(/[,;\n]/)].filter(Boolean),
            props.brand?.bannedPhrases,
          )
        : null,
    [article.text, article.keyword, article.secondary, props.brand],
  );
  const plag = props.plagiarism?.text === article.text ? props.plagiarism.report : null;
  function select(start: number, end: number) {
    if (editorView !== 'edit') {
      setEditorView('edit');
      window.requestAnimationFrame(() => {
        editor.current?.focus();
        editor.current?.setSelectionRange(start, end);
      });
    } else {
      editor.current?.focus();
      editor.current?.setSelectionRange(start, end);
    }
    setSelection({ start, end });
  }
  function replaceText(text: string) {
    setUndo({ id: article.id, before: article.text, after: text });
    edit({ text });
    setSelection({ start: 0, end: 0 });
  }
  const brand = props.brand
    ? [
        props.brand.name,
        props.brand.toneRule,
        'Từ tránh dùng ' + props.brand.bannedPhrases.join(', '),
        'Ưu tiên ' + props.brand.preferredTerms.join(', '),
      ].join('\n')
    : '';
  function remove(a: Article) {
    if (
      !confirm(
        'Xóa bản thảo và bộ ảnh trên thiết bị? Nếu đã chia sẻ, hãy thu hồi liên kết trong mục Duyệt bài trước khi xóa.',
      )
    )
      return;
    const items = project.articles.filter((i) => i.id !== a.id);
    if (!items.length) items.push(newArticle());
    change((b) => ({
      ...b,
      articleId: b.articleId === a.id ? items[0].id : b.articleId,
      projects: b.projects.map((p) => (p.id === project.id ? { ...p, articles: items } : p)),
    }));
    void clearArticleImages(a.id).catch(() => setError('Chưa xóa được bộ ảnh khỏi trình duyệt.'));
  }
  const open = (a: Article) => {
    change((b) => ({ ...b, articleId: a.id }));
    setTab('edit');
  };
  async function copyRichWordDocs() {
    if (!article.text.trim()) return;
    try {
      const { rich } = await copyArticleRichFormat(article.text, {
        fallbackH1: article.title.trim() || undefined,
      });
      props.onToast?.(
        rich
          ? 'Đã sao chép định dạng Word / Google Docs (giữ nguyên H1, H2, H3, in đậm, bảng) — chỉ cần Ctrl+V!'
          : 'Đã sao chép nội dung bài viết!',
        'success'
      );
    } catch {
      setError('Không thể sao chép vào clipboard lúc này.');
      props.onToast?.('Không thể sao chép vào clipboard lúc này.', 'error');
    }
  }
  async function wordArticleOnly() {
    if (!limits?.allowExportDocxPdf) return gate();
    if (!article.text.trim()) return;
    try {
      const fname = await exportArticleOnlyToDocx({
        title: articleName(article),
        articleText: article.text,
        includeTitleAsH1IfMissing: Boolean(article.title.trim()),
      });
      props.onToast?.(`Đã xuất file Word bài viết giữ chuẩn H1/H2: ${fname}`, 'success');
    } catch {
      setError('Không xuất được tệp Word bài viết.');
      props.onToast?.('Không xuất được tệp Word bài viết.', 'error');
    }
  }
  async function word() {
    if (!limits?.allowExportDocxPdf) return gate();
    if (!report) return;
    try {
      const fname = await exportReportToDocx({
        title: articleName(article),
        articleText: article.text,
        afterAudit: report,
        keywords: [article.keyword],
        voiceName: props.brand?.name || 'Biên tập chuyên sâu',
        plagiarismReport: plag,
        includeTitleAsH1IfMissing: Boolean(article.title.trim()),
      });
      props.onToast?.(`Đã xuất báo cáo Word + Scorecard: ${fname}`, 'success');
    } catch {
      setError('Không xuất được báo cáo Word.');
      props.onToast?.('Không xuất được báo cáo Word.', 'error');
    }
  }

  return (
    <section className="ed-workspace" data-clarity-mask="true" aria-label="Content Studio">
      <header className="ed-top">
        <div className="ed-brand">
          <BookOpen />
          <span>Content Studio</span>
        </div>
        <div className="ed-row">
          <Folder size={16} />
          <select
            aria-label="Chọn dự án"
            value={project.id}
            onChange={(e) => {
              const p = book.projects.find((p) => p.id === e.target.value)!;
              change((b) => ({ ...b, projectId: p.id, articleId: p.articles[0].id }));
            }}
          >
            {book.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <button className="ed-btn" onClick={() => setSettings(!settings)} aria-expanded={settings}>
            <Settings2 size={16} />
            Dự án
          </button>
        </div>
      </header>
      {settings && (
        <section className="ed-box ed-stack">
          <div className="ed-fields">
            <label className="ed-field">
              Tên dự án
              <input
                maxLength={100}
                value={project.name}
                onChange={(e) => editProject({ name: e.target.value })}
              />
            </label>
            <label className="ed-field">
              Website của dự án
              <input
                placeholder="https://example.com"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
              />
            </label>
          </div>
          <div>
            <button
              className="ed-btn"
              onClick={() => {
                const url = siteUrl(domain);
                if (!url && domain.trim()) {
                  setError('Nhập website HTTPS công khai.');
                  return;
                }
                const site = url ? new URL(url).origin : '';
                if (site !== project.site) {
                  if (
                    project.pages.length &&
                    !confirm('Đổi website sẽ xóa danh sách URL của website trước. Tiếp tục?')
                  )
                    return;
                  editProject({ site, pages: [] });
                }
                setDomain(site);
                setError('');
                setSettings(false);
              }}
            >
              Lưu website
            </button>
          </div>
          <div className="ed-row">
            <input
              aria-label="Tên dự án mới"
              value={newName}
              maxLength={100}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Tên dự án mới"
            />
            <button
              className="ed-btn"
              disabled={!newName.trim()}
              onClick={() => {
                const b = newBook(newName.trim());
                change((old) => ({ ...b, projects: [...old.projects, ...b.projects] }));
                setNewName('');
                setSettings(false);
                setTab('plan');
              }}
            >
              Tạo dự án
            </button>
          </div>
        </section>
      )}
      <div className="ed-nav" aria-label="Công cụ Content Studio">
        {tabs.map(([v, t, Icon]) => (
          <button key={v} aria-pressed={tab === v} onClick={() => setTab(v)}>
            <Icon size={17} />
            {t}
          </button>
        ))}
      </div>
      <div className="ed-row spread ed-meta">
        <span>
          {project.site || 'Dự án cá nhân'} ·{' '}
          {props.user ? 'Kho của tài khoản trên thiết bị' : 'Kho khách trên thiết bị'}
        </span>
        <span role="status">{saved}</span>
      </div>
      {error && (
        <p className="ed-alert" role="alert">
          {error}
        </p>
      )}
      {tab === 'plan' && (
        <Plan
          key={project.id}
          p={project}
          open={open}
          add={add}
          remove={remove}
          research={(a) => {
            open(a);
            props.onTool('serp', a);
          }}
        />
      )}
      {tab !== 'plan' && (
        <div className="ed-row spread ed-articlebar">
          <label className="ed-row">
            Bài đang mở
            <select
              aria-label="Bài đang mở"
              value={article.id}
              onChange={(e) => change((b) => ({ ...b, articleId: e.target.value }))}
            >
              {project.articles.map((a) => (
                <option key={a.id} value={a.id}>
                  {articleName(a).slice(0, 70)}
                </option>
              ))}
            </select>
          </label>
          <span>{stages[article.stage]}</span>
        </div>
      )}
      {tab === 'edit' && (
        <div className="ed-grid">
          <div className="ed-box ed-stack">
            <label className="ed-field">
              Tiêu đề SEO
              <input
                className="ed-title"
                maxLength={240}
                value={article.title}
                onChange={(e) => edit({ title: e.target.value })}
                placeholder="Đặt tiêu đề cho bài viết"
              />
            </label>
            <label className="ed-field">
              Từ khóa chính
              <input
                value={article.keyword}
                maxLength={300}
                onChange={(e) => edit({ keyword: e.target.value })}
                placeholder="Người đọc đang tìm gì?"
              />
            </label>
            <details key={article.id}>
              <summary>Brief, metadata và lịch viết</summary>
              <div className="ed-fields">
                {(
                  [
                    ['secondary', 'Từ khóa phụ (phân cách bằng dấu phẩy)'],
                    ['audience', 'Độc giả'],
                    ['url', 'URL bài viết'],
                    ['owner', 'Người phụ trách'],
                    ['due', 'Hạn viết'],
                  ] as const
                ).map(([k, label]) => (
                  <label className="ed-field" key={k}>
                    {label}
                    <input
                      type={k === 'due' ? 'date' : 'text'}
                      value={article[k]}
                      maxLength={2048}
                      onChange={(e) => edit({ [k]: e.target.value })}
                    />
                  </label>
                ))}
                <label className="ed-field">
                  Meta description
                  <textarea
                    value={article.description}
                    onChange={(e) => edit({ description: e.target.value })}
                  />
                </label>
              </div>
              <label className="ed-field">
                Yêu cầu trong brief
                <textarea
                  value={article.brief}
                  onPaste={(e) =>
                    applyRichPasteToTextarea(e, article.brief, (next) => edit({ brief: next }))
                  }
                  onChange={(e) => edit({ brief: e.target.value })}
                  rows={3}
                />
              </label>
              <button
                className="ed-btn"
                disabled={article.stage !== 'approved' || !siteUrl(article.url, project.site)}
                onClick={() => {
                  if (confirm('Xác nhận bài đã được đăng tại URL đã nhập?')) edit({ stage: 'published' });
                }}
              >
                Ghi nhận đã đăng
              </button>
            </details>
            <div className="ed-field">
              <label htmlFor="ed-paper-textarea">Nội dung bài viết</label>
              <RichMarkdownEditor
                id="ed-paper-textarea"
                ariaLabel="Nội dung bài viết"
                textareaRef={editor}
                textareaClassName="ed-paper"
                value={article.text}
                rows={17}
                maxLength={100000}
                fallbackH1={article.title.trim() || undefined}
                viewMode={editorView}
                onViewModeChange={setEditorView}
                onSelect={(e) =>
                  setSelection({ start: e.currentTarget.selectionStart, end: e.currentTarget.selectionEnd })
                }
                onChange={(next) => edit({ text: next })}
                onRichPaste={(res) => {
                  const notice = formatRichPasteNotice(res);
                  if (notice) props.onToast?.(notice, 'success');
                }}
                placeholder="Viết hoặc dán bản thảo từ Word / Google Docs (tự giữ H1–H4, in đậm, danh sách). Bôi đen một đoạn để biên tập."
              />
            </div>
            <div className="ed-row spread">
              <span className="ed-note">{report?.summary.totalWords || 0} từ</span>
              <button
                className="ed-btn"
                disabled={!undo || undo.id !== article.id || undo.after !== article.text}
                onClick={() => {
                  if (undo) edit({ text: undo.before });
                  setUndo(null);
                }}
              >
                <Undo2 size={14} />
                Hoàn tác đề xuất
              </button>
            </div>
            <div className="ed-row">
              <label className="ed-btn ed-upload">
                Nhập bản thảo
                <input
                  type="file"
                  accept=".txt,.md,.docx,.pdf"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    if (/\.(docx|pdf)$/i.test(f.name) && !limits?.allowUploadDocxPdf) return gate();
                    try {
                      const incoming = await importDocumentFile(f);
                      if (incoming.text.length > 100000) throw new Error('Giới hạn 100.000 ký tự mỗi bài.');
                      if (!article.text || confirm('Thay nội dung hiện tại bằng tệp đã chọn?'))
                        replaceText(incoming.text);
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                />
              </label>
              <button className="ed-btn primary" disabled={!article.text.trim()} onClick={() => void copyRichWordDocs()}>
                Copy dán Word / Docs (Giữ H1/H2)
              </button>
              <button className="ed-btn" disabled={!article.text.trim()} onClick={() => void wordArticleOnly()}>
                Xuất Word bài viết (.docx)
              </button>
              <button className="ed-btn" disabled={!report} onClick={() => void word()}>
                Xuất Word
              </button>
              <button
                className="ed-btn"
                disabled={!article.text}
                onClick={() =>
                  saveFile('ban-thao.md', new Blob([article.text], { type: 'text/markdown;charset=utf-8' }))
                }
              >
                Tải Markdown
              </button>
            </div>
            <div className="ed-row">
              {(
                [
                  ['humanizer', 'Viết lại'],
                  ['plagiarism', 'Kiểm tra đạo văn'],
                  ['serp', 'Phân tích SERP'],
                  ['publish', 'Bộ xuất bản'],
                ] as const
              ).map(([tool, t]) => (
                <button
                  className="ed-btn"
                  key={tool}
                  disabled={tool === 'serp' ? !article.keyword : !article.text}
                  onClick={() => props.onTool(tool, article)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <aside className="ed-box ed-aside" key={article.id}>
            <div className="ed-subnav">
              {(
                [
                  ['ai', 'AI Editor'],
                  ['audit', 'SEO Auditor'],
                  ['links', 'Liên kết'],
                ] as const
              ).map(([v, t]) => (
                <button key={v} aria-pressed={panel === v} onClick={() => setPanel(v)}>
                  {t}
                </button>
              ))}
            </div>
            <div hidden={panel !== 'ai'}>
              <AIEditor
                {...article}
                brand={brand}
                selection={selection}
                onSelect={select}
                onChange={replaceText}
                isSignedIn={!!props.user}
                onLogin={() => props.onLogin(article)}
                onRefresh={props.onRefresh}
                allowUploadDocxPdf={limits?.allowUploadDocxPdf}
                config={props.config}
              />
            </div>
            {panel === 'audit' && (
              <Audit
                a={article}
                report={report}
                site={project.site}
                brand={props.brand?.name || ''}
                plagiarism={plag}
                select={select}
              />
            )}
            {panel === 'links' && (
              <Links
                p={project}
                a={article}
                update={editProject}
                loggedIn={!!props.user}
                onLogin={() => props.onLogin(article)}
                onChange={replaceText}
              />
            )}
          </aside>
        </div>
      )}
      {tab === 'images' && (
        <div className="ed-box">
          <Images articleId={article.id} {...article} onMetadata={(images) => edit({ images })} />
        </div>
      )}
      {tab === 'approval' && (
        <div className="ed-box">
          <ApprovalPanel
            key={article.id}
            articleId={article.id}
            title={articleName(article)}
            text={article.text}
            isSignedIn={!!props.user}
            onLogin={() => props.onLogin(article)}
            onDecision={(stage) => {
              if (article.stage !== stage && !(stage === 'approved' && article.stage === 'published'))
                edit({ stage });
            }}
          />
        </div>
      )}
    </section>
  );
}
