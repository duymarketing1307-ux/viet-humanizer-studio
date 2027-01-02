import {
  ABSTRACT_PADDING_NOUNS_VI,
  AUTHORITY_SOURCE_REGEXES_VI,
  BOWTIE_WRAPUP_PATTERNS,
  EXPERIENCE_OBSERVATION_REGEXES_VI,
  FLUFF_OPENING_PATTERNS_VI,
  TIER1_AI_TRANSITIONS_VI,
  TIER2_REAL_ESTATE_SEO_SLOP_VI,
  TIER3_SYNTAX_REGEX_VI,
  TIER4A_LLM_ADVISOR_COPYWRITER_VI,
  TIER5_AI_CLICHES_EN,
  TRUST_NUANCE_REGEXES_VI,
  VAGUE_ATTRIBUTION_VI,
  VI_STOPWORDS,
  YMYL_HYPE_CLICKBAIT_VI,
  ZERO_WIDTH_CHARS,
} from './dictionaries';
import { matchHeadingLine } from './richFormat';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';
export type WindowStatus = 'GREEN' | 'AMBER' | 'WEAK_SPOT';

export interface SentenceAudit {
  index: number;
  paragraph: number;
  wordCount: number;
  text: string;
  opener1: string;
  openerCat: string;
  hasConcreteAnchor: boolean;
  flags: string[];
  riskPoints: number;
  riskLevel: RiskLevel;
  fixTips: string[];
}

export interface WindowAudit {
  range: string;
  startSent: number;
  endSent: number;
  cv: number;
  concretePct: number;
  openerEntropy: number;
  flagCount: number;
  riskPct: number;
  status: WindowStatus;
  reasons: string[];
}

export interface KeywordCheck {
  keyword: string;
  count: number;
  present: boolean;
  densityPct: number;
}

export interface AuditComparison {
  sourceWordCount: number;
  candidateWordCount: number;
  lengthRatioPct: number;
  factRetentionPct: number;
  missingNumbers: string[];
  /** Where those numbers stand in the original, with the words around them. */
  missingNumberContexts: string[];
  missingEntities: string[];
  trigramOverlapPct: number;
  fourgramOverlapPct: number;
  keywords: KeywordCheck[];
  keywordRetentionPct: number;
}

export interface EeatBreakdown {
  experience: number;
  expertise: number;
  authoritativeness: number;
  trustworthiness: number;
  experienceSignals: number;
  authoritySignals: number;
  trustNuanceSignals: number;
  vagueAttributionCount: number;
  ymylHypeCount: number;
}

export interface SeoAiSearchAudit {
  answerFirstPassed: boolean;
  hasFluffOpening: boolean;
  h1Count: number;
  h2Count: number;
  h3Count: number;
  h1Length: number;
  skippedHeadingLevel: boolean;
  primaryKwInH1: boolean;
  primaryKwInIntro: boolean;
  keywordStuffing: boolean;
  stuffedKeywords: string[];
  missingKeywords: string[];
  wallOfTextCount: number;
  citableParaRatioPct: number;
}

export interface AuditReport {
  version: '4.0-5axis-eeat-ai-seo';
  overallStatus: 'PASS' | 'FAIL';
  humanScore: number;
  estimatedAiRiskPct: number;
  falseFlagRiskPct: number;
  axes: {
    quetextFactDirectness: number;
    gptzeroBurstinessRhythm: number;
    turnitinAntiEchoEntropy: number;
    googleEeatTrust: number;
    googleSeoAiSearch: number;
    googleSeoEeatHygiene: number;
  };
  eeatBreakdown: EeatBreakdown;
  seoAiSearch: SeoAiSearchAudit;
  seoRecommendations: string[];
  gateFailures: string[];
  summary: {
    totalWords: number;
    headingCount: number;
    paragraphCount: number;
    sentenceCount: number;
    clicheCount: number;
    abstractPaddingCount: number;
    abstractDensityPer100: number;
    rhetoricalQuestionCount: number;
    emptySloganFragments: number;
    bowtieWrapupCount: number;
    echoPairCount: number;
    weakSpotWindowCount: number;
    concreteSentenceRatioPct: number;
    quotedPhraseCount: number;
    parenAsideCount: number;
    highRiskSentences: number;
    mediumRiskSentences: number;
    emDashCount: number;
    boldColonBullets: number;
    vagueAttributionCount: number;
    ymylHypeCount: number;
    brandBannedCount?: number;
    brandBannedHits?: string[];
  };
  seoHygiene: {
    passed: boolean;
    zeroWidthCount: number;
    homoglyphCount: number;
    nbspCount: number;
  };
  burstiness: {
    meanLen: number;
    stdDev: number;
    cv: number;
    minLen: number;
    maxLen: number;
    shortRatioPct: number;
    midClusterRatioPct: number;
    longRatioPct: number;
    monotoneRuns: Array<{ sentences: number[]; lengths: number[] }>;
    sentenceLengths: number[];
    paragraphWordCounts: number[];
    paragraphSentCounts: number[];
    paragraphSentMin: number;
    paragraphSentMax: number;
    paragraphCv: number;
  };
  lexical: {
    mattr40: number;
    openerCategoryEntropy: number;
    repeatedOpenerPairs: number;
    repeatedTrigramsCount: number;
  };
  windows: WindowAudit[];
  weakSpotWindows: WindowAudit[];
  comparison: AuditComparison | null;
  sentences: SentenceAudit[];
}

const VI_UPPER = 'A-ZÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬĐÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴ';
const VI_LOWER = 'a-zàáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ';
const VI_WORD_BOUNDARY_CHARS = `[0-9A-Za-zÀ-ỹĐđ]`;

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function phraseRegex(phrase: string): RegExp {
  return new RegExp(`(?<!${VI_WORD_BOUNDARY_CHARS})${escapeRegex(phrase)}(?!${VI_WORD_BOUNDARY_CHARS})`, 'i');
}

function countRegexMatches(text: string, patterns: RegExp[]): number {
  let total = 0;
  for (const pat of patterns) {
    const flags = pat.flags.includes('g') ? pat.flags : `${pat.flags}g`;
    const matches = text.match(new RegExp(pat.source, flags));
    if (matches) total += matches.length;
  }
  return total;
}

function checkSeoHygiene(rawText: string) {
  let zeroWidthCount = 0;
  let homoglyphCount = 0;
  let nbspCount = 0;

  for (const ch of rawText) {
    if (ch in ZERO_WIDTH_CHARS) zeroWidthCount++;
    if (ch === '\u00a0') nbspCount++;
    const cp = ch.charCodeAt(0);
    if ((cp >= 0x0400 && cp <= 0x052f) || (cp >= 0x0370 && cp <= 0x03ff)) {
      homoglyphCount++;
    }
  }
  return {
    passed: zeroWidthCount === 0 && homoglyphCount === 0,
    zeroWidthCount,
    homoglyphCount,
    nbspCount,
  };
}

