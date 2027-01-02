import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  FileSearch,
  FileText,
  Layers,
  ListTree,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  Target,
  Wand2,
} from 'lucide-react';
import { exportSerpBriefToDocx } from '../engine/docFiles';
import { copyArticleRichFormat, formatRichPasteNotice } from '../engine/richFormat';
import RichMarkdownEditor from './RichMarkdownEditor';
import { ApiGateError, generateDraftFromOutline } from '../engine/humanizerClient';
import type { AuthUserProfile } from '../engine/plans';
import type { BrandVoiceProfile } from '../engine/studioStorage';
import { PenBotGuide, PenBotProgress, useSimulatedProgress, type ProgressStage } from './PenBotMascot';

const SERP_SCAN_STAGES: ProgressStage[] = [
  { atPct: 12, label: 'Đang tìm Top 5 bài nổi bật trên Google...', detail: 'Bút Bot đang thu thập danh sách bài viết đứng đầu theo từ khóa của bạn.' },
  { atPct: 38, label: 'Đang đọc cấu trúc H1/H2/H3 & thực thể đối thủ...', detail: 'Phân tích độ dài, hệ thống đề mục và các thực thể chuyên ngành Top 5 đang phủ.' },
  { atPct: 68, label: 'Đang đối chiếu khoảng trống nội dung...', detail: 'Chỉ ra những ý quan trọng đối thủ bỏ sót để bài của bạn nổi bật hơn.' },
  { atPct: 88, label: 'Đang hoàn thiện dàn ý chuẩn SEO & E-E-A-T...', detail: 'Hoàn tất đoạn mở bài trực diện, thực thể cần phủ và dàn ý chi tiết.' },
];

const DRAFT_GEN_STAGES: ProgressStage[] = [
  { atPct: 14, label: 'Đang khóa dàn ý H1/H2/H3 & thực thể Top 5...', detail: 'Bút Bot đang sắp xếp mạch bài Answer-First và danh sách thuật ngữ cần phủ.' },
  { atPct: 44, label: 'Đang viết bài nháp chuẩn SEO & E-E-A-T...', detail: 'Triển khai từng mục H2 tự nhiên, có nhịp câu biến thiên và mục FAQ cuối bài.' },
  { atPct: 76, label: 'Đang chèn tự nhiên thực thể ngữ nghĩa & tối ưu Meta...', detail: 'Đảm bảo phủ tối đa thuật ngữ Top 5 Google mà không nhồi từ khóa.' },
  { atPct: 92, label: 'Đang hoàn tất bản thảo sẵn sàng xuất bản...', detail: 'Kiểm tra mật độ thực thể và tạo sẵn Meta Title / Description / Slug.' },
];

interface CompetitorItem {
  position: number;
  url: string;
  domain: string;
  title: string;
  snippet: string;
  metaDescription: string;
  wordCount: number;
  h1: string;
  h2List: string[];
  h3List: string[];
  hasTable: boolean;
  hasFaq: boolean;
  scrapeStatus: 'FULL_HTML' | 'SNIPPET_ONLY';
}

interface ExistingArticleAudit {
  url: string;
  domain: string;
  title: string;
  text: string;
  wordCount: number;
  h2List: string[];
  humanScore: number;
  falseFlagRiskPct: number;
  eeatScore: number;
  seoAiScore: number;
  gateFailures: string[];
  entityCoveragePct: number;
  coveredEntities: string[];
  missingEntities: string[];
  refreshPlan: string[];
}

export interface SerpOutlineResponse {
  keyword: string;
  serpProvider: string;
  modelUsed: string;
  avgCompetitorWords: number;
  competitors: CompetitorItem[];
  peopleAlsoAsk: string[];
  relatedSearches: string[];
  topEntities?: string[];
  existingArticle?: ExistingArticleAudit | null;
  warningNote?: string;
  analysis: {
    searchIntent: string;
    targetWordCount: number;
    recommendedH1?: string;
    answerFirstSummary: string;
    h2Sections?: Array<{ heading: string; intent?: string; keyPoints?: string[]; h3List?: string[] }>;
    contentGaps: string[];
    queryFanOut: string[];
    eeatProofChecklist: string[];
    outlineMarkdown: string;
  };
}

import type { Seed } from '../editorial/model';
interface SerpOutlineStudioProps {
  seed?:{id:string;keyword:string};
  onSendToEditor:(value:Seed)=>void;
  model: string;
  customGeminiKey?: string;
  serperApiKey?: string;
  serperConfiguredOnServer?: boolean;
  activeBrandVoice?: BrandVoiceProfile | null;
  isAdmin?: boolean;
  user?: AuthUserProfile | null;
  saasAuthEnabled?: boolean;
  onRequireAuth?: (reason: string) => void;
  onRequireUpgrade?: (reason: string) => void;
  onQuotaUsed?: () => void;
  onSendOutlineToHumanizer: (textOrOutline: string, keyword: string) => void;
  onSendDraftToPlagiarism?: (draftText: string) => void;
  onToast: (msg: string) => void;
}

