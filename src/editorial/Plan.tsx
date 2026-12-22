import { useMemo, useState } from 'react';
import { ArrowUpRight, Download, FileSpreadsheet, Plus, Search, Trash2, Upload } from 'lucide-react';
import {
  articleName,
  blank,
  conflicts,
  csv,
  fold,
  importRows,
  newArticle,
  planRows,
  splitRows,
  stages,
  type Article,
  type Project,
} from './model';

export function saveFile(name: string, blob: Blob) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function Plan({
  p,
  open,
  add,
  remove,
  research,
}: {
  p: Project;
  open: (a: Article) => void;
  add: (items: Article[], openFirst: boolean) => void;
  remove: (a: Article) => void;
  research: (a: Article) => void;
}) {
  const [query, setQuery] = useState(''),
    [status, setStatus] = useState(''),
    [month, setMonth] = useState('');
  const [panel, setPanel] = useState<'import' | 'compare' | ''>('');
  const [raw, setRaw] = useState(''),
    [fileRows, setFileRows] = useState<string[][]>();
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const articles = p.articles.filter((a) => !blank(a));
  const list = articles.filter(
    (a) =>
      (!month || a.due.startsWith(month)) &&
      (!status || a.stage === status) &&
      fold([a.keyword, a.title, a.owner, a.secondary, a.url].join(' ')).includes(fold(query)),
  );
  const pairs = useMemo(() => conflicts(p.articles), [p.articles]);
  const [page, setPage] = useState(0);
  const preview = useMemo(() => {
    if (!fileRows && !raw.trim()) return { items: [], reason: '' };
    try {
      return { items: importRows(fileRows ?? splitRows(raw)), reason: '' };
    } catch (e) {
      return { items: [], reason: (e as Error).message };
    }
  }, [raw, fileRows]);
  const full = articles.length + preview.items.length > 500;
  async function load(file: File) {
    setError('');
    setBusy(true);
    setRaw('');
    setFileRows(undefined);
    try {
      if (file.size > 5_000_000) throw new Error('Tệp quá lớn. Giới hạn 5 MB.');
      if (/\.xlsx$/i.test(file.name)) {
        const { readSheet } = await import('read-excel-file/browser');
        const rows = await readSheet(file, 1);
        setFileRows(
          rows.map((row) =>
            row.map((v) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ''))),
          ),
        );
      } else setRaw(await file.text());
    } catch {
      setError('Không đọc được tệp. Dùng Excel .xlsx, CSV hoặc TXT dưới 5 MB.');
    } finally {
      setBusy(false);
    }
  }
  async function excel() {
    setError('');
    setBusy(true);
    try {
      const { default: write } = await import('write-excel-file/browser');
      const cells = planRows(list).map((row, i) =>
        row.map((value) => ({ value, type: String, fontWeight: i ? undefined : ('bold' as const) })),
      );
      await write(cells, { columns: cells[0].map(() => ({ width: 25 })) }).toFile('ke-hoach.xlsx');
    } catch {
      setError('Chưa xuất được Excel. Hãy thử tải CSV.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ed-box ed-stack">
      <div className="ed-row spread">
        <div>
          <h2>Kế hoạch nội dung</h2>
          <p className="ed-note">
            {articles.length} bài · {articles.filter((a) => a.stage === 'review').length} chờ duyệt ·{' '}
            {articles.filter((a) => a.stage === 'approved').length} đã duyệt ·{' '}
            {articles.filter((a) => a.stage === 'published').length} đã đăng
          </p>
        </div>
        <div className="ed-row">
          <button
            className="ed-btn"
            aria-pressed={panel === 'compare'}
            onClick={() => {
              setPanel(panel === 'compare' ? '' : 'compare');
              setPage(0);
            }}
          >
            <Search size={15} />
            Trùng từ khóa ({pairs.length})
          </button>
          <button className="ed-btn" onClick={() => setPanel(panel === 'import' ? '' : 'import')}>
            <Upload size={15} />
            Nhập bảng
          </button>
          <button
            disabled={articles.length >= 500}
            className="ed-btn primary"
            onClick={() => add([newArticle()], true)}
          >
            <Plus size={15} />
            Thêm bài
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="ed-alert">
          {error}
        </p>
      )}
      {panel === 'import' && (
        <div className="ed-sub ed-stack">
          <h3>Nhập kế hoạch</h3>
          <p className="ed-note">
            Dán từ Google Sheets hoặc nhập mỗi dòng một từ khóa. Đọc trang tính đầu tiên, tối đa 500 bài mỗi
            dự án. Bài nhập mới chưa được duyệt.
          </p>
          <div className="ed-row">
            <input
              type="file"
              aria-label="Chọn tệp kế hoạch"
              accept=".csv,.txt,.tsv,.xlsx"
              disabled={busy}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void load(f);
                e.target.value = '';
              }}
            />
            <button
              className="ed-btn"
              onClick={() =>
                saveFile(
                  'mau-ke-hoach.csv',
                  new Blob(
                    [
                      csv(
                        planRows([
                          newArticle({ keyword: 'Cách chọn balô', title: 'Hướng dẫn chọn balô đi học' }),
                        ]),
                      ),
                    ],
                    { type: 'text/csv' },
                  ),
                )
              }
            >
              Tải mẫu CSV
            </button>
          </div>
          <textarea
            rows={4}
            placeholder="Từ khóa chính,Tiêu đề,Từ khóa phụ,URL,Phụ trách,Hạn viết,Độc giả,Brief,Meta description"
            aria-label="Dán kế hoạch"
            value={raw}
            disabled={busy}
            onChange={(e) => {
              setFileRows(undefined);
              setRaw(e.target.value);
              setError('');
            }}
          />
          {(preview.reason || full) && (
            <p className="ed-alert">{preview.reason || 'Vượt 500 bài. Hãy tạo dự án mới.'}</p>
          )}
          {!!preview.items.length && (
            <p className="ed-note">
              Xem trước ·{' '}
              {preview.items
                .slice(0, 3)
                .map((a) => a.keyword)
                .join(' · ')}
            </p>
          )}
          <div>
            <button
              className="ed-btn primary"
              disabled={busy || !preview.items.length || full}
              onClick={() => {
                add(preview.items, false);
                setRaw('');
                setFileRows(undefined);
                setPanel('');
                setStatus('');
                setQuery('');
                setMonth('');
              }}
            >
              Nhập {preview.items.length} bài
            </button>
          </div>
        </div>
      )}
      {panel === 'compare' && (
        <div className="ed-sub ed-stack">
          <h3>Nguy cơ cạnh tranh từ khóa</h3>
          <p className="ed-note">
            So sánh từ đã chuẩn hóa, ý định, URL và kết quả SERP đã lưu trong dự án. Đây là dấu hiệu để rà
            soát. Hãy đối chiếu trang đích và SERP trước khi gộp bài.
          </p>
          {!pairs.length && <p>Chưa tìm thấy cặp đáng chú ý trong {articles.length} bài.</p>}
          {pairs.slice(page * 10, page * 10 + 10).map((pair) => (
            <div className="ed-pair" key={pair.a.id + pair.b.id}>
              <div>
                {[pair.a, pair.b].map((item) => (
                  <button className="ed-btn" key={item.id} onClick={() => open(item)}>
                    {item.keyword} <ArrowUpRight size={14} />
                  </button>
                ))}
              </div>
              <div>
                <strong>{pair.strong ? 'Ưu tiên kiểm tra gộp bài' : 'Phân biệt rõ mục tiêu từng bài'}</strong>
                <small>
                  {pair.reason} · {pair.kind}
                </small>
              </div>
            </div>
          ))}
          {pairs.length > 10 && (
            <div className="ed-row">
              <button className="ed-btn" disabled={!page} onClick={() => setPage(page - 1)}>
                Trước
              </button>
              Trang {page + 1}/{Math.ceil(pairs.length / 10)}
              <button
                className="ed-btn"
                disabled={(page + 1) * 10 >= pairs.length}
                onClick={() => setPage(page + 1)}
              >
                Tiếp
              </button>
            </div>
          )}
        </div>
      )}
      <div className="ed-row spread">
        <div className="ed-row">
          <input
            aria-label="Tìm trong kế hoạch"
            placeholder="Tìm từ khóa, người viết…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select aria-label="Lọc trạng thái" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Mọi trạng thái</option>
            {Object.entries(stages).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
          <input
            type="month"
            aria-label="Lọc tháng"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
        </div>
        <div className="ed-row">
          <button className="ed-btn" disabled={!list.length || busy} onClick={() => void excel()}>
            <FileSpreadsheet size={15} />
            Excel
          </button>
          <button
            className="ed-btn"
            disabled={!list.length}
            onClick={() => saveFile('ke-hoach.csv', new Blob([csv(planRows(list))], { type: 'text/csv' }))}
          >
            <Download size={15} />
            CSV
          </button>
        </div>
      </div>
      {!list.length ? (
        <p>
          {articles.length
            ? 'Không có bài khớp bộ lọc.'
            : 'Chưa có bài trong kế hoạch. Thêm bài đầu tiên hoặc nhập bảng từ khóa.'}
        </p>
      ) : (
        <div className="ed-list">
          <div className="ed-item ed-labels">
            <span>Từ khóa và tiêu đề</span>
            <span>Phụ trách</span>
            <span>Hạn viết</span>
            <span>Trạng thái</span>
            <span>Thao tác</span>
          </div>
          {list.map((a) => (
            <div key={a.id} className="ed-item">
              <button className="ed-name" onClick={() => open(a)}>
                {a.keyword || articleName(a)}
                {a.keyword && a.title && <small>{a.title}</small>}
              </button>
              <span>{a.owner || 'Chưa giao'}</span>
              <span>{a.due || 'Chưa hẹn'}</span>
              <span>{stages[a.stage]}</span>
              <div className="ed-row">
                <button className="ed-btn" disabled={!a.keyword} onClick={() => research(a)}>
                  SERP
                </button>
                <button className="ed-btn" onClick={() => open(a)}>
                  Mở bài
                </button>
                <button className="ed-btn" aria-label={'Xóa ' + articleName(a)} onClick={() => remove(a)}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
