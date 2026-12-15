(function () {
  function collectPageStats() {
    const title = document.title || '';
    const hostname = location.hostname || '';

    // Текст страницы без нашего виджета
    let bodyText = '';
    if (document.body) {
      const clone = document.body.cloneNode(true);
      const host = clone.querySelector('#page-lens-host');
      if (host) host.remove();
      bodyText = clone.innerText || clone.textContent || '';
    }
    const cleaned = bodyText.replace(/\s+/g, ' ').trim();
    const words = cleaned ? cleaned.split(' ').filter(Boolean) : [];
    const wordCount = words.length;
    const readingTimeMin = Math.max(1, Math.ceil(wordCount / 200));

    const headingsCount = document.querySelectorAll('h1, h2, h3').length;

    const links = Array.from(document.querySelectorAll('a[href]'));
    const linksCount = links.length;
    let externalLinksCount = 0;
    links.forEach((a) => {
      try {
        const u = new URL(a.href, location.href);
        if (u.hostname && u.hostname !== location.hostname) externalLinksCount++;
      } catch {}
    });

    const imgs = Array.from(document.querySelectorAll('img'));
    const imagesWithoutAlt = imgs.filter((img) => !img.getAttribute('alt') || !img.getAttribute('alt').trim()).length;

    return {
      title,
      hostname,
      wordCount,
      readingTimeMin,
      headingsCount,
      linksCount,
      externalLinksCount,
      imagesWithoutAlt,
    };
  }

  // Состояние виджета
  const state = {
    collapsed: false,
    highlightHeadings: false,
    highlightImages: false,
  };

  function clearHighlights() {
    document.querySelectorAll('[data-page-lens-highlight]').forEach((el) => {
      el.style.outline = '';
      el.removeAttribute('data-page-lens-highlight');
    });
  }

  function applyHighlights() {
    clearHighlights();
    if (state.highlightHeadings) {
      document.querySelectorAll('h1, h2, h3').forEach((el) => {
        el.style.outline = '2px solid #2563eb';
        el.setAttribute('data-page-lens-highlight', 'heading');
      });
    }
    if (state.highlightImages) {
      document.querySelectorAll('img').forEach((img) => {
        if (!img.getAttribute('alt') || !img.getAttribute('alt').trim()) {
          img.style.outline = '3px solid #dc2626';
          img.setAttribute('data-page-lens-highlight', 'img');
        }
      });
    }
  }

  let shadowRoot = null;
  let statsEl = null;
  let noteTextarea = null;
  let statusEl = null;
  let collapseBtn = null;
  let panelEl = null;

  function renderStats(stats) {
    if (!statsEl) return;
    statsEl.textContent = '';
    const lines = [
      `Слова: ${stats.wordCount}`,
      `Время чтения: ~${stats.readingTimeMin} мин`,
      `Заголовки (H1-H3): ${stats.headingsCount}`,
      `Ссылки: ${stats.linksCount} (внешних: ${stats.externalLinksCount})`,
      `Картинки без alt: ${stats.imagesWithoutAlt}`,
    ];
    lines.forEach((line) => {
      const div = document.createElement('div');
      div.textContent = line;
      statsEl.appendChild(div);
    });
  }

  function setStatus(text) {
    if (statusEl) {
      statusEl.textContent = text;
      setTimeout(() => {
        if (statusEl.textContent === text) statusEl.textContent = '';
      }, 1500);
    }
  }

  function mountWidget() {
    if (document.getElementById('page-lens-host')) return;

    const host = document.createElement('div');
    host.id = 'page-lens-host';
    document.body.appendChild(host);

    shadowRoot = host.attachShadow({ mode: 'open' });

    const style = document.createElement('style');
    style.textContent = `
      :host {
        all: initial;
        position: fixed;
        right: 16px;
        bottom: 16px;
        z-index: 2147483647;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
        font-size: 13px;
        color: #1f1f1f;
      }
      .panel {
        width: 300px;
        background: #ffffff;
        border: 1px solid #1f1f1f;
        border-radius: 10px;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
        padding: 12px;
      }
      .header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        margin-bottom: 8px;
      }
      .header h2 {
        font-size: 14px;
        margin: 0;
      }
      button {
        cursor: pointer;
        font-size: 12px;
        padding: 4px 8px;
        border: 1px solid #1f1f1f;
        background: #fff;
        border-radius: 6px;
      }
      .stats {
        margin: 8px 0;
        line-height: 1.5;
      }
      .controls {
        display: flex;
        flex-direction: column;
        gap: 4px;
        margin: 8px 0;
      }
      .note-label {
        font-weight: bold;
        margin-top: 8px;
        display: block;
      }
      textarea {
        width: 100%;
        box-sizing: border-box;
        min-height: 60px;
        font-family: inherit;
        font-size: 12px;
        margin-top: 4px;
      }
      .status {
        color: #16a34a;
        font-size: 12px;
        min-height: 16px;
      }
      .collapsed .panel {
        width: auto;
        padding: 6px 10px;
      }
      .collapsed .body {
        display: none;
      }
    `;
    shadowRoot.appendChild(style);

    panelEl = document.createElement('div');
    panelEl.className = 'panel';

    const header = document.createElement('div');
    header.className = 'header';

    const h2 = document.createElement('h2');
    h2.textContent = 'Page Lens';

    collapseBtn = document.createElement('button');
    collapseBtn.textContent = 'Свернуть';
    collapseBtn.addEventListener('click', () => {
      state.collapsed = !state.collapsed;
      panelEl.classList.toggle('collapsed', state.collapsed);
      collapseBtn.textContent = state.collapsed ? 'Развернуть' : 'Свернуть';
    });

    header.append(h2, collapseBtn);

    const body = document.createElement('div');
    body.className = 'body';

    statsEl = document.createElement('div');
    statsEl.className = 'stats';

    const refreshBtn = document.createElement('button');
    refreshBtn.textContent = 'Обновить';
    refreshBtn.addEventListener('click', () => {
      const stats = collectPageStats();
      renderStats(stats);
      applyHighlights();
    });

    const controls = document.createElement('div');
    controls.className = 'controls';

    const headingsLabel = document.createElement('label');
    const headingsCheckbox = document.createElement('input');
    headingsCheckbox.type = 'checkbox';
    headingsCheckbox.checked = state.highlightHeadings;
    headingsCheckbox.addEventListener('change', () => {
      state.highlightHeadings = headingsCheckbox.checked;
      applyHighlights();
    });
    headingsLabel.append(headingsCheckbox, ' Подсветить заголовки (H1-H3)');

    const imagesLabel = document.createElement('label');
    const imagesCheckbox = document.createElement('input');
    imagesCheckbox.type = 'checkbox';
    imagesCheckbox.checked = state.highlightImages;
    imagesCheckbox.addEventListener('change', () => {
      state.highlightImages = imagesCheckbox.checked;
      applyHighlights();
    });
    imagesLabel.append(imagesCheckbox, ' Показать img без alt');

    controls.append(headingsLabel, imagesLabel);

    const noteLabel = document.createElement('label');
    noteLabel.className = 'note-label';
    noteLabel.textContent = `Заметка для ${location.hostname}`;

    noteTextarea = document.createElement('textarea');
    noteTextarea.placeholder = 'Введите заметку...';

    const saveBtn = document.createElement('button');
    saveBtn.textContent = 'Сохранить заметку';
    saveBtn.addEventListener('click', async () => {
      await chrome.runtime.sendMessage({
        type: 'SAVE_DOMAIN_NOTE',
        payload: { hostname: location.hostname, text: noteTextarea.value },
      });
      setStatus('Сохранено');
    });

    statusEl = document.createElement('div');
    statusEl.className = 'status';

    body.append(statsEl, refreshBtn, controls, noteLabel, noteTextarea, saveBtn, statusEl);
    panelEl.append(header, body);
    shadowRoot.appendChild(panelEl);

    // Сохраняем ссылки на чекбоксы для синхронизации
    shadowRoot.__headingsCheckbox = headingsCheckbox;
    shadowRoot.__imagesCheckbox = imagesCheckbox;

    // Первичная загрузка
    const stats = collectPageStats();
    renderStats(stats);

    chrome.runtime.sendMessage({
      type: 'GET_DOMAIN_NOTE',
      payload: { hostname: location.hostname },
    }).then((res) => {
      if (res && res.note) noteTextarea.value = res.note;
    }).catch(() => {});
  }

  // Обработка сообщений от popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'GET_STATS') {
      sendResponse({
        ok: true,
        stats: collectPageStats(),
        state: { ...state },
      });
      return false;
    }
    if (message.type === 'TOGGLE_WIDGET') {
      const host = document.getElementById('page-lens-host');
      if (host) host.style.display = host.style.display === 'none' ? '' : 'none';
      sendResponse({ ok: true });
      return false;
    }
    if (message.type === 'SET_HIGHLIGHT') {
      const { kind, value } = message.payload || {};
      if (kind === 'headings') state.highlightHeadings = !!value;
      if (kind === 'images') state.highlightImages = !!value;
      applyHighlights();
      // Синхронизация чекбоксов
      if (shadowRoot && shadowRoot.__headingsCheckbox) {
        shadowRoot.__headingsCheckbox.checked = state.highlightHeadings;
      }
      if (shadowRoot && shadowRoot.__imagesCheckbox) {
        shadowRoot.__imagesCheckbox.checked = state.highlightImages;
      }
      sendResponse({ ok: true, state: { ...state } });
      return false;
    }
    if (message.type === 'SYNC_NOTE') {
      if (noteTextarea && message.payload && message.payload.note !== undefined) {
        noteTextarea.value = message.payload.note || '';
      }
      sendResponse({ ok: true });
      return false;
    }
  });

  // Запуск
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountWidget);
  } else {
    mountWidget();
  }
})();