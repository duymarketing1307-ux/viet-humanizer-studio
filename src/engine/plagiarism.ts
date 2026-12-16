import { VI_STOPWORDS } from './dictionaries';

export type PlagiarismSensitivity = 'strict' | 'standard' | 'relaxed';
export type MatchKind = 'EXACT' | 'PARAPHRASE' | 'UNIQUE';
export type VerificationType = 'FULL_PAGE' | 'SEARCH_SNIPPET' | 'LOCAL_SOURCE';

export interface CandidateSourceDoc {
  id: string;
  url: string;
  domain: string;
  title: string;
  text: string;
  verification: VerificationType;
  snippet?: string;
}

export interface SentencePlagiarismMatch {
  sentenceIndex: number;
  paragraph: number;
  text: string;
  wordCount: number;
  kind: MatchKind;
  similarityPct: number;
  exactRunWords: number;
  matchedPhrase: string;
  sharedKeywords: string[];
  sourceId: string | null;
  sourceUrl: string | null;
  sourceDomain: string | null;
  sourceTitle: string | null;
  sourceExcerpt: string | null;
  verification: VerificationType | null;
}

export interface MatchedSourceSummary {
  id: string;
  url: string;
  domain: string;
  title: string;
  verification: VerificationType;
  matchedSentences: number;
  exactSentences: number;
  paraphraseSentences: number;
  contributionPct: number;
  avgSimilarityPct: number;
  sentenceIndices: number[];
  topExcerpt: string;
}

export interface PlagiarismReport {
  mode: 'web' | 'compare';
  sensitivity: PlagiarismSensitivity;
  overallPlagiarismPct: number;
  exactMatchPct: number;
  paraphraseMatchPct: number;
  uniquePct: number;
  totalWords: number;
  totalSentences: number;
  checkedSentences: number;
  exactSentenceCount: number;
  paraphraseSentenceCount: number;
  uniqueSentenceCount: number;
  sourcesScannedCount: number;
  webSearchProvider: string;
  excludedUrls: string[];
  warningNote?: string;
  sources: MatchedSourceSummary[];
  sentences: SentencePlagiarismMatch[];
}

const ABBREV_RE = /\b(TP|Tp|Q|P|TS|ThS|PGS|GS|KTS|KS|BS|Mr|Mrs|Ms|Dr|St|vs|v\.v)\./g;
const ZERO_WIDTH_STRIP_RE = /[\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff\u00ad\u180e]/g;

