export interface Handoff {
  text: string;
  target: 'humanizer' | 'plagiarism';
}

/**
 * Text sent by the Chrome extension. Version 1.2.0 puts it after "#", which browsers never
 * send to the server. Older versions still use "?text=".
 */
export function parseHandoff(search: string, hash: string): Handoff | null {
  const [name, query = ''] = hash.replace(/^#/, '').split('?', 2);
  const text = (new URLSearchParams(query).get('text') || new URLSearchParams(search).get('text') || '').trim();
  if (text.length < 10) return null;
  return { text, target: name === 'plagiarism' ? 'plagiarism' : 'humanizer' };
}

function takeHandoff(): Handoff | null {
  if (typeof window === 'undefined') return null;
  const handoff = parseHandoff(window.location.search, window.location.hash);
  // The address is cleaned before the app renders, so analytics never sees the text.
  if (handoff) window.history.replaceState({}, '', `${window.location.pathname}#${handoff.target}`);
  return handoff;
}

export const initialHandoff = takeHandoff();
