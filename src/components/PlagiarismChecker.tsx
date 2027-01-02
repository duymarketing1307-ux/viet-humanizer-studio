import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardPaste,
  Copy,
  ExternalLink,
  FileSearch,
  FileUp,
  Globe,
  Link2,
  Lock,
  Plus,
  Quote,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { importDocumentFile } from '../engine/docFiles';
import { applyRichPasteToTextarea, formatRichPasteNotice, readRichClipboard } from '../engine/richFormat';
import RichMarkdownEditor from './RichMarkdownEditor';
import { ApiGateError, fixSingleSentence } from '../engine/humanizerClient';
import type { AuthUserProfile } from '../engine/plans';
import type { BrandVoiceProfile } from '../engine/studioStorage';
import { PenBotGuide, PenBotProgress, useSimulatedProgress, type ProgressStage } from './PenBotMascot';
import {
  extractDomain,
  formatCitation,
  isUrlExcluded,
  normTokens,
  runPlagiarismComparison,
  type CandidateSourceDoc,
  type PlagiarismReport,
  type PlagiarismSensitivity,
  type SentencePlagiarismMatch,
} from '../engine/plagiarism';

interface LocalCompareSource {
  id: string;
  title: string;
  url: string;
  text: string;
}

interface PlagiarismCheckerProps {
  initialText?: string;
  seedVersion?: number;
  model?: string;
  customGeminiKey?: string;
  serperApiKey?: string;
  activeBrandVoice?: BrandVoiceProfile | null;
  isAdmin?: boolean;
  user?: AuthUserProfile | null;
  saasAuthEnabled?: boolean;
  onRequireAuth?: (reason: string) => void;
  onRequireUpgrade?: (reason: string) => void;
  onQuotaUsed?: () => void;
  onReportReady?: (report: PlagiarismReport, checkedText: string) => void;
  onSendToHumanizer: (text: string) => void;
  onToast: (msg: string) => void;
}

const SAMPLE_PLAGIARISM_TEXT = `Thành phố Hồ Chí Minh là thành phố lớn nhất Việt Nam về dân số và quy mô kinh tế, đồng thời là một trong những trung tâm kinh tế, văn hóa và giáo dục quan trọng nhất cả nước. Nằm ở khu vực miền Nam, thành phố đóng vai trò là đầu tàu giao thương kết nối vùng Đông Nam Bộ với đồng bằng sông Cửu Long.

Trong khảo sát thực địa sáng thứ Hai tại đoạn đường 3 Tháng 2 gần nút giao Lê Hồng Phong, lượng xe máy dồn cục bộ từ 7h30 đến 8h15 nhưng thoát nhanh về hướng Lý Thường Kiệt nhờ mặt cắt đường rộng.`;

const PLAG_SCAN_STAGES: ProgressStage[] = [
  { atPct: 10, label: 'Đang đọc và phân tích câu văn...', detail: 'Bút Bot đang tách câu và lập bản đồ nội dung bài viết của bạn.' },
  { atPct: 34, label: 'Đang quét đối chiếu trên Internet...', detail: 'Đang tìm kiếm các trang web công khai có đoạn văn tương đồng.' },
  { atPct: 64, label: 'Đang so khớp chi tiết từng câu...', detail: 'Đối chiếu cả câu trùng nguyên văn lẫn câu diễn đạt gần giống.' },
  { atPct: 86, label: 'Đang tổng hợp báo cáo độ độc bản...', detail: 'Hoàn thiện tỷ lệ % trùng lặp, nguồn khớp và trích dẫn chuẩn.' },
];

const PLAG_FIX_SENT_STAGES: ProgressStage[] = [
  { atPct: 14, label: 'Bút Bot đang đọc câu trùng & đoạn nguồn...', detail: 'Giữ nguyên toàn bộ số liệu, tên riêng và mạch nghĩa gốc của câu.' },
  { atPct: 48, label: 'Đang viết lại câu mới tự nhiên, sạch đạo văn...', detail: 'Đảo hoàn toàn cấu trúc diễn đạt để tách biệt với nguồn gốc.' },
  { atPct: 82, label: 'Đang cập nhật trực tiếp vào bài viết...', detail: 'Cập nhật lại tỷ lệ độc bản và giữ nguyên 100% phần còn lại của bài.' },
];

