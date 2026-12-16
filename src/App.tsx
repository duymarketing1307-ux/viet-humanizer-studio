import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  FileSearch,
  FileText,
  Gauge,
  RefreshCw,
  ScanSearch,
  Settings,
  ShieldCheck,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { analyzeText, tokenizeWords, type AuditReport } from './engine/analyzer';
import { VOICE_PROFILES, type VoiceProfileId } from './engine/dictionaries';
import {
  runHumanizerPipeline,
  type AiProvider,
  type DiscoveredModel,
  type ModelsResponse,
  type PipelineProgress,
  type PipelineResult,
  type ServerStatus,
} from './engine/humanizerClient';
import { SAMPLE_DEMO_TEXT } from './data/sampleText';
import PlagiarismChecker from './components/PlagiarismChecker';

const STORAGE_KEY = 'viet_humanizer_settings_v3_1';

interface SavedSettings {
  provider: AiProvider;
  model: string;
  customApiKey: string;
  serperApiKey?: string;
  runCriticPass: boolean;
  userSelectedModel?: boolean;
}

const DEFAULT_SETTINGS: SavedSettings = {
  provider: 'gemini',
  model: 'gemini-4-hydrogen',
  customApiKey: '',
  serperApiKey: '',
  runCriticPass: true,
  userSelectedModel: false,
};

