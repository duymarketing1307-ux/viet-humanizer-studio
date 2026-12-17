export interface BrandVoiceProfile {
  id: string;
  name: string;
  tagline: string;
  toneRule: string;
  bannedPhrases: string[];
  preferredTerms: string[];
  sampleExcerpt: string;
  updatedAt: string;
}

export interface ArticleHistoryItem {
  id: string;
  title: string;
  savedAt: string;
  voiceLabel: string;
  keywords: string[];
  sourceText: string;
  finalText: string;
  factSheet: string;
  beforeScore?: number;
  afterScore?: number;
  falseFlagPct?: number;
  plagiarismPct?: number;
  wordCount: number;
}

export interface AutosavedDraft {
  sourceText: string;
  keywordsInput: string;
  voiceId: string;
  brandVoiceId: string;
  savedAt: string;
}

const BRAND_VOICE_KEY = 'viet_humanizer_brand_voices_v5';
const HISTORY_KEY = 'viet_humanizer_history_v5';
const AUTOSAVE_KEY = 'viet_humanizer_autosave_v5';
const MAX_HISTORY_ITEMS = 30;

export function loadBrandVoices(): BrandVoiceProfile[] {
  try {
    const raw = localStorage.getItem(BRAND_VOICE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as BrandVoiceProfile[]) : [];
  } catch {
    return [];
  }
}

export function saveBrandVoices(list: BrandVoiceProfile[]): void {
  try {
    localStorage.setItem(BRAND_VOICE_KEY, JSON.stringify(list));
  } catch {
    // ignore quota error
  }
}

export function upsertBrandVoice(profile: BrandVoiceProfile): BrandVoiceProfile[] {
  const existing = loadBrandVoices();
  const idx = existing.findIndex((p) => p.id === profile.id);
  const next = idx >= 0 ? existing.map((p, i) => (i === idx ? profile : p)) : [profile, ...existing];
  saveBrandVoices(next);
  return next;
}

export function parseImportedBrandVoices(rawJson: string): BrandVoiceProfile[] {
  const parsed = JSON.parse(rawJson) as unknown;
  const arr = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { profiles?: unknown[] }).profiles)
      ? (parsed as { profiles: unknown[] }).profiles
      : [];

  const clean: BrandVoiceProfile[] = [];
  for (const item of arr) {
    if (!item || typeof item !== 'object') continue;
    const obj = item as Record<string, unknown>;
    const name = String(obj.name || '').trim().slice(0, 100);
    const toneRule = String(obj.toneRule || '').trim().slice(0, 1500);
    if (!name || !toneRule) continue;
    const bannedPhrases = Array.isArray(obj.bannedPhrases)
      ? obj.bannedPhrases.map((s) => String(s).trim()).filter(Boolean).slice(0, 60)
      : [];
    const preferredTerms = Array.isArray(obj.preferredTerms)
      ? obj.preferredTerms.map((s) => String(s).trim()).filter(Boolean).slice(0, 40)
      : [];
    clean.push({
      id: `brand-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      tagline: String(obj.tagline || 'Nhập từ tệp Brand Voice JSON').trim().slice(0, 140),
      toneRule,
      bannedPhrases,
      preferredTerms,
      sampleExcerpt: String(obj.sampleExcerpt || '').trim().slice(0, 1200),
      updatedAt: new Date().toISOString(),
    });
  }
  return clean;
}

export function exportBrandVoicesJson(profiles: BrandVoiceProfile[]): void {
  const payload = {
    schema: 'viet-humanizer-brand-voices/v1',
    exportedAt: new Date().toISOString(),
    source: 'https://viethumanizer.io.vn',
    profiles,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `viet-humanizer-brand-voices-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function deleteBrandVoice(id: string): BrandVoiceProfile[] {
  const next = loadBrandVoices().filter((p) => p.id !== id);
  saveBrandVoices(next);
  return next;
}

export function createStarterBrandVoice(): BrandVoiceProfile {
  return {
    id: `brand-${Date.now()}`,
    name: 'Chuẩn thương hiệu BĐS Công ty',
    tagline: 'Tư vấn minh bạch · Cấm từ hype bán hàng',
    toneRule:
      'Xưng "chúng tôi" khi nêu nhận định chuyên môn, dùng câu ngắn gọn, giàu số liệu khảo sát thực địa, tách bạch rõ pháp lý đã duyệt với đề xuất, không ép mua hay hứa hẹn tăng giá.',
    bannedPhrases: ['cam kết sinh lời', 'giá rẻ nhất thị trường', 'duy nhất khu vực', 'cơ hội cuối cùng', 'siêu phẩm'],
    preferredTerms: ['TP.HCM (không viết Sài Gòn)', 'chủ đầu tư (ghi rõ pháp nhân)', 'người mua ở thực'],
    sampleExcerpt:
      'Tại số 238 đường 3 Tháng 2, khảo sát giờ cao điểm sáng cho thấy mật độ xe dồn mạnh ở hướng về vòng xoay Dân Chủ nhưng thoát nhanh qua trục Cao Thắng nối dài.',
    updatedAt: new Date().toISOString(),
  };
}

export function deriveArticleTitle(text: string, fallback = 'Bài viết chưa đặt tiêu đề'): string {
  const lines = text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return fallback;
  const first = lines[0].replace(/^#{1,6}\s+/, '').replace(/\*\*/g, '').trim();
  return first.length > 86 ? `${first.slice(0, 83)}...` : first || fallback;
}

export function loadArticleHistory(): ArticleHistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ArticleHistoryItem[]) : [];
  } catch {
    return [];
  }
}

export function saveArticleHistory(list: ArticleHistoryItem[], maxItems = MAX_HISTORY_ITEMS): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, maxItems)));
  } catch {
    // If localStorage is full, trim oldest entries and retry once
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 12)));
    } catch {
      // ignore
    }
  }
}

export function pushArticleHistory(
  item: Omit<ArticleHistoryItem, 'id' | 'savedAt'>,
  maxItems = MAX_HISTORY_ITEMS
): ArticleHistoryItem[] {
  const entry: ArticleHistoryItem = {
    ...item,
    id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    savedAt: new Date().toISOString(),
  };
  const next = [entry, ...loadArticleHistory()].slice(0, maxItems);
  saveArticleHistory(next, maxItems);
  return next;
}

export function deleteHistoryItem(id: string): ArticleHistoryItem[] {
  const next = loadArticleHistory().filter((h) => h.id !== id);
  saveArticleHistory(next);
  return next;
}

export function clearArticleHistory(): void {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    // ignore
  }
}

export function loadAutosaveDraft(): AutosavedDraft | null {
  try {
    const raw = localStorage.getItem(AUTOSAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as AutosavedDraft;
  } catch {
    return null;
  }
}

export function saveAutosaveDraft(draft: Omit<AutosavedDraft, 'savedAt'>): void {
  try {
    if (!draft.sourceText.trim() && !draft.keywordsInput.trim()) return;
    localStorage.setItem(
      AUTOSAVE_KEY,
      JSON.stringify({ ...draft, savedAt: new Date().toISOString() })
    );
  } catch {
    // ignore
  }
}