export function stripMarkdownForScan(raw: string): string {
  return raw
    .replace(ZERO_WIDTH_STRIP_RE, '')
    .replace(/\r\n/g, '\n')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_`~>|]+/g, ' ')
    .replace(/\n{2,}/g, '\n\n')
    .trim();
}

export function splitParagraphsAndSentences(raw: string): Array<{ paragraph: number; text: string }> {
  const cleaned = stripMarkdownForScan(raw);
  const paras = cleaned
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const out: Array<{ paragraph: number; text: string }> = [];
  const sentinel = '\uE000';

  paras.forEach((para, pIdx) => {
    const protectedStr = para
      .replace(/(?<=\d)\.(?=\d)/g, sentinel)
      .replace(/(?<=[A-Za-z0-9])\.(?=[A-Za-z]{2,})/g, sentinel)
      .replace(ABBREV_RE, `$1${sentinel}`)
      .replace(/\.\.\./g, sentinel.repeat(3));

    const parts = protectedStr
      .split(/(?<=[.!?…])\s+/)
      .map((s) => s.replace(new RegExp(sentinel.repeat(3), 'g'), '...').replace(new RegExp(sentinel, 'g'), '.').trim())
      .filter(Boolean);

    for (const s of parts) {
      out.push({ paragraph: pIdx + 1, text: s });
    }
  });

  return out;
}

export function normTokens(text: string): string[] {
  return (
    text
      .replace(ZERO_WIDTH_STRIP_RE, '')
      .normalize('NFC')
      .toLowerCase()
      .match(/[0-9a-zà-ỹđ]+(?:[.,/%-][0-9a-zà-ỹđ]+)*/gi) || []
  ).map((w) => w.toLowerCase());
}

function contentTokens(tokens: string[]): string[] {
  return tokens.filter((w) => w.length >= 2 && !VI_STOPWORDS.has(w));
}

function buildTrigramSet(tokens: string[]): Set<string> {
  const s = new Set<string>();
  for (let i = 0; i <= tokens.length - 3; i++) {
    s.add(`${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]}`);
  }
  return s;
}

function buildFourgramIndex(tokens: string[]): Map<string, number[]> {
  const idx = new Map<string, number[]>();
  for (let i = 0; i <= tokens.length - 4; i++) {
    const key = `${tokens[i]} ${tokens[i + 1]} ${tokens[i + 2]} ${tokens[i + 3]}`;
    const arr = idx.get(key);
    if (arr) {
      if (arr.length < 12) arr.push(i);
    } else {
      idx.set(key, [i]);
    }
  }
  return idx;
}

export function extractDomain(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url.slice(0, 48) || 'local-source';
  }
}

export function isUrlExcluded(url: string, excludedPatterns: string[]): boolean {
  if (!excludedPatterns.length) return false;
  const lowUrl = url.toLowerCase().trim();
  const host = extractDomain(lowUrl).toLowerCase();
  return excludedPatterns.some((pat) => {
    const clean = pat.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '');
    if (!clean) return false;
    return host === clean || host.endsWith(`.${clean}`) || lowUrl.includes(clean);
  });
}

/**
 * Selects up to `maxQueries` distinctive, evenly spread sentences from the input
 * to send as verbatim search queries to live web search engines (like Quetext DeepSearch).
 */
export function selectSearchFingerprintSentences(rawText: string, maxQueries = 10): Array<{ index: number; text: string; query: string }> {
  const sents = splitParagraphsAndSentences(rawText);
  const scored = sents
    .map((s, idx) => {
      const toks = normTokens(s.text);
      const cToks = contentTokens(toks);
      if (toks.length < 7 || cToks.length < 4) return null;
      // Prefer informative mid-to-long sentences with unique content words and facts
      const uniqRatio = new Set(cToks).size / Math.max(cToks.length, 1);
      const lenScore = toks.length >= 11 && toks.length <= 36 ? 1.25 : 0.9;
      const numBonus = /\d/.test(s.text) ? 0.15 : 0;
      const score = cToks.length * uniqRatio * lenScore + numBonus;
      // Clean ~10-16 word verbatim window for crisp web search matching
      const rawWords = s.text.trim().split(/\s+/);
      const query = rawWords.length > 18 ? rawWords.slice(0, 16).join(' ') : s.text.trim();
      return { index: idx + 1, text: s.text, query, score };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  if (scored.length <= maxQueries) {
    return scored.map(({ index, text, query }) => ({ index, text, query }));
  }

  // Stratified pick across buckets so beginning, middle, and end of article are ALL covered
  const picked: Array<{ index: number; text: string; query: string }> = [];
  const bucketSize = scored.length / maxQueries;
  for (let b = 0; b < maxQueries; b++) {
    const start = Math.floor(b * bucketSize);
    const end = Math.max(start + 1, Math.floor((b + 1) * bucketSize));
    const slice = scored.slice(start, end);
    slice.sort((a, bItem) => bItem.score - a.score);
    if (slice[0]) {
      picked.push({ index: slice[0].index, text: slice[0].text, query: slice[0].query });
    }
  }
  return picked;
}

interface PreparedSource {
  doc: CandidateSourceDoc;
  tokens: string[];
  fourgramIndex: Map<string, number[]>;
  sentences: Array<{ text: string; tokens: string[]; contentSet: Set<string>; trigramSet: Set<string> }>;
}

function prepareSourceDoc(doc: CandidateSourceDoc): PreparedSource {
  const clean = stripMarkdownForScan(doc.text);
  const tokens = normTokens(clean);
  const fourgramIndex = buildFourgramIndex(tokens);
  const sents = splitParagraphsAndSentences(clean)
    .slice(0, 450)
    .map((s) => {
      const st = normTokens(s.text);
      return {
        text: s.text,
        tokens: st,
        contentSet: new Set(contentTokens(st)),
        trigramSet: buildTrigramSet(st),
      };
    })
    .filter((s) => s.tokens.length >= 4);

  return { doc, tokens, fourgramIndex, sentences: sents };
}

interface SensitivityThresholds {
  exactMinRun: number;
  exactMidRun: number;
  exactMidRatio: number;
  exactShortRun: number;
  exactShortRatio: number;
  exactFourgramRatio: number;
  exactFourgramMinRun: number;
  paraContainment: number;
  paraDice: number;
  paraMinSharedContent: number;
  paraMinContentInExact: number;
}

/**
 * Calibrated specifically for Vietnamese (syllable-spaced language where 1 technical term like
 * "tối ưu hóa công cụ tìm kiếm" = 7 tokens and "Ủy ban nhân dân Thành phố Hồ Chí Minh" = 9 tokens).
 */
function getThresholds(sensitivity: PlagiarismSensitivity): SensitivityThresholds {
  if (sensitivity === 'strict') {
    return {
      exactMinRun: 8,
      exactMidRun: 6,
      exactMidRatio: 0.30,
      exactShortRun: 5,
      exactShortRatio: 0.50,
      exactFourgramRatio: 0.38,
      exactFourgramMinRun: 5,
      paraContainment: 0.45,
      paraDice: 0.42,
      paraMinSharedContent: 4,
      paraMinContentInExact: 4,
    };
  }
  if (sensitivity === 'relaxed') {
    return {
      exactMinRun: 12,
      exactMidRun: 9,
      exactMidRatio: 0.38,
      exactShortRun: 7,
      exactShortRatio: 0.60,
      exactFourgramRatio: 0.55,
      exactFourgramMinRun: 7,
      paraContainment: 0.60,
      paraDice: 0.54,
      paraMinSharedContent: 6,
      paraMinContentInExact: 5,
    };
  }
  return {
    exactMinRun: 10,
    exactMidRun: 8,
    exactMidRatio: 0.32,
    exactShortRun: 6,
    exactShortRatio: 0.55,
    exactFourgramRatio: 0.45,
    exactFourgramMinRun: 6,
    paraContainment: 0.52,
    paraDice: 0.46,
    paraMinSharedContent: 5,
    paraMinContentInExact: 4,
  };
}

/**
 * Deterministic 2-layer Plagiarism Alignment Engine (Exact Copy + Fuzzy Paraphrase).
 * Never hallucinates scores — strictly compares input sentences against verified candidate docs.
 */
export function runPlagiarismComparison(params: {
  inputText: string;
  candidateDocs: CandidateSourceDoc[];
  mode: 'web' | 'compare';
  sensitivity?: PlagiarismSensitivity;
  excludedUrls?: string[];
  webSearchProvider?: string;
  warningNote?: string;
}): PlagiarismReport {
  const {
    inputText,
    candidateDocs,
    mode,
    sensitivity = 'standard',
    excludedUrls = [],
    webSearchProvider = 'Đối chiếu nguồn cục bộ',
    warningNote,
  } = params;

  const th = getThresholds(sensitivity);
  const filteredDocs = candidateDocs.filter((d) => d.text.trim().length >= 25 && !isUrlExcluded(d.url, excludedUrls));
  const preparedSources = filteredDocs.map(prepareSourceDoc);

  const rawSentences = splitParagraphsAndSentences(inputText);
  const sentenceResults: SentencePlagiarismMatch[] = [];

  let totalWords = 0;
  let checkedSentences = 0;

  rawSentences.forEach((sObj, idx) => {
    const sIdx = idx + 1;
    const sTokens = normTokens(sObj.text);
    const wordCount = sTokens.length;
    totalWords += wordCount;

    if (wordCount < 5 || preparedSources.length === 0) {
      sentenceResults.push({
        sentenceIndex: sIdx,
        paragraph: sObj.paragraph,
        text: sObj.text,
        wordCount,
        kind: 'UNIQUE',
        similarityPct: 0,
        exactRunWords: 0,
        matchedPhrase: '',
        sharedKeywords: [],
        sourceId: null,
        sourceUrl: null,
        sourceDomain: null,
        sourceTitle: null,
        sourceExcerpt: null,
        verification: null,
      });
      return;
    }

    checkedSentences++;
    const sContent = contentTokens(sTokens);
    const sContentSet = new Set(sContent);
    const sTrigrams = buildTrigramSet(sTokens);

    let bestKind: MatchKind = 'UNIQUE';
    let bestSim = 0;
    let bestExactRun = 0;
    let bestPhrase = '';
    let bestShared: string[] = [];
    let bestSource: CandidateSourceDoc | null = null;
    let bestExcerpt: string | null = null;

    for (const src of preparedSources) {
      // Layer 1: Exact consecutive word-run & 4-gram coverage via inverted index
      let maxRun = 0;
      let bestRunStartInSent = 0;
      let bestRunStartInSrc = 0;
      let matchedFourgrams = 0;
      const totalFourgrams = Math.max(0, sTokens.length - 3);

      for (let i = 0; i <= sTokens.length - 4; i++) {
        const key = `${sTokens[i]} ${sTokens[i + 1]} ${sTokens[i + 2]} ${sTokens[i + 3]}`;
        const hits = src.fourgramIndex.get(key);
        if (!hits) continue;
        matchedFourgrams++;
        for (const pos of hits) {
          let run = 4;
          while (
            i + run < sTokens.length &&
            pos + run < src.tokens.length &&
            sTokens[i + run] === src.tokens[pos + run]
          ) {
            run++;
          }
          if (run > maxRun) {
            maxRun = run;
            bestRunStartInSent = i;
            bestRunStartInSrc = pos;
          }
        }
      }

      const exactSlice = maxRun > 0 ? sTokens.slice(bestRunStartInSent, bestRunStartInSent + maxRun) : [];
      const exactContentCount = contentTokens(exactSlice).length;
      const fourgramRatio = totalFourgrams > 0 ? matchedFourgrams / totalFourgrams : 0;
      const exactRatio = maxRun / Math.max(wordCount, 1);

      const isExactMatch =
        exactContentCount >= th.paraMinContentInExact &&
        (maxRun >= th.exactMinRun ||
          (maxRun >= th.exactMidRun && exactRatio >= th.exactMidRatio) ||
          (wordCount <= 12 && maxRun >= th.exactShortRun && exactRatio >= th.exactShortRatio) ||
          (fourgramRatio >= th.exactFourgramRatio && maxRun >= th.exactFourgramMinRun));

      if (isExactMatch) {
        const simPct = Math.min(100, Math.round(Math.max(exactRatio * 100, fourgramRatio * 100, 55)));
        if (bestKind !== 'EXACT' || simPct > bestSim || (simPct === bestSim && maxRun > bestExactRun)) {
          bestKind = 'EXACT';
          bestSim = simPct;
          bestExactRun = maxRun;
          bestPhrase = exactSlice.join(' ');
          bestShared = contentTokens(exactSlice).slice(0, 8);
          bestSource = src.doc;
          // Build crisp surrounding excerpt from source tokens
          const exStart = Math.max(0, bestRunStartInSrc - 8);
          const exEnd = Math.min(src.tokens.length, bestRunStartInSrc + maxRun + 12);
          bestExcerpt = `${exStart > 0 ? '...' : ''}${src.tokens.slice(exStart, exEnd).join(' ')}${exEnd < src.tokens.length ? '...' : ''}`;
        }
        continue;
      }

      // Layer 2: Fuzzy / Paraphrase Match (content-word containment, Dice & trigram overlap per source sentence)
      if (sContentSet.size >= 4) {
        for (const srcSent of src.sentences) {
          if (srcSent.contentSet.size < 4) continue;
          const shared: string[] = [];
          for (const w of sContentSet) {
            if (srcSent.contentSet.has(w)) shared.push(w);
          }
          if (shared.length < th.paraMinSharedContent) continue;

          const containment = shared.length / sContentSet.size;
          const dice = (2 * shared.length) / (sContentSet.size + srcSent.contentSet.size);
          let triShared = 0;
          if (sTrigrams.size > 0 && srcSent.trigramSet.size > 0) {
            for (const g of sTrigrams) {
              if (srcSent.trigramSet.has(g)) triShared++;
            }
          }
          const triRatio = sTrigrams.size > 0 ? triShared / sTrigrams.size : 0;

          const isParaphrase =
            (containment >= th.paraContainment && dice >= th.paraDice - 0.08) ||
            dice >= th.paraDice ||
            (triRatio >= 0.30 && shared.length >= th.paraMinSharedContent);

          if (isParaphrase) {
            const simPct = Math.min(
              92,
              Math.max(45, Math.round(Math.max(containment, dice, triRatio + 0.25) * 100))
            );
            if (bestKind === 'UNIQUE' || (bestKind === 'PARAPHRASE' && simPct > bestSim)) {
              bestKind = 'PARAPHRASE';
              bestSim = simPct;
              bestExactRun = maxRun;
              bestPhrase = shared.slice(0, 6).join(', ');
              bestShared = shared.slice(0, 8);
              bestSource = src.doc;
              bestExcerpt = srcSent.text.length > 260 ? `${srcSent.text.slice(0, 257)}...` : srcSent.text;
            }
          }
        }
      }
    }

    sentenceResults.push({
      sentenceIndex: sIdx,
      paragraph: sObj.paragraph,
      text: sObj.text,
      wordCount,
      kind: bestKind,
      similarityPct: bestSim,
      exactRunWords: bestExactRun,
      matchedPhrase: bestPhrase,
      sharedKeywords: bestShared,
      sourceId: bestSource?.id || null,
      sourceUrl: bestSource?.url || null,
      sourceDomain: bestSource?.domain || null,
      sourceTitle: bestSource?.title || null,
      sourceExcerpt: bestExcerpt,
      verification: bestSource?.verification || null,
    });
  });

  // Aggregate document-level plagiarism % (word-weighted, transparent breakdown)
  let exactWords = 0;
  let paraphraseWords = 0;
  let exactSentenceCount = 0;
  let paraphraseSentenceCount = 0;
  let uniqueSentenceCount = 0;

  const sourceMap = new Map<
    string,
    {
      doc: CandidateSourceDoc;
      exactSents: number;
      paraSents: number;
      weightedWords: number;
      simSum: number;
      indices: number[];
      topExcerpt: string;
    }
  >();

  const docLookup = new Map(filteredDocs.map((d) => [d.id, d]));

  for (const sr of sentenceResults) {
    // Proportional word weighting avoids over-counting a 45-word sentence when only 12 words matched
    const exactCreditWords =
      sr.kind === 'EXACT'
        ? Math.min(sr.wordCount, Math.max(sr.exactRunWords, Math.round((sr.wordCount * sr.similarityPct) / 100)))
        : 0;
    const paraCreditWords =
      sr.kind === 'PARAPHRASE' ? Math.round(sr.wordCount * Math.min(0.85, Math.max(0.45, sr.similarityPct / 100))) : 0;

    if (sr.kind === 'EXACT') {
      exactSentenceCount++;
      exactWords += exactCreditWords;
    } else if (sr.kind === 'PARAPHRASE') {
      paraphraseSentenceCount++;
      paraphraseWords += paraCreditWords;
    } else {
      uniqueSentenceCount++;
    }

    if (sr.sourceId && sr.kind !== 'UNIQUE') {
      const doc = docLookup.get(sr.sourceId);
      if (!doc) continue;
      const cur = sourceMap.get(sr.sourceId) || {
        doc,
        exactSents: 0,
        paraSents: 0,
        weightedWords: 0,
        simSum: 0,
        indices: [],
        topExcerpt: sr.sourceExcerpt || doc.snippet || '',
      };
      if (sr.kind === 'EXACT') {
        cur.exactSents++;
        cur.weightedWords += exactCreditWords;
      } else {
        cur.paraSents++;
        cur.weightedWords += paraCreditWords * 0.75;
      }
      cur.simSum += sr.similarityPct;
      cur.indices.push(sr.sentenceIndex);
      if (!cur.topExcerpt && sr.sourceExcerpt) cur.topExcerpt = sr.sourceExcerpt;
      sourceMap.set(sr.sourceId, cur);
    }
  }

  const denom = Math.max(totalWords, 1);
  const noProse = totalWords === 0 || checkedSentences === 0;
  const weightedParaWords = paraphraseWords * 0.75;
  const exactMatchPct = noProse ? 0 : Number(((exactWords / denom) * 100).toFixed(1));
  const paraphraseMatchPct = noProse ? 0 : Number(((weightedParaWords / denom) * 100).toFixed(1));
  const overallPlagiarismPct = noProse ? 0 : Math.min(100, Math.round(exactMatchPct + paraphraseMatchPct));
  const uniquePct = noProse ? 0 : Math.max(0, 100 - overallPlagiarismPct);
  const finalWarning =
    warningNote ||
    (noProse ? 'Không tìm thấy câu văn xuôi đủ dài (>= 5 từ) để đối chiếu đạo văn.' : undefined);

  const sources: MatchedSourceSummary[] = [...sourceMap.values()]
    .map((entry) => {
      const totalMatched = entry.exactSents + entry.paraSents;
      return {
        id: entry.doc.id,
        url: entry.doc.url,
        domain: entry.doc.domain,
        title: entry.doc.title,
        verification: entry.doc.verification,
        matchedSentences: totalMatched,
        exactSentences: entry.exactSents,
        paraphraseSentences: entry.paraSents,
        contributionPct: Math.min(100, Math.max(1, Math.round((entry.weightedWords / denom) * 100))),
        avgSimilarityPct: Math.round(entry.simSum / Math.max(totalMatched, 1)),
        sentenceIndices: entry.indices,
        topExcerpt: entry.topExcerpt,
      };
    })
    .sort((a, b) => b.contributionPct - a.contributionPct || b.matchedSentences - a.matchedSentences);

  return {
    mode,
    sensitivity,
    overallPlagiarismPct,
    exactMatchPct,
    paraphraseMatchPct,
    uniquePct,
    totalWords,
    totalSentences: sentenceResults.length,
    checkedSentences,
    exactSentenceCount,
    paraphraseSentenceCount,
    uniqueSentenceCount,
    sourcesScannedCount: filteredDocs.length,
    webSearchProvider,
    excludedUrls,
    warningNote: finalWarning,
    sources,
    sentences: sentenceResults,
  };
}

export function formatCitation(source: MatchedSourceSummary, style: 'apa' | 'mla' | 'web'): string {
  const today = new Date().toISOString().slice(0, 10);
  if (style === 'apa') {
    return `${source.domain}. (${today.slice(0, 4)}). ${source.title}. Truy cập ngày ${today}, từ ${source.url}`;
  }
  if (style === 'mla') {
    return `"${source.title}." ${source.domain}, ${source.url}. Accessed ${today}.`;
  }
  return `Nguồn tham khảo: ${source.title} (${source.domain}) — ${source.url}`;
}