function loadSettings(): SavedSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<SavedSettings>) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export default function App() {
  const [activeAppTab, setActiveAppTab] = useState<'humanizer' | 'plagiarism'>(() =>
    typeof window !== 'undefined' && window.location.hash === '#plagiarism' ? 'plagiarism' : 'humanizer'
  );
  const [plagiarismSeedText, setPlagiarismSeedText] = useState<string>('');
  const [plagiarismSeedKey, setPlagiarismSeedKey] = useState<number>(0);

  const switchAppTab = (next: 'humanizer' | 'plagiarism') => {
    setActiveAppTab(next);
    if (typeof window !== 'undefined') {
      const targetHash = next === 'plagiarism' ? '#plagiarism' : '#humanizer';
      if (window.location.hash !== targetHash) {
        window.history.pushState({ tab: next }, '', targetHash);
      }
    }
  };

  useEffect(() => {
    const syncFromUrl = () => {
      setActiveAppTab(window.location.hash === '#plagiarism' ? 'plagiarism' : 'humanizer');
    };
    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener('popstate', syncFromUrl);
    return () => {
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener('popstate', syncFromUrl);
    };
  }, []);

  const [sourceText, setSourceText] = useState<string>('');
  const [keywordsInput, setKeywordsInput] = useState<string>('');
  const [voiceId, setVoiceId] = useState<VoiceProfileId>('bds-thuc-dia');

  const [settings, setSettings] = useState<SavedSettings>(loadSettings);
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState<boolean>(true);
  const [geminiModels, setGeminiModels] = useState<DiscoveredModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const settingsBtnRef = useRef<HTMLButtonElement | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<PipelineProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [result, setResult] = useState<PipelineResult | null>(null);
  const [editedOutput, setEditedOutput] = useState<string>('');
  const [manualAudit, setManualAudit] = useState<AuditReport | null>(null);
  const [activeRightTab, setActiveRightTab] = useState<'output' | 'factsheet'>('output');
  const [toast, setToast] = useState<string | null>(null);

  const fetchLiveGeminiModels = async (customKey?: string, autoSelectBest = false) => {
    setModelsLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (customKey && customKey.trim()) headers['X-Custom-Api-Key'] = customKey.trim();
      const res = await fetch('/api/models', { headers });
      if (!res.ok) return;
      const data = (await res.json()) as ModelsResponse;
      if (data.models?.length) {
        setGeminiModels(data.models);
        if (autoSelectBest && data.recommendedModel) {
          setSettings((prev) => {
            if (prev.provider !== 'gemini') return prev;
            if (prev.userSelectedModel && data.models.some((m) => m.id === prev.model)) return prev;
            return { ...prev, model: data.recommendedModel };
          });
        } else if (!autoSelectBest) {
          showToast(`Đã quét được ${data.models.length} model Gemini từ API Key!`);
        }
      } else if (!autoSelectBest && data.error) {
        showToast(`Không quét được model: ${data.error}`);
      }
    } catch {
      // ignore offline
    } finally {
      setModelsLoading(false);
    }
  };

  useEffect(() => {
    fetch('/api/status')
      .then((r) => (r.ok ? (r.json() as Promise<ServerStatus>) : null))
      .then((data) => {
        if (!data) return;
        setServerStatus(data);
        if (data.providers.gemini || settings.customApiKey.trim()) {
          void fetchLiveGeminiModels(settings.customApiKey, true);
        }
      })
      .catch(() => {
        // Ignore when running pure vite dev without wrangler pages dev
      })
      .finally(() => {
        setStatusLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2400);
  };

  const keywordsList = useMemo(
    () =>
      keywordsInput
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    [keywordsInput]
  );

  const sourceWordCount = useMemo(() => tokenizeWords(sourceText).length, [sourceText]);
  const liveSourceAudit = useMemo(
    () => (sourceWordCount >= 10 ? analyzeText(sourceText, undefined, keywordsList) : null),
    [sourceText, sourceWordCount, keywordsList]
  );

  const activeAudit = manualAudit || result?.afterAudit || liveSourceAudit;
  const activeBefore = result?.beforeAudit || null;

  const hasValidKeyReady = Boolean(
    settings.customApiKey.trim() ||
      (serverStatus?.serverKeyConfigured && serverStatus.providers[settings.provider])
  );

  const closeSettingsModal = () => {
    setShowSettings(false);
    window.setTimeout(() => settingsBtnRef.current?.focus(), 0);
  };

  const handleSaveSettings = (next: SavedSettings) => {
    setSettings(next);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    closeSettingsModal();
    showToast('Đã lưu cấu hình AI!');
  };

  const handleLoadSample = () => {
    const wc = tokenizeWords(SAMPLE_DEMO_TEXT).length;
    setSourceText(SAMPLE_DEMO_TEXT);
    setKeywordsInput('Vinhomes Kỳ Hòa');
    setResult(null);
    setManualAudit(null);
    setEditedOutput('');
    setErrorMsg(null);
    showToast(`Đã nạp bài mẫu BĐS (${wc} từ) để thử nghiệm!`);
  };

  const handleAuditOnly = () => {
    const target = editedOutput.trim() ? editedOutput : sourceText;
    if (!target.trim()) {
      setErrorMsg('Vui lòng dán nội dung vào ô bên trái trước khi kiểm tra 5 trục.');
      return;
    }
    setErrorMsg(null);
    const report = analyzeText(target, editedOutput.trim() ? sourceText : undefined, keywordsList);
    setManualAudit(report);
    showToast(
      `Đã chấm xong 5 trục: ${report.humanScore}/100 · E-E-A-T ${report.axes.googleEeatTrust} · Báo oan ${report.falseFlagRiskPct}%`
    );
  };

  const handleHumanize = async () => {
    if (sourceWordCount < 15) {
      setErrorMsg('Nội dung đầu vào quá ngắn (cần tối thiểu ~15 từ).');
      return;
    }
    setErrorMsg(null);
    setIsRunning(true);
    setManualAudit(null);
    setActiveRightTab('output');

    try {
      const res = await runHumanizerPipeline({
        sourceText,
        voiceId,
        keywords: keywordsList,
        config: {
          provider: settings.provider,
          model: settings.model,
          customApiKey: settings.customApiKey,
        },
        runCriticPass: settings.runCriticPass,
        onProgress: setProgress,
      });
      setResult(res);
      setEditedOutput(res.finalText);
      showToast(`Hoàn tất! Điểm tự nhiên ${res.afterAudit.humanScore}/100 · Báo oan ${res.afterAudit.falseFlagRiskPct}%`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Có lỗi xảy ra khi xử lý bài viết.';
      setErrorMsg(msg);
      if (/401|403|429|chưa cấu hình|api key/i.test(msg)) {
        setShowSettings(true);
      }
    } finally {
      setIsRunning(false);
    }
  };

  const copyText = (markdown: boolean) => {
    const raw = editedOutput || sourceText;
    if (!raw.trim()) return;
    let out = raw;
    if (!markdown) {
      out = raw
        .replace(/\r\n/g, '\n')
        .split('\n')
        .map((ln) => ln.trim().replace(/^#{1,6}\s+/, '').replace(/\*\*/g, '').replace(/__/g, ''))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    }
    navigator.clipboard.writeText(out).then(() => {
      showToast(markdown ? 'Đã sao chép bài đầy đủ (Markdown)!' : 'Đã sao chép văn bản thuần (Plain Text)!');
    });
  };

  const displayScore = activeAudit?.humanScore ?? 0;
  const displayFf = activeAudit?.falseFlagRiskPct ?? 0;
  const arcTotal = 282.74;
  const arcFill = Number(((arcTotal * displayScore) / 100).toFixed(2));
  const gaugeColor = displayScore >= 92 ? '#10B981' : displayScore >= 78 ? '#F59E0B' : '#EF4444';
  const ffClass = displayFf <= 12 ? 'ff-ok' : displayFf <= 25 ? 'ff-warn' : 'ff-bad';

  return (
    <div className="app-shell">
      {/* Top Navbar */}
      <header className="topbar">
        <div className="brand">
          <img src="/favicon.svg" alt="Viet Humanizer Studio" />
          <div>
            <div className="brand-title">
              Viet Humanizer Studio <span className="ver-pill">v4.2 · 0% AI · E-E-A-T · Đạo Văn</span>
            </div>
            <div className="brand-sub">
              Khử mùi AI 5 trục chuẩn Google E-E-A-T + Kiểm tra Đạo văn DeepSearch™ &amp; ColorGrade™
            </div>
          </div>
        </div>

        <div className="topbar-actions">
          <div className="status-chip" title="Trạng thái kết nối AI API & định tuyến vùng Mỹ">
            <span
              className={`status-dot ${
                hasValidKeyReady ? 'dot-green' : statusLoading ? 'dot-slate' : 'dot-amber'
              }`}
            />
            {settings.customApiKey.trim()
              ? `Key cá nhân · ${settings.model}`
              : serverStatus?.serverKeyConfigured
                ? `${serverStatus.usRelayActive ? 'US Relay · ' : ''}${settings.model}`
                : statusLoading
                  ? 'Đang kiểm tra kết nối...'
                  : 'Chưa cấu hình API Key'}
          </div>
          <button ref={settingsBtnRef} className="btn btn-secondary btn-sm" onClick={() => setShowSettings(true)}>
            <Settings size={15} /> Cài đặt AI
          </button>
        </div>
      </header>

      {/* Hero + Primary Mode Switcher */}
      <section className="hero">
        <h1>
          {activeAppTab === 'humanizer' ? (
            <>
              Tự nhiên hóa <span className="hero-highlight">0% AI &amp; Chuẩn SEO Google E-E-A-T</span>
            </>
          ) : (
            <>
              Kiểm tra Đạo văn <span className="hero-highlight">DeepSearch™ &amp; ColorGrade™</span>
            </>
          )}
        </h1>
        <p>
          {activeAppTab === 'humanizer'
            ? 'Bóc tách Fact-Sheet & Query Fan-Out → Viết mới cách ly Answer-First → Tự kiểm định 5 trục cục bộ (Quetext · GPTZero · Turnitin · Google E-E-A-T · AI Overviews) → Phản biện độc lập bằng AI Critic.'
            : 'Phát hiện chính xác cả sao chép nguyên văn (Exact Match) lẫn viết lại gần giống (Fuzzy Paraphrase) trên Web & nguồn đối thủ — hỗ trợ Fetch URL, loại trừ URL miễn phí và trích dẫn APA.'}
        </p>

        <div className="main-mode-switcher" role="tablist" aria-label="Chế độ công cụ">
          <button
            type="button"
            role="tab"
            aria-selected={activeAppTab === 'humanizer'}
            className={`mode-switch-btn ${activeAppTab === 'humanizer' ? 'active' : ''}`}
            onClick={() => switchAppTab('humanizer')}
          >
            <Wand2 size={15} /> Khử AI &amp; Chuẩn SEO E-E-A-T (5 Trục)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeAppTab === 'plagiarism'}
            className={`mode-switch-btn ${activeAppTab === 'plagiarism' ? 'active' : ''}`}
            onClick={() => switchAppTab('plagiarism')}
          >
            <FileSearch size={15} /> Check Đạo Văn (DeepSearch™)
          </button>
        </div>
      </section>

      <div style={{ display: activeAppTab === 'plagiarism' ? 'block' : 'none' }} aria-hidden={activeAppTab !== 'plagiarism'}>
        <PlagiarismChecker
          initialText={plagiarismSeedText}
          seedVersion={plagiarismSeedKey}
          customGeminiKey={settings.customApiKey}
          serperApiKey={settings.serperApiKey || ''}
          onSendToHumanizer={(txt) => {
            setSourceText(txt);
            setResult(null);
            setManualAudit(null);
            setEditedOutput('');
            switchAppTab('humanizer');
            showToast('Đã chuyển văn bản sang tab Khử AI để viết lại 0% đạo văn & 0% AI!');
          }}
          onToast={showToast}
        />
      </div>

      <div style={{ display: activeAppTab === 'humanizer' ? 'block' : 'none' }} aria-hidden={activeAppTab !== 'humanizer'}>

      {/* Controls Bar */}
      <section className="controls-card">
        <div>
          <span className="field-label">1. Chọn giọng văn người thật (Voice Profile)</span>
          <div className="voice-pills">
            {VOICE_PROFILES.map((vp) => (
              <button
                key={vp.id}
                type="button"
                className={`voice-btn ${voiceId === vp.id ? 'active' : ''}`}
                onClick={() => setVoiceId(vp.id)}
                title={vp.description}
              >
                <div className="v-name">{vp.name}</div>
                <div className="v-tag">{vp.tagline}</div>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="field-label" htmlFor="kwInput">
            2. Từ khóa SEO bắt buộc giữ (phân cách bằng dấu phẩy)
          </label>
          <input
            id="kwInput"
            className="text-input"
            placeholder="Ví dụ: Vinhomes Kỳ Hòa, đường 3 Tháng 2"
            value={keywordsInput}
            onChange={(e) => setKeywordsInput(e.target.value)}
          />
        </div>

        <div className="action-group">
          <button type="button" className="btn btn-secondary" onClick={handleAuditOnly} disabled={isRunning}>
            <ScanSearch size={16} /> Chấm điểm 5 trục
          </button>
          <button type="button" className="btn btn-primary" onClick={handleHumanize} disabled={isRunning}>
            <Wand2 size={16} /> {isRunning ? 'Đang xử lý 5 pha...' : 'Humanize 0% AI'}
          </button>
        </div>
      </section>

      {errorMsg && <div className="error-box">{errorMsg}</div>}

      {isRunning && progress && (
        <div className="progress-banner">
          <div className="prog-head">
            <span>{progress.label}</span>
            <span>{progress.percent}%</span>
          </div>
          <div className="prog-detail">{progress.detail}</div>
          <div className="prog-track">
            <div className="prog-fill" style={{ width: `${progress.percent}%` }} />
          </div>
        </div>
      )}

      {/* Main 2-Column Workspace */}
      <div className="workspace-grid">
        {/* Left: Input Editor */}
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title">
              <FileText size={17} color="#5b46f6" /> Bản nháp AI gốc (ChatGPT / Gemini)
            </div>
            <span className="meta-pill">{sourceWordCount} từ</span>
          </div>

          <textarea
            id="humanizer-source-textarea"
            aria-label="Bản nháp AI gốc cần tự nhiên hóa"
            className="editor-textarea"
            placeholder="Dán bài viết từ ChatGPT hoặc Gemini vào đây...&#10;&#10;Hoặc bấm 'Dùng bài mẫu' ở góc dưới để chạy thử ngay quy trình 6 pha."
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
          />

          <div className="panel-foot">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleLoadSample}>
                <Sparkles size={14} /> Dùng bài mẫu BĐS
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSourceText('');
                  setResult(null);
                  setEditedOutput('');
                  setManualAudit(null);
                }}
              >
                Xóa trắng
              </button>
              {sourceWordCount >= 8 && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setPlagiarismSeedText(sourceText);
                    setPlagiarismSeedKey((k) => k + 1);
                    switchAppTab('plagiarism');
                    showToast('Đã chuyển bản nháp sang tab Check Đạo Văn DeepSearch™!');
                  }}
                >
                  <FileSearch size={14} /> Check Đạo Văn
                </button>
              )}
            </div>
            {liveSourceAudit && !result && (
              <span className="meta-pill">
                Điểm gốc: {liveSourceAudit.humanScore}/100 · {liveSourceAudit.summary.clicheCount} cụm AI
              </span>
            )}
          </div>
        </div>

        {/* Right: Output + Live 4-Axis Gauge */}
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title">
              <ShieldCheck size={17} color="#10b981" /> Kết quả &amp; Kiểm định 5 trục cục bộ (v4.0)
            </div>
            {result && (
              <span className="meta-pill">
                {result.passesUsed} vòng tinh chỉnh · {result.criticVerdict}
              </span>
            )}
          </div>

          {activeAudit ? (
            <>
              <div className="score-hero">
                <div className="gauge-box">
                  <svg className="gauge-svg" viewBox="0 0 220 125">
                    <path
                      d="M 20 110 A 90 90 0 0 1 200 110"
                      fill="none"
                      stroke="#e2e8f0"
                      strokeWidth="18"
                      strokeLinecap="round"
                    />
                    <path
                      d="M 20 110 A 90 90 0 0 1 200 110"
                      fill="none"
                      stroke={gaugeColor}
                      strokeWidth="18"
                      strokeLinecap="round"
                      strokeDasharray={`${arcFill} ${arcTotal}`}
                    />
                    <text x="110" y="75" textAnchor="middle" fontSize="12.5" fontWeight="700" fill="#475569">
                      Độ tự nhiên
                    </text>
                    <text x="110" y="106" textAnchor="middle" fontSize="30" fontWeight="800" fill="#0f172a">
                      {displayScore}%
                    </text>
                  </svg>
                </div>

                <div className="score-summary">
                  <div className={`ff-badge ${ffClass}`}>
                    <Gauge size={15} /> Nguy cơ bị báo oan AI: {displayFf}% (mục tiêu ≤ 12%)
                  </div>
                  {activeBefore && (
                    <div style={{ fontSize: 12.5, color: '#475569' }}>
                      Cải thiện từ <strong>{activeBefore.humanScore}/100</strong> (Báo oan{' '}
                      {activeBefore.falseFlagRiskPct}%) →{' '}
                      <strong style={{ color: '#10b981' }}>{displayScore}/100</strong> (Báo oan {displayFf}%)
                    </div>
                  )}
                  <div style={{ fontSize: 12, color: '#64748b' }}>
                    {activeAudit.overallStatus === 'PASS' ? (
                      <span style={{ color: '#059669', fontWeight: 700 }}>
                        ✓ ĐẠT CHUẨN XUẤT BẢN v4.0 (0% AI · Chuẩn Google E-E-A-T &amp; AI Overviews)
                      </span>
                    ) : (
                      <span style={{ color: '#b45309', fontWeight: 600 }}>
                        Còn {activeAudit.gateFailures.length} mục chưa đạt ngưỡng xanh (xem chi tiết bên dưới).
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="axes-grid">
                {[
                  { name: '1. Trực diện & Dữ kiện', sub: 'Chuẩn Quetext (Zero-AI)', val: activeAudit.axes.quetextFactDirectness, wide: false },
                  { name: '2. Nhịp câu & Đoạn đa tầng', sub: 'Chuẩn GPTZero (Zero-AI)', val: activeAudit.axes.gptzeroBurstinessRhythm, wide: false },
                  { name: '3. Chống Lặp & Entropy', sub: 'Chuẩn Turnitin (Zero-AI)', val: activeAudit.axes.turnitinAntiEchoEntropy, wide: false },
                  {
                    name: '4. Tín hiệu Người thật E-E-A-T',
                    sub: `Google Raters (E1=${activeAudit.eeatBreakdown.experience} · E2=${activeAudit.eeatBreakdown.expertise} · A=${activeAudit.eeatBreakdown.authoritativeness} · T=${activeAudit.eeatBreakdown.trustworthiness})`,
                    val: activeAudit.axes.googleEeatTrust,
                    wide: false,
                  },
                  {
                    name: '5. Cấu trúc SEO & AI Overviews',
                    sub: `Answer-First: ${activeAudit.seoAiSearch.answerFirstPassed ? 'ĐẠT' : 'Chưa đạt'} · H1=${activeAudit.seoAiSearch.h1Count} / H2=${activeAudit.seoAiSearch.h2Count} · Trích dẫn RAG ${activeAudit.seoAiSearch.citableParaRatioPct}%`,
                    val: activeAudit.axes.googleSeoAiSearch,
                    wide: true,
                  },
                ].map((ax) => {
                  const col = ax.val >= 88 ? '#10B981' : ax.val >= 75 ? '#F59E0B' : '#EF4444';
                  return (
                    <div key={ax.name} className={`axis-card ${ax.wide ? 'axis-card-wide' : ''}`}>
                      <div className="ax-top">
                        <div>
                          <div className="ax-name">{ax.name}</div>
                          <div className="ax-sub">{ax.sub}</div>
                        </div>
                        <div className="ax-val" style={{ color: col }}>
                          {ax.val}
                        </div>
                      </div>
                      <div className="ax-track">
                        <div className="ax-fill" style={{ width: `${ax.val}%`, background: col }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          ) : (
            <div style={{ padding: '18px 12px', color: '#64748b', fontSize: 13.5, background: '#f8fafc', borderRadius: 12, marginBottom: 12 }}>
              Dán bài viết bên trái rồi bấm <strong>“Humanize 0% AI”</strong> (hoặc bấm <strong>“Chấm điểm 5 trục”</strong> để kiểm tra miễn phí 0% AI + Google E-E-A-T ngay tức thì).
            </div>
          )}

          {result && (
            <div style={{ marginTop: 14 }}>
              <div className="tabs">
                <button
                  type="button"
                  className={`tab-btn ${activeRightTab === 'output' ? 'active' : ''}`}
                  onClick={() => setActiveRightTab('output')}
                >
                  Bài viết hoàn chỉnh ({tokenizeWords(editedOutput).length} từ)
                </button>
                <button
                  type="button"
                  className={`tab-btn ${activeRightTab === 'factsheet' ? 'active' : ''}`}
                  onClick={() => setActiveRightTab('factsheet')}
                >
                  Fact-Sheet đã khóa
                </button>
              </div>

              <textarea
                id="humanizer-output-textarea"
                aria-label={activeRightTab === 'output' ? 'Bài viết hoàn chỉnh sau tự nhiên hóa' : 'Fact-Sheet đã khóa'}
                className="editor-textarea"
                style={{ minHeight: 270 }}
                value={activeRightTab === 'output' ? editedOutput : result.factSheet}
                readOnly={activeRightTab === 'factsheet'}
                onChange={(e) => {
                  if (activeRightTab === 'output') setEditedOutput(e.target.value);
                }}
              />

              <div className="panel-foot">
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => copyText(true)}>
                    <Copy size={14} /> Copy bài đầy đủ (Markdown)
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => copyText(false)}>
                    <CheckCircle2 size={14} /> Copy văn bản thuần (Plain Text)
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setPlagiarismSeedText(editedOutput || sourceText);
                      setPlagiarismSeedKey((k) => k + 1);
                      switchAppTab('plagiarism');
                      showToast('Đã chuyển bài viết hoàn chỉnh sang tab Check Đạo Văn!');
                    }}
                  >
                    <FileSearch size={14} /> Check Đạo Văn bài này
                  </button>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAuditOnly}>
                  <ScanSearch size={14} /> Đo lại sau khi tự sửa
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Deep Diagnostics Section */}
      {activeAudit && (
        <section className="diag-section">
          {/* NEW v4.0 Panel: Google E-E-A-T 4-Pillar + AI Overviews & Who-How-Why */}
          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">Chẩn đoán Google E-E-A-T &amp; Tối ưu AI Overviews (Search Central)</div>
              <span className="meta-pill">
                E-E-A-T {activeAudit.axes.googleEeatTrust}/100 · SEO AI Search {activeAudit.axes.googleSeoAiSearch}/100
              </span>
            </div>

            <div className="eeat-grid">
              {[
                {
                  letter: 'E1',
                  title: 'Experience (Trải nghiệm)',
                  val: activeAudit.eeatBreakdown.experience,
                  sub: `${activeAudit.eeatBreakdown.experienceSignals} mỏ neo thực địa / quan sát thật`,
                },
                {
                  letter: 'E2',
                  title: 'Expertise (Chuyên môn)',
                  val: activeAudit.eeatBreakdown.expertise,
                  sub: `${activeAudit.summary.concreteSentenceRatioPct}% câu dữ kiện · MATTR ${activeAudit.lexical.mattr40}`,
                },
                {
                  letter: 'A',
                  title: 'Authoritativeness (Thẩm quyền)',
                  val: activeAudit.eeatBreakdown.authoritativeness,
                  sub: `${activeAudit.eeatBreakdown.authoritySignals} dẫn nguồn rõ · ${activeAudit.eeatBreakdown.vagueAttributionCount} nguồn mơ hồ`,
                },
                {
                  letter: 'T',
                  title: 'Trustworthiness (Độ tin cậy)',
                  val: activeAudit.eeatBreakdown.trustworthiness,
                  sub: `${activeAudit.eeatBreakdown.trustNuanceSignals} ranh giới 2 chiều · ${activeAudit.eeatBreakdown.ymylHypeCount} hype YMYL`,
                },
              ].map((item) => {
                const col = item.val >= 85 ? '#10B981' : item.val >= 70 ? '#F59E0B' : '#EF4444';
                return (
                  <div key={item.letter} className="eeat-card">
                    <div className="eeat-head">
                      <span className="eeat-letter">{item.letter}</span>
                      <span className="eeat-score" style={{ color: col }}>
                        {item.val}
                      </span>
                    </div>
                    <div className="eeat-title">{item.title}</div>
                    <div className="eeat-sub">{item.sub}</div>
                    <div className="ax-track">
                      <div className="ax-fill" style={{ width: `${item.val}%`, background: col }} />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="seo-chip-row">
              <span className={`seo-chip ${activeAudit.seoAiSearch.answerFirstPassed ? 'seo-ok' : 'seo-warn'}`}>
                {activeAudit.seoAiSearch.answerFirstPassed ? '✓' : '!'} Mở bài Answer-First:{' '}
                {activeAudit.seoAiSearch.answerFirstPassed
                  ? 'Trực diện'
                  : activeAudit.seoAiSearch.hasFluffOpening
                    ? 'Đang vòng vo câu giờ'
                    : 'Thiếu dữ kiện đầu bài'}
              </span>
              <span
                className={`seo-chip ${
                  activeAudit.seoAiSearch.h1Count === 1 && !activeAudit.seoAiSearch.skippedHeadingLevel
                    ? 'seo-ok'
                    : 'seo-warn'
                }`}
              >
                Heading: H1={activeAudit.seoAiSearch.h1Count} · H2={activeAudit.seoAiSearch.h2Count} · H3=
                {activeAudit.seoAiSearch.h3Count}
              </span>
              <span
                className={`seo-chip ${
                  activeAudit.seoAiSearch.keywordStuffing || activeAudit.seoAiSearch.missingKeywords.length > 0
                    ? 'seo-bad'
                    : 'seo-ok'
                }`}
              >
                {activeAudit.seoAiSearch.keywordStuffing
                  ? `✗ Nhồi từ khóa (>3.2%): ${activeAudit.seoAiSearch.stuffedKeywords.join(', ')}`
                  : activeAudit.seoAiSearch.missingKeywords.length > 0
                    ? `✗ Thiếu từ khóa: ${activeAudit.seoAiSearch.missingKeywords.join(', ')}`
                    : '✓ Mật độ từ khóa tự nhiên'}
              </span>
              <span
                className={`seo-chip ${
                  activeAudit.seoAiSearch.citableParaRatioPct >= 80 && activeAudit.seoAiSearch.wallOfTextCount === 0
                    ? 'seo-ok'
                    : 'seo-warn'
                }`}
              >
                AI Overviews (RAG): {activeAudit.seoAiSearch.citableParaRatioPct}% đoạn dễ trích dẫn ·{' '}
                {activeAudit.seoAiSearch.wallOfTextCount} tường chữ
              </span>
              <span
                className={`seo-chip ${
                  activeAudit.eeatBreakdown.vagueAttributionCount === 0 && activeAudit.eeatBreakdown.ymylHypeCount === 0
                    ? 'seo-ok'
                    : 'seo-bad'
                }`}
              >
                {activeAudit.eeatBreakdown.vagueAttributionCount} nguồn mơ hồ · {activeAudit.eeatBreakdown.ymylHypeCount}{' '}
                clickbait YMYL
              </span>
            </div>

            {activeAudit.seoRecommendations.length > 0 && (
              <div>
                <div className="field-label">Khuyến nghị tối ưu SEO Google &amp; Hậu kiểm Who–How–Why</div>
                <ul className="rec-list">
                  {activeAudit.seoRecommendations.map((rec, i) => (
                    <li key={i}>{rec}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">Bản đồ Điểm yếu Cửa sổ Trượt &amp; Chỉ số Chuyên sâu</div>
              <span className="meta-pill">
                CV câu {activeAudit.burstiness.cv} · CV đoạn {activeAudit.burstiness.paragraphCv} · Entropy mở câu{' '}
                {activeAudit.lexical.openerCategoryEntropy}
              </span>
            </div>

            <div className="kpi-row" style={{ marginBottom: 14 }}>
              <div className="kpi-box">
                <div className="kpi-label">Câu có dữ kiện thật</div>
                <div className="kpi-val">{activeAudit.summary.concreteSentenceRatioPct}%</div>
                <div className="kpi-note">
                  Ngoặc kép: {activeAudit.summary.quotedPhraseCount} · Ngoặc đơn: {activeAudit.summary.parenAsideCount}
                </div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Lỗi AI &amp; Thắt nơ / Lặp ý</div>
                <div className="kpi-val">
                  {activeAudit.summary.clicheCount} AI · {activeAudit.summary.bowtieWrapupCount} thắt nơ ·{' '}
                  {activeAudit.summary.echoPairCount} echo
                </div>
                <div className="kpi-note">
                  Danh từ đệm: {activeAudit.summary.abstractPaddingCount} · Hỏi tu từ:{' '}
                  {activeAudit.summary.rhetoricalQuestionCount}
                </div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Bảo toàn Số liệu &amp; SEO</div>
                <div className="kpi-val">
                  {activeAudit.comparison ? `${activeAudit.comparison.factRetentionPct}%` : '100%'}
                </div>
                <div className="kpi-note">
                  Google Hygiene: {activeAudit.seoHygiene.passed ? '0 ký tự ẩn / 0 homoglyph' : 'CẢNH BÁO'}
                </div>
              </div>
              <div className="kpi-box">
                <div className="kpi-label">Độc lập cấu trúc (3-gram)</div>
                <div className="kpi-val">
                  {activeAudit.comparison ? `${activeAudit.comparison.trigramOverlapPct}%` : '—'}
                </div>
                <div className="kpi-note">
                  Nhịp đoạn: {activeAudit.burstiness.paragraphSentMin}–{activeAudit.burstiness.paragraphSentMax} câu/đoạn
                </div>
              </div>
            </div>

            {activeAudit.windows.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div className="field-label">Heatmap vùng trượt (6 câu/vùng)</div>
                <div className="win-grid">
                  {activeAudit.windows.map((w) => {
                    const cls =
                      w.status === 'GREEN' ? 'win-green' : w.status === 'AMBER' ? 'win-amber' : 'win-red';
                    return (
                      <div
                        key={w.range}
                        className={`win-chip ${cls}`}
                        title={w.reasons.join('; ') || 'Vùng sạch 0% điểm yếu'}
                      >
                        <div style={{ fontWeight: 700 }}>{w.range}</div>
                        <div style={{ fontSize: 11 }}>
                          Rủi ro {w.riskPct}% · CV {w.cv}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {activeAudit.burstiness.paragraphSentCounts.length > 0 && (
              <div style={{ marginBottom: 14 }}>
                <div className="field-label">Phân bố độ dài đoạn văn đa tầng</div>
                <div className="para-strip">
                  {activeAudit.burstiness.paragraphSentCounts.map((c, idx) => (
                    <span key={idx} className={`p-pill p-${Math.min(c, 6)}`}>
                      Đ{idx + 1}: {c} câu
                    </span>
                  ))}
                </div>
              </div>
            )}

            {activeAudit.burstiness.sentenceLengths.length > 0 && (
              <div>
                <div className="field-label">Biểu đồ nhịp độ dài câu (từ/câu)</div>
                <div className="chart-bars">
                  {activeAudit.burstiness.sentenceLengths.map((len, idx) => {
                    const maxL = Math.max(...activeAudit.burstiness.sentenceLengths, 30);
                    const pct = Math.max(10, Math.round((len / maxL) * 100));
                    return (
                      <div key={idx} className="bar-col" title={`Câu #${idx + 1}: ${len} từ`}>
                        <div className="bar-rect" style={{ height: `${pct}%` }}>
                          {len}
                        </div>
                        <div className="bar-num">{idx + 1}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="panel">
            <div className="panel-head">
              <div className="panel-title">Kiểm tra từng câu ({activeAudit.sentences.length} câu)</div>
              <span className="meta-pill">
                HIGH: {activeAudit.summary.highRiskSentences} · MEDIUM: {activeAudit.summary.mediumRiskSentences}
              </span>
            </div>
            <div className="sent-list">
              {activeAudit.sentences.map((s) => {
                const cls =
                  s.riskLevel === 'LOW' ? 'sent-low' : s.riskLevel === 'MEDIUM' ? 'sent-med' : 'sent-high';
                return (
                  <div key={s.index} className={`sent-item ${cls}`}>
                    <div className="sent-meta">
                      <span>Câu #{s.index}</span>
                      <span>Đoạn {s.paragraph}</span>
                      <span>{s.wordCount} từ</span>
                      <span>{s.openerCat}</span>
                      <span>{s.riskLevel}</span>
                    </div>
                    <div>{s.text}</div>
                    {s.flags.length > 0 && <div className="sent-flag">{s.flags.join(' · ')}</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
      </div>

      {/* Settings Modal (Hybrid API Key + Live Model Discovery) */}
      {showSettings && (
        <SettingsModal
          initial={settings}
          serverStatus={serverStatus}
          geminiModels={geminiModels}
          modelsLoading={modelsLoading}
          onRefreshModels={(key) => void fetchLiveGeminiModels(key, false)}
          onClose={closeSettingsModal}
          onSave={handleSaveSettings}
        />
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function SettingsModal({
  initial,
  serverStatus,
  geminiModels,
  modelsLoading,
  onRefreshModels,
  onClose,
  onSave,
}: {
  initial: SavedSettings;
  serverStatus: ServerStatus | null;
  geminiModels: DiscoveredModel[];
  modelsLoading: boolean;
  onRefreshModels: (customKey?: string) => void;
  onClose: () => void;
  onSave: (next: SavedSettings) => void;
}) {
  const [draft, setDraft] = useState<SavedSettings>(initial);
  const [customModelMode, setCustomModelMode] = useState<boolean>(
    draft.provider !== 'gemini' || (geminiModels.length > 0 && !geminiModels.some((m) => m.id === draft.model))
  );
  const dialogRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    dialogRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'Tab' && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), select:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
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
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleProviderChange = (provider: AiProvider) => {
    const fallbackModel =
      provider === 'gemini'
        ? geminiModels[0]?.id || serverStatus?.defaultModels?.gemini || 'gemini-3.5-flash-lite'
        : serverStatus?.defaultModels?.[provider] ||
          (provider === 'openai' ? 'gpt-4o-mini' : 'google/gemini-3.5-flash-lite');
    setCustomModelMode(provider !== 'gemini' || geminiModels.length === 0);
    setDraft((d) => ({ ...d, provider, model: fallbackModel, userSelectedModel: true }));
  };

  const tierLabel = (t: DiscoveredModel['tierHint']) =>
    t === 'recommended'
      ? '★ Khuyên dùng (Free tier)'
      : t === 'pro'
        ? 'Flagship / Pro (Cần Billing AI Studio)'
        : t === 'fast'
          ? 'Nhanh / Nhẹ (Free tier)'
          : '';

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-head">
          <h3 id="settings-modal-title">Cài đặt Nguồn AI (Hybrid · US Relay)</h3>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            aria-label="Đóng cài đặt AI"
            onClick={onClose}
          >
            <X size={15} />
          </button>
        </div>

        <div className="form-stack">
          <div>
            <label className="field-label" htmlFor="ai-provider-select">
              Nhà cung cấp AI
            </label>
            <select
              id="ai-provider-select"
              className="text-input"
              value={draft.provider}
              onChange={(e) => handleProviderChange(e.target.value as AiProvider)}
            >
              <option value="gemini">
                Google Gemini {serverStatus?.providers.gemini ? '(Đã có Server Key · US Relay)' : '(Cần nhập Key)'}
              </option>
              <option value="openrouter">
                OpenRouter {serverStatus?.providers.openrouter ? '(Đã có Server Key)' : ''}
              </option>
              <option value="openai">
                OpenAI {serverStatus?.providers.openai ? '(Đã có Server Key)' : ''}
              </option>
            </select>
          </div>

          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
              <label className="field-label" htmlFor="ai-model-control" style={{ marginBottom: 0 }}>
                Model AI {draft.provider === 'gemini' && geminiModels.length > 0 ? `(${geminiModels.length} model từ API Key)` : ''}
              </label>
              {draft.provider === 'gemini' && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '3px 9px', fontSize: 11.5 }}
                  onClick={() => onRefreshModels(draft.customApiKey)}
                  disabled={modelsLoading}
                >
                  <RefreshCw size={12} /> {modelsLoading ? 'Đang quét...' : 'Quét model mới'}
                </button>
              )}
            </div>

            {draft.provider === 'gemini' && geminiModels.length > 0 && !customModelMode ? (
              <select
                id="ai-model-control"
                className="text-input"
                value={draft.model}
                onChange={(e) => {
                  if (e.target.value === '__CUSTOM__') {
                    setCustomModelMode(true);
                  } else {
                    setDraft({ ...draft, model: e.target.value, userSelectedModel: true });
                  }
                }}
              >
                {!geminiModels.some((m) => m.id === draft.model) && (
                  <option value={draft.model}>{draft.model} (Đang chọn)</option>
                )}
                {geminiModels.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.displayName} ({m.id}) {tierLabel(m.tierHint) ? `— ${tierLabel(m.tierHint)}` : ''}
                  </option>
                ))}
                <option value="__CUSTOM__">✎ Tự nhập tên model khác...</option>
              </select>
            ) : (
              <div style={{ display: 'flex', gap: 6 }}>
                <input
                  id="ai-model-control"
                  className="text-input"
                  value={draft.model}
                  onChange={(e) => setDraft({ ...draft, model: e.target.value, userSelectedModel: true })}
                  placeholder="Ví dụ: gemini-4-hydrogen, gemini-3.8-flash..."
                />
                {draft.provider === 'gemini' && geminiModels.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setCustomModelMode(false)}
                  >
                    Danh sách
                  </button>
                )}
              </div>
            )}
            <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 5 }}>
              Lưu ý: Gói thuê bao Gemini Pro trên web khác với Billing API Key trên Google AI Studio. Các model gắn
              nhãn Pro/Carbon/Neon cần bật Billing trả phí; các dòng Flash/Hydrogen dùng được trên Free tier.
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="ai-custom-key-input">
              API Key cá nhân (tùy chọn — để trống sẽ dùng Server Key của team)
            </label>
            <input
              id="ai-custom-key-input"
              type="password"
              className="text-input"
              value={draft.customApiKey}
              onChange={(e) => setDraft({ ...draft, customApiKey: e.target.value })}
              placeholder="AIza... hoặc sk-... (chỉ lưu trong trình duyệt của bạn)"
            />
          </div>

          <div>
            <label className="field-label" htmlFor="serper-key-input">
              Serper.dev Google Search Key (tùy chọn cho Check Đạo Văn — 2.500 lượt Google miễn phí)
            </label>
            <input
              id="serper-key-input"
              type="password"
              className="text-input"
              value={draft.serperApiKey || ''}
              onChange={(e) => setDraft({ ...draft, serperApiKey: e.target.value })}
              placeholder="Để trống sẽ tự dùng Google Search Grounding + Wikipedia (chỉ lưu trong trình duyệt)"
            />
          </div>

          <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 13, cursor: 'pointer', lineHeight: 1.45 }}>
            <input
              type="checkbox"
              style={{ marginTop: 3 }}
              checked={draft.runCriticPass}
              onChange={(e) => setDraft({ ...draft, runCriticPass: e.target.checked })}
            />
            <span>
              Bật vòng phản biện độc lập <strong>AI Critic</strong> (tăng độ hoàn hảo cho bài ≥ 220 từ)
            </span>
          </label>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Đóng
            </button>
            <button type="button" className="btn btn-primary" onClick={() => onSave(draft)}>
              Lưu cấu hình
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