export default function PlagiarismChecker({
  initialText = '',
  seedVersion = 0,
  model = 'gemini-4-hydrogen',
  customGeminiKey = '',
  serperApiKey = '',
  activeBrandVoice = null,
  isAdmin = false,
  user = null,
  saasAuthEnabled = false,
  onRequireAuth,
  onRequireUpgrade,
  onQuotaUsed,
  onReportReady,
  onSendToHumanizer,
  onToast,
}: PlagiarismCheckerProps) {
  const allowFetchUrl = !saasAuthEnabled || Boolean(user?.limits.allowFetchUrl);
  const allowExcludeUrls = !saasAuthEnabled || Boolean(user?.limits.allowExcludeUrls);
  const allowDocxPdf = !saasAuthEnabled || Boolean(user?.limits.allowUploadDocxPdf);
  const allowSurgicalFix = !saasAuthEnabled || Boolean(user?.limits.allowSurgicalFix);
  const maxCompareSources = !saasAuthEnabled ? 25 : user ? user.limits.maxCompareSources : 1;
  const [scanMode, setScanMode] = useState<'web' | 'compare'>('web');
  const [text, setText] = useState<string>(initialText);
  const [urlInput, setUrlInput] = useState<string>('');
  const [isImportingFile, setIsImportingFile] = useState<boolean>(false);
  const plagFileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (seedVersion > 0) {
      setText(initialText);
      setReport(null);
      setSelectedSentIdx(null);
      setSelectedSourceId(null);
      setErrorMsg(null);
    }
  }, [seedVersion, initialText]);
  const [skipBoilerplate, setSkipBoilerplate] = useState<boolean>(true);
  const [excludeUrlsInput, setExcludeUrlsInput] = useState<string>('');
  const [sensitivity, setSensitivity] = useState<PlagiarismSensitivity>('standard');

  // Local comparison mode sources (100% deterministic, zero quota)
  const [compareSources, setCompareSources] = useState<LocalCompareSource[]>([
    { id: 'ref-1', title: 'Bài nguồn đối chiếu #1', url: '', text: '' },
  ]);
  const [fetchingSourceId, setFetchingSourceId] = useState<string | null>(null);

  const [isFetchingUrl, setIsFetchingUrl] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStartedAt, setScanStartedAt] = useState<number | null>(null);
  const [fixingSentIdx, setFixingSentIdx] = useState<number | null>(null);
  const [fixStartedAt, setFixStartedAt] = useState<number | null>(null);
  const [fixedSentIndices, setFixedSentIndices] = useState<number[]>([]);
  const scanProg = useSimulatedProgress(isScanning, PLAG_SCAN_STAGES, 480);
  const fixProg = useSimulatedProgress(fixingSentIdx !== null, PLAG_FIX_SENT_STAGES, 320);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<PlagiarismReport | null>(null);
  const [selectedSentIdx, setSelectedSentIdx] = useState<number | null>(null);
  const [selectedSourceId, setSelectedSourceId] = useState<string | null>(null);

  const currentScan = useRef({ text, report });
  currentScan.current = { text, report };

  const wordCount = useMemo(() => normTokens(text).length, [text]);

  const excludeList = useMemo(
    () =>
      excludeUrlsInput
        .split(/[\n,]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    [excludeUrlsInput]
  );

  const handlePasteClipboard = async () => {
    try {
      const clip = await readRichClipboard();
      if (clip && clip.text.trim()) {
        setText(clip.text);
        setReport(null);
        setErrorMsg(null);
        onToast(formatRichPasteNotice(clip) || 'Đã dán văn bản từ clipboard!');
      } else {
        onToast('Clipboard hiện đang trống.');
      }
    } catch {
      setErrorMsg('Trình duyệt chặn đọc clipboard tự động — bạn hãy bấm Ctrl+V trực tiếp vào ô văn bản.');
    }
  };

  const handleFetchMainUrl = async () => {
    if (saasAuthEnabled && !user) {
      onRequireAuth?.('Đăng nhập hoặc đăng ký 15 giây (tặng ngay 7 ngày Pro 0đ) để dùng tính năng Lấy bài tự động từ URL!');
      return;
    }
    if (saasAuthEnabled && user && !user.limits.allowFetchUrl) {
      onRequireUpgrade?.('Tính năng Lấy bài tự động từ URL dành cho gói Dùng thử Pro / Pro / Premium.');
      return;
    }
    if (!urlInput.trim()) {
      setErrorMsg('Vui lòng nhập đường dẫn URL (ví dụ https://...) trước khi bấm Lấy bài.');
      return;
    }
    setErrorMsg(null);
    setIsFetchingUrl(true);
    try {
      const res = await fetch('/api/fetch-url', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlInput.trim(), skipBoilerplate }),
      });
      const data = (await res.json()) as {
        text?: string;
        title?: string;
        finalUrl?: string;
        wordCount?: number;
        truncated?: boolean;
        error?: string;
        code?: string;
      };
      if (!res.ok || !data.text) {
        if (data.code === 'AUTH_REQUIRED') onRequireAuth?.(data.error || 'Vui lòng đăng nhập.');
        else if (data.code === 'UPGRADE_REQUIRED' || data.code === 'QUOTA_EXCEEDED')
          onRequireUpgrade?.(data.error || 'Vui lòng nâng cấp gói.');
        throw new Error(data.error || `Không thể tải URL (HTTP ${res.status})`);
      }
      setText(data.text);
      setReport(null);
      // Auto-suggest excluding the fetched URL itself so checking an already-published URL doesn't self-flag!
      if (data.finalUrl && !excludeList.some((u) => data.finalUrl!.includes(u))) {
        setExcludeUrlsInput((prev) => (prev.trim() ? `${prev.trim()}\n${data.finalUrl}` : data.finalUrl!));
      }
      const exactWords = normTokens(data.text).length;
      const truncNote = data.truncated ? ' (đã lấy gọn 34.000 ký tự đầu để quét nhanh)' : '';
      onToast(`Đã lấy sạch nội dung (${exactWords} từ)${truncNote} và tự động thêm URL vào danh sách loại trừ!`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi khi tải nội dung từ URL.');
    } finally {
      setIsFetchingUrl(false);
    }
  };

  const handleFetchCompareSourceUrl = async (srcId: string, rawUrl: string) => {
    if (saasAuthEnabled && !user) {
      onRequireAuth?.('Đăng nhập miễn phí (tặng ngay 7 ngày Pro 0đ) để lấy nội dung bài đối thủ từ URL!');
      return;
    }
    if (saasAuthEnabled && user && !user.limits.allowFetchUrl) {
      onRequireUpgrade?.('Tính năng Lấy bài đối thủ từ URL dành cho gói Pro / Premium.');
      return;
    }
    if (!rawUrl.trim()) return;
    setFetchingSourceId(srcId);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/fetch-url', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: rawUrl.trim(), skipBoilerplate: true }),
      });
      const data = (await res.json()) as { text?: string; title?: string; finalUrl?: string; error?: string; code?: string };
      if (!res.ok || !data.text) {
        if (data.code === 'AUTH_REQUIRED') onRequireAuth?.(data.error || 'Vui lòng đăng nhập.');
        else if (data.code === 'UPGRADE_REQUIRED') onRequireUpgrade?.(data.error || 'Vui lòng nâng cấp gói.');
        throw new Error(data.error || `Không tải được nguồn đối chiếu (HTTP ${res.status})`);
      }
      setCompareSources((prev) =>
        prev.map((s) =>
          s.id === srcId
            ? { ...s, title: data.title || extractDomain(rawUrl), url: data.finalUrl || rawUrl, text: data.text! }
            : s
        )
      );
      onToast('Đã tải xong bài nguồn đối chiếu!');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không tải được URL nguồn đối chiếu.');
    } finally {
      setFetchingSourceId(null);
    }
  };

  const handleLoadSample = () => {
    setText(SAMPLE_PLAGIARISM_TEXT);
    setReport(null);
    setSelectedSentIdx(null);
    setSelectedSourceId(null);
    setErrorMsg(null);
    if (scanMode === 'compare') {
      setCompareSources([
        {
          id: 'ref-1',
          title: 'Wikipedia — Thành phố Hồ Chí Minh (Mẫu đối chiếu)',
          url: 'https://vi.wikipedia.org/wiki/Th%C3%A0nh_ph%E1%BB%91_H%E1%BB%93_Ch%C3%AD_Minh',
          text: 'Thành phố Hồ Chí Minh là thành phố lớn nhất Việt Nam về dân số và quy mô kinh tế, đồng thời là một trong những trung tâm kinh tế, văn hóa và giáo dục quan trọng nhất cả nước. Tọa lạc tại miền Nam, đô thị này đóng vai trò đầu tàu thương mại nối vùng Đông Nam Bộ tới đồng bằng sông Cửu Long.',
        },
      ]);
    }
    onToast('Đã nạp bài mẫu kiểm tra đạo văn (gồm 1 câu copy nguyên văn, 1 câu paraphrase và 1 câu độc bản)!');
  };

  function compareLocal(candidate: string) {
    const validDocs: CandidateSourceDoc[] = compareSources
      .filter((s) => s.text.trim().length >= 25)
      .map((s, idx) => ({
        id: s.id,
        url: s.url.trim() || `local://source-${idx + 1}`,
        domain: s.url.trim() ? extractDomain(s.url) : `Nguồn nội bộ #${idx + 1}`,
        title: s.title.trim() || `Bài nguồn đối chiếu #${idx + 1}`,
        text: s.text,
        verification: 'LOCAL_SOURCE',
      }));
    if (validDocs.length === 0) {
      setErrorMsg('Vui lòng dán nội dung (hoặc lấy từ URL) cho ít nhất 1 bài nguồn đối chiếu bên phải.');
      return null;
    }
    const effectiveCount = validDocs.filter((d) => !isUrlExcluded(d.url, excludeList)).length;
    const localRep = runPlagiarismComparison({
      inputText: candidate,
      candidateDocs: validDocs,
      mode: 'compare',
      sensitivity,
      excludedUrls: excludeList,
      webSearchProvider: `Đối chiếu trực tiếp ${effectiveCount} nguồn cục bộ (100% chính xác)`,
    });
    return localRep;
  }

  function showComparison(checked: PlagiarismReport, candidate: string) {
    setReport(checked);
    const first = checked.sentences.find(s => s.kind !== 'UNIQUE');
    setSelectedSentIdx(first?.sentenceIndex ?? null);
    setSelectedSourceId(first?.sourceId ?? null);
    onReportReady?.(checked, candidate);
  }

  const handleRunScan = async () => {
    if (wordCount < 8) {
      setErrorMsg('Nội dung quá ngắn (cần tối thiểu 8 từ để quét đạo văn chính xác).');
      return;
    }
    if (scanMode === 'web' && text.length > 75000) {
      setErrorMsg('Văn bản vượt quá giới hạn 75.000 ký tự cho chế độ Quét Web. Hãy chia nhỏ văn bản hoặc chuyển sang So sánh Nguồn Trực Tiếp.');
      return;
    }
    setErrorMsg(null);
    setSelectedSentIdx(null);
    setSelectedSourceId(null);

    if (scanMode === 'compare') {
      const localRep = compareLocal(text);
      if (!localRep) return;
      showComparison(localRep, text);
      setFixedSentIndices([]);
      onToast(`Hoàn tất đối chiếu: ${localRep.overallPlagiarismPct}% trùng lặp · ${localRep.uniquePct}% độc bản!`);
      return;
    }

    if (saasAuthEnabled && !serperApiKey.trim()) {
      if (!user) {
        onRequireAuth?.(
          'Đăng nhập hoặc tạo tài khoản miễn phí (15 giây — tặng ngay 7 ngày Pro với 10 lượt Check Đạo Văn Google Web!) để quét Google Việt Nam.'
        );
        return;
      }
      if (!user.limits.allowExcludeUrls && excludeList.length > 0) {
        onRequireUpgrade?.('Tính năng Loại trừ URL (Exclude URLs) chỉ mở từ gói Dùng thử Pro / Pro / Premium.');
        return;
      }
    }

    setScanStartedAt(Date.now());
    setIsScanning(true);
    setFixedSentIndices([]);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (customGeminiKey.trim()) headers['X-Custom-Api-Key'] = customGeminiKey.trim();
      if (serperApiKey.trim()) headers['X-Serper-Api-Key'] = serperApiKey.trim();

      const res = await fetch('/api/plagiarism', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          text,
          sensitivity,
          excludeUrls: excludeList,
          maxQueries: 8,
        }),
      });
      const data = (await res.json()) as PlagiarismReport & { error?: string; code?: string };
      if (!res.ok) {
        if (data.code === 'AUTH_REQUIRED') onRequireAuth?.(data.error || 'Vui lòng đăng nhập để quét đạo văn Google Web.');
        else if (data.code === 'QUOTA_EXCEEDED' || data.code === 'UPGRADE_REQUIRED')
          onRequireUpgrade?.(data.error || 'Bạn đã chạm hạn mức gói hiện tại.');
        throw new Error(data.error || `Lỗi máy chủ quét đạo văn (HTTP ${res.status})`);
      }
      setReport(data);
      const firstHit = data.sentences.find((s) => s.kind !== 'UNIQUE');
      if (firstHit) {
        setSelectedSentIdx(firstHit.sentenceIndex);
        setSelectedSourceId(firstHit.sourceId);
      }
      onReportReady?.(data,text);
      onQuotaUsed?.();
      onToast(
        `Đã quét ${data.sourcesScannedCount} nguồn web: ${data.overallPlagiarismPct}% trùng lặp · ${data.uniquePct}% độc bản!`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Lỗi kết nối máy chủ kiểm tra đạo văn.');
    } finally {
      setIsScanning(false);
    }
  };

  const handleSurgicalFixSentence = async (sent: SentencePlagiarismMatch) => {
    if (saasAuthEnabled && !customGeminiKey.trim()) {
      if (!user) {
        onRequireAuth?.('Đăng nhập miễn phí (tặng ngay 7 ngày Pro) để dùng nút Sửa nhanh từng câu đạo văn trong 4 giây!');
        return;
      }
      if (!allowSurgicalFix) {
        onRequireUpgrade?.('Tính năng Sửa riêng từng câu đạo văn 1 chạm dành cho gói Dùng thử Pro / Pro / Premium / Agency.');
        return;
      }
    }
    setFixStartedAt(Date.now());
    setFixingSentIdx(sent.sentenceIndex);
    setErrorMsg(null);
    try {
      const { rewritten } = await fixSingleSentence({
        sentence: sent.text,
        mode: 'plagiarism',
        sourceExcerpt: sent.sourceExcerpt || sent.matchedPhrase,
        brandVoice: activeBrandVoice,
        config: { provider: 'gemini', model, customApiKey: customGeminiKey },
      });
      if (currentScan.current.text !== text || currentScan.current.report !== report) return;
      if (rewritten === sent.text) {
        onToast('AI trả lại nguyên câu. Kết quả đối chiếu vẫn giữ nguyên.');
        return;
      }
      const start = text.indexOf(sent.text);
      if (start < 0 || start !== text.lastIndexOf(sent.text)) {
        setErrorMsg('Chưa xác định được duy nhất vị trí câu trong bản gốc. Hãy chỉnh sửa văn bản và quét lại.');
        return;
      }
      const next = text.slice(0, start) + rewritten + text.slice(start + sent.text.length);
      setText(next);
      setFixedSentIndices(prev => [...new Set([...prev, sent.sentenceIndex])]);
      const checked = scanMode === 'compare' ? compareLocal(next) : null;
      if (checked) {
        showComparison(checked, next);
        onToast('Đã viết lại câu và đối chiếu lại bài với nguồn đã nhập.');
      } else {
        setReport(null);
        setSelectedSentIdx(null);
        setSelectedSourceId(null);
        onToast('Đã viết lại câu. Hãy quét lại để kiểm tra bản vừa sửa.');
      }
    } catch (err) {
      if (err instanceof ApiGateError) {
        if (err.code === 'AUTH_REQUIRED') onRequireAuth?.(err.message);
        else if (err.code === 'UPGRADE_REQUIRED' || err.code === 'QUOTA_EXCEEDED') onRequireUpgrade?.(err.message);
      }
      setErrorMsg(err instanceof Error ? err.message : 'Không thể sửa câu này lúc này.');
    } finally {
      setFixingSentIdx(null);
      setFixStartedAt(null);
    }
  };

  const activeSentence: SentencePlagiarismMatch | null = useMemo(() => {
    if (!report || selectedSentIdx === null) return null;
    return report.sentences.find((s) => s.sentenceIndex === selectedSentIdx) || null;
  }, [report, selectedSentIdx]);

  const plagColor =
    !report
      ? '#64748b'
      : report.overallPlagiarismPct <= 10
        ? '#10B981'
        : report.overallPlagiarismPct <= 25
          ? '#F59E0B'
          : '#EF4444';

  const plagArcTotal = 282.74;
  const plagArcFill = report ? Number(((plagArcTotal * report.overallPlagiarismPct) / 100).toFixed(2)) : 0;

  return (
    <div className="plag-shell">
      {/* Mode & Controls Card (Quetext-inspired DeepSearch Bar) */}
      <section className="panel" style={{ marginBottom: 18 }}>
        <div className="plag-mode-row">
          <div className="tabs" style={{ marginBottom: 0 }}>
            <button
              type="button"
              className={`tab-btn ${scanMode === 'web' ? 'active' : ''}`}
              onClick={() => {
                setScanMode('web');
                setReport(null);
              }}
            >
              <Globe size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              Quét trên Internet
            </button>
            <button
              type="button"
              className={`tab-btn ${scanMode === 'compare' ? 'active' : ''}`}
              onClick={() => {
                setScanMode('compare');
                setReport(null);
              }}
            >
              <FileSearch size={14} style={{ verticalAlign: '-2px', marginRight: 5 }} />
              So sánh với bài mẫu / đối thủ
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <label htmlFor="plag-sensitivity" className="field-label" style={{ marginBottom: 0 }}>
              Mức kiểm tra:
            </label>
            <select
              id="plag-sensitivity"
              className="text-input"
              style={{ width: 'auto', padding: '7px 12px', fontSize: 13 }}
              value={sensitivity}
              onChange={(e) => setSensitivity(e.target.value as PlagiarismSensitivity)}
            >
              <option value="standard">Cân bằng (Khuyên dùng)</option>
              <option value="strict">Chặt chẽ (Học thuật / Báo chí)</option>
              <option value="relaxed">Linh hoạt (Nhiều tên riêng / BĐS)</option>
            </select>
          </div>
        </div>

        {/* Fetch via URL Bar (like Quetext bottom bar) */}
        <div className="plag-url-bar">
          <div style={{ flex: 1, minWidth: 220 }}>
            <label className="field-label" htmlFor="plag-fetch-url">
              Kiểm tra đạo văn trực tiếp từ URL (tùy chọn)
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                id="plag-fetch-url"
                className="text-input"
                placeholder="https://example.com/bai-viet-can-kiem-tra"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
              />
                <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => void handleFetchMainUrl()}
                disabled={isFetchingUrl || isScanning}
              >
                {allowFetchUrl ? <Link2 size={14} /> : <Lock size={13} />} {isFetchingUrl ? 'Đang lấy...' : 'Lấy bài'}
              </button>
            </div>
            <label className="plag-check-line">
              <input
                type="checkbox"
                checked={skipBoilerplate}
                onChange={(e) => setSkipBoilerplate(e.target.checked)}
              />
              <span>Khi lấy bài từ URL, tự động bỏ qua header, menu điều hướng và footer</span>
            </label>
          </div>

          <div style={{ flex: 1, minWidth: 220 }}>
            <label className="field-label" htmlFor="plag-exclude-urls">
              Loại trừ URL / Tên miền (Exclude URLs {!allowExcludeUrls ? '· Pro / Trial 7 ngày' : ''})
            </label>
            <input
              id="plag-exclude-urls"
              className="text-input"
              placeholder="Ví dụ: webcuaban.com, https://site.vn/bai-goc (cách nhau dấu phẩy)"
              value={excludeUrlsInput}
              onChange={(e) => setExcludeUrlsInput(e.target.value)}
            />
            <div style={{ fontSize: 11.5, color: '#64748b', marginTop: 4 }}>
              Tự động bỏ qua các trang thuộc tên miền/URL này khỏi điểm % trùng lặp.
            </div>
          </div>
        </div>
      </section>

      {errorMsg && <div className="error-box">{errorMsg}</div>}

      {/* Main 2-Column Plagiarism Workspace */}
      <div className="workspace-grid">
        {/* Left Panel: Input Editor OR Interactive ColorGrade Highlighted View */}
        <div className="panel">
          <div className="panel-head">
            <div className="panel-title">
              <FileSearch size={17} color="#7444fd" />{' '}
              {report ? 'Đoạn văn đã bôi màu (Bấm câu bôi màu để xem nguồn trùng)' : 'Nội dung cần kiểm tra đạo văn'}
            </div>
            <span className="meta-pill">{wordCount} từ</span>
          </div>

          {!report ? (
            <RichMarkdownEditor
              id="plag-main-textarea"
              ariaLabel="Văn bản cần kiểm tra đạo văn"
              placeholder="Dán bài viết từ Word / Google Docs vào đây (tự động giữ nguyên H1, H2, H3...) hoặc nhập đường dẫn bài viết phía trên rồi bấm 'Lấy bài'...&#10;&#10;Hệ thống tự động phát hiện cả đoạn trùng nguyên văn lẫn câu viết lại gần giống."
              value={text}
              onChange={setText}
              onRichPaste={(res) => {
                const notice = formatRichPasteNotice(res);
                if (notice) onToast(notice);
              }}
            />
          ) : (
            <div className="colorgrade-box" aria-label="Kết quả bôi màu đoạn trùng lặp">
              <div className="cg-legend">
                <span className="cg-dot-lbl">
                  <span className="cg-swatch cg-exact" /> Trùng nguyên văn ({report.exactSentenceCount} câu)
                </span>
                <span className="cg-dot-lbl">
                  <span className="cg-swatch cg-para" /> Paraphrase gần ({report.paraphraseSentenceCount} câu)
                </span>
                <span className="cg-dot-lbl">
                  <span className="cg-swatch cg-uniq" /> Độc bản ({report.uniqueSentenceCount} câu)
                </span>
              </div>

              <div className="cg-prose">
                {report.sentences.map((s) => {
                  const isMatch = s.kind !== 'UNIQUE';
                  const isSelected = selectedSentIdx === s.sentenceIndex;
                  const isSourceHighlighted = selectedSourceId !== null && s.sourceId === selectedSourceId;
                  const cls =
                    s.kind === 'EXACT'
                      ? 'cg-sent cg-sent-exact'
                      : s.kind === 'PARAPHRASE'
                        ? 'cg-sent cg-sent-para'
                        : 'cg-sent cg-sent-uniq';
                  return (
                    <span
                      key={s.sentenceIndex}
                      role={isMatch ? 'button' : undefined}
                      tabIndex={isMatch ? 0 : undefined}
                      aria-pressed={isMatch ? isSelected : undefined}
                      aria-label={
                        isMatch
                          ? `Câu ${s.sentenceIndex}: ${s.kind === 'EXACT' ? 'Trùng nguyên văn' : 'Paraphrase gần'} ${s.similarityPct}% từ ${s.sourceDomain}`
                          : undefined
                      }
                      className={`${cls} ${isSelected ? 'cg-selected' : ''} ${isSourceHighlighted ? 'cg-src-focus' : ''}`}
                      onClick={() => {
                        if (isMatch) {
                          setSelectedSentIdx(isSelected ? null : s.sentenceIndex);
                          setSelectedSourceId(isSelected ? null : s.sourceId);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (isMatch && (e.key === 'Enter' || e.key === ' ')) {
                          e.preventDefault();
                          setSelectedSentIdx(isSelected ? null : s.sentenceIndex);
                          setSelectedSourceId(isSelected ? null : s.sourceId);
                        }
                      }}
                      title={
                        isMatch
                          ? `${s.kind === 'EXACT' ? 'Trùng nguyên văn' : 'Paraphrase gần'} ${s.similarityPct}% — ${s.sourceDomain}`
                          : 'Độc bản'
                      }
                    >
                      {s.text}{' '}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          <div className="panel-foot">
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {report ? (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    setReport(null);
                    setSelectedSentIdx(null);
                    setSelectedSourceId(null);
                  }}
                >
                  Chỉnh sửa văn bản
                </button>
              ) : (
                <>
                  <input
                    id="plagiarism-doc-upload"
                    ref={plagFileRef}
                    type="file"
                    accept=".docx,.pdf,.txt,.md"
                    style={{ display: 'none' }}
                    aria-label="Tải tệp Word .docx hoặc PDF để kiểm tra đạo văn"
                    onChange={async (e: ChangeEvent<HTMLInputElement>) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      const isRichDoc = /\.(docx|pdf)$/i.test(file.name);
                      if (isRichDoc && !allowDocxPdf) {
                        const msg =
                          'Tải tệp Word (.docx) và PDF mở từ gói Dùng thử Pro 7 ngày (0đ) / Pro / Premium. Gói Free hỗ trợ tải .txt/.md.';
                        if (!user) onRequireAuth?.(msg);
                        else onRequireUpgrade?.(msg);
                        return;
                      }
                      setIsImportingFile(true);
                      setErrorMsg(null);
                      try {
                        const parsed = await importDocumentFile(file);
                        setText(parsed.text);
                        setReport(null);
                        onToast(`Đã nhập tệp ${parsed.fileName} (${normTokens(parsed.text).length} từ) để check đạo văn!`);
                      } catch (err) {
                        setErrorMsg(err instanceof Error ? err.message : 'Không thể đọc tệp tải lên.');
                      } finally {
                        setIsImportingFile(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={isImportingFile}
                    onClick={() => plagFileRef.current?.click()}
                  >
                    {allowDocxPdf ? <FileUp size={14} /> : <Lock size={13} />}{' '}
                    {isImportingFile ? 'Đang đọc...' : 'Tải .docx / .pdf'}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => void handlePasteClipboard()}>
                    <ClipboardPaste size={14} /> Dán (Paste)
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm suggest-pill" onClick={handleLoadSample}>
                    <Sparkles size={14} className="suggest-spark" /> Dùng bài mẫu đạo văn
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      setText('');
                      setReport(null);
                      setErrorMsg(null);
                    }}
                  >
                    Xóa trắng
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void handleRunScan()}
              disabled={isScanning}
            >
              <FileSearch size={16} />{' '}
              {isScanning
                ? `Đang quét (${scanProg.percent}%)...`
                : scanMode === 'web'
                  ? 'Kiểm tra Đạo văn ngay'
                  : 'So sánh Nguồn ngay'}
            </button>
          </div>
        </div>

        {/* Right Panel: Local Reference Sources (in Compare Mode before scan) OR Plagiarism Report */}
        <div className="panel">
          {scanMode === 'compare' && !report ? (
            <>
              <div className="panel-head">
                <div className="panel-title">
                  <Globe size={17} color="#10b981" /> Bài nguồn đối chiếu ({compareSources.length} nguồn)
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    if (compareSources.length >= maxCompareSources) {
                      const msg = `Gói hiện tại hỗ trợ đối chiếu tối đa ${maxCompareSources} nguồn cùng lúc. Nâng cấp gói Pro (10 nguồn) hoặc Premium (25 nguồn) để so sánh nhiều đối thủ hơn!`;
                      if (saasAuthEnabled && !user) onRequireAuth?.(msg);
                      else onRequireUpgrade?.(msg);
                      return;
                    }
                    setCompareSources((prev) => [
                      ...prev,
                      { id: `ref-${Date.now()}`, title: `Bài nguồn đối chiếu #${prev.length + 1}`, url: '', text: '' },
                    ]);
                  }}
                >
                  <Plus size={14} /> Thêm nguồn ({compareSources.length}/{maxCompareSources})
                </button>
              </div>
              <div className="compare-src-list">
                {compareSources.map((src, idx) => (
                  <div key={src.id} className="compare-src-card">
                    <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                      <input
                        id={`plag-src-url-${idx + 1}`}
                        aria-label={`URL bài nguồn đối chiếu số ${idx + 1}`}
                        className="text-input"
                        style={{ padding: '7px 10px', fontSize: 12.5 }}
                        placeholder={`URL đối thủ #${idx + 1} (tùy chọn — bấm Lấy bài)`}
                        value={src.url}
                        onChange={(e) =>
                          setCompareSources((prev) =>
                            prev.map((s) => (s.id === src.id ? { ...s, url: e.target.value } : s))
                          )
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={!src.url.trim() || fetchingSourceId === src.id}
                        onClick={() => void handleFetchCompareSourceUrl(src.id, src.url)}
                      >
                        <Link2 size={13} /> {fetchingSourceId === src.id ? '...' : 'Lấy bài'}
                      </button>
                      {compareSources.length > 1 && (
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          title={`Xóa nguồn đối chiếu #${idx + 1}`}
                          aria-label={`Xóa nguồn #${idx + 1}`}
                          onClick={() => setCompareSources((prev) => prev.filter((s) => s.id !== src.id))}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                    <textarea
                      id={`plag-src-text-${idx + 1}`}
                      aria-label={`Nội dung bài nguồn đối chiếu số ${idx + 1}`}
                      className="editor-textarea"
                      style={{ minHeight: 165 }}
                      placeholder={`Dán nội dung bài gốc / bài đối thủ #${idx + 1} vào đây (tự động giữ định dạng Word / Docs) để so khớp chính xác 100%...`}
                      value={src.text}
                      onPaste={(e) =>
                        applyRichPasteToTextarea(
                          e,
                          src.text,
                          (nextText) =>
                            setCompareSources((prev) =>
                              prev.map((s) => (s.id === src.id ? { ...s, text: nextText } : s))
                            ),
                          {
                            onRichPaste: (res) => {
                              const notice = formatRichPasteNotice(res);
                              if (notice) onToast(notice);
                            },
                          }
                        )
                      }
                      onChange={(e) =>
                        setCompareSources((prev) =>
                          prev.map((s) => (s.id === src.id ? { ...s, text: e.target.value } : s))
                        )
                      }
                    />
                  </div>
                ))}
              </div>
            </>
          ) : report ? (
            <>
              <div className="panel-head">
                <div className="panel-title">
                  <ShieldAlert size={17} color={plagColor} /> Báo cáo Kiểm tra Đạo văn
                </div>
                <span className="meta-pill">
                  Đã đối chiếu {report.sourcesScannedCount} nguồn · {report.checkedSentences} câu
                </span>
              </div>

              {report.warningNote && (
                <div className="plag-warn-box">
                  <AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{report.warningNote}</span>
                </div>
              )}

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
                      stroke={plagColor}
                      strokeWidth="18"
                      strokeLinecap="round"
                      strokeDasharray={`${plagArcFill} ${plagArcTotal}`}
                    />
                    <text x="110" y="74" textAnchor="middle" fontSize="12" fontWeight="700" fill="#475569">
                      Tỷ lệ đạo văn
                    </text>
                    <text x="110" y="106" textAnchor="middle" fontSize="30" fontWeight="800" fill="#0f172a">
                      {report.overallPlagiarismPct}%
                    </text>
                  </svg>
                </div>

                <div className="score-summary">
                  <div
                    className={`ff-badge ${
                      report.overallPlagiarismPct <= 10
                        ? 'ff-ok'
                        : report.overallPlagiarismPct <= 25
                          ? 'ff-warn'
                          : 'ff-bad'
                    }`}
                  >
                    <CheckCircle2 size={15} /> Độc bản (Unique): {report.uniquePct}%
                  </div>
                  <div style={{ fontSize: 12.5, color: '#475569' }}>
                    Nguyên văn: <strong style={{ color: '#dc2626' }}>{report.exactMatchPct}%</strong> ({report.exactSentenceCount}{' '}
                    câu) · Paraphrase gần: <strong style={{ color: '#d97706' }}>{report.paraphraseMatchPct}%</strong> (
                    {report.paraphraseSentenceCount} câu)
                  </div>
                  {isAdmin && (
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      Động cơ quét (Admin): <strong>{report.webSearchProvider}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Active sentence side-by-side comparison + 1-Click Surgical Fix */}
              {activeSentence && activeSentence.kind !== 'UNIQUE' && (
                <div className="plag-compare-callout">
                  <div className="plag-callout-head">
                    <strong>
                      Câu #{activeSentence.sentenceIndex} —{' '}
                      {activeSentence.kind === 'EXACT' ? 'Trùng nguyên văn' : 'Paraphrase gần'} ({activeSentence.similarityPct}%)
                    </strong>
                    <span className="status-tick-pill">
                      {activeSentence.verification === 'FULL_PAGE'
                        ? '✓ Đối chiếu toàn văn trang gốc'
                        : activeSentence.verification === 'LOCAL_SOURCE'
                          ? '✓ Đối chiếu nguồn nội bộ'
                          : 'Đối chiếu trích đoạn web'}
                    </span>
                  </div>
                  <div className="plag-side-grid">
                    <div>
                      <div className="field-label">Câu của bạn</div>
                      <div className="plag-snippet-box">{activeSentence.text}</div>
                    </div>
                    <div>
                      <div className="field-label">Đoạn khớp trên nguồn ({activeSentence.sourceDomain})</div>
                      <div className="plag-snippet-box plag-snippet-src">
                        {activeSentence.sourceExcerpt || activeSentence.matchedPhrase}
                      </div>
                    </div>
                  </div>
                  <div className="surgical-fix-bar">
                    <span className="surgical-fix-hint">
                      Viết lại riêng câu này để gỡ trùng lặp ngay mà giữ nguyên 100% phần còn lại của bài:
                    </span>
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={fixingSentIdx !== null}
                      onClick={() => void handleSurgicalFixSentence(activeSentence)}
                    >
                      {allowSurgicalFix ? <Wand2 size={13} /> : <Lock size={13} />}{' '}
                      {fixingSentIdx === activeSentence.sentenceIndex
                        ? `Đang viết lại câu #${activeSentence.sentenceIndex} (${fixProg.percent}%)...`
                        : 'Sửa riêng câu đạo văn này'}
                    </button>
                  </div>
                  {fixingSentIdx === activeSentence.sentenceIndex && (
                    <PenBotProgress
                      compact
                      title={fixProg.label}
                      detail={fixProg.detail}
                      percent={fixProg.percent}
                      startedAt={fixStartedAt ?? undefined}
                      estimatedTotalSec={12}
                      milestones={['Phân tích câu', 'Viết lại mới', 'Cập nhật bài']}
                      activeMilestoneIdx={fixProg.stageIndex}
                    />
                  )}
                </div>
              )}

              {fixedSentIndices.length > 0 && (
                <div className="plag-empty-ok" style={{ marginTop: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span>
                    ✓ Đã viết lại tại chỗ {fixedSentIndices.length} câu — nội dung bài viết bên trái đã được tự động cập nhật!
                  </span>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => {
                      void navigator.clipboard.writeText(text);
                      onToast('Đã sao chép bài viết đã sửa.');
                    }}
                  >
                    <Copy size={13} /> Copy bài đã sửa
                  </button>
                </div>
              )}

              {/* Matched Sources List */}
              <div style={{ marginTop: 12 }}>
                <div className="field-label">
                  Nguồn trùng khớp phát hiện ({report.sources.length} nguồn)
                </div>
                {report.sources.length === 0 ? (
                  <div className="plag-empty-ok">
                    ✓ Không phát hiện đoạn sao chép nguyên văn hoặc paraphrase trùng khớp trong {report.sourcesScannedCount} nguồn đã đối chiếu!
                  </div>
                ) : (
                  <div className="plag-source-list">
                    {report.sources.map((src) => {
                      const isActive = selectedSourceId === src.id;
                      return (
                        <div
                          key={src.id}
                          role="button"
                          tabIndex={0}
                          aria-pressed={isActive}
                          aria-label={`Chọn nguồn ${src.title} (${src.contributionPct}% trùng khớp) để tô sáng câu tương ứng`}
                          className={`plag-src-card ${isActive ? 'active' : ''}`}
                          onClick={() => {
                            setSelectedSourceId(isActive ? null : src.id);
                            setSelectedSentIdx(isActive ? null : src.sentenceIndices[0] ?? null);
                          }}
                          onKeyDown={(e) => {
                            if ((e.key === 'Enter' || e.key === ' ') && !(e.target as HTMLElement).closest('.plag-src-actions')) {
                              e.preventDefault();
                              setSelectedSourceId(isActive ? null : src.id);
                              setSelectedSentIdx(isActive ? null : src.sentenceIndices[0] ?? null);
                            }
                          }}
                        >
                          <div className="plag-src-top">
                            <div style={{ minWidth: 0 }}>
                              <div className="plag-src-title">{src.title}</div>
                              <div className="plag-src-meta">
                                <span>{src.domain}</span> ·{' '}
                                <span>
                                  {src.exactSentences} nguyên văn, {src.paraphraseSentences} paraphrase
                                </span>{' '}
                                ·{' '}
                                <span>
                                  {src.verification === 'FULL_PAGE'
                                    ? 'Toàn văn web'
                                    : src.verification === 'LOCAL_SOURCE'
                                      ? 'Nguồn cục bộ'
                                      : 'Snippet'}
                                </span>
                              </div>
                            </div>
                            <span className="plag-pct-pill">{src.contributionPct}%</span>
                          </div>
                          {src.topExcerpt && <div className="plag-src-excerpt">“{src.topExcerpt}”</div>}
                          <div className="plag-src-actions" onClick={(e) => e.stopPropagation()}>
                            {src.url.startsWith('http') && (
                              <a href={src.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm">
                                <ExternalLink size={12} /> Mở nguồn
                              </a>
                            )}
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                void navigator.clipboard.writeText(formatCitation(src, 'apa'));
                                onToast('Đã sao chép trích dẫn chuẩn APA!');
                              }}
                            >
                              <Quote size={12} /> Trích dẫn APA
                            </button>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={() => {
                                void navigator.clipboard.writeText(formatCitation(src, 'web'));
                                onToast('Đã sao chép link nguồn tham khảo!');
                              }}
                            >
                              <Copy size={12} /> Copy nguồn
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* 1-Click Magic Bridge to Humanizer */}
              {report.overallPlagiarismPct > 0 && (
                <div style={{ marginTop: 14, display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => onSendToHumanizer(text)}
                  >
                    <Wand2 size={14} /> Đưa sang Viết lại tự nhiên
                  </button>
                </div>
              )}
            </>
          ) : isScanning ? (
            <PenBotProgress
              title={scanProg.label}
              detail={scanProg.detail}
              percent={scanProg.percent}
              startedAt={scanStartedAt ?? undefined}
              estimatedTotalSec={20}
              milestones={['Phân tích câu', 'Quét Internet', 'So khớp nguồn', 'Báo cáo']}
              activeMilestoneIdx={scanProg.stageIndex}
            />
          ) : (
            <PenBotGuide
              headline="Sẵn sàng kiểm tra độ độc bản"
              tip="Dán bài viết hoặc tải tệp Word/PDF bên trái, sau đó bấm “Kiểm tra Đạo văn ngay” — kết quả bôi màu & nguồn trùng sẽ hiện ngay tại đây."
            />
          )}
        </div>
      </div>
    </div>
  );
}
