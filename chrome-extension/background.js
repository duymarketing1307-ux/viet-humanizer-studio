chrome.runtime.onInstalled.addListener(() => {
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

chrome.contextMenus.onClicked.addListener((info) => {
  const selected = (info.selectionText || '').trim();
  if (!selected) return;
  const encoded = encodeURIComponent(selected.slice(0, 3500));
  if (info.menuItemId === 'vh-plagiarism-selection') {
    chrome.tabs.create({ url: `https://viethumanizer.io.vn/?text=${encoded}#plagiarism` });
  } else {
    chrome.tabs.create({ url: `https://viethumanizer.io.vn/?text=${encoded}#humanizer` });
  }
});
