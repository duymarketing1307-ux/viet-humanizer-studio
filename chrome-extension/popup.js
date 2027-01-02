const MAX_SAFE_ENCODED_LEN = 60000;
const txt = document.getElementById('txt');
const btnHumanize = document.getElementById('btnHumanize');
const btnPlag = document.getElementById('btnPlag');
const metaEl = document.getElementById('meta');

function trimToSafeEncodedLength(rawText, maxEncoded = MAX_SAFE_ENCODED_LEN) {
  const clean = (rawText || '').trim();
  if (!clean) return { encoded: '', truncated: false };
  const fullEncoded = encodeURIComponent(clean);
  if (fullEncoded.length <= maxEncoded) {
    return { encoded: fullEncoded, truncated: false };
  }
  let lo = 0;
  let hi = clean.length;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (encodeURIComponent(clean.slice(0, mid)).length <= maxEncoded) {
      lo = mid;
    } else {
      hi = mid - 1;
    }
  }
  let cut = clean.slice(0, lo);
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > cut.length * 0.7) {
    cut = cut.slice(0, lastSpace);
  }
  return { encoded: encodeURIComponent(cut.trim()), truncated: true };
}

function updateMeta(note) {
  if (!metaEl || !txt) return;
  const val = txt.value.trim();
  const words = val ? val.split(/\s+/).length : 0;
  const encodedLen = val ? encodeURIComponent(val).length : 0;
  if (note) {
    metaEl.textContent = note;
    return;
  }
  if (!val) {
    metaEl.textContent = '0 từ · Sẵn sàng chuyển sang viethumanizer.io.vn';
  } else if (encodedLen > MAX_SAFE_ENCODED_LEN) {
    metaEl.textContent = `${words} từ · Văn bản dài — sẽ tự copy toàn văn + gửi phần đầu an toàn`;
  } else {
    metaEl.textContent = `${words} từ · Chuyển toàn bộ sang Viet Humanizer`;
  }
}

txt?.addEventListener('input', () => updateMeta());

function htmlFragmentToMarkdown(rawHtml) {
  if (!rawHtml || !rawHtml.trim()) return '';
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  const blocks = [];
  const walk = (el) => {
    const tag = el.tagName ? el.tagName.toLowerCase() : '';
    if (!tag || /^(style|script|meta|link|title|xml|noscript|svg)$/.test(tag)) return;
    if (/^h([1-6])$/.test(tag)) {
      const lvl = parseInt(tag[1], 10);
      const t = (el.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      if (t) blocks.push(`${'#'.repeat(lvl)} ${t}`);
      return;
    }
    const cls = el.getAttribute('class') || '';
    const mCls = cls.match(/\b(?:MsoHeading|Heading)([1-6])\b/i);
    if (mCls || /\bMsoTitle\b/i.test(cls)) {
      const lvl = mCls ? parseInt(mCls[1], 10) : 1;
      const t = (el.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      if (t) blocks.push(`${'#'.repeat(lvl)} ${t}`);
      return;
    }
    if (tag === 'ul' || tag === 'ol') {
      const items = Array.from(el.children)
        .filter((c) => c.tagName && c.tagName.toLowerCase() === 'li')
        .map((li, idx) => {
          const t = (li.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
          return t ? (tag === 'ol' ? `${idx + 1}. ${t}` : `- ${t}`) : '';
        })
        .filter(Boolean);
      if (items.length) blocks.push(items.join('\n'));
      return;
    }
    if (tag === 'p') {
      const t = (el.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      if (t) blocks.push(t);
      return;
    }
    const hasBlock = el.querySelector && el.querySelector('h1,h2,h3,h4,h5,h6,p,div,ul,ol,table,blockquote');
    if (hasBlock) {
      Array.from(el.children).forEach(walk);
    } else {
      const t = (el.textContent || '').replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
      if (t) blocks.push(t);
    }
  };
  Array.from(doc.body.children).forEach(walk);
  return blocks.join('\n\n').replace(/\n{3,}/g, '\n\n').trim();
}

txt?.addEventListener('paste', (e) => {
  const html = e.clipboardData?.getData('text/html') || '';
  const plain = e.clipboardData?.getData('text/plain') || '';
  if (!html || (/^\s*#{1,6}\s+/m.test(plain) && !/<h[1-6]\b|MsoHeading|MsoTitle/i.test(html))) return;
  const md = htmlFragmentToMarkdown(html);
  if (md && /^#{1,6}\s+/m.test(md)) {
    e.preventDefault();
    const start = txt.selectionStart ?? txt.value.length;
    const end = txt.selectionEnd ?? txt.value.length;
    txt.value = txt.value.slice(0, start) + md + txt.value.slice(end);
    const pos = start + md.length;
    txt.setSelectionRange(pos, pos);
    updateMeta('Đã dán giữ nguyên định dạng H1–H6!');
  }
});

// Auto-grab highlighted text from the active browser tab when opening popup
chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const tabId = tabs[0]?.id;
  if (!tabId) return;
  chrome.scripting
    .executeScript({
      target: { tabId },
      func: () => window.getSelection()?.toString() || '',
    })
    .then((res) => {
      const sel = (res?.[0]?.result || '').trim();
      if (sel && txt) {
        txt.value = sel;
        updateMeta();
      }
    })
    .catch(() => {});
});

async function openStudio(hash) {
  const val = (txt?.value || '').trim();
  const base = 'https://viethumanizer.io.vn/';
  if (!val) {
    chrome.tabs.create({ url: `${base}#${hash}` });
    return;
  }
  const { encoded, truncated } = trimToSafeEncodedLength(val, MAX_SAFE_ENCODED_LEN);
  if (truncated) {
    try {
      await navigator.clipboard.writeText(val);
      updateMeta('Đã copy toàn văn vào Clipboard + mở Studio!');
    } catch {
      updateMeta('Đang mở Studio với đoạn đầu an toàn...');
    }
  }
  chrome.tabs.create({ url: `${base}#${hash}?text=${encoded}` });
}

btnHumanize?.addEventListener('click', () => openStudio('humanizer'));
btnPlag?.addEventListener('click', () => openStudio('plagiarism'));
updateMeta();
