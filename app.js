/* ============================================================================
   MochiBar — macOS / Nusa Notch Client-Side Application
   Zero-dependency, silent smart routing, offline Web Audio synth & macOS modal
   ============================================================================ */

(() => {
  "use strict";

  const STORAGE_KEY = "mochibar_nusa_v2";
  const SLIDE_TITLES = ["Widgets", "Music", "TodoList", "Shelf", "Clipboard"];

  /* --------------------------------------------------------------------------
     1. Safe Arithmetic Evaluator (Zero eval)
     -------------------------------------------------------------------------- */
  function isArithmeticExpression(raw) {
    const cleaned = raw.trim().replace(/=$/, "").trim();
    if (!cleaned || /[a-zA-Z_$]/.test(cleaned)) return false;
    if (!/\d/.test(cleaned) || !/[+\-*/×÷^%]/.test(cleaned)) return false;
    if (!/^[\d\s+\-*/×÷^%().]+$/.test(cleaned)) return false;
    const res = evaluateArithmeticSafe(cleaned);
    return res !== null && Number.isFinite(res);
  }

  function evaluateArithmeticSafe(raw) {
    const expr = String(raw).replace(/×/g, "*").replace(/÷/g, "/").replace(/=$/, "").trim();
    if (!expr || !/^[\d\s+\-*/^%().]+$/.test(expr)) return null;

    const tokens = [];
    let i = 0;
    while (i < expr.length) {
      const ch = expr[i];
      if (/\s/.test(ch)) { i++; continue; }
      if (/\d|\./.test(ch)) {
        let numStr = "", dots = 0;
        while (i < expr.length && /[\d.]/.test(expr[i])) {
          if (expr[i] === ".") dots++;
          if (dots > 1) return null;
          numStr += expr[i++];
        }
        const val = Number(numStr);
        if (!Number.isFinite(val)) return null;
        tokens.push({ type: "num", value: val });
        continue;
      }
      if ("+-*/^%()".includes(ch)) {
        tokens.push({ type: "op", value: ch });
        i++;
        continue;
      }
      return null;
    }

    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    function parseExpr() {
      let left = parseTerm();
      if (left === null) return null;
      while (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        const right = parseTerm();
        if (right === null) return null;
        left = op === "+" ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parsePower();
      if (left === null) return null;
      while (peek() && peek().type === "op" && (peek().value === "*" || peek().value === "/" || peek().value === "%")) {
        const op = consume().value;
        const right = parsePower();
        if (right === null) return null;
        if ((op === "/" || op === "%") && right === 0) return null;
        left = op === "*" ? left * right : op === "/" ? left / right : left % right;
      }
      return left;
    }

    function parsePower() {
      let base = parseUnary();
      if (base === null) return null;
      if (peek() && peek().type === "op" && peek().value === "^") {
        consume();
        const exp = parsePower();
        if (exp === null) return null;
        base = Math.pow(base, exp);
      }
      return base;
    }

    function parseUnary() {
      if (peek() && peek().type === "op" && (peek().value === "+" || peek().value === "-")) {
        const op = consume().value;
        const val = parseUnary();
        if (val === null) return null;
        return op === "-" ? -val : val;
      }
      return parsePrimary();
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) return null;
      if (tok.type === "num") { consume(); return tok.value; }
      if (tok.type === "op" && tok.value === "(") {
        consume();
        const val = parseExpr();
        if (val === null || !peek() || peek().value !== ")") return null;
        consume();
        return val;
      }
      return null;
    }

    const res = parseExpr();
    if (res === null || pos !== tokens.length || !Number.isFinite(res)) return null;
    return Math.round(res * 1e9) / 1e9;
  }

  /* --------------------------------------------------------------------------
     2. Silent Behind-the-Scenes Naive Bayes Router
     -------------------------------------------------------------------------- */
  const NB_CLASSES = ["TODO", "MUSIC", "SHELF", "CLIPBOARD"];
  const NB_SEED = {
    TODO: [
      "finish ai slides before dec 21",
      "submit homework assignment tomorrow morning",
      "buy groceries milk eggs matcha",
      "call advisor schedule meeting remind me",
      "study chapter 5 exam prep deadline",
      "todo task complete report friday"
    ],
    MUSIC: [
      "play chill matcha lofi beats",
      "listen to focus synth music track",
      "midnight rain ambient study audio",
      "play relaxing jazz piano playlist",
      "start background music lofi chill"
    ],
    SHELF: [
      "https://ndhu.edu.tw/ai_lecture_notes.pdf",
      "https://arxiv.org/pdf/2401.12345.pdf",
      "lecture_notes.pdf dataset.csv archive.zip",
      "download syllabus document image.png report.docx",
      "save file pdf attachment presentation"
    ],
    CLIPBOARD: [
      "const alpha = 1; // laplace smoothing",
      "function softmax(logits) { return probs; }",
      "git commit -m 'update' && git push",
      "console.log('hello'); // debug",
      "SELECT * FROM users WHERE active = 1;"
    ]
  };

  class SilentNaiveBayes {
    constructor(classes, alpha = 1) {
      this.classes = classes;
      this.alpha = alpha;
      this.docCounts = Object.fromEntries(classes.map((c) => [c, 0]));
      this.wordCounts = Object.fromEntries(classes.map((c) => [c, {}]));
      this.totalWords = Object.fromEntries(classes.map((c) => [c, 0]));
      this.vocab = new Set();
    }

    tokenize(text) {
      const lower = text.toLowerCase();
      const tokens = lower.match(/[a-z0-9_]+/g) || [];
      if (/https?:\/\//i.test(lower)) tokens.push("__url__", "__url__");
      if (/\.(pdf|docx?|pptx?|csv|zip|png|jpe?g|svg|txt|md)\b/i.test(lower)) {
        tokens.push("__ext__", "__ext__");
      }
      if (/[{};]|=>|\/\/|\b(const|let|var|function|import|return|select|git)\b/i.test(lower)) {
        tokens.push("__code__", "__code__");
      }
      return tokens;
    }

    train(text, label) {
      const tokens = this.tokenize(text);
      this.docCounts[label] += 1;
      for (const tok of tokens) {
        this.vocab.add(tok);
        this.wordCounts[label][tok] = (this.wordCounts[label][tok] || 0) + 1;
        this.totalWords[label] += 1;
      }
    }

    predict(text) {
      const tokens = this.tokenize(text);
      const totalDocs = Object.values(this.docCounts).reduce((a, b) => a + b, 0) || 1;
      const vocabSize = Math.max(this.vocab.size, 1);
      let bestClass = this.classes[0];
      let bestLog = -Infinity;

      for (const c of this.classes) {
        let logP = Math.log((this.docCounts[c] + this.alpha) / (totalDocs + this.alpha * this.classes.length));
        const denom = this.totalWords[c] + this.alpha * vocabSize;
        for (const tok of tokens) {
          logP += Math.log(((this.wordCounts[c][tok] || 0) + this.alpha) / denom);
        }
        if (logP > bestLog) {
          bestLog = logP;
          bestClass = c;
        }
      }
      return bestClass;
    }
  }

  const silentRouter = new SilentNaiveBayes(NB_CLASSES, 1);
  for (const [cls, list] of Object.entries(NB_SEED)) {
    list.forEach((sample) => silentRouter.train(sample, cls));
  }

  /* --------------------------------------------------------------------------
     3. Offline Web Audio API Ambient Synth Engine (3 Tracks)
     -------------------------------------------------------------------------- */
  const TRACKS = [
    {
      id: "matcha-lofi",
      title: "Matcha Lo-Fi",
      subtitle: "Mochi Synth · 75 BPM",
      bpm: 75,
      duration: 48,
      type: "lofi",
      chords: [
        [174.61, 220.0, 261.63, 329.63],
        [164.81, 196.0, 246.94, 293.66],
        [146.83, 174.61, 220.0, 261.63],
        [130.81, 164.81, 196.0, 246.94]
      ],
      lyrics: [
        [0, "Steam rises slow from the porcelain cup"],
        [5, "Morning light settles on quiet keys"],
        [10, "Matcha whisked soft in a gentle swirl"],
        [15, "Tasks lined up easy, one breath at a time"],
        [20, "Lo-fi chords drift through the dark glass notch"],
        [26, "Mochi bobs along to the vinyl breeze"],
        [32, "No rush today, let the clock tick light"],
        [38, "Warm green mist and a steady mind"],
        [43, "Looping back gently into calm focus..."]
      ]
    },
    {
      id: "focus-synth",
      title: "Focus Synth",
      subtitle: "Mochi Synth · 90 BPM",
      bpm: 90,
      duration: 42,
      type: "synth",
      chords: [
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 329.63],
        [130.81, 164.81, 196.0, 246.94],
        [196.0, 246.94, 293.66, 329.63]
      ],
      lyrics: [
        [0, "Pulse locks in on the midnight grid"],
        [5, "Soft arpeggios climb step by step"],
        [10, "Deep in the flow, every thought aligns"],
        [16, "Quiet clarity across the screen"],
        [22, "Headband tied tight, steady pace ahead"],
        [28, "Warm analog waves keep the rhythm clear"],
        [34, "Momentum builds in a weightless glide"],
        [38, "Stay locked in — next cycle begins"]
      ]
    },
    {
      id: "midnight-rain",
      title: "Midnight Rain",
      subtitle: "Mochi Synth · 64 BPM",
      bpm: 64,
      duration: 45,
      type: "rain",
      chords: [
        [146.83, 185.0, 220.0, 277.18],
        [123.47, 146.83, 185.0, 220.0],
        [196.0, 246.94, 293.66, 369.99],
        [110.0, 138.59, 164.81, 220.0]
      ],
      lyrics: [
        [0, "Silver raindrops tap the Hualien glass"],
        [6, "Distant harbor lights blur in the mist"],
        [12, "Soft felt notes echo across the room"],
        [18, "Night air cools down after a long day"],
        [24, "Just the hush of rain and a quiet notch"],
        [30, "Let heavy thoughts wash down the pane"],
        [36, "Quiet harbor, steady breathing, peace"],
        [41, "Drifting softly under starless clouds..."]
      ]
    }
  ];

  class OfflineAudioPlayer {
    constructor(onTick, onStateChange) {
      this.onTick = onTick;
      this.onStateChange = onStateChange;
      this.ctx = null;
      this.masterGain = null;
      this.rainSrc = null;
      this.isPlaying = false;
      this.hasStartedOnce = false;
      this.trackIndex = 0;
      this.currentTime = 0;
      this.volume = 0.65;
      this.timer = null;
      this.stepCount = 0;
    }

    ensureContext() {
      try {
        if (!this.ctx) {
          const AudioCtx = window.AudioContext || window.webkitAudioContext;
          if (!AudioCtx) return;
          this.ctx = new AudioCtx();
          this.masterGain = this.ctx.createGain();
          this.masterGain.gain.value = this.volume;
          this.masterGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === "suspended") {
          this.ctx.resume().catch(() => {});
        }
      } catch (_) {}
    }

    setVolume(v) {
      this.volume = Math.max(0, Math.min(1, Number(v)));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
      }
    }

    startRain() {
      if (!this.ctx || this.rainSrc) return;
      const len = this.ctx.sampleRate * 2;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        data[i] = (last + 0.04 * w) / 1.04;
        last = data[i];
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      src.loop = true;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1100;
      const g = this.ctx.createGain();
      g.gain.value = 0.12;
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start();
      this.rainSrc = src;
    }

    stopRain() {
      if (this.rainSrc) {
        try { this.rainSrc.stop(); this.rainSrc.disconnect(); } catch (_) {}
        this.rainSrc = null;
      }
    }

    playChord(freqs, dur, wave = "triangle", peak = 0.09) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const lp = this.ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = wave === "sawtooth" ? 1300 : 1800;
      lp.connect(this.masterGain);

      freqs.forEach((f, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(f, now);
        osc.detune.setValueAtTime((idx - 1.5) * 4, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(peak / freqs.length, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(lp);
        osc.start(now);
        osc.stop(now + dur + 0.04);
      });
    }

    playPluck(f, dur = 0.35, peak = 0.07) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(peak, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }

    playKick() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      g.gain.setValueAtTime(0.2, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.2);
    }

    playHat() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const len = Math.floor(this.ctx.sampleRate * 0.04);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const src = this.ctx.createBufferSource();
      src.buffer = buf;
      const hp = this.ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 6500;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.04, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
    }

    triggerStep() {
      const track = TRACKS[this.trackIndex];
      const step = this.stepCount % 16;
      const chordIdx = Math.floor(this.stepCount / 16) % track.chords.length;
      const chord = track.chords[chordIdx];

      if (track.type === "lofi") {
        if (step === 0 || step === 8) this.playChord(chord, 1.9, "triangle", 0.22);
        if (step === 0 || step === 6 || step === 10) this.playKick();
        if (step % 2 === 1) this.playHat();
        if (step === 4 || step === 12) this.playPluck(chord[2] * 2, 0.45, 0.05);
      } else if (track.type === "synth") {
        if (step === 0) this.playChord(chord, 2.4, "sawtooth", 0.13);
        this.playPluck(chord[step % chord.length] * (step % 8 < 4 ? 1 : 2), 0.28, 0.06);
        if (step % 4 === 0) this.playKick();
      } else {
        if (step === 0 || step === 8) this.playChord(chord, 2.8, "sine", 0.18);
        if (step === 3 || step === 11 || step === 14) {
          this.playPluck(chord[(step + chordIdx) % chord.length] * 2, 0.9, 0.06);
        }
      }
      this.stepCount++;
    }

    play() {
      this.ensureContext();
      if (this.isPlaying) return;
      this.isPlaying = true;
      this.hasStartedOnce = true;
      const track = TRACKS[this.trackIndex];
      if (track.type === "rain") this.startRain();
      else this.stopRain();

      const stepMs = (60 / track.bpm / 2) * 1000;
      let last = performance.now();
      let accum = stepMs;

      this.timer = setInterval(() => {
        const now = performance.now();
        const dt = (now - last) / 1000;
        last = now;
        this.currentTime += dt;
        if (this.currentTime >= track.duration) this.currentTime = 0;
        accum += dt * 1000;
        if (accum >= stepMs) {
          accum %= stepMs;
          this.triggerStep();
        }
        this.onTick(this.currentTime, track);
      }, 100);

      this.onStateChange(true, track);
    }

    pause() {
      if (!this.isPlaying) return;
      this.isPlaying = false;
      clearInterval(this.timer);
      this.timer = null;
      this.stopRain();
      this.onStateChange(false, TRACKS[this.trackIndex]);
    }

    toggle() {
      if (this.isPlaying) this.pause();
      else this.play();
    }

    selectTrack(idx, autoPlay = false) {
      const wasPlaying = this.isPlaying;
      this.pause();
      this.trackIndex = ((idx % TRACKS.length) + TRACKS.length) % TRACKS.length;
      this.currentTime = 0;
      this.stepCount = 0;
      this.onTick(0, TRACKS[this.trackIndex]);
      if (wasPlaying || autoPlay) this.play();
      else this.onStateChange(false, TRACKS[this.trackIndex]);
    }

    seek(sec) {
      const track = TRACKS[this.trackIndex];
      this.currentTime = Math.max(0, Math.min(track.duration, sec));
      this.onTick(this.currentTime, track);
    }
  }

  /* --------------------------------------------------------------------------
     4. State & Persistence
     -------------------------------------------------------------------------- */
  const WIDGET_OPTIONS = [
    { id: "world-clock", name: "World Clock", desc: "Hualien & Jakarta live clocks" },
    { id: "weather", name: "Sky Weather", desc: "Hualien 22°C · Clear" },
    { id: "pomodoro", name: "Pomodoro & Water", desc: "25:00 focus & hydration" },
    { id: "calculator", name: "Mini Calculator", desc: "Compact arithmetic keypad" }
  ];

  const SKINS = [
    { id: "black-sesame", name: "Black Sesame" },
    { id: "frosted-acrylic", name: "Frosted Acrylic" },
    { id: "matcha-mist", name: "Matcha Mist" },
    { id: "sakura-mochi", name: "Sakura Mochi" }
  ];

  const DEFAULT_STATE = {
    widgets: ["world-clock", "pomodoro"],
    skyOverride: null,
    pomodoro: { remainingSec: 25 * 60, sessionsDone: 1, cups: 0 },
    calc: { expr: "", result: "0" },
    music: { trackIndex: 0, volume: 0.65, autoShowLyrics: false },
    todos: [],
    shelf: [],
    clipboard: [],
    settings: {
      notchSize: "100%", // Auto | 100% | 115% | 130%
      minimalNotch: false,
      showMochi: true,
      showDateTime: true,
      skin: "black-sesame",
      blur: 20
    }
  };

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        pomodoro: { ...DEFAULT_STATE.pomodoro, ...(parsed.pomodoro || {}) },
        calc: { ...DEFAULT_STATE.calc, ...(parsed.calc || {}) },
        music: { ...DEFAULT_STATE.music, ...(parsed.music || {}) },
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) }
      };
    } catch (_) {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      try {
        const lean = { ...state, shelf: state.shelf.map((f) => ({ ...f, dataUrl: undefined, textPreview: undefined })) };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(lean));
      } catch (_) {}
    }
  }

  const state = loadState();
  const runtimeFileUrls = new Map();

  /* --------------------------------------------------------------------------
     5. DOM Cache
     -------------------------------------------------------------------------- */
  const el = {
    html: document.documentElement,
    mochibar: document.getElementById("mochibar"),
    notchResting: document.getElementById("notchResting"),
    restingClock: document.getElementById("restingClock"),
    restingBattery: document.getElementById("restingBattery"),
    expandedBattery: document.getElementById("expandedBattery"),
    mochiFace: document.getElementById("mochiFace"),
    carouselStage: document.querySelector(".carousel-stage"),
    slideTitle: document.getElementById("slideTitle"),
    subtleStatusToast: document.getElementById("subtleStatusToast"),
    statusDateTimeGroup: document.getElementById("statusDateTimeGroup"),
    statusDateTime: document.getElementById("statusDateTime"),
    smartPasteTrigger: document.getElementById("smartPasteTrigger"),
    pinNotchBtn: document.getElementById("pinNotchBtn"),
    arrowPrev: document.getElementById("arrowPrev"),
    arrowNext: document.getElementById("arrowNext"),
    slidesTrack: document.getElementById("slidesTrack"),
    paginationDots: Array.from(document.querySelectorAll(".page-dot")),
    dockBubbles: Array.from(document.querySelectorAll(".dock-bubble[data-slide]")),
    openSettingsBtn: document.getElementById("openSettingsBtn"),
    widgetsTwoCol: document.getElementById("widgetsTwoCol"),
    // Music
    albumArtBox: document.getElementById("albumArtBox"),
    lyricsToggleBtn: document.getElementById("lyricsToggleBtn"),
    trackInfoView: document.getElementById("trackInfoView"),
    syncedLyricsView: document.getElementById("syncedLyricsView"),
    nusaTrackTitle: document.getElementById("nusaTrackTitle"),
    nusaTrackSub: document.getElementById("nusaTrackSub"),
    lyricsScroll: document.getElementById("lyricsScroll"),
    scrubElapsed: document.getElementById("scrubElapsed"),
    scrubRemaining: document.getElementById("scrubRemaining"),
    musicScrub: document.getElementById("musicScrub"),
    prevTrackBtn: document.getElementById("prevTrackBtn"),
    playPauseBtn: document.getElementById("playPauseBtn"),
    nextTrackBtn: document.getElementById("nextTrackBtn"),
    volToggleBtn: document.getElementById("volToggleBtn"),
    volPopover: document.getElementById("volPopover"),
    volumeSlider: document.getElementById("volumeSlider"),
    // Todo
    todoBigCounter: document.getElementById("todoBigCounter"),
    openAddTodoBtn: document.getElementById("openAddTodoBtn"),
    toggleEditTodoBtn: document.getElementById("toggleEditTodoBtn"),
    todoInlineForm: document.getElementById("todoInlineForm"),
    todoInlineInput: document.getElementById("todoInlineInput"),
    todoItemsScroll: document.getElementById("todoItemsScroll"),
    // Shelf
    shelfDropzone: document.getElementById("shelfDropzone"),
    shelfFileInput: document.getElementById("shelfFileInput"),
    shelfItemsScroll: document.getElementById("shelfItemsScroll"),
    // Clipboard
    smartDropForm: document.getElementById("smartDropForm"),
    smartDropInput: document.getElementById("smartDropInput"),
    clipItemsScroll: document.getElementById("clipItemsScroll"),
    // Settings Modal
    settingsOverlay: document.getElementById("settingsOverlay"),
    settingsBackdrop: document.getElementById("settingsBackdrop"),
    closeSettingsBtn: document.getElementById("closeSettingsBtn"),
    settingsNavList: document.getElementById("settingsNavList"),
    settingsHeading: document.getElementById("settingsHeading"),
    settingsPane: document.getElementById("settingsPane"),
    // Preview Modal
    previewOverlay: document.getElementById("previewOverlay"),
    previewBackdrop: document.getElementById("previewBackdrop"),
    previewTitle: document.getElementById("previewTitle"),
    previewBody: document.getElementById("previewBody"),
    closePreviewBtn: document.getElementById("closePreviewBtn"),
    // Demo Clips
    demoClipsPill: document.getElementById("demoClipsPill"),
    demoClipsMenu: document.getElementById("demoClipsMenu")
  };

  /* --------------------------------------------------------------------------
     6. Live Battery Ring (navigator.getBattery API with clean fallback)
     -------------------------------------------------------------------------- */
  function applyBatteryVisual(levelPct, charging) {
    const clamped = Math.max(0, Math.min(100, Math.round(levelPct)));
    const color = clamped <= 20 && !charging ? "#ff453a" : "#30d158";
    [el.restingBattery, el.expandedBattery].forEach((ring) => {
      ring.style.setProperty("--bat-pct", `${clamped}%`);
      ring.style.setProperty("--bat-color", color);
      ring.classList.toggle("is-charging", Boolean(charging));
      ring.title = `Battery ${clamped}%${charging ? " (Charging)" : ""}`;
    });
  }

  function initBattery() {
    if (typeof navigator.getBattery === "function") {
      navigator.getBattery()
        .then((bat) => {
          const sync = () => applyBatteryVisual(bat.level * 100, bat.charging);
          sync();
          bat.addEventListener("levelchange", sync);
          bat.addEventListener("chargingchange", sync);
        })
        .catch(() => applyBatteryVisual(86, true));
    } else {
      applyBatteryVisual(86, true);
    }
  }

  /* --------------------------------------------------------------------------
     7. Notch Expansion, Carousel, Mochi Mascot & Status Whisper
     -------------------------------------------------------------------------- */
  let isExpanded = false;
  let isPinned = false;
  let activeSlide = 0;
  let hoverEnterTimer = null;
  let hoverLeaveTimer = null;
  let wheelLockUntil = 0;
  let toastTimer = null;
  let pomoRunning = false;
  let pomoInterval = null;
  let todoEditMode = false;
  let lyricsViewOpen = Boolean(state.music.autoShowLyrics);

  function setExpanded(open) {
    isExpanded = open;
    el.mochibar.classList.remove("is-hover-peeking");
    el.mochibar.classList.toggle("is-expanded", open);
    el.mochibar.setAttribute("aria-expanded", String(open));
  }

  function setPinned(pin) {
    isPinned = pin;
    el.pinNotchBtn.setAttribute("aria-pressed", String(pin));
    if (pin) setExpanded(true);
  }

  function goToSlide(index) {
    activeSlide = ((index % 5) + 5) % 5;
    el.slidesTrack.style.transform = `translateX(-${activeSlide * 100}%)`;
    el.slideTitle.textContent = SLIDE_TITLES[activeSlide];
    el.paginationDots.forEach((dot, idx) => dot.classList.toggle("is-active", idx === activeSlide));
    el.dockBubbles.forEach((btn, idx) => btn.classList.toggle("is-active", idx === activeSlide));
  }

  function showSubtleWhisper(msg) {
    clearTimeout(toastTimer);
    el.subtleStatusToast.textContent = msg;
    el.subtleStatusToast.hidden = false;
    toastTimer = setTimeout(() => {
      el.subtleStatusToast.hidden = true;
    }, 2000);
  }

  function updateMochiState() {
    el.mochibar.classList.toggle("is-focus", pomoRunning);
    el.mochibar.classList.toggle("is-music-playing", audioPlayer.isPlaying);
  }

  function squishMochi(e) {
    if (e) e.stopPropagation();
    el.mochibar.classList.remove("is-squished");
    el.mochiFace.classList.remove("is-happy");
    void el.mochibar.offsetWidth;
    el.mochibar.classList.add("is-squished");
    el.mochiFace.classList.add("is-happy");
    setTimeout(() => {
      el.mochibar.classList.remove("is-squished");
      el.mochiFace.classList.remove("is-happy");
    }, 480);
  }

  function scheduleMochiBlink() {
    const delay = 3000 + Math.random() * 3000;
    setTimeout(() => {
      if (!isExpanded && state.settings.showMochi && !el.mochiFace.classList.contains("is-happy")) {
        el.mochiFace.classList.add("is-blinking");
        setTimeout(() => {
          el.mochiFace.classList.remove("is-blinking");
          if (Math.random() < 0.22) {
            setTimeout(() => {
              el.mochiFace.classList.add("is-blinking");
              setTimeout(() => el.mochiFace.classList.remove("is-blinking"), 130);
            }, 110);
          }
        }, 140);
      }
      scheduleMochiBlink();
    }, delay);
  }
  scheduleMochiBlink();

  document.addEventListener("mousemove", (e) => {
    if (isExpanded || !state.settings.showMochi) return;
    if (e.clientY < 170) {
      const dx = Math.max(-1, Math.min(1, (e.clientX - window.innerWidth / 2) / (window.innerWidth * 0.32)));
      const dy = Math.max(-0.3, Math.min(1, (e.clientY - 19) / 140));
      el.mochiFace.style.setProperty("--eye-look-x", `${(dx * 2.4).toFixed(2)}px`);
      el.mochiFace.style.setProperty("--eye-look-y", `${(dy * 1.3).toFixed(2)}px`);
    } else {
      el.mochiFace.style.setProperty("--eye-look-x", "0px");
      el.mochiFace.style.setProperty("--eye-look-y", "0px");
    }
  });

  el.mochiFace.addEventListener("click", squishMochi);

  el.mochibar.addEventListener("mouseenter", () => {
    clearTimeout(hoverLeaveTimer);
    clearTimeout(hoverEnterTimer);
    if (isExpanded) return;
    if (state.settings.showMochi) el.mochibar.classList.add("is-hover-peeking");
    hoverEnterTimer = setTimeout(() => {
      el.mochibar.classList.remove("is-hover-peeking");
      setExpanded(true);
    }, 120);
  });

  el.mochibar.addEventListener("mouseleave", () => {
    clearTimeout(hoverEnterTimer);
    clearTimeout(hoverLeaveTimer);
    el.mochibar.classList.remove("is-hover-peeking");
    hoverLeaveTimer = setTimeout(() => {
      const hasFocus = el.mochibar.contains(document.activeElement);
      if (!isPinned && !hasFocus && !el.mochibar.classList.contains("is-dragover")) {
        setExpanded(false);
      }
    }, 240);
  });

  el.notchResting.addEventListener("click", (e) => {
    if (e.target.closest(".mochi-face")) return;
    clearTimeout(hoverEnterTimer);
    setPinned(true);
    setExpanded(true);
  });

  // Mouse-wheel / trackpad horizontal scrolling across the 5 carousel slides
  if (el.carouselStage) {
    el.carouselStage.addEventListener("wheel", (e) => {
      const scrollable = e.target.closest(".todo-items-scroll, .shelf-items-scroll, .clip-items-scroll, .lyrics-scroll");
      if (scrollable && scrollable.scrollHeight > scrollable.clientHeight && Math.abs(e.deltaY) >= Math.abs(e.deltaX)) {
        return;
      }
      const delta = Math.abs(e.deltaX) >= Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 10) return;
      e.preventDefault();
      const now = performance.now();
      if (now < wheelLockUntil) return;
      wheelLockUntil = now + 220;
      goToSlide(activeSlide + (delta > 0 ? 1 : -1));
    }, { passive: false });
  }

  el.pinNotchBtn.addEventListener("click", () => {
    setPinned(!isPinned);
    if (!isPinned) setExpanded(false);
  });

  el.smartPasteTrigger.addEventListener("click", () => {
    setPinned(true);
    setExpanded(true);
    goToSlide(4);
    setTimeout(() => el.smartDropInput.focus(), 90);
  });

  el.arrowPrev.addEventListener("click", () => goToSlide(activeSlide - 1));
  el.arrowNext.addEventListener("click", () => goToSlide(activeSlide + 1));
  el.paginationDots.forEach((d) => d.addEventListener("click", () => goToSlide(Number(d.dataset.slide))));
  el.dockBubbles.forEach((b) => b.addEventListener("click", () => goToSlide(Number(b.dataset.slide))));

  document.addEventListener("mousedown", (e) => {
    if (
      isExpanded &&
      !el.mochibar.contains(e.target) &&
      !e.target.closest(".demo-clips-wrap") &&
      !e.target.closest(".settings-overlay") &&
      !e.target.closest(".preview-overlay")
    ) {
      setPinned(false);
      setExpanded(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.code === "Space") {
      e.preventDefault();
      if (isExpanded) {
        setPinned(false);
        setExpanded(false);
      } else {
        setPinned(true);
        setExpanded(true);
      }
      return;
    }

    if (e.key === "Escape") {
      if (!el.settingsOverlay.hidden) { closeSettings(); return; }
      if (!el.previewOverlay.hidden) { closePreview(); return; }
      if (isExpanded) { setPinned(false); setExpanded(false); }
      return;
    }

    const activeTag = document.activeElement?.tagName || "";
    if (isExpanded && el.settingsOverlay.hidden && !["INPUT", "TEXTAREA", "SELECT"].includes(activeTag)) {
      if (e.key === "ArrowLeft") { e.preventDefault(); goToSlide(activeSlide - 1); }
      if (e.key === "ArrowRight") { e.preventDefault(); goToSlide(activeSlide + 1); }
    }
  });

  /* --------------------------------------------------------------------------
     8. Clocks & Time Helpers
     -------------------------------------------------------------------------- */
  function formatTimeInZone(date, tz) {
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(date);
    } catch (_) {
      return "21:05";
    }
  }

  function getHourInZone(date, tz) {
    try {
      return Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(date)) % 24;
    } catch (_) {
      return date.getHours();
    }
  }

  function updateClocks() {
    const now = new Date();
    const localHM = formatTimeInZone(now, Intl.DateTimeFormat().resolvedOptions().timeZone);
    const wd = now.toLocaleDateString("en-GB", { weekday: "short" });
    const day = now.getDate();
    const mon = now.toLocaleDateString("en-GB", { month: "short" });
    const yr = now.getFullYear();

    el.restingClock.textContent = localHM;
    el.statusDateTime.textContent = `${wd} ${day} ${mon} ${yr} ${localHM}`;

    document.querySelectorAll("[data-wc-tz]").forEach((node) => {
      node.textContent = formatTimeInZone(now, node.dataset.wcTz);
    });
  }

  /* --------------------------------------------------------------------------
     9. Slide 1: Borderless 2-Column Widgets (No Card Titles)
     -------------------------------------------------------------------------- */
  function formatMMSS(sec) {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function renderWidgetCard(widgetId) {
    const now = new Date();
    if (widgetId === "world-clock") {
      const hualien = formatTimeInZone(now, "Asia/Taipei");
      const jakarta = formatTimeInZone(now, "Asia/Jakarta");
      return `
        <div class="widget-card">
          <div class="wc-stack">
            <div class="wc-row">
              <div>
                <div class="wc-city">Hualien</div>
                <div class="wc-offset">UTC+8</div>
              </div>
              <div class="wc-time" data-wc-tz="Asia/Taipei">${hualien}</div>
            </div>
            <div class="wc-row">
              <div>
                <div class="wc-city">Jakarta</div>
                <div class="wc-offset">UTC+7</div>
              </div>
              <div class="wc-time" data-wc-tz="Asia/Jakarta">${jakarta}</div>
            </div>
          </div>
        </div>
      `;
    }

    if (widgetId === "weather") {
      const hr = getHourInZone(now, "Asia/Taipei");
      const autoPeriod = hr >= 5 && hr < 12 ? "morning" : hr >= 12 && hr < 18 ? "afternoon" : "night";
      const period = state.skyOverride || autoPeriod;
      const icons = { morning: "🌅", afternoon: "☀️", night: "🌙" };
      return `
        <div class="widget-card sky-weather-card sky-${period}" data-action="cycle-sky" title="Click to preview time-of-day sky">
          <div class="sky-top">
            <div class="sky-temp">22°C</div>
            <div class="sky-icon">${icons[period]}</div>
          </div>
          <div class="sky-bottom">
            <div>
              <div class="sky-city">Hualien</div>
              <div class="sky-cond">Clear</div>
            </div>
            <span class="sky-cond" style="text-transform: capitalize;">${period}</span>
          </div>
        </div>
      `;
    }

    if (widgetId === "pomodoro") {
      const bars = Array.from({ length: 4 }, (_, idx) => `<span class="pomo-bar ${idx < (state.pomodoro.sessionsDone % 5) ? "is-done" : ""}"></span>`).join("");
      const dots = Array.from({ length: 8 }, (_, idx) => `<span class="water-dot ${idx < state.pomodoro.cups ? "is-filled" : ""}"></span>`).join("");
      return `
        <div class="widget-card nusa-pomo-card">
          <div class="pomo-top-row">
            <div class="pomo-big-time">${formatMMSS(state.pomodoro.remainingSec)}</div>
            <button type="button" class="pomo-start-pill" data-action="pomo-toggle">${pomoRunning ? "Pause" : "Start"}</button>
          </div>
          <div class="pomo-session-bars">${bars}</div>
          <div class="water-strip" data-action="water-add" title="Click to log water cup">
            <span>💧 ${state.pomodoro.cups}/8</span>
            <div class="water-dots">${dots}</div>
          </div>
        </div>
      `;
    }

    // Mini Calculator
    const keys = [
      ["7", ""], ["8", ""], ["9", ""], ["÷", "op"], ["C", "clr"],
      ["4", ""], ["5", ""], ["6", ""], ["×", "op"], ["⌫", ""],
      ["1", ""], ["2", ""], ["3", ""], ["-", "op"], ["(", ""],
      ["0", ""], [".", ""], ["=", "eq"], ["+", "op"], [")", ""]
    ];
    return `
      <div class="widget-card calc-card" tabindex="0" data-calc-widget="true">
        <div class="calc-bar">
          <span class="calc-expr">${escapeHtml(state.calc.expr || "")}</span>
          <span class="calc-val">${escapeHtml(state.calc.result)}</span>
        </div>
        <div class="calc-grid">
          ${keys.map(([k, cls]) => `<button type="button" class="calc-btn ${cls}" data-calc-key="${k}">${k}</button>`).join("")}
        </div>
      </div>
    `;
  }

  function renderWidgets() {
    el.widgetsTwoCol.innerHTML = state.widgets.slice(0, 2).map((id) => renderWidgetCard(id)).join("");
  }

  function handleCalcKey(key) {
    if (key === "C") {
      state.calc.expr = "";
      state.calc.result = "0";
    } else if (key === "⌫") {
      state.calc.expr = state.calc.expr.slice(0, -1);
      if (!state.calc.expr) state.calc.result = "0";
    } else if (key === "=") {
      if (state.calc.expr) {
        const res = evaluateArithmeticSafe(state.calc.expr);
        state.calc.result = res !== null ? String(res) : "Err";
      }
    } else {
      if (state.calc.result === "Err") state.calc.expr = "";
      state.calc.expr += key;
      const live = evaluateArithmeticSafe(state.calc.expr);
      if (live !== null) state.calc.result = String(live);
    }
    saveState();
    renderWidgets();
  }

  function togglePomodoro() {
    if (pomoRunning) {
      pomoRunning = false;
      clearInterval(pomoInterval);
      pomoInterval = null;
    } else {
      if (state.pomodoro.remainingSec <= 0) state.pomodoro.remainingSec = 25 * 60;
      pomoRunning = true;
      pomoInterval = setInterval(() => {
        state.pomodoro.remainingSec = Math.max(0, state.pomodoro.remainingSec - 1);
        document.querySelectorAll(".pomo-big-time").forEach((n) => {
          n.textContent = formatMMSS(state.pomodoro.remainingSec);
        });
        if (state.pomodoro.remainingSec === 0) {
          pomoRunning = false;
          clearInterval(pomoInterval);
          pomoInterval = null;
          state.pomodoro.sessionsDone = (state.pomodoro.sessionsDone + 1) % 5;
          updateMochiState();
          renderWidgets();
        }
        saveState();
      }, 1000);
    }
    updateMochiState();
    renderWidgets();
  }

  el.widgetsTwoCol.addEventListener("click", (e) => {
    const act = e.target.closest("[data-action]");
    if (act) {
      const a = act.dataset.action;
      if (a === "cycle-sky") {
        const order = ["morning", "afternoon", "night", null];
        state.skyOverride = order[(order.indexOf(state.skyOverride) + 1) % order.length];
        saveState();
        renderWidgets();
      } else if (a === "pomo-toggle") {
        togglePomodoro();
      } else if (a === "water-add") {
        state.pomodoro.cups = state.pomodoro.cups >= 8 ? 0 : state.pomodoro.cups + 1;
        saveState();
        renderWidgets();
      }
      return;
    }
    const calcBtn = e.target.closest("[data-calc-key]");
    if (calcBtn) handleCalcKey(calcBtn.dataset.calcKey);
  });

  el.widgetsTwoCol.addEventListener("keydown", (e) => {
    if (!e.target.closest("[data-calc-widget='true']")) return;
    const map = { "*": "×", "/": "÷", Enter: "=", Escape: "C", c: "C", C: "C", Backspace: "⌫" };
    const k = map[e.key] || (/^[0-9+\-.=()]$/.test(e.key) ? e.key : null);
    if (k) {
      e.preventDefault();
      e.stopPropagation();
      handleCalcKey(k);
    }
  });

  /* --------------------------------------------------------------------------
     10. Slide 2: Nusa Music & Synced Lyrics Flip
     -------------------------------------------------------------------------- */
  let currentLyricIdx = -1;

  function renderLyricsLines(track) {
    currentLyricIdx = -1;
    el.lyricsScroll.innerHTML = track.lyrics
      .map(([ts, text], idx) => `<div class="lyric-line" data-idx="${idx}" data-ts="${ts}">${escapeHtml(text)}</div>`)
      .join("");
  }

  function updateLyricsScroll(time, track) {
    let idx = 0;
    for (let i = 0; i < track.lyrics.length; i++) {
      if (time >= track.lyrics[i][0]) idx = i;
      else break;
    }
    if (idx !== currentLyricIdx) {
      currentLyricIdx = idx;
      const lines = el.lyricsScroll.querySelectorAll(".lyric-line");
      lines.forEach((n, i) => n.classList.toggle("is-active", i === idx));
      const active = lines[idx];
      if (active && !el.syncedLyricsView.hidden) {
        el.lyricsScroll.scrollTo({
          top: Math.max(0, active.offsetTop - el.lyricsScroll.clientHeight / 2 + active.clientHeight / 2),
          behavior: "smooth"
        });
      }
    }
  }

  function syncMusicFlip() {
    el.lyricsToggleBtn.setAttribute("aria-pressed", String(lyricsViewOpen));
    el.trackInfoView.hidden = lyricsViewOpen;
    el.syncedLyricsView.hidden = !lyricsViewOpen;
  }

  const audioPlayer = new OfflineAudioPlayer(
    (time, track) => {
      el.scrubElapsed.textContent = formatMMSS(time);
      el.scrubRemaining.textContent = `-${formatMMSS(Math.max(0, track.duration - time))}`;
      el.musicScrub.max = track.duration;
      el.musicScrub.value = time;
      updateLyricsScroll(time, track);
    },
    (playing, track) => {
      el.playPauseBtn.querySelector(".icon-play").hidden = playing;
      el.playPauseBtn.querySelector(".icon-pause").hidden = !playing;
      el.albumArtBox.classList.toggle("is-playing", playing);
      el.nusaTrackTitle.textContent = playing || audioPlayer.hasStartedOnce ? track.title : "Not Playing";
      el.nusaTrackSub.textContent = playing ? "Now Playing" : (audioPlayer.hasStartedOnce ? "Paused" : `${track.title} · Ready`);
      updateMochiState();
    }
  );

  audioPlayer.trackIndex = state.music.trackIndex || 0;
  audioPlayer.setVolume(state.music.volume ?? 0.65);
  el.volumeSlider.value = audioPlayer.volume;

  function syncMusicUI() {
    const track = TRACKS[audioPlayer.trackIndex];
    const playing = audioPlayer.isPlaying;
    el.playPauseBtn.querySelector(".icon-play").hidden = playing;
    el.playPauseBtn.querySelector(".icon-pause").hidden = !playing;
    el.albumArtBox.classList.toggle("is-playing", playing);
    el.nusaTrackTitle.textContent = playing || audioPlayer.hasStartedOnce ? track.title : "Not Playing";
    el.nusaTrackSub.textContent = playing ? "Now Playing" : (audioPlayer.hasStartedOnce ? "Paused" : `${track.title} · Ready`);
    el.scrubElapsed.textContent = formatMMSS(audioPlayer.currentTime);
    el.scrubRemaining.textContent = `-${formatMMSS(Math.max(0, track.duration - audioPlayer.currentTime))}`;
    el.musicScrub.max = track.duration;
    el.musicScrub.value = audioPlayer.currentTime;
    renderLyricsLines(track);
    updateLyricsScroll(audioPlayer.currentTime, track);
    syncMusicFlip();
    updateMochiState();
  }

  el.lyricsToggleBtn.addEventListener("click", () => {
    lyricsViewOpen = !lyricsViewOpen;
    syncMusicFlip();
  });

  el.playPauseBtn.addEventListener("click", () => audioPlayer.toggle());
  el.prevTrackBtn.addEventListener("click", () => {
    state.music.trackIndex = (audioPlayer.trackIndex - 1 + TRACKS.length) % TRACKS.length;
    saveState();
    audioPlayer.selectTrack(state.music.trackIndex, true);
    syncMusicUI();
  });
  el.nextTrackBtn.addEventListener("click", () => {
    state.music.trackIndex = (audioPlayer.trackIndex + 1) % TRACKS.length;
    saveState();
    audioPlayer.selectTrack(state.music.trackIndex, true);
    syncMusicUI();
  });
  el.musicScrub.addEventListener("input", (e) => audioPlayer.seek(Number(e.target.value)));
  el.volToggleBtn.addEventListener("click", () => {
    el.volPopover.hidden = !el.volPopover.hidden;
  });
  el.volumeSlider.addEventListener("input", (e) => {
    const v = Number(e.target.value);
    state.music.volume = v;
    audioPlayer.setVolume(v);
    saveState();
  });
  el.lyricsScroll.addEventListener("click", (e) => {
    const line = e.target.closest("[data-ts]");
    if (!line) return;
    audioPlayer.seek(Number(line.dataset.ts));
    if (!audioPlayer.isPlaying) audioPlayer.play();
  });

  /* --------------------------------------------------------------------------
     11. Slide 3: TodoList (Nusa 2-Column Layout)
     -------------------------------------------------------------------------- */
  function addTodo(text) {
    const clean = text.trim();
    if (!clean) return;
    state.todos.unshift({ id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, text: clean, done: false });
    saveState();
    renderTodos();
  }

  function renderTodos() {
    const done = state.todos.filter((t) => t.done).length;
    const total = state.todos.length;
    el.todoBigCounter.textContent = `${done}/${total}`;
    el.toggleEditTodoBtn.classList.toggle("is-active", todoEditMode);

    if (total === 0) {
      el.todoItemsScroll.innerHTML = `
        <div class="todo-empty-state">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 12l2 2 4-4"/></svg>
          <span>No tasks.</span>
        </div>
      `;
      return;
    }

    el.todoItemsScroll.innerHTML = state.todos
      .map(
        (t) => `
        <div class="todo-row ${t.done ? "is-done" : ""}" data-id="${t.id}">
          <label>
            <input type="checkbox" ${t.done ? "checked" : ""} />
            <span>${escapeHtml(t.text)}</span>
          </label>
          ${todoEditMode ? `<button type="button" class="tiny-del-btn" data-action="del-todo">✕</button>` : ""}
        </div>
      `
      )
      .join("");
  }

  el.openAddTodoBtn.addEventListener("click", () => {
    el.todoInlineForm.hidden = !el.todoInlineForm.hidden;
    if (!el.todoInlineForm.hidden) el.todoInlineInput.focus();
  });

  el.toggleEditTodoBtn.addEventListener("click", () => {
    todoEditMode = !todoEditMode;
    renderTodos();
  });

  el.todoInlineForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!el.todoInlineInput.value.trim()) return;
    addTodo(el.todoInlineInput.value);
    el.todoInlineInput.value = "";
    el.todoInlineForm.hidden = true;
  });

  el.todoItemsScroll.addEventListener("change", (e) => {
    if (e.target.type !== "checkbox") return;
    const id = e.target.closest("[data-id]").dataset.id;
    const item = state.todos.find((t) => t.id === id);
    if (item) {
      item.done = e.target.checked;
      saveState();
      renderTodos();
    }
  });

  el.todoItemsScroll.addEventListener("click", (e) => {
    const del = e.target.closest("[data-action='del-todo']");
    if (!del) return;
    const id = del.closest("[data-id]").dataset.id;
    state.todos = state.todos.filter((t) => t.id !== id);
    saveState();
    renderTodos();
  });

  /* --------------------------------------------------------------------------
     12. Slide 4: File Shelf
     -------------------------------------------------------------------------- */
  function detectExt(name, mime = "") {
    if (/^https?:\/\//i.test(name)) {
      const p = name.split("?")[0];
      const ext = p.includes(".") ? p.split(".").pop().toUpperCase() : "LINK";
      return ext.length <= 5 ? ext : "LINK";
    }
    if (mime.startsWith("image/")) return "IMG";
    const ext = (name.split(".").pop() || "").toUpperCase();
    return ext && ext.length <= 5 ? ext : "FILE";
  }

  function addUrlToShelf(url) {
    const clean = url.trim();
    if (!clean) return;
    const name = clean.split("/").pop().split("?")[0] || clean;
    state.shelf.unshift({
      id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name,
      url: /^https?:\/\//i.test(clean) ? clean : null,
      rawText: clean,
      badge: detectExt(clean)
    });
    saveState();
    renderShelf();
  }

  function addLocalFiles(fileList) {
    Array.from(fileList || []).forEach((file) => {
      const id = `s-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      runtimeFileUrls.set(id, URL.createObjectURL(file));
      const entry = { id, name: file.name, mime: file.type, badge: detectExt(file.name, file.type) };
      if (file.size <= 120 * 1024) {
        const reader = new FileReader();
        if (file.type.startsWith("image/")) {
          reader.onload = () => { entry.dataUrl = reader.result; saveState(); };
          reader.readAsDataURL(file);
        } else if (file.type.startsWith("text/") || /\.(txt|md|json|js|css|html|csv|py)$/i.test(file.name)) {
          reader.onload = () => { entry.textPreview = String(reader.result).slice(0, 6000); saveState(); };
          reader.readAsText(file);
        }
      }
      state.shelf.unshift(entry);
    });
    saveState();
    renderShelf();
  }

  function renderShelf() {
    if (state.shelf.length === 0) {
      el.shelfItemsScroll.innerHTML = `<div class="empty-compact">Shelf is empty</div>`;
      return;
    }
    el.shelfItemsScroll.innerHTML = state.shelf
      .map(
        (f) => `
        <div class="compact-item-row" data-id="${f.id}">
          <div class="compact-item-main" data-action="open-file" title="Click to preview">
            <span class="item-ext-pill">${escapeHtml(f.badge)}</span>
            <span class="item-title-txt">${escapeHtml(f.name)}</span>
          </div>
          <div class="item-btns">
            <button type="button" class="mini-pill-act" data-action="copy-file">Copy</button>
            <button type="button" class="mini-pill-act" data-action="save-file">Save</button>
            <button type="button" class="mini-pill-act" data-action="del-file">✕</button>
          </div>
        </div>
      `
      )
      .join("");
  }

  function openPreview(item) {
    el.previewTitle.textContent = item.name;
    const liveUrl = runtimeFileUrls.get(item.id) || item.dataUrl;
    if (item.url) {
      el.previewBody.innerHTML = `<pre>${escapeHtml(item.url)}</pre><p style="margin-top:8px;"><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" style="color:#a78bfa;">Open link ↗</a></p>`;
    } else if (liveUrl && (item.mime || "").startsWith("image/")) {
      el.previewBody.innerHTML = `<img src="${liveUrl}" alt="${escapeHtml(item.name)}" />`;
    } else if (item.textPreview) {
      el.previewBody.innerHTML = `<pre>${escapeHtml(item.textPreview)}</pre>`;
    } else {
      el.previewBody.innerHTML = `<pre>${escapeHtml(item.rawText || item.name)}</pre>`;
    }
    el.previewOverlay.hidden = false;
  }

  function closePreview() {
    el.previewOverlay.hidden = true;
  }

  el.closePreviewBtn.addEventListener("click", closePreview);
  el.previewBackdrop.addEventListener("click", closePreview);

  el.shelfDropzone.addEventListener("click", () => el.shelfFileInput.click());
  el.shelfFileInput.addEventListener("change", (e) => {
    addLocalFiles(e.target.files);
    e.target.value = "";
  });

  el.shelfItemsScroll.addEventListener("click", async (e) => {
    const act = e.target.closest("[data-action]");
    if (!act) return;
    const id = act.closest("[data-id]").dataset.id;
    const item = state.shelf.find((f) => f.id === id);
    if (!item) return;

    const a = act.dataset.action;
    if (a === "open-file") openPreview(item);
    else if (a === "copy-file") {
      await copyText(item.url || item.rawText || item.name);
      showSubtleWhisper("Copied");
    } else if (a === "save-file") {
      const href = runtimeFileUrls.get(id) || item.dataUrl;
      if (href) {
        const link = document.createElement("a");
        link.href = href;
        link.download = item.name;
        link.click();
      } else if (item.url) {
        window.open(item.url, "_blank", "noopener,noreferrer");
      }
    } else if (a === "del-file") {
      if (runtimeFileUrls.has(id)) {
        URL.revokeObjectURL(runtimeFileUrls.get(id));
        runtimeFileUrls.delete(id);
      }
      state.shelf = state.shelf.filter((f) => f.id !== id);
      saveState();
      renderShelf();
    }
  });

  // Global Notch File Drop
  let dragDepth = 0;
  el.mochibar.addEventListener("dragenter", (e) => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes("Files")) return;
    e.preventDefault();
    dragDepth++;
    el.mochibar.classList.add("is-dragover");
    setExpanded(true);
  });
  el.mochibar.addEventListener("dragover", (e) => {
    if (e.dataTransfer && Array.from(e.dataTransfer.types).includes("Files")) e.preventDefault();
  });
  el.mochibar.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) el.mochibar.classList.remove("is-dragover");
  });
  el.mochibar.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    el.mochibar.classList.remove("is-dragover");
    if (e.dataTransfer?.files?.length) {
      addLocalFiles(e.dataTransfer.files);
      setPinned(true);
      setExpanded(true);
      goToSlide(3);
      showSubtleWhisper("Saved to Shelf");
    }
  });

  /* --------------------------------------------------------------------------
     13. Slide 5: Clipboard & Silent Smart Routing
     -------------------------------------------------------------------------- */
  function addClip(text) {
    const clean = text.trim();
    if (!clean) return;
    state.clipboard.unshift({
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      text: clean,
      pinned: false
    });
    saveState();
    renderClipboard();
  }

  function renderClipboard() {
    state.clipboard.sort((a, b) => Number(b.pinned) - Number(a.pinned));
    if (state.clipboard.length === 0) {
      el.clipItemsScroll.innerHTML = `<div class="empty-compact">No clipboard items yet</div>`;
      return;
    }
    el.clipItemsScroll.innerHTML = state.clipboard
      .map(
        (c) => `
        <div class="compact-item-row" data-id="${c.id}">
          <div class="compact-item-main" data-action="copy-clip" title="${escapeHtml(c.text)}">
            <span class="item-title-txt">${escapeHtml(c.text)}</span>
          </div>
          <div class="item-btns">
            <button type="button" class="mini-pill-act" data-action="copy-clip">Copy</button>
            <button type="button" class="mini-pill-act ${c.pinned ? "is-pinned" : ""}" data-action="pin-clip">${c.pinned ? "Pinned" : "Pin"}</button>
            <button type="button" class="mini-pill-act" data-action="del-clip">✕</button>
          </div>
        </div>
      `
      )
      .join("");
  }

  async function copyText(str) {
    try {
      await navigator.clipboard.writeText(str);
    } catch (_) {
      const ta = document.createElement("textarea");
      ta.value = str;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
  }

  el.clipItemsScroll.addEventListener("click", async (e) => {
    const act = e.target.closest("[data-action]");
    if (!act) return;
    const id = act.closest("[data-id]").dataset.id;
    const item = state.clipboard.find((c) => c.id === id);
    if (!item) return;

    const a = act.dataset.action;
    if (a === "copy-clip") {
      await copyText(item.text);
      showSubtleWhisper("Copied");
    } else if (a === "pin-clip") {
      item.pinned = !item.pinned;
      saveState();
      renderClipboard();
    } else if (a === "del-clip") {
      state.clipboard = state.clipboard.filter((c) => c.id !== id);
      saveState();
      renderClipboard();
    }
  });

  function routeSmartInput(raw) {
    const text = raw.trim();
    if (!text) return;

    setPinned(true);
    setExpanded(true);

    if (isArithmeticExpression(text)) {
      const cleanExpr = text.replace(/=$/, "").trim();
      const val = evaluateArithmeticSafe(cleanExpr);
      state.calc.expr = cleanExpr;
      state.calc.result = String(val);
      if (!state.widgets.includes("calculator")) state.widgets[1] = "calculator";
      saveState();
      renderWidgets();
      goToSlide(0);
      showSubtleWhisper(`= ${val}`);
      return;
    }

    const target = silentRouter.predict(text);
    if (target === "TODO") {
      addTodo(text);
      goToSlide(2);
      showSubtleWhisper("Added to TodoList");
    } else if (target === "MUSIC") {
      const lower = text.toLowerCase();
      let idx = audioPlayer.trackIndex;
      if (lower.includes("matcha") || lower.includes("lofi")) idx = 0;
      else if (lower.includes("synth") || lower.includes("focus")) idx = 1;
      else if (lower.includes("rain") || lower.includes("midnight")) idx = 2;
      state.music.trackIndex = idx;
      saveState();
      audioPlayer.selectTrack(idx, true);
      syncMusicUI();
      goToSlide(1);
      showSubtleWhisper(`Playing ${TRACKS[idx].title}`);
    } else if (target === "SHELF") {
      addUrlToShelf(text);
      goToSlide(3);
      showSubtleWhisper("Saved to Shelf");
    } else {
      addClip(text);
      goToSlide(4);
      showSubtleWhisper("Saved to Clipboard");
    }
  }

  el.smartDropForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!el.smartDropInput.value.trim()) return;
    routeSmartInput(el.smartDropInput.value);
    el.smartDropInput.value = "";
  });

  document.addEventListener("copy", () => {
    const sel = window.getSelection()?.toString().trim();
    if (sel && (!state.clipboard[0] || state.clipboard[0].text !== sel)) {
      addClip(sel);
    }
  });

  /* --------------------------------------------------------------------------
     14. macOS-Style Settings Modal & Live Visual Settings
     -------------------------------------------------------------------------- */
  let activeSettingsTab = "general";

  function applySettings() {
    const s = state.settings;
    const scaleMap = { Auto: 1, "100%": 1, "115%": 1.15, "130%": 1.3 };
    el.html.setAttribute("data-skin", s.skin);
    el.html.style.setProperty("--notch-scale", String(scaleMap[s.notchSize] || 1));
    el.html.style.setProperty("--notch-blur", `${s.blur}px`);

    el.mochibar.classList.toggle("is-minimal", Boolean(s.minimalNotch));
    el.mochibar.classList.toggle("no-mochi", !s.showMochi);
    el.mochiFace.classList.toggle("is-hidden", !s.showMochi);
    el.restingClock.style.display = s.showDateTime ? "" : "none";
    el.statusDateTimeGroup.classList.toggle("is-hidden", !s.showDateTime);
  }

  function renderSettingsPane() {
    const s = state.settings;
    const titles = {
      general: "General",
      appearance: "Appearance",
      widgets: "Widgets",
      music: "Music & Lyrics",
      about: "About"
    };
    el.settingsHeading.textContent = titles[activeSettingsTab];

    if (activeSettingsTab === "general") {
      const sizes = ["Auto", "100%", "115%", "130%"];
      el.settingsPane.innerHTML = `
        <div class="setting-row">
          <div>
            <div class="setting-label">Notch Size</div>
            <div class="setting-sub">Scale notch footprint</div>
          </div>
          <div class="seg-group">
            ${sizes.map((sz) => `<button type="button" class="seg-opt ${s.notchSize === sz ? "is-active" : ""}" data-set="notchSize" data-val="${sz}">${sz}</button>`).join("")}
          </div>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Minimal notch</div>
            <div class="setting-sub">Slimmer resting bezel pill</div>
          </div>
          <label class="ios-switch"><input type="checkbox" data-toggle="minimalNotch" ${s.minimalNotch ? "checked" : ""} /><span class="ios-slider"></span></label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Mochi mascot</div>
            <div class="setting-sub">Show animated Mochi in notch</div>
          </div>
          <label class="ios-switch"><input type="checkbox" data-toggle="showMochi" ${s.showMochi ? "checked" : ""} /><span class="ios-slider"></span></label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Date &amp; time</div>
            <div class="setting-sub">Show clock &amp; calendar info</div>
          </div>
          <label class="ios-switch"><input type="checkbox" data-toggle="showDateTime" ${s.showDateTime ? "checked" : ""} /><span class="ios-slider"></span></label>
        </div>
      `;
      return;
    }

    if (activeSettingsTab === "appearance") {
      el.settingsPane.innerHTML = `
        <div class="setting-row" style="flex-direction:column; align-items:stretch;">
          <div class="setting-label">Glass &amp; Mochi Skin</div>
          <div class="skin-pills">
            ${SKINS.map((sk) => `<button type="button" class="skin-opt ${s.skin === sk.id ? "is-active" : ""}" data-set="skin" data-val="${sk.id}">${sk.name}</button>`).join("")}
          </div>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Backdrop Blur</div>
            <div class="setting-sub">${s.blur}px glass softness</div>
          </div>
          <input type="range" id="settingsBlurRange" min="0" max="36" value="${s.blur}" style="width:140px; accent-color:var(--ios-green);" />
        </div>
      `;
      return;
    }

    if (activeSettingsTab === "widgets") {
      el.settingsPane.innerHTML = [0, 1]
        .map(
          (slotIdx) => `
          <div class="setting-row" style="flex-direction:column; align-items:stretch; gap:8px;">
            <div class="setting-label">Widget Slot ${slotIdx + 1}</div>
            <div class="skin-pills">
              ${WIDGET_OPTIONS.map((w) => `<button type="button" class="skin-opt ${state.widgets[slotIdx] === w.id ? "is-active" : ""}" data-widget-slot="${slotIdx}" data-val="${w.id}">${w.name}</button>`).join("")}
            </div>
          </div>
        `
        )
        .join("");
      return;
    }

    if (activeSettingsTab === "music") {
      el.settingsPane.innerHTML = `
        <div class="setting-row" style="flex-direction:column; align-items:stretch; gap:8px;">
          <div class="setting-label">Active Track</div>
          <div class="skin-pills">
            ${TRACKS.map((t, idx) => `<button type="button" class="skin-opt ${audioPlayer.trackIndex === idx ? "is-active" : ""}" data-track-pick="${idx}">${t.title}</button>`).join("")}
          </div>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Default Lyrics View</div>
            <div class="setting-sub">Show synced lyrics in Music slide</div>
          </div>
          <label class="ios-switch"><input type="checkbox" data-toggle="autoShowLyrics" ${state.music.autoShowLyrics ? "checked" : ""} /><span class="ios-slider"></span></label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">Volume</div>
            <div class="setting-sub">${Math.round((state.music.volume ?? 0.65) * 100)}%</div>
          </div>
          <input type="range" id="settingsVolRange" min="0" max="1" step="0.01" value="${state.music.volume ?? 0.65}" style="width:140px; accent-color:var(--ios-green);" />
        </div>
      `;
      return;
    }

    // About
    el.settingsPane.innerHTML = `
      <div class="setting-row">
        <div>
          <div class="setting-label">MochiBar</div>
          <div class="setting-sub">Nusa-inspired Dynamic Notch · 100% Client-Side</div>
        </div>
        <span style="font-size:12px; color:var(--text-muted);">v2.0</span>
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-label">Shortcuts</div>
          <div class="setting-sub">Ctrl + Space toggle · ← / → switch views</div>
        </div>
      </div>
      <div class="setting-row">
        <div>
          <div class="setting-label">Reset Data</div>
          <div class="setting-sub">Restore defaults &amp; clear saved items</div>
        </div>
        <button type="button" class="mini-pill-act" id="resetAllBtn" style="padding:6px 10px; color:#ff6961;">Reset</button>
      </div>
    `;
  }

  function openSettings() {
    renderSettingsPane();
    el.settingsOverlay.hidden = false;
  }

  function closeSettings() {
    el.settingsOverlay.hidden = true;
  }

  el.openSettingsBtn.addEventListener("click", openSettings);
  el.closeSettingsBtn.addEventListener("click", closeSettings);
  el.settingsBackdrop.addEventListener("click", closeSettings);

  el.settingsNavList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-stab]");
    if (!btn) return;
    activeSettingsTab = btn.dataset.stab;
    el.settingsNavList.querySelectorAll(".settings-nav-btn").forEach((b) => b.classList.toggle("is-active", b === btn));
    renderSettingsPane();
  });

  el.settingsPane.addEventListener("click", (e) => {
    const setBtn = e.target.closest("[data-set]");
    if (setBtn) {
      state.settings[setBtn.dataset.set] = setBtn.dataset.val;
      saveState();
      applySettings();
      renderSettingsPane();
      return;
    }

    const wBtn = e.target.closest("[data-widget-slot]");
    if (wBtn) {
      state.widgets[Number(wBtn.dataset.widgetSlot)] = wBtn.dataset.val;
      saveState();
      renderWidgets();
      renderSettingsPane();
      return;
    }

    const tBtn = e.target.closest("[data-track-pick]");
    if (tBtn) {
      const idx = Number(tBtn.dataset.trackPick);
      state.music.trackIndex = idx;
      saveState();
      audioPlayer.selectTrack(idx, audioPlayer.isPlaying);
      syncMusicUI();
      renderSettingsPane();
      return;
    }

    if (e.target.id === "resetAllBtn") {
      localStorage.removeItem(STORAGE_KEY);
      location.reload();
    }
  });

  el.settingsPane.addEventListener("change", (e) => {
    const t = e.target.dataset.toggle;
    if (!t) return;
    if (t === "autoShowLyrics") {
      state.music.autoShowLyrics = e.target.checked;
      lyricsViewOpen = e.target.checked;
      syncMusicFlip();
    } else {
      state.settings[t] = e.target.checked;
      applySettings();
    }
    saveState();
  });

  el.settingsPane.addEventListener("input", (e) => {
    if (e.target.id === "settingsBlurRange") {
      state.settings.blur = Number(e.target.value);
      saveState();
      applySettings();
      e.target.previousElementSibling.querySelector(".setting-sub").textContent = `${state.settings.blur}px glass softness`;
    } else if (e.target.id === "settingsVolRange") {
      const v = Number(e.target.value);
      state.music.volume = v;
      audioPlayer.setVolume(v);
      el.volumeSlider.value = v;
      saveState();
      e.target.previousElementSibling.querySelector(".setting-sub").textContent = `${Math.round(v * 100)}%`;
    }
  });

  /* --------------------------------------------------------------------------
     15. Subtle Bottom-Left Demo Clips Pill
     -------------------------------------------------------------------------- */
  el.demoClipsPill.addEventListener("click", () => {
    const nextHidden = !el.demoClipsMenu.hidden;
    el.demoClipsMenu.hidden = nextHidden;
    el.demoClipsPill.setAttribute("aria-expanded", String(!nextHidden));
  });

  el.demoClipsMenu.addEventListener("click", (e) => {
    const item = e.target.closest("[data-preset]");
    if (!item) return;
    routeSmartInput(item.dataset.preset);
  });

  /* --------------------------------------------------------------------------
     16. Helpers & Boot
     -------------------------------------------------------------------------- */
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function boot() {
    initBattery();
    applySettings();
    renderWidgets();
    syncMusicUI();
    renderTodos();
    renderShelf();
    renderClipboard();
    goToSlide(0);
    updateMochiState();
    updateClocks();
    setInterval(updateClocks, 1000);
  }

  boot();
})();
