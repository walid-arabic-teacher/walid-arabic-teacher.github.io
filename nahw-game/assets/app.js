/* ===========================================================
   لعبة النحو — سلسلة الوليد في اللغة العربية
   محرك اللعبة
   -----------------------------------------------------------
   لإضافة صف جديد: اعمل ملف في مجلد banks وضيف سطر <script>
   في index.html بعد ملف app.js. كل بنك بيعرّف نفسه بـ registerBank.
   =========================================================== */

(function () {
  "use strict";

  var LETTERS = ["أ", "ب", "ج", "د"];

  // الصفوف اللي هتتضاف بعدين (بتظهر في الشاشة بس مش بتلعب)
  var UPCOMING = [
    { name: "الصف الأول الإعدادي", term: "الفصل الدراسي الأول" },
    { name: "الصف الثاني الإعدادي", term: "الفصل الدراسي الأول" },
    { name: "الصف الثالث الإعدادي", term: "الفصل الدراسي الأول" }
  ];

  var state = {
    banks: [],
    bank: null,
    topic: "all",
    length: 10,
    queue: [],
    index: 0,
    score: 0,
    answers: [],
    remaining: 0,
    totalSeconds: 30,
    timerId: null,
    locked: false,
    sound: true,
    audioCtx: null
  };

  /* ---------------- أدوات صغيرة ---------------- */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function pretty(s) {
    return esc(s).replace(/«([^»]+)»/g, '<span class="hl">«$1»</span>');
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function topicName(bank, id) {
    for (var i = 0; i < bank.topics.length; i++) {
      if (bank.topics[i].id === id) return bank.topics[i].name;
    }
    return "";
  }

  /* ---------------- الأصوات ---------------- */
  var applauseEl = null;
  function applause() {
    if (!state.sound) return;
    try {
      if (!applauseEl) {
        applauseEl = new Audio("assets/applause.wav?v=2");
        applauseEl.preload = "auto";
        applauseEl.volume = 0.55;
      }
      applauseEl.currentTime = 0;
      var pr = applauseEl.play();
      if (pr && pr.catch) pr.catch(function () {});
    } catch (e) { /* الصوت مش أساسي */ }
  }

  function beep(kind) {
    if (!state.sound) return;
    try {
      if (!state.audioCtx) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        state.audioCtx = new AC();
      }
      var ctx = state.audioCtx;
      if (ctx.state === "suspended") ctx.resume();
      var now = ctx.currentTime;
      var notes = kind === "ok" ? [660, 880] : [220, 165];
      notes.forEach(function (f, i) {
        var o = ctx.createOscillator();
        var g = ctx.createGain();
        o.type = kind === "ok" ? "sine" : "triangle";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, now + i * 0.12);
        g.gain.exponentialRampToValueAtTime(0.16, now + i * 0.12 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.18);
        o.connect(g); g.connect(ctx.destination);
        o.start(now + i * 0.12); o.stop(now + i * 0.12 + 0.2);
      });
    } catch (e) { /* الصوت مش أساسي */ }
  }

  /* ---------------- تسجيل البنوك ---------------- */
  window.registerBank = function (bank) {
    if (!bank || !bank.id || !bank.questions || !bank.questions.length) return;
    bank.topics = bank.topics || [];
    state.banks.push(bank);
  };

  /* ---------------- شاشة البداية ---------------- */
  // لو فيه بنك واحد بس (صف واحد)، نخفي اختيار الصف ونفتح على الصف ده مباشرة
  function singleGrade() { return state.banks.length <= 1; }

  function renumberSteps() {
    var panels = document.querySelectorAll("#screen-start .panel");
    var n = 0;
    for (var i = 0; i < panels.length; i++) {
      if (panels[i].hidden) continue;
      n++;
      var st = panels[i].querySelector(".step");
      if (st) st.textContent = n;
    }
  }

  function renderGrades() {
    var box = $("grade-list");
    var panel = box.closest ? box.closest(".panel") : null;
    box.innerHTML = "";

    if (singleGrade()) {
      if (panel) panel.hidden = true;
      renumberSteps();
      return;
    }
    if (panel) panel.hidden = false;

    state.banks.forEach(function (bank) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "grade-card" + (state.bank && state.bank.id === bank.id ? " is-selected" : "");
      b.innerHTML =
        '<span class="g-name">' + esc(bank.grade || bank.id) + '</span>' +
        '<span class="g-meta">' + esc(bank.subject || "النحو") + " • " + esc(bank.term || "") + "</span>" +
        '<span class="g-badge">' + bank.questions.length + " سؤال</span>";
      b.addEventListener("click", function () { selectBank(bank); });
      box.appendChild(b);
    });

    UPCOMING.forEach(function (u) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "grade-card is-disabled";
      b.disabled = true;
      b.innerHTML =
        '<span class="g-name">' + esc(u.name) + '</span>' +
        '<span class="g-meta">' + esc(u.term) + "</span>" +
        '<span class="g-badge">قريبًا</span>';
      box.appendChild(b);
    });

    renumberSteps();
  }

  function selectBank(bank) {
    state.bank = bank;
    state.topic = "all";
    state.totalSeconds = bank.secondsPerQuestion || 30;
    renderGrades();
    renderTopics();
    renderLengths();
    updateNote();
  }

  function renderTopics() {
    var box = $("topic-list");
    box.innerHTML = "";
    if (!state.bank) return;

    var all = document.createElement("button");
    all.type = "button";
    all.className = "chip" + (state.topic === "all" ? " is-selected" : "");
    all.textContent = "كل المحاور";
    all.addEventListener("click", function () { state.topic = "all"; renderTopics(); renderLengths(); updateNote(); });
    box.appendChild(all);

    state.bank.topics.forEach(function (t) {
      var n = state.bank.questions.filter(function (q) { return q.topic === t.id; }).length;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (state.topic === t.id ? " is-selected" : "");
      b.innerHTML = esc(t.name) + " <small>(" + n + ")</small>";
      b.addEventListener("click", function () { state.topic = t.id; renderTopics(); renderLengths(); updateNote(); });
      box.appendChild(b);
    });
  }

  function pool() {
    if (!state.bank) return [];
    if (state.topic === "all") return state.bank.questions.slice();
    return state.bank.questions.filter(function (q) { return q.topic === state.topic; });
  }

  function renderLengths() {
    var box = $("length-list");
    box.innerHTML = "";
    var total = pool().length;
    var options = [10, 15, total].filter(function (v, i, a) { return v > 0 && a.indexOf(v) === i && v <= total; });
    if (!options.length) options = [total];

    if (options.indexOf(state.length) === -1) state.length = options[options.length - 1];

    options.forEach(function (n) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (state.length === n ? " is-selected" : "");
      b.textContent = n === total ? "كل الأسئلة (" + total + ")" : n + " سؤال";
      b.addEventListener("click", function () { state.length = n; renderLengths(); updateNote(); });
      box.appendChild(b);
    });
  }

  function bestKey() {
    return "nahwBest:" + (state.bank ? state.bank.id : "") + ":" + state.topic + ":" + state.length;
  }

  function updateNote() {
    if (!state.bank) { $("start-note").textContent = ""; return; }
    var n = Math.min(state.length, pool().length);
    var t = state.totalSeconds;
    var best = null;
    try { best = localStorage.getItem(bestKey()); } catch (e) {}
    var txt = "الجولة: " + n + " سؤال • " + t + " ثانية للسؤال";
    if (best) txt += " • أفضل نتيجة عندك: " + best + "%";
    $("start-note").textContent = txt;
  }

  /* ---------------- اللعب ---------------- */
  function show(screenId) {
    ["screen-start", "screen-play", "screen-result"].forEach(function (id) {
      $(id).classList.toggle("is-active", id === screenId);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function startRound() {
    if (!state.bank) return;
    var p = shuffle(pool());
    // خلط الاختيارات كل جولة، مع تثبيت مكان الإجابة الصحيحة
    state.queue = p.slice(0, Math.min(state.length, p.length)).map(function (q) {
      var order = shuffle(q.choices.map(function (_, i) { return i; }));
      return {
        topic: q.topic,
        q: q.q,
        why: q.why,
        choices: order.map(function (i) { return q.choices[i]; }),
        answer: order.indexOf(q.answer)
      };
    });
    state.index = 0;
    state.score = 0;
    state.answers = [];
    state.locked = false;
    $("hud-total").textContent = state.queue.length;
    $("hud-score").textContent = "0";
    $("btn-next").hidden = true;
    show("screen-play");
    renderQuestion();
  }

  function renderQuestion() {
    var q = state.queue[state.index];
    if (!q) return finish();

    state.locked = false;
    state.answers[state.index] = null;

    $("hud-index").textContent = state.index + 1;
    $("progress-fill").style.width = (state.index / state.queue.length) * 100 + "%";
    $("q-topic").textContent = topicName(state.bank, q.topic);
    $("q-text").innerHTML = pretty(q.q);

    var fb = $("feedback");
    fb.className = "feedback";
    fb.innerHTML = "";
    $("btn-next").hidden = true;
    $("btn-next").textContent = state.index === state.queue.length - 1 ? "شوف النتيجة" : "السؤال التالي";

    var box = $("choices");
    box.innerHTML = "";
    q.choices.forEach(function (choice, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "choice";
      b.innerHTML = '<span class="letter">' + LETTERS[i] + "</span><span>" + pretty(choice) + "</span>";
      b.addEventListener("click", function () { answer(i); });
      box.appendChild(b);
    });

    startTimer();
  }

  function startTimer() {
    stopTimer();
    state.remaining = state.totalSeconds;
    paintTimer();
    state.timerId = setInterval(function () {
      state.remaining -= 0.1;
      if (state.remaining <= 0) {
        state.remaining = 0;
        paintTimer();
        stopTimer();
        if (!state.locked) answer(null);
        return;
      }
      paintTimer();
    }, 100);
  }

  function stopTimer() {
    if (state.timerId) { clearInterval(state.timerId); state.timerId = null; }
  }

  function paintTimer() {
    var pct = Math.max(0, Math.min(100, (state.remaining / state.totalSeconds) * 100));
    var ring = $("timer-ring");
    ring.style.setProperty("--p", pct.toFixed(1));
    ring.classList.toggle("is-warn", pct <= 45 && pct > 20);
    ring.classList.toggle("is-danger", pct <= 20);
    $("timer-num").textContent = Math.ceil(state.remaining);
  }

  function answer(choiceIndex) {
    if (state.locked) return;
    state.locked = true;
    stopTimer();

    var q = state.queue[state.index];
    var correct = q.answer;
    var isRight = choiceIndex === correct;

    var buttons = $("choices").querySelectorAll(".choice");
    buttons.forEach(function (b, i) {
      b.disabled = true;
      if (i === correct) b.classList.add("is-correct");
      else if (i === choiceIndex) b.classList.add("is-wrong");
      else b.classList.add("is-muted");
    });

    var gained = 0;
    if (isRight) {
      gained = 10 + Math.min(5, Math.round(state.remaining / 6));
      state.score += gained;
      $("hud-score").textContent = state.score;
      applause();
    } else {
      beep("no");
    }

    state.answers[state.index] = {
      picked: choiceIndex,
      correct: correct,
      right: isRight,
      gained: gained,
      timeout: choiceIndex === null
    };

    var fb = $("feedback");
    if (isRight) {
      fb.className = "feedback show ok";
      fb.innerHTML = '<span class="fb-line">إجابة صحيحة ✓ +' + gained + " نقطة</span>" +
        '<span class="fb-why">' + esc(q.why || "") + "</span>";
    } else {
      var head = choiceIndex === null
        ? "الوقت خلص! الإجابة الصحيحة: " + esc(q.choices[correct])
        : "إجابة غير صحيحة — الصح: " + esc(q.choices[correct]);
      fb.className = "feedback show no";
      fb.innerHTML = '<span class="fb-line">' + head + "</span>" +
        '<span class="fb-why">' + esc(q.why || "") + "</span>";
    }

    $("btn-next").hidden = false;
    $("progress-fill").style.width = ((state.index + 1) / state.queue.length) * 100 + "%";
  }

  function nextQuestion() {
    if (!state.locked) return;
    state.index++;
    if (state.index >= state.queue.length) finish();
    else renderQuestion();
  }

  /* ---------------- النتيجة ---------------- */
  function finish() {
    stopTimer();
    var total = state.queue.length;
    var correctCount = 0;
    state.answers.forEach(function (a) { if (a && a.right) correctCount++; });
    var pct = total ? Math.round((correctCount / total) * 100) : 0;
    var maxScore = total * 15;

    var stars = pct >= 85 ? 3 : pct >= 60 ? 2 : pct >= 35 ? 1 : 0;
    $("result-stars").textContent = "★".repeat(stars) + "☆".repeat(3 - stars);

    $("result-title").textContent = pct === 100 ? "علامة كاملة! 🎉" : "خلصت الجولة!";
    $("result-score").textContent = pct + "%";
    $("result-max").textContent = maxScore;

    var msg;
    if (pct === 100) msg = "كل الإجابات صح. ما شاء الله، إنت جاهز للامتحان.";
    else if (pct >= 85) msg = "شغل ممتاز! غلطة أو اتنين وخلاص، بص على المراجعة تحت.";
    else if (pct >= 60) msg = "كويس، بس لسه في محاور محتاجة مراجعة. شوف الأشرطة اللي تحت.";
    else if (pct >= 35) msg = "محتاج ترجع للقواعد تاني، وابدأ بالمحور اللي نتيجتك فيه أقل.";
    else msg = "متزعلش، دي بداية. راجع القاعدة تاني وجرب جولة جديدة.";
    $("result-msg").textContent = msg;

    $("result-stats").innerHTML =
      '<div class="rs"><b>' + correctCount + "/" + total + '</b><span>إجابات صح</span></div>' +
      '<div class="rs"><b>' + (total - correctCount) + '</b><span>غلط</span></div>' +
      '<div class="rs"><b>' + state.score + '</b><span>نقطة من ' + maxScore + '</span></div>';

    renderTopicStats();
    renderReview();
    show("screen-result");

    try {
      var key = bestKey();
      var old = parseInt(localStorage.getItem(key) || "0", 10);
      if (pct > old) localStorage.setItem(key, String(pct));
    } catch (e) {}
  }

  function renderTopicStats() {
    var box = $("result-topics");
    box.innerHTML = "";
    var byTopic = {};
    state.queue.forEach(function (q, i) {
      var t = q.topic;
      if (!byTopic[t]) byTopic[t] = { right: 0, total: 0 };
      byTopic[t].total++;
      if (state.answers[i] && state.answers[i].right) byTopic[t].right++;
    });
    Object.keys(byTopic).forEach(function (t) {
      var d = byTopic[t];
      var pct = Math.round((d.right / d.total) * 100);
      var cls = pct >= 75 ? "" : pct >= 50 ? "is-low" : "is-bad";
      var el = document.createElement("div");
      el.className = "topic-bar";
      el.innerHTML =
        '<div class="tb-head"><span>' + esc(topicName(state.bank, t)) + "</span><span>" + d.right + "/" + d.total + "</span></div>" +
        '<div class="tb-track"><div class="tb-fill ' + cls + '" style="width:' + pct + '%"></div></div>';
      box.appendChild(el);
    });
  }

  function renderReview() {
    var list = $("review-list");
    list.innerHTML = "";
    var wrong = [];
    state.queue.forEach(function (q, i) {
      var a = state.answers[i];
      if (!a || !a.right) wrong.push({ q: q, a: a });
    });

    if (!wrong.length) {
      list.innerHTML = '<div class="review-empty">ما فيش ولا غلطة في الجولة دي 👏</div>';
      return;
    }

    wrong.forEach(function (item) {
      var q = item.q, a = item.a;
      var el = document.createElement("div");
      el.className = "review-item";
      var picked = a && a.picked !== null && a.picked !== undefined
        ? esc(q.choices[a.picked])
        : "ما جاوبتش (الوقت خلص)";
      el.innerHTML =
        '<span class="ri-tag">' + esc(topicName(state.bank, q.topic)) + "</span>" +
        '<p class="ri-q">' + pretty(q.q) + "</p>" +
        '<div class="ri-row bad"><span class="ri-label">إجابتك:</span><span class="ri-val">' + picked + "</span></div>" +
        '<div class="ri-row good"><span class="ri-label">الصح:</span><span class="ri-val">' + pretty(q.choices[a ? a.correct : q.answer]) + "</span></div>" +
        (q.why ? '<div class="ri-why">السبب: ' + esc(q.why) + "</div>" : "");
      list.appendChild(el);
    });
  }

  /* ---------------- التهيئة ---------------- */
  function init() {
    renderGrades();
    if (state.banks.length) selectBank(state.banks[0]);

    $("btn-start").addEventListener("click", startRound);

    $("btn-next").addEventListener("click", nextQuestion);

    $("btn-quit").addEventListener("click", function () {
      stopTimer();
      show("screen-start");
      updateNote();
    });

    $("btn-replay").addEventListener("click", startRound);

    $("btn-home").addEventListener("click", function () {
      show("screen-start");
      renderGrades();
      updateNote();
    });

    $("btn-review").addEventListener("click", function () {
      var r = $("review");
      r.hidden = !r.hidden;
      $("btn-review").textContent = r.hidden ? "مراجعة الغلط" : "إخفاء المراجعة";
      if (!r.hidden) r.scrollIntoView({ behavior: "smooth", block: "start" });
    });

    $("btn-sound").addEventListener("click", function () {
      state.sound = !state.sound;
      $("btn-sound").textContent = state.sound ? "🔊" : "🔇";
      if (state.sound) applause();
    });

    document.addEventListener("keydown", function (e) {
      if (!$("screen-play").classList.contains("is-active")) return;
      if (e.key === "Enter") {
        if (!$("btn-next").hidden) { e.preventDefault(); nextQuestion(); }
        return;
      }
      var n = parseInt(e.key, 10);
      if (n >= 1 && n <= 4 && !state.locked) { e.preventDefault(); answer(n - 1); }
    });
  }

  window.startApp = function () { init(); };
})();