function stripMarkdownInline(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`~]+/g, '')
    .replace(/^\s*[-•+]\s+/, '')
    .replace(/^\s*\d+[.)]\s+/, '')
    .trim();
}

interface ParsedHeading {
  level: number;
  text: string;
}

function extractStructure(rawText: string) {
  const lines = rawText.replace(/\r\n/g, '\n').split('\n');
  const headings: ParsedHeading[] = [];
  const paragraphs: string[] = [];
  let buf: string[] = [];
  let boldColonBullets = 0;
  const boldColonRe = /^\s*(?:[-*•+]|\d+\.)\s*\*\*[^*]{2,80}:\*\*/;

  for (const line of lines) {
    const stripped = line.trim();
    if (!stripped) {
      if (buf.length) {
        paragraphs.push(buf.join(' ').trim());
        buf = [];
      }
      continue;
    }
    if (boldColonRe.test(line)) boldColonBullets++;
    const hMatch = matchHeadingLine(stripped);
    if (hMatch) {
      if (buf.length) {
        paragraphs.push(buf.join(' ').trim());
        buf = [];
      }
      headings.push({ level: hMatch.level, text: stripMarkdownInline(hMatch.content) });
      continue;
    }
    if (/^\s*[-*•+]\s+/.test(line) || /^\s*\d+[.)]\s+/.test(line)) {
      if (buf.length) {
        paragraphs.push(buf.join(' ').trim());
        buf = [];
      }
      const cleaned = stripMarkdownInline(stripped);
      if (cleaned) paragraphs.push(cleaned);
      continue;
    }
    const cleaned = stripMarkdownInline(stripped);
    if (cleaned) buf.push(cleaned);
  }
  if (buf.length) paragraphs.push(buf.join(' ').trim());

  const emDashCount = (rawText.match(/—/g) || []).length + (rawText.match(/\s–\s/g) || []).length;
  return { headings, paragraphs, boldColonBullets, emDashCount };
}

function splitSentencesVi(paragraph: string): string[] {
  const text = paragraph.trim();
  if (!text) return [];
  const sentinel = '\uE000';
  const protectedStr = text
    .replace(/(?<=\d)\.(?=\d)/g, sentinel)
    .replace(/(?<=[A-Za-z0-9])\.(?=[A-Za-z]{2,})/g, sentinel)
    .replace(/\b(TP|Tp|Q|P|TS|ThS|PGS|GS|KTS|KS|BS|Mr|Mrs|Ms|Dr|St|vs|v\.v)\./g, `$1${sentinel}`)
    .replace(/\.\.\./g, sentinel.repeat(3));

  return protectedStr
    .split(/(?<=[.!?…])\s+/)
    .map((p) => p.replace(new RegExp(sentinel.repeat(3), 'g'), '...').replace(new RegExp(sentinel, 'g'), '.').trim())
    .filter(Boolean);
}

export function tokenizeWords(text: string): string[] {
  return text.match(/[0-9A-Za-zÀ-ỹĐđ]+(?:[.,/%-][0-9A-Za-zÀ-ỹĐđ]+)*/g) || [];
}

function mean(nums: number[]): number {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
}

function stdev(nums: number[]): number {
  if (nums.length < 2) return 0;
  const m = mean(nums);
  const variance = nums.reduce((acc, x) => acc + (x - m) ** 2, 0) / (nums.length - 1);
  return Math.sqrt(variance);
}

function computeMattr(words: string[], window = 40): number {
  const lowered = words.map((w) => w.toLowerCase());
  const n = lowered.length;
  if (n === 0) return 0;
  if (n <= window) return Number((new Set(lowered).size / n).toFixed(4));
  let sum = 0;
  const count = n - window + 1;
  for (let i = 0; i < count; i++) {
    sum += new Set(lowered.slice(i, i + window)).size / window;
  }
  return Number((sum / count).toFixed(4));
}

function shannonEntropyNormalized(items: string[]): number {
  if (!items.length) return 0;
  const counts = new Map<string, number>();
  for (const item of items) counts.set(item, (counts.get(item) || 0) + 1);
  if (counts.size <= 1) return 0;
  const total = items.length;
  let ent = 0;
  for (const c of counts.values()) {
    const p = c / total;
    ent -= p * Math.log2(p);
  }
  const maxEnt = Math.log2(counts.size);
  return maxEnt > 0 ? Number((ent / maxEnt).toFixed(4)) : 0;
}

function classifyOpenerCategory(sentText: string): string {
  const s = sentText.trim();
  const sLow = s.toLowerCase();
  if (/^(?:năm|tháng|ngày|tính đến|đến ngày|sang năm|hiện|trước đây|nhiều năm|từ năm|gần|đầu năm|cuối năm|hồi)\b/.test(sLow))
    return 'TIME';
  if (/^(?:tại|phía|cách|giữa|quanh|trong|trên|mặt tiền|ở|ngoài|dọc|bên)\b/.test(sLow)) return 'PLACE';
  if (/^(?:theo|nếu|khi|thay vì|dù|cùng với|qua|ngược lại|tuy nhiên|nhưng|so với|trái lại|bởi|do|nhờ|trải qua)\b/.test(sLow))
    return 'COND_SOURCE';
  if (/^(?:\d|hơn|riêng|khoảng|toàn bộ|tỷ lệ|quy mô|chiều cao|quỹ|diện tích|tổng|một|hai|ba|bốn)\b/.test(sLow))
    return 'METRIC_QTY';
  if (new RegExp(`^[${VI_UPPER}][${VI_LOWER}0-9]+\\s+[${VI_UPPER}][${VI_LOWER}0-9]+`).test(s)) return 'ACTOR_PROPER';
  return 'SUBJECT_CLAUSE';
}

function hasConcreteAnchor(sentText: string): boolean {
  if (/\d/.test(sentText)) return true;
  if (sentText.includes('"') || sentText.includes('“')) return true;
  if (/\([A-Z]{2,}/.test(sentText)) return true;
  if (new RegExp(`(?<!^)\\b[${VI_UPPER}][${VI_LOWER}]+\\s+[${VI_UPPER}][${VI_LOWER}0-9]+\\b`).test(sentText)) return true;
  return false;
}

/** One spelling per number: "5.000" and "5,000" are both 5000, "12,5" is 12.5, "05" is 5. */
function normalizeNumber(raw: string): string {
  if (/^[1-9]\d{0,2}([.,]\d{3})+$/.test(raw)) return raw.replace(/[.,]/g, '');
  if (/^0\d$/.test(raw)) return raw[1];
  return raw.replace(/,/g, '.');
}

/** The lines of the original that hold these numbers, cut to a few words; neighbouring numbers share one entry. */
function numbersInContext(text: string, starts: number[]): string[] {
  const entries: string[] = [];
  const pending = [...starts].sort((a, b) => a - b);
  let lineStart = 0;
  for (const line of text.split('\n')) {
    const words = [...line.matchAll(/\S+/g)];
    let shownTo = 0;
    let at = 0;
    while (pending.length && pending[0] <= lineStart + line.length) {
      const column = pending.shift()! - lineStart;
      while (at + 1 < words.length && words[at + 1].index <= column) at++;
      if (at < shownTo) continue;
      const from = Math.max(0, at - 4);
      shownTo = Math.min(words.length, at + 5);
      const phrase = words.slice(from, shownTo).map((w) => w[0]).join(' ');
      entries.push(`${from > 0 ? '…' : ''}${phrase}${shownTo < words.length ? '…' : ''}`);
    }
    lineStart += line.length + 1;
  }
  return entries;
}

const PROPER_NAME = new RegExp(
  // Not \b: it only knows ASCII, so it skipped names such as "Đỗ Kim Ngân" and cut "Đặng Thu Hà" short.
  `(?<![\\p{L}\\d])[${VI_UPPER}][${VI_LOWER}]+(?:[^\\S\\n]+[${VI_UPPER}][${VI_LOWER}0-9]+){1,5}(?![\\p{L}\\d])`,
  'gu'
);

function extractNumbersAndEntities(raw: string) {
  // Footnote marks such as [12] are not facts of the article.
  const text = raw.replace(/\[\s*\d{1,3}\s*\]/g, ' ');
  const numbers = new Map<string, number>();
  for (const m of text.matchAll(/(?<![\p{L}\d])\d+(?:[.,]\d+)*/gu)) {
    const key = normalizeNumber(m[0]);
    if (!numbers.has(key)) numbers.set(key, m.index);
  }
  const bodyOnly = text
    .split('\n')
    .filter((ln) => !matchHeadingLine(ln.trim()))
    .join('\n');
  const names = new Set<string>();
  for (const m of bodyOnly.matchAll(PROPER_NAME)) {
    // The first word of a sentence is always capitalised: two such words are too weak a sign of a name.
    const opensSentence = /(^|[.!?:\n]\s*["“(]?)$/.test(bodyOnly.slice(Math.max(0, m.index - 4), m.index));
    const name = m[0].replace(/\s+/g, ' ');
    if (!opensSentence || name.split(' ').length >= 3) names.add(name);
  }
  return { text, numbers, properNouns: [...names].sort() };
}

function extractNgrams(words: string[], n: number): Map<string, number> {
  const map = new Map<string, number>();
  const lowered = words.map((w) => w.toLowerCase());
  for (let i = 0; i <= lowered.length - n; i++) {
    const key = lowered.slice(i, i + n).join(' ');
    map.set(key, (map.get(key) || 0) + 1);
  }
  return map;
}

function compareWithSource(candidateText: string, sourceText: string, keywords: string[]): AuditComparison {
  const srcFacts = extractNumbersAndEntities(sourceText);
  const candFacts = extractNumbersAndEntities(candidateText);
  const candLower = candidateText.toLowerCase();

  const missingNumbers = [...srcFacts.numbers.keys()].filter((n) => !candFacts.numbers.has(n));
  const candOneSpaced = candLower.replace(/\s+/g, ' ');
  // "Theo Nguyễn Văn An" at the start of a sentence is kept when "Nguyễn Văn An" is.
  const isKept = (name: string) =>
    candOneSpaced.includes(name) || (name.split(' ').length >= 3 && candOneSpaced.includes(name.slice(name.indexOf(' ') + 1)));
  const missingEntities = srcFacts.properNouns.filter((e) => !isKept(e.toLowerCase()));

  const totalFacts = srcFacts.numbers.size + srcFacts.properNouns.length;
  const retainedFacts =
    srcFacts.numbers.size - missingNumbers.length + (srcFacts.properNouns.length - missingEntities.length);
  const factRetentionPct = totalFacts > 0 ? Number(((retainedFacts / totalFacts) * 100).toFixed(1)) : 100;

  const srcWords = tokenizeWords(stripMarkdownInline(sourceText));
  const candWords = tokenizeWords(stripMarkdownInline(candidateText));

  // Exclude mandatory protected proper-noun & SEO keyword 3-grams from overlap penalty
  const protected3Grams = new Set<string>();
  const protectedPhrases = [...srcFacts.properNouns.map((e) => e.toLowerCase()), ...keywords.map((k) => k.toLowerCase())];
  for (const ph of protectedPhrases) {
    const toks = tokenizeWords(ph).map((w) => w.toLowerCase());
    for (let i = 0; i <= toks.length - 3; i++) {
      protected3Grams.add(toks.slice(i, i + 3).join(' '));
    }
  }

  const src3 = extractNgrams(srcWords, 3);
  const cand3 = extractNgrams(candWords, 3);
  let totalCand3 = 0;
  let overlap3 = 0;
  for (const [g, c] of cand3.entries()) {
    if (protected3Grams.has(g)) continue;
    totalCand3 += c;
    if (src3.has(g)) overlap3 += c;
  }
  const trigramOverlapPct = totalCand3 > 0 ? Number(((overlap3 / totalCand3) * 100).toFixed(1)) : 0;

  const src4 = extractNgrams(srcWords, 4);
  const cand4 = extractNgrams(candWords, 4);
  let totalCand4 = 0;
  let overlap4 = 0;
  for (const [g, c] of cand4.entries()) {
    totalCand4 += c;
    if (src4.has(g)) overlap4 += c;
  }
  const fourgramOverlapPct = totalCand4 > 0 ? Number(((overlap4 / totalCand4) * 100).toFixed(1)) : 0;

  const kwResults: KeywordCheck[] = keywords
    .map((k) => k.trim())
    .filter(Boolean)
    .map((kw) => {
      const cnt = (candLower.match(new RegExp(escapeRegex(kw.toLowerCase()), 'g')) || []).length;
      const densityPct = Number(((cnt * tokenizeWords(kw).length) / Math.max(candWords.length, 1) * 100).toFixed(2));
      return { keyword: kw, count: cnt, present: cnt > 0, densityPct };
    });

  const kwPresent = kwResults.filter((k) => k.present).length;
  const keywordRetentionPct = kwResults.length ? Number(((kwPresent / kwResults.length) * 100).toFixed(1)) : 100;

  return {
    sourceWordCount: srcWords.length,
    candidateWordCount: candWords.length,
    lengthRatioPct: srcWords.length ? Number(((candWords.length / srcWords.length) * 100).toFixed(1)) : 100,
    factRetentionPct,
    missingNumbers,
    missingNumberContexts: numbersInContext(srcFacts.text, missingNumbers.map((n) => srcFacts.numbers.get(n)!)),
    missingEntities,
    trigramOverlapPct,
    fourgramOverlapPct,
    keywords: kwResults,
    keywordRetentionPct,
  };
}

/** Articles up to this length keep their raw slip counts; longer ones are scaled to it. */
const TYPICAL_ARTICLE_WORDS = 600;

export function analyzeText(
  rawText: string,
  sourceText?: string,
  keywordsInput: string[] = [],
  customBannedPhrasesInput: string[] = []
): AuditReport {
  const keywords = keywordsInput.map((k) => k.trim()).filter(Boolean);
  const customBannedPhrases = customBannedPhrasesInput.map((p) => p.trim().toLowerCase()).filter((p) => p.length >= 2);
  let brandBannedCount = 0;
  const brandBannedHitsSet = new Set<string>();
  const seoHygiene = checkSeoHygiene(rawText);
  const { headings, paragraphs, boldColonBullets, emDashCount } = extractStructure(rawText);

  const kwIgnore = new Set(keywords.flatMap((kw) => tokenizeWords(kw).map((w) => w.toLowerCase())));

  interface InternalSentence extends SentenceAudit {
    posInPara: number;
    paraLenSents: number;
    isParaLast: boolean;
    contentWords: Set<string>;
  }

  const sentences: InternalSentence[] = [];
  const paraWordCounts: number[] = [];
  const paraSentCounts: number[] = [];
  const paraHasAnchor: boolean[] = [];
  let sentIdx = 0;

  paragraphs.forEach((para, pIdx) => {
    const pSents = splitSentencesVi(para);
    const pWords = tokenizeWords(para);
    if (!pWords.length) return;
    paraWordCounts.push(pWords.length);
    paraSentCounts.push(pSents.length);
    let pAnchor = false;

    pSents.forEach((s, localI) => {
      const sWords = tokenizeWords(s);
      if (!sWords.length) return;
      sentIdx++;
      const anc = hasConcreteAnchor(s);
      if (anc) pAnchor = true;
      const cw = new Set(
        sWords
          .map((w) => w.toLowerCase())
          .filter((w) => w.length >= 2 && !VI_STOPWORDS.has(w) && !kwIgnore.has(w) && !/^\d/.test(w))
      );
      sentences.push({
        index: sentIdx,
        paragraph: pIdx + 1,
        posInPara: localI + 1,
        paraLenSents: pSents.length,
        isParaLast: localI === pSents.length - 1,
        text: s,
        wordCount: sWords.length,
        opener1: sWords[0].toLowerCase(),
        openerCat: classifyOpenerCategory(s),
        hasConcreteAnchor: anc,
        contentWords: cw,
        flags: [],
        riskPoints: 0,
        riskLevel: 'LOW',
        fixTips: [],
      });
    });
    paraHasAnchor.push(pAnchor);
  });

  const allProse = sentences.map((s) => s.text).join(' ');
  const allProseLower = allProse.toLowerCase();
  const allWords = tokenizeWords(allProse);
  const totalWords = allWords.length;
  const sentLengths = sentences.map((s) => s.wordCount);
  const nSents = Math.max(sentLengths.length, 1);

  const meanLen = sentLengths.length ? mean(sentLengths) : 0;
  const stdDev = sentLengths.length >= 2 ? stdev(sentLengths) : 0;
  const cv = meanLen > 0 ? stdDev / meanLen : 0;

  const shortRatio = sentLengths.filter((l) => l <= 13).length / nSents;
  const midClusterRatio = sentLengths.filter((l) => l >= 15 && l <= 24).length / nSents;
  const longRatio = sentLengths.filter((l) => l >= 25).length / nSents;

  const monotoneRuns: Array<{ sentences: number[]; lengths: number[] }> = [];
  const monotoneIndices = new Set<number>();
  let i = 0;
  while (i < sentLengths.length) {
    let j = i + 1;
    while (j < sentLengths.length) {
      const slice = sentLengths.slice(i, j + 1);
      if (Math.max(...slice) - Math.min(...slice) <= 3) j++;
      else break;
    }
    if (j - i >= 3) {
      monotoneRuns.push({
        sentences: Array.from({ length: j - i }, (_, k) => i + k + 1),
        lengths: sentLengths.slice(i, j),
      });
      for (let k = i; k < j; k++) monotoneIndices.add(k);
      i = j;
    } else {
      i++;
    }
  }

  const paraMean = paraWordCounts.length ? mean(paraWordCounts) : 0;
  const paraCv = paraWordCounts.length >= 2 && paraMean > 0 ? stdev(paraWordCounts) / paraMean : 0;
  const paraSentMin = paraSentCounts.length ? Math.min(...paraSentCounts) : 0;
  const paraSentMax = paraSentCounts.length ? Math.max(...paraSentCounts) : 0;
  const paraSentUniformTrapped = paraSentCounts.length >= 8 && paraSentMax - paraSentMin <= 1;

  let clicheCount = 0;
  let clichePenaltySum = 0;
  let abstractPaddingCount = 0;
  let bowtieWrapupCount = 0;
  let echoPairCount = 0;
  let repeatedOpenerPairs = 0;
  let rhetoricalQuestionCount = 0;
  let emptySloganFragments = 0;
  let vagueAttributionCount = 0;
  let ymylHypeCount = 0;

  sentences.forEach((s, idx) => {
    const sLow = s.text.toLowerCase();

    for (const phrase of TIER1_AI_TRANSITIONS_VI) {
      if (phraseRegex(phrase).test(sLow)) {
        clicheCount++;
        clichePenaltySum += 7;
        s.flags.push(`Cụm chuyển ý AI: '${phrase}'`);
        s.riskPoints += 7;
        s.fixTips.push(`Xóa '${phrase}', mở câu bằng chủ thể hành động hoặc mốc thời gian.`);
      }
    }

    for (const phrase of TIER2_REAL_ESTATE_SEO_SLOP_VI) {
      if (phraseRegex(phrase).test(sLow)) {
        clicheCount++;
        clichePenaltySum += 6;
        s.flags.push(`Từ sáo rỗng BĐS/SEO AI: '${phrase}'`);
        s.riskPoints += 6;
        s.fixTips.push(`Thay '${phrase}' bằng thông số hoặc hiện trạng cụ thể.`);
      }
    }

    for (const phrase of TIER4A_LLM_ADVISOR_COPYWRITER_VI) {
      if (phraseRegex(phrase).test(sLow)) {
        clicheCount++;
        clichePenaltySum += 7;
        s.flags.push(`Giọng 'AI răn dạy / copywriter': '${phrase}'`);
        s.riskPoints += 7;
        s.fixTips.push(`Bỏ '${phrase}', chuyển sang tường thuật dữ kiện khách quan.`);
      }
    }

    for (const rule of TIER3_SYNTAX_REGEX_VI) {
      if (rule.regex.test(sLow)) {
        clicheCount++;
        clichePenaltySum += rule.penalty;
        s.flags.push(rule.label);
        s.riskPoints += rule.penalty;
        s.fixTips.push('Phá cấu trúc đối xứng — viết lại trực diện.');
      }
    }

    for (const phrase of TIER5_AI_CLICHES_EN) {
      if (new RegExp(`\\b${escapeRegex(phrase)}\\b`, 'i').test(sLow)) {
        clicheCount++;
        clichePenaltySum += 6;
        s.flags.push(`English AI cliché: '${phrase}'`);
        s.riskPoints += 6;
      }
    }

    for (const phrase of VAGUE_ATTRIBUTION_VI) {
      if (phraseRegex(phrase).test(sLow)) {
        vagueAttributionCount++;
        s.flags.push(`[E-E-A-T] Dẫn nguồn mơ hồ: '${phrase}'`);
        s.riskPoints += 5;
        s.fixTips.push(`Thay '${phrase}' bằng tên cơ quan, pháp nhân hoặc tài liệu cụ thể.`);
      }
    }

    for (const phrase of YMYL_HYPE_CLICKBAIT_VI) {
      if (phraseRegex(phrase).test(sLow)) {
        ymylHypeCount++;
        s.flags.push(`[E-E-A-T Trust] Cam kết phóng đại / Clickbait YMYL: '${phrase}'`);
        s.riskPoints += 7;
        s.fixTips.push(`Loại bỏ '${phrase}'; trình bày dữ kiện khách quan kèm giới hạn/rủi ro.`);
      }
    }

    for (const phrase of customBannedPhrases) {
      if (phraseRegex(phrase).test(sLow)) {
        brandBannedCount++;
        brandBannedHitsSet.add(phrase);
        s.flags.push(`[Brand Voice] Từ cấm riêng của công ty: '${phrase}'`);
        s.riskPoints += 8;
        s.fixTips.push(`Xóa hoặc thay thế cụm từ cấm '${phrase}' theo chuẩn giọng thương hiệu.`);
      }
    }

    for (const noun of ABSTRACT_PADDING_NOUNS_VI) {
      if (phraseRegex(noun).test(sLow)) abstractPaddingCount++;
    }

    if (s.text.trimEnd().endsWith('?')) {
      rhetoricalQuestionCount++;
      s.flags.push('Câu hỏi tu từ chuyển đoạn (tín hiệu AI)');
      s.riskPoints += 5;
      s.fixTips.push('Bỏ câu hỏi tu từ; đi thẳng vào dữ kiện.');
    }

    if (s.wordCount <= 10 && !s.hasConcreteAnchor) {
      emptySloganFragments++;
      s.flags.push(`Câu ngắn châm ngôn rỗng (${s.wordCount} từ, không có dữ kiện)`);
      s.riskPoints += 5;
      s.fixTips.push('Đưa dữ kiện thật vào hoặc gộp với câu kế bên.');
    }

    if (s.isParaLast && s.paraLenSents >= 2 && s.wordCount <= 18) {
      if (BOWTIE_WRAPUP_PATTERNS.some((pat) => pat.test(sLow))) {
        bowtieWrapupCount++;
        s.flags.push("Câu chốt 'thắt nơ' cuối đoạn (bow-tie wrap-up)");
        s.riskPoints += 5;
        s.fixTips.push('Xóa câu tóm đuôi lặp ý này hoặc thay bằng dữ kiện mới.');
      }
    }

    if (idx > 0 && s.paragraph === sentences[idx - 1].paragraph) {
      const prevCw = sentences[idx - 1].contentWords;
      const curCw = s.contentWords;
      if (prevCw.size >= 4 && curCw.size >= 4) {
        let interCount = 0;
        const shared: string[] = [];
        for (const w of curCw) {
          if (prevCw.has(w)) {
            interCount++;
            if (shared.length < 4) shared.push(w);
          }
        }
        const unionSize = prevCw.size + curCw.size - interCount;
        const jacc = unionSize > 0 ? interCount / unionSize : 0;
        if (jacc >= 0.32) {
          echoPairCount++;
          s.flags.push(`Lặp ý liền kề câu #${sentences[idx - 1].index} (${shared.join(', ')})`);
          s.riskPoints += 5;
          s.fixTips.push('Gộp 2 câu hoặc bỏ phần lặp ý để câu sắc gọn.');
        }
      }
    }

    if (s.text.includes('—') || /\s–\s/.test(s.text)) {
      s.flags.push('Dấu gạch ngang dài (—/–) kiểu AI');
      s.riskPoints += 5;
      s.fixTips.push("Dùng dấu phẩy, ngoặc đơn (...) hoặc gạch nối ngắn '-'.");
    }

    if (monotoneIndices.has(idx)) {
      s.flags.push(`Chuỗi câu dài đều nhau (${s.wordCount} từ)`);
      s.riskPoints += 4;
    }

    if (idx > 0 && s.opener1 === sentences[idx - 1].opener1 && s.opener1.length >= 2) {
      repeatedOpenerPairs++;
      s.flags.push(`Trùng từ mở câu liên tiếp ('${s.opener1}')`);
      s.riskPoints += 4;
    }

    s.riskLevel = s.riskPoints >= 9 ? 'HIGH' : s.riskPoints >= 4 ? 'MEDIUM' : 'LOW';
  });

  headings.forEach((h) => {
    const hLow = h.text.toLowerCase();
    for (const p of [...TIER1_AI_TRANSITIONS_VI, ...TIER2_REAL_ESTATE_SEO_SLOP_VI, ...TIER4A_LLM_ADVISOR_COPYWRITER_VI]) {
      if (hLow.includes(p)) {
        clicheCount++;
        clichePenaltySum += 4;
      }
    }
    for (const p of YMYL_HYPE_CLICKBAIT_VI) {
      if (hLow.includes(p)) ymylHypeCount++;
    }
    if (h.text.trimEnd().endsWith('?')) rhetoricalQuestionCount++;
  });

  // Sliding-Window Weak-Spot Heatmap (Window = 6, Step = 2)
  const windows: WindowAudit[] = [];
  const weakSpotWindows: WindowAudit[] = [];
  const winSize = 6;
  if (sentences.length >= winSize) {
    for (let start = 0; start <= sentences.length - winSize; start += 2) {
      const chunk = sentences.slice(start, start + winSize);
      const cLens = chunk.map((x) => x.wordCount);
      const cMean = mean(cLens);
      const cCv = cMean > 0 ? Number((stdev(cLens) / cMean).toFixed(3)) : 0;
      const cConcrete = Number(((chunk.filter((x) => x.hasConcreteAnchor).length / winSize) * 100).toFixed(1));
      const cOpEnt = shannonEntropyNormalized(chunk.map((x) => x.openerCat));
      const cFlags = chunk.reduce((acc, x) => acc + x.flags.length, 0);

      let wRisk = 0;
      const reasons: string[] = [];
      if (cCv < 0.24) {
        wRisk += 30;
        reasons.push(`CV cục bộ thấp (${cCv})`);
      } else if (cCv < 0.29) {
        wRisk += 12;
        reasons.push(`CV cục bộ hơi phẳng (${cCv})`);
      }
      if (cConcrete < 55) {
        wRisk += 25;
        reasons.push(`Mật độ dữ kiện cục bộ thấp (${cConcrete}%)`);
      }
      if (cOpEnt < 0.55) {
        wRisk += 18;
        reasons.push(`Đa dạng mở câu thấp (${cOpEnt})`);
      }
      if (cFlags >= 3) {
        wRisk += Math.min(35, cFlags * 10);
        reasons.push(`${cFlags} cảnh báo câu`);
      } else if (cFlags >= 1) {
        wRisk += cFlags * 7;
        reasons.push(`${cFlags} cảnh báo nhẹ`);
      }
      wRisk = Math.min(100, wRisk);
      const status: WindowStatus = wRisk >= 35 ? 'WEAK_SPOT' : wRisk >= 18 ? 'AMBER' : 'GREEN';
      const wObj: WindowAudit = {
        range: `Câu #${chunk[0].index}–#${chunk[chunk.length - 1].index}`,
        startSent: chunk[0].index,
        endSent: chunk[chunk.length - 1].index,
        cv: cCv,
        concretePct: cConcrete,
        openerEntropy: cOpEnt,
        flagCount: cFlags,
        riskPct: wRisk,
        status,
        reasons,
      };
      windows.push(wObj);
      if (status === 'WEAK_SPOT') weakSpotWindows.push(wObj);
    }
  }

  const openerCounts = new Map<string, number>();
  for (const s of sentences) openerCounts.set(s.opener1, (openerCounts.get(s.opener1) || 0) + 1);
  let topOpenerCount = 0;
  for (const v of openerCounts.values()) {
    if (v > topOpenerCount) topOpenerCount = v;
  }
  const topOpenerRatio = topOpenerCount / nSents;
  const openerCatEntropy = shannonEntropyNormalized(sentences.map((s) => s.openerCat));
  const mattr40 = computeMattr(allWords, 40);

  // Slips are judged by how often they occur, not by their total: counted raw, a long article always failed.
  const perArticle = Math.min(1, TYPICAL_ARTICLE_WORDS / Math.max(totalWords, 1));

  const trigrams = extractNgrams(allWords, 3);
  let repeatedTrigramsCount = 0;
  for (const [phrase, c] of trigrams.entries()) {
    if (c >= 3 / perArticle) {
      const contentParts = phrase.split(' ').filter((w) => !VI_STOPWORDS.has(w)).length;
      if (contentParts >= 2) repeatedTrigramsCount++;
    }
  }

  const concreteSentRatio = sentences.filter((s) => s.hasConcreteAnchor).length / nSents;
  const quotedPhraseCount = (allProse.match(/["“][^"”]{2,60}["”]/g) || []).length;
  const parenAsideCount = (allProse.match(/\([^()]{2,60}\)/g) || []).length;
  const abstractDensityPer100 = Number(((abstractPaddingCount / Math.max(totalWords, 1)) * 100).toFixed(2));

  let comparison: AuditComparison | null = null;
  if (sourceText && sourceText.trim()) {
    comparison = compareWithSource(rawText, sourceText, keywords);
  } else if (keywords.length) {
    const candLower = rawText.toLowerCase();
    const kwResults: KeywordCheck[] = keywords.map((kw) => {
      const cnt = (candLower.match(new RegExp(escapeRegex(kw.toLowerCase()), 'g')) || []).length;
      const densityPct = Number(((cnt * tokenizeWords(kw).length) / Math.max(totalWords, 1) * 100).toFixed(2));
      return { keyword: kw, count: cnt, present: cnt > 0, densityPct };
    });
    const kwPresent = kwResults.filter((k) => k.present).length;
    comparison = {
      sourceWordCount: totalWords,
      candidateWordCount: totalWords,
      lengthRatioPct: 100,
      factRetentionPct: 100,
      missingNumbers: [],
      missingNumberContexts: [],
      missingEntities: [],
      trigramOverlapPct: 0,
      fourgramOverlapPct: 0,
      keywords: kwResults,
      keywordRetentionPct: kwResults.length ? Number(((kwPresent / kwResults.length) * 100).toFixed(1)) : 100,
    };
  }

  // --- 5 Axis Scores ---
  let ax1 = 100;
  ax1 -= Math.min(clichePenaltySum * perArticle, 50);
  if (abstractDensityPer100 > 0.45 && abstractPaddingCount >= 2) ax1 -= Math.min(18, abstractPaddingCount * perArticle * 3);
  ax1 -= Math.min(rhetoricalQuestionCount * perArticle * 6, 18);
  if (emptySloganFragments >= 1) ax1 -= Math.min(emptySloganFragments * perArticle * 5, 18);
  if (sentLengths.length >= 5 && concreteSentRatio < 0.65) ax1 -= Math.min(20, (0.65 - concreteSentRatio) * 50);
  ax1 -= Math.min(emDashCount * perArticle * 5, 15);
  ax1 -= Math.min(boldColonBullets * perArticle * 6, 20);
  if (clicheCount === 0 && concreteSentRatio >= 0.72 && (quotedPhraseCount >= 1 || parenAsideCount >= 2))
    ax1 = Math.min(100, ax1 + 3);
  const axisQuetext = Math.round(Math.max(0, Math.min(100, ax1)));

  let ax2 = 100;
  if (sentLengths.length >= 4) {
    if (cv < 0.22) ax2 -= 28;
    else if (cv < 0.30) ax2 -= 14;
    else if (cv < 0.34) ax2 -= 5;
    if (stdDev < 4.5) ax2 -= 14;
    else if (stdDev < 6.0) ax2 -= 6;
    if (midClusterRatio > 0.65) ax2 -= 10;
    if (sentLengths.length && Math.max(...sentLengths) >= 45) ax2 -= 6;
    ax2 -= Math.min(monotoneRuns.length * perArticle * 8, 24);
  }
  if (paraWordCounts.length >= 3 && paraCv < 0.22) ax2 -= 10;
  if (paraSentUniformTrapped) ax2 -= 16;
  else if (paraSentCounts.length >= 8 && paraSentMax - paraSentMin < 3) ax2 -= 7;
  ax2 -= Math.min(weakSpotWindows.length * perArticle * 7, 28);
  const axisGptzero = Math.round(Math.max(0, Math.min(100, ax2)));

  let ax3 = 100;
  ax3 -= Math.min(bowtieWrapupCount * perArticle * 7, 25);
  ax3 -= Math.min(echoPairCount * perArticle * 8, 28);
  ax3 -= Math.min(repeatedOpenerPairs * perArticle * 5, 15);
  if (sentLengths.length >= 6 && openerCatEntropy < 0.65) ax3 -= 12;
  else if (sentLengths.length >= 6 && openerCatEntropy < 0.72) ax3 -= 5;
  if (sentLengths.length >= 6 && topOpenerRatio > 0.25) ax3 -= 7;
  if (totalWords >= 80 && mattr40 < 0.65) ax3 -= 8;
  ax3 -= Math.min(repeatedTrigramsCount * perArticle * 3, 12);
  if (sourceText && comparison) {
    if (comparison.trigramOverlapPct > 28) ax3 -= 20;
    else if (comparison.trigramOverlapPct > 20) ax3 -= 8;
  }
  const axisTurnitin = Math.round(Math.max(0, Math.min(100, ax3)));

  // Axis 4: Google E-E-A-T & Anti-Spam Engine
  const expSignals = countRegexMatches(allProse, EXPERIENCE_OBSERVATION_REGEXES_VI);
  const authSignals = countRegexMatches(allProse, AUTHORITY_SOURCE_REGEXES_VI);
  const trustNuanceSignals = countRegexMatches(allProseLower, TRUST_NUANCE_REGEXES_VI);

  let e1 = 55 + Math.min(30, expSignals * 6) + (concreteSentRatio >= 0.7 ? 15 : concreteSentRatio * 20);
  e1 -= Math.min(28, clicheCount * 5);
  if (abstractDensityPer100 > 0.6) e1 -= 10;
  const experienceScore = Math.round(Math.max(0, Math.min(100, e1)));

  let e2 = 55 + Math.min(25, concreteSentRatio * 32) + (mattr40 >= 0.65 ? 12 : mattr40 * 15);
  if (abstractDensityPer100 <= 0.45 && emptySloganFragments === 0) e2 += 8;
  e2 -= Math.min(20, emptySloganFragments * 5 + clicheCount * 3);
  if (sourceText && comparison && comparison.trigramOverlapPct > 28) e2 -= 12;
  const expertiseScore = Math.round(Math.max(0, Math.min(100, e2)));

  let aScore = 58 + Math.min(36, authSignals * 6) + (quotedPhraseCount >= 1 || parenAsideCount >= 1 ? 6 : 0);
  aScore -= Math.min(36, vagueAttributionCount * 12);
  const authorityScore = Math.round(Math.max(0, Math.min(100, aScore)));

  let tScore = 75 + (trustNuanceSignals >= 2 ? 25 : trustNuanceSignals === 1 ? 15 : 0);
  tScore -= Math.min(45, ymylHypeCount * 15);
  tScore -= Math.min(35, brandBannedCount * 12);
  if (sourceText && comparison && comparison.factRetentionPct < 95) {
    tScore -= Math.min(30, (95 - comparison.factRetentionPct) * 1.5);
  }
  if (!seoHygiene.passed) tScore -= 60;
  const trustScore = Math.round(Math.max(0, Math.min(100, tScore)));

  let axisGoogleEeat = Math.round(0.22 * experienceScore + 0.23 * expertiseScore + 0.20 * authorityScore + 0.35 * trustScore);
  if (!seoHygiene.passed) axisGoogleEeat = Math.min(axisGoogleEeat, 40);

  // Axis 5: Google SEO Starter Guide & AI Overviews Readiness
  const firstTwo = sentences.slice(0, 2).map((s) => s.text).join(' ');
  const firstTwoLower = firstTwo.toLowerCase();
  const hasFluffOpening = FLUFF_OPENING_PATTERNS_VI.some((pat) => pat.test(firstTwoLower));
  const firstHasAnchor = sentences.slice(0, 2).some((s) => s.hasConcreteAnchor);
  const firstHasKw = keywords.length ? keywords.some((kw) => firstTwoLower.includes(kw.toLowerCase())) : firstHasAnchor;

  let answerFirstScore = 6;
  let answerFirstPassed = false;
  if (!hasFluffOpening && (firstHasAnchor || firstHasKw)) {
    answerFirstScore = 25;
    answerFirstPassed = true;
  } else if (!hasFluffOpening) {
    answerFirstScore = 15;
  }

  const h1List = headings.filter((h) => h.level === 1);
  const h2List = headings.filter((h) => h.level === 2);
  const h3Count = headings.filter((h) => h.level === 3).length;
  const h1Text = h1List[0]?.text || '';
  const h1Length = h1Text.length;
  let skippedHeadingLevel = false;
  for (let k = 1; k < headings.length; k++) {
    if (headings[k].level - headings[k - 1].level > 1) skippedHeadingLevel = true;
  }

  let headingScore = 0;
  if (totalWords < 160) {
    headingScore = skippedHeadingLevel ? 18 : 25;
  } else {
    if (h1List.length === 1) {
      headingScore += 9;
      if (h1Length >= 20 && h1Length <= 95) headingScore += 4;
    } else if (h1List.length > 1) {
      headingScore += 4;
    }
    const neededH2 = totalWords >= 550 ? 3 : totalWords >= 260 ? 2 : 1;
    if (h2List.length >= neededH2) headingScore += 10;
    else if (h2List.length >= 1) headingScore += 6;
    if (!skippedHeadingLevel) headingScore += 2;
  }
  headingScore = Math.min(25, headingScore);

  const stuffedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  let primaryKwInH1 = false;
  let primaryKwInIntro = false;
  let kwScore = 25;
  if (keywords.length && comparison?.keywords.length) {
    const primaryKw = keywords[0].toLowerCase();
    primaryKwInH1 = Boolean(h1Text && h1Text.toLowerCase().includes(primaryKw));
    primaryKwInIntro = firstTwoLower.includes(primaryKw);
    for (const kw of comparison.keywords) {
      if (!kw.present) {
        missingKeywords.push(kw.keyword);
        kwScore -= 12;
      } else if (kw.densityPct > 3.2) {
        stuffedKeywords.push(kw.keyword);
        kwScore -= 12;
      }
    }
    if (!primaryKwInH1 && h1List.length >= 1) kwScore -= 4;
    if (!primaryKwInIntro) kwScore -= 4;
    kwScore = Math.max(0, Math.min(25, kwScore));
  } else {
    kwScore = repeatedTrigramsCount <= 2 ? 25 : Math.max(14, 25 - repeatedTrigramsCount * 2);
  }

  const wallOfTextCount = paraWordCounts.filter((wc) => wc > 170).length;
  const citableParaCount = paraWordCounts.filter((wc, idxP) => wc <= 170 && paraHasAnchor[idxP]).length;
  const citableParaRatioPct = Number(((citableParaCount / Math.max(paraWordCounts.length, 1)) * 100).toFixed(1));
  const ragScore = Math.round(Math.max(0, Math.min(25, 25 * (citableParaRatioPct / 100) - Math.min(12, wallOfTextCount * 6))));

  const axisSeoAiSearch = Math.round(Math.max(0, Math.min(100, answerFirstScore + headingScore + kwScore + ragScore)));

  const insufficientProse = sentences.length === 0 || totalWords < 10;

  let finalAxQuetext = axisQuetext;
  let finalAxGptzero = axisGptzero;
  let finalAxTurnitin = axisTurnitin;
  let finalAxEeat = axisGoogleEeat;
  let finalAxSeo = axisSeoAiSearch;

  let humanScore = Math.round(
    0.25 * finalAxQuetext +
      0.22 * finalAxGptzero +
      0.22 * finalAxTurnitin +
      0.18 * finalAxEeat +
      0.13 * finalAxSeo
  );
  if (brandBannedCount > 0) {
    humanScore = Math.min(humanScore, Math.max(45, 84 - brandBannedCount * 6));
  }
  if (!seoHygiene.passed) humanScore = Math.min(humanScore, 40);

  // The worst spot of each article-sized stretch, averaged: one bad paragraph must not condemn 7,000 words.
  const stretches = Math.max(1, Math.round(1 / perArticle));
  const perStretch = Math.ceil(windows.length / stretches);
  const worstWinRisk = windows.length
    ? mean(
        Array.from({ length: Math.ceil(windows.length / perStretch) }, (_, i) =>
          Math.max(...windows.slice(i * perStretch, (i + 1) * perStretch).map((w) => w.riskPct))
        )
      )
    : 0;
  const avgWinRisk = windows.length ? mean(windows.map((w) => w.riskPct)) : 0;
  let falseFlagRaw =
    (100 - finalAxQuetext) * 0.35 +
    (100 - finalAxGptzero) * 0.30 +
    (100 - finalAxTurnitin) * 0.35 +
    0.2 * worstWinRisk +
    0.15 * avgWinRisk +
    vagueAttributionCount * perArticle * 10 +
    ymylHypeCount * 12 +
    brandBannedCount * 9 +
    (stuffedKeywords.length > 0 ? 14 : 0);
  if (brandBannedCount > 0) falseFlagRaw = Math.max(falseFlagRaw, 22 + brandBannedCount * 4);
  if (!seoHygiene.passed) falseFlagRaw = Math.max(falseFlagRaw, 78);
  let falseFlagRiskPct = Math.round(Math.max(0, Math.min(99, falseFlagRaw)));

  if (insufficientProse) {
    finalAxQuetext = 0;
    finalAxGptzero = 0;
    finalAxTurnitin = 0;
    finalAxEeat = 0;
    finalAxSeo = 0;
    humanScore = 0;
    falseFlagRiskPct = !seoHygiene.passed ? 78 : 50;
  }

  const highRiskSentences = sentences.filter((s) => s.riskLevel === 'HIGH').length;
  const mediumRiskSentences = sentences.filter((s) => s.riskLevel === 'MEDIUM').length;

  const seoRecommendations: string[] = [];
  if (hasFluffOpening || !answerFirstPassed) {
    seoRecommendations.push(
      'Mở bài Answer-First: bỏ câu dẫn vòng vo, gọi thẳng tên thực thể/từ khóa chính và trả lời câu hỏi cốt lõi ngay 2 câu đầu (40–70 từ).'
    );
  }
  if (totalWords >= 160 && h1List.length !== 1) {
    seoRecommendations.push('Cấu trúc Heading: đảm bảo có đúng 1 thẻ # H1 (35–75 ký tự) chứa từ khóa chính tự nhiên.');
  }
  if (totalWords >= 260 && h2List.length < (totalWords >= 550 ? 3 : 2)) {
    seoRecommendations.push(
      'Query Fan-Out (AI Overviews): bổ sung thêm các thẻ ## H2 rõ nghĩa trả lời từng câu hỏi con (vị trí, pháp lý, hạ tầng, rủi ro...).'
    );
  }
  if (skippedHeadingLevel) {
    seoRecommendations.push('Thứ tự Heading bị nhảy cấp (H1 → H3): sắp xếp lại đúng bậc H1 → H2 → H3.');
  }
  if (vagueAttributionCount > 0) {
    seoRecommendations.push(
      `Tăng Authoritativeness: thay ${vagueAttributionCount} cụm dẫn nguồn mơ hồ bằng tên cơ quan, pháp nhân hoặc tài liệu cụ thể.`
    );
  }
  if (ymylHypeCount > 0) {
    seoRecommendations.push(`Bảo vệ Trustworthiness YMYL: xóa ${ymylHypeCount} cụm cam kết phóng đại/clickbait.`);
  }
  if (trustNuanceSignals === 0) {
    seoRecommendations.push(
      'Tăng độ tin cậy 2 chiều (Trustworthiness): tách bạch thông tin đã duyệt vs đề xuất hoặc bổ sung rủi ro/lưu ý khách quan.'
    );
  }
  if (stuffedKeywords.length > 0) {
    seoRecommendations.push(`Chống Keyword Stuffing: giảm mật độ từ khóa (${stuffedKeywords.join(', ')}) xuống ≤ 2.8%.`);
  }
  if (wallOfTextCount > 0) {
    seoRecommendations.push(
      `Tách ${wallOfTextCount} đoạn tường chữ (> 170 từ) thành khối 55–115 từ để dễ đọc trên mobile và dễ trích dẫn trên AI Overviews.`
    );
  }
  seoRecommendations.push(
    'Hậu kiểm Who–How–Why & Provenance khi đăng web: gắn Author Bio người thật, ảnh thực địa thật (tránh ảnh AI tạo giả hiện trường), Schema Article/FAQPage và theo dõi trên Google Search Console.'
  );

  const gateFailures: string[] = [];
  if (insufficientProse) {
    gateFailures.push('Nội dung văn xuôi quá ngắn (< 10 từ hoặc 0 câu hoàn chỉnh) — chưa đủ dữ liệu chấm 5 trục');
  }
  if (!seoHygiene.passed) gateFailures.push('Google SEO Hygiene FAIL (ký tự ẩn hoặc homoglyph)');
  if (humanScore < 92) gateFailures.push(`Tổng điểm 5 trục=${humanScore} < 92`);
  if (falseFlagRiskPct > 12) gateFailures.push(`Nguy cơ báo oan AI=${falseFlagRiskPct}% > 12%`);
  if (clicheCount > 0) gateFailures.push(`Còn ${clicheCount} cụm AI / giọng răn dạy`);
  if (rhetoricalQuestionCount > 0) gateFailures.push(`Còn ${rhetoricalQuestionCount} câu hỏi tu từ`);
  if (emptySloganFragments > 0) gateFailures.push(`Còn ${emptySloganFragments} câu châm ngôn rỗng`);
  if (bowtieWrapupCount > 0) gateFailures.push(`Còn ${bowtieWrapupCount} câu chốt thắt nơ (bow-tie)`);
  if (echoPairCount > 0) gateFailures.push(`Còn ${echoPairCount} cặp câu lặp ý liền kề (echo)`);
  if (paraSentUniformTrapped) gateFailures.push(`Độ dài đoạn quá đều (${paraSentMin}–${paraSentMax} câu/đoạn)`);
  if (weakSpotWindows.length > 0) gateFailures.push(`Còn ${weakSpotWindows.length} vùng điểm yếu trượt (Weak-Spot)`);
  if (monotoneRuns.length > 0) gateFailures.push(`Còn ${monotoneRuns.length} chuỗi câu dài đều nhau`);
  if (highRiskSentences > 0) gateFailures.push(`Còn ${highRiskSentences} câu rủi ro HIGH`);
  if (vagueAttributionCount > 0) gateFailures.push(`[E-E-A-T] Còn ${vagueAttributionCount} cụm dẫn nguồn mơ hồ`);
  if (ymylHypeCount > 0) gateFailures.push(`[E-E-A-T Trust] Còn ${ymylHypeCount} cụm cam kết phóng đại YMYL`);
  if (brandBannedCount > 0)
    gateFailures.push(`[Brand Voice] Vi phạm ${brandBannedCount} từ cấm của công ty: ${[...brandBannedHitsSet].join(', ')}`);
  if (stuffedKeywords.length > 0) gateFailures.push(`[Google Spam] Nhồi nhét từ khóa (> 3.2%): ${stuffedKeywords.join(', ')}`);
  if (missingKeywords.length > 0) gateFailures.push(`[SEO] Thiếu từ khóa bắt buộc: ${missingKeywords.join(', ')}`);
  if (finalAxEeat < 82) gateFailures.push(`Trục 4 Google E-E-A-T=${finalAxEeat}/100 < 82`);
  if (finalAxSeo < 80) gateFailures.push(`Trục 5 SEO & AI Overviews=${finalAxSeo}/100 < 80`);
  if (sourceText && comparison) {
    if (comparison.factRetentionPct < 95) gateFailures.push(`Giữ số liệu/thực thể=${comparison.factRetentionPct}% < 95%`);
    if (comparison.trigramOverlapPct > 22) gateFailures.push(`Trùng 3-gram bản gốc=${comparison.trigramOverlapPct}% > 22%`);
    if (comparison.keywordRetentionPct < 100) gateFailures.push(`Thiếu từ khóa SEO (${comparison.keywordRetentionPct}%)`);
  }

  return {
    version: '4.0-5axis-eeat-ai-seo',
    overallStatus: gateFailures.length === 0 ? 'PASS' : 'FAIL',
    humanScore,
    estimatedAiRiskPct: 100 - humanScore,
    falseFlagRiskPct,
    axes: {
      quetextFactDirectness: finalAxQuetext,
      gptzeroBurstinessRhythm: finalAxGptzero,
      turnitinAntiEchoEntropy: finalAxTurnitin,
      googleEeatTrust: finalAxEeat,
      googleSeoAiSearch: finalAxSeo,
      googleSeoEeatHygiene: finalAxEeat,
    },
    eeatBreakdown: {
      experience: insufficientProse ? 0 : experienceScore,
      expertise: insufficientProse ? 0 : expertiseScore,
      authoritativeness: insufficientProse ? 0 : authorityScore,
      trustworthiness: insufficientProse ? 0 : trustScore,
      experienceSignals: expSignals,
      authoritySignals: authSignals,
      trustNuanceSignals,
      vagueAttributionCount,
      ymylHypeCount,
    },
    seoAiSearch: {
      answerFirstPassed: insufficientProse ? false : answerFirstPassed,
      hasFluffOpening,
      h1Count: h1List.length,
      h2Count: h2List.length,
      h3Count,
      h1Length,
      skippedHeadingLevel,
      primaryKwInH1,
      primaryKwInIntro,
      keywordStuffing: stuffedKeywords.length > 0,
      stuffedKeywords,
      missingKeywords,
      wallOfTextCount,
      citableParaRatioPct: insufficientProse ? 0 : citableParaRatioPct,
    },
    seoRecommendations,
    gateFailures,
    summary: {
      totalWords,
      headingCount: headings.length,
      paragraphCount: paraWordCounts.length,
      sentenceCount: sentences.length,
      clicheCount,
      abstractPaddingCount,
      abstractDensityPer100,
      rhetoricalQuestionCount,
      emptySloganFragments,
      bowtieWrapupCount,
      echoPairCount,
      weakSpotWindowCount: weakSpotWindows.length,
      concreteSentenceRatioPct: Number((concreteSentRatio * 100).toFixed(1)),
      quotedPhraseCount,
      parenAsideCount,
      highRiskSentences,
      mediumRiskSentences,
      emDashCount,
      boldColonBullets,
      vagueAttributionCount,
      ymylHypeCount,
      brandBannedCount,
      brandBannedHits: [...brandBannedHitsSet],
    },
    seoHygiene,
    burstiness: {
      meanLen: Number(meanLen.toFixed(2)),
      stdDev: Number(stdDev.toFixed(2)),
      cv: Number(cv.toFixed(3)),
      minLen: sentLengths.length ? Math.min(...sentLengths) : 0,
      maxLen: sentLengths.length ? Math.max(...sentLengths) : 0,
      shortRatioPct: Number((shortRatio * 100).toFixed(1)),
      midClusterRatioPct: Number((midClusterRatio * 100).toFixed(1)),
      longRatioPct: Number((longRatio * 100).toFixed(1)),
      monotoneRuns,
      sentenceLengths: sentLengths,
      paragraphWordCounts: paraWordCounts,
      paragraphSentCounts: paraSentCounts,
      paragraphSentMin: paraSentMin,
      paragraphSentMax: paraSentMax,
      paragraphCv: Number(paraCv.toFixed(3)),
    },
    lexical: {
      mattr40,
      openerCategoryEntropy: openerCatEntropy,
      repeatedOpenerPairs,
      repeatedTrigramsCount,
    },
    windows,
    weakSpotWindows,
    comparison,
    sentences: sentences.map(({ posInPara, paraLenSents, isParaLast, contentWords, ...rest }) => {
      void posInPara;
      void paraLenSents;
      void isParaLast;
      void contentWords;
      return rest;
    }),
  };
}