export default function SerpOutlineStudio({ seed,onSendToEditor,
  model,
  customGeminiKey = '',
  serperApiKey = '',
  serperConfiguredOnServer = false,
  activeBrandVoice = null,
  isAdmin = false,
  user = null,
  saasAuthEnabled = false,
  onRequireAuth,
  onRequireUpgrade,
  onQuotaUsed,
  onSendOutlineToHumanizer,
  onSendDraftToPlagiarism,
  onToast,
}: SerpOutlineStudioProps) {
  const allowExportBrief = !saasAuthEnabled || Boolean(user?.limits.allowExportDocxPdf);
  const allowContentRefresh = !saasAuthEnabled || Boolean(user?.limits.allowContentRefresh);

  const [studioMode, setStudioMode] = useState<'new' | 'refresh'>('new');
  const [keyword, setKeyword] = useState('');
  const [existingUrl, setExistingUrl] = useState('');
  const [targetIntent, setTargetIntent] = useState('Tự động phát hiện theo SERP Google');
  const [extraUrlsText, setExtraUrlsText] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [scanStartedAt, setScanStartedAt] = useState<number | null>(null);
  const serpProg = useSimulatedProgress(isLoading, SERP_SCAN_STAGES, 520);

  const [isDrafting, setIsDrafting] = useState(false);
  const [draftStartedAt, setDraftStartedAt] = useState<number | null>(null);
  const draftProg = useSimulatedProgress(isDrafting, DRAFT_GEN_STAGES, 650);
  const [generatedDraft, setGeneratedDraft] = useState<{
    draft: string;
    metaTitle: string;
    metaDescription: string;
    slug: string;
  } | null>(null);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<SerpOutlineResponse | null>(null);
  const [expandedComp, setExpandedComp] = useState<number | null>(1);

  useEffect(()=>{if(seed){setStudioMode('new');setExistingUrl('');setKeyword(seed.keyword);setData(null);setGeneratedDraft(null);setErrorMsg(null)}},[seed]);
  function sendEditorial(draft:boolean){
    if(!data)return;
    onSendToEditor({keyword:data.keyword,text:draft?generatedDraft?.draft:data.analysis.outlineMarkdown,
      title:(draft?generatedDraft?.metaTitle:'')||data.analysis.recommendedH1||data.keyword,description:draft?generatedDraft?.metaDescription:'',
      stage:draft?'draft':'outline',research:{keyword:data.keyword,intent:data.analysis.searchIntent,urls:data.competitors.map(c=>c.url),entities:data.topEntities||[],gaps:data.analysis.contentGaps}});
  }

  const draftEntityStats = useMemo(() => {
    if (!generatedDraft || !data?.topEntities?.length) return null;
    const low = generatedDraft.draft.toLowerCase();
    const covered = data.topEntities.filter((e) => low.includes(e.toLowerCase()));
    const missing = data.topEntities.filter((e) => !low.includes(e.toLowerCase()));
    const pct = Math.round((covered.length / data.topEntities.length) * 100);
    return { covered, missing, pct, total: data.topEntities.length };
  }, [generatedDraft, data]);

  const handleAnalyze = async () => {
    const kw = keyword.trim();
    if (kw.length < 2) {
      setErrorMsg('Vui lòng nhập từ khóa SEO chính (ví dụ: "Vinhomes Kỳ Hòa" hoặc "căn hộ quận 10").');
      return;
    }
    if (studioMode === 'refresh') {
      if (!existingUrl.trim()) {
        setErrorMsg('Vui lòng dán đường dẫn URL bài viết cũ của bạn cần làm mới & kéo lại Top Google.');
        return;
      }
      if (saasAuthEnabled && user && !allowContentRefresh) {
        onRequireUpgrade?.('Tính năng Quét & Làm mới bài cũ theo URL (Content Refresh) mở từ gói Dùng thử Pro / Pro / Premium / Agency.');
        return;
      }
    }
    if (saasAuthEnabled && !user && !(customGeminiKey.trim() && serperApiKey.trim())) {
      onRequireAuth?.(
        'Đăng nhập hoặc tạo tài khoản miễn phí (tặng ngay 7 ngày Pro với 5 lượt Phân tích Top 5 Google & Làm mới bài cũ!) để quét đối thủ Google Việt Nam.'
      );
      return;
    }
    setErrorMsg(null);
    setGeneratedDraft(null);
    setScanStartedAt(Date.now());
    setIsLoading(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (customGeminiKey.trim()) headers['X-Custom-Api-Key'] = customGeminiKey.trim();
      if (serperApiKey.trim()) headers['X-Serper-Api-Key'] = serperApiKey.trim();

      const competitorUrls = extraUrlsText
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean);

      const res = await fetch('/api/serp-outline', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          keyword: kw,
          targetIntent,
          competitorUrls,
          existingUrl: studioMode === 'refresh' ? existingUrl.trim() : undefined,
          model,
        }),
      });
      const json = (await res.json()) as SerpOutlineResponse & { error?: string; code?: string };
      if (!res.ok) {
        if (json.code === 'AUTH_REQUIRED') onRequireAuth?.(json.error || 'Vui lòng đăng nhập.');
        else if (json.code === 'QUOTA_EXCEEDED' || json.code === 'UPGRADE_REQUIRED')
          onRequireUpgrade?.(json.error || 'Bạn đã dùng hết hạn mức phân tích SEO trong tháng.');
        throw new Error(json.error || `Lỗi máy chủ phân tích đối thủ (HTTP ${res.status})`);
      }
      setData(json);
      setExpandedComp(1);
      onQuotaUsed?.();
      onToast(
        json.existingArticle
          ? `Đã chấm điểm bài cũ (${json.existingArticle.entityCoveragePct}% phủ thực thể Top 5) & lập kế hoạch làm mới!`
          : `Đã phân tích ${json.competitors.length} đối thủ Top Google & bóc ${json.topEntities?.length || 0} thực thể quan trọng!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể hoàn tất phân tích đối thủ.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateDraft = async () => {
    if (!data) return;
    if (saasAuthEnabled && !user && !customGeminiKey.trim()) {
      onRequireAuth?.('Đăng nhập miễn phí (tặng ngay 7 ngày Pro) để tạo bài nháp hoàn chỉnh từ dàn ý SERP!');
      return;
    }
    setErrorMsg(null);
    setDraftStartedAt(Date.now());
    setIsDrafting(true);
    try {
      const res = await generateDraftFromOutline({
        keyword: data.keyword,
        h1: data.analysis.recommendedH1 || data.keyword,
        answerFirstIntro: data.analysis.answerFirstSummary,
        h2Sections: data.analysis.h2Sections || [],
        requiredEntities: data.topEntities || [],
        faqQuestions: [...data.peopleAlsoAsk, ...data.analysis.queryFanOut].slice(0, 5),
        targetWordCount: Math.min(1800, data.analysis.targetWordCount || 1200),
        brandVoice: activeBrandVoice,
        config: { provider: 'gemini', model, customApiKey: customGeminiKey },
      });
      setGeneratedDraft(res);
      onQuotaUsed?.();
      onToast('Bút Bot đã viết xong bài nháp chuẩn SEO & phủ thực thể Top 5 — sẵn sàng đẩy sang Viết lại tự nhiên!');
    } catch (err) {
      if (err instanceof ApiGateError) {
        if (err.code === 'AUTH_REQUIRED') onRequireAuth?.(err.message);
        else if (err.code === 'UPGRADE_REQUIRED' || err.code === 'QUOTA_EXCEEDED') onRequireUpgrade?.(err.message);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo bài nháp lúc này.');
    } finally {
      setIsDrafting(false);
    }
  };

  const handleExportBrief = async () => {
    if (!data) return;
    if (!allowExportBrief) {
      const msg = 'Xuất Content Brief ra tệp Word (.docx) là tính năng của gói Dùng thử Pro 7 ngày / Pro / Premium / Agency.';
      if (!user) onRequireAuth?.(msg);
      else onRequireUpgrade?.(msg);
      return;
    }
    try {
      const fname = await exportSerpBriefToDocx({
        keyword: data.keyword,
        searchIntent: data.analysis.searchIntent,
        targetWordCount: data.analysis.targetWordCount,
        competitors: data.competitors,
        contentGaps: data.analysis.contentGaps,
        queryFanOut: data.analysis.queryFanOut,
        outlineMarkdown: data.analysis.outlineMarkdown,
      });
      onToast(`Đã tải xuống Content Brief Word: ${fname}`);
    } catch {
      setErrorMsg('Không thể tạo tệp Word Brief lúc này.');
    }
  };

  const handlePushOldArticleToRefresh = () => {
    if (!data?.existingArticle) return;
    const missingHints = data.existingArticle.missingEntities.slice(0, 10).join(', ');
    const refreshHeader = data.existingArticle.title ? `# ${data.existingArticle.title}\n\n` : '';
    const noteFooter = missingHints
      ? `\n\n[Ghi chú nâng cấp bài cũ — bổ sung tự nhiên các chủ đề & thực thể Top 5 đang thiếu: ${missingHints}]`
      : '';
    onSendOutlineToHumanizer(`${refreshHeader}${data.existingArticle.text}${noteFooter}`, data.keyword);
  };

  return (
    <div className="serp-shell">
      <section className="panel" style={{ marginBottom: 18 }}>
        {/* Sub-Mode Switcher: New Article Outline vs Content Refresh URL */}
        <div className="plag-mode-row" style={{ marginBottom: 14 }}>
          <div className="tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`tab-btn ${studioMode === 'new' ? 'active' : ''}`}
              onClick={() => setStudioMode('new')}
            >
              <Compass size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              Phân tích Đối thủ &amp; Lập Dàn Ý
            </button>
            <button
              type="button"
              className={`tab-btn ${studioMode === 'refresh' ? 'active' : ''}`}
              onClick={() => setStudioMode('refresh')}
            >
              <RefreshCw size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              Làm mới bài cũ theo URL
            </button>
          </div>

          <span className="status-tick-pill">
            {isAdmin
              ? serperConfiguredOnServer || serperApiKey.trim()
                ? '✓ Google Search Việt Nam (Serper) sẵn sàng'
                : 'Chưa gắn Serper Key — hỗ trợ dán URL đối thủ'
              : '✓ Phân tích Top Google Việt Nam sẵn sàng'}
          </span>
        </div>

        <div className="serp-top-grid">
          <div style={{ minWidth: 0 }}>
            <label htmlFor="serp-keyword-input" className="field-label">
              1. Từ khóa SEO chính muốn lên Top &amp; AI Overviews *
            </label>
            <input
              id="serp-keyword-input"
              className="text-input"
              placeholder='Ví dụ: "Vinhomes Kỳ Hòa", "căn hộ quận 10"'
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !isLoading) void handleAnalyze();
              }}
            />
          </div>

          <div style={{ minWidth: 0 }}>
            <label htmlFor="serp-intent-select" className="field-label">
              2. Góc độ nội dung mục tiêu
            </label>
            <select
              id="serp-intent-select"
              className="text-input"
              value={targetIntent}
              onChange={(e) => setTargetIntent(e.target.value)}
            >
              <option value="Tự động phát hiện theo SERP Google">Tự động phát hiện theo SERP Google</option>
              <option value="Phân tích thực địa & pháp lý dự án BĐS">Phân tích thực địa &amp; pháp lý dự án BĐS</option>
              <option value="Hướng dẫn chuyên sâu (How-to / Checklist)">Hướng dẫn chuyên sâu (How-to / Checklist)</option>
              <option value="So sánh đối chiếu 2 chiều (Ưu/Nhược & Chi phí)">So sánh đối chiếu 2 chiều (Ưu/Nhược &amp; Chi phí)</option>
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'flex-end', gap: 8 }}>
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              disabled={isLoading || isDrafting}
              onClick={() => void handleAnalyze()}
            >
              {studioMode === 'refresh' ? <RefreshCw size={16} /> : <Search size={16} />}
              {isLoading
                ? `Đang phân tích (${serpProg.percent}%)...`
                : studioMode === 'refresh'
                  ? 'Quét & Chấm điểm bài cũ'
                  : 'Phân tích Đối thủ & Lập Dàn Ý'}
            </button>
          </div>
        </div>

        {/* Upgrade #3: Content Refresh URL Input */}
        {studioMode === 'refresh' && (
          <div className="refresh-url-box">
            <label htmlFor="serp-existing-url" className="field-label">
              3. Đường dẫn URL bài viết cũ của bạn đang tụt hạng / cần kéo lại Top Google *
            </label>
            <input
              id="serp-existing-url"
              className="text-input"
              placeholder="https://webcuaban.com/bai-viet-cu-can-lam-moi"
              value={existingUrl}
              onChange={(e) => setExistingUrl(e.target.value)}
            />
            <div style={{ fontSize: 12, color: '#667080', marginTop: 6 }}>
              Bút Bot sẽ tự đọc bài cũ của bạn, so sánh độ phủ thực thể với Top 5 Google hiện tại, chấm điểm mùi AI và gợi ý đúng những đoạn cần bổ sung để kéo lại thứ hạng.
            </div>
          </div>
        )}

        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
          <label htmlFor="serp-extra-urls" className="field-label" style={{ marginBottom: 4 }}>
            URL đối thủ cụ thể muốn bóc H2/H3 bổ sung (tùy chọn — mỗi dòng 1 URL)
          </label>
          <textarea
            id="serp-extra-urls"
            className="editor-textarea"
            style={{ minHeight: 54 }}
            placeholder="Để trống để tự động quét Top 5 Google Việt Nam; hoặc dán link bài đối thủ cụ thể để ép bóc H2/H3 trực tiếp."
            value={extraUrlsText}
            onChange={(e) => setExtraUrlsText(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 10, marginTop: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 700, color: '#667080' }}>Gợi ý dùng thử nhanh:</span>
            <button
              type="button"
              className="btn btn-secondary btn-sm suggest-pill"
              onClick={() => {
                setKeyword('Vinhomes Kỳ Hòa');
                setTargetIntent('Phân tích thực địa & pháp lý dự án BĐS');
                setErrorMsg(null);
              }}
            >
              <Sparkles size={13} className="suggest-spark" /> Thử mẫu: Vinhomes Kỳ Hòa
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm suggest-pill suggest-pill-alt"
              onClick={() => {
                setKeyword('Google E-E-A-T là gì');
                setTargetIntent('Hướng dẫn chuyên sâu (How-to / Checklist)');
                setErrorMsg(null);
              }}
            >
              <Sparkles size={13} className="suggest-spark" /> Thử mẫu: Google E-E-A-T
            </button>
          </div>
        </div>
      </section>

      {errorMsg && <div className="error-box">{errorMsg}</div>}

      {isLoading ? (
        <PenBotProgress
          title={serpProg.label}
          detail={serpProg.detail}
          percent={serpProg.percent}
          startedAt={scanStartedAt ?? undefined}
          estimatedTotalSec={24}
          milestones={['Quét Top 5', 'Đọc mục lục H2/H3', 'Trích thực thể', 'Lập dàn ý']}
          activeMilestoneIdx={serpProg.stageIndex}
        />
      ) : data ? (
        <>
          {/* Upgrade #3: Content Refresh Audit Card (when user scanned their existing published URL) */}
          {data.existingArticle && (
            <section className="panel refresh-audit-card" style={{ marginBottom: 18 }}>
              <div className="panel-head">
                <div className="panel-title">
                  <RefreshCw size={17} color="#7444fd" /> Chẩn đoán Bài cũ &amp; Kế hoạch kéo lại Top Google
                </div>
                <span className="status-tick-pill">
                  Độ phủ thực thể Top 5: {data.existingArticle.entityCoveragePct}%
                </span>
              </div>

              <div className="refresh-kpi-grid">
                <div className="refresh-kpi">
                  <div className="rk-label">Văn phong bài cũ</div>
                  <div className="rk-val" style={{ color: data.existingArticle.humanScore >= 85 ? '#059669' : '#d97706' }}>
                    {data.existingArticle.humanScore}/100
                  </div>
                  <div className="rk-sub">Điểm văn phong ước tính</div>
                </div>
                <div className="refresh-kpi">
                  <div className="rk-label">Phủ thực thể Top 5</div>
                  <div className="rk-val" style={{ color: data.existingArticle.entityCoveragePct >= 70 ? '#059669' : '#dc2626' }}>
                    {data.existingArticle.entityCoveragePct}%
                  </div>
                  <div className="rk-sub">
                    Có {data.existingArticle.coveredEntities.length} · Thiếu {data.existingArticle.missingEntities.length}
                  </div>
                </div>
                <div className="refresh-kpi">
                  <div className="rk-label">Độ dài hiện tại vs Đối thủ</div>
                  <div className="rk-val">{data.existingArticle.wordCount} từ</div>
                  <div className="rk-sub">TB Top 5: ~{data.avgCompetitorWords} từ</div>
                </div>
                <div className="refresh-kpi">
                  <div className="rk-label">Cấu trúc H2 hiện có</div>
                  <div className="rk-val">{data.existingArticle.h2List.length} thẻ H2</div>
                  <div className="rk-sub">E-E-A-T: {data.existingArticle.eeatScore}/100</div>
                </div>
              </div>

              <div className="refresh-entity-split">
                <div>
                  <div className="field-label">Thực thể Top 5 bài cũ ĐANG THIẾU (cần bổ sung gấp)</div>
                  <div className="seo-chip-row">
                    {data.existingArticle.missingEntities.length ? (
                      data.existingArticle.missingEntities.map((ent, i) => (
                        <span key={i} className="seo-chip seo-bad">
                          + {ent}
                        </span>
                      ))
                    ) : (
                      <span className="status-tick-pill">✓ Bài cũ đã phủ đầy đủ thực thể Top 5!</span>
                    )}
                  </div>
                </div>
                <div>
                  <div className="field-label">Thực thể bài cũ đã phủ tốt</div>
                  <div className="seo-chip-row">
                    {data.existingArticle.coveredEntities.length ? (
                      data.existingArticle.coveredEntities.map((ent, i) => (
                        <span key={i} className="seo-chip seo-ok">
                          ✓ {ent}
                        </span>
                      ))
                    ) : (
                      <span style={{ fontSize: 12.5, color: '#667080' }}>Chưa phủ thực thể nào của Top 5.</span>
                    )}
                  </div>
                </div>
              </div>

              {data.existingArticle.refreshPlan.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div className="field-label">Kế hoạch nâng cấp bài cũ cụ thể</div>
                  <ul className="rec-list">
                    {data.existingArticle.refreshPlan.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="panel-foot" style={{ marginTop: 14 }}>
                <a
                  href={data.existingArticle.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  <ExternalLink size={13} /> Mở bài cũ ({data.existingArticle.domain})
                </a>
                <button type="button" className="btn btn-primary btn-sm" onClick={handlePushOldArticleToRefresh}>
                  <Wand2 size={14} /> Đưa bài cũ sang Làm mới &amp; Khử AI ngay
                </button>
              </div>
            </section>
          )}

          {/* Upgrade #2: Generated Full E-E-A-T Draft Progress / Result Card */}
          {isDrafting && (
            <div style={{ marginBottom: 18 }}>
              <PenBotProgress
                title={draftProg.label}
                detail={draftProg.detail}
                percent={draftProg.percent}
                startedAt={draftStartedAt ?? undefined}
                estimatedTotalSec={42}
                milestones={['Khóa dàn ý', 'Viết nháp E-E-A-T', 'Phủ thực thể', 'Chốt Meta SEO']}
                activeMilestoneIdx={draftProg.stageIndex}
              />
            </div>
          )}

          {generatedDraft && !isDrafting && (
            <section className="panel draft-result-card" style={{ marginBottom: 18 }}>
              <div className="panel-head">
                <div className="panel-title">
                  <FileText size={17} color="#10b981" /> Bài nháp chuẩn SEO &amp; E-E-A-T đã tạo từ dàn ý
                </div>
                {draftEntityStats && (
                  <span className="status-tick-pill">
                    ✓ Phủ {draftEntityStats.covered.length}/{draftEntityStats.total} thực thể Top 5 ({draftEntityStats.pct}%)
                  </span>
                )}
              </div>

              <div className="meta-preview-strip">
                <div>
                  <strong>Meta Title:</strong> {generatedDraft.metaTitle}
                </div>
                <div>
                  <strong>Slug:</strong> <code>/{generatedDraft.slug}</code>
                </div>
                <div>
                  <strong>Meta Description:</strong> {generatedDraft.metaDescription}
                </div>
              </div>

              <RichMarkdownEditor
                ariaLabel="Bài nháp chuẩn SEO tạo từ dàn ý"
                style={{ minHeight: 280 }}
                className="serp-draft-editor"
                value={generatedDraft.draft}
                onChange={(next) => setGeneratedDraft((prev) => (prev ? { ...prev, draft: next } : prev))}
                onRichPaste={(res) => {
                  const notice = formatRichPasteNotice(res);
                  if (notice) onToast(notice);
                }}
              />

              <div className="panel-foot">
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      void copyArticleRichFormat(generatedDraft.draft, { plainAsMarkdown: true }).then(({ rich }) => {
                        onToast(
                          rich
                            ? 'Đã sao chép bài nháp giữ định dạng H1/H2 (dán thẳng Word / Google Docs)!'
                            : 'Đã sao chép bài nháp Markdown!'
                        );
                      });
                    }}
                  >
                    <Copy size={13} /> Copy bài nháp (Giữ H1/H2)
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={()=>sendEditorial(true)}>Biên tập bài nháp</button>
                  {onSendDraftToPlagiarism && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => onSendDraftToPlagiarism(generatedDraft.draft)}
                    >
                      <FileSearch size={13} /> Đẩy sang Check Đạo văn
                    </button>
                  )}
                </div>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => onSendOutlineToHumanizer(generatedDraft.draft, data.keyword)}
                >
                  <Wand2 size={14} /> Đẩy bài nháp sang Viết lại tự nhiên
                </button>
              </div>
            </section>
          )}

          <div className="workspace-grid">
            {/* Left Panel: Scraped Top 5 Competitors + Real H2/H3 + Top Entities + PAA */}
            <div className="panel">
              <div className="panel-head">
                <div className="panel-title">
                  <Layers size={17} color="#7444fd" /> Cấu trúc H1/H2/H3 Top Đối thủ ({data.competitors.length} trang)
                </div>
                <span className="meta-pill">TB đối thủ: ~{data.avgCompetitorWords} từ</span>
              </div>

              {data.warningNote && (
                <div className="plag-warn-box">
                  <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{data.warningNote}</span>
                </div>
              )}

              <div style={{ fontSize: 12.5, color: '#64748b', marginBottom: 12 }}>
                {isAdmin ? (
                  <>
                    Nguồn quét (Admin): <strong>{data.serpProvider}</strong> · Model: <strong>{data.modelUsed}</strong>
                  </>
                ) : (
                  <>
                    Đã phân tích trực tiếp <strong>Top {data.competitors.length} bài viết nổi bật trên Google Việt Nam</strong>
                  </>
                )}
              </div>

              {data.topEntities && data.topEntities.length > 0 && (
                <div style={{ marginBottom: 14 }}>
                  <div className="field-label">
                    Thực thể &amp; Thuật ngữ Top 5 Google cần phủ tự nhiên ({data.topEntities.length})
                  </div>
                  <div className="seo-chip-row" style={{ marginBottom: 0 }}>
                    {data.topEntities.map((ent, idx) => (
                      <span key={idx} className="seo-chip seo-ok">
                        {ent}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {data.competitors.length === 0 ? (
                <div className="empty-box">
                  Chưa quét được bài đối thủ HTML trực tiếp — dàn ý bên phải được tổng hợp theo chuẩn SERP Google Việt Nam.
                </div>
              ) : (
                <div className="serp-comp-list">
                  {data.competitors.map((comp) => {
                    const isOpen = expandedComp === comp.position;
                    return (
                      <div key={comp.url} className={`serp-comp-card ${isOpen ? 'active' : ''}`}>
                        <div className="plag-src-top">
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div className="plag-src-title">
                              #{comp.position} · {comp.title}
                            </div>
                            <div className="plag-src-meta">
                              <span>{comp.domain}</span> ·{' '}
                              <span>{comp.wordCount > 0 ? `${comp.wordCount} từ` : 'Snippet'}</span> ·{' '}
                              <span>{comp.h2List.length} H2</span> · <span>{comp.h3List.length} H3</span>
                              {comp.hasTable && ' · Có Bảng'}
                              {comp.hasFaq && ' · Có FAQ'}
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => setExpandedComp(isOpen ? null : comp.position)}
                            >
                              {isOpen ? 'Thu gọn' : 'Xem H2/H3'}
                            </button>
                            <a
                              href={comp.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="btn btn-secondary btn-sm"
                              aria-label={`Mở bài đối thủ ${comp.domain}`}
                            >
                              <ExternalLink size={12} />
                            </a>
                          </div>
                        </div>

                        {isOpen && (
                          <div style={{ marginTop: 10, paddingTop: 10, borderTop: '1px solid var(--border)', fontSize: 12.5 }}>
                            {comp.h1 && (
                              <div style={{ marginBottom: 6 }}>
                                <strong>H1:</strong> {comp.h1}
                              </div>
                            )}
                            {comp.h2List.length > 0 ? (
                              <div>
                                <strong>Các mục H2 đối thủ đang phủ:</strong>
                                <ul className="rec-list" style={{ marginTop: 4 }}>
                                  {comp.h2List.map((h2, idx) => (
                                    <li key={idx}>{h2}</li>
                                  ))}
                                </ul>
                              </div>
                            ) : (
                              <div style={{ color: '#64748b', fontStyle: 'italic' }}>
                                Snippet Google: “{comp.snippet}”
                              </div>
                            )}
                            {comp.h3List.length > 0 && (
                              <div style={{ marginTop: 8 }}>
                                <strong>H3 nổi bật:</strong>{' '}
                                <span style={{ color: '#475569' }}>{comp.h3List.slice(0, 8).join(' · ')}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {data.peopleAlsoAsk.length > 0 && (
                <div style={{ marginTop: 14 }}>
                  <div className="field-label">Câu hỏi thực tế người dùng tìm trên Google</div>
                  <ul className="rec-list">
                    {data.peopleAlsoAsk.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            {/* Right Panel: Content Gaps + Query Fan-Out + Full Outline + 1-Click Draft */}
            <div className="panel">
              <div className="panel-head">
                <div className="panel-title">
                  <Target size={17} color="#10b981" /> Khoảng trống Nội dung &amp; Dàn ý SEO
                </div>
                <span className="meta-pill">Mục tiêu: ~{data.analysis.targetWordCount} từ</span>
              </div>

              <div className="serp-intent-box">
                <div style={{ fontSize: 12, fontWeight: 800, color: '#5e2ce8', marginBottom: 4 }}>
                  Ý ĐỊNH TÌM KIẾM CỦA NGƯỜI ĐỌC
                </div>
                <div style={{ fontSize: 14, color: '#282c32', lineHeight: 1.7 }}>{data.analysis.searchIntent}</div>
                {data.analysis.answerFirstSummary && (
                  <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #d8d4fe' }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: '#047857', marginBottom: 4 }}>
                      GỢI Ý ĐOẠN MỞ BÀI TRẢ LỜI TRỰC DIỆN
                    </div>
                    <div style={{ fontSize: 14, color: '#282c32', lineHeight: 1.75 }}>
                      {data.analysis.answerFirstSummary}
                    </div>
                  </div>
                )}
              </div>

              <div style={{ marginTop: 14 }}>
                <div className="field-label">
                  <Compass size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                  Khoảng trống Nội dung — Top 5 đối thủ đang bỏ sót ({data.analysis.contentGaps.length})
                </div>
                <ul className="rec-list">
                  {data.analysis.contentGaps.map((gap, i) => (
                    <li key={i}>{gap}</li>
                  ))}
                </ul>
              </div>

              <div style={{ marginTop: 14 }}>
                <div className="field-label">
                  <ListTree size={13} style={{ verticalAlign: '-2px', marginRight: 5 }} />
                  Các câu hỏi mở rộng người đọc hay tìm thêm
                </div>
                <div className="seo-chip-row">
                  {data.analysis.queryFanOut.map((q, i) => (
                    <span key={i} className="seo-chip seo-warn">
                      {q}
                    </span>
                  ))}
                </div>
              </div>

              {data.analysis.eeatProofChecklist.length > 0 && (
                <div style={{ marginTop: 10 }}>
                  <div className="field-label">
                    <CheckCircle2 size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} />
                    Bằng chứng E-E-A-T cần đưa vào bài để vượt đối thủ
                  </div>
                  <ul className="rec-list">
                    {data.analysis.eeatProofChecklist.map((item, i) => (
                      <li key={i}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div style={{ marginTop: 14 }}>
                <label htmlFor="serp-outline-md" className="field-label">
                  Dàn ý chi tiết chuẩn SEO &amp; E-E-A-T (Markdown — có thể chỉnh sửa)
                </label>
                <RichMarkdownEditor
                  id="serp-outline-md"
                  ariaLabel="Dàn ý SEO dạng Markdown"
                  style={{ minHeight: 240 }}
                  value={data.analysis.outlineMarkdown}
                  onChange={(next) =>
                    setData((prev) =>
                      prev ? { ...prev, analysis: { ...prev.analysis, outlineMarkdown: next } } : prev
                    )
                  }
                  onRichPaste={(res) => {
                    const notice = formatRichPasteNotice(res);
                    if (notice) onToast(notice);
                  }}
                />
              </div>

              <div className="panel-foot">
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      void copyArticleRichFormat(data.analysis.outlineMarkdown, { plainAsMarkdown: true }).then(({ rich }) => {
                        onToast(
                          rich
                            ? 'Đã sao chép dàn ý giữ định dạng H1/H2 (dán thẳng Word / Google Docs)!'
                            : 'Đã sao chép dàn ý Markdown!'
                        );
                      });
                    }}
                  >
                    <Copy size={13} /> Copy Dàn ý (Giữ H1/H2)
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={()=>sendEditorial(false)}>Biên tập dàn ý</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleExportBrief()}>
                    {allowExportBrief ? <Download size={13} /> : <Lock size={13} />} Tải Brief (.docx)
                  </button>
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => onSendOutlineToHumanizer(data.analysis.outlineMarkdown, data.keyword)}
                  >
                    <Wand2 size={13} /> Đẩy dàn ý sang Viết lại
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={isDrafting}
                    onClick={() => void handleGenerateDraft()}
                  >
                    <Sparkles size={14} /> {isDrafting ? 'Đang viết bài...' : 'Tạo bài nháp chuẩn SEO'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        <section className="panel">
          <PenBotGuide
            headline={
              studioMode === 'refresh'
                ? 'Dán URL bài cũ & từ khóa để Bút Bot tìm điểm kéo lại Top!'
                : 'Nhập từ khóa để Bút Bot phân tích Top Google & lập dàn ý ngay!'
            }
            tip={
              studioMode === 'refresh'
                ? 'Bút Bot sẽ so sánh bài viết đã đăng của bạn với Top 5 Google hiện tại, chấm % phủ thực thể và gợi ý chính xác phần cần bổ sung.'
                : 'Bạn có thể chọn 1 gợi ý dùng thử ở trên hoặc gõ từ khóa SEO của bạn rồi bấm “Phân tích Đối thủ & Lập Dàn Ý”.'
            }
          />
        </section>
      )}
    </div>
  );
}
