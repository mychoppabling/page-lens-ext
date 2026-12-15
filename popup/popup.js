const statusEl = document.getElementById('status');
const statsSection = document.getElementById('statsSection');
const statsBox = document.getElementById('statsBox');
const toggleWidgetBtn = document.getElementById('toggleWidgetBtn');
const headingsCheckbox = document.getElementById('headingsCheckbox');
const imagesCheckbox = document.getElementById('imagesCheckbox');
const notesList = document.getElementById('notesList');

async function sendToActiveTab(message) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id) throw new Error('Нет активной вкладки');
  return await chrome.tabs.sendMessage(tab.id, message);
}

function renderStats(stats) {
  statsBox.textContent = '';
  const lines = [
    `Слова: ${stats.wordCount}`,
    `Время чтения: ~${stats.readingTimeMin} мин`,
    `Заголовки: ${stats.headingsCount}`,
    `Ссылки: ${stats.linksCount} (внешних: ${stats.externalLinksCount})`,
    `Картинки без alt: ${stats.imagesWithoutAlt}`,
  ];
  lines.forEach((line) => {
    const div = document.createElement('div');
    div.textContent = line;
    statsBox.appendChild(div);
  });
}

async function loadNotes() {
  const res = await chrome.runtime.sendMessage({ type: 'GET_ALL_NOTES' });
  notesList.textContent = '';
  if (!res || !res.notes) return;
  res.notes.forEach(({ hostname, note }) => {
    const li = document.createElement('li');
    const text = document.createElement('span');
    text.textContent = `${hostname}: ${note}`;
    const delBtn = document.createElement('button');
    delBtn.textContent = 'Удалить';
    delBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({
        type: 'SAVE_DOMAIN_NOTE',
        payload: { hostname, text: '' },
      });
      await loadNotes();
      try {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (tab && tab.url && tab.url.includes(hostname)) {
          await chrome.tabs.sendMessage(tab.id, { type: 'SYNC_NOTE', payload: { note: '' } });
        }
      } catch {}
    });
    li.append(text, delBtn);
    notesList.appendChild(li);
  });
}

async function init() {
  try {
    const res = await sendToActiveTab({ type: 'GET_STATS' });
    if (res && res.ok) {
      statsSection.hidden = false;
      renderStats(res.stats);
      headingsCheckbox.checked = !!res.state.highlightHeadings;
      imagesCheckbox.checked = !!res.state.highlightImages;
    }
  } catch (e) {
    statsSection.hidden = true;
    statusEl.textContent = 'На этой странице инспектор недоступен';
  }
  await loadNotes();
}

toggleWidgetBtn.addEventListener('click', async () => {
  try {
    await sendToActiveTab({ type: 'TOGGLE_WIDGET' });
  } catch {}
});

headingsCheckbox.addEventListener('change', async () => {
  try {
    await sendToActiveTab({
      type: 'SET_HIGHLIGHT',
      payload: { kind: 'headings', value: headingsCheckbox.checked },
    });
  } catch {}
});

imagesCheckbox.addEventListener('change', async () => {
  try {
    await sendToActiveTab({
      type: 'SET_HIGHLIGHT',
      payload: { kind: 'images', value: imagesCheckbox.checked },
    });
  } catch {}
});

init();