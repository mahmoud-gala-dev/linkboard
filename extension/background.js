const APP = 'https://mahmoud-gala-dev.github.io/linkboard/';

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'save-linkboard',
    title: 'احفظ الصفحة في Linkboard',
    contexts: ['page', 'link']
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  const url = info.linkUrl || (tab && tab.url) || '';
  if (!url) return;
  const title = info.linkUrl ? '' : ((tab && tab.title) || '');
  chrome.tabs.create({ url: APP + '?url=' + encodeURIComponent(url) + '&title=' + encodeURIComponent(title) });
});

chrome.action.onClicked.addListener((tab) => {
  const url = (tab && tab.url) || '';
  chrome.tabs.create({ url: APP + '?url=' + encodeURIComponent(url) + '&title=' + encodeURIComponent((tab && tab.title) || '') });
});
