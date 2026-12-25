// GameBull hooks into the client's page (HAMA CLUB DARTS • 30秒スコアアタック: a 30-second flick-darts score attack drawn on
// one canvas, every picture and sound inlined in the page). A classic script the build puts right AFTER their inline
// script, so their files stay as delivered. Their functions (finish, reset, startCountdown, modal, help, ranking, loop,
// playMusic, backdrop, box, txt, voice, sample, playCall) are global function declarations: this file wraps them on
// window, and their own calls (by name) go through the wrappers. Their top-level lets and consts (phase, score, shots,
// flight, drag, end, goAt, award, lockedTime, music, sound, ctx, bus, song, fan, countSource, panel, canvas, g, bg, bars,
// room, logo, LIMIT, TIME, ...) are shared with every classic script: read here, and written only where noted (each write
// says why). Names local to this file never reuse theirs (theirs include R, W, H, X, Y, g, c, key, muted = a colour).
// The GameBull shell (main.tsx, a module) talks only to window.HDClient below.
//
// A GameBull run (tournament / Score Challenge / solo / room), the client's design kept:
//  - their own reset() (their ready state: score 0, no darts) and their own START path (#startGame's handler: their
//    audioOn() + startCountdown()): their voiced 3·2·1 (it waits up to 2.2 s for their audio, else a silent 3 s), their
//    GAME ON, then their 30 s wall clock (end = GAME ON + 30 s). The GameBull run opens at their GAME ON, not at the tap;
//  - their flick (a throw is worked out from the last <= 260 ms of the gesture), hit zones and points, 3 darts x 5 rounds
//    with their neon per round, their round calls (TON 80, HAT TRICK, HIGH TON, LOW TON: shown and spoken, no points),
//    their last-3-second urgency, the dart in flight at 0 s (it lands and counts: their beginEnd waits for it) and all
//    their effects, voices and music are kept. Nothing random decides a score: their Math.random only fills the audio
//    noise buffer and the sparks; every dart lands where their flick() and hit() put the player's gesture;
//  - their run ends where their finish() would run (phase 'done', after their end show): the GameBull board shows
//    instead of their result dialog. A challenge target ends the run 0.9 s after the dart that reaches it lands;
//  - their start screen (section#lobby), 遊び方, ランキング and their result <dialog> never show: the GameBull lobby,
//    tutorial, board and end panel replace them. Their <dialog> is opened with showModal() (the browser's top layer, above
//    every GameBull element): modal(), help(), ranking() and panel.showModal() are refused, so it never opens; Escape
//    has nothing to cancel; reset() and startCountdown() run only for a GameBull run (their START button, their dialog's
//    buttons and Escape can never start a free run or show their start screen);
//  - their local top 10 (hamaclub.30s15.v1 and its name key) is written only by their dialog's save button: never in
//    GameBull;
//  - sound: their two switches stay (♫ = their `music`, the speaker = their `sound`: DJ calls, effects, crowd, through
//    their `bus`). The GameBull mute sets both (and their bus level) and is kept as HamaClubDarts_Muted; sound ON by
//    default (theirs). Their ♫ and speaker icons on their HUD stay as their own finer controls during a run; every run
//    starts with both on (unless the GameBull mute is on).
(function () {
  "use strict";
  var hooks = { onGo: null, onZero: null, onLock: null, onEnd: null };   // set by the shell
  var RUN_MS = TIME;       // their 30000 ms (checked at build time)
  var DARTS = LIMIT;       // their 15 darts (checked at build time)
  var RUN = null;          // the current GameBull run, null under the lobby
  var facts = null;        // the last run's facts
  var allowReset = false, allowStart = false;
  var say = function (m) { console.log("[HD-GB] " + m); };
  var noted = {};
  var noteOnce = function (k, m) { if (!noted[k]) { noted[k] = true; say(m); } };
  var $ = function (s) { return document.querySelector(s); };

  var O = {
    finish: window.finish, reset: window.reset, startCountdown: window.startCountdown, modal: window.modal, help: window.help,
    ranking: window.ranking, loop: window.loop, playMusic: window.playMusic, backdrop: window.backdrop, box: window.box,
    txt: window.txt, voice: window.voice, sample: window.sample, playCall: window.playCall, audioOn: window.audioOn,
  };

  // ---- their screens: start screen, help, ranking, result dialog ----
  // Their <dialog> (the FIRST dialog of the page: GameBull adds none) is opened only by their modal(), with showModal():
  // it would sit in the browser's top layer, above every GameBull screen, with a blurred backdrop. It never opens here.
  window.modal = function () { noteOnce("modal", "Their dialog (result / 遊び方 / ランキング) is not opened: GameBull's screens replace it."); };
  window.help = function () { noteOnce("help", "Their 遊び方 is not opened (the GameBull tutorial and lobby replace it)."); };
  window.ranking = function () { noteOnce("ranking", "Their ランキング (their local top 10) is not opened (the GameBull ranking replaces it)."); };
  panel.showModal = function () { noteOnce("showModal", "panel.showModal() refused: their dialog never goes into the top layer over GameBull."); };
  panel.show = function () { noteOnce("show", "panel.show() refused."); };
  // Their 遊び方 / ランキング buttons hold their original help / ranking (assigned before this file ran): the wrappers instead.
  $("#guide").onclick = window.help;
  $("#leaders").onclick = window.ranking;
  // Their reset() (their start screen, a clean ready state) and startCountdown() (a new run) run only for a GameBull run:
  // their START button (#startGame), 「保存せずスタート画面へ」, 「スタート画面へ」 and Escape on their dialog can never show their
  // start screen or start a free run, under the lobby, the board or the end panel.
  window.reset = function () {
    if (!allowReset) { noteOnce("reset", "Their reset() outside GameBull's own start is ignored (it would show their start screen)."); return; }
    return O.reset.apply(this, arguments);
  };
  window.startCountdown = function () {
    if (!allowStart) { noteOnce("start", "Their START outside GameBull's own start is ignored (it would start a free run)."); return; }
    return O.startCountdown.apply(this, arguments);
  };
  // Their finish() (phase 'done', then their result dialog with the name entry). In a GameBull run its two state lines
  // run (phase 'done', no drag), the dialog does not, and the run is over: the GameBull board takes over.
  window.finish = function () {
    phase = "done"; drag = null;               // their finish()'s own state, without its dialog
    if (RUN && RUN.open && !RUN.ended) roundOver(shots.length >= DARTS ? "darts" : "time");
    else noteOnce("finish", "Their finish() after the GameBull run ended (their end show finished under the board): no dialog.");
  };

  // ---- the run opens at their GAME ON ----
  // Their loop's GAME ON frame: phase='playing'; goAt=now; end=now+TIME; playMusic(); ... A challenge time limit sets their
  // `end` right there (before their first playing frame is drawn), so their HUD, time bar, last-3-s urgency, their BGM's
  // offset (their playMusic() plays the last part of music.mp3, timed to end at 0 s) and their end all follow it.
  window.playMusic = function () {
    if (RUN && !RUN.open && phase === "playing") openRun();
    return O.playMusic.apply(this, arguments);
  };
  function openRun() {
    RUN.open = true; RUN.goAt = goAt;
    if (RUN.seconds * 1000 !== RUN_MS) end = goAt + RUN.seconds * 1000;   // write: the challenge's time on their clock
    say("GAME ON: the GameBull run opens. Their clock: " + RUN.seconds + " s of wall time (end = GAME ON + " + RUN.seconds +
      " s)" + (RUN.seconds * 1000 !== RUN_MS ? " (a challenge time limit in place of their 30 s)" : "") + "; up to " + DARTS + " darts; " +
      "their countdown took " + Math.round(goAt - RUN.startedAt) + " ms from the start (" + (RUN.voiced ? "voiced 3·2·1" : "silent 3 s") + "). " +
      "Sound: their music " + (music ? "on" : "off") + ", their calls / effects " + (sound ? "on" : "off") + ", their audio " + (ctx ? ctx.state : "not created") + ".");
    hooks.onGo && hooks.onGo();
  }

  // ---- every frame of theirs: landings (score), their clock at 0, the target ----
  window.loop = function (now) {
    if (!RUN || RUN.ended) return O.loop.apply(this, arguments);
    var n0 = shots.length, s0 = score;
    if (phase === "counting" && countAt !== null) RUN.voiced = true;
    var out = O.loop.apply(this, arguments);
    if (!RUN.open && phase === "playing") openRun();                    // (their playMusic() always comes first)
    if (shots.length > n0) landed(n0, s0);
    if (RUN.open && !RUN.zero && !RUN.locked && ((phase === "playing" && now >= end) || (phase === "ending" && lockedTime === 0))) {
      RUN.zero = true;
      say("Their clock is at 0 (" + shots.length + " of " + DARTS + " darts landed" + (flight ? ", one in flight: it lands and counts (their design)" : "") + ").");
      hooks.onZero && hooks.onZero();
    }
    if (RUN.locked && !RUN.ended) {
      if (drag) drag = null;                                             // write: no new throw after the target
      if (flight) { RUN.unscored++; flight = null; say("A dart in flight after the target is not scored."); }
    }
    return out;
  };
  // Their landing (their loop): last=flight; shots.push(last); score+=last.pts; and on every 3rd dart their round call
  // (award). Counted here too, for the score check and the board's rows.
  function landed(n0, s0) {
    var got = 0;
    for (var i = n0; i < shots.length; i++) {
      var p = shots[i];
      got += p.pts; RUN.sum += p.pts; RUN.landed++;
      if ((i + 1) % 3 === 0) RUN.calls[(i + 1) / 3 - 1] = award || "";
      RUN.trace.push(p.label + " " + p.pts);
    }
    if (score - s0 !== got) { RUN.mismatch = true; say("SCORE STEP MISMATCH: their score moved " + (score - s0) + ", their darts " + got + "."); }
    checkTarget();
  }
  // Challenge target: checked on their score when a dart lands (their HUD shows it at that moment). Their code has one dart
  // in flight at most, and a new throw can only start after it lands, so no dart is in the air at that moment. From then
  // on no throw is taken and nothing scores; the run ends 0.9 s later (their hit effect plays for that beat).
  function checkTarget() {
    if (!RUN || !RUN.open || RUN.locked || RUN.ended || !(RUN.target > 0) || score < RUN.target) return;
    RUN.locked = true; RUN.why = "target"; RUN.usedAtLock = Math.min(RUN.seconds * 1000, Math.max(0, performance.now() - RUN.goAt));
    say("Challenge target " + RUN.target + " reached: their score " + score + " after " + shots.length + " darts" + (flight ? " (a dart in flight)" : ", no dart in flight") +
      "; no throw is taken and nothing more scores; ending in 0.9 s.");
    hooks.onLock && hooks.onLock("target");
    setTimeout(function () { if (RUN && !RUN.ended) roundOver("target"); }, 900);
  }
  // Their canvas takes no new throw after the target or the run's end (their HUD icons ♫ / speaker still work until the
  // board covers them).
  window.addEventListener("pointerdown", function (e) {
    if (e.target !== canvas || !RUN || !(RUN.locked || RUN.ended)) return;
    var r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * 420 / r.width, y = (e.clientY - r.top) * 840 / r.height;
    if (y < 62 && x > 210 && x < 301) return;
    e.stopImmediatePropagation(); e.stopPropagation();
    noteOnce("lockedThrow", "A touch on their board after the run's end / the target is not taken.");
  }, true);

  function rounds() {
    var out = [];
    for (var k = 0; k < 5; k++) {
      var darts = shots.slice(k * 3, k * 3 + 3).map(function (p) { return { label: p.label, pts: p.pts }; });
      out.push({ darts: darts, pts: darts.reduce(function (a, d) { return a + d.pts; }, 0), call: RUN.calls[k] || "" });
    }
    return out;
  }
  function roundOver(why) {
    RUN.ended = true; RUN.locked = true;
    var used = why === "target" ? RUN.usedAtLock : Math.max(0, Math.min(RUN.seconds * 1000, RUN.seconds * 1000 - lockedTime));
    var rs = rounds(), rowSum = rs.reduce(function (a, r) { return a + r.pts; }, 0);
    var dartSum = shots.reduce(function (a, p) { return a + p.pts; }, 0);
    var ok = !RUN.mismatch && dartSum === score && RUN.sum === score && rowSum === score;
    facts = {
      reason: why, total: score, rounds: rs, darts: shots.length, maxDarts: DARTS,
      bulls: shots.filter(function (p) { return p.label.indexOf("BULL") >= 0; }).length,
      playMs: Math.round(used), seconds: RUN.seconds, scoreOk: ok,
    };
    say("Round over (" + why + "): " + shots.length + " of " + DARTS + " darts [" + RUN.trace.join(", ") + "]" + (RUN.unscored ? ", " + RUN.unscored + " not scored after the target" : "") +
      "; rounds " + rs.map(function (r, k) { return "R" + (k + 1) + " " + r.pts + (r.call ? " " + r.call : ""); }).join(" / ") + " = " + rowSum + "; their score " + score + "; " +
      (ok ? "score check ok (their darts = their landings = rounds = their score = submitted)." : "SCORE CHECK FAILED: darts " + dartSum + ", landings " + RUN.sum + ", rounds " + rowSum + ".") +
      " Clock used " + (used / 1000).toFixed(2) + " s of " + RUN.seconds + " s. Their local top 10 (" + key + ") is not written (only their dialog's save does that).");
    if (why !== "target") hooks.onLock && hooks.onLock(why);
    hooks.onEnd && hooks.onEnd(facts);
  }

  // ---- their HUD: the time digits (hidden under the GameBull 10..1) and their time bar ----
  // Their paint() writes the time with txt(g, (Math.ceil(remain/100)/10).toFixed(1), 210, 110, ...) in their TIME cell
  // (checked at build time): only that one call is skipped while GameBull's number shows (their TIME caption and bar
  // stay). Under their 3·2·1 their cell shows TIME (30.0); with a challenge time limit it shows the run's time instead.
  var hideDigits = false;
  window.txt = function (c, t, x, y) {
    if (RUN && c === g && x === 210 && y === 110) {
      if (hideDigits) return;
      if (phase === "counting" && RUN.seconds * 1000 !== RUN_MS) { var a = [].slice.call(arguments); a[1] = (Math.ceil(RUN.seconds * 10) / 10).toFixed(1); return O.txt.apply(this, a); }
    }
    return O.txt.apply(this, arguments);
  };
  // Their time bar is 352 * remain / TIME wide: a shorter challenge starts it part-full (their 30 s bar with the
  // difference used); a longer one would draw it past their HUD panel: held full until 30 s are left (their bar then
  // drains as on their page).
  window.box = function (c, x, y, w, h, r, fill) {
    if (RUN && c === g && x === 34 && y === 134 && h === 3 && fill !== "#30415b") {
      var w2 = phase === "counting" ? 352 * Math.min(RUN.seconds * 1000, RUN_MS) / RUN_MS : Math.min(w, 352);
      if (w2 !== w) { var a = [].slice.call(arguments); a[3] = w2; return O.box.apply(this, a); }
    }
    return O.box.apply(this, arguments);
  };

  // ---- tenant background: their venue photos behind their board replaced, their HAMA CLUB logo kept ----
  // Their backdrop() draws (cached in their bg canvas) bar.jpg over their whole 420 x 840 screen, a crop of room.jpg over the
  // top 405 units and another inside their bottom panel, each under their own tints, then their board, HUD frames, neon
  // tubes and their logo (logo.png) on top. With a tenant background each of those photo crops shows the tenant picture
  // instead: one cover-fit of it over their whole screen (cropped, never stretched), seen through each crop's place; their
  // tints, board, frames, tubes and logo stay. Their page backdrop (body background: their tint over room.jpg) shows it too.
  var tenantImg = null;
  window.backdrop = function () {
    if (!tenantImg) return O.backdrop.apply(this, arguments);
    var img = tenantImg, c2 = bg.getContext("2d"), own = c2.drawImage;
    var s = Math.max(420 / img.width, 840 / img.height), ox = (420 - img.width * s) / 2, oy = (840 - img.height * s) / 2;
    c2.drawImage = function (src) {
      if (src === bars || src === room) {
        var n = arguments.length, d = n >= 9 ? [arguments[5], arguments[6], arguments[7], arguments[8]] : n >= 5 ? [arguments[1], arguments[2], arguments[3], arguments[4]] : [arguments[1], arguments[2], src.width, src.height];
        return own.call(c2, img, (d[0] - ox) / s, (d[1] - oy) / s, d[2] / s, d[3] / s, d[0], d[1], d[2], d[3]);
      }
      return own.apply(c2, arguments);
    };
    try { return O.backdrop.apply(this, arguments); }
    finally { delete c2.drawImage; tenantPage(); }
  };
  function tenantPage() {
    if (tenantImg) document.body.style.background = 'linear-gradient(#0b032787,#03001bb0),url("' + String(tenantImg.src).replace(/"/g, "%22") + '") center 54% / cover';
  }

  // ---- sound ----
  // Their sounds: voice() (synth effects, their countdown cue, bells) and their 3·2·1 through their bus; sample() (their
  // BGM and crowd) and playCall() (their English DJ calls) straight to the output. They play only in a GameBull run: never
  // under the lobby, the board or the end panel (silence() stops their music, crowd and calls at the board).
  var MUTE_KEY = "HamaClubDarts_Muted";
  var gbMuted = false;
  try { gbMuted = localStorage.getItem(MUTE_KEY) === "1"; } catch (e) { /* private mode */ }
  music = sound = !gbMuted;                    // write: their two switches follow the GameBull mute (theirs: both on)
  say("Sound " + (gbMuted ? "OFF (the player's GameBull mute, " + MUTE_KEY + ")" : "ON (their default)") + ".");
  function gateOpen() { return !!RUN && !RUN.silent; }
  window.voice = function () { if (!gateOpen()) return; return O.voice.apply(this, arguments); };
  window.sample = function () { if (!gateOpen()) return; return O.sample.apply(this, arguments); };
  window.playCall = function () { if (!gateOpen()) return; return O.playCall.apply(this, arguments); };
  function stopTheirSound() {
    try {
      stopCalls(); pending = [];
      if (ctx) { fadeOut(song); fadeOut(fan); }
      song = null; fan = null;                 // write: their music and crowd handles (as their reset() does)
      if (countSource) { countSource.stop(); countSource = null; }
    } catch (e) { /* their audio never started */ }
  }
  // iPhone / Safari: their AudioContext is made by their audioOn() (their START button, their canvas). In GameBull the run
  // starts after the lobby's Join (an API call later, outside the tap), so every tap (touchend / pointerup / click /
  // keydown: Join, the challenge's Start, Play Again, their own throws) also runs their own audioOn() inside the gesture
  // when sound is on: their context exists and runs before their 3·2·1 waits for it (traps W1, W2). Audio session
  // "playback" (iOS 16.4+): the silent switch does not mute.
  try { if (navigator.audioSession) { navigator.audioSession.type = "playback"; say("Audio session set to playback."); } } catch (e) { /* n/a */ }
  var unlocked = false;
  function unlockTap() {
    try {
      if (document.hidden || (!music && !sound)) return;
      O.audioOn();                             // their own: creates their AudioContext once, resumes it, decodes their audio
      var ok = function () { if (!unlocked && ctx && ctx.state === "running") { unlocked = true; say("Game sound unlocked by a tap (their Web Audio running)."); } };
      if (ctx && ctx.state === "running") ok(); else if (ctx) ctx.resume().then(ok).catch(function () {});
    } catch (e) { /* no Web Audio */ }
  }
  ["touchend", "pointerup", "click", "keydown"].forEach(function (t) { document.addEventListener(t, unlockTap, { capture: true, passive: true }); });
  // A hidden tab: their loop stops, their clock does not (their design: time can be lost, never gained). Logged.
  document.addEventListener("visibilitychange", function () {
    if (RUN && RUN.open && !RUN.ended) say("Tab " + (document.hidden ? "hidden" : "visible again") + " during the run: their clock keeps running (" + Math.max(0, (end - performance.now()) / 1000).toFixed(1) + " s left).");
  });

  // ---- their page in page pixels: their canvas box (420 x 840 units) ----
  function cbox() { var r = canvas.getBoundingClientRect(); return r.width ? r : null; }
  function unitsRect(r, x0, y0, x1, y1) {
    var k = r.width / 420, o = { left: r.left + x0 * k, top: r.top + y0 * k, right: r.left + x1 * k, bottom: r.top + y1 * k };
    o.width = o.right - o.left; o.height = o.bottom - o.top; return o;
  }
  function plain(r) { return r ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null; }

  window.HDClient = {
    hooks: hooks,
    // Their game is loaded when their pictures (logo, room, bars) are decoded: their own initRoom() then draws their
    // backdrop; their audio is decoded on the first tap.
    whenReady: function () {
      return Promise.all([logo, room, bars].map(function (im) { return im.decode().catch(function () {}); })).then(function () {
        if (!noted.ready) { noted.ready = true; say("Their game is loaded (logo " + logo.naturalWidth + "x" + logo.naturalHeight + ", room " + room.naturalWidth + "x" + room.naturalHeight + ", bar " + bars.naturalWidth + "x" + bars.naturalHeight + " decoded); their start screen is never shown (phase '" + phase + "', no run)."); }
      });
    },
    // Under the lobby: no run, their sounds stopped and blocked.
    park: function () {
      if (RUN && !RUN.ended) { RUN.silent = true; RUN.ended = true; }
      RUN = null;
      stopTheirSound();
    },
    // A run: their own reset() (their clean ready state) and their own START path (#startGame's handler: their audioOn()
    // and startCountdown(): their 3·2·1). opt.seconds = run length (their 30 s, a challenge limit or ?devSeconds);
    // opt.target = challenge target (0 = none).
    start: function (opt) {
      opt = opt || {};
      var secs = opt.seconds > 0 ? opt.seconds : RUN_MS / 1000;
      stopTheirSound();
      RUN = { seconds: secs, target: opt.target || 0, open: false, locked: false, ended: false, zero: false, silent: false, why: null,
        startedAt: performance.now(), goAt: 0, usedAtLock: 0, sum: 0, landed: 0, unscored: 0, calls: [], trace: [], mismatch: false, voiced: false };
      facts = null; hideDigits = false;
      allowReset = true; try { window.reset(); } finally { allowReset = false; }   // their own ready state (phase 'ready', score 0, no darts)
      music = sound = !gbMuted;                // write: every run starts with their music and calls on (unless the GameBull mute is on)
      if (bus) bus.gain.value = sound ? .58 : 0;   // write: their bus level for `sound`, as their speaker icon sets it
      allowStart = true;
      try { $("#startGame").onclick(); }       // their own START handler: if phase 'ready' and no dialog: audioOn(); startCountdown()
      finally { allowStart = false; }
      if (phase !== "counting") say("THEIR START DID NOT RUN (phase '" + phase + "').");
      say("Their run is set: their reset() and START (3·2·1, then " + secs + " s" + (RUN.target ? ", challenge target " + RUN.target : "") + ", up to " + DARTS + " darts). " +
        "Fair play: nothing random decides a score (their Math.random only makes the audio noise and the sparks; every dart lands where their flick() and hit() put the player's gesture), so there is no course to seed.");
    },
    // Under the results board: their sounds stopped, nothing new from their page until the next run.
    silence: function () {
      if (RUN) RUN.silent = true;
      stopTheirSound();
      say("Game audio stopped under the results board (their music, crowd and calls stopped, their sounds blocked).");
    },
    totalScore: function () { return RUN && !RUN.ended ? score : facts ? facts.total : 0; },   // their HUD score
    // Their clock (wall time, seconds), while the run is open.
    remaining: function () { return RUN && RUN.open && !RUN.ended ? Math.max(0, (phase === "playing" ? end - performance.now() : lockedTime) / 1000) : 0; },
    // Their clock counts (phase 'playing'); after their 15th dart (phase 'ending') it stands still at their locked time.
    inPlay: function () { return !!RUN && RUN.open && !RUN.ended && phase === "playing"; },
    isLive: function () { return !!RUN && RUN.open && !RUN.ended; },
    phase: function () { return phase; },
    // Their TIME cell (their HUD panel's middle third, between their dividers at x 147 and 273; digits at 210, 110, 34
    // units), in page px.
    clock: function () {
      var r = cbox(); if (!r) return null;
      var cell = unitsRect(r, 147, 63, 273, 142), k = r.width / 420;
      return { left: cell.left, top: cell.top, width: cell.width, height: cell.height, cx: r.left + 210 * k, cy: r.top + 110 * k, fontPx: 34 * k, k: k };
    },
    hideClock: function (hide) { hideDigits = !!hide; },
    // Spots on their page (page px): the window, their box (their canvas), its unit, their HUD panel (63-142), their top
    // strip (their logo, DARTS and their ♫ / speaker / ranking / ? icons: 0-63), and the bands of page ground around it.
    spots: function () {
      var r = cbox(); if (!r) return null;
      var k = r.width / 420;
      return {
        view: { left: 0, top: 0, right: innerWidth, bottom: innerHeight, width: innerWidth, height: innerHeight },
        box: plain(r), k: k, hud: unitsRect(r, 18, 63, 402, 142), header: unitsRect(r, 0, 0, 420, 182), top: unitsRect(r, 0, 0, 420, 63),
        bands: { top: r.top, bottom: innerHeight - r.bottom, left: r.left, right: innerWidth - r.right },
      };
    },
    // Tenant background (an <img> already loaded): their backdrop is re-cached with it at once.
    setBackground: function (img) {
      if (!img || !img.width) return false;
      tenantImg = img;
      window.backdrop();
      say("Tenant background in place of their venue photos behind their board (their HAMA CLUB logo, board, HUD, tubes and tints kept): " + img.width + "x" + img.height + ".");
      return true;
    },
    // The GameBull mute: the player's saved choice (HamaClubDarts_Muted).
    muted: function () { return gbMuted; },
    // Sets their two switches as their own icons do (♫: music, playMusic(); speaker: sound, their bus level, their calls
    // and crowd stopped), without their confirmation bells (the GameBull screens are silent), and keeps the choice.
    setMuted: function (v) {
      v = !!v;
      gbMuted = v;
      try { localStorage.setItem(MUTE_KEY, v ? "1" : "0"); } catch (e) { /* private mode */ }
      music = sound = !v;                      // write: their two switches
      if (bus) bus.gain.value = sound ? .58 : 0;
      if (v) stopTheirSound(); else unlockTap();
      if (RUN && RUN.open && !RUN.ended) { try { O.playMusic(); } catch (e) { /* no audio */ } }
    },
    // Test / localhost probes (read only).
    state: function () {
      return { phase: phase, score: score, darts: shots.map(function (p) { return p.label + ":" + p.pts; }), flight: !!flight, drag: !!drag, award: award,
        remainMs: Math.round(phase === "playing" ? Math.max(0, end - performance.now()) : phase === "ending" ? lockedTime : 0), music: music, sound: sound, bus: bus ? bus.gain.value : null,
        song: !!song, crowd: !!fan, speaking: !!speaking,
        audio: ctx ? ctx.state : null, decoded: decoded.filter(Boolean).length, panelOpen: panel.open, lobbyHidden: lobby.hidden, canvasHidden: canvas.hidden,
        records: records.length, gbMuted: gbMuted,
        run: RUN ? { open: RUN.open, locked: RUN.locked, ended: RUN.ended, zero: RUN.zero, seconds: RUN.seconds, target: RUN.target, voiced: RUN.voiced, sum: RUN.sum } : null };
    },
    // Localhost autoplay only (gamebull/ui/DevAuto.tsx, every frame): a flick through their own canvas pointer handlers
    // (pointerdown on their lower board, moves upward over ~60-110 ms, pointerup); their flick() and hit() decide every dart.
    autoStep: function () {
      if (!RUN || !RUN.open || RUN.locked || RUN.ended || phase !== "playing" || flight) return;
      var now = performance.now();
      if (!auto) {
        if (now < autoNext) return;
        if (!autoPatched) { autoPatched = true; canvas.setPointerCapture = function () { try { HTMLElement.prototype.setPointerCapture.apply(this, arguments); } catch (e) { /* synthetic pointer */ } }; }
        var r = canvas.getBoundingClientRect(), k = r.width / 420;
        auto = { r: r, k: k, t0: now, ms: 60 + Math.random() * 55, x: 210 + (Math.random() - .5) * 30, dx: (Math.random() - .5) * 24, y0: 760, up: 115 };
        fire("pointerdown", auto.x, auto.y0);
        return;
      }
      var f = Math.min(1, (now - auto.t0) / auto.ms);
      fire("pointermove", auto.x + auto.dx * f, auto.y0 - auto.up * f);
      if (f >= 1) { fire("pointerup", auto.x + auto.dx, auto.y0 - auto.up); auto = null; autoNext = now + 250; }
    },
  };
  var auto = null, autoNext = 0, autoPatched = false;
  function fire(type, ux, uy) {
    var r = canvas.getBoundingClientRect(), k = r.width / 420;
    canvas.dispatchEvent(new PointerEvent(type, { clientX: r.left + ux * k, clientY: r.top + uy * k, pointerId: 7, pointerType: "touch", isPrimary: true, button: type === "pointermove" ? -1 : 0, buttons: type === "pointerup" ? 0 : 1, bubbles: true, cancelable: true }));
  }
  window.dispatchEvent(new Event("hdclient-ready"));
})();
