import { useEffect, useState } from 'react';
import { Check } from 'lucide-react';

export interface ProgressStage {
  atPct: number;
  label: string;
  detail: string;
}

/**
 * Smooth progress timer for async server calls (Plagiarism Web, SERP Top 5, URL Fetch)
 * so the user always sees live movement and knows approximately when it finishes.
 */
export function useSimulatedProgress(
  active: boolean,
  stages: ProgressStage[],
  intervalMs = 420
): { percent: number; label: string; detail: string; stageIndex: number } {
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    if (!active) {
      setPercent(0);
      return;
    }
    setPercent(stages[0]?.atPct ?? 8);
    const id = window.setInterval(() => {
      setPercent((prev) => {
        if (prev >= 93) return 93;
        const step = prev < 35 ? 4 : prev < 65 ? 3 : prev < 82 ? 2 : 1;
        return Math.min(93, prev + step);
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs, stages]);

  let stageIndex = 0;
  for (let i = 0; i < stages.length; i++) {
    if (percent >= stages[i].atPct) stageIndex = i;
  }
  const cur = stages[stageIndex] || { atPct: 0, label: 'Đang xử lý...', detail: '' };
  return { percent, label: cur.label, detail: cur.detail, stageIndex };
}

/**
 * Animated SVG Virtual Pen Robot Mascot ("Bút Bot") matching Niotech violet + mint palette.
 */
export function PenBotAvatar({
  mood = 'idle',
  size = 76,
}: {
  mood?: 'idle' | 'working' | 'happy';
  size?: number;
}) {
  return (
    <div
      className={`penbot-avatar penbot-mood-${mood}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 110 110" width={size} height={size} fill="none">
        <defs>
          <linearGradient id="pbBodyGrad" x1="28" y1="18" x2="82" y2="86" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8b5cf6" />
            <stop offset="55%" stopColor="#7444fd" />
            <stop offset="100%" stopColor="#4f46e5" />
          </linearGradient>
          <linearGradient id="pbNibGrad" x1="42" y1="74" x2="68" y2="98" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#fcd34d" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
          <linearGradient id="pbGlowGrad" x1="20" y1="20" x2="90" y2="90" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7444fd" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#10b981" stopOpacity="0.24" />
          </linearGradient>
        </defs>

        {/* Soft ambient halo */}
        <circle cx="55" cy="54" r="45" fill="url(#pbGlowGrad)" className="penbot-halo" />

        {/* Ground shadow */}
        <ellipse cx="55" cy="102" rx="22" ry="4.5" fill="rgba(116, 68, 253, 0.16)" className="penbot-shadow" />

        {/* Floating robot-pen group */}
        <g className="penbot-body">
          {/* Antenna */}
          <line x1="55" y1="15" x2="55" y2="25" stroke="#7444fd" strokeWidth="3" strokeLinecap="round" />
          <circle cx="55" cy="12" r="5" fill="#10b981" className="penbot-orb-tip" />
          <circle cx="53.5" cy="10.5" r="1.6" fill="#ecfdf5" />

          {/* Left & Right tiny floating fins / wings */}
          <rect x="21" y="45" width="9" height="17" rx="4.5" fill="#a78bfa" />
          <rect x="80" y="45" width="9" height="17" rx="4.5" fill="#a78bfa" />

          {/* Main Fountain-Pen Robot Barrel / Head */}
          <path
            d="M32 42 C32 29 42 23 55 23 C68 23 78 29 78 42 L75 68 C74 74 68 78 55 78 C42 78 36 74 35 68 Z"
            fill="url(#pbBodyGrad)"
          />
          {/* Subtle metallic sheen */}
          <path
            d="M39 30 C43 26.5 49 25.5 55 25.5"
            stroke="rgba(255,255,255,0.45)"
            strokeWidth="2.5"
            strokeLinecap="round"
          />

          {/* Metallic collar ring */}
          <rect x="37" y="71" width="36" height="5.5" rx="2.75" fill="#e0e7ff" />

          {/* Golden Fountain-Pen Nib Tip */}
          <path d="M44 76.5 L66 76.5 L55 96 Z" fill="url(#pbNibGrad)" />
          <line x1="55" y1="81" x2="55" y2="95" stroke="#92400e" strokeWidth="1.8" strokeLinecap="round" />
          <circle cx="55" cy="82" r="2.2" fill="#92400e" />

          {/* Visor screen */}
          <rect x="37" y="37" width="36" height="24" rx="11" fill="#1e1b4b" />

          {/* Expressive Eyes */}
          {mood === 'happy' ? (
            <>
              <path d="M43 49 Q47 43 51 49" stroke="#34d399" strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d="M59 49 Q63 43 67 49" stroke="#34d399" strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d="M51 55 Q55 58 59 55" stroke="#a7f3d0" strokeWidth="2" strokeLinecap="round" fill="none" />
            </>
          ) : mood === 'working' ? (
            <g className="penbot-eyes-scan">
              <rect x="43" y="45" width="7" height="7" rx="3.5" fill="#38bdf8" />
              <rect x="60" y="45" width="7" height="7" rx="3.5" fill="#34d399" />
              <circle cx="45.2" cy="47.2" r="1.5" fill="#ffffff" />
              <circle cx="62.2" cy="47.2" r="1.5" fill="#ffffff" />
              <path d="M50 55.5 Q55 57.5 60 55.5" stroke="#93c5fd" strokeWidth="2" strokeLinecap="round" fill="none" />
            </g>
          ) : (
            <g className="penbot-eyes-blink">
              <circle cx="47" cy="48.5" r="3.8" fill="#38bdf8" />
              <circle cx="63" cy="48.5" r="3.8" fill="#38bdf8" />
              <circle cx="45.8" cy="47.2" r="1.3" fill="#ffffff" />
              <circle cx="61.8" cy="47.2" r="1.3" fill="#ffffff" />
              <path d="M51 55.5 Q55 58.2 59 55.5" stroke="#6ee7b7" strokeWidth="2" strokeLinecap="round" fill="none" />
            </g>
          )}
        </g>

        {/* Active sparkles & magic ink wave when working */}
        {mood === 'working' && (
          <g className="penbot-sparkles">
            <path d="M22 25 L24 20 L26 25 L31 27 L26 29 L24 34 L22 29 L17 27 Z" fill="#10b981" />
            <path d="M88 22 L89.5 18 L91 22 L95 23.5 L91 25 L89.5 29 L88 25 L84 23.5 Z" fill="#7444fd" />
            <path
              d="M36 98 Q45 94 55 98 T74 98"
              stroke="#10b981"
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
              className="penbot-ink-line"
            />
          </g>
        )}
      </svg>
    </div>
  );
}

/**
 * Calibrated realistic duration estimate (seconds) for full multi-pass Humanizer pipeline.
 * Reflects actual multi-step LLM rewrite + audit + refinement latency so users never see misleading ETAs.
 */
export function estimateHumanizeSeconds(wordCount: number): number {
  const safeWords = Math.max(80, wordCount || 400);
  return Math.round(Math.min(210, Math.max(45, 38 + safeWords * 0.075)));
}

function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

function formatRemainingVi(sec: number): string {
  const s = Math.max(2, Math.round(sec));
  if (s < 60) return `~${s} giây`;
  const m = Math.floor(s / 60);
  const rem = s % 60;
  if (rem < 8) return `~${m} phút`;
  return `~${m} phút ${rem} giây`;
}

/**
 * Rich animated Progress Stage Card with PenBot Mascot + % counter + live stopwatch + calibrated ETA.
 */
export function PenBotProgress({
  title,
  detail,
  percent,
  etaText,
  startedAt,
  estimatedTotalSec,
  milestones,
  activeMilestoneIdx = 0,
  compact = false,
}: {
  title: string;
  detail: string;
  percent: number;
  etaText?: string;
  startedAt?: number;
  estimatedTotalSec?: number;
  milestones?: string[];
  activeMilestoneIdx?: number;
  compact?: boolean;
}) {
  const safePct = Math.max(0, Math.min(100, Math.round(percent)));
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!startedAt || safePct >= 100) {
      if (!startedAt) setElapsedSec(0);
      return;
    }
    const tick = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - startedAt) / 1000)));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [startedAt, safePct]);

  let computedEta = etaText || '';
  if (startedAt && safePct < 100) {
    const baseTotal = estimatedTotalSec && estimatedTotalSec > 0 ? estimatedTotalSec : 60;
    // Dynamically calibrate remaining time using real progress pace
    let dynamicTotal = baseTotal;
    const minCalibrateSec = baseTotal <= 20 ? 5 : 12;
    if (safePct >= 28 && elapsedSec >= minCalibrateSec) {
      const paceProjected = Math.round((elapsedSec / safePct) * 100);
      dynamicTotal = Math.round(baseTotal * 0.45 + Math.min(260, paceProjected) * 0.55);
    }
    const remaining = dynamicTotal - elapsedSec;
    const minRemainThreshold = baseTotal <= 20 ? 2 : 6;
    if (remaining > minRemainThreshold) {
      computedEta = `Đã chạy ${formatClock(elapsedSec)} · Còn ước tính ${formatRemainingVi(remaining)}`;
    } else {
      computedEta = `Đã chạy ${formatClock(elapsedSec)} · Đang chốt bước hoàn thiện cuối...`;
    }
  } else if (startedAt && safePct >= 100) {
    computedEta = `Hoàn tất trong ${formatClock(elapsedSec)}`;
  }

  return (
    <div
      className={`penbot-progress-card ${compact ? 'penbot-progress-compact' : ''}`}
      role="status"
      aria-live="polite"
    >
      <PenBotAvatar mood={safePct >= 100 ? 'happy' : 'working'} size={compact ? 56 : 82} />
      <div className="penbot-progress-body">
        <div className="penbot-prog-top">
          <div className="penbot-prog-title">{title}</div>
          <div className="penbot-pct-badge">{safePct}%</div>
        </div>
        <div className="penbot-prog-detail">{detail}</div>

        <div className="penbot-bar-track" aria-label={`Tiến trình ${safePct}%`}>
          <div className="penbot-bar-fill" style={{ width: `${safePct}%` }} />
        </div>

        <div className="penbot-prog-meta">
          {milestones && milestones.length > 0 && (
            <div className="penbot-steps-row">
              {milestones.map((m, idx) => {
                const done = idx < activeMilestoneIdx || safePct >= 100;
                const current = idx === activeMilestoneIdx && safePct < 100;
                return (
                  <span
                    key={m}
                    className={`penbot-step-chip ${done ? 'is-done' : current ? 'is-active' : ''}`}
                  >
                    {done && <Check size={11} />}
                    {m}
                  </span>
                );
              })}
            </div>
          )}
          {computedEta && <span className="penbot-eta">{computedEta}</span>}
        </div>
      </div>
    </div>
  );
}

/**
 * Clean, minimalist PenBot companion empty-state card (no technical USP/how-it-works clutter).
 */
export function PenBotGuide({
  headline,
  tip,
}: {
  headline: string;
  tip: string;
}) {
  return (
    <div className="penbot-guide-card">
      <PenBotAvatar mood="idle" size={72} />
      <div className="penbot-guide-text">
        <div className="penbot-guide-title">{headline}</div>
        <div className="penbot-guide-sub">{tip}</div>
      </div>
    </div>
  );
}
