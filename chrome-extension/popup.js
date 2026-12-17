const txt = document.getElementById('txt');
const btnHumanize = document.getElementById('btnHumanize');
const btnPlag = document.getElementById('btnPlag');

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
      if (sel && txt) txt.value = sel;
    })
    .catch(() => {});
});

function openStudio(hash) {
  const val = (txt?.value || '').trim();
  const base = 'https://viethumanizer.io.vn/';
  const url = val ? `${base}?text=${encodeURIComponent(val.slice(0, 3500))}#${hash}` : `${base}#${hash}`;
  chrome.tabs.create({ url });
}

btnHumanize?.addEventListener('click', () => openStudio('humanizer'));
btnPlag?.addEventListener('click', () => openStudio('plagiarism'));
