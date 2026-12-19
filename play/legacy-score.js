/* 마음의 서재 6개 테스트의 채점 로직 (원본 모듈 로직을 그대로 옮김).
 *
 * 각 함수는 답변 값 배열(a)과 테스트 데이터(T)를 받아 결과 id를 돌려준다.
 * 원본: /app/catalog/*.test.mjs + /app/legacy/**, 2026-12-19 추출.
 */
(function (g) {
  'use strict';

  var TAGS_WD = ['P', 'A', 'D', 'B'];
  var STYLE_IDS = ['coach', 'detective', 'care', 'observer'];
  var DOMAIN_ORDER = ['quality', 'clarity', 'attention', 'capacity'];
  var DOMAIN_INDEXES = { quality: [1, 5], clarity: [2, 6], attention: [3, 7], capacity: [4, 8] };
  var FREQ = { f0: 0, f1: 1, f2: 2, f3: 3, na: null };
  var TOPICS = ['rest', 'thought', 'self', 'boundary', 'direction', 'connection'];

  function opt(step, value) {
    for (var i = 0; i < step.choices.length; i++) if (step.choices[i].value === value) return step.choices[i];
    return null;
  }
  function chosen(T, a) {
    var rows = [];
    for (var i = 0; i < T.steps.length; i++) rows.push(opt(T.steps[i], a[i]));
    return rows;
  }

  /* 오늘의 마음책 — legacy/mindbook/lib/recommend.mjs 의 recommend() */
  function mindbook(a, T) {
    var purpose = a[6], style = a[7], scene = a[8], nextStep = a[9];
    var sc = T.scoring;
    var exp = a.slice(0, 6).map(function (v) { return v === 'skip' ? null : Number(v); });
    var experience = [];
    for (var i = 0; i < TOPICS.length; i++) if (exp[i] !== null && exp[i] >= 2) experience.push({ topic: TOPICS[i], value: exp[i] });
    var experienceScore = function (b) {
      var sum = 0;
      for (var k = 0; k < experience.length; k++) if (b.topics.indexOf(experience[k].topic) >= 0) sum += experience[k].value - 1;
      return sum;
    };
    var candidates = sc.books.filter(function (b) { return b.verified && (purpose === 'joy' || b.topics.indexOf(purpose) >= 0); });
    var contentScore = function (b) {
      var m = sc.matches[b.id];
      var sr = m ? m.scenes.indexOf(scene) : -1, st = m ? m.steps.indexOf(nextStep) : -1;
      return (sr < 0 ? 0 : sr === 0 ? 3 : 2) + (st < 0 ? 0 : st === 0 ? 4 : 2);
    };
    var score = function (b) {
      var v = [(style !== 'any' && b.styles.indexOf(style) >= 0) ? 1 : 0, contentScore(b)];
      if (purpose !== 'joy') v.push(experienceScore(b), (b.primaryTopics && b.primaryTopics.indexOf(purpose) >= 0) ? 1 : 0);
      return v;
    };
    var sorted = candidates.slice().sort(function (x, y) {
      var av = score(x), bv = score(y);
      for (var i2 = 0; i2 < av.length; i2++) if (av[i2] !== bv[i2]) return bv[i2] - av[i2];
      return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
    });
    return sorted.length ? sorted[0].id : 'book01';
  }

  /* 고전 속 나 — legacy/classic/lib/match.mjs 의 match() */
  function classic(a, T) {
    var order = T.scoring.order;
    var sel = [], i;
    for (i = 0; i < T.steps.length; i++) {
      var o = opt(T.steps[i], a[i]);
      if (!o) return order[0];
      sel.push({ index: i, domain: T.steps[i].domain, option: o });
    }
    var valid = sel.filter(function (s) { return !s.option.unknown; });
    var usualRows = valid.filter(function (s) { return s.domain === 'usual'; });
    var recentRows = valid.filter(function (s) { return s.domain === 'recent'; });
    var weightTotal = (usualRows.length ? 0.4 : 0) + (recentRows.length ? 0.6 : 0);
    var rows = order.map(function (id) {
      var scoreDomain = function (r) {
        var den = 0, num = 0, k;
        for (k = 0; k < r.length; k++) den += Math.max.apply(null, T.steps[r[k].index].choices.map(function (c) { return (c.scores && c.scores[id]) || 0; }));
        if (!den) return 0;
        for (k = 0; k < r.length; k++) num += (r[k].option.scores && r[k].option.scores[id]) || 0;
        return num / den;
      };
      var usual = scoreDomain(usualRows), recent = scoreDomain(recentRows);
      var evidenceCount = valid.filter(function (s) { return s.option.scores && s.option.scores[id] > 0; }).length;
      return { id: id, usual: usual, recent: recent, score: weightTotal ? (usual * 0.4 + recent * 0.6) / weightTotal : 0, evidenceCount: evidenceCount };
    });
    rows.sort(function (x, y) {
      return (y.score - x.score) || (y.recent - x.recent) || (y.evidenceCount - x.evidenceCount) ||
        (order.indexOf(x.id) - order.indexOf(y.id));
    });
    return rows[0].id;
  }

  /* 나는 어떤 철학자일까? — legacy/philosophy/lib/scoring.mjs 의 scoreAnswers() */
  function philosophy(a, T) {
    var ids = T.scoring.philosopherIds, opp = T.scoring.opportunities;
    var sel = [];
    for (var i = 0; i < T.steps.length; i++) {
      var o = opt(T.steps[i], a[i]);
      if (!o) return ids[0];
      sel.push(o);
    }
    var rows = ids.map(function (id) {
      var raw = 0, count = 0, strong = 0;
      for (var k = 0; k < sel.length; k++) {
        var w = (sel[k].weights && sel[k].weights[id]) || 0;
        raw += w;
        if (w > 0) count++;
        if (w === 2) strong++;
      }
      return { id: id, raw: raw, count: count, strong: strong, max: opp[id] };
    });
    rows.sort(function (x, y) {
      if (y.raw * x.max !== x.raw * y.max) return y.raw * x.max - x.raw * y.max;
      if (y.count !== x.count) return y.count - x.count;
      if (y.strong !== x.strong) return y.strong - x.strong;
      for (var k = sel.length - 1; k >= 0; k--) {
        var d = ((sel[k].weights && sel[k].weights[y.id]) || 0) - ((sel[k].weights && sel[k].weights[x.id]) || 0);
        if (d !== 0) return d;
      }
      return 0;
    });
    return rows[0].id;
  }

  /* 관계의 적정거리 — catalog/workplace-distance.test.mjs 의 classifyAnswers() */
  function workplace(a, T) {
    var ch = chosen(T, a), scores = { P: 0, A: 0, D: 0, B: 0 }, available = 0, i;
    for (i = 0; i < 8; i++) {
      var c = ch[i];
      if (c && TAGS_WD.indexOf(c.tag) >= 0) { scores[c.tag]++; available++; }
    }
    if (available < 5) return 'limited';
    var sorted = TAGS_WD.map(function (t) { return scores[t]; }).sort(function (x, y) { return y - x; });
    var s1 = sorted[0], s2 = sorted[1], s3 = sorted[2];
    if (s1 >= Math.ceil(available / 2) && s1 - s2 >= 2) {
      var tags = TAGS_WD.filter(function (t) { return scores[t] === s1; });
      return tags[0];
    }
    if (s1 >= 2 && s2 >= 2 && s2 > s3) {
      return TAGS_WD.filter(function (t) { return scores[t] >= s2; }).join('');
    }
    return 'situational';
  }

  /* 나는 왜 자꾸 미룰까? — catalog/procrastination.test.mjs 의 classifyAnswers() */
  function procrastination(a, T) {
    var scores = {}, comparable = [], d;
    for (var i = 0; i < DOMAIN_ORDER.length; i++) {
      d = DOMAIN_ORDER[i];
      var pair = DOMAIN_INDEXES[d].map(function (idx) { return FREQ[a[idx]]; });
      scores[d] = (pair[0] !== null && pair[1] !== null) ? pair[0] + pair[1] : null;
      if (scores[d] !== null) comparable.push(d);
    }
    var validCount = a.slice(1, 9).filter(function (v) { return v !== 'na'; }).length;
    if (a[0] === 'none') return 'neutral';
    if (validCount < 6 || comparable.length < 3) return 'limited';
    var cands = [];
    for (var j = 0; j < DOMAIN_ORDER.length; j++) {
      d = DOMAIN_ORDER[j];
      if (scores[d] === null) continue;
      var ok = DOMAIN_INDEXES[d].every(function (idx) { return FREQ[a[idx]] >= 1; });
      if (ok && scores[d] >= 4) cands.push({ id: d, score: scores[d] });
    }
    cands.sort(function (x, y) { return (y.score - x.score) || (DOMAIN_ORDER.indexOf(x.id) - DOMAIN_ORDER.indexOf(y.id)); });
    if (!cands.length) return 'neutral';
    if (cands.length >= 2 && cands[0].score - cands[1].score <= 1) return 'mixed';
    return cands[0].id;
  }

  /* 나는 나에게 어떤 친구일까? — catalog/self-talk.test.mjs 의 classifyResponses() */
  function selftalk(a, T) {
    var counts = { coach: 0, detective: 0, care: 0, observer: 0 };
    var other = 0, harsh = 0, quiet = 0, missing = 0;
    for (var i = 1; i <= 6; i++) {
      var c = opt(T.steps[i], a[i]);
      var id = c ? c.tag : 'na';
      if (id === 'other') other++;
      else if (id === 'harsh') harsh++;
      else if (id === 'quiet') quiet++;
      else if (id === 'na' || !id) missing++;
      else counts[id]++;
    }
    var available = 6 - other - harsh - quiet - missing;
    if (available < 4) return 'limited';
    var vals = STYLE_IDS.map(function (k) { return counts[k]; }).sort(function (x, y) { return y - x; });
    var top = vals[0], second = vals[1];
    if (top >= 3 && top - second >= 2) {
      return STYLE_IDS.filter(function (k) { return counts[k] === top; })[0];
    }
    var styles = STYLE_IDS.filter(function (k) { return counts[k] >= 2 && top - counts[k] <= 1; });
    return styles.length >= 2 ? 'mixed' : 'situational';
  }

  g.LEGACY_SCORE = {
    'todays-mindbook': mindbook,
    'classic-me': classic,
    'philosopher-me': philosophy,
    'workplace-distance': workplace,
    'procrastination': procrastination,
    'self-talk': selftalk
  };
})(typeof window !== 'undefined' ? window : globalThis);
