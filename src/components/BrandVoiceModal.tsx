import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { Check, Download, Lock, Plus, Sparkles, Trash2, Upload, X } from 'lucide-react';
import {
  createStarterBrandVoice,
  exportBrandVoicesJson,
  parseImportedBrandVoices,
  type BrandVoiceProfile,
} from '../engine/studioStorage';
import { applyRichPasteToTextarea } from '../engine/richFormat';

interface BrandVoiceModalProps {
  profiles: BrandVoiceProfile[];
  activeBrandId: string;
  maxBrandVoices?: number;
  allowBrandExport?: boolean;
  onSelectBrand: (id: string) => void;
  onSaveProfile: (profile: BrandVoiceProfile) => void;
  onImportProfiles?: (imported: BrandVoiceProfile[]) => void;
  onDeleteProfile: (id: string) => void;
  onRequestUpgrade?: (reason: string) => void;
  onClose: () => void;
}

export default function BrandVoiceModal({
  profiles,
  activeBrandId,
  maxBrandVoices = 20,
  allowBrandExport = true,
  onSelectBrand,
  onSaveProfile,
  onImportProfiles,
  onDeleteProfile,
  onRequestUpgrade,
  onClose,
}: BrandVoiceModalProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [tagline, setTagline] = useState('');
  const [toneRule, setToneRule] = useState('');
  const [bannedInput, setBannedInput] = useState('');
  const [preferredInput, setPreferredInput] = useState('');
  const [sampleExcerpt, setSampleExcerpt] = useState('');
  const [formErr, setFormErr] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const prevFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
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
            'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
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
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      prevFocused?.focus?.();
    };
  }, []);

  const ensureQuotaForNew = (): boolean => {
    if (profiles.length >= maxBrandVoices) {
      const msg = `Gói hiện tại giới hạn tối đa ${maxBrandVoices} Brand Voice. Nâng cấp gói Pro (3 hồ sơ) hoặc Premium (20 hồ sơ) để tạo thêm!`;
      setImportNotice(msg);
      onRequestUpgrade?.(msg);
      return false;
    }
    return true;
  };

  const startCreate = () => {
    if (!ensureQuotaForNew()) return;
    setEditingId('new');
    setName('');
    setTagline('');
    setToneRule('');
    setBannedInput('');
    setPreferredInput('');
    setSampleExcerpt('');
    setFormErr(null);
  };

  const loadStarter = () => {
    if (!ensureQuotaForNew()) return;
    const starter = createStarterBrandVoice();
    setEditingId('new');
    setName(starter.name);
    setTagline(starter.tagline);
    setToneRule(starter.toneRule);
    setBannedInput(starter.bannedPhrases.join(', '));
    setPreferredInput(starter.preferredTerms.join('\n'));
    setSampleExcerpt(starter.sampleExcerpt);
    setFormErr(null);
  };

  const handleExportJson = () => {
    if (!allowBrandExport) {
      onRequestUpgrade?.('Xuất/Nhập tệp Brand Voice JSON để chia sẻ cho cả team là tính năng của gói Dùng thử Pro / Pro / Premium.');
      return;
    }
    if (!profiles.length) {
      setImportNotice('Chưa có Brand Voice nào để xuất JSON.');
      return;
    }
    exportBrandVoicesJson(profiles);
    setImportNotice(`Đã xuất ${profiles.length} Brand Voice ra tệp JSON để gửi đồng bộ cho team.`);
  };

  const handleImportJsonFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!allowBrandExport) {
      onRequestUpgrade?.('Nhập Brand Voice JSON cho nhóm chỉ mở từ gói Dùng thử Pro / Pro / Premium.');
      return;
    }
    try {
      const raw = await file.text();
      const imported = parseImportedBrandVoices(raw);
      if (!imported.length) {
        setImportNotice('Tệp JSON không có Brand Voice hợp lệ (cần trường name và toneRule).');
        return;
      }
      const existingNames = new Set(profiles.map((p) => p.name.trim().toLowerCase()));
      const updates = imported.filter((p) => existingNames.has(p.name.trim().toLowerCase()));
      const brandNew = imported.filter((p) => !existingNames.has(p.name.trim().toLowerCase()));
      const remainingSlots = Math.max(0, maxBrandVoices - profiles.length);
      if (updates.length === 0 && remainingSlots <= 0) {
        const msg = `Bạn đã đạt giới hạn ${maxBrandVoices} Brand Voice của gói hiện tại. Hãy xóa bớt hoặc nâng cấp gói!`;
        setImportNotice(msg);
        onRequestUpgrade?.(msg);
        return;
      }
      const allowed = [...updates, ...brandNew.slice(0, remainingSlots)];
      if (onImportProfiles) {
        onImportProfiles(allowed);
      } else {
        for (const p of allowed) onSaveProfile(p);
      }
      setImportNotice(
        allowed.length < imported.length
          ? `Đã đồng bộ ${allowed.length}/${imported.length} Brand Voice (chạm giới hạn ${maxBrandVoices} hồ sơ của gói hiện tại).`
          : `Đã đồng bộ thành công ${allowed.length} Brand Voice từ tệp JSON!`
      );
    } catch {
      setImportNotice('Không thể đọc tệp JSON — vui lòng kiểm tra lại định dạng tệp đã xuất từ Viet Humanizer.');
    }
  };

  const startEdit = (p: BrandVoiceProfile) => {
    setEditingId(p.id);
    setName(p.name);
    setTagline(p.tagline);
    setToneRule(p.toneRule);
    setBannedInput(p.bannedPhrases.join(', '));
    setPreferredInput(p.preferredTerms.join('\n'));
    setSampleExcerpt(p.sampleExcerpt);
    setFormErr(null);
  };

  const handleSubmit = () => {
    if (!name.trim()) {
      setFormErr('Vui lòng nhập tên Giọng văn thương hiệu.');
      return;
    }
    if (!toneRule.trim()) {
      setFormErr('Vui lòng mô tả quy tắc xưng hô & tông giọng cho thương hiệu.');
      return;
    }
    const profile: BrandVoiceProfile = {
      id: editingId && editingId !== 'new' ? editingId : `brand-${Date.now()}`,
      name: name.trim(),
      tagline: tagline.trim() || 'Chuẩn thương hiệu riêng của công ty',
      toneRule: toneRule.trim(),
      bannedPhrases: bannedInput
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean),
      preferredTerms: preferredInput
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean),
      sampleExcerpt: sampleExcerpt.trim(),
      updatedAt: new Date().toISOString(),
    };
    onSaveProfile(profile);
    onSelectBrand(profile.id);
    setEditingId(null);
  };

  return (
    <div className="modal-backdrop" data-clarity-mask="true" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-card modal-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="brand-voice-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3 id="brand-voice-modal-title">Giọng văn thương hiệu riêng (Brand Voice &amp; Từ cấm công ty)</h3>
          <button type="button" className="btn btn-secondary btn-sm" aria-label="Đóng hộp thoại Brand Voice" onClick={onClose}>
            <X size={15} />
          </button>
        </div>

        <p style={{ fontSize: 12.5, color: '#475569', marginTop: 0, marginBottom: 14 }}>
          Mọi <strong>Từ cấm công ty</strong> bạn cài đặt ở đây sẽ được bộ đo 5 trục tự động bắt lỗi ngay lập tức và ép AI (cả vòng viết lẫn AI Critic) tuân thủ 100%.
        </p>

        {editingId === null ? (
          <>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14, alignItems: 'center' }}>
              <button type="button" className="btn btn-primary btn-sm" onClick={startCreate}>
                <Plus size={14} /> Tạo Brand Voice mới ({profiles.length}/{maxBrandVoices})
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={loadStarter}>
                <Sparkles size={14} /> Dùng mẫu BĐS chuẩn công ty
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleExportJson}
                title="Xuất toàn bộ Brand Voice ra tệp JSON để chia sẻ cho cả team"
              >
                {allowBrandExport ? <Download size={14} /> : <Lock size={13} />} Xuất JSON
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  if (!allowBrandExport) {
                    onRequestUpgrade?.('Nhập Brand Voice JSON chia sẻ từ team là tính năng của gói Dùng thử Pro / Pro / Premium.');
                    return;
                  }
                  jsonInputRef.current?.click();
                }}
                title="Nhập bộ Brand Voice JSON từ quản lý/đồng nghiệp"
              >
                {allowBrandExport ? <Upload size={14} /> : <Lock size={13} />} Nhập JSON
              </button>
              <input
                ref={jsonInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                aria-label="Chọn tệp Brand Voice JSON"
                onChange={handleImportJsonFile}
              />
              {activeBrandId && (
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => onSelectBrand('')}>
                  Tắt Brand Voice (dùng 4 giọng mặc định)
                </button>
              )}
            </div>
            {importNotice && (
              <div className="info-box" style={{ marginBottom: 12, fontSize: 12.5 }}>
                {importNotice}
              </div>
            )}

            {profiles.length === 0 ? (
              <div className="empty-box">
                Chưa có Brand Voice riêng nào. Bấm <strong>“Dùng mẫu BĐS chuẩn công ty”</strong> hoặc <strong>“Tạo Brand Voice mới”</strong> để thiết lập từ cấm và phong cách riêng cho team bạn.
              </div>
            ) : (
              <div className="brand-list">
                {profiles.map((p) => {
                  const active = activeBrandId === p.id;
                  return (
                    <div key={p.id} className={`brand-item ${active ? 'active' : ''}`}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 800, fontSize: 14, color: '#0f172a' }}>
                          {p.name} {active && <span className="meta-pill" style={{ marginLeft: 6 }}>Đang bật</span>}
                        </div>
                        <div style={{ fontSize: 12, color: '#64748b', marginTop: 2 }}>{p.tagline}</div>
                        {p.bannedPhrases.length > 0 && (
                          <div style={{ fontSize: 11.5, color: '#b91c1c', marginTop: 5 }}>
                            <strong>Từ cấm ({p.bannedPhrases.length}):</strong> {p.bannedPhrases.join(', ')}
                          </div>
                        )}
                      </div>
                      <div style={{ display: 'flex', gap: 6, flexShrink: 0, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                          onClick={() => onSelectBrand(active ? '' : p.id)}
                        >
                          <Check size={13} /> {active ? 'Đang dùng' : 'Áp dụng'}
                        </button>
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => startEdit(p)}>
                          Sửa
                        </button>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          aria-label={`Xóa Brand Voice ${p.name}`}
                          onClick={() => onDeleteProfile(p.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        ) : (
          <div className="form-stack">
            {formErr && <div className="error-box" style={{ marginBottom: 0 }}>{formErr}</div>}
            <div>
              <label className="field-label" htmlFor="bv-name">Tên giọng văn thương hiệu *</label>
              <input
                id="bv-name"
                className="text-input"
                placeholder="Ví dụ: Chuẩn Địa Ốc Minh Bạch — Team Nội Bộ"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="bv-tagline">Mô tả ngắn</label>
              <input
                id="bv-tagline"
                className="text-input"
                placeholder="Ví dụ: Xưng chúng tôi · Trung lập · Cấm hứa hẹn tăng giá"
                value={tagline}
                onChange={(e) => setTagline(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="bv-tone">Quy tắc xưng hô &amp; tông giọng bắt buộc *</label>
              <textarea
                id="bv-tone"
                className="editor-textarea"
                style={{ minHeight: 82 }}
                placeholder="Ví dụ: Viết theo ngôi chuyên viên tư vấn xưng 'chúng tôi', câu ngắn, giàu số liệu thực địa..."
                value={toneRule}
                onChange={(e) => setToneRule(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="bv-banned">
                Từ / cụm từ CẤM riêng của công ty (phân tách bằng dấu phẩy hoặc xuống dòng)
              </label>
              <textarea
                id="bv-banned"
                className="editor-textarea"
                style={{ minHeight: 68 }}
                placeholder="cam kết sinh lời, siêu phẩm, giá rẻ nhất, duy nhất thị trường, chốt ngay"
                value={bannedInput}
                onChange={(e) => setBannedInput(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="bv-preferred">Thuật ngữ / cách gọi chuẩn ưu tiên (tùy chọn)</label>
              <input
                id="bv-preferred"
                className="text-input"
                placeholder="Ví dụ: TP.HCM (không ghi Sài Gòn), người mua ở thực"
                value={preferredInput}
                onChange={(e) => setPreferredInput(e.target.value)}
              />
            </div>
            <div>
              <label className="field-label" htmlFor="bv-sample">Đoạn văn mẫu chuẩn nhịp thương hiệu (tùy chọn — AI học văn phong)</label>
              <textarea
                id="bv-sample"
                className="editor-textarea"
                style={{ minHeight: 74 }}
                placeholder="Dán 2–3 câu viết tay chuẩn nhất của team bạn để AI bắt đúng nhịp viết..."
                value={sampleExcerpt}
                onPaste={(e) => applyRichPasteToTextarea(e, sampleExcerpt, setSampleExcerpt)}
                onChange={(e) => setSampleExcerpt(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
              <button type="button" className="btn btn-secondary" onClick={() => setEditingId(null)}>
                Quay lại
              </button>
              <button type="button" className="btn btn-primary" onClick={handleSubmit}>
                Lưu &amp; Áp dụng ngay
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
