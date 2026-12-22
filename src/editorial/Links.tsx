import { useMemo, useState } from 'react';
import { Check, Link2 } from 'lucide-react';
import { siteUrl, type Article, type Project } from './model';
import { suggestLinks, insertLinks, type Suggestion } from './linkSuggestions';

type Verified = Suggestion & { ok: boolean; error?: string };
async function requestLink(site: string, url: string, mode: 'sitemap' | 'verify') {
  const response = await fetch('/api/editorial-links', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ site, url, mode }),
  });
  const result = (await response.json()) as {
    urls: string[];
    index: boolean;
    truncated: boolean;
    title: string;
    error?: string;
  };
  if (!response.ok) throw new Error(result.error || 'Không truy cập được URL.');
  return result;
}
export function Links({
  p,
  a,
  update,
  onChange,
  onLogin,
  loggedIn,
}: {
  p: Project;
  a: Article;
  update: (value: Partial<Project>) => void;
  onChange: (value: string) => void;
  onLogin: () => void;
  loggedIn: boolean;
}) {
  const [raw, setRaw] = useState(''),
    [map, setMap] = useState(''),
    [maps, setMaps] = useState<string[]>([]);
  const [busy, setBusy] = useState(false),
    [msg, setMsg] = useState('');
  const [verified, setVerified] = useState<Verified[]>([]),
    [choices, setChoices] = useState<string[]>([]);
  const candidates = useMemo(() => suggestLinks(p, a), [p, a]);
  const valid = verified.filter(
    (x) => x.ok && candidates.some((y) => x.url === y.url && x.start === y.start && x.anchor === y.anchor),
  );
  const selected = valid.filter((x) => choices.includes(x.url));
  function add(lines: string[], truncated = false) {
    const items = new Map(p.pages.map((v) => [v.url, v]));
    let invalid = 0;
    for (const line of lines.filter((l) => l.trim())) {
      const [v, ...label] = line.trim().split(/\s+/);
      const url = siteUrl(v, p.site);
      if (url) items.set(url, { url, title: label.join(' ') || items.get(url)?.title || '' });
      else invalid++;
    }
    const pages = [...items.values()].slice(0, 500);
    if (pages.length > 0) update({ pages });
    setMsg(
      'Đã lưu ' +
        pages.length +
        ' URL. ' +
        (invalid ? invalid + ' dòng sai địa chỉ hoặc khác tên miền. ' : '') +
        (truncated || items.size > 500 ? 'Giới hạn 500 URL.' : ''),
    );
    if (!invalid) setRaw('');
  }
  async function sync(url: string) {
    if (!loggedIn) return onLogin();
    setBusy(true);
    setMsg('');
    try {
      const r = await requestLink(p.site, url, 'sitemap');
      if (r.index) {
        setMaps(r.urls);
        setMsg('Chọn một sitemap con để đồng bộ.');
      } else {
        setMaps([]);
        add(r.urls, r.truncated);
      }
    } catch (e) {
      setMsg((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function verify() {
    if (!loggedIn) return onLogin();
    setBusy(true);
    setMsg('Đang kiểm tra URL đích…');
    setChoices([]);
    const results: Verified[] = [];
    for (let i = 0; i < Math.min(candidates.length, 12); i += 3) {
      results.push(
        ...(await Promise.all(
          candidates.slice(i, i + 3).map(async (s) => {
            try {
              const res = await requestLink(p.site, s.url, 'verify');
              return { ...s, title: res.title || s.title, ok: true };
            } catch (e) {
              return { ...s, ok: false, error: (e as Error).message };
            }
          }),
        )),
      );
    }
    setVerified(results);
    setBusy(false);
    setMsg('Đã kiểm tra ' + results.length + ' URL. Chỉ chèn những trang đã truy cập được.');
  }
  return (
    <div className="ed-stack">
      <h3>Liên kết nội bộ</h3>
      <p className="ed-note">
        Đối chiếu cụm từ trong bài với từ khóa, tiêu đề và đường dẫn trên {p.site || 'website của dự án'}. Mỗi
        URL chỉ chèn một lần.
      </p>
      {!p.site ? (
        <p className="ed-alert">Thêm website trong phần cài đặt dự án phía trên.</p>
      ) : (
        <>
          <label className="ed-field">
            Sitemap XML
            <input
              type="url"
              value={map}
              onChange={(e) => setMap(e.target.value)}
              placeholder={p.site + '/sitemap.xml'}
            />
          </label>
          <button
            className="ed-btn"
            disabled={busy}
            onClick={() => void sync(map || p.site + '/sitemap.xml')}
          >
            Đồng bộ sitemap
          </button>
          {!!maps.length && (
            <select
              aria-label="Sitemap con"
              disabled={busy}
              value=""
              onChange={(e) => void sync(e.target.value)}
            >
              <option value="">Chọn sitemap con</option>
              {maps.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          )}
          <details open={p.pages.length === 0}>
            <summary>Danh sách URL ({p.pages.length}/500)</summary>
            <label className="ed-field">
              Mỗi dòng một URL, có thể thêm tiêu đề sau dấu cách
              <textarea
                rows={3}
                value={raw}
                placeholder={p.site + '/chon-goi Cách chọn gói'}
                onChange={(e) => setRaw(e.target.value)}
              />
            </label>
            <div className="ed-row">
              <button className="ed-btn" disabled={busy || !raw.trim()} onClick={() => add(raw.split('\n'))}>
                Thêm URL
              </button>
              {!!p.pages.length && (
                <button
                  disabled={busy}
                  className="ed-btn"
                  onClick={() => {
                    if (confirm('Xóa danh sách URL của dự án?')) {
                      update({ pages: [] });
                      setVerified([]);
                      setMsg('');
                    }
                  }}
                >
                  Xóa danh sách
                </button>
              )}
            </div>
            <div className="ed-scroll">
              {p.pages.map((v) => (
                <div key={v.url} className="ed-note">
                  {v.url} {v.title}
                </div>
              ))}
            </div>
          </details>
          <p className="ed-note">
            {candidates.length
              ? candidates.length + ' vị trí có thể đặt liên kết. Kiểm tra tối đa 12 URL mỗi lượt.'
              : 'Chưa có cụm từ phù hợp. Hãy nhập bài và thêm URL có tiêu đề tương ứng.'}
          </p>
          <button
            disabled={busy || !candidates.length}
            className="ed-btn primary"
            onClick={() => void verify()}
          >
            <Link2 size={15} />
            Kiểm tra trang đích
          </button>
          <div role="status">{msg}</div>
          {candidates.slice(0, 12).map((s) => {
            const result = verified.find(
              (v) => v.url === s.url && v.start === s.start && v.anchor === s.anchor,
            );
            return (
              <label key={s.url} className="ed-check">
                <input
                  type="checkbox"
                  disabled={busy || !result?.ok}
                  checked={!!result?.ok && choices.includes(s.url)}
                  onChange={(e) =>
                    setChoices(e.target.checked ? [...choices, s.url] : choices.filter((c) => c !== s.url))
                  }
                />
                <span>
                  <strong>{s.anchor}</strong> · {s.position}
                  <br />
                  {result?.title || s.title}
                  <small>{s.url}</small>
                  {result?.ok ? (
                    <small className="ed-success">
                      <Check size={13} /> Truy cập được
                    </small>
                  ) : (
                    <small>{result?.error || 'Chưa xác minh'}</small>
                  )}
                </span>
              </label>
            );
          })}
          {!!valid.length && (
            <button
              className="ed-btn primary"
              disabled={!selected.length || busy}
              onClick={() => {
                onChange(insertLinks(a.text, selected));
                setChoices([]);
                setVerified([]);
                setMsg('Đã chèn liên kết Markdown.');
              }}
            >
              Chèn {selected.length} liên kết đã chọn
            </button>
          )}
        </>
      )}
    </div>
  );
}
