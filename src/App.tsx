import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { FactCheck } from './components/FactCheck';
import {
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  Copy,
  Crown,
  Download,
  FileDown,
  FileSearch,
  FileText,
  FileUp,
  Gauge,
  Gift,
  Globe,
  Link2,
  Lock,
  Printer,
  RefreshCw,
  ScanSearch,
  Settings,
  Share2,
  Shield,
  ShieldCheck,
  Sparkles,
  User,
  Wand2,
  X,
} from 'lucide-react';
import { analyzeText, tokenizeWords, type AuditReport } from './engine/analyzer';
import { VOICE_PROFILES, type VoiceProfileId } from './engine/dictionaries';
import {
  ApiGateError,
  fixSingleSentence,
  runHumanizerPipeline,
  type AiProvider,
  type DiscoveredModel,
  type ModelsResponse,
  type PipelineProgress,
  type PipelineResult,
  type ServerStatus,
} from './engine/humanizerClient';
import { createSharedReport, fetchCurrentUser, logoutAccount } from './engine/authClient';
import { initThirdPartyAnalytics, trackFunnelEvent } from './engine/analytics';
import { initialHandoff } from './engine/handoff';
import { ADMIN_UNLIMITED_LIMITS, PLAN_CATALOG, type AuthUserProfile, type PlanLimits } from './engine/plans';
import {
  exportArticleOnlyToDocx,
  exportReportToDocx,
  exportScorecardPdf,
  importDocumentFile,
} from './engine/docFiles';
import { copyArticleRichFormat, formatRichPasteNotice } from './engine/richFormat';
import {
  clearArticleHistory,
  deleteBrandVoice,
  deleteHistoryItem,
  deriveArticleTitle,
  loadArticleHistory,
  loadAutosaveDraft,
  loadBrandVoices,
  pushArticleHistory,
  saveAutosaveDraft,
  saveBrandVoices,
  upsertBrandVoice,
  type ArticleHistoryItem,
  type BrandVoiceProfile,
} from './engine/studioStorage';
import type { PlagiarismReport } from './engine/plagiarism';
import { SAMPLE_DEMO_TEXT } from './data/sampleText';
import { SHOWCASE } from './data/showcase';
import PlagiarismChecker from './components/PlagiarismChecker';
import BrandVoiceModal from './components/BrandVoiceModal';
import HistoryModal from './components/HistoryModal';
import SerpOutlineStudio from './components/SerpOutlineStudio';
import AuthModal from './components/AuthModal';
import PricingModal from './components/PricingModal';
import AccountModal from './components/AccountModal';
import PublishKitModal from './components/PublishKitModal';
import PublicReportView from './components/PublicReportView';
import ToastNotice, { inferToastTone, type ToastItem, type ToastTone } from './components/ToastNotice';
import RichMarkdownEditor from './components/RichMarkdownEditor';
import {
  estimateHumanizeSeconds,
  PenBotGuide,
  PenBotProgress,
  useSimulatedProgress,
  type ProgressStage,
} from './components/PenBotMascot';
import { creditsFor, PARTS_AT_ONCE, WORDS_PER_CREDIT } from './engine/longArticle';

import type { Article, Seed } from './editorial/model';
import type { Transfer } from './editorial/Workspace';

const AI_FIX_SENT_STAGES: ProgressStage[] = [
  { atPct: 15, label: 'Bút Bot đang phân tích lỗi câu này...', detail: 'Nhận diện cấu trúc sáo rỗng, lặp ý và khóa chặt số liệu gốc.' },
  { atPct: 48, label: 'Đang viết lại tự nhiên như người thật...', detail: 'Điều chỉnh nhịp câu mượt mà đúng giọng văn bạn đang chọn.' },
  { atPct: 82, label: 'Đang ghép vào bài & chấm lại điểm 5 trục...', detail: 'Tự động cập nhật điểm văn phong cho toàn bài.' },
];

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

type MainTabId = 'humanizer' | 'plagiarism' | 'serp' | 'editorial';

function parseTabFromHash(): MainTabId {
  if (typeof window === 'undefined') return 'humanizer';
  if (window.location.hash === '#plagiarism') return 'plagiarism';
  if (window.location.hash === '#editorial') return 'editorial';
  if (window.location.hash === '#serp') return 'serp';
  return 'humanizer';
}

function parseReportSlugFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const m = window.location.hash.match(/^#report=([a-zA-Z0-9_-]{4,40})$/);
  return m ? m[1] : null;
}

