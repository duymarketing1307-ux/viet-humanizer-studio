import { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Copy, Download, Eye, FileCheck2, ShieldCheck } from 'lucide-react';
import { fetchSharedReport, type SharedReportData } from '../engine/authClient';
import { exportArticleOnlyToDocx } from '../engine/docFiles';
import { copyArticleRichFormat } from '../engine/richFormat';
import FormattedArticle from './FormattedArticle';

interface PublicReportViewProps {
  slug: string;
  onExitToStudio: () => void;
  onToast: (msg: string, tone?: 'success' | 'error' | 'warning' | 'info') => void;
}

export default function PublicReportView({ slug, onExitToStudio, onToast }: PublicReportViewProps) {
  const [report, setReport] = useState<SharedReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exportingWord, setExportingWord] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    fetchSharedReport(slug)
      .then((r) => {
        if (active) setReport(r);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Không tải được báo cáo duyệt bài.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [slug]);

  const handleCopyGoogleDocs = async () => {
    if (!report) return;
    try {
      const { rich } = await copyArticleRichFormat(report.articleText, { fallbackH1: report.title });
      onToast(
        rich
          ? 'Đã sao chép định dạng Google Docs / Word (giữ nguyên H1, H2, H3, in đậm, bảng) — chỉ cần Ctrl+V!'
          : 'Đã sao chép toàn bộ bài viết!',
        'success'
      );
    } catch {
      onToast('Không thể sao chép tự động. Hãy chọn văn bản và bấm Ctrl+C.', 'error');
    }
  };

  const handleDownloadWord = async () => {
    if (!report) return;
    setExportingWord(true);
    try {
      const fname = await exportArticleOnlyToDocx({
        title: report.title,
        articleText: report.articleText,
        includeTitleAsH1IfMissing: true,
      });
      onToast(`Đã xuất file Word giữ nguyên định dạng H1/H2: ${fname}`, 'success');
    } catch {
      onToast('Không thể xuất file Word lúc này.', 'error');
    } finally {
      setExportingWord(false);
    }
  };

  if (loading) {
    return (
      <div className="app-shell">
        <section className="panel" style={{ textAlign: 'center', padding: '48px 20px' }}>
          <div style={{ fontSize: 16, fontWeight: 700, color: '#282c32' }}>Đang tải báo cáo duyệt bài...</div>
        </section>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="app-shell">
        <section className="panel" style={{ textAlign: 'center', padding: '44px 20px' }}>
          <div className="error-box" style={{ maxWidth: 520, margin: '0 auto 16px' }}>
            {error || 'Không tìm thấy báo cáo.'}
          </div>
          <button type="button" className="btn btn-primary" onClick={onExitToStudio}>
            <ArrowLeft size={15} /> Quay lại Viet Humanizer Studio
          </button>
        </section>
      </div>
    );
  }

  const gaugeColor = report.humanScore >= 92 ? '#10B981' : report.humanScore >= 78 ? '#F59E0B' : '#EF4444';
  const arcTotal = 282.74;
  const arcFill = Number(((arcTotal * report.humanScore) / 100).toFixed(2));
  const scoreCls = report.humanScore >= 92 ? 'ff-ok' : report.humanScore >= 78 ? 'ff-warn' : 'ff-bad';
  const axisEntries = [
    { key: 'quetextFactDirectness', label: '1. Trực diện & Số liệu', sub: 'Đi thẳng ý chính, rõ dữ kiện', wide: false },
    { key: 'gptzeroBurstinessRhythm', label: '2. Nhịp câu & Phân đoạn', sub: 'Câu ngắn dài linh hoạt, dễ đọc', wide: false },
    { key: 'turnitinAntiEchoEntropy', label: '3. Tự nhiên & Chống lặp', sub: 'Từ ngữ đa dạng, không lặp ý', wide: false },
    { key: 'googleEeatTrust', label: '4. Độ tin cậy E-E-A-T', sub: 'Trải nghiệm thật & nguồn rõ ràng', wide: false },
    { key: 'googleSeoAiSearch', label: '5. Cấu trúc chuẩn SEO Google', sub: 'Bố cục tiêu đề H1–H3 & dễ trích dẫn', wide: true },
  ];

  return (
    <div className="app-shell" data-clarity-mask="true">
      <header className="topbar anim-up">
        <div className="topbar-primary">
          <div className="topbar-main-row">
            <div className="brand">
              <img src="/favicon.svg" alt={report.brandName} />
              <div>
                <div className="brand-title">{report.brandName}</div>
                <div className="brand-sub">Báo cáo Kiểm định &amp; Bàn giao Bài viết Chuẩn SEO</div>
              </div>
            </div>
            <div className="topbar-auth-slot">
              <button type="button" className="btn btn-secondary btn-sm" onClick={onExitToStudio}>
                <ArrowLeft size={14} /> Mở công cụ Viet Humanizer
              </button>
            </div>
          </div>
        </div>
      </header>

      <section className="panel anim-up" style={{ marginBottom: 20 }}>
        <div className="panel-head">
          <div>
            <h1 style={{ margin: 0, fontSize: 'clamp(20px, 2.4vw, 28px)' }}>{report.title}</h1>
            <div style={{ fontSize: 13, color: '#667080', marginTop: 4, display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <span>Ngày bàn giao: {new Date(report.createdAt).toLocaleDateString('vi-VN')}</span>
              <span>
                <Eye size={13} style={{ verticalAlign: '-2px', marginRight: 4 }} /> {report.views} lượt xem
              </span>
            </div>
          </div>
          <span className="status-tick-pill">
            <ShieldCheck size={14} /> Đã chấm điểm theo 5 tiêu chí nội dung
          </span>
        </div>

        <div className="score-hero">
          <div className="gauge-box">
            <svg className="gauge-svg" viewBox="0 0 220 125">
              <path d="M 20 110 A 90 90 0 0 1 200 110" fill="none" stroke="#e2e8f0" strokeWidth="18" strokeLinecap="round" />
              <path
                d="M 20 110 A 90 90 0 0 1 200 110"
                fill="none"
                stroke={gaugeColor}
                strokeWidth="18"
                strokeLinecap="round"
                strokeDasharray={`${arcFill} ${arcTotal}`}
              />
              <text x="110" y="74" textAnchor="middle" fontSize="12" fontWeight="700" fill="#475569">
                Điểm văn phong
              </text>
              <text x="110" y="106" textAnchor="middle" fontSize="30" fontWeight="800" fill="#0f172a">
                {report.humanScore}/100
              </text>
            </svg>
          </div>

          <div className="score-summary">
            <div className={`ff-badge ${scoreCls}`}>
              <CheckCircle2 size={15} /> Điểm ước tính theo 5 tiêu chí
            </div>
            {report.plagiarismSummary && (
              <div className="status-tick-pill" style={{ width: 'fit-content' }}>
                ✓ Độc bản (Unique): {report.plagiarismSummary.uniquePct}% · Trùng lặp: {report.plagiarismSummary.overallPlagiarismPct}%
              </div>
            )}
            <div style={{ fontSize: 13.5, color: '#475569', marginTop: 4 }}>
              Điểm do Viet Humanizer tự chấm theo 5 tiêu chí riêng, không phải kết quả của GPTZero hay Turnitin.
            </div>
          </div>
        </div>

        <div className="axes-grid" style={{ marginTop: 14 }}>
          {axisEntries.map((ax) => {
            const val = Number(report.axes?.[ax.key] ?? report.humanScore);
            const col = val >= 88 ? '#10B981' : val >= 75 ? '#F59E0B' : '#EF4444';
            return (
              <div key={ax.key} className={`axis-card ${ax.wide ? 'axis-card-wide' : ''}`}>
                <div className="ax-top">
                  <div>
                    <div className="ax-name">{ax.label}</div>
                    <div className="ax-sub">{ax.sub}</div>
                  </div>
                  <div className="ax-val" style={{ color: col }}>
                    {val}
                  </div>
                </div>
                <div className="ax-track">
                  <div className="ax-fill" style={{ width: `${val}%`, background: col }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="panel anim-up">
        <div className="panel-head">
          <div className="panel-title">
            <FileCheck2 size={17} color="#10b981" /> Toàn văn bài viết bàn giao duyệt đăng
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => void handleCopyGoogleDocs()}>
              <Copy size={13} /> Copy dán Google Docs / Word
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              disabled={exportingWord}
              onClick={() => void handleDownloadWord()}
            >
              <Download size={13} /> {exportingWord ? 'Đang tạo .docx...' : 'Tải Word (.docx)'}
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => {
                void navigator.clipboard.writeText(report.articleText);
                onToast('Đã sao chép toàn văn Markdown!', 'success');
              }}
            >
              <Copy size={13} /> Copy Markdown
            </button>
          </div>
        </div>

        <div className="public-article-box">
          <FormattedArticle markdown={report.articleText} renderH1AsTitleDiv />
        </div>
      </section>
    </div>
  );
}
