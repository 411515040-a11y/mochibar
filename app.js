/* ==========================================================================
   MochiBar — Living Dynamic Island Engine
   ========================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "mochibar_state_v5";

  const SLIDE_NAMES = ["Widgets", "Music", "TodoList", "Shelf", "Clipboard"];

  const TRACKS = [
    {
      title: "Matcha Lo-Fi",
      artist: "Shoufeng Rain · 72 BPM",
      accent: "rgba(48, 209, 88, 0.28)",
      cover: "linear-gradient(135deg, #134e4a, #064e3b)",
      duration: 48,
      chords: [
        [261.63, 329.63, 392.0, 493.88],
        [220.0, 261.63, 329.63, 392.0],
        [174.61, 220.0, 261.63, 349.23],
        [196.0, 246.94, 293.66, 392.0],
      ],
      lyrics: [
        { t: 0, text: "Soft rain taps against the library glass..." },
        { t: 8, text: "Warm matcha steam curls beside the notes" },
        { t: 16, text: "One small step, one clean line of code" },
        { t: 24, text: "Hualien mountains drift into evening mist" },
        { t: 32, text: "Breathe slow — steady focus wins the night" },
        { t: 40, text: "Looping calm until the work is done" },
      ],
    },
    {
      title: "Midnight Campus",
      artist: "Rhodes Drift · 80 BPM",
      accent: "rgba(139, 92, 246, 0.3)",
      cover: "linear-gradient(135deg, #312e81, #1e1b4b)",
      duration: 48,
      chords: [
        [293.66, 349.23, 440.0, 523.25],
        [246.94, 293.66, 369.99, 440.0],
        [220.0, 261.63, 329.63, 415.3],
        [196.0, 246.94, 329.63, 392.0],
      ],
      lyrics: [
        { t: 0, text: "Streetlights hum along the quiet bike path" },
        { t: 9, text: "Epsilon and delta falling into place" },
        { t: 18, text: "Two cities connected across one timezone" },
        { t: 28, text: "Keep building — quiet progress compounds" },
        { t: 38, text: "Stars clear above the Pacific coast" },
      ],
    },
    {
      title: "Pacific Breeze",
      artist: "Warm Pad · 66 BPM",
      accent: "rgba(56, 189, 248, 0.28)",
      cover: "linear-gradient(135deg, #0c4a6e, #164e63)",
      duration: 48,
      chords: [
        [246.94, 311.13, 369.99, 466.16],
        [207.65, 246.94, 311.13, 369.99],
        [164.81, 207.65, 246.94, 329.63],
        [185.0, 233.08, 277.18, 369.99],
      ],
      lyrics: [
        { t: 0, text: "Morning light over Hualien bay" },
        { t: 10, text: "Clear mind, clean desk, fresh start" },
        { t: 20, text: "Steady rhythm carries through the afternoon" },
        { t: 32, text: "Every detail tuned to feel effortless" },
      ],
    },
  ];

  const WIDGET_CATALOG = [
    { id: "clock", name: "Dual-City Clock", desc: "Hualien (UTC+8) & Jakarta (UTC+7)" },
    { id: "weather", name: "Hualien Weather", desc: "Shoufeng local temperature & sky" },
    { id: "pomodoro", name: "Focus & Hydration", desc: "25m Pomodoro ring & water cups" },
    { id: "calculator", name: "Mini Calculator", desc: "Tactile keypad & keyboard math" },
  ];

  const defaultState = {
    activeSlide: 0,
    pinned: false,
    showMochi: true,
    minimalNotch: false,
    autoCollapseOnDrop: true,
    skin: "black-sesame",
    scale: 1,
    activeWidgets: ["clock", "pomodoro"],
    waterCups: 4,
    todos: [
      { id: "t1", text: "Record Mandarin self-intro video (Dec 12)", done: false },
      { id: "t2", text: "Polish MochiBar live demo", done: true },
      { id: "t3", text: "Review Calculus ε-δ practice set", done: false },
    ],
    shelf: [
      {
        id: "s1",
        name: "ai_lecture_notes.pdf",
        type: "URL",
        url: "https://ndhu.edu.tw",
        content: "Reference link: https://ndhu.edu.tw",
      },
    ],
    clips: [
      { id: "c1", text: "uv sync && uv run main.py" },
      { id: "c2", text: "git status -sb" },
    ],
  };

  let state = loadState();
  let isHoveringNotch = false;
  let hoverTimer = null;
  let collapseTimer = null;
  let toastTimer = null;
  let wheelLock = false;
  let editTodoMode = false;
  let calcExpr = "0";
  let lyricsOpen = false;

  // Pomodoro runtime
  let pomoSeconds = 25 * 60;
  let pomoRunning = false;
  let pomoSession = 1;
  let pomoInterval = null;

  // Web Audio runtime
  let audioCtx = null;
  let masterGain = null;
  let isPlaying = false;
  let trackIndex = 0;
  let trackElapsed = 0;
  let audioTick = null;
  let chordStep = 0;

  // DOM Cache
  const $ = (id) => document.getElementById(id);
  const mochibar = $("mochibar");
  const slidesTrack = $("slidesTrack");
  const viewTitle = $("viewTitle");
  const statusToast = $("statusToast");
  const mochiFace = $("mochiFace");
  const mochiEyeL = $("mochiEyeL");
  const mochiEyeR = $("mochiEyeR");

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) return structuredClone(defaultState);
      return {
        ...structuredClone(defaultState),
        ...saved,
        activeWidgets: Array.isArray(saved.activeWidgets) && saved.activeWidgets.length === 2
          ? saved.activeWidgets
          : ["clock", "pomodoro"],
      };
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }

  /* ========================================================================
     1. Living Mochi Animations & Telemetry (Clock + Battery)
     ======================================================================== */

  function startMochiLife() {
    // Natural randomized blinking
    const scheduleBlink = () => {
      const delay = 2600 + Math.random() * 3400;
      setTimeout(() => {
        if (mochiFace && !mochibar.classList.contains("is-expanded")) {
          mochiFace.classList.add("is-blinking");
          setTimeout(() => mochiFace.classList.remove("is-blinking"), 140);
        }
        scheduleBlink();
      }, delay);
    };
    scheduleBlink();

    // Subtle cursor-following eye glance
    document.addEventListener("mousemove", (e) => {
      if (mochibar.classList.contains("is-expanded") || !mochiEyeL || !mochiEyeR) return;
      const rect = mochibar.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.25;
      const cy = rect.top + rect.height * 0.5;
      const dx = Math.max(-2.2, Math.min(2.2, (e.clientX - cx) / 140));
      const dy = Math.max(-1.4, Math.min(1.4, (e.clientY - cy) / 140));
      mochiEyeL.style.transform = `translate(${dx}px, ${dy}px)`;
      mochiEyeR.style.transform = `translate(${dx}px, ${dy}px)`;
    });

    mochiFace.addEventListener("click", (e) => {
      e.stopPropagation();
      mochiFace.classList.remove("is-poked");
      void mochiFace.offsetWidth;
      mochiFace.classList.add("is-poked", "is-happy");
      setTimeout(() => mochiFace.classList.remove("is-happy"), 900);
    });
  }

  function updateClocks() {
    const now = new Date();
    const hualienTime = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Taipei",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(now);

    const dateStr = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Taipei",
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(now);

    $("restingClock").textContent = hualienTime;
    $("headerDateTime").textContent = `${dateStr} · ${hualienTime}`;

    // Update Dual-City Clock widget if mounted
    const hwEl = document.getElementById("wcHualienTime");
    const jkEl = document.getElementById("wcJakartaTime");
    if (hwEl && jkEl) {
      hwEl.textContent = hualienTime;
      jkEl.textContent = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Jakarta",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(now);
    }
  }

  function initBattery() {
    const applyBattery = (level, charging) => {
      const pct = Math.round(level * 100);
      const color = charging ? "#30d158" : pct <= 20 ? "#ff453a" : "#30d158";
      ["restingBattery", "expandedBattery"].forEach((id) => {
        const el = $(id);
        if (!el) return;
        el.style.setProperty("--bat-pct", `${pct}%`);
        el.style.setProperty("--bat-color", color);
        el.classList.toggle("is-charging", Boolean(charging));
        el.title = `Battery: ${pct}%${charging ? " (Charging)" : ""}`;
      });
    };

    if ("getBattery" in navigator) {
      navigator.getBattery().then((bat) => {
        const sync = () => applyBattery(bat.level, bat.charging);
        sync();
        bat.addEventListener("levelchange", sync);
        bat.addEventListener("chargingchange", sync);
      }).catch(() => applyBattery(0.86, true));
    } else {
      applyBattery(0.86, true);
    }
  }

  /* ========================================================================
     2. Notch Expansion, Hover-Intent, Wheel Gestures & Spotlight
     ======================================================================== */

  function setExpanded(expanded) {
    mochibar.classList.toggle("is-expanded", expanded);
    mochibar.setAttribute("aria-expanded", String(expanded));
    if (!expanded) {
      mochibar.classList.remove("has-spotlight");
      $("spotlightToggleBtn").setAttribute("aria-expanded", "false");
    }
  }

  function peekExpand(ms = 2400) {
    setExpanded(true);
    clearTimeout(collapseTimer);
    if (!state.pinned && !isHoveringNotch && state.autoCollapseOnDrop) {
      collapseTimer = setTimeout(() => {
        if (!isHoveringNotch && !state.pinned) setExpanded(false);
      }, ms);
    }
  }

  function showToast(msg) {
    statusToast.textContent = msg;
    statusToast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => statusToast.classList.remove("is-visible"), 2200);
  }

  function goToSlide(index) {
    const total = SLIDE_NAMES.length;
    state.activeSlide = ((index % total) + total) % total;
    slidesTrack.style.transform = `translateX(-${state.activeSlide * 100}%)`;
    viewTitle.textContent = SLIDE_NAMES[state.activeSlide];

    document.querySelectorAll(".c-dot").forEach((dot, i) => {
      dot.classList.toggle("is-active", i === state.activeSlide);
    });
    document.querySelectorAll(".dock-item[data-slide]").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.dataset.slide) === state.activeSlide);
    });
    saveState();
  }

  function toggleSpotlight(forceState) {
    const next = typeof forceState === "boolean"
      ? forceState
      : !mochibar.classList.contains("has-spotlight");
    mochibar.classList.toggle("has-spotlight", next);
    $("spotlightToggleBtn").setAttribute("aria-expanded", String(next));
    if (next) {
      setExpanded(true);
      setTimeout(() => $("spotlightInput").focus(), 60);
    }
  }

  function routeSmartInput(raw) {
    const text = raw.trim();
    if (!text) return;

    // 1. Math expression check
    if (/^[0-9+\-*/().%\s^]+$/.test(text) && /[+\-*/%^]/.test(text)) {
      const result = evaluateMath(text);
      if (result !== null) {
        calcExpr = String(result);
        if (!state.activeWidgets.includes("calculator")) {
          state.activeWidgets[1] = "calculator";
        }
        renderWidgets();
        goToSlide(0);
        peekExpand(2800);
        showToast(`= ${result}`);
        return;
      }
    }

    // 2. Music command check
    if (/^(play|music|lofi|song|pause|stop)\b/i.test(text)) {
      if (/lofi|matcha/i.test(text)) selectTrack(0);
      else if (/midnight|campus/i.test(text)) selectTrack(1);
      else if (/pacific|breeze/i.test(text)) selectTrack(2);
      if (!isPlaying) togglePlayback(true);
      goToSlide(1);
      peekExpand(2600);
      showToast("Playing");
      return;
    }

    // 3. URL -> File Shelf
    if (/^https?:\/\/\S+/i.test(text)) {
      const cleanName = text.split("/").filter(Boolean).pop() || "Saved Link";
      state.shelf.unshift({
        id: `s_${Date.now()}`,
        name: cleanName.slice(0, 36),
        type: "URL",
        url: text,
        content: text,
      });
      saveState();
      renderShelf();
      goToSlide(3);
      peekExpand(2600);
      showToast("Saved to Shelf");
      return;
    }

    // 4. Code / command snippet -> Clipboard
    if (/[;{}()=>]|^(git|uv|npm|python|ssh|cd|mkdir)\b/i.test(text)) {
      state.clips.unshift({ id: `c_${Date.now()}`, text });
      saveState();
      renderClipboard();
      goToSlide(4);
      peekExpand(2600);
      showToast("Saved to Clipboard");
      return;
    }

    // 5. Default -> TodoList
    state.todos.unshift({ id: `t_${Date.now()}`, text, done: false });
    saveState();
    renderTodos();
    goToSlide(2);
    peekExpand(2600);
    showToast("Added to TodoList");
  }

  /* ========================================================================
     3. Modular 2-Slot Widgets (Dual-City Clock, Weather, Pomodoro, Calc)
     ======================================================================== */

  function evaluateMath(expr) {
    try {
      const sanitized = expr
        .replace(/×/g, "*")
        .replace(/÷/g, "/")
        .replace(/\^/g, "**")
        .trim();
      if (!sanitized || !/^[0-9+\-*/().%\s]+$/.test(sanitized)) return null;
      // Recursive-descent safe arithmetic evaluator (no eval / Function)
      const tokens = sanitized.match(/\d+\.?\d*|\.\d+|[+\-*/()%]/g);
      if (!tokens) return null;
      let pos = 0;

      const parseExpr = () => {
        let val = parseTerm();
        while (tokens[pos] === "+" || tokens[pos] === "-") {
          const op = tokens[pos++];
          const right = parseTerm();
          val = op === "+" ? val + right : val - right;
        }
        return val;
      };

      const parseTerm = () => {
        let val = parseFactor();
        while (tokens[pos] === "*" || tokens[pos] === "/" || tokens[pos] === "%") {
          const op = tokens[pos++];
          const right = parseFactor();
          if ((op === "/" || op === "%") && right === 0) return NaN;
          val = op === "*" ? val * right : op === "/" ? val / right : val % right;
        }
        return val;
      };

      const parseFactor = () => {
        if (tokens[pos] === "+") { pos++; return parseFactor(); }
        if (tokens[pos] === "-") { pos++; return -parseFactor(); }
        if (tokens[pos] === "(") {
          pos++;
          const val = parseExpr();
          if (tokens[pos] === ")") pos++;
          return val;
        }
        const num = parseFloat(tokens[pos++]);
        return Number.isFinite(num) ? num : NaN;
      };

      const res = parseExpr();
      if (pos !== tokens.length || !Number.isFinite(res)) return null;
      return Math.round(res * 100000) / 100000;
    } catch {
      return null;
    }
  }

  function renderWidgets() {
    const grid = $("widgetsGrid");
    grid.innerHTML = "";

    state.activeWidgets.forEach((wId) => {
      const tile = document.createElement("div");
      tile.className = "widget-tile";

      if (wId === "clock") {
        const now = new Date();
        const hwHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Taipei", hour: "2-digit", hour12: false }).format(now));
        const isDay = hwHour >= 6 && hwHour < 18;
        tile.innerHTML = `
          <div class="wc-list">
            <div class="wc-city-row">
              <div class="wc-city-info">
                <span class="wc-city-name">Hualien ${isDay ? "☀️" : "🌙"}</span>
                <span class="wc-city-tag">CST · UTC+8</span>
              </div>
              <span class="wc-city-time" id="wcHualienTime">--:--</span>
            </div>
            <div class="wc-city-row">
              <div class="wc-city-info">
                <span class="wc-city-name">Jakarta ${isDay ? "☀️" : "🌙"}</span>
                <span class="wc-city-tag">WIB · -1 hr</span>
              </div>
              <span class="wc-city-time" id="wcJakartaTime">--:--</span>
            </div>
          </div>
        `;
      } else if (wId === "weather") {
        tile.classList.add("weather-tile");
        const hr = new Date().getHours();
        const icon = hr >= 6 && hr < 17 ? "⛅" : hr < 20 ? "🌇" : "🌌";
        const cond = hr >= 6 && hr < 17 ? "Partly Cloudy · 68%" : "Clear Evening · 74%";
        tile.innerHTML = `
          <div class="weather-top">
            <span class="weather-temp">23°</span>
            <span class="weather-icon-big">${icon}</span>
          </div>
          <div class="weather-bottom">
            <span class="weather-loc">Shoufeng, Hualien</span>
            <span class="weather-desc">${cond}</span>
          </div>
        `;
      } else if (wId === "pomodoro") {
        tile.classList.add("pomo-tile");
        const mins = String(Math.floor(pomoSeconds / 60)).padStart(2, "0");
        const secs = String(pomoSeconds % 60).padStart(2, "0");
        const segs = [1, 2, 3, 4]
          .map((n) => `<span class="pomo-seg ${n <= pomoSession ? "is-done" : ""}"></span>`)
          .join("");
        tile.innerHTML = `
          <div class="pomo-top">
            <span class="pomo-clock" id="pomoClockDisplay">${mins}:${secs}</span>
            <button type="button" class="pomo-start-btn" id="pomoToggleBtn">${pomoRunning ? "Pause" : "Start"}</button>
          </div>
          <div class="pomo-dots-row">${segs}</div>
          <div class="water-row">
            <span>💧 ${state.waterCups}/8 cups</span>
            <button type="button" class="water-add-btn" id="waterAddBtn">+1</button>
          </div>
        `;
      } else if (wId === "calculator") {
        tile.classList.add("calc-tile");
        const keys = ["C", "÷", "×", "⌫", "7", "8", "9", "-", "4", "5", "6", "+", "1", "2", "3", "="];
        const btns = keys
          .map((k) => {
            const cls = k === "=" ? "calc-key eq" : ["÷", "×", "-", "+", "C", "⌫"].includes(k) ? "calc-key op" : "calc-key";
            return `<button type="button" class="${cls}" data-key="${k}">${k}</button>`;
          })
          .join("");
        tile.innerHTML = `
          <div class="calc-screen" id="calcScreen">${escapeHtml(calcExpr)}</div>
          <div class="calc-keys">${btns}</div>
        `;
      }

      grid.appendChild(tile);
    });

    updateClocks();
    bindWidgetEvents();
  }

  function bindWidgetEvents() {
    const pomoBtn = $("pomoToggleBtn");
    if (pomoBtn) {
      pomoBtn.addEventListener("click", () => {
        pomoRunning = !pomoRunning;
        mochibar.classList.toggle("is-focus", pomoRunning);
        if (pomoRunning) {
          pomoInterval = setInterval(() => {
            if (pomoSeconds > 0) {
              pomoSeconds -= 1;
              const disp = $("pomoClockDisplay");
              if (disp) {
                disp.textContent = `${String(Math.floor(pomoSeconds / 60)).padStart(2, "0")}:${String(pomoSeconds % 60).padStart(2, "0")}`;
              }
            } else {
              clearInterval(pomoInterval);
              pomoRunning = false;
              pomoSession = pomoSession < 4 ? pomoSession + 1 : 1;
              pomoSeconds = 25 * 60;
              mochibar.classList.remove("is-focus");
              showToast("Focus session complete!");
              renderWidgets();
            }
          }, 1000);
        } else {
          clearInterval(pomoInterval);
        }
        renderWidgets();
      });
    }

    const waterBtn = $("waterAddBtn");
    if (waterBtn) {
      waterBtn.addEventListener("click", () => {
        state.waterCups = state.waterCups >= 8 ? 0 : state.waterCups + 1;
        saveState();
        renderWidgets();
      });
    }

    document.querySelectorAll(".calc-key").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.key;
        if (k === "C") {
          calcExpr = "0";
        } else if (k === "⌫") {
          calcExpr = calcExpr.length > 1 ? calcExpr.slice(0, -1) : "0";
        } else if (k === "=") {
          const res = evaluateMath(calcExpr);
          calcExpr = res !== null ? String(res) : "Error";
        } else {
          calcExpr = calcExpr === "0" || calcExpr === "Error" ? k : calcExpr + k;
        }
        const screen = $("calcScreen");
        if (screen) screen.textContent = calcExpr;
      });
    });
  }

  /* ========================================================================
     4. Offline Web Audio Synth Engine & Synced Lyrics
     ======================================================================== */

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = Number($("volumeSlider").value) * 0.22;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playWarmChord(freqs) {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    freqs.forEach((f, idx) => {
      const osc = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const env = audioCtx.createGain();

      osc.type = idx % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(f, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(920, now);

      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.24 / freqs.length, now + 0.18);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);

      osc.connect(filter);
      filter.connect(env);
      env.connect(masterGain);

      osc.start(now);
      osc.stop(now + 1.9);
    });
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function syncMusicUI() {
    const track = TRACKS[trackIndex];
    $("trackName").textContent = track.title;
    $("trackSub").textContent = isPlaying ? `Now Playing · ${track.artist}` : `Paused · ${track.artist}`;
    $("coverArtBtn").style.background = track.cover;
    $("notchAmbientGlow").style.setProperty("--ambient-glow", track.accent);

    const playBtn = $("playPauseBtn");
    playBtn.classList.toggle("is-playing", isPlaying);
    mochibar.classList.toggle("is-playing", isPlaying);

    const scrubber = $("musicScrubber");
    scrubber.max = track.duration;
    scrubber.value = trackElapsed;
    $("timeElapsed").textContent = formatTime(trackElapsed);
    $("timeRemaining").textContent = `-${formatTime(track.duration - trackElapsed)}`;

    // Track indicator dots
    const dotsWrap = $("trackSelectorDots");
    dotsWrap.innerHTML = TRACKS.map(
      (_, i) => `<button type="button" class="track-dot-btn ${i === trackIndex ? "is-active" : ""}" data-tidx="${i}" aria-label="Track ${i + 1}"></button>`
    ).join("");
    dotsWrap.querySelectorAll(".track-dot-btn").forEach((b) => {
      b.addEventListener("click", () => selectTrack(Number(b.dataset.tidx)));
    });

    // Synced lyrics highlight
    const feed = $("lyricsFeed");
    let activeIdx = 0;
    track.lyrics.forEach((line, idx) => {
      if (trackElapsed >= line.t) activeIdx = idx;
    });
    feed.innerHTML = track.lyrics
      .map((line, idx) => `<div class="lyric-line ${idx === activeIdx ? "is-active" : ""}">${escapeHtml(line.text)}</div>`)
      .join("");
    const activeLineEl = feed.querySelector(".lyric-line.is-active");
    if (activeLineEl) {
      activeLineEl.scrollIntoView({ block: "nearest", behavior: "smooth" });
    }
  }

  function togglePlayback(forcePlay) {
    const nextState = typeof forcePlay === "boolean" ? forcePlay : !isPlaying;
    isPlaying = nextState;
    clearInterval(audioTick);

    if (isPlaying) {
      ensureAudio();
      const triggerChord = () => {
        const track = TRACKS[trackIndex];
        playWarmChord(track.chords[chordStep % track.chords.length]);
        chordStep += 1;
      };
      triggerChord();
      let subTick = 0;
      audioTick = setInterval(() => {
        trackElapsed += 0.5;
        subTick += 1;
        if (trackElapsed >= TRACKS[trackIndex].duration) {
          trackElapsed = 0;
          chordStep = 0;
        }
        if (subTick % 4 === 0) triggerChord();
        syncMusicUI();
      }, 500);
    }
    syncMusicUI();
  }

  function selectTrack(idx) {
    trackIndex = ((idx % TRACKS.length) + TRACKS.length) % TRACKS.length;
    trackElapsed = 0;
    chordStep = 0;
    if (isPlaying) {
      togglePlayback(true);
    } else {
      syncMusicUI();
    }
  }

  /* ========================================================================
     5. TodoList, File Shelf & Clipboard Rendering
     ======================================================================== */

  function renderTodos() {
    const doneCount = state.todos.filter((t) => t.done).length;
    $("todoRatio").textContent = `${doneCount}/${state.todos.length}`;
    const scroll = $("todoScroll");

    if (!state.todos.length) {
      scroll.innerHTML = `<div class="empty-state-box"><span>No tasks yet</span></div>`;
      return;
    }

    scroll.innerHTML = state.todos
      .map(
        (t) => `
        <div class="todo-row ${t.done ? "is-done" : ""}" data-tid="${t.id}">
          <div class="todo-row-left">
            <span class="todo-check">${t.done ? "✓" : ""}</span>
            <span class="todo-text">${escapeHtml(t.text)}</span>
          </div>
          ${editTodoMode ? `<button type="button" class="todo-del-btn" data-del="${t.id}">Delete</button>` : ""}
        </div>`
      )
      .join("");

    scroll.querySelectorAll(".todo-row").forEach((row) => {
      row.addEventListener("click", (e) => {
        if (e.target.dataset.del) return;
        const item = state.todos.find((x) => x.id === row.dataset.tid);
        if (item) {
          item.done = !item.done;
          saveState();
          renderTodos();
        }
      });
    });

    scroll.querySelectorAll("[data-del]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        state.todos = state.todos.filter((x) => x.id !== btn.dataset.del);
        saveState();
        renderTodos();
      });
    });
  }

  function renderShelf() {
    const scroll = $("shelfScroll");
    if (!state.shelf.length) {
      scroll.innerHTML = `<div class="empty-state-box"><span>Shelf is empty</span></div>`;
      return;
    }

    scroll.innerHTML = state.shelf
      .map(
        (item) => `
        <div class="shelf-item">
          <div class="shelf-item-info">
            <span class="file-badge">${escapeHtml(item.type)}</span>
            <span class="shelf-item-name">${escapeHtml(item.name)}</span>
          </div>
          <div class="shelf-item-actions">
            <button type="button" class="mini-chip-action" data-preview="${item.id}">Open</button>
            <button type="button" class="mini-chip-action" data-rm-shelf="${item.id}">✕</button>
          </div>
        </div>`
      )
      .join("");

    scroll.querySelectorAll("[data-preview]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = state.shelf.find((x) => x.id === btn.dataset.preview);
        if (!item) return;
        $("previewHeading").textContent = item.name;
        const body = $("previewContent");
        if (item.imageData) {
          body.innerHTML = `<img src="${item.imageData}" alt="${escapeHtml(item.name)}" />`;
        } else if (item.url) {
          body.innerHTML = `<p>Link saved on Shelf:</p><p style="margin-top:8px"><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener" style="color:#38bdf8">${escapeHtml(item.url)}</a></p>`;
        } else {
          body.textContent = item.content || `File ready: ${item.name}`;
        }
        $("previewModal").classList.add("is-open");
      });
    });

    scroll.querySelectorAll("[data-rm-shelf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.shelf = state.shelf.filter((x) => x.id !== btn.dataset.rmShelf);
        saveState();
        renderShelf();
      });
    });
  }

  function handleFilesAdded(fileList) {
    Array.from(fileList).forEach((file) => {
      const ext = (file.name.split(".").pop() || "FILE").slice(0, 4);
      const entry = {
        id: `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        type: ext,
        content: `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`,
      };
      if (file.type.startsWith("image/")) {
        const reader = new FileReader();
        reader.onload = () => {
          entry.imageData = reader.result;
          saveState();
        };
        reader.readAsDataURL(file);
      } else if (file.type.startsWith("text/") || /\.(md|js|py|c|cpp|json|txt)$/i.test(file.name)) {
        const reader = new FileReader();
        reader.onload = () => {
          entry.content = String(reader.result).slice(0, 4000);
          saveState();
        };
        reader.readAsText(file);
      }
      state.shelf.unshift(entry);
    });
    saveState();
    renderShelf();
    goToSlide(3);
    peekExpand(2800);
    showToast(`${fileList.length} file(s) added`);
  }

  function renderClipboard() {
    const scroll = $("clipScroll");
    if (!state.clips.length) {
      scroll.innerHTML = `<div class="empty-state-box"><span>No saved snippets</span></div>`;
      return;
    }

    scroll.innerHTML = state.clips
      .map(
        (c) => `
        <div class="clip-row">
          <span class="clip-code">${escapeHtml(c.text)}</span>
          <div class="shelf-item-actions">
            <button type="button" class="mini-chip-action" data-copy="${c.id}">Copy</button>
            <button type="button" class="mini-chip-action" data-del-clip="${c.id}">✕</button>
          </div>
        </div>`
      )
      .join("");

    scroll.querySelectorAll("[data-copy]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = state.clips.find((x) => x.id === btn.dataset.copy);
        if (!item) return;
        navigator.clipboard?.writeText(item.text).catch(() => {});
        btn.textContent = "Copied";
        setTimeout(() => (btn.textContent = "Copy"), 1200);
      });
    });

    scroll.querySelectorAll("[data-del-clip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.clips = state.clips.filter((x) => x.id !== btn.dataset.delClip);
        saveState();
        renderClipboard();
      });
    });
  }

  /* ========================================================================
     6. macOS Settings Modal
     ======================================================================== */

  function applyPreferences() {
    document.documentElement.setAttribute("data-skin", state.skin);
    document.documentElement.style.setProperty("--notch-scale", String(state.scale));
    mochibar.classList.toggle("no-mochi", !state.showMochi);
    mochibar.classList.toggle("is-minimal", state.minimalNotch);
    $("pinNotchBtn").setAttribute("aria-pressed", String(state.pinned));
    if (state.pinned) setExpanded(true);
  }

  function renderSettingsTab(tab) {
    document.querySelectorAll(".rail-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.tab === tab);
    });
    const titles = {
      general: "General",
      appearance: "Appearance",
      widgets: "Widgets",
      shortcuts: "Shortcuts & Quick Test",
      about: "About MochiBar",
    };
    $("settingsTitle").textContent = titles[tab] || "General";
    const body = $("settingsBody");

    if (tab === "general") {
      body.innerHTML = `
        <div class="setting-group-label">Notch</div>
        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Size</div>
              <div class="setting-info-sub">Scale the Dynamic Island footprint</div>
            </div>
            <div class="seg-row" style="width:210px">
              ${[0.9, 1, 1.1, 1.2]
                .map((s) => `<button type="button" class="seg-opt ${state.scale === s ? "is-active" : ""}" data-scale="${s}">${Math.round(s * 100)}%</button>`)
                .join("")}
            </div>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Mochi living face</div>
              <div class="setting-info-sub">Expressive eyes and blush built into the resting notch</div>
            </div>
            <label class="ios-switch"><input type="checkbox" id="optMochi" ${state.showMochi ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Minimal resting pill</div>
              <div class="setting-info-sub">Compact clock-only pill when resting</div>
            </div>
            <label class="ios-switch"><input type="checkbox" id="optMinimal" ${state.minimalNotch ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Auto-collapse after drop</div>
              <div class="setting-info-sub">Glide shut automatically after routing pasted items</div>
            </div>
            <label class="ios-switch"><input type="checkbox" id="optAutoCollapse" ${state.autoCollapseOnDrop ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
        </div>
      `;

      body.querySelectorAll("[data-scale]").forEach((b) => {
        b.addEventListener("click", () => {
          state.scale = Number(b.dataset.scale);
          saveState();
          applyPreferences();
          renderSettingsTab("general");
        });
      });
      $("optMochi").addEventListener("change", (e) => {
        state.showMochi = e.target.checked;
        saveState();
        applyPreferences();
      });
      $("optMinimal").addEventListener("change", (e) => {
        state.minimalNotch = e.target.checked;
        saveState();
        applyPreferences();
      });
      $("optAutoCollapse").addEventListener("change", (e) => {
        state.autoCollapseOnDrop = e.target.checked;
        saveState();
      });
    } else if (tab === "appearance") {
      const skins = [
        { id: "black-sesame", name: "Black Sesame OLED", sub: "Pure #050507 bezel-matched dark glass" },
        { id: "frosted-obsidian", name: "Frosted Obsidian", sub: "Translucent smoked acrylic blur" },
        { id: "matcha-mist", name: "Matcha Mist", sub: "Deep forest tint with soft mint eyes" },
        { id: "sakura-dusk", name: "Sakura Dusk", sub: "Warm plum glass with rose accents" },
      ];
      body.innerHTML = `
        <div class="setting-group-label">Glass &amp; Mochi Finish</div>
        <div class="setting-card">
          ${skins
            .map(
              (sk) => `
              <div class="setting-row" style="cursor:pointer" data-pick-skin="${sk.id}">
                <div>
                  <div class="setting-info-title">${sk.name}</div>
                  <div class="setting-info-sub">${sk.sub}</div>
                </div>
                <span style="color:${state.skin === sk.id ? "#30d158" : "transparent"};font-weight:700">✓</span>
              </div>`
            )
            .join("")}
        </div>
      `;
      body.querySelectorAll("[data-pick-skin]").forEach((row) => {
        row.addEventListener("click", () => {
          state.skin = row.dataset.pickSkin;
          saveState();
          applyPreferences();
          renderSettingsTab("appearance");
        });
      });
    } else if (tab === "widgets") {
      body.innerHTML = `
        <div class="setting-group-label">Active 2-Slot Glanceable Widgets (Select 2)</div>
        <div class="widget-pick-grid">
          ${WIDGET_CATALOG.map((w) => {
            const active = state.activeWidgets.includes(w.id);
            return `
              <button type="button" class="widget-pick-card ${active ? "is-selected" : ""}" data-wid="${w.id}">
                <div class="setting-info-title">${w.name}</div>
                <div class="setting-info-sub">${w.desc}</div>
              </button>`;
          }).join("")}
        </div>
      `;
      body.querySelectorAll("[data-wid]").forEach((card) => {
        card.addEventListener("click", () => {
          const id = card.dataset.wid;
          if (state.activeWidgets.includes(id)) return;
          state.activeWidgets = [state.activeWidgets[1], id];
          saveState();
          renderWidgets();
          renderSettingsTab("widgets");
        });
      });
    } else if (tab === "shortcuts") {
      const samples = [
        { label: "Route Task → TodoList", cmd: "Submit AI presentation slides" },
        { label: "Start Lo-Fi & Synced Lyrics", cmd: "Play matcha lofi" },
        { label: "Save URL → File Shelf", cmd: "https://ndhu.edu.tw/syllabus.pdf" },
        { label: "Evaluate Math → Calculator", cmd: "(128 * 3) + 45" },
      ];
      body.innerHTML = `
        <div class="setting-group-label">Keyboard Controls</div>
        <div class="setting-card">
          <div class="setting-row"><span class="setting-info-title">Pin / Expand Notch</span><kbd style="font-size:11px;color:#98989f">Ctrl + Space</kbd></div>
          <div class="setting-row"><span class="setting-info-title">Quick-Drop Command Bar</span><kbd style="font-size:11px;color:#98989f">Ctrl + K</kbd></div>
          <div class="setting-row"><span class="setting-info-title">Slide Views</span><kbd style="font-size:11px;color:#98989f">← / → or Mouse Wheel</kbd></div>
        </div>
        <div class="setting-group-label">One-Click Smart Routing Test</div>
        <div class="setting-card">
          ${samples
            .map((s) => `<button type="button" class="preset-test-btn" data-run-cmd="${escapeHtml(s.cmd)}"><span>${s.label}</span><span style="color:#98989f;font-size:11px">${escapeHtml(s.cmd)}</span></button>`)
            .join("")}
        </div>
      `;
      body.querySelectorAll("[data-run-cmd]").forEach((btn) => {
        btn.addEventListener("click", () => {
          $("settingsModal").classList.remove("is-open");
          routeSmartInput(btn.dataset.runCmd);
        });
      });
    } else if (tab === "about") {
      body.innerHTML = `
        <div class="setting-card">
          <div class="setting-info-title">MochiBar v5.0</div>
          <div class="setting-info-sub">A living Dynamic Island workspace utility built for fast daily capture, dual-timezone awareness, offline ambient audio, and distraction-free focus.</div>
        </div>
      `;
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ========================================================================
     7. Event Wiring & Initialization
     ======================================================================== */

  function initEvents() {
    // Hover-intent expansion (110ms)
    mochibar.addEventListener("mouseenter", () => {
      isHoveringNotch = true;
      clearTimeout(collapseTimer);
      hoverTimer = setTimeout(() => setExpanded(true), 110);
    });

    mochibar.addEventListener("mouseleave", () => {
      isHoveringNotch = false;
      clearTimeout(hoverTimer);
      if (!state.pinned) {
        collapseTimer = setTimeout(() => setExpanded(false), 260);
      }
    });

    // Click resting pill to expand immediately
    $("notchResting").addEventListener("click", () => setExpanded(true));

    // Pin button
    $("pinNotchBtn").addEventListener("click", () => {
      state.pinned = !state.pinned;
      saveState();
      applyPreferences();
      showToast(state.pinned ? "Pinned" : "Unpinned");
    });

    // Spotlight toggle & submit
    $("spotlightToggleBtn").addEventListener("click", () => toggleSpotlight());
    $("spotlightForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("spotlightInput");
      routeSmartInput(input.value);
      input.value = "";
      toggleSpotlight(false);
    });

    // Carousel navigation
    $("prevSlideBtn").addEventListener("click", () => goToSlide(state.activeSlide - 1));
    $("nextSlideBtn").addEventListener("click", () => goToSlide(state.activeSlide + 1));

    document.querySelectorAll(".c-dot, .dock-item[data-slide]").forEach((el) => {
      el.addEventListener("click", () => goToSlide(Number(el.dataset.slide)));
    });

    // Mouse-wheel horizontal carousel slide
    $("carouselStage").addEventListener("wheel", (e) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 18 || wheelLock) return;
      e.preventDefault();
      wheelLock = true;
      goToSlide(state.activeSlide + (delta > 0 ? 1 : -1));
      setTimeout(() => (wheelLock = false), 260);
    }, { passive: false });

    // Music controls
    $("playPauseBtn").addEventListener("click", () => togglePlayback());
    $("prevTrackBtn").addEventListener("click", () => selectTrack(trackIndex - 1));
    $("nextTrackBtn").addEventListener("click", () => selectTrack(trackIndex + 1));
    $("coverArtBtn").addEventListener("click", () => selectTrack(trackIndex + 1));

    $("musicScrubber").addEventListener("input", (e) => {
      trackElapsed = Number(e.target.value);
      syncMusicUI();
    });

    $("volumeSlider").addEventListener("input", (e) => {
      if (masterGain && audioCtx) {
        masterGain.gain.setValueAtTime(Number(e.target.value) * 0.22, audioCtx.currentTime);
      }
    });

    $("muteToggleBtn").addEventListener("click", () => {
      const slider = $("volumeSlider");
      slider.value = Number(slider.value) > 0 ? "0" : "0.65";
      slider.dispatchEvent(new Event("input"));
    });

    $("lyricsToggleBtn").addEventListener("click", () => {
      lyricsOpen = !lyricsOpen;
      $("lyricsToggleBtn").setAttribute("aria-pressed", String(lyricsOpen));
      document.querySelector(".music-stage-swap").classList.toggle("show-lyrics", lyricsOpen);
    });

    // TodoList controls
    $("addTodoToggleBtn").addEventListener("click", () => {
      const form = $("todoQuickForm");
      form.classList.toggle("is-open");
      if (form.classList.contains("is-open")) $("todoNewInput").focus();
    });

    $("editTodoToggleBtn").addEventListener("click", () => {
      editTodoMode = !editTodoMode;
      $("editTodoToggleBtn").textContent = editTodoMode ? "Done" : "Edit";
      renderTodos();
    });

    $("todoQuickForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("todoNewInput");
      const val = input.value.trim();
      if (!val) return;
      state.todos.unshift({ id: `t_${Date.now()}`, text: val, done: false });
      input.value = "";
      saveState();
      renderTodos();
    });

    // File Shelf drag-and-drop (whole desktop + shelf dropzone)
    const shelfBox = $("shelfDropBox");
    const filePicker = $("shelfFilePicker");
    shelfBox.addEventListener("click", () => filePicker.click());
    filePicker.addEventListener("change", (e) => {
      if (e.target.files?.length) handleFilesAdded(e.target.files);
      e.target.value = "";
    });

    let dragCounter = 0;
    document.addEventListener("dragenter", (e) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      dragCounter += 1;
      setExpanded(true);
      mochibar.classList.add("is-dragover");
    });

    document.addEventListener("dragleave", () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) mochibar.classList.remove("is-dragover");
    });

    document.addEventListener("dragover", (e) => e.preventDefault());

    document.addEventListener("drop", (e) => {
      e.preventDefault();
      dragCounter = 0;
      mochibar.classList.remove("is-dragover");
      if (e.dataTransfer?.files?.length) {
        handleFilesAdded(e.dataTransfer.files);
      }
    });

    // Clipboard form + global Ctrl+V interception when notch is active
    $("clipBarForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("clipBarInput");
      const val = input.value.trim();
      if (!val) return;
      state.clips.unshift({ id: `c_${Date.now()}`, text: val });
      input.value = "";
      saveState();
      renderClipboard();
    });

    document.addEventListener("paste", (e) => {
      if (["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName)) return;
      const pasted = e.clipboardData?.getData("text");
      if (pasted) routeSmartInput(pasted);
    });

    // Settings & Preview Modals
    $("settingsOpenBtn").addEventListener("click", () => {
      renderSettingsTab("general");
      $("settingsModal").classList.add("is-open");
    });
    $("cornerHelpBtn").addEventListener("click", () => {
      renderSettingsTab("shortcuts");
      $("settingsModal").classList.add("is-open");
    });
    $("settingsCloseBtn").addEventListener("click", () => $("settingsModal").classList.remove("is-open"));
    $("settingsScrim").addEventListener("click", () => $("settingsModal").classList.remove("is-open"));

    document.querySelectorAll(".rail-btn").forEach((btn) => {
      btn.addEventListener("click", () => renderSettingsTab(btn.dataset.tab));
    });

    $("previewCloseBtn").addEventListener("click", () => $("previewModal").classList.remove("is-open"));
    $("previewScrim").addEventListener("click", () => $("previewModal").classList.remove("is-open"));

    // Global Keyboard Shortcuts
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.code === "Space") {
        e.preventDefault();
        state.pinned = !state.pinned;
        setExpanded(state.pinned);
        saveState();
        applyPreferences();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggleSpotlight(true);
      } else if (e.key === "Escape") {
        $("settingsModal").classList.remove("is-open");
        $("previewModal").classList.remove("is-open");
        toggleSpotlight(false);
      } else if (!["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName) && mochibar.classList.contains("is-expanded")) {
        if (e.key === "ArrowLeft") goToSlide(state.activeSlide - 1);
        if (e.key === "ArrowRight") goToSlide(state.activeSlide + 1);
      }
    });
  }

  // Boot
  applyPreferences();
  renderWidgets();
  syncMusicUI();
  renderTodos();
  renderShelf();
  renderClipboard();
  goToSlide(state.activeSlide);
  updateClocks();
  setInterval(updateClocks, 1000);
  initBattery();
  startMochiLife();
  initEvents();
})();