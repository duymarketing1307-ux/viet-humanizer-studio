const MAX_SAFE_ENCODED_LEN = 3600;

function trimToSafeEncodedLength(rawText, maxEncoded = MAX_SAFE_ENCODED_LEN) {
  const clean = (rawText || '').trim();
  if (!clean) return { encoded: '', truncated: false };
  const fullEncoded = encodeURIComponent(clean);
  if (fullEncoded.length <= maxEncoded) {
    return { encoded: fullEncoded, truncated: false };
  }
  // Binary search exact UTF-16 boundary so encoded URI never exceeds Cloudflare/Chrome safe limits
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
  // Avoid cutting mid-word when possible
  let cut = clean.slice(0, lo);
  const lastSpace = cut.lastIndexOf(' ');
  if (lastSpace > cut.length * 0.7) {
    cut = cut.slice(0, lastSpace);
  }
  return { encoded: encodeURIComponent(cut.trim()), truncated: true };
}

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'vh-humanize-selection',
      title: '✨ Viết lại tự nhiên với PenBot (Viet Humanizer)',
      contexts: ['selection'],
    });
    chrome.contextMenus.create({
      id: 'vh-plagiarism-selection',
      title: '🔍 Kiểm tra Đạo văn đoạn này (Viet Humanizer)',
      contexts: ['selection'],
    });
  });
});

chrome.contextMenus.onClicked.addListener((info) => {
  const selected = (info.selectionText || '').trim();
  if (!selected) return;
  const { encoded } = trimToSafeEncodedLength(selected, MAX_SAFE_ENCODED_LEN);
  const hash = info.menuItemId === 'vh-plagiarism-selection' ? 'plagiarism' : 'humanizer';
  chrome.tabs.create({ url: `https://viethumanizer.io.vn/?text=${encoded}#${hash}` });
});
