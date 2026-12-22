import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, FileArchive, ImagePlus, Star, Trash2, Upload, X } from 'lucide-react';
import { download, maxBytes, maxPhotos, readPhoto, renderPhoto, type Photo } from './imageCanvas';
import {
  defaults,
  getHeadings,
  metadata,
  slug,
  suggest,
  type ImageMeta,
  type ImageSettings,
} from './imageTools';
import { loadImages, saveImages, type Batch } from './imageStore';
import './images.css';

export type { ImageMeta } from './imageTools';
type Props = {
  articleId: string;
  title: string;
  keyword: string;
  text: string;
  onMetadata: (items: ImageMeta[]) => void;
};
type Kind = 'photos' | 'frame' | 'logo';
type Output = Awaited<ReturnType<typeof renderPhoto>>;
const empty: Batch = { rows: [], settings: defaults, assets: { photos: [] } };
const size = (n: number) => (n < 1048576 ? Math.ceil(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
const message = (error: unknown) => (error instanceof Error ? error.message : 'Xử lý ảnh thất bại.');

function BlobImage({ blob, alt }: { blob: Blob; alt: string }) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => {
    const url = URL.createObjectURL(blob);
    if (ref.current) ref.current.src = url;
    return () => URL.revokeObjectURL(url);
  }, [blob]);
  return <img ref={ref} alt={alt} />;
}

