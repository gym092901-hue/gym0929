/* 마음의 서재 6개 테스트 플레이 런타임 (원본 테스트 구조를 통합 허브 문법으로 옮김) */
(function () {
  'use strict';
  var T = window.__TEST__;
  if (!T) return;
  var SITE = 'https://mind.easymoney.kr';
  var app = document.getElementById('app');
  var state = { idx: 0, answers: [], resultId: null };

  function track(name, params) {
    try {
      if (typeof window.gtag !== 'function') return;
      var p = params || {};
      p.test_slug = T.slug;
      p.page_format = 'quiz';
      window.gtag('event', name, p);
    } catch (e) {}
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function byId(id) {
    for (var i = 0; i < T.results.length; i++) if (T.results[i].id === id) return T.results[i];
    return null;
  }
  function shareUrl(id) { return SITE + '/share/' + T.slug + '/' + id + '/'; }
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { legacyCopy(text); });
    }
    legacyCopy(text);
    return Promise.resolve();
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.focus(); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  function renderIntro() {
    state.idx = 0; state.answers = []; state.resultId = null;
    app.innerHTML =
      '<div class="screen intro">' +
        '<div class="hero">' +
          '<img src="' + T.hero + '" alt="' + esc(T.hero_alt) + '" width="1200" height="800">' +
          '<span class="hero-badge">' + esc(T.badge) + '</span>' +
        '</div>' +
        '<div class="intro-body">' +
          '<h1>' + esc(T.title) + '</h1>' +
          '<p class="tagline">' + esc(T.tagline) + '</p>' +
          '<span class="meta">' + T.steps.length + '문항 · 약 ' + T.minutes + '분 · 로그인 없음</span>' +
          '<p class="intro-text">' + esc(T.intro) + '</p>' +
          '<button class="btn primary big" id="startBtn">시작하기 →</button>' +
          '<div class="intro-hint">결과 유형 ' + T.results.length + '가지 · 친구에게 공유해보세요</div>' +
          '<p class="notice">' + esc(T.notice) + '</p>' +
        '</div>' +
      '</div>';
    document.getElementById('startBtn').addEventListener('click', function () {
      state.idx = 0; state.answers = [];
      track('test_start', { step_count: T.steps.length });
      renderStep();
    });
    window.scrollTo(0, 0);
  }

  function header() {
    var total = T.steps.length;
    var pct = Math.round((state.idx / total) * 100);
    return '<header class="progress-wrap">' +
      '<div class="progress-top">' +
        '<button class="back-btn" id="backBtn"' + (state.idx === 0 ? ' disabled' : '') + '>← 이전</button>' +
        '<span class="progress-count">' + (state.idx + 1) + ' / ' + total + '</span>' +
      '</div>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
    '</header>';
  }

  function renderStep() {
    var s = T.steps[state.idx];
    var picked = state.answers[state.idx];
    var html = '';
    if (s.topic) html += '<span class="step-tag">' + esc(s.topic) + '</span>';
    html += '<h2 class="prompt">' + esc(s.prompt) + '</h2>';
    if (s.hint) html += '<p class="scene hint">' + esc(s.hint) + '</p>';
    html += '<div class="choices">';
    for (var i = 0; i < s.choices.length; i++) {
      var c = s.choices[i];
      html += '<button class="choice' + (picked === c.value ? ' chosen' : '') + '" data-ci="' + i + '">' +
        '<span class="num">' + (i + 1) + '</span><span>' + esc(c.text) + '</span></button>';
    }
    html += '</div>';
    if (picked !== undefined && picked !== null) {
      html += '<div class="next-row"><button class="btn primary big" id="nextBtn">' +
        (state.idx >= T.steps.length - 1 ? '결과 보기 →' : '다음 문항 →') + '</button></div>';
    }
    app.innerHTML = header() + '<div class="screen step">' + html + '</div>';
    var back = document.getElementById('backBtn');
    if (back) back.addEventListener('click', goBack);
    var btns = app.querySelectorAll('.choice');
    for (var j = 0; j < btns.length; j++) {
      btns[j].addEventListener('click', function (ev) { choose(parseInt(ev.currentTarget.getAttribute('data-ci'), 10)); });
    }
    var next = document.getElementById('nextBtn');
    if (next) next.addEventListener('click', advance);
    window.scrollTo(0, 0);
  }

  function choose(ci) {
    state.answers[state.idx] = T.steps[state.idx].choices[ci].value;
    if (state.idx >= T.steps.length - 1) { finish(); return; }
    state.idx += 1;
    renderStep();
  }

  function advance() {
    if (state.answers[state.idx] === undefined) return;
    if (state.idx >= T.steps.length - 1) { finish(); return; }
    state.idx += 1;
    renderStep();
  }

  function goBack() {
    if (state.idx === 0) return;
    state.idx -= 1;
    renderStep();
  }

  function finish() {
    var fn = window.LEGACY_SCORE && window.LEGACY_SCORE[T.slug];
    var id = null;
    try { id = fn ? fn(state.answers, T) : null; } catch (e) { id = null; }
    if (!id || !byId(id)) id = T.results[0].id;
    state.resultId = id;
    showResult(id);
    track('test_complete', { result_id: id, result_name: (byId(id) || {}).name || '', step_count: T.steps.length });
  }

  function card(title, text) {
    if (!text) return '';
    return '<div class="card"><h3>' + esc(title) + '</h3><p>' + esc(text) + '</p></div>';
  }

  function showResult(id) {
    var r = byId(id);
    if (!r) { renderIntro(); return; }
    state.resultId = id;
    var url = shareUrl(id);
    var shareText = r.name + ' · ' + T.short_title;
    var xHref = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText) + '&url=' + encodeURIComponent(url);
    var thHref = 'https://www.threads.net/intent/post?text=' + encodeURIComponent(shareText + ' ' + url);

    var html = '<div class="screen result">' +
      '<p class="result-eyebrow">' + esc(T.short_title) + ' 결과</p>' +
      '<div class="result-hero"><img src="' + r.image + '" alt="' + esc(r.name) + ' 결과 이미지" width="800" height="800"></div>' +
      '<div class="result-title"><h2>' + esc(r.name) + '</h2></div>' +
      (r.tagline ? '<p class="result-tagline">' + esc(r.tagline) + '</p>' : '') +
      (r.chips && r.chips.length ? '<ul class="chips">' + r.chips.map(function (c) { return '<li>#' + esc(c) + '</li>'; }).join('') + '</ul>' : '') +
      (r.summary ? '<div class="card summary"><p>' + esc(r.summary) + '</p></div>' : '') +
      (r.lead ? '<p class="result-lead">' + esc(r.lead) + '</p>' : '') +
      (r.quote ? '<blockquote class="meme">“' + esc(r.quote) + '”</blockquote>' : '') +
      (r.blocks || []).map(function (b) { return card(b.t, b.x); }).join('');

    if (r.evidence && r.evidence.length) {
      html += '<div class="card evi"><h3>이번 답변에서 읽은 단서</h3><ul>' +
        r.evidence.map(function (e) { return '<li><strong>' + esc(e.a) + '</strong><span>' + esc(e.r) + '</span></li>'; }).join('') +
        '</ul></div>';
    }
    if (r.reflection) html += '<div class="card"><h3>스스로에게 던지는 질문</h3><p>' + esc(r.reflection) + '</p></div>';

    if (r.book && r.book.title) {
      html += '<div class="card book">' +
        '<span class="kicker">이 결과와 함께 읽기</span>' +
        '<h3>📚 ' + esc(r.book.title) + '</h3>' +
        (r.book.author ? '<p class="author">' + esc(r.book.author) + '</p>' : '') +
        (r.book.reason ? '<p>' + esc(r.book.reason) + '</p>' : '') +
        (r.book.url ? '<a class="btn accent" id="bookLink" href="' + esc(r.book.url) + '" target="_blank" rel="noopener sponsored">YES24에서 보기 →</a>' : '') +
        '<p class="disclosure">이 링크는 YES24 제휴 링크예요. 구매 시 일정 수수료를 받을 수 있어요.</p>' +
      '</div>';
    }
    if (r.tool) {
      html += '<div class="card tool">' +
        '<span class="kicker">이지머니에서 계산해보기</span>' +
        '<h3>🧮 ' + esc(r.tool.name) + '</h3>' +
        '<p>' + esc(r.tool.desc) + '</p>' +
        '<a class="btn ghost" id="toolLink" href="' + esc(r.tool.url) + '" target="_blank" rel="noopener">' + esc(r.tool.name) + ' 열기 →</a>' +
      '</div>';
    }
    if (r.related && r.related.length) {
      html += '<div class="card related"><h3>함께 보면 좋은 책</h3>' +
        r.related.map(function (b) {
          return '<p class="rel-title">' + (b.url ? '<a href="' + esc(b.url) + '" target="_blank" rel="noopener sponsored">' + esc(b.title) + '</a>' : esc(b.title)) + '</p>' +
            (b.reason ? '<p class="rel-reason">' + esc(b.reason) + '</p>' : '');
        }).join('') + '</div>';
    }
    if (r.caution) html += '<p class="notice">' + esc(r.caution) + '</p>';

    html += '<div class="share">' +
        '<button class="btn primary" id="copyBtn">🔗 내 결과 링크 복사</button>' +
        '<button class="btn ghost" id="shareBtn">📤 공유하기</button>' +
        '<div class="share-row">' +
          '<a class="share-btn" id="xShare" href="' + xHref + '" target="_blank" rel="noopener">X 공유</a>' +
          '<a class="share-btn" id="thShare" href="' + thHref + '" target="_blank" rel="noopener">Threads</a>' +
          '<a class="share-btn" id="pageShare" href="' + url + '">결과 페이지</a>' +
        '</div>' +
      '</div>' +
      '<div class="result-actions">' +
        '<button class="btn ghost" id="againBtn">다시 하기</button>' +
        '<a class="btn ghost" href="/">다른 테스트</a>' +
      '</div>' +
    '</div>';
    app.innerHTML = html;

    document.getElementById('copyBtn').addEventListener('click', function () {
      copyText(url).then(function () { toast('링크를 복사했어요!'); });
      track('share_click', { method: 'copy', result_id: id, result_name: r.name });
    });
    document.getElementById('shareBtn').addEventListener('click', function () {
      if (navigator.share) {
        track('share_click', { method: 'native', result_id: id, result_name: r.name });
        navigator.share({ title: r.name + ' · ' + T.short_title, text: shareText, url: url }).catch(function () {});
      } else {
        copyText(shareText + ' ' + url).then(function () { toast('결과 문구와 링크를 복사했어요!'); });
        track('share_click', { method: 'copy_text', result_id: id, result_name: r.name });
      }
    });
    [['xShare', 'x'], ['thShare', 'threads'], ['pageShare', 'result_page']].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      if (el) el.addEventListener('click', function () { track('share_click', { method: pair[1], result_id: id, result_name: r.name }); });
    });
    var bookLink = document.getElementById('bookLink');
    if (bookLink) bookLink.addEventListener('click', function () {
      track('affiliate_click', { link_type: 'book', result_id: id, book_title: r.book.title });
    });
    var toolLink = document.getElementById('toolLink');
    if (toolLink) toolLink.addEventListener('click', function () {
      track('affiliate_click', { link_type: 'tool', result_id: id, tool_name: r.tool.name });
    });
    document.getElementById('againBtn').addEventListener('click', renderIntro);
    window.scrollTo(0, 0);
  }

  try {
    var m = new URLSearchParams(location.search).get('r');
    if (m && byId(m)) { showResult(m); return; }
  } catch (e) {}
  renderIntro();
})();
