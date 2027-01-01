const APP = 'https://mahmoud-gala-dev.github.io/linkboard/';
let current = { url: '', title: '' };

chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
  const t = tabs && tabs[0];
  if (!t) return;
  current = { url: t.url || '', title: t.title || '' };
  document.getElementById('info').textContent = current.title || current.url;
});

document.getElementById('save').onclick = () => {
  chrome.tabs.create({ url: APP + '?url=' + encodeURIComponent(current.url) + '&title=' + encodeURIComponent(current.title) });
  window.close();
};

document.getElementById('open').onclick = () => {
  chrome.tabs.create({ url: APP });
  window.close();
};