export default function App() {
  const [publicReportSlug, setPublicReportSlug] = useState<string | null>(parseReportSlugFromHash);
  const [activeAppTab, setActiveAppTab] = useState<MainTabId>(parseTabFromHash);
  const [plagiarismSeedText, setPlagiarismSeedText] = useState<string>('');
  const [plagiarismSeedKey, setPlagiarismSeedKey] = useState<number>(0);
  const [editorTransfer,setEditorTransfer] = useState<Transfer|null>(null);
  const [serpSeed,setSerpSeed] = useState<{id:string;keyword:string}>();
  const [publishFrom,setPublishFrom] = useState<Article|null>(null);
  const [sessionState, setSessionState] = useState<'checking' | 'ready' | 'unavailable'>('checking');
  const sessionRequest = useRef<AbortController | null>(null);
  const [studioModule, setStudioModule] = useState<typeof import('./editorial/Workspace')>();
  const [studioLoadFailed, setStudioLoadFailed] = useState(false);
  const Workspace = studioModule?.default;
  useEffect(() => {
    if (activeAppTab !== 'editorial' || studioModule) return;
    let active = true;
    setStudioLoadFailed(false);
    import('./editorial/Workspace').then(
      module => { if (active) setStudioModule(module); },
      () => { if (active) setStudioLoadFailed(true); },
    );
    return () => { active = false; };
  }, [activeAppTab, studioModule]);
  const [plagEvidence,setPlagEvidence] = useState<{text:string;report:PlagiarismReport}|null>(null);
  const editorOrigin = useRef<{id:string;keyword:string;user:string}|null>(null);
  const guestTransfer = useRef<Seed|null>(null);
  function sendToEditor(seed:Seed) {
    const origin=editorOrigin.current;
    setEditorTransfer({id:crypto.randomUUID(),seed,target:origin?.keyword===seed.keyword&&origin?.user===(currentUser?.id||'guest')?origin?.id:undefined});
    switchAppTab('editorial');
  }
  const [capturedRefCode, setCapturedRefCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      const refParam = new URLSearchParams(window.location.search).get('ref') || '';
      const clean = refParam.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
      if (clean.length >= 5) {
        sessionStorage.setItem('vh_ref_code', clean);
        return clean;
      }
      return sessionStorage.getItem('vh_ref_code') || '';
    } catch {
      return '';
    }
  });

  const switchAppTab = (next: MainTabId) => {
    setPublicReportSlug(null);
    setActiveAppTab(next);
    if (typeof window !== 'undefined') {
      const targetHash = '#' + next;
      if (window.location.hash !== targetHash) {
        window.history.pushState({ tab: next }, '', targetHash);
      }
    }
  };

  useEffect(() => {
    const syncFromUrl = () => {
      setPublicReportSlug(parseReportSlugFromHash());
      setActiveAppTab(parseTabFromHash());
    };
    window.addEventListener('hashchange', syncFromUrl);
    window.addEventListener('popstate', syncFromUrl);
    return () => {
      window.removeEventListener('hashchange', syncFromUrl);
      window.removeEventListener('popstate', syncFromUrl);
    };
  }, []);

  const initialAutosave = useMemo(() => loadAutosaveDraft(), []);
  const [sourceText, setSourceText] = useState<string>(initialAutosave?.sourceText || '');
  const [keywordsInput, setKeywordsInput] = useState<string>(initialAutosave?.keywordsInput || '');
  const [voiceId, setVoiceId] = useState<VoiceProfileId>(
    (initialAutosave?.voiceId as VoiceProfileId) || 'bds-thuc-dia'
  );
  const [brandVoices, setBrandVoices] = useState<BrandVoiceProfile[]>(() => loadBrandVoices());
  const [activeBrandId, setActiveBrandId] = useState<string>(initialAutosave?.brandVoiceId || '');
  const [historyItems, setHistoryItems] = useState<ArticleHistoryItem[]>(() => loadArticleHistory());
  const [showBrandModal, setShowBrandModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [currentUser, setCurrentUser] = useState<AuthUserProfile | null>(null);
  const [saasAuthEnabled, setSaasAuthEnabled] = useState<boolean>(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('register');
  const [authReason, setAuthReason] = useState<string | null>(null);
  const [showPricingModal, setShowPricingModal] = useState(false);
  const [pricingReason, setPricingReason] = useState<string | null>(null);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [isImportingDoc, setIsImportingDoc] = useState(false);
  const [isExportingDocx, setIsExportingDocx] = useState(false);
  const fileUploadRef = useRef<HTMLInputElement | null>(null);

  const isAdmin = currentUser?.role === 'admin';

  const effectiveLimits: PlanLimits = useMemo(() => {
    if (!saasAuthEnabled) return ADMIN_UNLIMITED_LIMITS;
    if (currentUser) return currentUser.limits;
    return PLAN_CATALOG.free.limits;
  }, [saasAuthEnabled, currentUser]);

  const openAuthGate = (mode: 'login' | 'register' = 'register', reason?: string) => {
    trackFunnelEvent('open_auth', { mode });
    setAuthInitialMode(mode);
    setAuthReason(reason || null);
    setShowPricingModal(false);
    setShowAuthModal(true);
  };

  const openUpgradeGate = (reason?: string) => {
    trackFunnelEvent('open_pricing', { hasReason: Boolean(reason) });
    setPricingReason(reason || null);
    setShowAuthModal(false);
    setShowPricingModal(true);
  };

  const acceptSession = (user: AuthUserProfile | null) => {
    sessionRequest.current?.abort();
    sessionRequest.current = null;
    setCurrentUser(user);
    setSessionState('ready');
  };

  const refreshCurrentUser = async () => {
    sessionRequest.current?.abort();
    const request = new AbortController();
    sessionRequest.current = request;
    setSessionState(state => state === 'ready' ? state : 'checking');
    const timer = window.setTimeout(() => request.abort(), 8000);
    try {
      const me = await fetchCurrentUser(request.signal);
      if (sessionRequest.current !== request) return;
      if (me.error) throw new Error(me.error);
      if (typeof me.saasAuthEnabled === 'boolean') setSaasAuthEnabled(me.saasAuthEnabled);
      setCurrentUser(me.user || null);
      setSessionState('ready');
      if(me.user && guestTransfer.current){
        setEditorTransfer({id:crypto.randomUUID(),seed:guestTransfer.current});
        guestTransfer.current=null;
      }
    } catch {
      if (sessionRequest.current === request)
        setSessionState(state => state === 'ready' ? state : 'unavailable');
    } finally {
      window.clearTimeout(timer);
      if (sessionRequest.current === request) sessionRequest.current = null;
    }
  };

  const activeBrandVoice = useMemo(
    () => brandVoices.find((b) => b.id === activeBrandId) || null,
    [brandVoices, activeBrandId]
  );

  useEffect(() => {
    const t = window.setTimeout(() => {
      saveAutosaveDraft({
        sourceText,
        keywordsInput,
        voiceId,
        brandVoiceId: activeBrandId,
      });
    }, 600);
    return () => window.clearTimeout(t);
  }, [sourceText, keywordsInput, voiceId, activeBrandId]);

  const [settings, setSettings] = useState<SavedSettings>(loadSettings);
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState<boolean>(true);
  const [geminiModels, setGeminiModels] = useState<DiscoveredModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const settingsBtnRef = useRef<HTMLButtonElement | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [runStartedAt, setRunStartedAt] = useState<number | null>(null);
  const [progress, setProgress] = useState<PipelineProgress | null>(null);
  const [smoothPct, setSmoothPct] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fixingAiSentIdx, setFixingAiSentIdx] = useState<number | null>(null);
  const [fixAiStartedAt, setFixAiStartedAt] = useState<number | null>(null);
  const fixAiProg = useSimulatedProgress(fixingAiSentIdx !== null, AI_FIX_SENT_STAGES, 320);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [creatingShareLink, setCreatingShareLink] = useState(false);
  const [lastShareUrl, setLastShareUrl] = useState<string | null>(null);

  // Text sent by the Chrome Extension PenBot
  useEffect(() => {
    if (!initialHandoff) return;
    if (initialHandoff.target === 'plagiarism') {
      setPlagiarismSeedText(initialHandoff.text);
      setPlagiarismSeedKey((k) => k + 1);
    } else {
      setSourceText(initialHandoff.text);
    }
  }, []);

  // Smoothly interpolate % at a realistic pace calibrated to real pipeline timing
  useEffect(() => {
    if (!isRunning || !progress) {
      setSmoothPct(0);
      return;
    }
    setSmoothPct((prev) => Math.max(prev, progress.percent));
    const ceiling = Math.min(95, progress.percent + 14);
    const t = window.setInterval(() => {
      setSmoothPct((prev) => (prev < ceiling ? prev + 1 : prev));
    }, 1500);
    return () => window.clearInterval(t);
  }, [isRunning, progress]);

  const [result, setResult] = useState<PipelineResult | null>(null);
  const [editedOutput, setEditedOutput] = useState<string>('');
  const [manualAudit, setManualAudit] = useState<AuditReport | null>(null);
  const [activeRightTab, setActiveRightTab] = useState<'output' | 'factsheet'>('output');
  const [toast, setToast] = useState<ToastItem | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const toastSeqRef = useRef(0);
  const shareBannerRef = useRef<HTMLDivElement | null>(null);
  const [isExportingArticleDocx, setIsExportingArticleDocx] = useState(false);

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

  const fetchServerStatus = async () => {
    try {
      const r = await fetch('/api/status', { credentials: 'same-origin' });
      if (!r.ok) return;
      const data = (await r.json()) as ServerStatus;
      setServerStatus(data);
      if (typeof data.saasAuthEnabled === 'boolean') setSaasAuthEnabled(data.saasAuthEnabled);
      if (data.growthConfig) initThirdPartyAnalytics(data.growthConfig);
    } catch {
      // Ignore when running pure vite dev without wrangler pages dev
    } finally {
      setStatusLoading(false);
    }
  };

  useEffect(() => {
    trackFunnelEvent('page_view');
    void refreshCurrentUser();
    void fetchServerStatus();
    return () => { sessionRequest.current?.abort(); sessionRequest.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load full server status & model inventory ONLY when authenticated as Admin
  useEffect(() => {
    if (isAdmin) {
      void fetchServerStatus();
      void fetchLiveGeminiModels(settings.customApiKey, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  const dismissToast = () => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  };

  const showToast = (msg: string, explicitTone?: ToastTone) => {
    const tone = explicitTone ?? inferToastTone(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastSeqRef.current += 1;
    setToast({ id: toastSeqRef.current, message: msg, tone });
    const duration = tone === 'error' ? 5200 : tone === 'warning' ? 4400 : 3800;
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, duration);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const keywordsList = useMemo(
    () =>
      keywordsInput
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    [keywordsInput]
  );

  const sourceWordCount = useMemo(() => tokenizeWords(sourceText).length, [sourceText]);
  const creditsNeeded = creditsFor(sourceWordCount);
  const [stepLog, setStepLog] = useState<string[]>([]);
  const activeBannedPhrases = useMemo(
    () => activeBrandVoice?.bannedPhrases || [],
    [activeBrandVoice]
  );
  const liveSourceAudit = useMemo(
    () => (sourceWordCount >= 10 ? analyzeText(sourceText, undefined, keywordsList, activeBannedPhrases) : null),
    [sourceText, sourceWordCount, keywordsList, activeBannedPhrases]
  );

  const checkedArticleText = editedOutput.trim() || sourceText.trim();
  const matchingPlagiarism = plagEvidence?.text.trim() === checkedArticleText ? plagEvidence.report : null;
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
    setLastShareUrl(null);
    setErrorMsg(null);
    showToast(`Đã nạp bài mẫu BĐS (${wc} từ) để thử nghiệm!`, 'info');
  };

  const handleAuditOnly = () => {
    const target = editedOutput.trim() ? editedOutput : sourceText;
    if (!target.trim()) {
      const msg = 'Vui lòng dán nội dung vào ô bên trái trước khi kiểm tra 5 trục.';
      setErrorMsg(msg);
      showToast(msg, 'warning');
      return;
    }
    trackFunnelEvent('run_audit', { words: tokenizeWords(target).length });
    setErrorMsg(null);
    const report = analyzeText(target, editedOutput.trim() ? sourceText : undefined, keywordsList, activeBannedPhrases);
    setManualAudit(report);
    showToast(
      `Đã kiểm tra xong: Điểm văn phong ${report.humanScore}/100 · Độ tin cậy ${report.axes.googleEeatTrust}/100`
    );
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (/\.(docx|pdf)$/i.test(file.name) && saasAuthEnabled && !effectiveLimits.allowUploadDocxPdf) {
      const msg =
        'Tải lên tệp Word (.docx) & PDF mở từ gói Dùng thử Pro 7 ngày (0đ) / Pro / Premium. Gói Free hỗ trợ .txt/.md.';
      if (!currentUser) openAuthGate('register', msg);
      else openUpgradeGate(msg);
      return;
    }
    setErrorMsg(null);
    setIsImportingDoc(true);
    try {
      const parsed = await importDocumentFile(file);
      setSourceText(parsed.text);
      setResult(null);
      setManualAudit(null);
      setEditedOutput('');
      setLastShareUrl(null);
      const wc = tokenizeWords(parsed.text).length;
      const pageNote = parsed.pages ? ` · ${parsed.pages} trang` : '';
      showToast(`Đã nhập tệp ${parsed.fileName} (${wc} từ${pageNote})!`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể đọc tệp tải lên.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setIsImportingDoc(false);
    }
  };

  const handleSaveManualHistory = () => {
    const target = editedOutput.trim() || sourceText.trim();
    if (!target) {
      setErrorMsg('Chưa có nội dung để lưu vào lịch sử.');
      return;
    }
    const voiceObj = VOICE_PROFILES.find((v) => v.id === voiceId) || VOICE_PROFILES[0];
    const next = pushArticleHistory(
      {
        title: deriveArticleTitle(target),
        voiceLabel: activeBrandVoice ? `${activeBrandVoice.name} (Brand)` : voiceObj.name,
        keywords: keywordsList,
        sourceText,
        finalText: editedOutput,
        factSheet: result?.factSheet || '',
        beforeScore: activeBefore?.humanScore,
        afterScore: activeAudit?.humanScore,
        falseFlagPct: activeAudit?.falseFlagRiskPct,
        plagiarismPct: matchingPlagiarism?.overallPlagiarismPct,
        wordCount: tokenizeWords(target).length,
      },
      effectiveLimits.maxHistoryItems
    );
    setHistoryItems(next);
    showToast('Đã lưu bài viết vào Lịch sử!');
  };

  const handleExportArticleOnlyDocx = async () => {
    if (saasAuthEnabled && !effectiveLimits.allowExportDocxPdf) {
      const msg =
        'Xuất tệp Word (.docx) giữ chuẩn định dạng H1/H2/H3 dành cho gói Dùng thử Pro 7 ngày (0đ) / Pro / Premium.';
      if (!currentUser) openAuthGate('register', msg);
      else openUpgradeGate(msg);
      return;
    }
    const article = editedOutput.trim() || sourceText.trim();
    if (!article) {
      const msg = 'Chưa có nội dung bài viết để xuất file Word (.docx).';
      setErrorMsg(msg);
      showToast(msg, 'warning');
      return;
    }
    setIsExportingArticleDocx(true);
    try {
      const fname = await exportArticleOnlyToDocx({
        title: deriveArticleTitle(article),
        articleText: article,
      });
      showToast(`Đã xuất file Word bài viết giữ chuẩn H1/H2/H3: ${fname}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể xuất file .docx lúc này.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setIsExportingArticleDocx(false);
    }
  };

  const handleExportDocxReport = async () => {
    if (saasAuthEnabled && !effectiveLimits.allowExportDocxPdf) {
      const msg =
        'Xuất báo cáo Word (.docx) kèm Scorecard 5 trục duyệt bài dành cho gói Dùng thử Pro 7 ngày (0đ) / Pro / Premium.';
      if (!currentUser) openAuthGate('register', msg);
      else openUpgradeGate(msg);
      return;
    }
    const article = editedOutput.trim() || sourceText.trim();
    if (!article || !activeAudit) {
      const msg = 'Cần có nội dung và điểm kiểm định 5 trục trước khi xuất file Word (.docx).';
      setErrorMsg(msg);
      showToast(msg, 'warning');
      return;
    }
    setIsExportingDocx(true);
    try {
      const voiceObj = VOICE_PROFILES.find((v) => v.id === voiceId) || VOICE_PROFILES[0];
      const fname = await exportReportToDocx({
        title: deriveArticleTitle(article),
        articleText: article,
        voiceName: activeBrandVoice ? `${activeBrandVoice.name} (Brand Voice)` : voiceObj.name,
        keywords: keywordsList,
        beforeAudit: activeBefore,
        afterAudit: activeAudit,
        factSheet: result?.factSheet,
        criticVerdict: result?.criticVerdict,
        plagiarismReport: matchingPlagiarism,
      });
      showToast(`Đã xuất file Word + Scorecard (giữ chuẩn H1/H2): ${fname}`, 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể xuất file .docx lúc này.';
      setErrorMsg(msg);
      showToast(msg, 'error');
    } finally {
      setIsExportingDocx(false);
    }
  };

  const handleExportPdfScorecard = () => {
    if (saasAuthEnabled && !effectiveLimits.allowExportDocxPdf) {
      const msg =
        'Xuất báo cáo PDF Scorecard bàn giao sếp/khách hàng dành cho gói Dùng thử Pro 7 ngày (0đ) / Pro / Premium.';
      if (!currentUser) openAuthGate('register', msg);
      else openUpgradeGate(msg);
      return;
    }
    const article = editedOutput.trim() || sourceText.trim();
    if (!article || !activeAudit) {
      setErrorMsg('Cần có nội dung và điểm kiểm định 5 trục trước khi xuất PDF Scorecard.');
      return;
    }
    const voiceObj = VOICE_PROFILES.find((v) => v.id === voiceId) || VOICE_PROFILES[0];
    const res = exportScorecardPdf({
      title: deriveArticleTitle(article),
      articleText: article,
      voiceName: activeBrandVoice ? `${activeBrandVoice.name} (Brand Voice)` : voiceObj.name,
      keywords: keywordsList,
      beforeAudit: activeBefore,
      afterAudit: activeAudit,
      factSheet: result?.factSheet,
      criticVerdict: result?.criticVerdict,
      plagiarismReport: matchingPlagiarism,
    });
    showToast(
      res.openedPrint
        ? 'Đã mở cửa sổ in PDF Scorecard — chọn "Save as PDF" để lưu gửi duyệt!'
        : `Đã tải Scorecard HTML (${res.fileName}) — mở bằng trình duyệt rồi bấm Ctrl+P để lưu PDF.`
    );
  };

  const handleHumanize = async () => {
    if (sourceWordCount < 15) {
      setErrorMsg('Nội dung đầu vào quá ngắn (cần tối thiểu ~15 từ).');
      return;
    }
    if (saasAuthEnabled && !currentUser) {
      openAuthGate(
        'register',
        'Đăng ký miễn phí trong 15 giây (tặng ngay 7 ngày dùng thử Pro 0đ với 15 lượt viết lại tự nhiên) để bắt đầu ngay!'
      );
      return;
    }
    if (saasAuthEnabled && currentUser && !isAdmin) {
      const { maxHumanizeWords, humanizeRunsPerMonth } = currentUser.limits;
      if (sourceWordCount > maxHumanizeWords) {
        openUpgradeGate(
          `Bài có ${sourceWordCount.toLocaleString('vi-VN')} từ, vượt mức ${maxHumanizeWords.toLocaleString('vi-VN')} từ mỗi bài của gói ${currentUser.planLabel}. Hãy chia thành nhiều bài hoặc chọn gói cao hơn.`
        );
        return;
      }
      const creditsLeft = Math.max(0, humanizeRunsPerMonth - currentUser.usage.humanizeRuns);
      if (creditsNeeded > 1 && creditsNeeded > creditsLeft) {
        openUpgradeGate(
          `Bài này cần ${creditsNeeded} lượt Viết lại (mỗi ${WORDS_PER_CREDIT.toLocaleString('vi-VN')} từ tính 1 lượt), nhưng bạn còn ${creditsLeft} lượt.`
        );
        return;
      }
    }
    setErrorMsg(null);
    setRunStartedAt(Date.now());
    setLastShareUrl(null);
    setIsRunning(true);
    setManualAudit(null);
    setStepLog([]);
    setActiveRightTab('output');

    try {
      const res = await runHumanizerPipeline({
        sourceText,
        voiceId,
        brandVoice: activeBrandVoice,
        keywords: keywordsList,
        config: isAdmin
          ? {
              provider: settings.provider,
              model: settings.model,
              customApiKey: settings.customApiKey,
              onStep: (info) => setStepLog((log) => [...log, info]),
            }
          : {
              provider: 'gemini',
              model: '',
              customApiKey: '',
            },
        runCriticPass: isAdmin ? settings.runCriticPass : true,
        onProgress: setProgress,
      });
      setResult(res);
      setEditedOutput(res.finalText);
      const voiceObj = VOICE_PROFILES.find((v) => v.id === voiceId) || VOICE_PROFILES[0];
      const nextHistory = pushArticleHistory(
        {
          title: deriveArticleTitle(res.finalText),
          voiceLabel: activeBrandVoice ? `${activeBrandVoice.name} (Brand)` : voiceObj.name,
          keywords: keywordsList,
          sourceText,
          finalText: res.finalText,
          factSheet: res.factSheet,
          beforeScore: res.beforeAudit.humanScore,
          afterScore: res.afterAudit.humanScore,
          falseFlagPct: res.afterAudit.falseFlagRiskPct,
          wordCount: res.afterAudit.summary.totalWords,
        },
        effectiveLimits.maxHistoryItems
      );
      setHistoryItems(nextHistory);
      void refreshCurrentUser();
      if (res.unfinishedParts.length) {
        setErrorMsg(
          `Phần ${res.unfinishedParts.join(', ')}/${creditsNeeded} của bài chưa viết lại được nên vẫn giữ nguyên bản gốc. Các phần còn lại đã xong. Bạn có thể dán riêng phần đó để viết lại sau.`
        );
      }
      showToast(`Hoàn tất! Điểm văn phong ước tính ${res.afterAudit.humanScore}/100`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Có lỗi xảy ra khi xử lý bài viết.';
      setErrorMsg(msg);
      if (err instanceof ApiGateError && err.code === 'AUTH_REQUIRED') {
        openAuthGate('register', msg);
      } else if (err instanceof ApiGateError && (err.code === 'QUOTA_EXCEEDED' || err.code === 'UPGRADE_REQUIRED')) {
        openUpgradeGate(msg);
      } else if (isAdmin && /chưa cấu hình|api key/i.test(msg)) {
        setShowSettings(true);
      }
    } finally {
      setIsRunning(false);
    }
  };

  const copyRichWordDocs = async () => {
    const raw = editedOutput.trim() || sourceText.trim();
    if (!raw) {
      showToast('Chưa có nội dung để sao chép.', 'warning');
      return;
    }
    try {
      const { rich } = await copyArticleRichFormat(raw);
      showToast(
        rich
          ? 'Đã sao chép định dạng Word / Google Docs (giữ nguyên H1, H2, H3, in đậm, bảng) — chỉ cần Ctrl+V!'
          : 'Đã sao chép nội dung bài viết!',
        'success'
      );
    } catch {
      showToast('Không thể sao chép tự động. Hãy chọn văn bản và bấm Ctrl+C.', 'error');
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
      showToast(markdown ? 'Đã sao chép bài đầy đủ (Markdown)!' : 'Đã sao chép văn bản thuần (Plain Text)!', 'success');
    }).catch(() => {
      showToast('Không thể sao chép tự động vào clipboard.', 'error');
    });
  };

  const handleSurgicalFixAiSentence = async (sentIndex: number, sentText: string, flags: string[]) => {
    if (saasAuthEnabled && !currentUser && !(isAdmin && settings.customApiKey.trim())) {
      openAuthGate('register', 'Đăng nhập miễn phí (tặng 7 ngày Pro) để sửa nhanh từng câu mùi AI chỉ trong 4 giây!');
      return;
    }
    if (saasAuthEnabled && currentUser && !isAdmin && !effectiveLimits.allowSurgicalFix) {
      openUpgradeGate('Tính năng Sửa riêng từng câu mùi AI 1 chạm dành cho gói Dùng thử Pro / Pro / Premium / Agency.');
      return;
    }
    setFixAiStartedAt(Date.now());
    setFixingAiSentIdx(sentIndex);
    setErrorMsg(null);
    try {
      const targetBase = editedOutput.trim() ? editedOutput : sourceText;
      const { rewritten } = await fixSingleSentence({
        sentence: sentText,
        mode: 'ai',
        issues: flags,
        surroundingContext: targetBase.slice(0, 700),
        voiceId,
        brandVoice: activeBrandVoice,
        keywords: keywordsList,
        config: {
          provider: 'gemini',
          model: isAdmin ? settings.model : '',
          customApiKey: isAdmin ? settings.customApiKey : '',
        },
      });
      const nextText = targetBase.includes(sentText) ? targetBase.replace(sentText, rewritten) : targetBase;
      if (editedOutput.trim()) {
        setEditedOutput(nextText);
      } else {
        setSourceText(nextText);
      }
      const nextAudit = analyzeText(
        nextText,
        editedOutput.trim() ? sourceText : undefined,
        keywordsList,
        activeBrandVoice?.bannedPhrases || []
      );
      setManualAudit(nextAudit);
      showToast(`Đã sửa mượt câu #${sentIndex} — điểm văn phong hiện tại: ${nextAudit.humanScore}/100`);
    } catch (err) {
      if (err instanceof ApiGateError) {
        if (err.code === 'AUTH_REQUIRED') openAuthGate('register', err.message);
        else if (err.code === 'UPGRADE_REQUIRED' || err.code === 'QUOTA_EXCEEDED') openUpgradeGate(err.message);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Không thể sửa câu này lúc này.');
    } finally {
      setFixingAiSentIdx(null);
      setFixAiStartedAt(null);
    }
  };

  const handleCreatePublicReport = async () => {
    const article = editedOutput.trim() || sourceText.trim();
    if (!article || !activeAudit) {
      setErrorMsg('Cần có bài viết và kết quả kiểm định trước khi tạo link duyệt bài.');
      return;
    }
    if (saasAuthEnabled && !currentUser) {
      openAuthGate('register', 'Đăng nhập miễn phí (tặng ngay 7 ngày Pro) để tạo link báo cáo duyệt bài chia sẻ công khai!');
      return;
    }
    if (saasAuthEnabled && currentUser && !isAdmin && !effectiveLimits.allowPublicReport) {
      openUpgradeGate('Tính năng Tạo link báo cáo duyệt bài công khai dành cho gói Dùng thử Pro / Pro / Premium / Agency.');
      return;
    }
    setCreatingShareLink(true);
    setErrorMsg(null);
    try {
      const res = await createSharedReport({
        title: deriveArticleTitle(article),
        brandName: activeBrandVoice?.name || currentUser?.fullName || 'Viet Humanizer Studio',
        articleText: article,
        humanScore: activeAudit.humanScore,
        falseFlagRiskPct: activeAudit.falseFlagRiskPct,
        axes: activeAudit.axes as unknown as Record<string, number>,
        plagiarismSummary: matchingPlagiarism
          ? {
              uniquePct: matchingPlagiarism.uniquePct,
              overallPlagiarismPct: matchingPlagiarism.overallPlagiarismPct,
              sourcesScannedCount: matchingPlagiarism.sourcesScannedCount,
            }
          : null,
      });
      setLastShareUrl(res.shareUrl);
      let copied = false;
      try {
        await navigator.clipboard.writeText(res.shareUrl);
        copied = true;
      } catch {
        copied = false;
      }
      window.setTimeout(() => {
        shareBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }, 60);
      showToast(
        copied
          ? 'Đã tạo & sao chép link báo cáo duyệt bài công khai — sẵn sàng gửi sếp / khách hàng!'
          : 'Đã tạo link báo cáo duyệt bài công khai! Bấm "Copy link" trong khung màu xanh ngay bên dưới.',
        'success'
      );
    } catch (err) {
      const e = err as Error & { code?: string };
      if (e.code === 'AUTH_REQUIRED') openAuthGate('register', e.message);
      else if (e.code === 'UPGRADE_REQUIRED') openUpgradeGate(e.message);
      const errText = e.message || 'Không tạo được link báo cáo lúc này.';
      setErrorMsg(errText);
      showToast(errText, 'error');
    } finally {
      setCreatingShareLink(false);
    }
  };

  const displayScore = activeAudit?.humanScore ?? 0;
  const arcTotal = 282.74;
  const arcFill = Number(((arcTotal * displayScore) / 100).toFixed(2));
  const gaugeColor = displayScore >= 92 ? '#10B981' : displayScore >= 78 ? '#F59E0B' : '#EF4444';
  const scoreClass = displayScore >= 92 ? 'ff-ok' : displayScore >= 78 ? 'ff-warn' : 'ff-bad';

  if (publicReportSlug) {
    return (
      <>
        <PublicReportView
          slug={publicReportSlug}
          onExitToStudio={() => switchAppTab('humanizer')}
          onToast={showToast}
        />
        <a
        href={serverStatus?.growthConfig?.zaloUrl || 'https://zalo.me/0919113630'}
        target="_blank"
        rel="noopener noreferrer"
        className="floating-zalo-btn"
        aria-label="Hỗ trợ trực tiếp qua Zalo 0919 113 630"
        onClick={() => trackFunnelEvent('click_support', { source: 'floating_zalo' })}
      >
        <span className="floating-zalo-badge">Zalo</span>
        <span className="floating-zalo-text">Hỗ trợ · 0919 113 630</span>
      </a>

      <ToastNotice toast={toast} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="app-shell">
      {/* Niotech-Style Clean Navbar — 1 spacious primary row + sleek Admin telemetry ribbon */}
      <header className={`topbar anim-up ${isAdmin ? 'topbar-admin' : ''}`}>
        <div className="topbar-primary">
          <div className="topbar-main-row">
            <div className="brand">
              <img src="/favicon.svg" alt="Viet Humanizer" />
              <div className="brand-copy">
                <div className="brand-title">
                  Viet Humanizer
                  {isAdmin && <span className="ver-pill">Admin</span>}
                </div>
                <div className="brand-sub">
                  {isAdmin
                    ? 'Quản trị hệ thống · Toàn quyền điều hành'
                    : 'Viết lại tự nhiên · Kiểm tra Đạo văn · Phân tích SEO'}
                </div>
              </div>
            </div>

            <div className="topbar-auth-slot">
              {currentUser ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm user-nav-btn"
                  onClick={() => setShowAccountModal(true)}
                  title={currentUser.fullName}
                >
                  {isAdmin ? <Shield size={14} color="#7444fd" /> : <User size={14} />}
                  <span className={`plan-mini-pill plan-pill-${isAdmin ? 'admin' : currentUser.plan}`}>
                    {isAdmin
                      ? 'ADMIN'
                      : currentUser.plan === 'trial'
                        ? `TRIAL ${currentUser.daysLeft ?? 7}N`
                        : currentUser.plan.toUpperCase()}
                  </span>
                  <span className="user-nav-name" data-clarity-mask="true">{currentUser.fullName}</span>
                </button>
              ) : (
                <button type="button" className="btn btn-primary btn-sm topbar-cta-btn" onClick={() => openAuthGate('register')}>
                  Bắt đầu miễn phí <ArrowRight size={14} />
                </button>
              )}
            </div>
          </div>

          <nav className={`topbar-actions topbar-nav-links ${isAdmin ? 'is-admin' : ''}`} aria-label="Điều hướng chính">
            <button type="button" className="nav-ghost-btn" onClick={() => openUpgradeGate()}>
              <Crown size={15} color="#7444fd" /> Bảng giá
            </button>
            <button type="button" className="nav-ghost-btn" onClick={() => setShowHistoryModal(true)}>
              <Clock size={15} /> Lịch sử ({historyItems.length})
            </button>
            <button
              type="button"
              className={`nav-ghost-btn ${activeBrandVoice ? 'active' : ''}`}
              onClick={() => setShowBrandModal(true)}
            >
              <BookmarkCheck size={15} />
              <span className="brand-btn-full">
                {activeBrandVoice
                  ? `Brand: ${activeBrandVoice.name.length > 14 ? `${activeBrandVoice.name.slice(0, 13)}…` : activeBrandVoice.name}`
                  : 'Brand Voice'}
              </span>
              <span className="brand-btn-short">{activeBrandVoice ? 'Brand ✓' : 'Brand Voice'}</span>
            </button>
            {isAdmin && (
              <button ref={settingsBtnRef} type="button" className="nav-ghost-btn" onClick={() => setShowSettings(true)}>
                <Settings size={15} /> Cài đặt AI
              </button>
            )}
          </nav>
        </div>

        {isAdmin && (
          <div className="admin-telemetry-bar" aria-label="Trạng thái vận hành hệ thống Admin">
            <div className="admin-telemetry-pills">
              <button
                type="button"
                className="telemetry-pill telemetry-pill-live"
                onClick={() => setShowSettings(true)}
                title="Bấm để mở Cài đặt AI & Model"
              >
                <span
                  className={`status-dot ${
                    hasValidKeyReady ? 'dot-green' : statusLoading ? 'dot-slate' : 'dot-amber'
                  }`}
                />
                {hasValidKeyReady
                  ? 'Hệ thống sẵn sàng'
                  : statusLoading
                    ? 'Đang kiểm tra...'
                    : 'Chưa cấu hình API Key'}
              </button>

              {settings.customApiKey.trim() ? (
                <span className="telemetry-pill telemetry-pill-mono">Key cá nhân · {settings.model}</span>
              ) : (
                <>
                  {serverStatus?.usRelayActive && <span className="telemetry-pill">US Relay</span>}
                  {(settings.model || serverStatus?.defaultModels.gemini) && (
                    <span className="telemetry-pill telemetry-pill-mono">
                      {settings.model || serverStatus?.defaultModels.gemini}
                    </span>
                  )}
                  {serverStatus?.serperConfigured && (
                    <span className="telemetry-pill telemetry-pill-ok">Serper ✓</span>
                  )}
                </>
              )}

              <span className="telemetry-pill telemetry-pill-ver">
                v{serverStatus?.version || '7.3.16'}
              </span>
            </div>

            <button
              type="button"
              className="telemetry-action-link"
              onClick={() => setShowAccountModal(true)}
            >
              Quản lý User &amp; Đơn hàng <ArrowRight size={13} />
            </button>
          </div>
        )}
      </header>

      {/* Niotech Rounded Pastel Hero Showcase */}
      <section className="hero anim-up anim-d1">
        <div className="niotech-orb niotech-orb-1" aria-hidden="true" />
        <div className="niotech-orb niotech-orb-2" aria-hidden="true" />
        <svg className="niotech-star" viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M18 1L20.8 15.2L35 18L20.8 20.8L18 35L15.2 20.8L1 18L15.2 15.2L18 1Z" fill="currentColor" />
        </svg>
        <svg className="niotech-star niotech-star-right" viewBox="0 0 36 36" fill="none" aria-hidden="true">
          <path d="M18 1L20.8 15.2L35 18L20.8 20.8L18 35L15.2 20.8L1 18L15.2 15.2L18 1Z" fill="currentColor" />
        </svg>

        <div className="hero-inner">
          {!currentUser && saasAuthEnabled && (
            <button type="button" className="niotech-badge" onClick={() => openAuthGate('register')}>
              {capturedRefCode ? (
                <>
                  <span className="niotech-badge-tag">Quà mời {capturedRefCode}</span>
                  <span>Tặng ngay 10 ngày dùng thử Pro miễn phí (7 + 3 ngày thưởng) — Không cần thẻ 🎁</span>
                </>
              ) : (
                <>
                  <span className="niotech-badge-tag">Mới!</span>
                  <span>Tặng ngay 7 ngày dùng thử Pro miễn phí — Không cần thẻ 🔥</span>
                </>
              )}
            </button>
          )}

          <h1 className="anim-up anim-d1">
            {activeAppTab === 'humanizer' ? (
              <>
                Viết lại nội dung tự nhiên <span className="hero-highlight">chuẩn người thật &amp; SEO Google</span>
              </>
            ) : activeAppTab === 'plagiarism' ? (
              <>
                Kiểm tra Đạo văn &amp; <span className="hero-highlight">Độ độc bản trực tuyến</span>
              </>
            ) : activeAppTab === 'editorial' ? (
              <>Biên tập chuyên sâu <span className="hero-highlight">cho từng bài viết</span></>
            ) : (
              <>
                Phân tích Đối thủ Top Google &amp; <span className="hero-highlight">Lập Dàn Ý Chuẩn SEO</span>
              </>
            )}
          </h1>
          <p className="anim-up anim-d2">
            {activeAppTab === 'humanizer'
              ? 'Dán bài viết hoặc tải file Word/PDF để kiểm tra độ tự nhiên, viết lại mượt như người thật, giữ trọn số liệu và xuất báo cáo gửi duyệt ngay.'
              : activeAppTab === 'plagiarism'
                ? 'Phát hiện nhanh đoạn trùng lặp nguyên văn lẫn diễn đạt gần giống trên Internet hoặc so sánh trực tiếp với bài đối thủ chỉ trong vài giây.'
                : activeAppTab === 'editorial' ? 'Quản lý kế hoạch, biên tập bản thảo và gửi đúng phiên bản cho người duyệt.'
                : 'Nhập từ khóa chính để xem cấu trúc bài viết Top 5 Google Việt Nam, tìm khoảng trống nội dung và nhận dàn ý hoàn chỉnh cho đội ngũ viết.'}
          </p>

          <div className="main-mode-switcher anim-up anim-d3" role="tablist" aria-label="Chọn chức năng">
            <button
              type="button"
              role="tab"
              aria-selected={activeAppTab === 'humanizer'}
              className={`mode-switch-btn ${activeAppTab === 'humanizer' ? 'active' : ''}`}
              onClick={() => switchAppTab('humanizer')}
            >
              <Wand2 size={15} /> Viết lại tự nhiên
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeAppTab === 'plagiarism'}
              className={`mode-switch-btn ${activeAppTab === 'plagiarism' ? 'active' : ''}`}
              onClick={() => switchAppTab('plagiarism')}
            >
              <FileSearch size={15} /> Kiểm tra Đạo văn
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeAppTab === 'serp'}
              className={`mode-switch-btn ${activeAppTab === 'serp' ? 'active' : ''}`}
              onClick={() => switchAppTab('serp')}
            >
              <Compass size={15} /> Phân tích Đối thủ SEO
            </button>
            <button type="button" role="tab" aria-selected={activeAppTab==='editorial'} className={'mode-switch-btn '+(activeAppTab==='editorial'?'active':'')} onClick={()=>switchAppTab('editorial')}><BookmarkCheck size={15}/> Biên tập chuyên sâu</button>
          </div>

          {saasAuthEnabled && (
            <div className="saas-user-strip anim-up anim-d4">
              {currentUser ? (
                <>
                  <span>
                    {isAdmin ? (
                      <>
                        <strong>Quản trị viên (Admin):</strong> Không giới hạn lượt · Tháng {currentUser.usage.monthKey}{' '}
                        đã dùng {currentUser.usage.humanizeRuns} Viết lại · {currentUser.usage.plagiarismWebRuns} Đạo văn ·{' '}
                        {currentUser.usage.serpRuns} Đối thủ SEO.
                      </>
                    ) : currentUser.plan === 'trial' ? (
                      <>
                        <Gift size={14} style={{ verticalAlign: '-2px', marginRight: 6, color: '#7444fd' }} />
                        <strong>Đang dùng thử Pro 7 ngày (còn {currentUser.daysLeft} ngày):</strong> Viết lại{' '}
                        <strong>
                          {currentUser.usage.humanizeRuns}/{currentUser.limits.humanizeRunsPerMonth}
                        </strong>{' '}
                        · Đạo văn{' '}
                        <strong>
                          {currentUser.usage.plagiarismWebRuns}/{currentUser.limits.plagiarismWebRunsPerMonth}
                        </strong>{' '}
                        · Phân tích SEO{' '}
                        <strong>
                          {currentUser.usage.serpRuns}/{currentUser.limits.serpRunsPerMonth}
                        </strong>
                      </>
                    ) : (
                      <>
                        Gói <strong>{currentUser.planLabel}</strong>
                        {currentUser.daysLeft !== null ? ` (còn ${currentUser.daysLeft} ngày)` : ''}: Viết lại{' '}
                        <strong>
                          {currentUser.usage.humanizeRuns}/{currentUser.limits.humanizeRunsPerMonth}
                        </strong>{' '}
                        · Đạo văn{' '}
                        <strong>
                          {currentUser.usage.plagiarismWebRuns}/{currentUser.limits.plagiarismWebRunsPerMonth}
                        </strong>{' '}
                        · Phân tích SEO{' '}
                        <strong>
                          {currentUser.usage.serpRuns}/{currentUser.limits.serpRunsPerMonth}
                        </strong>
                      </>
                    )}
                  </span>
                  <div key="saas-auth-actions" className="saas-strip-actions">
                    <button key="user-acct-btn" type="button" className="btn btn-secondary btn-sm" onClick={() => setShowAccountModal(true)}>
                      {isAdmin ? 'Mở bảng Quản trị' : 'Xem hạn mức'}
                    </button>
                    {!isAdmin && currentUser.plan !== 'agency' && (
                      <button key="user-upgrade-btn" type="button" className="btn btn-primary btn-sm" onClick={() => openUpgradeGate()}>
                        <Crown size={13} />{' '}
                        {currentUser.plan === 'premium'
                          ? 'Nâng cấp Agency'
                          : currentUser.plan === 'pro'
                            ? 'Nâng cấp Premium'
                            : 'Nâng cấp Pro'}
                      </button>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <span>
                    <Gift size={14} style={{ verticalAlign: '-2px', marginRight: 6, color: '#7444fd' }} />
                    {capturedRefCode ? (
                      <>
                        <strong>Mã mời {capturedRefCode} đã kích hoạt!</strong> Đăng ký 15 giây nhận ngay{' '}
                        <strong>10 ngày Pro (0đ)</strong> để viết lại bài, quét đạo văn &amp; phân tích Top Google!
                      </>
                    ) : (
                      <>
                        <strong>Kiểm tra độ tự nhiên miễn phí không giới hạn.</strong> Đăng ký 15 giây nhận ngay{' '}
                        <strong>7 ngày Pro (0đ)</strong> để viết lại bài, quét đạo văn Internet &amp; phân tích Top Google!
                      </>
                    )}
                  </span>
                  <div key="saas-guest-actions" className="saas-strip-actions">
                    <button key="guest-trial-cta" type="button" className="btn btn-primary btn-sm" onClick={() => openAuthGate('register')}>
                      {capturedRefCode ? 'Nhận 10 ngày Pro 0đ' : 'Nhận 7 ngày Pro 0đ'} <ArrowRight size={13} />
                    </button>
                    <button key="guest-pricing-cta" type="button" className="btn btn-secondary btn-sm" onClick={() => openUpgradeGate()}>
                      Xem bảng giá
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </section>

      <div
        data-clarity-mask="true"
        className={activeAppTab === 'humanizer' ? 'tab-stage' : undefined}
        style={{ display: activeAppTab === 'humanizer' ? 'block' : 'none' }}
        aria-hidden={activeAppTab !== 'humanizer'}
      >

      {/* Controls Bar (2 balanced rows so all 4 voice cards display full text with 0 truncation) */}
      <section className="controls-card anim-up anim-d2">
        <div className="controls-row-voices">
          <span className="field-label">1. Chọn phong cách viết phù hợp</span>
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

        <div className="controls-row-bottom">
          <div style={{ flex: '1 1 260px', minWidth: 0 }}>
            <label className="field-label" htmlFor="kwInput">
              2. Từ khóa SEO cần giữ nguyên (cách nhau dấu phẩy)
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
              <ScanSearch size={16} /> Kiểm tra nhanh
            </button>
            <button type="button" className="btn btn-primary" onClick={handleHumanize} disabled={isRunning}>
              <Wand2 size={16} /> {isRunning ? `Đang viết lại (${smoothPct}%)...` : 'Viết lại tự nhiên'}
            </button>
          </div>
        </div>
      </section>

      {errorMsg && <div className="error-box">{errorMsg}</div>}

      {isAdmin && stepLog.length > 0 && (
        <details className="tech-details">
          <summary>Thời gian từng bước AI (chỉ quản trị viên thấy)</summary>
          <div style={{ fontSize: 12.5 }}>{stepLog.join(' · ')}</div>
        </details>
      )}

      {isRunning && progress && (
        <PenBotProgress
          title={progress.label}
          detail={progress.detail}
          percent={smoothPct || progress.percent}
          startedAt={runStartedAt ?? undefined}
          estimatedTotalSec={estimateHumanizeSeconds(sourceWordCount / creditsNeeded) * Math.ceil(creditsNeeded / PARTS_AT_ONCE)}
          milestones={['Đánh giá', 'Khóa dữ kiện', 'Viết mới', 'Rà soát & Hoàn thiện']}
          activeMilestoneIdx={
            progress.phase === 'audit'
              ? 0
              : progress.phase === 'factsheet'
                ? 1
                : progress.phase === 'draft'
                  ? 2
                  : 3
          }
        />
      )}

      {/* Main 2-Column Workspace */}
      <div className="workspace-grid">
        {/* Left: Input Editor */}
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title">
              <FileText size={17} color="#7444fd" /> Nội dung gốc cần xử lý
            </div>
            <span className="meta-pill">
              {sourceWordCount} từ{creditsNeeded > 1 ? ` · viết lại tốn ${creditsNeeded} lượt` : ''}
            </span>
          </div>

          <RichMarkdownEditor
            id="humanizer-source-textarea"
            ariaLabel="Nội dung gốc cần tối ưu"
            placeholder="Dán bài viết từ Word / Google Docs vào đây (tự động giữ nguyên H1, H2, H3, in đậm, danh sách) hoặc bấm 'Tải .docx / .pdf' ở bên dưới...&#10;&#10;Mẹo: Bạn có thể bấm 'Dùng bài mẫu BĐS' để trải nghiệm ngay."
            value={sourceText}
            onChange={setSourceText}
            onRichPaste={(res) => {
              const notice = formatRichPasteNotice(res);
              if (notice) showToast(notice, 'success');
            }}
          />

          <div className="panel-foot">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <input
                id="humanizer-doc-upload"
                ref={fileUploadRef}
                type="file"
                accept=".docx,.pdf,.txt,.md"
                style={{ display: 'none' }}
                aria-label="Tải tệp Word .docx, PDF hoặc văn bản"
                onChange={(e) => void handleImportFile(e)}
              />
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={isImportingDoc}
                onClick={() => fileUploadRef.current?.click()}
              >
                {!saasAuthEnabled || effectiveLimits.allowUploadDocxPdf ? <FileUp size={14} /> : <Lock size={13} />}{' '}
                {isImportingDoc ? 'Đang đọc tệp...' : 'Tải .docx / .pdf'}
              </button>
              <button type="button" className="btn btn-secondary btn-sm suggest-pill" onClick={handleLoadSample}>
                <Sparkles size={14} className="suggest-spark" /> Dùng bài mẫu BĐS
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  setSourceText('');
                  setResult(null);
                  setEditedOutput('');
                  setManualAudit(null);
                  setLastShareUrl(null);
                  showToast('Đã xóa trắng nội dung soạn thảo.', 'info');
                }}
              >
                Xóa trắng
              </button>
              {sourceWordCount >= 8 && (
                <>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={()=>sendToEditor({text:sourceText,keyword:keywordsList[0]||''})}><BookmarkCheck size={14}/>Biên tập bản thảo</button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleSaveManualHistory}>
                    <Clock size={14} /> Lưu lịch sử
                  </button>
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
                </>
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
              <ShieldCheck size={17} color="#10b981" /> Kết quả &amp; Đánh giá chất lượng bài viết
            </div>
            {result && (
              <span className="status-tick-pill">
                {isAdmin
                  ? `${result.passesUsed} vòng · ${result.criticVerdict}`
                  : '✓ Đã tối ưu hoàn chỉnh'}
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
                      Điểm văn phong
                    </text>
                    <text x="110" y="106" textAnchor="middle" fontSize="30" fontWeight="800" fill="#0f172a">
                      {displayScore}/100
                    </text>
                  </svg>
                </div>

                <div className="score-summary">
                  <div className={`ff-badge ${scoreClass}`}>
                    <Gauge size={15} /> Điểm ước tính theo 5 tiêu chí
                  </div>
                  {activeBefore && (
                    <div style={{ fontSize: 12.5, color: '#475569' }}>
                      Cải thiện từ <strong>{activeBefore.humanScore}/100</strong> →{' '}
                      <strong style={{ color: '#10b981' }}>{displayScore}/100</strong>
                    </div>
                  )}
                  <div style={{ fontSize: 12.5, color: '#475569' }}>
                    Viet Humanizer tự chấm theo tiêu chí riêng, không phải kết quả của GPTZero hay Turnitin.
                  </div>
                  <div style={{ fontSize: 13, color: '#64748b' }}>
                    {activeAudit.overallStatus === 'PASS' ? (
                      <span style={{ color: '#059669', fontWeight: 700 }}>
                        ✓ Bài viết đạt chuẩn tự nhiên &amp; sẵn sàng xuất bản SEO Google
                      </span>
                    ) : (
                      <span style={{ color: '#b45309', fontWeight: 600 }}>
                        Còn {activeAudit.gateFailures.length} điểm nên tinh chỉnh thêm (xem gợi ý bên dưới).
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="axes-grid">
                {[
                  {
                    name: '1. Trực diện & Số liệu',
                    sub: 'Đi thẳng ý chính, rõ dữ kiện',
                    val: activeAudit.axes.quetextFactDirectness,
                    wide: false,
                  },
                  {
                    name: '2. Nhịp câu & Phân đoạn',
                    sub: 'Câu ngắn dài linh hoạt, dễ đọc',
                    val: activeAudit.axes.gptzeroBurstinessRhythm,
                    wide: false,
                  },
                  {
                    name: '3. Tự nhiên & Chống lặp',
                    sub: 'Từ ngữ đa dạng, không lặp ý',
                    val: activeAudit.axes.turnitinAntiEchoEntropy,
                    wide: false,
                  },
                  {
                    name: '4. Độ tin cậy E-E-A-T',
                    sub: isAdmin
                      ? `Google Raters (E1=${activeAudit.eeatBreakdown.experience} · E2=${activeAudit.eeatBreakdown.expertise} · A=${activeAudit.eeatBreakdown.authoritativeness} · T=${activeAudit.eeatBreakdown.trustworthiness})`
                      : 'Trải nghiệm thật & nguồn rõ ràng',
                    val: activeAudit.axes.googleEeatTrust,
                    wide: false,
                  },
                  {
                    name: '5. Cấu trúc chuẩn SEO Google',
                    sub: isAdmin
                      ? `Answer-First: ${activeAudit.seoAiSearch.answerFirstPassed ? 'ĐẠT' : 'Chưa đạt'} · H1=${activeAudit.seoAiSearch.h1Count} / H2=${activeAudit.seoAiSearch.h2Count} · RAG ${activeAudit.seoAiSearch.citableParaRatioPct}%`
                      : `Mở bài trực diện: ${activeAudit.seoAiSearch.answerFirstPassed ? 'Đạt' : 'Nên gọn hơn'} · Tiêu đề H1=${activeAudit.seoAiSearch.h1Count}, H2=${activeAudit.seoAiSearch.h2Count}`,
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
            <PenBotGuide
              headline="Bút Bot sẵn sàng hỗ trợ bạn!"
              tip="Dán bài viết bên trái (hoặc bấm thử bài mẫu), sau đó chọn “Viết lại tự nhiên” để nhận kết quả ngay."
            />
          )}

          {result && (
            <div style={{ marginTop: 14 }}>
              {editedOutput.trim() && activeAudit?.comparison && <FactCheck comparison={activeAudit.comparison} />}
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
                  {isAdmin ? 'Fact-Sheet đã khóa' : 'Dữ liệu & số liệu đã giữ'}
                </button>
              </div>

              {activeRightTab === 'output' ? (
                <RichMarkdownEditor
                  id="humanizer-output-textarea"
                  ariaLabel="Bài viết hoàn chỉnh sau tự nhiên hóa"
                  style={{ minHeight: 270 }}
                  value={editedOutput}
                  onChange={setEditedOutput}
                  onRichPaste={(res) => {
                    const notice = formatRichPasteNotice(res);
                    if (notice) showToast(notice, 'success');
                  }}
                />
              ) : (
                <textarea
                  id="humanizer-output-textarea"
                  aria-label="Fact-Sheet đã khóa"
                  className="editor-textarea"
                  style={{ minHeight: 270 }}
                  value={result.factSheet}
                  readOnly
                />
              )}

              <div className="panel-foot">
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={() => void copyRichWordDocs()}>
                    <Copy size={14} /> Copy dán Word / Docs (Giữ H1/H2)
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => copyText(true)}>
                    <Copy size={14} /> Copy Markdown
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => copyText(false)}>
                    <CheckCircle2 size={14} /> Copy văn bản thuần
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={isExportingArticleDocx}
                    onClick={() => void handleExportArticleOnlyDocx()}
                  >
                    {!saasAuthEnabled || effectiveLimits.allowExportDocxPdf ? <FileDown size={14} /> : <Lock size={13} />}{' '}
                    {isExportingArticleDocx ? 'Đang tạo .docx...' : 'Xuất Word bài viết (.docx)'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={isExportingDocx}
                    onClick={() => void handleExportDocxReport()}
                  >
                    {!saasAuthEnabled || effectiveLimits.allowExportDocxPdf ? <Download size={14} /> : <Lock size={13} />}{' '}
                    {isExportingDocx ? 'Đang tạo .docx...' : 'Xuất Word + Scorecard'}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportPdfScorecard}>
                    {!saasAuthEnabled || effectiveLimits.allowExportDocxPdf ? <Printer size={14} /> : <Lock size={13} />}{' '}
                    Xuất PDF Scorecard
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {setPublishFrom(null);setShowPublishModal(true)}}
                  >
                    <Globe size={14} color="#7444fd" /> Xuất bản WordPress &amp; SEO Kit
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={creatingShareLink}
                    onClick={() => void handleCreatePublicReport()}
                  >
                    {!saasAuthEnabled || effectiveLimits.allowPublicReport ? <Share2 size={14} /> : <Lock size={13} />}{' '}
                    {creatingShareLink ? 'Đang tạo link...' : 'Tạo link duyệt bài'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setPlagiarismSeedText(editedOutput || sourceText);
                      setPlagiarismSeedKey((k) => k + 1);
                      switchAppTab('plagiarism');
                      showToast('Đã chuyển bài viết hoàn chỉnh sang tab Check Đạo Văn!', 'info');
                    }}
                  >
                    <FileSearch size={14} /> Check Đạo Văn bài này
                  </button>
                </div>
                <button type="button" className="btn btn-secondary btn-sm" disabled={!sourceText.trim()&&!editedOutput.trim()} onClick={()=>sendToEditor({text:editedOutput||sourceText,keyword:keywordsList[0]||'',factSheet:result?.factSheet})}>Mở trong Biên tập chuyên sâu</button>
                <button type="button" className="btn btn-secondary btn-sm" onClick={handleAuditOnly}>
                  <ScanSearch size={14} /> Đo lại sau khi tự sửa
                </button>
              </div>
            </div>
          )}

          {activeAudit && !result && (
            <div className="export-bar">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => void copyRichWordDocs()}
              >
                <Copy size={14} /> Copy dán Word / Docs (Giữ H1/H2)
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {setPublishFrom(null);setShowPublishModal(true)}}
              >
                <Globe size={14} color="#7444fd" /> Xuất bản WordPress &amp; SEO Kit
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={creatingShareLink}
                onClick={() => void handleCreatePublicReport()}
              >
                {!saasAuthEnabled || effectiveLimits.allowPublicReport ? <Share2 size={14} /> : <Lock size={13} />}{' '}
                {creatingShareLink ? 'Đang tạo link...' : 'Tạo link duyệt bài'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={isExportingArticleDocx}
                onClick={() => void handleExportArticleOnlyDocx()}
              >
                {!saasAuthEnabled || effectiveLimits.allowExportDocxPdf ? <FileDown size={14} /> : <Lock size={13} />}{' '}
                {isExportingArticleDocx ? 'Đang tạo .docx...' : 'Xuất Word bài viết (.docx)'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={isExportingDocx}
                onClick={() => void handleExportDocxReport()}
              >
                {!saasAuthEnabled || effectiveLimits.allowExportDocxPdf ? <Download size={14} /> : <Lock size={13} />}{' '}
                {isExportingDocx ? 'Đang xuất .docx...' : 'Xuất Word (.docx) + Scorecard'}
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleExportPdfScorecard}>
                {!saasAuthEnabled || effectiveLimits.allowExportDocxPdf ? <Printer size={14} /> : <Lock size={13} />}{' '}
                Xuất PDF Scorecard
              </button>
            </div>
          )}

          {lastShareUrl && (
            <div
              ref={shareBannerRef}
              className="share-link-banner"
              role="region"
              aria-label="Link báo cáo duyệt bài công khai vừa tạo"
            >
              <div className="share-link-head">
                <span className="share-link-title">
                  <Link2 size={15} color="#047857" style={{ flexShrink: 0 }} />
                  <strong>Link báo cáo duyệt bài công khai</strong>
                  <span className="share-link-meta">(hiệu lực 90 ngày · người nhận không cần đăng nhập)</span>
                </span>
                <button
                  type="button"
                  className="share-link-dismiss"
                  aria-label="Ẩn khung link duyệt bài"
                  onClick={() => setLastShareUrl(null)}
                >
                  <X size={14} />
                </button>
              </div>
              <div className="share-link-controls">
                <input
                  type="text"
                  readOnly
                  aria-label="Đường dẫn báo cáo duyệt bài công khai"
                  className="share-link-input"
                  value={lastShareUrl}
                  onFocus={(e) => e.currentTarget.select()}
                />
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    void navigator.clipboard
                      .writeText(lastShareUrl)
                      .then(() => showToast('Đã sao chép link báo cáo duyệt bài!', 'success'))
                      .catch(() => showToast('Hãy chọn đường dẫn trong ô và bấm Ctrl+C.', 'warning'));
                  }}
                >
                  <Copy size={12} /> Copy link
                </button>
                <a href={lastShareUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary btn-sm">
                  Mở xem trước
                </a>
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
              <div className="panel-title">
                {isAdmin
                  ? 'Chẩn đoán Google E-E-A-T & Tối ưu AI Overviews (Search Central)'
                  : 'Đánh giá Độ tin cậy nội dung (E-E-A-T) & Gợi ý cải thiện'}
              </div>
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

          <details className="tech-details" open={isAdmin}>
            <summary>
              <span>
                {isAdmin
                  ? 'Bản đồ Điểm yếu Cửa sổ Trượt & Chỉ số Chuyên sâu (Admin)'
                  : 'Xem biểu đồ nhịp câu & chỉ số phân tích chuyên sâu'}
              </span>
              <span className="meta-pill" style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                {isAdmin
                  ? `CV câu ${activeAudit.burstiness.cv} · CV đoạn ${activeAudit.burstiness.paragraphCv} · Entropy ${activeAudit.lexical.openerCategoryEntropy}`
                  : 'Mở rộng chi tiết'}
                <ChevronDown size={14} />
              </span>
            </summary>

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
          </details>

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
                    {s.flags.length > 0 && (
                      <>
                        <div className="sent-flag-row">
                          <div className="sent-flag">{s.flags.join(' · ')}</div>
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm sent-fix-btn"
                            disabled={fixingAiSentIdx !== null}
                            onClick={() => void handleSurgicalFixAiSentence(s.index, s.text, s.flags)}
                          >
                            {!saasAuthEnabled || effectiveLimits.allowSurgicalFix ? <Wand2 size={12} /> : <Lock size={12} />}{' '}
                            {fixingAiSentIdx === s.index
                              ? `Đang viết lại (${fixAiProg.percent}%)...`
                              : 'Sửa riêng câu này'}
                          </button>
                        </div>
                        {fixingAiSentIdx === s.index && (
                          <PenBotProgress
                            compact
                            title={fixAiProg.label}
                            detail={fixAiProg.detail}
                            percent={fixAiProg.percent}
                            startedAt={fixAiStartedAt ?? undefined}
                            estimatedTotalSec={12}
                            milestones={['Bắt lỗi câu', 'Viết lại tự nhiên', 'Chấm điểm lại']}
                            activeMilestoneIdx={fixAiProg.stageIndex}
                          />
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
      </div>

      <div
        data-clarity-mask="true"
        className={activeAppTab === 'plagiarism' ? 'tab-stage' : undefined}
        style={{ display: activeAppTab === 'plagiarism' ? 'block' : 'none' }}
        aria-hidden={activeAppTab !== 'plagiarism'}
      >
        <PlagiarismChecker
          initialText={plagiarismSeedText}
          seedVersion={plagiarismSeedKey}
          model={isAdmin ? settings.model : ''}
          customGeminiKey={isAdmin ? settings.customApiKey : ''}
          serperApiKey={isAdmin ? settings.serperApiKey || '' : ''}
          activeBrandVoice={activeBrandVoice}
          isAdmin={isAdmin}
          user={currentUser}
          saasAuthEnabled={saasAuthEnabled}
          onRequireAuth={(reason) => openAuthGate('register', reason)}
          onRequireUpgrade={(reason) => openUpgradeGate(reason)}
          onQuotaUsed={() => void refreshCurrentUser()}
          onReportReady={(report, text) => setPlagEvidence({ text, report })}
          onSendToHumanizer={(txt) => {
            setSourceText(txt);
            setResult(null);
            setManualAudit(null);
            setEditedOutput('');
            setLastShareUrl(null);
            switchAppTab('humanizer');
            showToast('Đã chuyển bài sang mục Viết lại tự nhiên!', 'info');
          }}
          onToast={showToast}
        />
      </div>

      <div
        data-clarity-mask="true"
        className={activeAppTab === 'serp' ? 'tab-stage' : undefined}
        style={{ display: activeAppTab === 'serp' ? 'block' : 'none' }}
        aria-hidden={activeAppTab !== 'serp'}
      >
        <SerpOutlineStudio
          seed={serpSeed}
          onSendToEditor={sendToEditor}
          model={isAdmin ? settings.model : ''}
          customGeminiKey={isAdmin ? settings.customApiKey : ''}
          serperApiKey={isAdmin ? settings.serperApiKey || '' : ''}
          serperConfiguredOnServer={Boolean(serverStatus?.serperConfigured)}
          activeBrandVoice={activeBrandVoice}
          isAdmin={isAdmin}
          user={currentUser}
          saasAuthEnabled={saasAuthEnabled}
          onRequireAuth={(reason) => openAuthGate('register', reason)}
          onRequireUpgrade={(reason) => openUpgradeGate(reason)}
          onQuotaUsed={() => void refreshCurrentUser()}
          onSendOutlineToHumanizer={(outlineMd, kw) => {
            setSourceText(outlineMd);
            setKeywordsInput(kw);
            setResult(null);
            setManualAudit(null);
            setEditedOutput('');
            setLastShareUrl(null);
            switchAppTab('humanizer');
            showToast(`Đã đưa nội dung & từ khóa "${kw}" sang mục Viết lại tự nhiên!`, 'info');
          }}
          onSendDraftToPlagiarism={(draftText) => {
            setPlagiarismSeedText(draftText);
            setPlagiarismSeedKey((k) => k + 1);
            switchAppTab('plagiarism');
            showToast('Đã chuyển bài nháp SEO sang mục Kiểm tra Đạo văn!');
          }}
          onToast={showToast}
        />
      </div>

      {activeAppTab === 'editorial' && (studioLoadFailed ? (
        <div className="panel" role="alert">
          <p>Chưa tải được Content Studio. Bạn có thể quay lại công cụ trước để lưu bài đang soạn.</p>
          <button type="button" className="btn btn-secondary" onClick={() => window.location.reload()}>Tải lại trang</button>
        </div>
      ) : sessionState === 'unavailable' ? (
        <div className="panel" role="alert">
          <p>Chưa xác nhận được phiên đăng nhập. Hãy thử lại để mở dự án của tài khoản hoặc tiếp tục với dự án khách trên máy này.</p>
          <button type="button" className="btn btn-primary" onClick={() => void refreshCurrentUser()}>Thử lại kết nối</button>{' '}
          <button type="button" className="btn btn-secondary" onClick={() => acceptSession(null)}>Mở dự án khách</button>
        </div>
      ) : !Workspace || sessionState !== 'ready' ? (
        <p role="status">{sessionState === 'checking' ? 'Đang kiểm tra phiên đăng nhập để mở Content Studio…' : 'Đang mở Content Studio…'}</p>
      ) : (
        <Workspace key={currentUser?.id||'guest'} user={currentUser} brand={activeBrandVoice}
          config={isAdmin ? settings : undefined} transfer={editorTransfer} consumed={()=>setEditorTransfer(null)}
          onLogin={a=>{
            if(a&&!currentUser){const {id:_id,images:_images,...rest}=a;guestTransfer.current={...rest,stage:a.text?'draft':'idea'}}
            openAuthGate('login','Đăng nhập để sử dụng chức năng này.');
          }}
          onUpgrade={()=>openUpgradeGate()} onRefresh={()=>void refreshCurrentUser()} onToast={showToast} plagiarism={plagEvidence}
          onTool={(tool,a)=>{
            if(tool==='publish'){setPublishFrom(a);setShowPublishModal(true);return}
            if(tool==='humanizer'&&sourceText.trim()&&sourceText!==a.text&&!confirm('Thay văn bản đang mở trong Viết lại bằng bài này?'))return;
            editorOrigin.current={id:a.id,keyword:a.keyword,user:currentUser?.id||'guest'};
            if(tool==='humanizer'){setSourceText(a.text);setKeywordsInput(a.keyword);setResult(null);setManualAudit(null);setEditedOutput('');setLastShareUrl(null)}
            if(tool==='plagiarism'){setPlagiarismSeedText(a.text);setPlagiarismSeedKey(k=>k+1)}
            if(tool==='serp')setSerpSeed({id:crypto.randomUUID(),keyword:a.keyword});
            switchAppTab(tool);
          }}/>
      ))}
      {/* Before vs After Real Conversion Showcase */}
      <section className="ba-showcase" aria-label="Ví dụ minh họa trước và sau khi biên tập">
        <div className="ba-head">
          <span className="ba-pill">Ví dụ minh họa · Giữ nguyên số liệu của bản gốc</span>
          <h2>So sánh đoạn văn trước &amp; sau khi biên tập</h2>
          <p>
            Điểm bên dưới do chính bộ chấm của Viet Humanizer tính từ hai đoạn văn này. Bạn có thể dán từng đoạn vào công cụ
            để tự kiểm tra. Đây là điểm theo tiêu chí nội bộ, không phải kết quả của GPTZero hay Turnitin.
          </p>
        </div>

        <div className="ba-grid">
          <article className="ba-card ba-before">
            <div className="ba-card-top">
              <strong>Trước (bản nháp nhiều câu sáo rỗng)</strong>
              <span className="ba-badge-bad">Điểm văn phong {SHOWCASE.before.score}/100</span>
            </div>
            <p className="ba-sample">&ldquo;{SHOWCASE.before.text}&rdquo;</p>
            <div className="ba-notes">Lỗi thường gặp: Mở câu sáo rỗng, câu thắt nơ &ldquo;không chỉ... mà còn&rdquo;, giọng quảng cáo thổi phồng.</div>
          </article>

          <article className="ba-card ba-after">
            <div className="ba-card-top">
              <strong>Sau khi biên tập</strong>
              <span className="ba-badge-good">Điểm văn phong {SHOWCASE.after.score}/100</span>
            </div>
            <p className="ba-sample">&ldquo;{SHOWCASE.after.text}&rdquo;</p>
            <div className="ba-notes">✓ Giữ số liệu 12,5 ha và 28% · Bỏ lời hứa lợi nhuận không có căn cứ · Không thêm tiện ích ngoài bản gốc.</div>
          </article>
        </div>

        <div className="ba-cta-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              trackFunnelEvent('click_before_after_cta', { loggedIn: Boolean(currentUser) });
              if (!currentUser && saasAuthEnabled) openAuthGate('register');
              else {
                handleLoadSample();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            }}
          >
            {currentUser ? 'Nạp bài mẫu & Thử ngay' : 'Nhận 7 ngày dùng thử Pro miễn phí (0đ)'} <ArrowRight size={15} />
          </button>
          <a
            href={serverStatus?.growthConfig?.zaloUrl || 'https://zalo.me/0919113630'}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-secondary"
            onClick={() => trackFunnelEvent('click_support', { source: 'before_after_cta' })}
          >
            Tư vấn gói Team / Agency qua Zalo
          </a>
        </div>
      </section>

      {/* SEO Product Overview, FAQ & Footer (consistent with pre-rendered initial HTML & JSON-LD) */}
      <section className="seo-overview-section" aria-label="Giới thiệu bộ công cụ Viet Humanizer">
        <div className="seo-overview-head">
          <h2>Bộ công cụ tối ưu nội dung toàn diện cho đội ngũ Content &amp; SEO Việt Nam</h2>
          <p>
            Viet Humanizer kết hợp viết lại văn phong người thật, kiểm tra đạo văn trực tuyến và phân tích đối thủ Top 5
            Google trong một không gian làm việc thống nhất.
          </p>
        </div>

        <div className="seo-feature-grid">
          <article className="seo-feature-card">
            <div className="seo-feature-icon" aria-hidden="true">
              <Wand2 size={18} />
            </div>
            <h3>Viết lại nội dung tự nhiên (Viet Humanizer)</h3>
            <p>
              Chuyển đổi bài viết khô cứng thành văn phong tự nhiên như người viết, khóa chặt số liệu và từ khóa SEO
              quan trọng, hỗ trợ 4 giọng văn chuyên biệt cùng Brand Voice riêng của doanh nghiệp.
            </p>
          </article>

          <article className="seo-feature-card">
            <div className="seo-feature-icon" aria-hidden="true">
              <FileSearch size={18} />
            </div>
            <h3>Kiểm tra Đạo văn &amp; Độ độc bản trực tuyến</h3>
            <p>
              Quét đối chiếu đoạn trùng lặp nguyên văn và diễn đạt gần giống trên Internet hoặc so sánh trực tiếp với
              bài đối thủ, kèm công cụ sửa nhanh từng câu trùng lặp chỉ với một chạm.
            </p>
          </article>

          <article className="seo-feature-card">
            <div className="seo-feature-icon" aria-hidden="true">
              <Compass size={18} />
            </div>
            <h3>Phân tích Đối thủ Top Google &amp; Lập dàn ý SEO</h3>
            <p>
              Quét cấu trúc H1–H3 của Top 5 kết quả Google Việt Nam theo từ khóa mục tiêu, phát hiện khoảng trống nội
              dung và gợi ý dàn ý hoàn chỉnh sẵn sàng triển khai bài viết chuẩn E-E-A-T.
            </p>
          </article>
        </div>

        <div className="seo-faq-block">
          <h2>Câu hỏi thường gặp về Viet Humanizer</h2>
          <div className="seo-faq-list">
            <details className="seo-faq-item" open>
              <summary>Viet Humanizer là gì và dành cho ai?</summary>
              <p>
                Viet Humanizer là nền tảng tối ưu nội dung tiếng Việt tích hợp viết lại văn phong tự nhiên, chấm điểm
                chất lượng 5 trục chuẩn SEO Google, kiểm tra đạo văn trực tuyến và phân tích đối thủ Top Google. Công cụ
                phù hợp cho chuyên viên Content SEO, Freelancer, đội ngũ Marketing bất động sản và Agency.
              </p>
            </details>
            <details className="seo-faq-item">
              <summary>Viet Humanizer có giữ nguyên số liệu và từ khóa SEO khi viết lại không?</summary>
              <p>
                Có. Hệ thống khóa dữ kiện (Fact-Sheet) trước khi viết lại giúp giữ nguyên số liệu, tên riêng, thông số
                kỹ thuật và danh sách từ khóa SEO bạn chỉ định, đồng thời cải thiện nhịp câu và độ tự nhiên cho toàn
                bài.
              </p>
            </details>
            <details className="seo-faq-item">
              <summary>Tôi có thể dùng thử miễn phí Viet Humanizer không?</summary>
              <p>
                Có. Bạn có thể kiểm tra độ tự nhiên miễn phí không giới hạn ngay trên trang chủ, và khi đăng ký tài
                khoản mới sẽ được tặng ngay 7 ngày dùng thử gói Pro miễn phí (0đ, không cần thẻ tín dụng) gồm 15 lượt
                viết lại tự nhiên, 10 lượt kiểm tra đạo văn trực tuyến và 5 lượt phân tích đối thủ SEO.
              </p>
            </details>
            <details className="seo-faq-item">
              <summary>Viet Humanizer hỗ trợ những định dạng tệp và xuất bản nào?</summary>
              <p>
                Công cụ hỗ trợ tải trực tiếp tệp Word (.docx), PDF, .txt, .md và xuất báo cáo hoàn chỉnh ra Word
                (.docx), PDF, link báo cáo duyệt bài chia sẻ công khai, cũng như đăng bản nháp trực tiếp lên WordPress.
              </p>
            </details>
            <details className="seo-faq-item">
              <summary>Kiểm tra đạo văn trên Viet Humanizer hoạt động như thế nào?</summary>
              <p>
                Tính năng Kiểm tra Đạo văn đối chiếu nội dung của bạn với các nguồn công khai trên Internet (hỗ trợ loại
                trừ URL tên miền của chính bạn) hoặc so sánh trực tiếp với bài mẫu đối thủ để phát hiện cả đoạn trùng
                nguyên văn lẫn câu viết lại gần nghĩa.
              </p>
            </details>
          </div>
        </div>
      </section>

      <footer className="site-footer">
        <div className="site-footer-brand">
          <strong>Viet Humanizer</strong> · <span>viethumanizer.io.vn</span>
          <p>Nền tảng viết lại nội dung tự nhiên, kiểm tra đạo văn trực tuyến &amp; phân tích đối thủ SEO Việt Nam.</p>
        </div>
        <nav className="site-footer-links" aria-label="Điều hướng nhanh">
          <a href="/cong-cu-viet-lai-van-ban/">Viết lại tự nhiên</a>
          <a href="/kiem-tra-dao-van-truc-tuyen/">Kiểm tra Đạo văn</a>
          <a href="/phan-tich-doi-thu-seo/">Phân tích SEO</a>
          <a href="/blog/">Blog SEO</a>
          <a href="/gioi-thieu/">Giới thiệu</a>
          <a href="/huong-dan/">Hướng dẫn</a>
          <a href="/bang-gia/">Bảng giá</a>
          <a href="/chinh-sach-bao-mat/">Bảo mật</a>
          <a href="/dieu-khoan/">Điều khoản</a>
        </nav>
      </footer>

      {/* Settings Modal — Strictly Admin Only */}
      {isAdmin && showSettings && (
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

      {showBrandModal && (
        <BrandVoiceModal
          profiles={brandVoices}
          activeBrandId={activeBrandId}
          maxBrandVoices={effectiveLimits.maxBrandVoices}
          allowBrandExport={effectiveLimits.allowBrandExport}
          onSelectBrand={(id) => {
            setActiveBrandId(id);
            showToast(id ? 'Đã áp dụng Giọng văn thương hiệu riêng!' : 'Đã chuyển về 4 giọng văn mặc định.');
          }}
          onSaveProfile={(prof) => {
            const next = upsertBrandVoice(prof);
            setBrandVoices(next);
            showToast(`Đã lưu Brand Voice "${prof.name}" (${prof.bannedPhrases.length} từ cấm công ty)!`);
          }}
          onImportProfiles={(imported) => {
            const byName = new Map<string, BrandVoiceProfile>();
            for (const p of brandVoices) byName.set(p.name.trim().toLowerCase(), p);
            for (const imp of imported) {
              const key = imp.name.trim().toLowerCase();
              const prev = byName.get(key);
              byName.set(key, prev ? { ...imp, id: prev.id } : imp);
            }
            const merged = [...byName.values()].slice(0, effectiveLimits.maxBrandVoices);
            saveBrandVoices(merged);
            setBrandVoices(merged);
            const firstImported = imported[0] ? byName.get(imported[0].name.trim().toLowerCase()) : null;
            if (firstImported) setActiveBrandId(firstImported.id);
            showToast(`Đã đồng bộ ${imported.length} Brand Voice từ tệp JSON!`);
          }}
          onDeleteProfile={(id) => {
            const next = deleteBrandVoice(id);
            setBrandVoices(next);
            if (activeBrandId === id) setActiveBrandId('');
            showToast('Đã xóa Brand Voice.');
          }}
          onRequestUpgrade={(reason) => {
            setShowBrandModal(false);
            if (saasAuthEnabled && !currentUser) openAuthGate('register', reason);
            else openUpgradeGate(reason);
          }}
          onClose={() => setShowBrandModal(false)}
        />
      )}

      {showAuthModal && (
        <AuthModal
          initialMode={authInitialMode}
          initialReferralCode={capturedRefCode}
          googleClientId={serverStatus?.growthConfig?.googleClientId || ''}
          reason={authReason}
          onSuccess={(u, msg) => {
            acceptSession(u);
            if(guestTransfer.current){setEditorTransfer({id:crypto.randomUUID(),seed:guestTransfer.current});guestTransfer.current=null}
            setShowAuthModal(false);
            setAuthReason(null);
            setCapturedRefCode('');
            try {
              sessionStorage.removeItem('vh_ref_code');
            } catch {
              // ignore
            }
            if (msg) showToast(msg);
          }}
          onClose={() => {
            guestTransfer.current=null;
            setShowAuthModal(false);
            setAuthReason(null);
          }}
        />
      )}

      <PublishKitModal
        open={showPublishModal}
        onClose={() => {setPublishFrom(null);setShowPublishModal(false)}}
        articleMarkdown={publishFrom?.text ?? (editedOutput.trim() || sourceText.trim())}
        keyword={publishFrom?.keyword ?? (keywordsList[0] || '')}
        seoTitle={publishFrom?.title}
        seoDescription={publishFrom?.description}
        user={currentUser}
        saasAuthEnabled={saasAuthEnabled}
        onRequireAuth={(reason) => {
          setShowPublishModal(false);
          openAuthGate('register', reason);
        }}
        onRequireUpgrade={(reason) => {
          setShowPublishModal(false);
          openUpgradeGate(reason);
        }}
        onToast={showToast}
      />

      {showPricingModal && (
        <PricingModal
          user={currentUser}
          zaloUrl={serverStatus?.growthConfig?.zaloUrl || 'https://zalo.me/0919113630'}
          reason={pricingReason}
          onOpenAuth={(mode, reason) => openAuthGate(mode, reason)}
          onPlanActivated={acceptSession}
          onToast={showToast}
          onClose={() => {
            setShowPricingModal(false);
            setPricingReason(null);
          }}
        />
      )}

      {showAccountModal && currentUser && (
        <AccountModal
          user={currentUser}
          onRefreshUser={refreshCurrentUser}
          onOpenPricing={() => openUpgradeGate()}
          onLogout={async () => {
            await logoutAccount();
            acceptSession(null);
            setShowAccountModal(false);
            showToast('Đã đăng xuất khỏi tài khoản.');
          }}
          onToast={showToast}
          onClose={() => setShowAccountModal(false)}
        />
      )}

      {showHistoryModal && (
        <HistoryModal
          items={historyItems}
          onRestore={(item) => {
            const restoredSource = item.sourceText || item.finalText;
            const restoredFinal = (item.finalText || '').trim();
            setSourceText(restoredSource);
            setKeywordsInput(item.keywords.join(', '));
            setManualAudit(null);
            setLastShareUrl(null);
            if (restoredFinal) {
              const beforeAudit = analyzeText(restoredSource, undefined, item.keywords, activeBannedPhrases);
              const afterAudit = analyzeText(restoredFinal, restoredSource, item.keywords, activeBannedPhrases);
              setEditedOutput(restoredFinal);
              setResult({
                beforeAudit,
                factSheet: item.factSheet || '',
                finalText: restoredFinal,
                afterAudit,
                criticVerdict: 'Khôi phục từ Lịch sử',
                passesUsed: 1,
                unfinishedParts: [],
              });
              setActiveRightTab('output');
            } else {
              setEditedOutput('');
              setResult(null);
            }
            switchAppTab('humanizer');
            showToast(`Đã khôi phục bài "${item.title}" từ lịch sử!`, 'info');
          }}
          onDelete={(id) => {
            setHistoryItems(deleteHistoryItem(id));
            showToast('Đã xóa mục khỏi lịch sử.');
          }}
          onClearAll={() => {
            clearArticleHistory();
            setHistoryItems([]);
            showToast('Đã xóa toàn bộ lịch sử bài viết cục bộ.');
          }}
          onClose={() => setShowHistoryModal(false)}
        />
      )}

      <a
        href={serverStatus?.growthConfig?.zaloUrl || 'https://zalo.me/0919113630'}
        target="_blank"
        rel="noopener noreferrer"
        className="floating-zalo-btn"
        aria-label="Hỗ trợ trực tiếp qua Zalo 0919 113 630"
        onClick={() => trackFunnelEvent('click_support', { source: 'floating_zalo' })}
      >
        <span className="floating-zalo-badge">Zalo</span>
        <span className="floating-zalo-text">Hỗ trợ · 0919 113 630</span>
      </a>

      <ToastNotice toast={toast} onDismiss={dismissToast} />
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
    <div className="modal-backdrop" data-clarity-mask="true" onClick={onClose}>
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
