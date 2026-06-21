/**
 * Тёмная тема: класс theme-dark на documentElement и body, ключ mbouApelsinTheme.
 * Кнопки с атрибутом data-theme-toggle переключают тему.
 */
(function () {
  var STORAGE_KEY = 'mbouApelsinTheme';

  function getStoredTheme() {
    try {
      return localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      return null;
    }
  }

  function saveTheme(mode) {
    try {
      localStorage.setItem(STORAGE_KEY, mode);
    } catch (e) {
      /* ignore */
    }
  }

  function isDark() {
    return document.documentElement.classList.contains('theme-dark');
  }

  function applyTheme(mode) {
    var dark = mode === 'dark';
    document.documentElement.classList.toggle('theme-dark', dark);
    if (document.body) {
      document.body.classList.toggle('theme-dark', dark);
    }
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
      var label = dark ? 'Светлая тема' : 'Тёмная тема';
      btn.setAttribute('aria-label', label);
      btn.setAttribute('title', label);
      var icon = btn.querySelector('.theme-toggle-icon');
      if (icon) {
        icon.textContent = dark ? '☀️' : '🌙';
      }
    });
  }

  function resolveInitial() {
    var saved = getStoredTheme();
    if (saved === 'dark' || saved === 'light') {
      return saved;
    }
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  var EMOJI_BG = [
    '🍒', '🏠', '⭐', '🌸', '🎈', '🦋', '🍎', '🌈', '🐣', '🎨',
    '🌻', '🎀', '🐱', '🍰', '🏡', '🌟', '🎶', '🐞', '🍊', '🦄'
  ];

  var emojiSidesResizeTimer;

  function emojiCellStep(sideEl) {
    var style = window.getComputedStyle(sideEl);
    var fontSize = parseFloat(style.fontSize) || 20;
    var gap = parseFloat(style.gap) || parseFloat(style.rowGap) || 0;
    var cellEm = parseFloat(style.getPropertyValue('--emoji-cell-size')) || 2.6;
    return fontSize * cellEm + gap;
  }

  function fillEmojiSide(sideEl, offset) {
    if (!sideEl || window.matchMedia('(max-width: 720px)').matches) {
      return;
    }

    var width = sideEl.clientWidth;
    if (width < 8) {
      return;
    }

    var step = emojiCellStep(sideEl);
    var cols = Math.max(1, Math.floor(width / step));
    var rows = Math.ceil(Math.max(window.innerHeight, document.documentElement.clientHeight) / step);
    var total = cols * rows;
    var fragment = document.createDocumentFragment();
    var i;

    sideEl.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0, 1fr))';

    for (i = 0; i < total; i += 1) {
      var cell = document.createElement('span');
      cell.textContent = EMOJI_BG[(i + offset) % EMOJI_BG.length];
      fragment.appendChild(cell);
    }

    sideEl.replaceChildren(fragment);
  }

  function refreshEmojiSides() {
    var left = document.querySelector('.emoji-bg-side--left');
    var right = document.querySelector('.emoji-bg-side--right');
    fillEmojiSide(left, 0);
    fillEmojiSide(right, 7);
  }

  function initEmojiBackground() {
    if (document.querySelector('.emoji-bg-side')) {
      refreshEmojiSides();
      return;
    }

    var left = document.createElement('div');
    left.className = 'emoji-bg-side emoji-bg-side--left';
    left.setAttribute('aria-hidden', 'true');

    var right = document.createElement('div');
    right.className = 'emoji-bg-side emoji-bg-side--right';
    right.setAttribute('aria-hidden', 'true');

    document.body.insertBefore(left, document.body.firstChild);
    document.body.insertBefore(right, document.body.firstChild);

    refreshEmojiSides();
    requestAnimationFrame(function () {
      refreshEmojiSides();
    });

    window.addEventListener('resize', function () {
      clearTimeout(emojiSidesResizeTimer);
      emojiSidesResizeTimer = setTimeout(refreshEmojiSides, 120);
    });
  }

  function init() {
    applyTheme(resolveInitial());
    initEmojiBackground();

    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var next = isDark() ? 'light' : 'dark';
        saveTheme(next);
        applyTheme(next);
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