function Preview({ photo, batch, filename }: { photo: Photo; batch: Batch; filename: string }) {
  const [output, setOutput] = useState<Output>();
  const [error, setError] = useState('');
  const { settings, assets } = batch;
  const valid = settings.width > 0 && settings.height > 0;
  useEffect(() => {
    setError('');
    setOutput(undefined);
    if (!valid) return;
    let stale = false;
    const timer = window.setTimeout(async () => {
      try {
        const result = await renderPhoto(photo, settings, assets);
        if (!stale) setOutput(result);
      } catch (err) {
        if (!stale) setError(message(err));
      }
    }, 220);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [photo, settings, assets, valid]);

  return (
    <div className="im-preview">
      <div className="im-canvas">
        {output ? (
          <BlobImage blob={output.blob} alt={'Xem trước ' + filename} />
        ) : (
          <span role="status">{error || (valid ? 'Đang nén ảnh…' : 'Nhập đủ chiều rộng và chiều cao.')}</span>
        )}
      </div>
      <div className="im-row">
        <div className="ed-note">
          Gốc · {photo.width} × {photo.height} · {size(photo.blob.size)}
          {output && (
            <>
              <br />
              <strong>
                WebP · {output.width} × {output.height} · {size(output.blob.size)}
              </strong>
            </>
          )}
        </div>
        <button
          className="ed-btn"
          disabled={!output}
          onClick={() => output && download(output.blob, filename)}
        >
          <Download size={15} /> Tải WebP
        </button>
      </div>
    </div>
  );
}

export function Images(props: Props) {
  return <ImageStudio key={props.articleId} {...props} />;
}

function ImageStudio({ articleId, title, keyword, text, onMetadata }: Props) {
  const [batch, setBatch] = useState(empty);
  const [index, setIndex] = useState(0);
  const [busy, setBusy] = useState('Đang mở ảnh…');
  const [error, setError] = useState('');
  const [temporary, setTemporary] = useState(false);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const alive = useRef(false);
  const notify = useRef(onMetadata);
  useEffect(() => {
    notify.current = onMetadata;
  }, [onMetadata]);
  useEffect(() => {
    alive.current = true;
    let stale = false;
    loadImages(articleId).then((result) => {
      if (stale) return;
      setTemporary(result.temporary);
      if (result.batch) {
        setBatch(result.batch);
        notify.current(metadata(result.batch.rows));
      }
      setBusy('');
    });
    return () => {
      stale = true;
      alive.current = false;
    };
  }, [articleId]);

  const { assets, settings, rows } = batch;
  const { photos } = assets;
  const photo = photos[index];
  const row = rows[index];
  const manifest = useMemo(() => metadata(rows), [rows]);
  const headings = useMemo(() => getHeadings(text), [text]);
  const topic = keyword.trim() || title.trim();
  const total = photos.reduce((sum, file) => sum + file.blob.size, 0);

  function update(patch: Partial<Batch>) {
    if (!alive.current) return;
    const next = { ...batch, ...patch };
    setBatch(next);
    if (patch.rows) notify.current(metadata(next.rows));
    const cleared = !next.rows.length && !next.assets.logo && !next.assets.frame;
    saveImages(articleId, cleared ? null : next, !!patch.assets).then(
      () => setTemporary(false),
      () => setTemporary(true),
    );
  }
  function configure(patch: Partial<ImageSettings>) {
    update({ settings: { ...settings, ...patch } });
  }
  function edit(patch: Partial<ImageMeta>) {
    update({
      rows: rows.map((item, i) =>
        i === index ? { ...item, ...patch } : patch.featured ? { ...item, featured: false } : item,
      ),
    });
  }

  async function add(files: File[], kind: Kind) {
    if (busy || !files.length) return;
    setError('');
    try {
      if (kind !== 'photos') {
        setBusy('Đang đọc PNG…');
        const overlay = await readPhoto(files[0], true);
        update({ assets: { ...assets, [kind]: overlay } });
        return;
      }
      if (photos.length + files.length > maxPhotos || files.reduce((n, f) => n + f.size, total) > maxBytes) {
        setError('Mỗi bài tối đa 20 ảnh và 100 MB. Hãy chọn ít ảnh hơn.');
        return;
      }
      const added: Photo[] = [];
      const errors: string[] = [];
      for (const [i, file] of files.entries()) {
        if (!alive.current) return;
        setBusy('Đang đọc ảnh ' + (i + 1) + '/' + files.length + '…');
        try {
          added.push(await readPhoto(file));
        } catch (err) {
          errors.push(file.name + ' · ' + message(err));
        }
      }
      if (added.length) {
        update({
          assets: { ...assets, photos: [...photos, ...added] },
          rows: [...rows, ...added.map((item, i) => suggest(item.name, topic, headings, rows.length + i))],
        });
        setIndex(photos.length);
      }
      setError(errors.join('\n'));
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy('');
    }
  }

  function remove() {
    const remaining = rows.filter((_, i) => i !== index);
    if (row.featured && remaining.length) remaining[0] = { ...remaining[0], featured: true };
    update({ rows: remaining, assets: { ...assets, photos: photos.filter((_, i) => i !== index) } });
    setIndex(Math.min(index, Math.max(0, remaining.length - 1)));
  }

  async function exportZip() {
    setError('');
    setBusy('Đang chuẩn bị…');
    try {
      const { strToU8, zipSync } = await import('fflate');
      const files: Record<string, Uint8Array> = {};
      const images = [];
      let bytes = 0;
      for (const [i, item] of photos.entries()) {
        if (!alive.current) return;
        setBusy('Đang nén ảnh ' + (i + 1) + '/' + photos.length + '…');
        const { width, height, blob } = await renderPhoto(item, settings, assets);
        bytes += blob.size;
        if (bytes > maxBytes)
          throw new Error('Gói ảnh vượt 100 MB. Hãy giảm kích thước hoặc chất lượng ảnh.');
        images.push({ ...manifest[i], width, height, bytes: blob.size });
        files[manifest[i].filename] = new Uint8Array(await blob.arrayBuffer());
      }
      if (!alive.current) return;
      files['metadata.json'] = strToU8(JSON.stringify({ title, keyword, images }, null, 2));
      const zip = zipSync(files, { level: 0 });
      download(
        new Blob([new Uint8Array(zip)], { type: 'application/zip' }),
        'anh-' + slug(topic || 'bai-viet') + '.zip',
      );
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy('');
    }
  }

  function overlay(kind: 'frame' | 'logo', label: string) {
    const item = assets[kind];
    return (
      <div className="im-overlay">
        <label className="ed-field">
          {label}
          <input
            type="file"
            accept="image/png"
            onChange={(event) => {
              void add(Array.from(event.target.files || []), kind);
              event.target.value = '';
            }}
          />
        </label>
        {item && (
          <div className="im-row">
            <BlobImage blob={item.thumbnail} alt="" />
            <span>{item.name}</span>
            <button
              className="ed-btn"
              aria-label={'Gỡ ' + label}
              onClick={() => update({ assets: { ...assets, [kind]: undefined } })}
            >
              <X size={15} />
            </button>
          </div>
        )}
      </div>
    );
  }
  const hasFiles = !!(photos.length || assets.frame || assets.logo);
  return (
    <section className="im-studio" aria-label="Image SEO Studio">
      <div className="im-row im-bar">
        <div>
          <h3>Ảnh bài viết</h3>
          <div className="ed-note">Ảnh gốc và cài đặt được lưu trên trình duyệt này đến khi bạn xóa.</div>
        </div>
        <div className="im-actions">
          {hasFiles && (
            <button
              className="ed-btn"
              disabled={!!busy}
              onClick={() => {
                if (!window.confirm('Xóa toàn bộ ảnh, khung, logo và mô tả đã lưu cho bài này?')) return;
                update(empty);
                setError('');
                setIndex(0);
              }}
            >
              <Trash2 size={15} /> Xóa tất cả
            </button>
          )}
          <button
            className="ed-btn primary"
            disabled={!!busy || !photo || !settings.width || !settings.height}
            onClick={exportZip}
          >
            <FileArchive size={16} /> Tải ZIP {photos.length > 0 && '(' + photos.length + ' ảnh)'}
          </button>
        </div>
      </div>
      {temporary && (
        <div className="im-alert" role="alert">
          Bộ nhớ trình duyệt không khả dụng. Dữ liệu có thể chưa được lưu hoặc xóa. Hãy tải ZIP trước khi đóng
          trang.
        </div>
      )}
      {error && (
        <div className="im-alert" role="alert">
          {error}
        </div>
      )}
      {busy && (
        <div className="ed-note" role="status">
          {busy}
        </div>
      )}
      <fieldset className="im-layout" disabled={!!busy}>
        <div className="im-content">
          <input
            type="file"
            hidden
            ref={input}
            multiple
            accept="image/jpeg,image/png,image/webp"
            aria-label="Chọn ảnh bài viết"
            onChange={(event) => {
              void add(Array.from(event.target.files || []), 'photos');
              event.target.value = '';
            }}
          />
          <div
            className={'im-drop' + (photo ? ' compact' : '') + (drag ? ' drag' : '')}
            onDragOver={(event) => {
              event.preventDefault();
              if (!busy) setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDrag(false);
              void add(Array.from(event.dataTransfer.files), 'photos');
            }}
          >
            {!photo && <ImagePlus size={36} strokeWidth={1.5} />}
            <strong>
              {photo ? photos.length + '/20 ảnh · ' + size(total) : 'Kéo ảnh vào đây hoặc chọn từ máy'}
            </strong>
            <span className="ed-note">JPG, PNG, WebP · 15 MB/ảnh · Tối đa 20 ảnh, 100 MB</span>
            <button className="ed-btn" onClick={() => input.current?.click()}>
              <Upload size={16} /> {photo ? 'Thêm ảnh' : 'Chọn ảnh'}
            </button>
          </div>
          {photo && (
            <>
              <div className="im-strip" aria-label="Chọn ảnh để sửa">
                {photos.map((item, i) => (
                  <button
                    key={i}
                    aria-pressed={i === index}
                    title={item.name}
                    aria-label={
                      'Ảnh ' + (i + 1) + ' · ' + item.name + (rows[i].featured ? ' · Đại diện' : '')
                    }
                    onClick={() => setIndex(i)}
                  >
                    <BlobImage blob={item.thumbnail} alt="" />
                    {rows[i].featured && <Star size={16} fill="currentColor" />}
                  </button>
                ))}
              </div>
              <div className="ed-box im-editor">
                <div className="im-row">
                  <strong>
                    {index + 1}. {photo.name}
                  </strong>
                  <div className="im-actions">
                    <button
                      className="ed-btn"
                      aria-pressed={row.featured}
                      onClick={() => edit({ featured: true })}
                    >
                      <Star size={15} fill={row.featured ? 'currentColor' : 'none'} />{' '}
                      {row.featured ? 'Ảnh đại diện' : 'Đặt làm đại diện'}
                    </button>
                    <button className="ed-btn" aria-label="Xóa ảnh này" onClick={remove}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <div className="im-work">
                  <Preview batch={batch} photo={photo} filename={manifest[index].filename} />
                  <div className="im-fields">
                    <label className="ed-field">
                      Tên tệp
                      <input
                        maxLength={100}
                        value={row.filename}
                        onChange={(event) => edit({ filename: event.target.value })}
                      />
                      <span className="ed-note">{manifest[index].filename}</span>
                    </label>
                    <label className="ed-field">
                      Vị trí trong bài
                      <select value={row.heading} onChange={(event) => edit({ heading: event.target.value })}>
                        <option value="">{headings.length ? 'Chưa gắn mục' : 'Chưa có H2 trong bài'}</option>
                        {row.heading && !headings.includes(row.heading) && (
                          <option value={row.heading}>H2 cũ · {row.heading}</option>
                        )}
                        {headings.map((h) => (
                          <option key={h} value={h}>
                            H2 · {h}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="ed-field">
                      Văn bản thay thế (alt)
                      <textarea
                        rows={2}
                        maxLength={240}
                        placeholder="Mô tả ngắn nội dung nhìn thấy"
                        value={row.alt}
                        onChange={(event) => edit({ alt: event.target.value })}
                      />
                    </label>
                    <label className="ed-field">
                      Chú thích
                      <textarea
                        rows={2}
                        maxLength={320}
                        value={row.caption}
                        onChange={(event) => edit({ caption: event.target.value })}
                      />
                    </label>
                  </div>
                </div>
                <div className="ed-note">
                  Tên tệp, alt, chú thích và vị trí là gợi ý từ tên ảnh, từ khóa hoặc H2. Hãy đối chiếu với
                  ảnh thật trước khi tải.
                </div>
              </div>
            </>
          )}
        </div>
        <aside className="ed-box im-settings">
          <h4>Xuất ảnh WebP</h4>
          <div className="im-dims">
            {(['width', 'height'] as const).map((k) => (
              <label key={k} className="ed-field">
                {k === 'width' ? 'Rộng' : 'Cao'} (px)
                <input
                  type="number"
                  min={1}
                  max={4096}
                  value={settings[k] || ''}
                  onChange={(event) =>
                    configure({ [k]: Math.min(4096, Math.max(0, Math.floor(Number(event.target.value)))) })
                  }
                />
              </label>
            ))}
          </div>
          <label className="ed-field">
            Cách căn ảnh
            <select
              value={settings.fit}
              onChange={(event) => configure({ fit: event.target.value as ImageSettings['fit'] })}
            >
              <option value="inside">Thu vừa, không phóng to</option>
              <option value="cover">Cắt giữa, phủ kín khung</option>
              <option value="contain">Giữ trọn ảnh, thêm nền trắng</option>
            </select>
          </label>
          <label className="ed-field">
            Chất lượng · {settings.quality}%
            <input
              type="range"
              min={45}
              max={100}
              value={settings.quality}
              onChange={(event) => configure({ quality: Number(event.target.value) })}
            />
          </label>
          <h4>Nhận diện thương hiệu</h4>
          {overlay('frame', 'Khung PNG trong suốt')}
          {assets.frame && (
            <span className="ed-note">
              Khung được kéo vừa kích thước xuất. Nên dùng khung cùng tỷ lệ với ảnh.
            </span>
          )}
          {overlay('logo', 'Logo PNG')}
          {assets.logo && (
            <label className="ed-field">
              Vị trí logo
              <select
                value={settings.position}
                onChange={(event) => configure({ position: event.target.value as ImageSettings['position'] })}
              >
                <option value="br">Dưới phải</option>
                <option value="bl">Dưới trái</option>
                <option value="tr">Trên phải</option>
                <option value="tl">Trên trái</option>
              </select>
            </label>
          )}
          <div className="ed-note">
            Cài đặt áp dụng cho cả bộ ảnh. ZIP gồm ảnh WebP và tệp metadata.json ghi mô tả, vị trí H2 và ảnh
            đại diện.
          </div>
        </aside>
      </fieldset>
    </section>
  );
}
