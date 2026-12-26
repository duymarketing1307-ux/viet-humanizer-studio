import { tokenizeWords } from './analyzer';

/** One rewrite credit covers this many words. The model shortens anything much longer. */
export const WORDS_PER_CREDIT = 1500;
/** Parts end at a sentence, so one can run slightly over. The server refuses more than this. */
export const MAX_PART_WORDS = 1800;
export const PARTS_AT_ONCE = 3;
const MAX_PIECE_WORDS = 250;

export function creditsFor(words: number): number {
  return Math.max(1, Math.ceil(words / WORDS_PER_CREDIT));
}

const count = (text: string) => tokenizeWords(text).length;

/** Lines, then sentences, then groups of words. Joined back they give the exact input. */
function toPieces(text: string): string[] {
  return (text.match(/[^\n]*\n+|[^\n]+$/g) || []).flatMap((line) => {
    if (count(line) <= MAX_PIECE_WORDS) return [line];
    return (line.match(/[\s\S]*?[.!?…]["”’)]*\s+|[\s\S]+$/g) || [line]).flatMap((sentence) =>
      count(sentence) <= MAX_PIECE_WORDS ? [sentence] : sentence.match(/(?:\S+\s*){1,200}/g) || [sentence]
    );
  });
}

function isHeading(piece: string): boolean {
  const line = piece.trim();
  return /^#{1,6}\s/.test(line) || (line.length > 0 && count(line) <= 14 && !/[.!?…:;,"”)]$/.test(line));
}

/** Splits an article into even parts, one per credit. A heading stays with the text below it. */
export function splitArticle(text: string): string[] {
  const total = count(text);
  const parts = creditsFor(total);
  if (parts === 1) return [text];

  const out: string[][] = [[]];
  let used = 0;
  for (const piece of toPieces(text)) {
    const words = count(piece);
    const end = (total * out.length) / parts;
    if (out.length < parts && used > 0 && used + words / 2 > end) {
      const current = out[out.length - 1];
      const next: string[] = [];
      // At most a heading and its subheading: a plain list also looks like a run of headings.
      for (let moved = 0; moved < 2 && current.length > 1 && isHeading(current[current.length - 1]); moved++) {
        next.unshift(current.pop()!);
      }
      out.push(next);
    }
    out[out.length - 1].push(piece);
    used += words;
  }
  return out.map((pieces) => pieces.join('')).filter((part) => part.trim());
}
