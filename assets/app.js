/* 선우의 웹앱 포트폴리오 - 목록 렌더링 스크립트 */
(function () {
  'use strict';

  var DATA_URL = 'data/apps.json';
  var VIEW_KEY = 'webappPortfolio:view';

  var CATEGORY_STYLE = {
    '수학': { accent: '#4f7df9', tint: '#eaf1ff', ink: '#2b56c9' },
    '창작': { accent: '#ff9f43', tint: '#fff3e4', ink: '#d1730b' },
    '영어': { accent: '#ff6fa5', tint: '#ffeaf3', ink: '#d93f7e' },
    '국어': { accent: '#c8452f', tint: '#fdeee9', ink: '#a03323' },
    '과학': { accent: '#2ecc9b', tint: '#e4fbf3', ink: '#0f9d72' },
    '논리': { accent: '#4753a8', tint: '#e9ebfa', ink: '#333d86' },
    '사회': { accent: '#0d9bb5', tint: '#e0f7fb', ink: '#077489' },
    '음악': { accent: '#b545e0', tint: '#f7e8fd', ink: '#8a2cb0' },
    '생활': { accent: '#7cb342', tint: '#f1f8e4', ink: '#4d7a17' },
    '게임': { accent: '#9b7bf0', tint: '#f0ebff', ink: '#7350d8' },
    '도구': { accent: '#39435c', tint: '#eef1f7', ink: '#2c3550' }
  };
  var DEFAULT_STYLE = { accent: '#4f7df9', tint: '#eaf1ff', ink: '#2b56c9' };

  var WEEKDAY = ['일', '월', '화', '수', '목', '금', '토'];

  var el = {
    apps: document.getElementById('apps'),
    search: document.getElementById('search'),
    chips: document.getElementById('category-chips'),
    dateSelect: document.getElementById('date-filter'),
    count: document.getElementById('result-count'),
    empty: document.getElementById('empty'),
    loadError: document.getElementById('load-error'),
    statTotal: document.getElementById('stat-total'),
    statToday: document.getElementById('stat-today'),
    statDays: document.getElementById('stat-days'),
    viewGrid: document.getElementById('view-grid'),
    viewList: document.getElementById('view-list')
  };

  var state = {
    apps: [],
    view: 'grid',
    query: '',
    category: '전체',
    date: 'all'
  };

  /* ---------- 유틸 ---------- */
  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function todayKey() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function parseDateKey(key) {
    var parts = String(key || '').split('-');
    if (parts.length !== 3) return null;
    var y = parseInt(parts[0], 10);
    var m = parseInt(parts[1], 10);
    var d = parseInt(parts[2], 10);
    if (!y || !m || !d) return null;
    return new Date(y, m - 1, d);
  }

  function dateLabel(key) {
    var d = parseDateKey(key);
    if (!d) return escapeHtml(key);
    return (d.getMonth() + 1) + '월 ' + d.getDate() + '일 (' + WEEKDAY[d.getDay()] + ')';
  }

  function styleFor(category) {
    return CATEGORY_STYLE[category] || DEFAULT_STYLE;
  }

  function sortApps(list) {
    return list.slice().sort(function (a, b) {
      var da = String(a.date || '');
      var db = String(b.date || '');
      if (da !== db) return da < db ? 1 : -1;
      return String(a.title || '').localeCompare(String(b.title || ''), 'ko');
    });
  }

  /* ---------- 보기 방식 ---------- */
  function applyView(view, shouldSave) {
    state.view = view === 'list' ? 'list' : 'grid';
    el.apps.className = 'apps ' + state.view;
    el.viewGrid.setAttribute('aria-pressed', state.view === 'grid' ? 'true' : 'false');
    el.viewList.setAttribute('aria-pressed', state.view === 'list' ? 'true' : 'false');
    if (shouldSave) {
      try { localStorage.setItem(VIEW_KEY, state.view); } catch (e) { /* 저장 불가 시 무시 */ }
    }
  }

  function loadView() {
    var saved = null;
    try { saved = localStorage.getItem(VIEW_KEY); } catch (e) { saved = null; }
    return saved === 'list' ? 'list' : 'grid';
  }

  /* ---------- 필터 UI ---------- */
  function categoriesOf(apps) {
    var seen = [];
    apps.forEach(function (app) {
      var c = app.category || '기타';
      if (seen.indexOf(c) === -1) seen.push(c);
    });
    return seen;
  }

  function renderChips() {
    var cats = ['전체'].concat(categoriesOf(state.apps));
    el.chips.innerHTML = cats.map(function (cat) {
      var pressed = cat === state.category ? 'true' : 'false';
      return '<button type="button" class="chip" data-category="' + escapeHtml(cat) +
        '" aria-pressed="' + pressed + '">' + escapeHtml(cat) + '</button>';
    }).join('');
  }

  function renderDateOptions() {
    var dates = [];
    state.apps.forEach(function (app) {
      if (app.date && dates.indexOf(app.date) === -1) dates.push(app.date);
    });
    dates.sort().reverse();

    var html = '<option value="all">모든 날짜</option>';
    html += dates.map(function (key) {
      return '<option value="' + escapeHtml(key) + '">' + dateLabel(key) + '</option>';
    }).join('');
    el.dateSelect.innerHTML = html;
    el.dateSelect.value = dates.indexOf(state.date) > -1 ? state.date : 'all';
    if (el.dateSelect.value === 'all') state.date = 'all';
  }

  /* ---------- 렌더링 ---------- */
  function filteredApps() {
    var q = state.query.trim().toLowerCase();
    return state.apps.filter(function (app) {
      if (state.category !== '전체' && (app.category || '기타') !== state.category) return false;
      if (state.date !== 'all' && app.date !== state.date) return false;
      if (!q) return true;
      var haystack = [
        app.title, app.description, app.category, app.id,
        (app.tags || []).join(' ')
      ].join(' ').toLowerCase();
      return haystack.indexOf(q) > -1;
    });
  }

  function cardHtml(app) {
    var style = styleFor(app.category || '기타');
    var tags = Array.isArray(app.tags) ? app.tags : [];
    var isToday = app.date === todayKey();
    var accentVars = '--accent:' + style.accent + ';--tint:' + style.tint + ';--accent-ink:' + style.ink + ';';

    return '' +
      '<a class="card" href="' + escapeHtml(app.path) + '" style="' + accentVars + '"' +
        ' title="' + escapeHtml(app.title) + '"' +
        ' aria-label="' + escapeHtml(app.title) + ' 앱 열기">' +
        '<div class="card-top">' +
          '<span class="card-icon" aria-hidden="true">' + escapeHtml(app.icon || '🧩') + '</span>' +
          '<div class="card-title-wrap">' +
            '<h3 class="card-title">' + escapeHtml(app.title) + '</h3>' +
            '<span class="card-cat">' + escapeHtml(app.category || '기타') + '</span>' +
          '</div>' +
        '</div>' +
        '<p class="card-desc">' + escapeHtml(app.description) + '</p>' +
        (tags.length
          ? '<ul class="card-tags">' + tags.map(function (t) {
              return '<li>#' + escapeHtml(t) + '</li>';
            }).join('') + '</ul>'
          : '') +
        '<div class="card-foot">' +
          '<span class="card-date">📅 ' + dateLabel(app.date) +
            (isToday ? ' <span class="today-dot">오늘</span>' : '') +
          '</span>' +
          '<span class="card-open">열기 →</span>' +
        '</div>' +
      '</a>';
  }

  function render() {
    var list = filteredApps();
    el.apps.innerHTML = list.map(cardHtml).join('');
    el.empty.hidden = list.length !== 0;
    el.count.textContent = state.query || state.category !== '전체' || state.date !== 'all'
      ? list.length + '개 찾음'
      : '총 ' + list.length + '개';
  }

  function renderStats() {
    var dates = [];
    state.apps.forEach(function (app) {
      if (app.date && dates.indexOf(app.date) === -1) dates.push(app.date);
    });
    var today = todayKey();
    var todayCount = state.apps.filter(function (app) { return app.date === today; }).length;

    el.statTotal.textContent = state.apps.length;
    el.statToday.textContent = todayCount;
    el.statDays.textContent = dates.length;
  }

  /* ---------- 이벤트 ---------- */
  function bindEvents() {
    var timer = null;
    el.search.addEventListener('input', function () {
      var value = el.search.value;
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () {
        state.query = value;
        render();
      }, 120);
    });

    el.chips.addEventListener('click', function (event) {
      var btn = event.target.closest ? event.target.closest('.chip') : null;
      if (!btn) return;
      state.category = btn.getAttribute('data-category') || '전체';
      var chips = el.chips.querySelectorAll('.chip');
      for (var i = 0; i < chips.length; i += 1) {
        chips[i].setAttribute('aria-pressed', chips[i] === btn ? 'true' : 'false');
      }
      render();
    });

    el.dateSelect.addEventListener('change', function () {
      state.date = el.dateSelect.value || 'all';
      render();
    });

    el.viewGrid.addEventListener('click', function () { applyView('grid', true); });
    el.viewList.addEventListener('click', function () { applyView('list', true); });
  }

  /* ---------- 시작 ---------- */
  function showError(message) {
    el.loadError.hidden = false;
    el.loadError.textContent = message;
    el.count.textContent = '';
  }

  function start() {
    applyView(loadView(), false);
    bindEvents();

    el.apps.innerHTML = '<div class="skeleton"></div><div class="skeleton"></div><div class="skeleton"></div>';

    fetch(DATA_URL, { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!Array.isArray(data)) throw new Error('apps.json 형식이 배열이 아니에요');
        state.apps = sortApps(data);
        renderStats();
        renderChips();
        renderDateOptions();
        render();
      })
      .catch(function (err) {
        el.apps.innerHTML = '';
        showError('앱 목록(data/apps.json)을 불러오지 못했어요. (' + err.message + ') ' +
          'GitHub Pages 주소로 열었다면 잠시 뒤 새로고침해 주세요.');
      });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
