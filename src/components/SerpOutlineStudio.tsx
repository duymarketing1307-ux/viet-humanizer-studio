import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Copy,
  Download,
  ExternalLink,
  Layers,
  ListTree,
  Lock,
  Search,
  Sparkles,
  Target,
  Wand2,
} from 'lucide-react';
import { exportSerpBriefToDocx } from '../engine/docFiles';
import type { AuthUserProfile } from '../engine/plans';
import { PenBotGuide, PenBotProgress, useSimulatedProgress, type ProgressStage } from './PenBotMascot';

const SERP_SCAN_STAGES: ProgressStage[] = [
  { atPct: 12, label: 'Đang tìm Top 5 bài nổi bật trên Google...', detail: 'Bút Bot đang thu thập danh sách bài viết đứng đầu theo từ khóa của bạn.' },
  { atPct: 38, label: 'Đang đọc cấu trúc H1/H2/H3 đối thủ...', detail: 'Phân tích độ dài, hệ thống đề mục và các phần đối thủ đang triển khai.' },
  { atPct: 68, label: 'Đang tìm khoảng trống nội dung & câu hỏi mở rộng...', detail: 'Chỉ ra những ý quan trọng đối thủ bỏ sót để bài của bạn nổi bật hơn.' },
  { atPct: 88, label: 'Đang hoàn thiện dàn ý chuẩn SEO...', detail: 'Hoàn tất gợi ý đoạn mở bài trực diện và dàn ý chi tiết.' },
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

export interface SerpOutlineResponse {
  keyword: string;
  serpProvider: string;
  modelUsed: string;
  avgCompetitorWords: number;
  competitors: CompetitorItem[];
  peopleAlsoAsk: string[];
  relatedSearches: string[];
  warningNote?: string;
  analysis: {
    searchIntent: string;
    targetWordCount: number;
    answerFirstSummary: string;
    contentGaps: string[];
    queryFanOut: string[];
    eeatProofChecklist: string[];
    outlineMarkdown: string;
  };
}

interface SerpOutlineStudioProps {
  model: string;
  customGeminiKey?: string;
  serperApiKey?: string;
  serperConfiguredOnServer?: boolean;
  isAdmin?: boolean;
  user?: AuthUserProfile | null;
  saasAuthEnabled?: boolean;
  onRequireAuth?: (reason: string) => void;
  onRequireUpgrade?: (reason: string) => void;
  onQuotaUsed?: () => void;
  onSendOutlineToHumanizer: (outlineMarkdown: string, keyword: string) => void;
  onToast: (msg: string) => void;
}

export default function SerpOutlineStudio({
  model,
  customGeminiKey = '',
  serperApiKey = '',
  serperConfiguredOnServer = false,
  isAdmin = false,
  user = null,
  saasAuthEnabled = false,
  onRequireAuth,
  onRequireUpgrade,
  onQuotaUsed,
  onSendOutlineToHumanizer,
  onToast,
}: SerpOutlineStudioProps) {
  const allowExportBrief = !saasAuthEnabled || Boolean(user?.limits.allowExportDocxPdf);
  const [keyword, setKeyword] = useState('');
  const [targetIntent, setTargetIntent] = useState('Tự động phát hiện theo SERP Google');
  const [extraUrlsText, setExtraUrlsText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const serpProg = useSimulatedProgress(isLoading, SERP_SCAN_STAGES, 480);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [data, setData] = useState<SerpOutlineResponse | null>(null);
  const [expandedComp, setExpandedComp] = useState<number | null>(1);

  const handleAnalyze = async () => {
    const kw = keyword.trim();
    if (kw.length < 2) {
      setErrorMsg('Vui lòng nhập từ khóa SEO chính (ví dụ: "Vinhomes Kỳ Hòa" hoặc "đầu tư chung cư quận 10").');
      return;
    }
    if (saasAuthEnabled && !user && !(customGeminiKey.trim() && serperApiKey.trim())) {
      onRequireAuth?.(
        'Đăng nhập hoặc tạo tài khoản miễn phí (tặng ngay 7 ngày Pro với 5 lượt Phân tích Top 5 Google & Dàn ý Query Fan-Out!) để quét đối thủ Google Việt Nam.'
      );
      return;
    }
    setErrorMsg(null);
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
          model,
        }),
      });
      const json = (await res.json()) as SerpOutlineResponse & { error?: string; code?: string };
      if (!res.ok) {
        if (json.code === 'AUTH_REQUIRED') onRequireAuth?.(json.error || 'Vui lòng đăng nhập.');
        else if (json.code === 'QUOTA_EXCEEDED' || json.code === 'UPGRADE_REQUIRED')
          onRequireUpgrade?.(json.error || 'Bạn đã dùng hết hạn mức SERP trong tháng.');
        throw new Error(json.error || `Lỗi máy chủ phân tích SERP (HTTP ${res.status})`);
      }
      setData(json);
      setExpandedComp(1);
      onQuotaUsed?.();
      onToast(
        `Đã phân tích ${json.competitors.length} đối thủ Top Google & tạo ${json.analysis.queryFanOut.length} câu hỏi Query Fan-Out!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể hoàn tất phân tích đối thủ.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExportBrief = async () => {
    if (!data) return;
    if (!allowExportBrief) {
      const msg = 'Xuất Content Brief ra tệp Word (.docx) là tính năng của gói Dùng thử Pro 7 ngày / Pro / Premium.';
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

  return (
    <div className="serp-shell">
      <section className="panel" style={{ marginBottom: 18 }}>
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
              disabled={isLoading}
              onClick={() => void handleAnalyze()}
            >
              <Search size={16} />
              {isLoading ? `Đang phân tích (${serpProg.percent}%)...` : 'Phân tích Đối thủ & Lập Dàn Ý'}
            </button>
          </div>
        </div>

        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <label htmlFor="serp-extra-urls" className="field-label" style={{ marginBottom: 4 }}>
              URL đối thủ cụ thể muốn bóc H2/H3 bổ sung (tùy chọn — mỗi dòng 1 URL)
            </label>
            <span className="status-tick-pill">
              {isAdmin
                ? serperConfiguredOnServer || serperApiKey.trim()
                  ? '✓ Google Search Việt Nam (Serper) sẵn sàng'
                  : 'Chưa gắn Serper Key — hỗ trợ dán URL đối thủ'
                : '✓ Hệ thống phân tích Top Google Việt Nam sẵn sàng'}
            </span>
          </div>
          <textarea
            id="serp-extra-urls"
            className="editor-textarea"
            style={{ minHeight: 58 }}
            placeholder="Để trống để tự động quét Top 5 Google Việt Nam; hoặc dán link bài đối thủ cụ thể (ví dụ https://vnexpress.net/...) để ép bóc H2/H3 trực tiếp."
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
          etaText="Dự kiến ~10–20 giây"
          milestones={['Quét Top 5', 'Đọc mục lục H2/H3', 'Tìm điểm thiếu', 'Lập dàn ý']}
          activeMilestoneIdx={serpProg.stageIndex}
        />
      ) : data ? (
        <div className="workspace-grid">
          {/* Left Panel: Scraped Top 5 Competitors + Real H2/H3 + PAA */}
          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                <Layers size={17} color="#5b46f6" /> Cấu trúc H1/H2/H3 Top Đối thủ ({data.competitors.length} trang)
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

            {data.competitors.length === 0 ? (
              <div className="empty-box">
                Chưa quét được bài đối thủ HTML trực tiếp — dàn ý bên phải được tổng hợp theo chuẩn SERP Google Việt Nam &amp; Query Fan-Out.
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
                            <span>{comp.wordCount > 0 ? `${comp.wordCount} từ` : 'Chặn bot / Snippet'}</span> ·{' '}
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
                <div className="field-label">People Also Ask (Câu hỏi thật trên Google Việt Nam)</div>
                <ul className="rec-list">
                  {data.peopleAlsoAsk.map((q, i) => (
                    <li key={i}>{q}</li>
                  ))}
                </ul>
              </div>
            )}

            {data.relatedSearches.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <div className="field-label">Tìm kiếm liên quan (Related Searches)</div>
                <div className="seo-chip-row" style={{ marginBottom: 0 }}>
                  {data.relatedSearches.map((rel, i) => (
                    <span key={i} className="seo-chip seo-ok">
                      {rel}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Content Gaps + Query Fan-Out + Full Outline + Export */}
          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">
                <Target size={17} color="#10b981" /> Khoảng trống Nội dung &amp; Gợi ý Dàn ý SEO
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
              <textarea
                id="serp-outline-md"
                aria-label="Dàn ý SEO Query Fan-Out dạng Markdown"
                className="editor-textarea"
                style={{ minHeight: 260 }}
                value={data.analysis.outlineMarkdown}
                onChange={(e) =>
                  setData((prev) =>
                    prev ? { ...prev, analysis: { ...prev.analysis, outlineMarkdown: e.target.value } } : prev
                  )
                }
              />
            </div>

            <div className="panel-foot">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    void navigator.clipboard.writeText(data.analysis.outlineMarkdown);
                    onToast('Đã sao chép dàn ý Markdown!');
                  }}
                >
                  <Copy size={13} /> Copy Dàn ý
                </button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handleExportBrief()}>
                  {allowExportBrief ? <Download size={13} /> : <Lock size={13} />} Tải Brief (.docx)
                </button>
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onSendOutlineToHumanizer(data.analysis.outlineMarkdown, data.keyword)}
              >
                <Wand2 size={14} /> Đưa Dàn ý sang Tab Khử AI / Viết bài
              </button>
            </div>
          </div>
        </div>
      ) : (
        <section className="panel">
          <PenBotGuide
            headline="Nhập từ khóa để Bút Bot phân tích Top Google ngay!"
            tip="Bạn có thể chọn 1 gợi ý dùng thử ở trên hoặc gõ từ khóa SEO của bạn rồi bấm “Phân tích Đối thủ & Lập Dàn Ý”."
          />
        </section>
      )}
    </div>
  );
}
