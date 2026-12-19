
(function () {
  'use strict';
  var T = window.__TEST__;
  if (!T) return;
  var SITE = 'https://mind.easymoney.kr';
  var YES24 = 'https://apis.yes24.com/a/V6HZfA1QXnvnqrwG/goods/';
  var app = document.getElementById('app');
  var state = null;
  var fmt = T.format || 'quiz';
  var unit = fmt === 'quiz' ? '문항' : '장면';

  // GA4 커스텀 이벤트 (gtag 미로드 시 조용히 무시)
  function track(name, params) {
    try {
      if (typeof window.gtag !== 'function') return;
      var p = params || {};
      p.test_slug = T.slug;
      p.page_format = fmt;
      window.gtag('event', name, p);
    } catch (e) {}
  }

  function reset() { state = { idx: 0, scores: {}, hist: [], reaction: null, resultId: null }; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function byId(id) { for (var i = 0; i < T.results.length; i++) if (T.results[i].id === id) return T.results[i]; return null; }
  function shareUrl(id) { return SITE + '/share/' + T.slug + '/' + id + '/'; }
  function toast(msg) {
    var el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
    el.textContent = msg; el.classList.add('show');
    clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('show'); }, 1900);
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.focus(); ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    document.body.removeChild(ta);
  }

  function renderIntro() {
    reset();
    app.innerHTML =
      '<div class="screen intro">' +
        '<div class="hero">' +
          '<img src="/assets/viral/hero/' + T.slug + '.jpg" alt="' + esc(T.hero_alt) + '" width="1200" height="800">' +
          '<span class="hero-badge">' + esc(T.badge) + '</span>' +
        '</div>' +
        '<div class="intro-body">' +
          '<h1>' + esc(T.title) + '</h1>' +
          '<p class="tagline">' + esc(T.tagline) + '</p>' +
          '<span class="meta">' + T.steps.length + unit + ' · 약 ' + T.minutes + '분 · 로그인 없음</span>' +
          '<p class="intro-text">' + esc(T.intro) + '</p>' +
          '<button class="btn bi" id="startBtn">시작하기 →</button>' +
          '<div class="intro-hint">결과 유형 ' + T.results.length + '가지 · 친구에게 공유해보세요</div>' +
          '<p class="notice">' + esc(T.notice) + '</p>' +
        '</div>' +
      '</div>';
    var b = document.getElementById('startBtn');
    b.className = 'btn primary big';
    b.addEventListener('click', function () { state.idx = 0; state.scores = {}; state.hist = []; state.reaction = null; track('test_start', { step_count: T.steps.length }); renderStep(); });
    window.scrollTo(0, 0);
  }

  function progressHeader() {
    var total = T.steps.length;
    var pct = Math.round((state.idx / total) * 100);
    return '<header class="progress-wrap">' +
      '<div class="progress-top">' +
        '<button class="back-btn" id="backBtn"' + (state.hist.length ? '' : ' disabled') + '>← 이전</button>' +
        '<span class="progress-count">' + (state.idx + 1) + ' / ' + total + '</span>' +
      '</div>' +
      '<div class="progress-track"><div class="progress-fill" style="width:' + pct + '%"></div></div>' +
    '</header>';
  }

  function renderStep() {
    state.reaction = null;
    var s = T.steps[state.idx];
    var total = T.steps.length;
    var body = '';
    if (fmt === 'chat') {
      body =
        '<div class="chat-frame">' +
          '<div class="chat-top">💬 ' + esc(T.short_title) + '</div>' +
          '<div class="chat-thread"><div class="bubble them">' + esc(s.scene) + '</div></div>' +
          '<p class="chat-prompt">' + esc(s.prompt) + '</p>' +
        '</div>';
    } else if (fmt === 'story') {
      body =
        '<span class="step-tag">장면 ' + (state.idx + 1) + '</span>' +
        '<p class="scene story">' + esc(s.scene) + '</p>' +
        '<h2 class="prompt">' + esc(s.prompt) + '</h2>';
    } else {
      body =
        '<span class="step-tag">Q' + (state.idx + 1) + '</span>' +
        '<p class="scene">' + esc(s.scene) + '</p>' +
        '<h2 class="prompt">' + esc(s.prompt) + '</h2>';
    }
    var choices = '<div class="choices">';
    for (var i = 0; i < s.choices.length; i++) {
      var c = s.choices[i];
      if (fmt === 'chat') {
        choices += '<button class="choice chat-choice" data-ci="' + i + '"><span class="me-label">나</span><span>' + esc(c.text) + '</span></button>';
      } else {
        choices += '<button class="choice" data-ci="' + i + '"><span class="num">' + (i + 1) + '</span><span>' + esc(c.text) + '</span></button>';
      }
    }
    choices += '</div>';
    app.innerHTML = progressHeader() + '<div class="screen step">' + body + choices + '</div>';
    bindStep();
    window.scrollTo(0, 0);
  }

  function bindStep() {
    var back = document.getElementById('backBtn');
    if (back) back.addEventListener('click', goBack);
    var btns = app.querySelectorAll('.choice');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function (ev) {
        var ci = parseInt(ev.currentTarget.getAttribute('data-ci'), 10);
        choose(ci, ev.currentTarget);
      });
    }
  }

  function choose(ci, btn) {
    var s = T.steps[state.idx];
    var c = s.choices[ci];
    state.hist.push({ idx: state.idx, ci: ci, w: c.weights });
    for (var k in c.weights) if (Object.prototype.hasOwnProperty.call(c.weights, k)) {
      state.scores[k] = (state.scores[k] || 0) + c.weights[k];
    }
    var btns = app.querySelectorAll('.choice');
    for (var j = 0; j < btns.length; j++) {
      if (j === ci) btns[j].classList.add('chosen'); else btns[j].classList.add('dim');
      btns[j].disabled = true;
    }
    if (fmt === 'quiz') {
      setTimeout(advance, 180);
    } else {
      state.reaction = { ci: ci, choice: c };
      setTimeout(renderReaction, 170);
    }
  }

  function renderReaction() {
    var s = T.steps[state.idx];
    var r = state.reaction;
    if (!r) { renderStep(); return; }
    var isLast = state.idx >= T.steps.length - 1;
    var body = '';
    if (fmt === 'chat') {
      body =
        '<div class="chat-frame">' +
          '<div class="chat-top">💬 ' + esc(T.short_title) + '</div>' +
          '<div class="chat-thread">' +
            '<div class="bubble them">' + esc(s.scene) + '</div>' +
            '<div class="bubble me">' + esc(r.choice.text) + '</div>' +
            '<div class="bubble them">' + esc(r.choice.reaction) + '</div>' +
          '</div>' +
        '</div>';
    } else {
      body =
        '<span class="step-tag">장면 ' + (state.idx + 1) + '</span>' +
        '<p class="scene story">' + esc(s.scene) + '</p>' +
        '<div class="reaction-wrap">' +
          '<div class="reaction-box"><span class="k">나의 선택</span>' + esc(r.choice.text) + '</div>' +
          '<div class="reaction-box"><span class="k">그 결과</span>' + esc(r.choice.reaction) + '</div>' +
        '</div>';
    }
    app.innerHTML = progressHeader() +
      '<div class="screen step">' + body +
        '<div class="next-row"><button class="btn primary big" id="nextBtn">' + (isLast ? '결과 보기 →' : '다음 장면 →') + '</button></div>' +
      '</div>';
    document.getElementById('backBtn').addEventListener('click', goBack);
    document.getElementById('nextBtn').addEventListener('click', advance);
    window.scrollTo(0, 0);
  }

  function advance() {
    state.reaction = null;
    if (state.idx >= T.steps.length - 1) { finish(); return; }
    state.idx += 1;
    renderStep();
  }

  function goBack() {
    if (!state.hist.length) return;
    var last = state.hist.pop();
    for (var k in last.w) if (Object.prototype.hasOwnProperty.call(last.w, k)) {
      state.scores[k] = (state.scores[k] || 0) - last.w[k];
    }
    state.idx = last.idx;
    state.reaction = null;
    renderStep();
  }

  function finish() {
    var best = null, bestScore = -Infinity;
    for (var i = 0; i < T.results.length; i++) {
      var id = T.results[i].id;
      var sc = state.scores[id] || 0;
      if (sc > bestScore) { bestScore = sc; best = id; }
    }
    showResult(best, true);
    track('test_complete', { result_id: best, result_name: (byId(best) || {}).name || '', step_count: T.steps.length });
  }

  function showResult(id, fromQuiz) {
    var r = byId(id);
    if (!r) { renderIntro(); return; }
    state.resultId = id;
    var best = byId(r.best.id) || r;
    var worst = byId(r.worst.id) || r;
    var url = shareUrl(id);
    var shareText = r.share_text || (r.name + ' · ' + T.short_title);
    var xHref = 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(shareText) + '&url=' + encodeURIComponent(url);
    var thHref = 'https://www.threads.net/intent/post?text=' + encodeURIComponent(shareText + ' ' + url);

    var html = '<div class="screen result">' +
      '<p class="result-eyebrow">' + esc(T.short_title) + ' 결과</p>' +
      '<div class="result-hero"><img src="/assets/viral/result/' + T.slug + '/' + r.id + '.jpg" alt="' + esc(r.name) + ' 결과 일러스트" width="800" height="800"></div>' +
      '<div class="result-title"><span class="emoji" aria-hidden="true">' + r.emoji + '</span><h2>' + esc(r.name) + '</h2></div>' +
      '<p class="result-tagline">' + esc(r.tagline) + '</p>' +
      '<ul class="chips">' + r.traits.map(function (t) { return '<li>#' + esc(t) + '</li>'; }).join('') + '</ul>' +
      '<div class="card summary"><p>' + esc(r.summary) + '</p></div>' +
      '<blockquote class="meme">“' + esc(r.meme) + '”</blockquote>' +
      '<div class="card advice"><h3>현실 조언</h3><p>' + esc(r.advice) + '</p></div>' +
      '<div class="pair">' +
        '<a class="pair-card best" href="/share/' + T.slug + '/' + best.id + '/"><span class="pair-label">찰떡 궁합</span><strong>' + best.emoji + ' ' + esc(best.name) + '</strong><p>' + esc(r.best.reason) + '</p></a>' +
        '<a class="pair-card worst" href="/share/' + T.slug + '/' + worst.id + '/"><span class="pair-label">상극</span><strong>' + worst.emoji + ' ' + esc(worst.name) + '</strong><p>' + esc(r.worst.reason) + '</p></a>' +
      '</div>' +
      '<div class="card book">' +
        '<span class="kicker">이 결과와 함께 읽기</span>' +
        '<h3>📚 ' + esc(r.book.title) + '</h3>' +
        '<p>' + esc(r.book.reason) + '</p>' +
        '<a class="btn accent" id="bookLink" href="' + YES24 + esc(r.book.yes24_id) + '" target="_blank" rel="noopener sponsored">YES24에서 보기 →</a>' +
        '<p class="disclosure">이 링크는 YES24 제휴 링크예요. 구매 시 일정 수수료를 받을 수 있어요.</p>' +
      '</div>';
    if (r.tool) {
      html += '<div class="card tool">' +
        '<span class="kicker">이지머니에서 계산해보기</span>' +
        '<h3>🧮 ' + esc(r.tool.name) + '</h3>' +
        '<p>' + esc(r.tool.desc) + '</p>' +
        '<a class="btn ghost" id="toolLink" href="' + esc(r.tool.url) + '" target="_blank" rel="noopener">' + esc(r.tool.name) + ' 열기 →</a>' +
      '</div>';
    }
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
      '<p class="notice">' + esc(T.notice) + '</p>' +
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
      track('affiliate_click', { link_type: 'book', result_id: id, book_id: r.book.yes24_id, book_title: r.book.title });
    });
    var toolLink = document.getElementById('toolLink');
    if (toolLink) toolLink.addEventListener('click', function () {
      track('affiliate_click', { link_type: 'tool', result_id: id, tool_name: r.tool.name });
    });
    document.getElementById('againBtn').addEventListener('click', renderIntro);
    window.scrollTo(0, 0);
  }

  // direct result preview: /play/{slug}/?r={result-id}
  try {
    var m = new URLSearchParams(location.search).get('r');
    if (m && byId(m)) { reset(); showResult(m, false); return; }
  } catch (e) {}
  renderIntro();
})();
