/* ============================================================================
   MochiBar — Client-Side Smart Dynamic Island Application
   Zero-dependency vanilla JS:
   1. Multinomial Naive Bayes Smart Router (alpha = 1) + Safe Math Parser
   2. Web Audio API Offline Lo-Fi / Synth Engine + Synced Lyrics
   3. Modular 2-Slot Widgets (World Clock, Sky Weather, Pomodoro, Calculator)
   4. Nusa-Style Horizontal Sliding Views + Appearance Studio + Demo Dock
   ============================================================================ */

(() => {
  "use strict";

  const STORAGE_KEY = "mochibar_state_v1";

  /* --------------------------------------------------------------------------
     1. Safe Arithmetic Parser (Zero eval / Zero Function)
     -------------------------------------------------------------------------- */
  function isArithmeticExpression(raw) {
    const cleaned = raw.trim().replace(/=$/, "").trim();
    if (!cleaned || /[a-zA-Z_$]/.test(cleaned)) return false;
    // Must contain at least one binary arithmetic operator and digits
    if (!/\d/.test(cleaned) || !/[+\-*/×÷^%]/.test(cleaned)) return false;
    // Only allow numbers, operators, parentheses, spaces, decimal points
    if (!/^[\d\s+\-*/×÷^%().]+$/.test(cleaned)) return false;
    const res = evaluateArithmeticSafe(cleaned);
    return res !== null && Number.isFinite(res);
  }

  function evaluateArithmeticSafe(raw) {
    const expr = String(raw)
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/=$/, "")
      .trim();

    if (!expr || !/^[\d\s+\-*/^%().]+$/.test(expr)) return null;

    // Tokenize numbers, operators, and parentheses
    const tokens = [];
    let i = 0;
    while (i < expr.length) {
      const ch = expr[i];
      if (/\s/.test(ch)) {
        i++;
        continue;
      }
      if (/\d|\./.test(ch)) {
        let numStr = "";
        let dots = 0;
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
      while (
        peek() &&
        peek().type === "op" &&
        (peek().value === "*" || peek().value === "/" || peek().value === "%")
      ) {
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
      if (tok.type === "num") {
        consume();
        return tok.value;
      }
      if (tok.type === "op" && tok.value === "(") {
        consume();
        const val = parseExpr();
        if (val === null || !peek() || peek().value !== ")") return null;
        consume();
        return val;
      }
      return null;
    }

    const result = parseExpr();
    if (result === null || pos !== tokens.length || !Number.isFinite(result)) return null;
    return Math.round(result * 1e9) / 1e9;
  }

  /* --------------------------------------------------------------------------
     2. Multinomial Naive Bayes Smart Router (~60 lines core classifier, alpha=1)
     -------------------------------------------------------------------------- */
  const NB_CLASSES = ["TODO", "MUSIC", "SHELF", "CLIPBOARD"];

  const NB_SEED_CORPUS = {
    TODO: [
      "finish ai slides before dec 21",
      "submit homework assignment tomorrow morning",
      "buy groceries milk eggs matcha powder",
      "call advisor schedule meeting remind me",
      "fix bug in navbar css before deadline",
      "study chapter 5 linear algebra exam prep",
      "email professor review project proposal today",
      "clean desk pack bag pay rent",
      "todo task checklist complete report friday"
    ],
    MUSIC: [
      "play chill matcha lofi beats",
      "listen to focus synth music track",
      "midnight rain ambient sleep study audio",
      "pause song next track volume up",
      "play relaxing jazz piano playlist beats",
      "start background music lofi chill vibes",
      "switch to synthwave track lyrics",
      "ambient rain sounds focus music play"
    ],
    SHELF: [
      "https://ndhu.edu.tw/ai_lecture_notes.pdf",
      "https://arxiv.org/pdf/2401.12345.pdf",
      "http://example.com/slides_week04.pptx",
      "lecture_notes.pdf dataset.csv archive.zip",
      "download syllabus document image.png report.docx",
      "https://github.com/user/repo/archive/main.zip",
      "save file pdf attachment presentation deck",
      "paper.pdf screenshot.png audio_sample.wav"
    ],
    CLIPBOARD: [
      "const alpha = 1; // laplace smoothing",
      "function softmax(logits) { return probs; }",
      "let result = array.map(x => x * 2);",
      "import numpy as np from sklearn import naive_bayes",
      "git commit -m 'update router' && git push",
      "api_key_note: copy snippet paste code",
      "console.log('hello mochibar'); // debug",
      "SELECT * FROM users WHERE active = 1;"
    ]
  };

  class MultinomialNaiveBayes {
    constructor(classes, alpha = 1) {
      this.classes = classes;
      this.alpha = alpha; // Laplace smoothing parameter
      this.reset();
    }

    reset() {
      this.docCounts = Object.fromEntries(this.classes.map((c) => [c, 0]));
      this.wordCounts = Object.fromEntries(this.classes.map((c) => [c, {}]));
      this.totalWords = Object.fromEntries(this.classes.map((c) => [c, 0]));
      this.vocab = new Set();
    }

    // Tokenize words plus lightweight structural cues for URLs, file extensions & code
    tokenize(text) {
      const lower = text.toLowerCase();
      const tokens = lower.match(/[a-z0-9_]+/g) || [];
      if (/https?:\/\//i.test(lower)) tokens.push("__url__", "__url__");
      if (/\.(pdf|docx?|pptx?|xlsx?|csv|zip|png|jpe?g|svg|txt|md)\b/i.test(lower)) {
        tokens.push("__file_ext__", "__file_ext__");
      }
      if (/[{};]|=>|\/\/|\b(const|let|var|function|import|return|select|git)\b/i.test(lower)) {
        tokens.push("__code_syntax__", "__code_syntax__");
      }
      return tokens;
    }

    train(text, label) {
      if (!this.classes.includes(label)) return;
      const tokens = this.tokenize(text);
      this.docCounts[label] += 1;
      for (const tok of tokens) {
        this.vocab.add(tok);
        this.wordCounts[label][tok] = (this.wordCounts[label][tok] || 0) + 1;
        this.totalWords[label] += 1;
      }
    }

    classify(text) {
      const tokens = this.tokenize(text);
      const totalDocs = Object.values(this.docCounts).reduce((a, b) => a + b, 0) || 1;
      const vocabSize = Math.max(this.vocab.size, 1);
      const logProbs = {};

      for (const c of this.classes) {
        // Prior log P(c) with Laplace smoothing across classes
        let logP = Math.log((this.docCounts[c] + this.alpha) / (totalDocs + this.alpha * this.classes.length));
        const denom = this.totalWords[c] + this.alpha * vocabSize;
        for (const tok of tokens) {
          const count = this.wordCounts[c][tok] || 0;
          logP += Math.log((count + this.alpha) / denom);
        }
        logProbs[c] = logP;
      }

      // Numerically stable Softmax to convert log-probabilities -> percentages
      const maxLog = Math.max(...Object.values(logProbs));
      const exps = {};
      let sumExp = 0;
      for (const c of this.classes) {
        exps[c] = Math.exp(logProbs[c] - maxLog);
        sumExp += exps[c];
      }

      const probs = {};
      let bestClass = this.classes[0];
      for (const c of this.classes) {
        probs[c] = exps[c] / sumExp;
        if (probs[c] > probs[bestClass]) bestClass = c;
      }
      return { bestClass, confidence: probs[bestClass], probs, logProbs, tokens };
    }
  }

  /* --------------------------------------------------------------------------
     3. Offline Web Audio API Ambient Lo-Fi / Synth Engine + Synced Lyrics
     -------------------------------------------------------------------------- */
  const TRACKS = [
    {
      id: "matcha-lofi",
      title: "Matcha Lo-Fi",
      artist: "Mochi Synth Engine · 75 BPM",
      bpm: 75,
      duration: 48,
      type: "lofi",
      chords: [
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [164.81, 196.0, 246.94, 293.66], // Em7
        [146.83, 174.61, 220.0, 261.63], // Dm7
        [130.81, 164.81, 196.0, 246.94]  // Cmaj7
      ],
      lyrics: [
        [0, "Steam rises slow from the porcelain cup"],
        [5, "Morning light settles on quiet keys"],
        [10, "Matcha whisked soft in a gentle swirl"],
        [15, "Tasks lined up easy, one breath at a time"],
        [20, "Lo-fi chords drift through the dark glass bar"],
        [26, "Mochi bobs along to the vinyl breeze"],
        [32, "No rush today, let the clock tick light"],
        [38, "Warm green mist and a steady mind"],
        [43, "Looping back gently into calm focus..."]
      ]
    },
    {
      id: "focus-synth",
      title: "Focus Synth",
      artist: "Mochi Synth Engine · 90 BPM",
      bpm: 90,
      duration: 42,
      type: "synth",
      chords: [
        [220.0, 261.63, 329.63, 392.0],  // Am7
        [174.61, 220.0, 261.63, 329.63], // Fmaj7
        [130.81, 164.81, 196.0, 246.94], // Cmaj7
        [196.0, 246.94, 293.66, 329.63]  // G6
      ],
      lyrics: [
        [0, "Pulse locks in on the midnight grid"],
        [5, "Neon arpeggios climb step by step"],
        [10, "Deep in the flow, every thought aligns"],
        [16, "Signals routed clean through Laplace space"],
        [22, "Headband tied tight, eyes on the horizon"],
        [28, "Soft analog waves keep the rhythm clear"],
        [34, "Momentum builds in a weightless glide"],
        [38, "Stay locked in — next cycle begins"]
      ]
    },
    {
      id: "midnight-rain",
      title: "Midnight Rain",
      artist: "Mochi Synth Engine · 64 BPM",
      bpm: 64,
      duration: 45,
      type: "rain",
      chords: [
        [146.83, 185.0, 220.0, 277.18],  // Dmaj7
        [123.47, 146.83, 185.0, 220.0],  // Bm7
        [196.0, 246.94, 293.66, 369.99], // Gmaj7
        [110.0, 138.59, 164.81, 220.0]   // A6
      ],
      lyrics: [
        [0, "Silver raindrops tap the Hualien glass"],
        [6, "Distant harbor lights blur in the mist"],
        [12, "Soft felt notes echo across the room"],
        [18, "Night air cools down after a long day"],
        [24, "Just the hush of rain and a glowing pill"],
        [30, "Let heavy thoughts wash down the pane"],
        [36, "Quiet harbor, steady breathing, peace"],
        [41, "Drifting softly under starless clouds..."]
      ]
    }
  ];

  class OfflineSynthPlayer {
    constructor(onTick, onStateChange) {
      this.onTick = onTick;
      this.onStateChange = onStateChange;
      this.ctx = null;
      this.masterGain = null;
      this.rainSource = null;
      this.rainGain = null;
      this.isPlaying = false;
      this.trackIndex = 0;
      this.currentTime = 0;
      this.volume = 0.65;
      this.timer = null;
      this.stepCount = 0;
    }

    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return false;
        this.ctx = new AudioCtx();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = this.volume;
        this.masterGain.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return true;
    }

    setVolume(val) {
      this.volume = Math.max(0, Math.min(1, Number(val)));
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.04);
      }
    }

    startRainTexture() {
      if (!this.ctx || this.rainSource) return;
      const bufferSize = this.ctx.sampleRate * 2;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        data[i] = (lastOut + 0.04 * white) / 1.04;
        lastOut = data[i];
      }
      const src = this.ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = this.ctx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.value = 1100;
      filter.Q.value = 0.7;

      const gain = this.ctx.createGain();
      gain.gain.value = 0.12;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start();
      this.rainSource = src;
      this.rainGain = gain;
    }

    stopRainTexture() {
      if (this.rainSource) {
        try {
          this.rainSource.stop();
          this.rainSource.disconnect();
        } catch (_) {}
        this.rainSource = null;
        this.rainGain = null;
      }
    }

    playChord(freqs, durationSec, wave = "triangle", gainPeak = 0.09) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const filter = this.ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = wave === "sawtooth" ? 1350 : 1800;
      filter.connect(this.masterGain);

      freqs.forEach((freq, idx) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = wave;
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime((idx - 1.5) * 4, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(gainPeak / freqs.length, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + durationSec + 0.05);
      });
    }

    playPluck(freq, durationSec = 0.35, gainPeak = 0.08) {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + durationSec + 0.03);
    }

    playKick() {
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);
      g.gain.setValueAtTime(0.22, now);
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
      g.gain.setValueAtTime(0.045, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
      src.connect(hp);
      hp.connect(g);
      g.connect(this.masterGain);
      src.start(now);
    }

    triggerBeatStep() {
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
        if (step === 0) this.playChord(chord, 2.4, "sawtooth", 0.14);
        const note = chord[step % chord.length] * (step % 8 < 4 ? 1 : 2);
        this.playPluck(note, 0.28, 0.065);
        if (step % 4 === 0) this.playKick();
      } else {
        // Midnight Rain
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
      const track = TRACKS[this.trackIndex];
      if (track.type === "rain") this.startRainTexture();
      else this.stopRainTexture();

      const stepMs = (60 / track.bpm / 2) * 1000; // eighth-note steps
      let lastTick = performance.now();
      let stepAccum = stepMs; // trigger immediately

      this.timer = setInterval(() => {
        const now = performance.now();
        const dt = (now - lastTick) / 1000;
        lastTick = now;
        this.currentTime += dt;
        if (this.currentTime >= track.duration) {
          this.currentTime = 0;
        }
        stepAccum += dt * 1000;
        if (stepAccum >= stepMs) {
          stepAccum %= stepMs;
          this.triggerBeatStep();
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
      this.stopRainTexture();
      this.onStateChange(false, TRACKS[this.trackIndex]);
    }

    toggle() {
      if (this.isPlaying) this.pause();
      else this.play();
    }

    selectTrack(index, autoPlay = false) {
      const wasPlaying = this.isPlaying;
      this.pause();
      this.trackIndex = ((index % TRACKS.length) + TRACKS.length) % TRACKS.length;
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
     4. Application State & Persistence
     -------------------------------------------------------------------------- */
  const WORLD_CITIES = [
    { id: "hualien", name: "Hualien", tz: "Asia/Taipei", code: "CST · UTC+8" },
    { id: "jakarta", name: "Jakarta", tz: "Asia/Jakarta", code: "WIB · UTC+7" },
    { id: "tokyo", name: "Tokyo", tz: "Asia/Tokyo", code: "JST · UTC+9" },
    { id: "singapore", name: "Singapore", tz: "Asia/Singapore", code: "SGT · UTC+8" },
    { id: "london", name: "London", tz: "Europe/London", code: "GMT/BST" },
    { id: "newyork", name: "New York", tz: "America/New_York", code: "EST/EDT" }
  ];

  const WIDGET_META = [
    { id: "world-clock", label: "World Clock" },
    { id: "weather", label: "Sky Weather" },
    { id: "pomodoro", label: "Pomodoro & Water" },
    { id: "calculator", label: "Mini Calculator" }
  ];

  const SKIN_LABELS = {
    "black-sesame": "Black Sesame OLED",
    "frosted-acrylic": "Frosted Acrylic",
    "matcha-mist": "Matcha Mist",
    "sakura-mochi": "Sakura Mochi"
  };

  const DEFAULT_STATE = {
    widgets: ["world-clock", "weather"],
    worldCities: ["hualien", "jakarta"],
    skyOverride: null, // null = auto by Hualien hour, or "morning" | "afternoon" | "night"
    pomodoro: { remainingSec: 25 * 60, cups: 0 },
    calc: { expr: "", result: "0" },
    music: { trackIndex: 0, volume: 0.65 },
    todos: [
      { id: "t-seed-1", text: "Test MochiBar AI Quick-Drop router", done: false },
      { id: "t-seed-2", text: "Hydrate 8 cups during study block", done: false }
    ],
    shelf: [],
    clipboard: [
      {
        id: "c-seed-1",
        text: "P(c|x) ∝ P(c) · ∏ (count(w,c) + 1) / (N_c + |V|)",
        time: "Saved snippet",
        pinned: true
      }
    ],
    appearance: {
      shape: "island",
      skin: "black-sesame",
      restingWidth: 320,
      blur: 22,
      minimalPill: false
    },
    nbRetrainLog: []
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
        appearance: { ...DEFAULT_STATE.appearance, ...(parsed.appearance || {}) }
      };
    } catch (_) {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {
      // If quota exceeded (e.g. huge file preview), retry without heavy file previews
      try {
        const lean = {
          ...state,
          shelf: state.shelf.map((f) => ({ ...f, dataUrl: undefined, textPreview: undefined }))
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(lean));
      } catch (_) {}
    }
  }

  const state = loadState();
  const runtimeFileUrls = new Map(); // Non-persisted ObjectURLs for dropped local files

  /* --------------------------------------------------------------------------
     5. Initialize Naive Bayes Classifier
     -------------------------------------------------------------------------- */
  const classifier = new MultinomialNaiveBayes(NB_CLASSES, 1);

  function rebuildClassifier() {
    classifier.reset();
    for (const [cls, samples] of Object.entries(NB_SEED_CORPUS)) {
      samples.forEach((sample) => classifier.train(sample, cls));
    }
    for (const entry of state.nbRetrainLog) {
      classifier.train(entry.text, entry.cls);
    }
  }
  rebuildClassifier();

  /* --------------------------------------------------------------------------
     6. DOM References
     -------------------------------------------------------------------------- */
  const el = {
    html: document.documentElement,
    mochibar: document.getElementById("mochibar"),
    barResting: document.getElementById("barResting"),
    restingTime: document.getElementById("restingTime"),
    restingLyric: document.getElementById("restingLyric"),
    restingEq: document.getElementById("restingEq"),
    restingTodoCount: document.getElementById("restingTodoCount"),
    restingShelfCount: document.getElementById("restingShelfCount"),
    expandedClock: document.getElementById("expandedClock"),
    mochiBtnResting: document.getElementById("mochiBtnResting"),
    mochiBtnExpanded: document.getElementById("mochiBtnExpanded"),
    mochiStateBadge: document.getElementById("mochiStateBadge"),
    quickDropForm: document.getElementById("quickDropForm"),
    quickDropInput: document.getElementById("quickDropInput"),
    aiMathToggle: document.getElementById("aiMathToggle"),
    pinBarBtn: document.getElementById("pinBarBtn"),
    aiToastBar: document.getElementById("aiToastBar"),
    aiToastBadge: document.getElementById("aiToastBadge"),
    aiToastDetail: document.getElementById("aiToastDetail"),
    aiCorrectionChips: document.getElementById("aiCorrectionChips"),
    aiMathDrawer: document.getElementById("aiMathDrawer"),
    aiMathTokens: document.getElementById("aiMathTokens"),
    aiProbGrid: document.getElementById("aiProbGrid"),
    widgetSlot0: document.getElementById("widgetSlot0"),
    widgetSlot1: document.getElementById("widgetSlot1"),
    nusaTabs: Array.from(document.querySelectorAll(".nusa-tab")),
    nusaNavIndicator: document.getElementById("nusaNavIndicator"),
    slidesTrack: document.getElementById("slidesTrack"),
    navTodoBadge: document.getElementById("navTodoBadge"),
    navShelfBadge: document.getElementById("navShelfBadge"),
    navClipBadge: document.getElementById("navClipBadge"),
    // Music
    trackSelector: document.getElementById("trackSelector"),
    trackTitle: document.getElementById("trackTitle"),
    trackArtist: document.getElementById("trackArtist"),
    vinylDisc: document.getElementById("vinylDisc"),
    trackElapsed: document.getElementById("trackElapsed"),
    trackDuration: document.getElementById("trackDuration"),
    trackProgress: document.getElementById("trackProgress"),
    playPauseBtn: document.getElementById("playPauseBtn"),
    prevTrackBtn: document.getElementById("prevTrackBtn"),
    nextTrackBtn: document.getElementById("nextTrackBtn"),
    volumeSlider: document.getElementById("volumeSlider"),
    lyricsViewport: document.getElementById("lyricsViewport"),
    lyricsList: document.getElementById("lyricsList"),
    // To-Do
    todoForm: document.getElementById("todoForm"),
    todoInput: document.getElementById("todoInput"),
    todoSummary: document.getElementById("todoSummary"),
    todoList: document.getElementById("todoList"),
    clearDoneTodosBtn: document.getElementById("clearDoneTodosBtn"),
    // Shelf
    shelfDropzone: document.getElementById("shelfDropzone"),
    shelfFileInput: document.getElementById("shelfFileInput"),
    shelfBrowseBtn: document.getElementById("shelfBrowseBtn"),
    clearShelfBtn: document.getElementById("clearShelfBtn"),
    shelfList: document.getElementById("shelfList"),
    // Clipboard
    clipForm: document.getElementById("clipForm"),
    clipInput: document.getElementById("clipInput"),
    clearClipsBtn: document.getElementById("clearClipsBtn"),
    clipList: document.getElementById("clipList"),
    // Appearance
    shapeControl: document.getElementById("shapeControl"),
    skinControl: document.getElementById("skinControl"),
    widthSlider: document.getElementById("widthSlider"),
    widthVal: document.getElementById("widthVal"),
    blurSlider: document.getElementById("blurSlider"),
    blurVal: document.getElementById("blurVal"),
    minimalPillToggle: document.getElementById("minimalPillToggle"),
    // Preview Modal
    previewModal: document.getElementById("previewModal"),
    previewBackdrop: document.getElementById("previewBackdrop"),
    previewTitle: document.getElementById("previewTitle"),
    previewBody: document.getElementById("previewBody"),
    closePreviewBtn: document.getElementById("closePreviewBtn"),
    // Demo Dock & Taskbar
    demoDock: document.getElementById("demoDock"),
    demoCollapseBtn: document.getElementById("demoCollapseBtn"),
    taskbarSkinLabel: document.getElementById("taskbarSkinLabel"),
    taskbarDate: document.getElementById("taskbarDate"),
    taskbarClock: document.getElementById("taskbarClock")
  };

  /* --------------------------------------------------------------------------
     7. Bar Expansion, Sliding Track & Mochi Mascot States
     -------------------------------------------------------------------------- */
  let isExpanded = false;
  let isPinned = false;
  let activeSlide = 0;
  let hoverLeaveTimer = null;
  let thinkingTimer = null;
  let pomoRunning = false;
  let pomoTimerId = null;
  let lastRouteContext = null; // { text, currentClass, itemId, isMath }

  function setExpanded(expand) {
    isExpanded = expand;
    el.mochibar.classList.toggle("is-expanded", expand);
    el.mochibar.setAttribute("aria-expanded", String(expand));
  }

  function setPinned(pin) {
    isPinned = pin;
    el.pinBarBtn.setAttribute("aria-pressed", String(pin));
    if (pin) setExpanded(true);
  }

  function goToSlide(index) {
    activeSlide = Math.max(0, Math.min(4, index));
    el.slidesTrack.style.transform = `translateX(-${activeSlide * 20}%)`;
    el.nusaNavIndicator.style.transform = `translateX(${activeSlide * 100}%)`;
    el.nusaTabs.forEach((tab, idx) => {
      const active = idx === activeSlide;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
    });
  }

  function updateMochiState(temporaryThinking = false) {
    const svgs = document.querySelectorAll(".mochi-svg");
    let stateClass = "state-idle";
    let label = "Idle";

    if (temporaryThinking) {
      stateClass = "state-thinking";
      label = "Thinking";
    } else if (pomoRunning) {
      stateClass = "state-focus";
      label = "Focus";
    } else if (musicPlayer.isPlaying) {
      stateClass = "state-music";
      label = "Listening";
    }

    svgs.forEach((svg) => {
      svg.classList.remove("state-idle", "state-music", "state-focus", "state-thinking");
      svg.classList.add(stateClass);
    });
    el.mochiStateBadge.textContent = label;
  }

  function triggerMochiThinking(durationMs = 850) {
    clearTimeout(thinkingTimer);
    updateMochiState(true);
    thinkingTimer = setTimeout(() => updateMochiState(false), durationMs);
  }

  function triggerMochiSquish(e) {
    if (e) e.stopPropagation();
    const svgs = document.querySelectorAll(".mochi-svg");
    svgs.forEach((svg) => {
      svg.classList.remove("is-squished");
      void svg.offsetWidth; // restart CSS animation cleanly
      svg.classList.add("is-squished");
    });
    const prev = el.mochiStateBadge.textContent;
    el.mochiStateBadge.textContent = "Squish!";
    setTimeout(() => {
      svgs.forEach((svg) => svg.classList.remove("is-squished"));
      if (el.mochiStateBadge.textContent === "Squish!") {
        updateMochiState(false);
      } else {
        el.mochiStateBadge.textContent = prev;
      }
    }, 580);
  }

  el.mochiBtnResting.addEventListener("click", triggerMochiSquish);
  el.mochiBtnExpanded.addEventListener("click", triggerMochiSquish);

  // Hover & click behavior for MochiBar
  el.mochibar.addEventListener("mouseenter", () => {
    clearTimeout(hoverLeaveTimer);
    setExpanded(true);
  });

  el.mochibar.addEventListener("mouseleave", () => {
    clearTimeout(hoverLeaveTimer);
    hoverLeaveTimer = setTimeout(() => {
      const focusedInside = el.mochibar.contains(document.activeElement);
      if (!isPinned && !focusedInside && !el.mochibar.classList.contains("is-dragover")) {
        setExpanded(false);
      }
    }, 260);
  });

  el.barResting.addEventListener("click", (e) => {
    if (e.target.closest(".mochi-btn")) return;
    setPinned(true);
    setExpanded(true);
  });

  el.pinBarBtn.addEventListener("click", () => {
    setPinned(!isPinned);
    if (!isPinned) setExpanded(false);
  });

  // Click outside collapses when not hovered
  document.addEventListener("mousedown", (e) => {
    if (isExpanded && !el.mochibar.contains(e.target) && !e.target.closest(".demo-dock") && !e.target.closest(".preview-modal")) {
      setPinned(false);
      setExpanded(false);
    }
  });

  // Nusa nav tabs click
  el.nusaTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      goToSlide(Number(tab.dataset.slide));
    });
  });

  // Keyboard shortcuts: Ctrl + Space to toggle, Left/Right arrows to slide
  document.addEventListener("keydown", (e) => {
    if (e.ctrlKey && e.code === "Space") {
      e.preventDefault();
      if (isExpanded) {
        setPinned(false);
        setExpanded(false);
      } else {
        setPinned(true);
        setExpanded(true);
        setTimeout(() => el.quickDropInput.focus(), 80);
      }
      return;
    }

    if (e.key === "Escape") {
      if (!el.previewModal.hidden) {
        closePreviewModal();
        return;
      }
      if (isExpanded) {
        setPinned(false);
        setExpanded(false);
      }
      return;
    }

    const activeTag = document.activeElement ? document.activeElement.tagName : "";
    const isTypingField = ["INPUT", "TEXTAREA", "SELECT"].includes(activeTag);
    if (isExpanded && !isTypingField && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      goToSlide(activeSlide + (e.key === "ArrowRight" ? 1 : -1));
    }
  });

  /* --------------------------------------------------------------------------
     8. Clock & Weather Time Helpers
     -------------------------------------------------------------------------- */
  function formatTimeInZone(date, tz, withSeconds = false) {
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit",
        ...(withSeconds ? { second: "2-digit" } : {}),
        hour12: false
      }).format(date);
    } catch (_) {
      return "00:00";
    }
  }

  function getHourInZone(date, tz) {
    try {
      const h = new Intl.DateTimeFormat("en-GB", {
        timeZone: tz,
        hour: "2-digit",
        hour12: false
      }).format(date);
      return Number(h) % 24;
    } catch (_) {
      return date.getHours();
    }
  }

  function getSkyPeriod(hour) {
    if (hour >= 5 && hour < 12) return "morning";
    if (hour >= 12 && hour < 18) return "afternoon";
    return "night";
  }

  function updateClocks() {
    const now = new Date();
    const localHM = formatTimeInZone(now, Intl.DateTimeFormat().resolvedOptions().timeZone);
    const localHMS = formatTimeInZone(now, Intl.DateTimeFormat().resolvedOptions().timeZone, true);
    const dateStr = now.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });

    el.restingTime.textContent = localHM;
    el.expandedClock.textContent = `Hualien · ${formatTimeInZone(now, "Asia/Taipei")}`;
    el.taskbarDate.textContent = dateStr;
    el.taskbarClock.textContent = localHMS;

    // Live-update any rendered World Clock nodes without rebuilding select dropdowns
    document.querySelectorAll("[data-clock-tz]").forEach((node) => {
      const tz = node.dataset.clockTz;
      const timeEl = node.querySelector(".clock-time-val");
      const badgeEl = node.querySelector(".day-night-badge");
      if (timeEl) timeEl.textContent = formatTimeInZone(now, tz);
      if (badgeEl) {
        const hr = getHourInZone(now, tz);
        const isDay = hr >= 6 && hr < 18;
        badgeEl.textContent = isDay ? "☀️" : "🌙";
        badgeEl.title = isDay ? "Daytime" : "Nighttime";
      }
    });
  }

  /* --------------------------------------------------------------------------
     9. Modular '2-Slot' Glanceable Widgets
     -------------------------------------------------------------------------- */
  function formatMMSS(totalSec) {
    const m = Math.floor(totalSec / 60);
    const s = Math.floor(totalSec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function renderWidgetHeader(slotIndex, widgetId) {
    const options = WIDGET_META.map(
      (w) => `<option value="${w.id}" ${w.id === widgetId ? "selected" : ""}>${w.label}</option>`
    ).join("");
    return `
      <div class="widget-header">
        <span class="widget-title">Slot ${slotIndex + 1}</span>
        <select class="widget-swap-select" data-slot="${slotIndex}" aria-label="Swap Slot ${slotIndex + 1} widget">
          ${options}
        </select>
      </div>
    `;
  }

  function renderWorldClockBody() {
    const now = new Date();
    const cards = [0, 1]
      .map((citySlot) => {
        const cityId = state.worldCities[citySlot] || (citySlot === 0 ? "hualien" : "jakarta");
        const city = WORLD_CITIES.find((c) => c.id === cityId) || WORLD_CITIES[citySlot];
        const hr = getHourInZone(now, city.tz);
        const isDay = hr >= 6 && hr < 18;
        const opts = WORLD_CITIES.map(
          (c) => `<option value="${c.id}" ${c.id === city.id ? "selected" : ""}>${c.name}</option>`
        ).join("");
        return `
          <div class="clock-city-card" data-clock-tz="${city.tz}">
            <div class="clock-city-top">
              <select class="clock-city-select" data-city-slot="${citySlot}" aria-label="Select city ${citySlot + 1}">
                ${opts}
              </select>
              <span class="day-night-badge" title="${isDay ? "Daytime" : "Nighttime"}">${isDay ? "☀️" : "🌙"}</span>
            </div>
            <div class="clock-time-val">${formatTimeInZone(now, city.tz)}</div>
            <div class="clock-tz-label">${city.code}</div>
          </div>
        `;
      })
      .join("");
    return `<div class="world-clock-grid">${cards}</div>`;
  }

  function renderWeatherBody() {
    const now = new Date();
    const hualienHour = getHourInZone(now, "Asia/Taipei");
    const period = state.skyOverride || getSkyPeriod(hualienHour);
    const meta = {
      morning: { label: "Morning", icon: "🌅", cond: "22°C · Clear" },
      afternoon: { label: "Afternoon", icon: "☀️", cond: "22°C · Clear" },
      night: { label: "Night", icon: "🌙", cond: "22°C · Clear" }
    }[period];

    return `
      <div class="weather-card sky-${period}">
        <div>
          <div class="weather-temp">22°C</div>
          <div class="weather-cond">${meta.cond}</div>
          <div class="weather-loc">Hualien · ${meta.label} Sky</div>
        </div>
        <div class="weather-right">
          <span style="font-size: 26px; line-height: 1;">${meta.icon}</span>
          <button type="button" class="sky-cycle-btn" data-action="cycle-sky" title="Preview Morning / Afternoon / Night sky">
            Sky: ${meta.label} ↻
          </button>
        </div>
      </div>
    `;
  }

  function renderPomodoroBody() {
    const cups = Math.max(0, Math.min(8, state.pomodoro.cups || 0));
    const pips = Array.from({ length: 8 }, (_, idx) => {
      return `<span class="water-pip ${idx < cups ? "is-filled" : ""}"></span>`;
    }).join("");

    return `
      <div class="pomo-hydro-wrap">
        <div class="pomo-box">
          <div class="pomo-timer">${formatMMSS(state.pomodoro.remainingSec)}</div>
          <div class="pomo-actions">
            <button type="button" class="mini-btn ${pomoRunning ? "is-active" : ""}" data-action="pomo-toggle">
              ${pomoRunning ? "Pause" : "Start"}
            </button>
            <button type="button" class="mini-btn" data-action="pomo-reset" title="Reset 25:00">Reset</button>
          </div>
        </div>
        <div class="hydro-box" data-action="water-add" title="Click to add a cup (right-click to reset)">
          <div class="hydro-top">
            <span>💧 Water</span>
            <span>${cups}/8</span>
          </div>
          <div class="hydro-cups">${pips}</div>
        </div>
      </div>
    `;
  }

  function renderCalculatorBody() {
    const keys = [
      ["7", ""], ["8", ""], ["9", ""], ["÷", "key-op"], ["C", "key-clear"],
      ["4", ""], ["5", ""], ["6", ""], ["×", "key-op"], ["⌫", ""],
      ["1", ""], ["2", ""], ["3", ""], ["-", "key-op"], ["(", ""],
      ["0", ""], [".", ""], ["=", "key-eq"], ["+", "key-op"], [")", ""]
    ];
    const buttons = keys
      .map(([k, cls]) => `<button type="button" class="calc-key ${cls}" data-calc-key="${k}">${k}</button>`)
      .join("");

    return `
      <div class="calc-widget" tabindex="0" data-calc-widget="true" aria-label="Mini Calculator (supports keyboard input)">
        <div class="calc-display">
          <span class="calc-expr">${escapeHtml(state.calc.expr || "Ready")}</span>
          <span class="calc-result">${escapeHtml(state.calc.result)}</span>
        </div>
        <div class="calc-keypad">${buttons}</div>
      </div>
    `;
  }

  function renderWidgetSlot(slotIndex) {
    const container = slotIndex === 0 ? el.widgetSlot0 : el.widgetSlot1;
    const widgetId = state.widgets[slotIndex];
    let bodyHtml = "";
    if (widgetId === "world-clock") bodyHtml = renderWorldClockBody();
    else if (widgetId === "weather") bodyHtml = renderWeatherBody();
    else if (widgetId === "pomodoro") bodyHtml = renderPomodoroBody();
    else bodyHtml = renderCalculatorBody();

    container.innerHTML = renderWidgetHeader(slotIndex, widgetId) + bodyHtml;
  }

  function renderAllWidgets() {
    renderWidgetSlot(0);
    renderWidgetSlot(1);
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
        state.calc.result = res !== null ? String(res) : "Error";
      }
    } else {
      if (state.calc.result === "Error") state.calc.expr = "";
      state.calc.expr += key;
      const live = evaluateArithmeticSafe(state.calc.expr);
      if (live !== null) state.calc.result = String(live);
    }
    saveState();
    renderWidgetIfMounted("calculator");
  }

  function renderWidgetIfMounted(widgetId) {
    state.widgets.forEach((id, idx) => {
      if (id === widgetId) renderWidgetSlot(idx);
    });
  }

  function highlightWidgetSlot(slotIndex) {
    const node = slotIndex === 0 ? el.widgetSlot0 : el.widgetSlot1;
    node.classList.add("is-highlighted");
    setTimeout(() => node.classList.remove("is-highlighted"), 1300);
  }

  // Delegated events for both widget slots
  [el.widgetSlot0, el.widgetSlot1].forEach((slotEl) => {
    slotEl.addEventListener("change", (e) => {
      if (e.target.matches(".widget-swap-select")) {
        const idx = Number(e.target.dataset.slot);
        state.widgets[idx] = e.target.value;
        saveState();
        renderAllWidgets();
      } else if (e.target.matches(".clock-city-select")) {
        const cSlot = Number(e.target.dataset.citySlot);
        state.worldCities[cSlot] = e.target.value;
        saveState();
        renderWidgetIfMounted("world-clock");
      }
    });

    slotEl.addEventListener("click", (e) => {
      const actionBtn = e.target.closest("[data-action]");
      if (actionBtn) {
        const action = actionBtn.dataset.action;
        if (action === "cycle-sky") {
          const order = ["morning", "afternoon", "night", null];
          const curIdx = order.indexOf(state.skyOverride);
          state.skyOverride = order[(curIdx + 1) % order.length];
          saveState();
          renderWidgetIfMounted("weather");
        } else if (action === "pomo-toggle") {
          togglePomodoro();
        } else if (action === "pomo-reset") {
          stopPomodoro();
          state.pomodoro.remainingSec = 25 * 60;
          saveState();
          renderWidgetIfMounted("pomodoro");
        } else if (action === "water-add") {
          state.pomodoro.cups = state.pomodoro.cups >= 8 ? 0 : state.pomodoro.cups + 1;
          saveState();
          renderWidgetIfMounted("pomodoro");
        }
        return;
      }

      const calcBtn = e.target.closest("[data-calc-key]");
      if (calcBtn) {
        handleCalcKey(calcBtn.dataset.calcKey);
      }
    });

    slotEl.addEventListener("contextmenu", (e) => {
      if (e.target.closest("[data-action='water-add']")) {
        e.preventDefault();
        state.pomodoro.cups = Math.max(0, (state.pomodoro.cups || 0) - 1);
        saveState();
        renderWidgetIfMounted("pomodoro");
      }
    });

    slotEl.addEventListener("keydown", (e) => {
      const calcWrap = e.target.closest("[data-calc-widget='true']");
      if (!calcWrap) return;
      const map = { "*": "×", "/": "÷", Enter: "=", Escape: "C", c: "C", C: "C", Backspace: "⌫" };
      const key = map[e.key] || ( /^[0-9+\-.=()]$/.test(e.key) ? e.key : null );
      if (key) {
        e.preventDefault();
        e.stopPropagation();
        handleCalcKey(key);
      }
    });
  });

  function togglePomodoro() {
    if (pomoRunning) {
      stopPomodoro();
    } else {
      if (state.pomodoro.remainingSec <= 0) state.pomodoro.remainingSec = 25 * 60;
      pomoRunning = true;
      updateMochiState(false);
      pomoTimerId = setInterval(() => {
        state.pomodoro.remainingSec = Math.max(0, state.pomodoro.remainingSec - 1);
        document.querySelectorAll(".pomo-timer").forEach((node) => {
          node.textContent = formatMMSS(state.pomodoro.remainingSec);
        });
        if (state.pomodoro.remainingSec === 0) {
          stopPomodoro();
        }
        saveState();
      }, 1000);
      renderWidgetIfMounted("pomodoro");
    }
  }

  function stopPomodoro() {
    pomoRunning = false;
    clearInterval(pomoTimerId);
    pomoTimerId = null;
    updateMochiState(false);
    renderWidgetIfMounted("pomodoro");
  }

  /* --------------------------------------------------------------------------
     10. Slide 1: Music & Synced Lyrics
     -------------------------------------------------------------------------- */
  let currentLyricIndex = -1;

  function renderTrackSelector() {
    el.trackSelector.innerHTML = TRACKS.map(
      (t, idx) =>
        `<button type="button" class="track-pill ${idx === state.music.trackIndex ? "is-active" : ""}" data-track="${idx}">${escapeHtml(t.title)}</button>`
    ).join("");
  }

  function renderLyricsForTrack(track) {
    currentLyricIndex = -1;
    el.lyricsList.innerHTML = track.lyrics
      .map(
        ([ts, line], idx) =>
          `<div class="lyric-line" data-lyric-idx="${idx}" data-ts="${ts}">${escapeHtml(line)}</div>`
      )
      .join("");
  }

  function updateSyncedLyrics(currentTime, track) {
    let activeIdx = 0;
    for (let i = 0; i < track.lyrics.length; i++) {
      if (currentTime >= track.lyrics[i][0]) activeIdx = i;
      else break;
    }

    if (activeIdx !== currentLyricIndex) {
      currentLyricIndex = activeIdx;
      const lines = el.lyricsList.querySelectorAll(".lyric-line");
      lines.forEach((lineEl, idx) => {
        lineEl.classList.toggle("is-active", idx === activeIdx);
        lineEl.classList.toggle("is-past", idx < activeIdx);
      });
      const activeNode = lines[activeIdx];
      if (activeNode) {
        const offsetTop = activeNode.offsetTop - el.lyricsViewport.clientHeight / 2 + activeNode.clientHeight / 2;
        el.lyricsViewport.scrollTo({ top: Math.max(0, offsetTop), behavior: "smooth" });
      }
    }

    const activeText = track.lyrics[activeIdx]?.[1] || "";
    if (musicPlayer.isPlaying && activeText) {
      el.restingLyric.textContent = `♪ ${activeText}`;
      el.restingLyric.classList.add("is-visible");
    } else {
      el.restingLyric.classList.remove("is-visible");
    }
  }

  const musicPlayer = new OfflineSynthPlayer(
    (time, track) => {
      el.trackElapsed.textContent = formatMMSS(time);
      el.trackDuration.textContent = formatMMSS(track.duration);
      el.trackProgress.max = track.duration;
      el.trackProgress.value = time;
      updateSyncedLyrics(time, track);
    },
    (playing, track) => {
      el.playPauseBtn.querySelector(".icon-play").hidden = playing;
      el.playPauseBtn.querySelector(".icon-pause").hidden = !playing;
      el.vinylDisc.classList.toggle("is-spinning", playing);
      el.restingEq.classList.toggle("is-playing", playing);
      el.trackTitle.textContent = track.title;
      el.trackArtist.textContent = track.artist;
      updateMochiState(false);
      updateSyncedLyrics(musicPlayer.currentTime, track);
    }
  );

  musicPlayer.trackIndex = state.music.trackIndex || 0;
  musicPlayer.setVolume(state.music.volume ?? 0.65);
  el.volumeSlider.value = musicPlayer.volume;

  function syncMusicUI() {
    const track = TRACKS[musicPlayer.trackIndex];
    el.trackTitle.textContent = track.title;
    el.trackArtist.textContent = track.artist;
    el.trackDuration.textContent = formatMMSS(track.duration);
    el.trackElapsed.textContent = formatMMSS(musicPlayer.currentTime);
    el.trackProgress.max = track.duration;
    el.trackProgress.value = musicPlayer.currentTime;
    renderTrackSelector();
    renderLyricsForTrack(track);
    updateSyncedLyrics(musicPlayer.currentTime, track);
  }

  el.trackSelector.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-track]");
    if (!btn) return;
    const idx = Number(btn.dataset.track);
    state.music.trackIndex = idx;
    saveState();
    musicPlayer.selectTrack(idx, true);
    syncMusicUI();
  });

  el.playPauseBtn.addEventListener("click", () => musicPlayer.toggle());
  el.prevTrackBtn.addEventListener("click", () => {
    const idx = (musicPlayer.trackIndex - 1 + TRACKS.length) % TRACKS.length;
    state.music.trackIndex = idx;
    saveState();
    musicPlayer.selectTrack(idx, true);
    syncMusicUI();
  });
  el.nextTrackBtn.addEventListener("click", () => {
    const idx = (musicPlayer.trackIndex + 1) % TRACKS.length;
    state.music.trackIndex = idx;
    saveState();
    musicPlayer.selectTrack(idx, true);
    syncMusicUI();
  });
  el.trackProgress.addEventListener("input", (e) => {
    musicPlayer.seek(Number(e.target.value));
  });
  el.volumeSlider.addEventListener("input", (e) => {
    const v = Number(e.target.value);
    state.music.volume = v;
    musicPlayer.setVolume(v);
    saveState();
  });
  el.lyricsList.addEventListener("click", (e) => {
    const line = e.target.closest("[data-ts]");
    if (!line) return;
    musicPlayer.seek(Number(line.dataset.ts));
    if (!musicPlayer.isPlaying) musicPlayer.play();
  });

  /* --------------------------------------------------------------------------
     11. Slide 2: To-Do List
     -------------------------------------------------------------------------- */
  function addTodo(text) {
    const clean = text.trim();
    if (!clean) return null;
    const item = { id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: clean, done: false };
    state.todos.unshift(item);
    saveState();
    renderTodos();
    return item.id;
  }

  function renderTodos() {
    const activeCount = state.todos.filter((t) => !t.done).length;
    const doneCount = state.todos.length - activeCount;
    el.todoSummary.textContent = `${activeCount} active · ${doneCount} completed`;
    el.navTodoBadge.textContent = String(activeCount);
    el.restingTodoCount.querySelector("span").textContent = String(activeCount);

    if (state.todos.length === 0) {
      el.todoList.innerHTML = `<li class="empty-state">No tasks yet. Add one above or via AI Quick-Drop!</li>`;
      return;
    }

    el.todoList.innerHTML = state.todos
      .map(
        (t) => `
        <li class="list-item ${t.done ? "is-done" : ""}" data-id="${t.id}">
          <label class="todo-check-label">
            <input type="checkbox" ${t.done ? "checked" : ""} />
            <span class="todo-text">${escapeHtml(t.text)}</span>
          </label>
          <div class="item-actions">
            <button type="button" class="chip-btn is-danger" data-action="delete-todo">Delete</button>
          </div>
        </li>
      `
      )
      .join("");
  }

  el.todoForm.addEventListener("submit", (e) => {
    e.preventDefault();
    addTodo(el.todoInput.value);
    el.todoInput.value = "";
  });

  el.todoList.addEventListener("change", (e) => {
    if (e.target.type !== "checkbox") return;
    const id = e.target.closest("[data-id]").dataset.id;
    const item = state.todos.find((t) => t.id === id);
    if (item) {
      item.done = e.target.checked;
      saveState();
      renderTodos();
    }
  });

  el.todoList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action='delete-todo']");
    if (!btn) return;
    const id = btn.closest("[data-id]").dataset.id;
    state.todos = state.todos.filter((t) => t.id !== id);
    saveState();
    renderTodos();
  });

  el.clearDoneTodosBtn.addEventListener("click", () => {
    state.todos = state.todos.filter((t) => !t.done);
    saveState();
    renderTodos();
  });

  /* --------------------------------------------------------------------------
     12. Slide 3: File Shelf (Real File Drops + URLs)
     -------------------------------------------------------------------------- */
  function formatBytes(bytes) {
    if (bytes === null || bytes === undefined) return "URL Resource";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  function detectBadge(name, mime = "") {
    const ext = (name.split(".").pop() || "").toUpperCase();
    if (/^https?:\/\//i.test(name)) {
      const cleanPath = name.split("?")[0];
      const urlExt = cleanPath.includes(".") ? cleanPath.split(".").pop().toUpperCase() : "LINK";
      return urlExt.length <= 5 ? urlExt : "LINK";
    }
    if (mime.startsWith("image/")) return ext || "IMG";
    return ext && ext.length <= 5 ? ext : "FILE";
  }

  function addUrlToShelf(urlOrText) {
    const clean = urlOrText.trim();
    if (!clean) return null;
    const name = clean.split("/").pop().split("?")[0] || clean;
    const item = {
      id: `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      url: /^https?:\/\//i.test(clean) ? clean : null,
      rawText: clean,
      size: null,
      badge: detectBadge(clean),
      addedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    };
    state.shelf.unshift(item);
    saveState();
    renderShelf();
    return item.id;
  }

  function addLocalFilesToShelf(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    files.forEach((file) => {
      const id = `s-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const objUrl = URL.createObjectURL(file);
      runtimeFileUrls.set(id, objUrl);

      const item = {
        id,
        name: file.name,
        size: file.size,
        mime: file.type || "application/octet-stream",
        badge: detectBadge(file.name, file.type),
        addedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      };

      // Persist small text or image previews if under ~120 KB
      if (file.size <= 120 * 1024) {
        if (file.type.startsWith("image/")) {
          const reader = new FileReader();
          reader.onload = () => {
            item.dataUrl = reader.result;
            saveState();
          };
          reader.readAsDataURL(file);
        } else if (file.type.startsWith("text/") || /\.(txt|md|json|js|css|html|csv|py)$/i.test(file.name)) {
          const reader = new FileReader();
          reader.onload = () => {
            item.textPreview = String(reader.result).slice(0, 6000);
            saveState();
          };
          reader.readAsText(file);
        }
      }

      state.shelf.unshift(item);
    });

    saveState();
    renderShelf();
  }

  function renderShelf() {
    el.navShelfBadge.textContent = String(state.shelf.length);
    el.restingShelfCount.querySelector("span").textContent = String(state.shelf.length);

    if (state.shelf.length === 0) {
      el.shelfList.innerHTML = `<div class="empty-state">Shelf is empty. Drop files onto MochiBar or paste a URL above.</div>`;
      return;
    }

    el.shelfList.innerHTML = state.shelf
      .map(
        (f) => `
        <div class="list-item" data-id="${f.id}">
          <span class="type-badge">${escapeHtml(f.badge)}</span>
          <div class="file-meta">
            <span class="file-name" title="${escapeHtml(f.url || f.name)}">${escapeHtml(f.name)}</span>
            <span class="file-sub">${formatBytes(f.size)} · ${escapeHtml(f.addedAt)}</span>
          </div>
          <div class="item-actions">
            <button type="button" class="chip-btn" data-action="preview-file">Preview</button>
            <button type="button" class="chip-btn" data-action="download-file">Save</button>
            <button type="button" class="chip-btn is-danger" data-action="remove-file">✕</button>
          </div>
        </div>
      `
      )
      .join("");
  }

  function openPreviewModal(item) {
    el.previewTitle.textContent = item.name;
    const liveUrl = runtimeFileUrls.get(item.id) || item.dataUrl;

    if (item.url) {
      el.previewBody.innerHTML = `
        <p style="margin-bottom: 10px;">Stored URL / Reference:</p>
        <pre>${escapeHtml(item.url)}</pre>
        <p style="margin-top: 10px;"><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" style="color: var(--accent-strong);">Open resource in new tab ↗</a></p>
      `;
    } else if (liveUrl && (item.mime || "").startsWith("image/")) {
      el.previewBody.innerHTML = `<img src="${liveUrl}" alt="${escapeHtml(item.name)}" />`;
    } else if (item.textPreview) {
      el.previewBody.innerHTML = `<pre>${escapeHtml(item.textPreview)}</pre>`;
    } else if (liveUrl) {
      el.previewBody.innerHTML = `<p>Binary file ready in session (${formatBytes(item.size)}, ${escapeHtml(item.mime || "file")}). Use <strong>Save</strong> to download a copy.</p>`;
    } else {
      el.previewBody.innerHTML = `<pre>${escapeHtml(item.rawText || item.name)}</pre>`;
    }
    el.previewModal.hidden = false;
  }

  function closePreviewModal() {
    el.previewModal.hidden = true;
  }

  el.closePreviewBtn.addEventListener("click", closePreviewModal);
  el.previewBackdrop.addEventListener("click", closePreviewModal);

  el.shelfBrowseBtn.addEventListener("click", () => el.shelfFileInput.click());
  el.shelfFileInput.addEventListener("change", (e) => {
    addLocalFilesToShelf(e.target.files);
    e.target.value = "";
  });

  el.clearShelfBtn.addEventListener("click", () => {
    runtimeFileUrls.forEach((u) => URL.revokeObjectURL(u));
    runtimeFileUrls.clear();
    state.shelf = [];
    saveState();
    renderShelf();
  });

  el.shelfList.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const id = btn.closest("[data-id]").dataset.id;
    const item = state.shelf.find((f) => f.id === id);
    if (!item) return;

    const action = btn.dataset.action;
    if (action === "remove-file") {
      if (runtimeFileUrls.has(id)) {
        URL.revokeObjectURL(runtimeFileUrls.get(id));
        runtimeFileUrls.delete(id);
      }
      state.shelf = state.shelf.filter((f) => f.id !== id);
      saveState();
      renderShelf();
    } else if (action === "preview-file") {
      openPreviewModal(item);
    } else if (action === "download-file") {
      const href = runtimeFileUrls.get(id) || item.dataUrl;
      if (href) {
        const a = document.createElement("a");
        a.href = href;
        a.download = item.name;
        a.click();
      } else if (item.url) {
        window.open(item.url, "_blank", "noopener,noreferrer");
      } else {
        const blob = new Blob([item.rawText || item.name], { type: "text/plain" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${item.name}.txt`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    }
  });

  // Drag & Drop onto MochiBar OR Shelf Dropzone
  let dragDepth = 0;
  el.mochibar.addEventListener("dragenter", (e) => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes("Files")) return;
    e.preventDefault();
    dragDepth++;
    el.mochibar.classList.add("is-dragover");
    setExpanded(true);
  });
  el.mochibar.addEventListener("dragover", (e) => {
    if (!e.dataTransfer || !Array.from(e.dataTransfer.types).includes("Files")) return;
    e.preventDefault();
  });
  el.mochibar.addEventListener("dragleave", () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) el.mochibar.classList.remove("is-dragover");
  });
  el.mochibar.addEventListener("drop", (e) => {
    e.preventDefault();
    dragDepth = 0;
    el.mochibar.classList.remove("is-dragover");
    el.shelfDropzone.classList.remove("is-dragover");
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      triggerMochiThinking(650);
      addLocalFilesToShelf(e.dataTransfer.files);
      setPinned(true);
      setExpanded(true);
      goToSlide(2);
      showToast("Mochi AI → File Shelf · 100%", `${e.dataTransfer.files.length} file(s) dropped`, "SHELF", null, false);
    }
  });

  el.shelfDropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    el.shelfDropzone.classList.add("is-dragover");
  });
  el.shelfDropzone.addEventListener("dragleave", () => {
    el.shelfDropzone.classList.remove("is-dragover");
  });

  /* --------------------------------------------------------------------------
     13. Slide 4: Clipboard History
     -------------------------------------------------------------------------- */
  function addClip(text) {
    const clean = text.trim();
    if (!clean) return null;
    const item = {
      id: `c-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text: clean,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
      pinned: false
    };
    state.clipboard.unshift(item);
    saveState();
    renderClipboard();
    return item.id;
  }

  function sortClipboard() {
    state.clipboard.sort((a, b) => Number(b.pinned) - Number(a.pinned));
  }

  function renderClipboard() {
    sortClipboard();
    el.navClipBadge.textContent = String(state.clipboard.length);

    if (state.clipboard.length === 0) {
      el.clipList.innerHTML = `<div class="empty-state">Clipboard history is empty. Paste or save code snippets here.</div>`;
      return;
    }

    el.clipList.innerHTML = state.clipboard
      .map(
        (c) => `
        <div class="list-item" data-id="${c.id}">
          <div class="clip-meta">
            <span class="clip-text" title="${escapeHtml(c.text)}">${escapeHtml(c.text)}</span>
            <span class="clip-time">${escapeHtml(c.time)}</span>
          </div>
          <div class="item-actions">
            <button type="button" class="chip-btn" data-action="copy-clip">Copy</button>
            <button type="button" class="chip-btn ${c.pinned ? "is-pinned" : ""}" data-action="pin-clip">${c.pinned ? "Pinned" : "Pin"}</button>
            <button type="button" class="chip-btn is-danger" data-action="del-clip">✕</button>
          </div>
        </div>
      `
      )
      .join("");
  }

  el.clipForm.addEventListener("submit", (e) => {
    e.preventDefault();
    addClip(el.clipInput.value);
    el.clipInput.value = "";
  });

  el.clearClipsBtn.addEventListener("click", () => {
    state.clipboard = state.clipboard.filter((c) => c.pinned);
    saveState();
    renderClipboard();
  });

  el.clipList.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action]");
    if (!btn) return;
    const id = btn.closest("[data-id]").dataset.id;
    const item = state.clipboard.find((c) => c.id === id);
    if (!item) return;

    const action = btn.dataset.action;
    if (action === "copy-clip") {
      try {
        await navigator.clipboard.writeText(item.text);
      } catch (_) {
        const ta = document.createElement("textarea");
        ta.value = item.text;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      const prev = btn.textContent;
      btn.textContent = "Copied!";
      setTimeout(() => (btn.textContent = prev), 1000);
    } else if (action === "pin-clip") {
      item.pinned = !item.pinned;
      saveState();
      renderClipboard();
    } else if (action === "del-clip") {
      state.clipboard = state.clipboard.filter((c) => c.id !== id);
      saveState();
      renderClipboard();
    }
  });

  // Log copy events inside the simulated desktop
  document.addEventListener("copy", () => {
    const sel = window.getSelection()?.toString().trim();
    if (sel && (!state.clipboard[0] || state.clipboard[0].text !== sel)) {
      addClip(sel);
    }
  });

  /* --------------------------------------------------------------------------
     14. Slide 5: Appearance Studio
     -------------------------------------------------------------------------- */
  function applyAppearance() {
    const a = state.appearance;
    el.html.setAttribute("data-shape", a.shape);
    el.html.setAttribute("data-skin", a.skin);
    el.html.style.setProperty("--bar-resting-width", `${a.restingWidth}px`);
    el.html.style.setProperty("--bar-blur", `${a.blur}px`);
    el.mochibar.classList.toggle("is-minimal", Boolean(a.minimalPill));

    el.widthSlider.value = a.restingWidth;
    el.widthVal.textContent = `${a.restingWidth}px`;
    el.blurSlider.value = a.blur;
    el.blurVal.textContent = `${a.blur}px`;
    el.minimalPillToggle.checked = Boolean(a.minimalPill);
    el.taskbarSkinLabel.textContent = SKIN_LABELS[a.skin] || a.skin;

    el.shapeControl.querySelectorAll(".seg-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.shape === a.shape);
    });
    el.skinControl.querySelectorAll(".skin-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.skin === a.skin);
    });
  }

  el.shapeControl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-shape]");
    if (!btn) return;
    state.appearance.shape = btn.dataset.shape;
    saveState();
    applyAppearance();
  });

  el.skinControl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-skin]");
    if (!btn) return;
    state.appearance.skin = btn.dataset.skin;
    saveState();
    applyAppearance();
  });

  el.widthSlider.addEventListener("input", (e) => {
    state.appearance.restingWidth = Number(e.target.value);
    saveState();
    applyAppearance();
  });

  el.blurSlider.addEventListener("input", (e) => {
    state.appearance.blur = Number(e.target.value);
    saveState();
    applyAppearance();
  });

  el.minimalPillToggle.addEventListener("change", (e) => {
    state.appearance.minimalPill = e.target.checked;
    saveState();
    applyAppearance();
  });

  /* --------------------------------------------------------------------------
     15. AI Smart Router Execution, Math Inspector & Correction Chips
     -------------------------------------------------------------------------- */
  const CLASS_META = {
    TODO: { label: "To-Do", slide: 1 },
    MUSIC: { label: "Music", slide: 0 },
    SHELF: { label: "File Shelf", slide: 2 },
    CLIPBOARD: { label: "Clipboard", slide: 3 }
  };

  function showToast(badgeText, detailText, activeClass, rawText, showCorrections = true) {
    el.aiToastBadge.textContent = badgeText;
    el.aiToastDetail.textContent = detailText;
    el.aiToastBar.hidden = false;
    el.aiCorrectionChips.hidden = !showCorrections;
    el.aiCorrectionChips.querySelectorAll(".corr-chip").forEach((chip) => {
      chip.classList.toggle("is-selected", chip.dataset.class === activeClass);
    });
  }

  function renderAIMathDrawer(result) {
    if (!result) return;
    el.aiMathTokens.textContent = `Tokens (${result.tokens.length}): [${result.tokens.slice(0, 8).join(", ")}${result.tokens.length > 8 ? ", …" : ""}]`;
    el.aiProbGrid.innerHTML = NB_CLASSES.map((cls) => {
      const pct = (result.probs[cls] * 100).toFixed(1);
      return `
        <div class="prob-row">
          <div class="prob-row-top">
            <span>${CLASS_META[cls].label} (${cls})</span>
            <strong>${pct}%</strong>
          </div>
          <div class="prob-track">
            <div class="prob-fill" style="width: ${pct}%"></div>
          </div>
        </div>
      `;
    }).join("");
  }

  function dispatchToClass(cls, text) {
    if (cls === "TODO") {
      const id = addTodo(text);
      goToSlide(1);
      return id;
    }
    if (cls === "MUSIC") {
      const lower = text.toLowerCase();
      let idx = musicPlayer.trackIndex;
      if (lower.includes("matcha") || lower.includes("lofi")) idx = 0;
      else if (lower.includes("synth") || lower.includes("focus")) idx = 1;
      else if (lower.includes("rain") || lower.includes("midnight")) idx = 2;
      state.music.trackIndex = idx;
      saveState();
      musicPlayer.selectTrack(idx, true);
      syncMusicUI();
      goToSlide(0);
      return null;
    }
    if (cls === "SHELF") {
      const id = addUrlToShelf(text);
      goToSlide(2);
      return id;
    }
    const id = addClip(text);
    goToSlide(3);
    return id;
  }

  function removeItemFromClass(cls, itemId) {
    if (!itemId) return;
    if (cls === "TODO") {
      state.todos = state.todos.filter((t) => t.id !== itemId);
      renderTodos();
    } else if (cls === "SHELF") {
      state.shelf = state.shelf.filter((f) => f.id !== itemId);
      renderShelf();
    } else if (cls === "CLIPBOARD") {
      state.clipboard = state.clipboard.filter((c) => c.id !== itemId);
      renderClipboard();
    }
    saveState();
  }

  function routeQuickDrop(rawInput) {
    const text = rawInput.trim();
    if (!text) return;

    setPinned(true);
    setExpanded(true);
    triggerMochiThinking(800);

    // Check arithmetic regex first -> auto-evaluate in Mini Calculator widget
    if (isArithmeticExpression(text)) {
      const cleanExpr = text.replace(/=$/, "").trim();
      const val = evaluateArithmeticSafe(cleanExpr);
      state.calc.expr = cleanExpr;
      state.calc.result = String(val);

      let calcSlot = state.widgets.indexOf("calculator");
      if (calcSlot === -1) {
        state.widgets[1] = "calculator";
        calcSlot = 1;
      }
      saveState();
      renderAllWidgets();
      highlightWidgetSlot(calcSlot);
      showToast(`Mochi AI → Calculator · = ${val}`, cleanExpr, null, text, false);
      return;
    }

    // Run Multinomial Naive Bayes classification
    const res = classifier.classify(text);
    renderAIMathDrawer(res);
    const itemId = dispatchToClass(res.bestClass, text);
    lastRouteContext = { text, currentClass: res.bestClass, itemId };

    const pct = (res.confidence * 100).toFixed(1);
    showToast(`Mochi AI → ${CLASS_META[res.bestClass].label} · ${pct}%`, text, res.bestClass, text, true);
  }

  el.quickDropForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = el.quickDropInput.value;
    if (!val.trim()) return;
    routeQuickDrop(val);
    el.quickDropInput.value = "";
  });

  el.aiMathToggle.addEventListener("click", () => {
    const nextOpen = el.aiMathDrawer.hidden;
    el.aiMathDrawer.hidden = !nextOpen;
    el.aiMathToggle.setAttribute("aria-pressed", String(nextOpen));
    if (nextOpen && !el.aiProbGrid.innerHTML.trim()) {
      const preview = classifier.classify(el.quickDropInput.value || "Play chill matcha lofi beats");
      renderAIMathDrawer(preview);
    }
  });

  // Live correction chips -> move item + retrain Naive Bayes in localStorage
  el.aiCorrectionChips.addEventListener("click", (e) => {
    const chip = e.target.closest(".corr-chip");
    if (!chip || !lastRouteContext) return;
    const targetClass = chip.dataset.class;
    if (targetClass === lastRouteContext.currentClass) return;

    removeItemFromClass(lastRouteContext.currentClass, lastRouteContext.itemId);
    const newItemId = dispatchToClass(targetClass, lastRouteContext.text);

    // Live retrain & persist
    state.nbRetrainLog.push({ text: lastRouteContext.text, cls: targetClass });
    saveState();
    classifier.train(lastRouteContext.text, targetClass);

    const updatedRes = classifier.classify(lastRouteContext.text);
    renderAIMathDrawer(updatedRes);
    lastRouteContext = { text: lastRouteContext.text, currentClass: targetClass, itemId: newItemId };

    const pct = (updatedRes.probs[targetClass] * 100).toFixed(1);
    showToast(
      `Retrained → ${CLASS_META[targetClass].label} · ${pct}%`,
      `Learned: "${lastRouteContext.text}"`,
      targetClass,
      lastRouteContext.text,
      true
    );
  });

  /* --------------------------------------------------------------------------
     16. Live Presentation Demo Dock
     -------------------------------------------------------------------------- */
  el.demoCollapseBtn.addEventListener("click", () => {
    const collapsed = el.demoDock.classList.toggle("is-collapsed");
    el.demoCollapseBtn.setAttribute("aria-expanded", String(!collapsed));
  });

  el.demoDock.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-preset]");
    if (!btn) return;
    const presetText = btn.dataset.preset;
    el.quickDropInput.value = presetText;
    routeQuickDrop(presetText);
  });

  /* --------------------------------------------------------------------------
     17. Utility & Boot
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
    applyAppearance();
    renderAllWidgets();
    syncMusicUI();
    renderTodos();
    renderShelf();
    renderClipboard();
    goToSlide(0);
    updateMochiState(false);
    updateClocks();
    setInterval(updateClocks, 1000);
  }

  boot();
})();
