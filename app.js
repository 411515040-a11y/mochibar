/* ==========================================================================
   MochiBar — Living Dynamic Island Engine (12 Modular Widgets + Desktop Bridge)
   ========================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "mochibar_state_v7";
  const IDB_NAME = "mochibar_files_db";
  const IDB_STORE = "blobs";

  const SLIDE_NAMES = ["Widgets", "Music", "TodoList", "Shelf", "Clipboard"];

  if (!("MochiDesktopBridge" in window)) {
    window.MochiDesktopBridge = {
      isNative: false,
      platform: "web-demo",
      async getSystemStats() {
        const mem = performance.memory
          ? Math.min(95, Math.round((performance.memory.usedJSHeapSize / performance.memory.jsHeapSizeLimit) * 100))
          : 34 + Math.round(Math.sin(Date.now() / 4000) * 6);
        const cpu = Math.max(8, Math.min(92, 22 + Math.round(Math.cos(Date.now() / 2800) * 11)));
        const cores = navigator.hardwareConcurrency || 8;
        return { cpu, mem, cores, online: navigator.onLine };
      },
    };
  }

  const CITY_PRESETS = [
    { name: "Hualien", tz: "Asia/Taipei", tag: "CST · UTC+8" },
    { name: "Taipei", tz: "Asia/Taipei", tag: "CST · UTC+8" },
    { name: "Jakarta", tz: "Asia/Jakarta", tag: "WIB · UTC+7" },
    { name: "Tokyo", tz: "Asia/Tokyo", tag: "JST · UTC+9" },
    { name: "Seoul", tz: "Asia/Seoul", tag: "KST · UTC+9" },
    { name: "Singapore", tz: "Asia/Singapore", tag: "SGT · UTC+8" },
    { name: "London", tz: "Europe/London", tag: "GMT/BST" },
    { name: "New York", tz: "America/New_York", tag: "EST/EDT" },
    { name: "San Francisco", tz: "America/Los_Angeles", tag: "PST/PDT" },
  ];

  const WEATHER_PRESETS = [
    { name: "Shoufeng, Hualien", lat: 23.869, lon: 121.503, tz: "Asia/Taipei" },
    { name: "Taipei City", lat: 25.033, lon: 121.565, tz: "Asia/Taipei" },
    { name: "Jakarta Barat", lat: -6.168, lon: 106.759, tz: "Asia/Jakarta" },
    { name: "Tokyo", lat: 35.676, lon: 139.65, tz: "Asia/Tokyo" },
    { name: "London", lat: 51.507, lon: -0.127, tz: "Europe/London" },
    { name: "New York", lat: 40.712, lon: -74.006, tz: "America/New_York" },
  ];

  const DEFAULT_ZHUYIN_CARDS = [
    { hanzi: "加油", zhuyin: "ㄐㄧㄚ ㄧㄡˊ", pinyin: "jiā yóu", meaning: "Keep going! / You got this" },
    { hanzi: "專注", zhuyin: "ㄓㄨㄢ ㄓㄨˋ", pinyin: "zhuān zhù", meaning: "Focus / Concentrate" },
    { hanzi: "靈感", zhuyin: "ㄌㄧㄥˊ ㄍㄢˇ", pinyin: "líng gǎn", meaning: "Inspiration" },
    { hanzi: "微積分", zhuyin: "ㄨㄟˊ ㄐㄧ ㄈㄣ", pinyin: "wéi jī fēn", meaning: "Calculus" },
    { hanzi: "程式設計", zhuyin: "ㄔㄥˊ ㄕˋ ㄕㄜˋ ㄐㄧˋ", pinyin: "chéng shì shè jì", meaning: "Programming" },
    { hanzi: "花蓮", zhuyin: "ㄏㄨㄚ ㄌㄧㄢˊ", pinyin: "Huā lián", meaning: "Hualien" },
  ];

  const DEFAULT_HABIT_CONFIG = {
    streak: 5,
    items: [
      { label: "💻 Code", done: true },
      { label: "🈳 Zhuyin", done: false },
      { label: "💧 Hydrate", done: true },
      { label: "📐 Calculus", done: false },
    ],
  };

  const DEFAULT_TRACKS = [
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
    { id: "clock", name: "World Clock", desc: "Multi-city live clocks & day/night icons" },
    { id: "weather", name: "Live Weather", desc: "Real-time Open-Meteo temperature & sky" },
    { id: "pomodoro", name: "Focus & Hydration", desc: "Custom Pomodoro timer & water tracker" },
    { id: "calculator", name: "Mini Calculator", desc: "Tactile & scientific keypad" },
    { id: "note", name: "Quick Sticky Note", desc: "Instant persistent scratchpad" },
    { id: "countdown", name: "Event Countdown", desc: "Live countdown to your target milestone" },
    { id: "sysmon", name: "System Telemetry", desc: "CPU, RAM & OS bridge live load bars" },
    { id: "currency", name: "FX Converter", desc: "TWD, USD, IDR, JPY & EUR live rates" },
    { id: "habit", name: "Daily Habits", desc: "4-pill check-in tracker & streak counter" },
    { id: "breathe", name: "4-7-8 Breathe", desc: "Guided calm breathing pacer & orb" },
    { id: "colorpicker", name: "Color & EyeDropper", desc: "Screen color sampler & Hex generator" },
    { id: "translator", name: "Mandarin & Zhuyin", desc: "Traditional Chinese + ㄅㄆㄇㄈ flash card" },
  ];

  const defaultState = {
    barEnabled: true,
    stealthMode: false,
    autoStealthIdle: true,
    autoStealthFullscreen: true,
    stealthHideDelayMs: 2500,
    activeSlide: 0,
    pinned: false,
    desktop: {
      wallpaper: "midnight-aurora",
      customMode: "none",
      gradStart: "#0f172a",
      gradEnd: "#311042",
      gradAngle: 135,
      orbOpacity: 0.42,
      wallpaperBlur: 0,
      wallpaperDim: 0.25,
      showCornerPill: true,
      showStageBadge: true,
      stageTitle: "MochiBar Workspace",
    },
    shellMode: "notch",
    skin: "black-sesame",
    glassOpacity: 1,
    accentColor: "#30d158",
    ambientGlow: true,
    scale: 1,
    minimalNotch: false,
    autoCollapseOnDrop: true,
    mochi: {
      enabled: true,
      name: "Mochi",
      eyeStyle: "classic",
      eyeColor: "#ffffff",
      cheekColor: "#ff8aa8",
      accessory: "auto",
      eyeTracking: true,
    },
    widgetLayout: 2,
    activeWidgets: ["clock", "pomodoro", "weather"],
    widgetConfig: {
      clock: {
        cities: [
          { name: "Hualien", tz: "Asia/Taipei", tag: "CST · UTC+8" },
          { name: "Jakarta", tz: "Asia/Jakarta", tag: "WIB · -1 hr" },
        ],
        hour12: false,
        showSeconds: false,
      },
      weather: {
        city: "Shoufeng, Hualien",
        lat: 23.869,
        lon: 121.503,
        tz: "Asia/Taipei",
        unit: "C",
        metric: "humidity",
      },
      pomodoro: {
        focusMins: 25,
        waterGoal: 8,
        waterUnit: "cups",
        chime: true,
      },
      calculator: {
        scientific: false,
        copyOnEquals: false,
      },
      note: {
        text: "Demo checklist:\n• Show Quick Drop (Ctrl+K)\n• Drag a file onto MochiBar",
      },
      countdown: {
        title: "AI Course Live Demo",
        target: "2026-12-14T14:00",
      },
      currency: {
        amount: 100,
        from: "USD",
        to: "TWD",
      },
      habit: structuredClone(DEFAULT_HABIT_CONFIG),
      colorpicker: {
        hex: "#30D158",
      },
      translator: {
        index: 0,
        cards: structuredClone(DEFAULT_ZHUYIN_CARDS),
      },
    },
    waterCups: 4,
    media: {
      synthMood: "rhodes",
      autoAdvance: true,
      playbackSpeed: 1,
    },
    clipboardConfig: {
      captureOnlyExpanded: true,
      maxItems: 25,
    },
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
      { id: "c1", text: "uv sync && uv run main.py", pinned: true },
      { id: "c2", text: "git status -sb", pinned: false },
    ],
  };

  let state = loadState();
  let tracks = [...DEFAULT_TRACKS];
  let liveWeather = {
    tempC: 23,
    feelsC: 24,
    humidity: 68,
    windKmh: 11,
    code: 2,
    isDay: true,
    loaded: false,
  };
  let fxRates = { USD: 1, TWD: 32.45, IDR: 15850, JPY: 153.2, EUR: 0.92 };

  // 3-Stage Notch State Machine: "stealth" | "mochi" | "big"
  let notchStage = "mochi";
  let isHoveringNotch = false;
  let isSystemFullscreen = false;
  let mochiIdleTimer = null;
  let isDraggingFiles = false;
  let hoverTimer = null;
  let collapseTimer = null;
  let toastTimer = null;
  let wheelLock = false;
  let editTodoMode = false;
  let todoFilter = "all";
  let clipFilter = "";
  let calcExpr = "0";
  let lyricsOpen = false;

  // Breathing widget runtime
  let breatheRunning = false;
  let breatheTimer = null;
  let breathePhase = "Ready";
  let breatheCount = "4·7·8";

  // Pomodoro runtime
  let pomoSeconds = state.widgetConfig.pomodoro.focusMins * 60;
  let pomoRunning = false;
  let pomoSession = 1;
  let pomoInterval = null;

  // Native System Media (SMTC) & LRCLIB Lyrics runtime
  let systemMedia = {
    title: "",
    artist: "",
    album: "",
    status: "Closed",
    sourceApp: "",
    position: 0,
    duration: 0,
    thumbnail: "",
  };
  let usingLocalAudio = false;
  let smtcLastUpdateAt = 0;
  let smtcPositionBase = 0;
  const lyricsCache = new Map();
  let currentLyricsKey = "";
  let currentLyricsMode = "none";
  let currentLyricsLines = [];
  let lastVolumeSliderVal = 0.65;

  // Web Audio & HTML5 Audio runtime
  let audioCtx = null;
  let masterGain = null;
  let htmlAudio = new Audio();
  let isPlaying = false;
  let trackIndex = 0;
  let trackElapsed = 0;
  let audioTick = null;
  let chordStep = 0;

  const $ = (id) => document.getElementById(id);
  const mochibar = $("mochibar");
  const slidesTrack = $("slidesTrack");
  const viewTitle = $("viewTitle");
  const statusToast = $("statusToast");
  const mochiFace = $("mochiFace");
  const mochiEyeL = $("mochiEyeL");
  const mochiEyeR = $("mochiEyeR");

  /* ========================================================================
     IndexedDB Helper for Large Files & Custom Wallpapers
     ======================================================================== */

  function openIDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error("No IndexedDB"));
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbSet(key, value) {
    try {
      const db = await openIDB();
      return new Promise((resolve, reject) => {
        const tx = db.transaction(IDB_STORE, "readwrite");
        tx.objectStore(IDB_STORE).put(value, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      return false;
    }
  }

  async function idbGet(key) {
    try {
      const db = await openIDB();
      return new Promise((resolve) => {
        const tx = db.transaction(IDB_STORE, "readonly");
        const req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = () => resolve(req.result ?? null);
        req.onerror = () => resolve(null);
      });
    } catch {
      return null;
    }
  }

  async function idbDelete(key) {
    try {
      const db = await openIDB();
      const tx = db.transaction(IDB_STORE, "readwrite");
      tx.objectStore(IDB_STORE).delete(key);
    } catch {}
  }

  /* ========================================================================
     State Persistence & Deep Merge
     ======================================================================== */

  function mergeDeep(base, override) {
    if (!override || typeof override !== "object" || Array.isArray(override)) {
      return override !== undefined ? override : structuredClone(base);
    }
    const out = structuredClone(base);
    for (const k of Object.keys(override)) {
      if (k in base && typeof base[k] === "object" && !Array.isArray(base[k]) && base[k] !== null) {
        out[k] = mergeDeep(base[k], override[k]);
      } else {
        out[k] = override[k];
      }
    }
    return out;
  }

  function loadState() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (!saved) return structuredClone(defaultState);
      const merged = mergeDeep(defaultState, saved);
      if (!Array.isArray(merged.activeWidgets) || merged.activeWidgets.length < 3) {
        merged.activeWidgets = ["clock", "pomodoro", "weather"];
      }
      if (!Array.isArray(merged.widgetConfig?.translator?.cards)) {
        merged.widgetConfig.translator.cards = structuredClone(DEFAULT_ZHUYIN_CARDS);
      }
      if (!Array.isArray(merged.widgetConfig?.habit?.items)) {
        merged.widgetConfig.habit.items = structuredClone(DEFAULT_HABIT_CONFIG.items);
      }
      return merged;
    } catch {
      return structuredClone(defaultState);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  /* ========================================================================
     1. Living Mochi Animations, Clocks, Live Weather, FX & Battery
     ======================================================================== */

  function startMochiLife() {
    const scheduleBlink = () => {
      const delay = 2600 + Math.random() * 3400;
      setTimeout(() => {
        if (mochiFace && notchStage === "mochi" && state.mochi.eyeStyle !== "sleepy") {
          mochiFace.classList.add("is-blinking");
          setTimeout(() => mochiFace.classList.remove("is-blinking"), 140);
        }
        scheduleBlink();
      }, delay);
    };
    scheduleBlink();

    if (window.MochiDesktopBridge?.isNative && typeof window.MochiDesktopBridge.onGlobalCursor === "function") {
      window.MochiDesktopBridge.onGlobalCursor(({ nx, ny }) => {
        if (!state.mochi.eyeTracking || notchStage !== "mochi" || !mochiEyeL || !mochiEyeR) {
          if (mochiEyeL && mochiEyeR) {
            mochiEyeL.style.transform = "";
            mochiEyeR.style.transform = "";
          }
          return;
        }
        const dx = Math.max(-1.6, Math.min(1.6, nx * 1.6));
        const dy = Math.max(-1.1, Math.min(1.1, (ny - 0.15) * 1.4));
        mochiEyeL.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
        mochiEyeR.style.transform = `translate(${dx.toFixed(2)}px, ${dy.toFixed(2)}px)`;
      });
    } else {
      document.addEventListener("mousemove", (e) => {
        if (!state.mochi.eyeTracking || notchStage !== "mochi" || !mochiEyeL || !mochiEyeR) {
          if (mochiEyeL && mochiEyeR) {
            mochiEyeL.style.transform = "";
            mochiEyeR.style.transform = "";
          }
          return;
        }
        const rect = mochibar.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.25;
        const cy = rect.top + rect.height * 0.5;
        const dx = Math.max(-1.6, Math.min(1.6, (e.clientX - cx) / 140));
        const dy = Math.max(-1.1, Math.min(1.1, (e.clientY - cy) / 140));
        mochiEyeL.style.transform = `translate(${dx}px, ${dy}px)`;
        mochiEyeR.style.transform = `translate(${dx}px, ${dy}px)`;
      });
    }

    mochiFace.addEventListener("click", (e) => {
      e.stopPropagation();
      mochiFace.classList.remove("is-poked");
      void mochiFace.offsetWidth;
      mochiFace.classList.add("is-poked", "is-happy");
      setTimeout(() => mochiFace.classList.remove("is-happy"), 900);
    });
  }

  function formatClockForTz(date, tz, hour12 = false, showSeconds = false) {
    try {
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: tz,
        hour: "2-digit",
        minute: "2-digit",
        ...(showSeconds ? { second: "2-digit" } : {}),
        hour12,
      }).format(date);
    } catch {
      return "--:--";
    }
  }

  function isDayInTz(date, tz) {
    try {
      const hr = Number(
        new Intl.DateTimeFormat("en-GB", {
          timeZone: tz,
          hour: "2-digit",
          hour12: false,
        }).format(date)
      );
      return hr >= 6 && hr < 18;
    } catch {
      return true;
    }
  }

  function updateClocks() {
    const now = new Date();
    const primaryTz = state.widgetConfig.clock.cities[0]?.tz || "Asia/Taipei";
    const h12 = state.widgetConfig.clock.hour12;
    const secs = state.widgetConfig.clock.showSeconds;

    $("restingClock").textContent = formatClockForTz(now, primaryTz, h12, false);

    const dateStr = new Intl.DateTimeFormat("en-GB", {
      timeZone: primaryTz,
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(now);
    const headerTime = formatClockForTz(now, primaryTz, h12, secs);
    $("headerDateTime").textContent = `${dateStr} · ${headerTime}`;

    state.widgetConfig.clock.cities.forEach((city, idx) => {
      const el = document.getElementById(`wcCityTime_${idx}`);
      if (el) el.textContent = formatClockForTz(now, city.tz, h12, secs);
    });

    const cdEl = document.getElementById("cdBigDisplay");
    if (cdEl) cdEl.textContent = computeCountdownText(state.widgetConfig.countdown.target);
  }

  function computeCountdownText(targetIso) {
    const target = new Date(targetIso).getTime();
    if (!Number.isFinite(target)) return "Set Date";
    const diff = target - Date.now();
    if (diff <= 0) return "Live Now!";
    const totalMins = Math.floor(diff / 60000);
    const days = Math.floor(totalMins / (60 * 24));
    const hours = Math.floor((totalMins % (60 * 24)) / 60);
    const mins = totalMins % 60;
    if (days > 0) return `${days}d ${hours}h ${mins}m`;
    return `${hours}h ${mins}m`;
  }

  async function fetchLiveWeather() {
    const w = state.widgetConfig.weather;
    try {
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(w.lat)}&longitude=${encodeURIComponent(w.lon)}&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m&timezone=${encodeURIComponent(w.tz || "auto")}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Weather fetch failed");
      const data = await res.json();
      if (data.current) {
        liveWeather = {
          tempC: Math.round(data.current.temperature_2m),
          feelsC: Math.round(data.current.apparent_temperature),
          humidity: Math.round(data.current.relative_humidity_2m),
          windKmh: Math.round(data.current.wind_speed_10m),
          code: data.current.weather_code,
          isDay: Boolean(data.current.is_day),
          loaded: true,
        };
        if (state.activeWidgets.slice(0, state.widgetLayout).includes("weather")) renderWidgets();
      }
    } catch {
      liveWeather.isDay = isDayInTz(new Date(), w.tz || "Asia/Taipei");
    }
  }

  async function fetchLiveFxRates() {
    try {
      const res = await fetch("https://open.er-api.com/v6/latest/USD");
      if (!res.ok) return;
      const data = await res.json();
      if (data?.rates) {
        fxRates = {
          USD: 1,
          TWD: data.rates.TWD || fxRates.TWD,
          IDR: data.rates.IDR || fxRates.IDR,
          JPY: data.rates.JPY || fxRates.JPY,
          EUR: data.rates.EUR || fxRates.EUR,
        };
        if (state.activeWidgets.slice(0, state.widgetLayout).includes("currency")) renderWidgets();
      }
    } catch {}
  }

  async function refreshSysMonTelemetry() {
    if (!state.activeWidgets.slice(0, state.widgetLayout).includes("sysmon")) return;
    const stats = await window.MochiDesktopBridge.getSystemStats();
    const cpuVal = $("sysCpuVal");
    const cpuBar = $("sysCpuBar");
    const memVal = $("sysMemVal");
    const memBar = $("sysMemBar");
    if (cpuVal && cpuBar) {
      cpuVal.textContent = `${stats.cpu}%`;
      cpuBar.style.width = `${stats.cpu}%`;
    }
    if (memVal && memBar) {
      memVal.textContent = `${stats.mem}%`;
      memBar.style.width = `${stats.mem}%`;
    }
  }

  function describeWeatherCode(code, isDay) {
    if (code === 0) return { icon: isDay ? "☀️" : "🌙", text: "Clear Sky" };
    if (code <= 3) return { icon: isDay ? "⛅" : "☁️", text: "Partly Cloudy" };
    if (code <= 48) return { icon: "🌫️", text: "Misty Fog" };
    if (code <= 67) return { icon: "🌧️", text: "Light Rain" };
    if (code <= 77) return { icon: "❄️", text: "Snowfall" };
    if (code <= 82) return { icon: "🌦️", text: "Rain Showers" };
    return { icon: "⛈️", text: "Thunderstorm" };
  }

  function initBattery() {
    const applyBattery = (level, charging) => {
      const pct = Math.round(level * 100);
      const color = charging ? state.accentColor : pct <= 20 ? "#ff453a" : state.accentColor;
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
     2. 3-Stage Notch Lifecycle ("stealth" <-> "mochi" <-> "big"), Carousel & Spotlight
     ======================================================================== */

  function isFullscreenStealthForced() {
    return Boolean(state.autoStealthFullscreen && isSystemFullscreen);
  }

  function isIdleStealthAllowed() {
    return Boolean(state.stealthMode || state.autoStealthIdle || isFullscreenStealthForced());
  }

  function scheduleIdleStealth() {
    clearTimeout(mochiIdleTimer);
    if (state.pinned || isHoveringNotch || !state.barEnabled) return;
    if (!isIdleStealthAllowed()) return;

    if (isFullscreenStealthForced()) {
      setNotchStage("stealth");
      return;
    }

    const delay = Math.max(500, Number(state.stealthHideDelayMs) || 2500);
    mochiIdleTimer = setTimeout(() => {
      if (!isHoveringNotch && !state.pinned && notchStage === "mochi") {
        setNotchStage("stealth");
      }
    }, delay);
  }

  function setNotchStage(stage) {
    if (isFullscreenStealthForced() && !state.pinned && !isHoveringNotch && !isDraggingFiles) {
      stage = "stealth";
    }
    notchStage = stage;

    const isBig = stage === "big";
    const isStealth = stage === "stealth";

    mochibar.classList.toggle("is-expanded", isBig);
    mochibar.classList.toggle("is-stealth", isStealth);
    mochibar.setAttribute("aria-expanded", String(isBig));

    if (!isBig) {
      mochibar.classList.remove("has-spotlight");
      $("spotlightToggleBtn")?.setAttribute("aria-expanded", "false");
    }

    if (stage === "mochi") {
      scheduleIdleStealth();
    } else {
      clearTimeout(mochiIdleTimer);
    }
  }

  function setExpanded(expanded) {
    if (expanded) {
      setNotchStage("big");
    } else {
      setNotchStage(isFullscreenStealthForced() && !isHoveringNotch ? "stealth" : "mochi");
    }
  }

  function setBarEnabled(enabled, syncHost = true) {
    state.barEnabled = Boolean(enabled);
    mochibar.classList.toggle("is-bar-off", !state.barEnabled);
    if (!state.barEnabled) {
      clearTimeout(hoverTimer);
      clearTimeout(collapseTimer);
      clearTimeout(mochiIdleTimer);
      isHoveringNotch = false;
      setNotchStage("mochi");
    } else {
      setNotchStage(isFullscreenStealthForced() ? "stealth" : "mochi");
    }
    saveState();
    syncDesktopMouseCapture();
    if (syncHost && window.MochiDesktopBridge?.isNative && typeof window.MochiDesktopBridge.setBarEnabled === "function") {
      window.MochiDesktopBridge.setBarEnabled(state.barEnabled);
    }
    const barChk = $("optBarEnabled");
    if (barChk) barChk.checked = state.barEnabled;
  }

  function peekExpand(ms = 2400) {
    setNotchStage("big");
    clearTimeout(collapseTimer);
    if (!state.pinned && !isHoveringNotch && state.autoCollapseOnDrop) {
      collapseTimer = setTimeout(() => {
        if (!isHoveringNotch && !state.pinned) {
          setNotchStage(isFullscreenStealthForced() ? "stealth" : "mochi");
        }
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

    document.querySelectorAll(".slide-panel").forEach((panel, i) => {
      panel.classList.toggle("is-current", i === state.activeSlide);
    });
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
      setNotchStage("big");
      setTimeout(() => $("spotlightInput").focus(), 60);
    }
  }

  function routeSmartInput(raw) {
    const text = raw.trim();
    if (!text) return;

    if (/^[0-9+\-*/().%\s^]+$/.test(text) && /[+\-*/%^]/.test(text)) {
      const result = evaluateMath(text);
      if (result !== null) {
        calcExpr = String(result);
        const visibleSlots = state.activeWidgets.slice(0, state.widgetLayout);
        if (!visibleSlots.includes("calculator")) {
          const targetIdx = state.widgetLayout > 1 ? 1 : 0;
          state.activeWidgets[targetIdx] = "calculator";
          saveState();
        }
        renderWidgets();
        goToSlide(0);
        peekExpand(2800);
        showToast(`= ${result}`);
        return;
      }
    }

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

    if (/[;{}()=>]|^(git|uv|npm|python|ssh|cd|mkdir)\b/i.test(text)) {
      addClipItem(text);
      goToSlide(4);
      peekExpand(2600);
      showToast("Saved to Clipboard");
      return;
    }

    state.todos.unshift({ id: `t_${Date.now()}`, text, done: false });
    saveState();
    renderTodos();
    goToSlide(2);
    peekExpand(2600);
    showToast("Added to TodoList");
  }

  /* ========================================================================
     3. Safe Arithmetic & Scientific Math Evaluator
     ======================================================================== */

  function evaluateMath(expr) {
    try {
      const sanitized = expr
        .replace(/×/g, "*")
        .replace(/÷/g, "/")
        .replace(/π/g, String(Math.PI))
        .trim();
      if (!sanitized || !/^[0-9+\-*/().%\s^]+$/.test(sanitized)) return null;

      const tokens = sanitized.match(/\d+\.?\d*|\.\d+|[+\-*/()%^]/g);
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
        let val = parsePower();
        while (tokens[pos] === "*" || tokens[pos] === "/" || tokens[pos] === "%") {
          const op = tokens[pos++];
          const right = parsePower();
          if ((op === "/" || op === "%") && right === 0) return NaN;
          val = op === "*" ? val * right : op === "/" ? val / right : val % right;
        }
        return val;
      };

      const parsePower = () => {
        const base = parseUnary();
        if (tokens[pos] === "^") {
          pos++;
          return Math.pow(base, parsePower());
        }
        return base;
      };

      const parseUnary = () => {
        if (tokens[pos] === "+") { pos++; return parseUnary(); }
        if (tokens[pos] === "-") { pos++; return -parseUnary(); }
        return parseFactor();
      };

      const parseFactor = () => {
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

  /* ========================================================================
     4. Modular Widgets (12 Customizable Widgets)
     ======================================================================== */

  function renderWidgets() {
    const grid = $("widgetsGrid");
    const count = state.widgetLayout || 2;
    grid.dataset.cols = String(count);
    mochibar.classList.toggle("has-3-widgets", count === 3);
    grid.innerHTML = "";

    const slots = state.activeWidgets.slice(0, count);

    slots.forEach((wId) => {
      const tile = document.createElement("div");
      tile.className = "widget-tile";

      if (wId === "clock") {
        const now = new Date();
        const cities = state.widgetConfig.clock.cities.slice(0, 3);
        const rowsHtml = cities
          .map((city, idx) => {
            const isDay = isDayInTz(now, city.tz);
            const formatted = formatClockForTz(
              now,
              city.tz,
              state.widgetConfig.clock.hour12,
              state.widgetConfig.clock.showSeconds
            );
            return `
              <div class="wc-city-row">
                <div class="wc-city-info">
                  <span class="wc-city-name">${escapeHtml(city.name)} ${isDay ? "☀️" : "🌙"}</span>
                  ${cities.length <= 2 ? `<span class="wc-city-tag">${escapeHtml(city.tag || city.tz)}</span>` : ""}
                </div>
                <span class="wc-city-time" id="wcCityTime_${idx}">${formatted}</span>
              </div>`;
          })
          .join("");
        tile.innerHTML = `<div class="wc-list">${rowsHtml}</div>`;
      } else if (wId === "weather") {
        tile.classList.add("weather-tile");
        const wCfg = state.widgetConfig.weather;
        const temp = wCfg.unit === "F"
          ? Math.round((liveWeather.tempC * 9) / 5 + 32)
          : liveWeather.tempC;
        const feels = wCfg.unit === "F"
          ? Math.round((liveWeather.feelsC * 9) / 5 + 32)
          : liveWeather.feelsC;
        const info = describeWeatherCode(liveWeather.code, liveWeather.isDay);
        let metricStr = `Humidity ${liveWeather.humidity}%`;
        if (wCfg.metric === "wind") metricStr = `Wind ${liveWeather.windKmh} km/h`;
        else if (wCfg.metric === "feels") metricStr = `Feels like ${feels}°${wCfg.unit}`;

        tile.innerHTML = `
          <div class="weather-top">
            <span class="weather-temp">${temp}°${wCfg.unit}</span>
            <span class="weather-icon-big">${info.icon}</span>
          </div>
          <div class="weather-bottom">
            <span class="weather-loc">${escapeHtml(wCfg.city)}</span>
            <span class="weather-desc">${info.text} · ${metricStr}</span>
          </div>
        `;
      } else if (wId === "pomodoro") {
        tile.classList.add("pomo-tile");
        const pCfg = state.widgetConfig.pomodoro;
        const mins = String(Math.floor(pomoSeconds / 60)).padStart(2, "0");
        const secs = String(pomoSeconds % 60).padStart(2, "0");
        const segs = [1, 2, 3, 4]
          .map((n) => `<span class="pomo-seg ${n <= pomoSession ? "is-done" : ""}"></span>`)
          .join("");
        const waterText = pCfg.waterUnit === "ml"
          ? `💧 ${state.waterCups * 250}/${pCfg.waterGoal * 250} ml`
          : `💧 ${state.waterCups}/${pCfg.waterGoal} cups`;

        tile.innerHTML = `
          <div class="pomo-top">
            <span class="pomo-clock" id="pomoClockDisplay">${mins}:${secs}</span>
            <div class="pomo-btn-group">
              <button type="button" class="pomo-start-btn" id="pomoToggleBtn">${pomoRunning ? "Pause" : "Start"}</button>
              <button type="button" class="pomo-reset-btn" id="pomoResetBtn" title="Reset Timer">↺</button>
            </div>
          </div>
          <div class="pomo-dots-row">${segs}</div>
          <div class="water-row">
            <span>${waterText}</span>
            <button type="button" class="water-add-btn" id="waterAddBtn">+1</button>
          </div>
        `;
      } else if (wId === "calculator") {
        tile.classList.add("calc-tile");
        const isSci = state.widgetConfig.calculator.scientific;
        const keys = isSci
          ? ["C", "÷", "×", "⌫", "√", "7", "8", "9", "-", "^", "4", "5", "6", "+", "π", "1", "2", "3", "0", "="]
          : ["C", "÷", "×", "⌫", "7", "8", "9", "-", "4", "5", "6", "+", "1", "2", "3", "="];
        const btns = keys
          .map((k) => {
            const cls = k === "="
              ? "calc-key eq"
              : ["÷", "×", "-", "+", "C", "⌫", "√", "^", "π"].includes(k)
                ? "calc-key op"
                : "calc-key";
            return `<button type="button" class="${cls}" data-key="${k}">${k}</button>`;
          })
          .join("");
        tile.innerHTML = `
          <div class="calc-screen" id="calcScreen">${escapeHtml(calcExpr)}</div>
          <div class="calc-keys ${isSci ? "is-sci" : ""}">${btns}</div>
        `;
      } else if (wId === "note") {
        tile.classList.add("note-tile");
        tile.innerHTML = `
          <textarea class="note-textarea" id="widgetNoteInput" placeholder="Quick scratchpad...">${escapeHtml(state.widgetConfig.note.text)}</textarea>
        `;
      } else if (wId === "countdown") {
        tile.classList.add("countdown-tile");
        const cd = state.widgetConfig.countdown;
        const targetLabel = cd.target ? cd.target.replace("T", " ") : "";
        tile.innerHTML = `
          <span class="cd-label">${escapeHtml(cd.title)}</span>
          <span class="cd-big" id="cdBigDisplay">${computeCountdownText(cd.target)}</span>
          <span class="cd-sub">${escapeHtml(targetLabel)}</span>
        `;
      } else if (wId === "sysmon") {
        tile.classList.add("sysmon-tile");
        const modeLabel = window.MochiDesktopBridge.isNative ? "Native OS" : "Bridge Ready";
        tile.innerHTML = `
          <div class="sys-header">
            <span>System Load</span>
            <span class="sys-badge">${modeLabel}</span>
          </div>
          <div class="sys-bars">
            <div class="sys-row">
              <div class="sys-row-top"><span>CPU (${navigator.hardwareConcurrency || 8}T)</span><span id="sysCpuVal">24%</span></div>
              <div class="sys-track"><div class="sys-fill" id="sysCpuBar" style="width:24%"></div></div>
            </div>
            <div class="sys-row">
              <div class="sys-row-top"><span>Memory</span><span id="sysMemVal">38%</span></div>
              <div class="sys-track"><div class="sys-fill" id="sysMemBar" style="width:38%;background:#38bdf8"></div></div>
            </div>
          </div>
        `;
      } else if (wId === "currency") {
        tile.classList.add("fx-tile");
        const fx = state.widgetConfig.currency;
        const currencies = ["USD", "TWD", "IDR", "JPY", "EUR"];
        const converted = ((fx.amount || 0) / (fxRates[fx.from] || 1)) * (fxRates[fx.to] || 1);
        const formattedOut = converted >= 1000 ? converted.toLocaleString("en-US", { maximumFractionDigits: 0 }) : converted.toFixed(2);
        tile.innerHTML = `
          <div class="fx-row">
            <input type="number" class="fx-input" id="fxAmountInput" value="${fx.amount}" min="0" step="any" />
            <select class="fx-select" id="fxFromSelect">
              ${currencies.map((c) => `<option value="${c}" ${fx.from === c ? "selected" : ""}>${c}</option>`).join("")}
            </select>
          </div>
          <div class="fx-mid">
            <span>1 ${fx.from} ≈ ${((fxRates[fx.to] || 1) / (fxRates[fx.from] || 1)).toFixed(2)} ${fx.to}</span>
            <button type="button" class="mini-chip-action" id="fxSwapBtn" title="Swap currencies">⇅</button>
          </div>
          <div class="fx-row">
            <span class="fx-input" style="user-select:text">${formattedOut}</span>
            <select class="fx-select" id="fxToSelect">
              ${currencies.map((c) => `<option value="${c}" ${fx.to === c ? "selected" : ""}>${c}</option>`).join("")}
            </select>
          </div>
        `;
      } else if (wId === "habit") {
        tile.classList.add("habit-tile");
        const hCfg = state.widgetConfig.habit;
        const items = hCfg.items || [];
        const doneAll = items.length > 0 && items.every((x) => x.done);
        tile.innerHTML = `
          <div class="habit-head">
            <span>Daily Habits</span>
            <span class="habit-streak">🔥 ${(hCfg.streak || 0) + (doneAll ? 1 : 0)}d</span>
          </div>
          ${
            items.length
              ? `<div class="habit-grid">
                  ${items
                    .map(
                      (item, idx) => `<button type="button" class="habit-btn ${item.done ? "is-done" : ""}" data-hidx="${idx}">${item.done ? "✓ " : ""}${escapeHtml(item.label)}</button>`
                    )
                    .join("")}
                </div>`
              : `<div class="zh-empty-prompt"><span>No habits yet — add in Settings</span></div>`
          }
        `;
      } else if (wId === "breathe") {
        tile.classList.add("breathe-tile");
        const orbCls = breathePhase === "Inhale" ? "is-inhale" : breathePhase === "Exhale" ? "is-exhale" : "";
        tile.innerHTML = `
          <span class="breathe-phase" id="breathePhaseText">${breathePhase}</span>
          <div class="breathe-orb ${orbCls}" id="breatheOrb">${breatheCount}</div>
          <button type="button" class="mini-chip-action" id="breatheToggleBtn">${breatheRunning ? "Stop" : "Start 4-7-8"}</button>
        `;
      } else if (wId === "colorpicker") {
        tile.classList.add("color-tile");
        const hex = state.widgetConfig.colorpicker.hex || "#30D158";
        const swatches = ["#30D158", "#38BDF8", "#8B5CF6", "#F472B6", "#F59E0B"];
        tile.innerHTML = `
          <div class="color-preview-bar" style="background:${escapeHtml(hex)}">
            <span>${escapeHtml(hex.toUpperCase())}</span>
            <button type="button" class="mini-chip-action" style="background:rgba(0,0,0,0.35);color:#fff" id="copyHexBtn">Copy</button>
          </div>
          <div class="color-actions">
            <div class="swatch-dots">
              ${swatches.map((s) => `<button type="button" class="swatch-dot" data-swatch="${s}" style="background:${s}" title="${s}"></button>`).join("")}
            </div>
            <button type="button" class="mini-chip-action" id="eyeDropperBtn" title="Sample screen color">Pick</button>
          </div>
        `;
      } else if (wId === "translator") {
        tile.classList.add("zh-tile");
        const cards = state.widgetConfig.translator.cards || [];
        if (!cards.length) {
          tile.innerHTML = `<div class="zh-empty-prompt"><span>No cards yet — add in Settings</span></div>`;
        } else {
          const card = cards[state.widgetConfig.translator.index % cards.length];
          tile.innerHTML = `
            <div class="zh-top">
              <span class="zh-hanzi">${escapeHtml(card.hanzi)}</span>
              <span class="zh-zhuyin">${escapeHtml(card.zhuyin)}</span>
            </div>
            <div class="zh-pinyin">${escapeHtml(card.pinyin)}</div>
            <div class="zh-bottom">
              <span class="zh-meaning">${escapeHtml(card.meaning)}</span>
              <div style="display:flex;gap:3px">
                <button type="button" class="mini-chip-action" id="zhSpeakBtn" title="Pronounce">🔊</button>
                <button type="button" class="mini-chip-action" id="zhNextBtn" title="Next Card">→</button>
              </div>
            </div>
          `;
        }
      }

      grid.appendChild(tile);
    });

    updateClocks();
    refreshSysMonTelemetry();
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
              pomoSeconds = state.widgetConfig.pomodoro.focusMins * 60;
              mochibar.classList.remove("is-focus");
              if (state.widgetConfig.pomodoro.chime) playChime();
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

    const pomoReset = $("pomoResetBtn");
    if (pomoReset) {
      pomoReset.addEventListener("click", () => {
        clearInterval(pomoInterval);
        pomoRunning = false;
        mochibar.classList.remove("is-focus");
        pomoSeconds = state.widgetConfig.pomodoro.focusMins * 60;
        renderWidgets();
      });
    }

    const waterBtn = $("waterAddBtn");
    if (waterBtn) {
      waterBtn.addEventListener("click", () => {
        const goal = state.widgetConfig.pomodoro.waterGoal;
        state.waterCups = state.waterCups >= goal ? 0 : state.waterCups + 1;
        saveState();
        renderWidgets();
      });
    }

    const noteInput = $("widgetNoteInput");
    if (noteInput) {
      noteInput.addEventListener("input", (e) => {
        state.widgetConfig.note.text = e.target.value;
        saveState();
      });
    }

    const fxAmt = $("fxAmountInput");
    if (fxAmt) {
      fxAmt.addEventListener("change", (e) => {
        state.widgetConfig.currency.amount = Math.max(0, Number(e.target.value) || 0);
        saveState();
        renderWidgets();
      });
      $("fxFromSelect").addEventListener("change", (e) => {
        state.widgetConfig.currency.from = e.target.value;
        saveState();
        renderWidgets();
      });
      $("fxToSelect").addEventListener("change", (e) => {
        state.widgetConfig.currency.to = e.target.value;
        saveState();
        renderWidgets();
      });
      $("fxSwapBtn").addEventListener("click", () => {
        const tmp = state.widgetConfig.currency.from;
        state.widgetConfig.currency.from = state.widgetConfig.currency.to;
        state.widgetConfig.currency.to = tmp;
        saveState();
        renderWidgets();
      });
    }

    document.querySelectorAll("[data-hidx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = state.widgetConfig.habit.items[Number(btn.dataset.hidx)];
        if (item) {
          item.done = !item.done;
          saveState();
          renderWidgets();
        }
      });
    });

    const breatheBtn = $("breatheToggleBtn");
    if (breatheBtn) {
      breatheBtn.addEventListener("click", () => {
        if (breatheRunning) {
          clearInterval(breatheTimer);
          breatheRunning = false;
          breathePhase = "Ready";
          breatheCount = "4·7·8";
          renderWidgets();
          return;
        }
        breatheRunning = true;
        let step = 0;
        const phases = [
          { name: "Inhale", secs: 4 },
          { name: "Hold", secs: 7 },
          { name: "Exhale", secs: 8 },
        ];
        let rem = phases[0].secs;
        breathePhase = phases[0].name;
        breatheCount = `${rem}s`;
        renderWidgets();

        breatheTimer = setInterval(() => {
          rem -= 1;
          if (rem <= 0) {
            step = (step + 1) % phases.length;
            rem = phases[step].secs;
            breathePhase = phases[step].name;
          }
          breatheCount = `${rem}s`;
          const pText = $("breathePhaseText");
          const orb = $("breatheOrb");
          if (pText && orb) {
            pText.textContent = breathePhase;
            orb.textContent = breatheCount;
            orb.classList.toggle("is-inhale", breathePhase === "Inhale");
            orb.classList.toggle("is-exhale", breathePhase === "Exhale");
          }
        }, 1000);
      });
    }

    const copyHexBtn = $("copyHexBtn");
    if (copyHexBtn) {
      copyHexBtn.addEventListener("click", () => {
        navigator.clipboard?.writeText(state.widgetConfig.colorpicker.hex).catch(() => {});
        showToast(`Copied ${state.widgetConfig.colorpicker.hex}`);
      });
      document.querySelectorAll("[data-swatch]").forEach((dot) => {
        dot.addEventListener("click", () => {
          state.widgetConfig.colorpicker.hex = dot.dataset.swatch;
          saveState();
          renderWidgets();
        });
      });
      $("eyeDropperBtn").addEventListener("click", async () => {
        if (window.MochiDesktopBridge?.isNative && typeof window.MochiDesktopBridge.pickScreenColor === "function") {
          const hex = await window.MochiDesktopBridge.pickScreenColor();
          if (hex) {
            state.widgetConfig.colorpicker.hex = hex.toUpperCase();
            saveState();
            renderWidgets();
            showToast(`Copied ${hex.toUpperCase()}`);
          }
          return;
        }
        if ("EyeDropper" in window) {
          try {
            const dropper = new window.EyeDropper();
            const res = await dropper.open();
            state.widgetConfig.colorpicker.hex = res.sRGBHex.toUpperCase();
            saveState();
            renderWidgets();
            showToast(`Picked ${res.sRGBHex}`);
          } catch {}
        } else {
          const rand = `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0").toUpperCase()}`;
          state.widgetConfig.colorpicker.hex = rand;
          saveState();
          renderWidgets();
        }
      });
    }

    const zhNextBtn = $("zhNextBtn");
    if (zhNextBtn) {
      zhNextBtn.addEventListener("click", () => {
        const cards = state.widgetConfig.translator.cards || [];
        if (!cards.length) return;
        state.widgetConfig.translator.index = (state.widgetConfig.translator.index + 1) % cards.length;
        saveState();
        renderWidgets();
      });
      $("zhSpeakBtn").addEventListener("click", () => {
        const cards = state.widgetConfig.translator.cards || [];
        if (!cards.length) return;
        const card = cards[state.widgetConfig.translator.index % cards.length];
        if ("speechSynthesis" in window) {
          const utter = new SpeechSynthesisUtterance(card.hanzi);
          utter.lang = "zh-TW";
          utter.rate = 0.9;
          window.speechSynthesis.speak(utter);
        }
      });
    }

    document.querySelectorAll(".calc-key").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.key;
        if (k === "C") {
          calcExpr = "0";
        } else if (k === "⌫") {
          calcExpr = calcExpr.length > 1 ? calcExpr.slice(0, -1) : "0";
        } else if (k === "√") {
          const val = evaluateMath(calcExpr);
          calcExpr = val !== null && val >= 0 ? String(Math.round(Math.sqrt(val) * 100000) / 100000) : "Error";
        } else if (k === "=") {
          const res = evaluateMath(calcExpr);
          calcExpr = res !== null ? String(res) : "Error";
          if (res !== null && state.widgetConfig.calculator.copyOnEquals) {
            navigator.clipboard?.writeText(calcExpr).catch(() => {});
            showToast("Copied result");
          }
        } else {
          calcExpr = calcExpr === "0" || calcExpr === "Error" ? k : calcExpr + k;
        }
        const screen = $("calcScreen");
        if (screen) screen.textContent = calcExpr;
      });
    });
  }

  /* ========================================================================
     5. Offline Web Audio Synth + Custom Local Audio Import & Synced Lyrics
     ======================================================================== */

  function ensureAudio() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = Number($("volumeSlider").value) * 0.22;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function playChime() {
    ensureAudio();
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.0001, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.25, now + i * 0.12 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.12 + 0.6);
      osc.connect(gain);
      gain.connect(masterGain);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.65);
    });
  }

  function playWarmChord(freqs) {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    const mood = state.media.synthMood || "rhodes";
    freqs.forEach((f, idx) => {
      const osc = audioCtx.createOscillator();
      const filter = audioCtx.createBiquadFilter();
      const env = audioCtx.createGain();

      osc.type = mood === "musicbox" ? "sine" : mood === "pad" ? "sawtooth" : idx % 2 === 0 ? "triangle" : "sine";
      osc.frequency.setValueAtTime(mood === "musicbox" ? f * 2 : f, now);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(mood === "pad" ? 540 : 920, now);

      const attack = mood === "musicbox" ? 0.03 : 0.18;
      const release = mood === "musicbox" ? 1.1 : 1.85;
      env.gain.setValueAtTime(0.0001, now);
      env.gain.exponentialRampToValueAtTime(0.22 / freqs.length, now + attack);
      env.gain.exponentialRampToValueAtTime(0.0001, now + release);

      osc.connect(filter);
      filter.connect(env);
      env.connect(masterGain);

      osc.start(now);
      osc.stop(now + release + 0.05);
    });
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function formatSourceApp(rawId) {
    if (!rawId) return "System Media";
    const base = String(rawId).split("!").pop().replace(/\.exe$/i, "");
    if (/spotify/i.test(base)) return "Spotify";
    if (/msedge/i.test(base)) return "Edge";
    if (/chrome/i.test(base)) return "Chrome";
    if (/firefox/i.test(base)) return "Firefox";
    if (/applemusic|itunes/i.test(base)) return "Apple Music";
    if (/vlc/i.test(base)) return "VLC";
    return base.slice(0, 18);
  }

  function parseLrcTimestamps(lrcText) {
    const out = [];
    String(lrcText || "")
      .split(/\r?\n/)
      .forEach((line) => {
        const match = line.match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/);
        if (!match) return;
        const mins = Number(match[1]);
        const secs = Number(match[2]);
        const frac = match[3] ? Number(`0.${match[3]}`) : 0;
        const text = match[4].trim();
        if (text) out.push({ t: mins * 60 + secs + frac, text });
      });
    out.sort((a, b) => a.t - b.t);
    return out;
  }

  async function fetchLyricsForTrack(title, artist) {
    const cleanTitle = (title || "").trim();
    const cleanArtist = (artist || "").trim();
    const key = `${cleanTitle}::${cleanArtist}`;
    currentLyricsKey = key;

    if (!cleanTitle) {
      currentLyricsMode = "none";
      currentLyricsLines = [];
      syncMusicUI();
      return;
    }

    if (lyricsCache.has(key)) {
      const cached = lyricsCache.get(key);
      currentLyricsMode = cached.mode;
      currentLyricsLines = cached.lines;
      syncMusicUI();
      return;
    }

    currentLyricsMode = "loading";
    currentLyricsLines = [];
    syncMusicUI();

    try {
      let record = null;
      const getUrl = `https://lrclib.net/api/get?track_name=${encodeURIComponent(cleanTitle)}&artist_name=${encodeURIComponent(cleanArtist)}`;
      const res = await fetch(getUrl);
      if (res.ok) {
        const json = await res.json();
        if (json && (json.syncedLyrics || json.plainLyrics)) record = json;
      }
      if (!record) {
        const q = encodeURIComponent(`${cleanTitle} ${cleanArtist}`.trim());
        const sRes = await fetch(`https://lrclib.net/api/search?q=${q}`);
        if (sRes.ok) {
          const list = await sRes.json();
          if (Array.isArray(list)) {
            record = list.find((item) => item?.syncedLyrics) || list.find((item) => item?.plainLyrics) || null;
          }
        }
      }

      let result = { mode: "none", lines: [] };
      if (record?.syncedLyrics) {
        const parsed = parseLrcTimestamps(record.syncedLyrics);
        if (parsed.length) result = { mode: "synced", lines: parsed };
      } else if (record?.plainLyrics) {
        const plain = record.plainLyrics
          .split(/\r?\n/)
          .map((s) => s.trim())
          .filter(Boolean)
          .map((text) => ({ t: null, text }));
        if (plain.length) result = { mode: "plain", lines: plain };
      }

      lyricsCache.set(key, result);
      if (currentLyricsKey === key) {
        currentLyricsMode = result.mode;
        currentLyricsLines = result.lines;
        syncMusicUI();
      }
    } catch {
      const fallback = { mode: "none", lines: [] };
      lyricsCache.set(key, fallback);
      if (currentLyricsKey === key) {
        currentLyricsMode = "none";
        currentLyricsLines = [];
        syncMusicUI();
      }
    }
  }

  function renderCoverArtVisual(thumbUrl) {
    const coverBtn = $("coverArtBtn");
    if (!coverBtn) return;
    coverBtn.style.overflow = "hidden";
    if (thumbUrl) {
      let img = coverBtn.querySelector("img.cover-thumb-img");
      if (!img) {
        coverBtn.innerHTML = "";
        img = document.createElement("img");
        img.className = "cover-thumb-img";
        img.alt = "";
        img.style.width = "100%";
        img.style.height = "100%";
        img.style.objectFit = "cover";
        img.style.borderRadius = "inherit";
        img.style.display = "block";
        coverBtn.appendChild(img);
      }
      if (img.src !== thumbUrl) {
        img.src = thumbUrl;
      }
    } else if (!coverBtn.querySelector(".cover-vinyl")) {
      coverBtn.innerHTML = '<span class="cover-vinyl"></span>';
    }
  }

  function applySystemMediaUpdate(data) {
    const prevKey = `${systemMedia.title}::${systemMedia.artist}`;
    const incomingThumb = typeof data?.thumbnail === "string" ? data.thumbnail : "";
    const sameTrack = `${data?.title || ""}::${data?.artist || ""}` === prevKey;

    systemMedia = {
      title: data?.title || "",
      artist: data?.artist || "",
      album: data?.album || "",
      status: data?.status || "Closed",
      sourceApp: data?.sourceApp || "",
      position: Number(data?.position) || 0,
      duration: Number(data?.duration) || 0,
      thumbnail: incomingThumb || (sameTrack ? systemMedia.thumbnail : ""),
    };
    smtcPositionBase = systemMedia.position;
    smtcLastUpdateAt = Date.now();

    const nextKey = `${systemMedia.title}::${systemMedia.artist}`;
    if (nextKey !== prevKey) {
      if (systemMedia.title) usingLocalAudio = false;
      fetchLyricsForTrack(systemMedia.title, systemMedia.artist);
    }
    syncMusicUI();
  }

  function syncMusicUI() {
    const nativeSmtcMode = Boolean(window.MochiDesktopBridge?.isNative && !usingLocalAudio);
    const playBtn = $("playPauseBtn");
    const lyricsBtn = $("lyricsToggleBtn");
    const feed = $("lyricsFeed");
    const scrubber = $("musicScrubber");
    const dotsWrap = $("trackSelectorDots");
    const speedBtn = $("speedCycleBtn");

    if (nativeSmtcMode) {
      dotsWrap.hidden = true;
      speedBtn.hidden = true;

      if (!systemMedia.title) {
        isPlaying = false;
        $("trackName").textContent = "Nothing Playing";
        $("trackSub").textContent = "Play audio in Spotify, YouTube, or any app";
        renderCoverArtVisual("");
        $("coverArtBtn").style.background = "linear-gradient(135deg, #1c1d24, #121318)";
        $("notchAmbientGlow").style.setProperty("--ambient-glow", "rgba(48, 209, 88, 0)");
        playBtn.classList.remove("is-playing");
        mochibar.classList.remove("is-playing");

        scrubber.max = 100;
        scrubber.value = 0;
        $("timeElapsed").textContent = "00:00";
        $("timeRemaining").textContent = "-00:00";

        lyricsBtn.disabled = true;
        lyricsBtn.classList.add("is-disabled");
        feed.innerHTML = `<div class="lyric-line">No lyrics available</div>`;
        return;
      }

      isPlaying = systemMedia.status === "Playing";
      const dur = systemMedia.duration > 0 ? systemMedia.duration : 180;
      const livePos = isPlaying
        ? Math.min(dur, smtcPositionBase + (Date.now() - smtcLastUpdateAt) / 1000)
        : Math.min(dur, smtcPositionBase);

      const subOwner = systemMedia.artist || formatSourceApp(systemMedia.sourceApp);
      $("trackName").textContent = systemMedia.title;
      $("trackSub").textContent = `${isPlaying ? "Now Playing" : "Paused"} · ${subOwner}`;
      renderCoverArtVisual(systemMedia.thumbnail);
      $("coverArtBtn").style.background = systemMedia.thumbnail
        ? "#121318"
        : "linear-gradient(135deg, #312e81, #0f766e)";
      $("notchAmbientGlow").style.setProperty("--ambient-glow", isPlaying ? "rgba(56, 189, 248, 0.28)" : "rgba(48, 209, 88, 0)");

      playBtn.classList.toggle("is-playing", isPlaying);
      mochibar.classList.toggle("is-playing", isPlaying);

      scrubber.max = dur;
      scrubber.value = livePos;
      $("timeElapsed").textContent = formatTime(livePos);
      $("timeRemaining").textContent = `-${formatTime(Math.max(0, dur - livePos))}`;

      if (currentLyricsMode === "none") {
        lyricsBtn.disabled = true;
        lyricsBtn.classList.add("is-disabled");
        feed.innerHTML = `<div class="lyric-line">No lyrics available</div>`;
      } else if (currentLyricsMode === "loading") {
        lyricsBtn.disabled = false;
        lyricsBtn.classList.remove("is-disabled");
        feed.innerHTML = `<div class="lyric-line">Searching lyrics...</div>`;
      } else {
        lyricsBtn.disabled = false;
        lyricsBtn.classList.remove("is-disabled");
        let activeIdx = -1;
        if (currentLyricsMode === "synced") {
          currentLyricsLines.forEach((line, idx) => {
            if (livePos >= line.t) activeIdx = idx;
          });
        }
        feed.innerHTML = currentLyricsLines
          .map((line, idx) => `<div class="lyric-line ${idx === activeIdx ? "is-active" : ""}">${escapeHtml(line.text)}</div>`)
          .join("");
        const activeLineEl = feed.querySelector(".lyric-line.is-active");
        if (activeLineEl && lyricsOpen) {
          feed.scrollTop = Math.max(
            0,
            activeLineEl.offsetTop - feed.clientHeight / 2 + activeLineEl.clientHeight / 2
          );
        }
      }
      return;
    }

    // Web-demo / imported local audio fallback
    dotsWrap.hidden = false;
    speedBtn.hidden = false;
    lyricsBtn.disabled = false;
    lyricsBtn.classList.remove("is-disabled");
    renderCoverArtVisual("");

    const track = tracks[trackIndex];
    const dur = track.audioUrl && Number.isFinite(htmlAudio.duration) ? htmlAudio.duration : track.duration;
    $("trackName").textContent = track.title;
    $("trackSub").textContent = isPlaying ? `Now Playing · ${track.artist}` : `Paused · ${track.artist}`;
    $("coverArtBtn").style.background = track.cover;
    $("notchAmbientGlow").style.setProperty("--ambient-glow", track.accent);
    speedBtn.textContent = `${state.media.playbackSpeed || 1}x`;

    playBtn.classList.toggle("is-playing", isPlaying);
    mochibar.classList.toggle("is-playing", isPlaying);

    scrubber.max = dur || 48;
    scrubber.value = Math.min(trackElapsed, dur || 48);
    $("timeElapsed").textContent = formatTime(trackElapsed);
    $("timeRemaining").textContent = `-${formatTime(Math.max(0, (dur || 48) - trackElapsed))}`;

    dotsWrap.innerHTML = tracks
      .map((_, i) => `<button type="button" class="track-dot-btn ${i === trackIndex ? "is-active" : ""}" data-tidx="${i}" aria-label="Track ${i + 1}"></button>`)
      .join("");
    dotsWrap.querySelectorAll(".track-dot-btn").forEach((b) => {
      b.addEventListener("click", () => selectTrack(Number(b.dataset.tidx)));
    });

    let activeIdx = 0;
    track.lyrics.forEach((line, idx) => {
      if (trackElapsed >= line.t) activeIdx = idx;
    });
    feed.innerHTML = track.lyrics
      .map((line, idx) => `<div class="lyric-line ${idx === activeIdx ? "is-active" : ""}">${escapeHtml(line.text)}</div>`)
      .join("");
    const activeLineEl = feed.querySelector(".lyric-line.is-active");
    if (activeLineEl && lyricsOpen) {
      feed.scrollTop = Math.max(
        0,
        activeLineEl.offsetTop - feed.clientHeight / 2 + activeLineEl.clientHeight / 2
      );
    }
  }

  function togglePlayback(forcePlay) {
    if (window.MochiDesktopBridge?.isNative && !usingLocalAudio) {
      if (systemMedia.title) {
        const nextStatus = typeof forcePlay === "boolean"
          ? (forcePlay ? "Playing" : "Paused")
          : (systemMedia.status === "Playing" ? "Paused" : "Playing");
        if (systemMedia.status === "Playing" && nextStatus === "Paused") {
          smtcPositionBase = Math.min(
            systemMedia.duration || 180,
            smtcPositionBase + (Date.now() - smtcLastUpdateAt) / 1000
          );
        }
        smtcLastUpdateAt = Date.now();
        systemMedia.status = nextStatus;
        syncMusicUI();
      }
      window.MochiDesktopBridge.mediaControl?.("TOGGLE");
      return;
    }
    const nextState = typeof forcePlay === "boolean" ? forcePlay : !isPlaying;
    isPlaying = nextState;
    clearInterval(audioTick);
    htmlAudio.pause();

    const track = tracks[trackIndex];
    const speed = state.media.playbackSpeed || 1;

    if (isPlaying) {
      if (track.audioUrl) {
        if (htmlAudio.src !== track.audioUrl) htmlAudio.src = track.audioUrl;
        htmlAudio.currentTime = trackElapsed;
        htmlAudio.playbackRate = speed;
        htmlAudio.volume = Number($("volumeSlider").value);
        htmlAudio.play().catch(() => {});
        audioTick = setInterval(() => {
          trackElapsed = htmlAudio.currentTime;
          if (htmlAudio.ended) {
            trackElapsed = 0;
            if (state.media.autoAdvance) {
              selectTrack(trackIndex + 1);
              return;
            }
          }
          syncMusicUI();
        }, 300);
      } else {
        ensureAudio();
        const triggerChord = () => {
          const t = tracks[trackIndex];
          playWarmChord(t.chords[chordStep % t.chords.length]);
          chordStep += 1;
        };
        triggerChord();
        let subTick = 0;
        audioTick = setInterval(() => {
          trackElapsed += 0.5 * speed;
          subTick += 1;
          if (trackElapsed >= tracks[trackIndex].duration) {
            trackElapsed = 0;
            chordStep = 0;
            if (state.media.autoAdvance) {
              selectTrack(trackIndex + 1);
              return;
            }
          }
          if (subTick % 4 === 0) triggerChord();
          syncMusicUI();
        }, 500);
      }
    }
    syncMusicUI();
  }

  function selectTrack(idx) {
    if (window.MochiDesktopBridge?.isNative && !usingLocalAudio) {
      window.MochiDesktopBridge.mediaControl?.(idx > trackIndex ? "NEXT" : "PREV");
      return;
    }
    trackIndex = ((idx % tracks.length) + tracks.length) % tracks.length;
    trackElapsed = 0;
    chordStep = 0;
    if (isPlaying) togglePlayback(true);
    else syncMusicUI();
  }

  /* ========================================================================
     6. TodoList, File Shelf & Clipboard
     ======================================================================== */

  function renderTodos() {
    const doneCount = state.todos.filter((t) => t.done).length;
    $("todoRatio").textContent = `${doneCount}/${state.todos.length}`;
    const scroll = $("todoScroll");

    const filtered = state.todos.filter((t) => {
      if (todoFilter === "active") return !t.done;
      if (todoFilter === "done") return t.done;
      return true;
    });

    if (!filtered.length) {
      scroll.innerHTML = `<div class="empty-state-box"><span>No ${todoFilter === "all" ? "" : todoFilter + " "}tasks</span></div>`;
      return;
    }

    scroll.innerHTML = filtered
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

  function getShelfIconMeta(item) {
    const rawExt = (item.type || item.name?.split(".").pop() || "FILE").toUpperCase();
    const nameExt = (item.name?.split(".").pop() || "").toUpperCase();
    const isUrl = rawExt === "URL" || rawExt === "LINK" || Boolean(item.url);

    if (rawExt === "PDF" || nameExt === "PDF") {
      return {
        cls: "is-pdf",
        ext: "PDF",
        svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="15" x2="15" y2="15"/></svg>`,
      };
    }
    if (["JS", "TS", "JSX", "TSX", "PY", "C", "CPP", "H", "HTML", "CSS", "JSON"].includes(rawExt) || ["JS", "PY", "C", "CPP", "HTML", "CSS", "JSON"].includes(nameExt)) {
      return {
        cls: "is-code",
        ext: rawExt === "URL" ? nameExt : rawExt,
        svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
      };
    }
    if (isUrl) {
      return {
        cls: "is-url",
        ext: "URL",
        svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>`,
      };
    }
    if (["DOC", "DOCX", "TXT", "MD", "CSV", "RTF"].includes(rawExt) || ["DOC", "DOCX", "TXT", "MD", "CSV"].includes(nameExt)) {
      return {
        cls: "is-doc",
        ext: rawExt,
        svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>`,
      };
    }
    if (item.mime?.startsWith("image/") || ["PNG", "JPG", "JPEG", "GIF", "WEBP", "SVG"].includes(rawExt)) {
      return {
        cls: "is-img",
        ext: rawExt,
        svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
      };
    }
    return {
      cls: "is-other",
      ext: rawExt.slice(0, 4),
      svg: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>`,
    };
  }

  async function openShelfPreview(item) {
    if (!item) return;

    if (item.nativePath && window.MochiDesktopBridge?.isNative && typeof window.MochiDesktopBridge.openPath === "function") {
      const err = await window.MochiDesktopBridge.openPath(item.nativePath);
      if (!err) return;
    }
    if (item.url && window.MochiDesktopBridge?.isNative && typeof window.MochiDesktopBridge.openExternal === "function") {
      await window.MochiDesktopBridge.openExternal(item.url);
      return;
    }

    $("previewHeading").textContent = item.name;
    const body = $("previewContent");
    const storedData = item.hasBlob ? await idbGet(`shelf_${item.id}`) : null;

    if (storedData && typeof storedData === "string" && storedData.startsWith("data:application/pdf")) {
      body.innerHTML = `<iframe src="${storedData}" style="width:100%;height:260px;border:none;border-radius:8px"></iframe>`;
    } else if (storedData && item.mime?.startsWith("image/") && storedData.startsWith("data:image/")) {
      body.innerHTML = `<img src="${storedData}" alt="${escapeHtml(item.name)}" />`;
    } else if (item.url) {
      body.innerHTML = `<p>Link saved on Shelf:</p><p style="margin-top:8px"><a href="${escapeHtml(item.url)}" target="_blank" rel="noopener" style="color:#38bdf8">${escapeHtml(item.url)}</a></p>`;
    } else if (typeof storedData === "string" && storedData.startsWith("data:")) {
      body.textContent = `Binary file ready: ${item.name}. Use Download to save or open.`;
    } else {
      body.textContent = storedData || item.content || `File ready: ${item.name}`;
    }
    $("previewModal").classList.add("is-open");
  }

  function renderShelf() {
    const dropBox = $("shelfDropBox");
    const scroll = $("shelfScroll");

    if (!state.shelf.length) {
      if (dropBox) dropBox.hidden = false;
      scroll.hidden = true;
      scroll.innerHTML = "";
      return;
    }

    if (dropBox) dropBox.hidden = true;
    scroll.hidden = false;

    const tilesHtml = state.shelf
      .map((item) => {
        const meta = getShelfIconMeta(item);
        return `
          <div class="shelf-tile" data-tile-id="${item.id}" tabindex="0" title="${escapeHtml(item.name)}">
            <div class="shelf-tile-actions">
              <button type="button" class="shelf-act-btn" data-preview="${item.id}" title="Preview">Open</button>
              <button type="button" class="shelf-act-btn" data-copy-shelf="${item.id}" title="Copy link or text">Copy</button>
              <button type="button" class="shelf-act-btn" data-dl-shelf="${item.id}" title="Download">⬇</button>
              <button type="button" class="shelf-act-btn is-danger" data-rm-shelf="${item.id}" title="Remove">✕</button>
            </div>
            <div class="shelf-tile-icon ${meta.cls}" data-thumb-id="${item.id}">
              ${meta.svg}
              <span class="shelf-tile-ext">${escapeHtml(meta.ext)}</span>
            </div>
            <span class="shelf-tile-name">${escapeHtml(item.name)}</span>
          </div>`;
      })
      .join("");

    scroll.innerHTML = `
      <div class="shelf-icon-grid">
        ${tilesHtml}
        <button type="button" class="shelf-add-tile" id="shelfAddTile" title="Add files to Shelf">
          <span class="shelf-add-plus">+</span>
          <span class="shelf-tile-name">Add</span>
        </button>
      </div>
    `;

    state.shelf.forEach(async (item) => {
      if (!item.hasBlob || !item.mime?.startsWith("image/")) return;
      const storedData = await idbGet(`shelf_${item.id}`);
      const iconEl = scroll.querySelector(`.shelf-tile-icon[data-thumb-id="${item.id}"]`);
      if (storedData && typeof storedData === "string" && storedData.startsWith("data:image/") && iconEl?.isConnected) {
        iconEl.innerHTML = `<img class="shelf-thumb" src="${storedData}" alt="${escapeHtml(item.name)}" />`;
      }
    });

    const addTile = $("shelfAddTile");
    if (addTile) {
      addTile.addEventListener("click", () => $("shelfFilePicker")?.click());
    }

    scroll.querySelectorAll(".shelf-tile").forEach((tile) => {
      tile.addEventListener("click", (e) => {
        if (e.target.closest(".shelf-tile-actions")) return;
        const item = state.shelf.find((x) => x.id === tile.dataset.tileId);
        openShelfPreview(item);
      });
    });

    scroll.querySelectorAll("[data-preview]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const item = state.shelf.find((x) => x.id === btn.dataset.preview);
        openShelfPreview(item);
      });
    });

    scroll.querySelectorAll("[data-copy-shelf]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const item = state.shelf.find((x) => x.id === btn.dataset.copyShelf);
        if (!item) return;
        const storedData = item.hasBlob ? await idbGet(`shelf_${item.id}`) : null;
        const payload = item.url || (typeof storedData === "string" && !storedData.startsWith("data:") ? storedData : item.content || item.name);
        navigator.clipboard?.writeText(payload).catch(() => {});
        btn.textContent = "✓";
        setTimeout(() => (btn.textContent = "Copy"), 1200);
      });
    });

    scroll.querySelectorAll("[data-dl-shelf]").forEach((btn) => {
      btn.addEventListener("click", async (e) => {
        e.stopPropagation();
        const item = state.shelf.find((x) => x.id === btn.dataset.dlShelf);
        if (!item) return;
        const storedData = item.hasBlob ? await idbGet(`shelf_${item.id}`) : null;
        const a = document.createElement("a");
        if (storedData && storedData.startsWith("data:")) {
          a.href = storedData;
        } else {
          const textBlob = new Blob([storedData || item.url || item.content || item.name], { type: "text/plain" });
          a.href = URL.createObjectURL(textBlob);
        }
        a.download = item.url ? `${item.name}.txt` : item.name;
        a.click();
        showToast("Downloading...");
      });
    });

    scroll.querySelectorAll("[data-rm-shelf]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const id = btn.dataset.rmShelf;
        idbDelete(`shelf_${id}`);
        state.shelf = state.shelf.filter((x) => x.id !== id);
        saveState();
        renderShelf();
      });
    });
  }

  function handleFilesAdded(fileList) {
    Array.from(fileList).forEach((file) => {
      const ext = (file.name.split(".").pop() || "FILE").slice(0, 4);
      const id = `f_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const nativePath =
        (window.MochiDesktopBridge?.getPathForFile ? window.MochiDesktopBridge.getPathForFile(file) : null) ||
        file.path ||
        null;
      const entry = {
        id,
        name: file.name,
        type: ext,
        mime: file.type,
        nativePath,
        hasBlob: true,
        content: `${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`,
      };

      const reader = new FileReader();
      reader.onload = async () => {
        await idbSet(`shelf_${id}`, reader.result);
        if (file.type.startsWith("image/")) renderShelf();
      };
      if (file.type.startsWith("text/") || /\.(md|js|py|c|cpp|json|txt|csv|html|css)$/i.test(file.name)) {
        reader.readAsText(file);
      } else {
        reader.readAsDataURL(file);
      }

      state.shelf.unshift(entry);
    });
    saveState();
    renderShelf();
    goToSlide(3);
    peekExpand(2800);
    showToast(`${fileList.length} file(s) added`);
  }

  function addClipItem(text) {
    const max = state.clipboardConfig.maxItems || 25;
    state.clips.unshift({ id: `c_${Date.now()}`, text, pinned: false });
    const pinned = state.clips.filter((c) => c.pinned);
    const unpinned = state.clips.filter((c) => !c.pinned).slice(0, Math.max(1, max - pinned.length));
    state.clips = [...pinned, ...unpinned];
    saveState();
    renderClipboard();
  }

  function renderClipboard() {
    const scroll = $("clipScroll");
    const q = clipFilter.toLowerCase();
    const matching = state.clips.filter((c) => !q || c.text.toLowerCase().includes(q));

    if (!matching.length) {
      scroll.innerHTML = `<div class="empty-state-box"><span>No matching snippets</span></div>`;
      return;
    }

    const sorted = [
      ...matching.filter((c) => c.pinned),
      ...matching.filter((c) => !c.pinned),
    ];

    scroll.innerHTML = sorted
      .map(
        (c) => `
        <div class="clip-row ${c.pinned ? "is-pinned" : ""}">
          <span class="clip-code">${c.pinned ? "📌 " : ""}${escapeHtml(c.text)}</span>
          <div class="shelf-item-actions">
            <button type="button" class="mini-chip-action" data-pin-clip="${c.id}" title="Pin snippet">${c.pinned ? "Unpin" : "Pin"}</button>
            <button type="button" class="mini-chip-action" data-copy="${c.id}">Copy</button>
            <button type="button" class="mini-chip-action" data-del-clip="${c.id}">✕</button>
          </div>
        </div>`
      )
      .join("");

    scroll.querySelectorAll("[data-pin-clip]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const item = state.clips.find((x) => x.id === btn.dataset.pinClip);
        if (item) {
          item.pinned = !item.pinned;
          saveState();
          renderClipboard();
        }
      });
    });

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
     7. Apply All Personalization Layers
     ======================================================================== */

  async function applyPreferences() {
    const root = document.documentElement;
    root.setAttribute("data-skin", state.skin);
    root.style.setProperty("--notch-scale", String(state.scale));
    root.style.setProperty("--accent", state.accentColor);
    root.style.setProperty("--mochi-eye", state.mochi.eyeColor);
    root.style.setProperty("--mochi-cheek", hexToRgba(state.mochi.cheekColor, 0.58));

    const skinBaseRgb = {
      "black-sesame": [5, 5, 7],
      "frosted-obsidian": [16, 17, 22],
      "matcha-mist": [7, 13, 10],
      "sakura-dusk": [14, 7, 11],
    }[state.skin] || [5, 5, 7];

    const effectiveOpacity = state.skin === "frosted-obsidian" && state.glassOpacity === 1
      ? 0.86
      : state.glassOpacity;
    root.style.setProperty(
      "--notch-bg",
      `rgba(${skinBaseRgb[0]}, ${skinBaseRgb[1]}, ${skinBaseRgb[2]}, ${effectiveOpacity})`
    );

    mochibar.classList.toggle("is-floating", state.shellMode === "floating");
    mochibar.classList.toggle("is-translucent", effectiveOpacity < 0.98);
    mochibar.classList.toggle("no-mochi", !state.mochi.enabled);
    mochibar.classList.toggle("is-minimal", state.minimalNotch);
    mochibar.classList.toggle("no-ambient-glow", !state.ambientGlow);
    mochibar.setAttribute("data-eye-style", state.mochi.eyeStyle || "classic");

    ["prop-sprout", "prop-headband", "prop-headphones", "prop-crown"].forEach((c) =>
      mochibar.classList.remove(c)
    );
    if (state.mochi.accessory && !["auto", "none"].includes(state.mochi.accessory)) {
      mochibar.classList.add(`prop-${state.mochi.accessory}`);
    }
    mochiFace.title = state.mochi.name || "Mochi";

    const stage = $("desktopStage");
    stage.setAttribute("data-wallpaper", state.desktop.wallpaper);
    root.style.setProperty("--orb-opacity", String(state.desktop.orbOpacity));
    root.style.setProperty("--wallpaper-blur", `${state.desktop.wallpaperBlur}px`);
    root.style.setProperty("--wallpaper-dim", String(state.desktop.wallpaperDim));

    const customLayer = $("wallpaperCustomLayer");
    if (state.desktop.customMode === "gradient") {
      customLayer.style.backgroundImage = `linear-gradient(${state.desktop.gradAngle}deg, ${state.desktop.gradStart}, ${state.desktop.gradEnd})`;
      customLayer.classList.add("is-active");
    } else if (state.desktop.customMode === "image") {
      const imgData = await idbGet("custom_wallpaper");
      if (imgData) {
        customLayer.style.backgroundImage = `url("${imgData}")`;
        customLayer.classList.add("is-active");
      } else {
        customLayer.classList.remove("is-active");
      }
    } else {
      customLayer.classList.remove("is-active");
    }

    $("cornerHelpBtn").hidden = !state.desktop.showCornerPill;
    $("desktopStageBadge").hidden = !state.desktop.showStageBadge;
    $("stageBadgeTitle").textContent = state.desktop.stageTitle || "MochiBar Workspace";

    mochibar.classList.toggle("is-bar-off", !state.barEnabled);
    $("pinNotchBtn").setAttribute("aria-pressed", String(state.pinned));

    if (!state.barEnabled) {
      setNotchStage("mochi");
    } else if (state.pinned) {
      setNotchStage("big");
    } else if (isFullscreenStealthForced() && !isHoveringNotch) {
      setNotchStage("stealth");
    } else if (notchStage === "mochi") {
      scheduleIdleStealth();
    }
  }

  function hexToRgba(hex, alpha) {
    const clean = (hex || "#ff8aa8").replace("#", "");
    if (clean.length !== 6) return `rgba(255, 138, 168, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  /* ========================================================================
     8. macOS Settings Modal (All Layers + 12 Widgets)
     ======================================================================== */

  function renderSettingsTab(tab) {
    document.querySelectorAll(".rail-btn").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.tab === tab);
    });
    const titles = {
      general: "General & Startup",
      notch: "Notch & Living Mochi",
      widgets: "Widget Layout",
      clockweather: "Clock & Weather",
      focus: "Focus, Habits & Study",
      lists: "Todo & Clipboard",
    };
    $("settingsTitle").textContent = titles[tab] || "Settings";
    const body = $("settingsBody");
    const wCfg = state.widgetConfig;

    if (tab === "general") {
      body.innerHTML = `
        <div class="setting-group-label">Windows Desktop</div>
        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Show MochiBar</div>
              <div class="setting-info-sub">Turn the notch overlay on or off (Ctrl + Shift + Space)</div>
            </div>
            <label class="ios-switch"><input type="checkbox" id="optBarEnabled" ${state.barEnabled ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Launch at Windows Startup</div>
              <div class="setting-info-sub">Start MochiBar automatically when you sign in</div>
            </div>
            <label class="ios-switch"><input type="checkbox" id="optLaunchAtStartup"><span class="ios-slider"></span></label>
          </div>
        </div>

        <div class="setting-group-label">Global Shortcuts</div>
        <div class="setting-card">
          <div class="setting-row"><span class="setting-info-title">Pin / Expand Notch</span><kbd style="font-size:11px;color:#98989f">Ctrl + Space</kbd></div>
          <div class="setting-row"><span class="setting-info-title">Quick-Drop Command Bar</span><kbd style="font-size:11px;color:#98989f">Ctrl + K</kbd></div>
          <div class="setting-row"><span class="setting-info-title">Slide Views</span><kbd style="font-size:11px;color:#98989f">← / → or Mouse Wheel</kbd></div>
        </div>

        <div class="setting-group-label">Profile Backup</div>
        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Export / Import JSON</div>
              <div class="setting-info-sub">Back up or restore your widgets, habits, and decks</div>
            </div>
            <div style="display:flex;gap:6px">
              <button type="button" class="pill-btn" id="exportJsonBtn">Export JSON</button>
              <button type="button" class="pill-btn" id="importJsonBtn">Import JSON</button>
              <input type="file" id="importJsonInput" accept=".json,application/json" hidden />
            </div>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Reset Defaults</div>
              <div class="setting-info-sub">Restore factory settings across MochiBar</div>
            </div>
            <button type="button" class="pill-btn" style="color:#ff453a" id="resetAllBtn">Reset Defaults</button>
          </div>
        </div>
      `;

      const startupChk = $("optLaunchAtStartup");
      $("optBarEnabled").addEventListener("change", (e) => {
        setBarEnabled(e.target.checked, true);
      });
      if (window.MochiDesktopBridge?.isNative && typeof window.MochiDesktopBridge.getLoginItem === "function") {
        window.MochiDesktopBridge.getLoginItem()
          .then((enabled) => {
            if (startupChk.isConnected) startupChk.checked = Boolean(enabled);
          })
          .catch(() => {});
        startupChk.addEventListener("change", async (e) => {
          const applied = await window.MochiDesktopBridge.setLoginItem(e.target.checked);
          startupChk.checked = Boolean(applied);
          showToast(applied ? "Startup enabled" : "Startup disabled");
        });
      } else {
        startupChk.disabled = true;
      }

      $("exportJsonBtn").addEventListener("click", () => {
        const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "mochibar-profile.json";
        a.click();
      });

      $("importJsonBtn").addEventListener("click", () => $("importJsonInput").click());
      $("importJsonInput").addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = () => {
          try {
            const parsed = JSON.parse(String(reader.result));
            state = mergeDeep(defaultState, parsed);
            saveState();
            applyPreferences();
            renderWidgets();
            renderTodos();
            renderShelf();
            renderClipboard();
            showToast("Profile imported!");
          } catch {
            showToast("Invalid JSON file");
          }
        };
        reader.readAsText(file);
      });

      $("resetAllBtn").addEventListener("click", () => {
        state = structuredClone(defaultState);
        saveState();
        applyPreferences();
        renderWidgets();
        renderTodos();
        renderShelf();
        renderClipboard();
        showToast("Reset to defaults");
      });
    } else if (tab === "notch") {
      const skins = [
        { id: "black-sesame", name: "Black Sesame OLED" },
        { id: "frosted-obsidian", name: "Frosted Obsidian" },
        { id: "matcha-mist", name: "Matcha Mist" },
        { id: "sakura-dusk", name: "Sakura Dusk" },
      ];
      body.innerHTML = `
        <div class="setting-group-label">Shell Geometry &amp; Glass</div>
        <div class="setting-card">
          <div class="setting-row">
            <span class="setting-info-title">Mount Style</span>
            <div class="seg-row cols-2" style="width:210px">
              <button type="button" class="seg-opt ${state.shellMode === "notch" ? "is-active" : ""}" data-shell="notch">Bezel Notch</button>
              <button type="button" class="seg-opt ${state.shellMode === "floating" ? "is-active" : ""}" data-shell="floating">Floating Pill</button>
            </div>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Glass Skin</span>
            <select class="settings-select" id="skinSelect">
              ${skins.map((s) => `<option value="${s.id}" ${state.skin === s.id ? "selected" : ""}>${s.name}</option>`).join("")}
            </select>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Accent Color &amp; Glass Opacity</span>
            <div style="display:flex;align-items:center;gap:8px">
              <input type="color" class="settings-color" id="accentColorPicker" value="${state.accentColor}" />
              <input type="range" class="settings-range" style="width:95px" id="glassOpacityRange" min="0.65" max="1" step="0.03" value="${state.glassOpacity}" />
            </div>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Scale</span>
            <div class="seg-row" style="width:210px">
              ${[0.9, 1, 1.1, 1.2]
                .map((s) => `<button type="button" class="seg-opt ${state.scale === s ? "is-active" : ""}" data-scale="${s}">${Math.round(s * 100)}%</button>`)
                .join("")}
            </div>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Minimal Resting Pill</span>
            <label class="ios-switch"><input type="checkbox" id="optMinimal" ${state.minimalNotch ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Music Ambient Aura Glow</span>
            <label class="ios-switch"><input type="checkbox" id="optAmbientGlow" ${state.ambientGlow ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Auto-Stealth When Idle</div>
              <div class="setting-info-sub">Shrink Mochi Face into Stealth lip after idle delay</div>
            </div>
            <label class="ios-switch"><input type="checkbox" id="optAutoStealthIdle" ${state.autoStealthIdle ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Auto-Stealth on Fullscreen</div>
              <div class="setting-info-sub">Open only while hovering the stealth lip, and collapse immediately on exit</div>
            </div>
            <label class="ios-switch"><input type="checkbox" id="optAutoStealthFs" ${state.autoStealthFullscreen ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Mochi → Stealth Idle Delay</span>
            <select class="settings-select" id="stealthDelaySelect">
              ${[2500, 5000, 8000, 12000, 20000, 30000]
                .map((ms) => `<option value="${ms}" ${(state.stealthHideDelayMs || 2500) === ms ? "selected" : ""}>${(ms / 1000).toFixed(1)}s</option>`)
                .join("")}
            </select>
          </div>
        </div>

        <div class="setting-group-label">Living Mochi Mascot</div>
        <div class="setting-card">
          <div class="setting-row">
            <span class="setting-info-title">Show Mochi Face</span>
            <label class="ios-switch"><input type="checkbox" id="optMochi" ${state.mochi.enabled ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Mascot Name</span>
            <input type="text" class="settings-input" id="mochiNameInput" value="${escapeHtml(state.mochi.name)}" />
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Eye Expression</span>
            <select class="settings-select" id="mochiEyeSelect">
              <option value="classic" ${state.mochi.eyeStyle === "classic" ? "selected" : ""}>Classic Pill</option>
              <option value="sleepy" ${state.mochi.eyeStyle === "sleepy" ? "selected" : ""}>Sleepy Cozy</option>
              <option value="sparkle" ${state.mochi.eyeStyle === "sparkle" ? "selected" : ""}>Starlight Sparkle</option>
              <option value="cat" ${state.mochi.eyeStyle === "cat" ? "selected" : ""}>Cat (:3)</option>
              <option value="dots" ${state.mochi.eyeStyle === "dots" ? "selected" : ""}>Minimal Dots</option>
            </select>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Wearable Prop / Accessory</span>
            <select class="settings-select" id="mochiPropSelect">
              <option value="auto" ${state.mochi.accessory === "auto" ? "selected" : ""}>Auto (Focus/Music)</option>
              <option value="none" ${state.mochi.accessory === "none" ? "selected" : ""}>None</option>
              <option value="sprout" ${state.mochi.accessory === "sprout" ? "selected" : ""}>Sprout Leaf 🌱</option>
              <option value="headband" ${state.mochi.accessory === "headband" ? "selected" : ""}>Focus Headband</option>
              <option value="headphones" ${state.mochi.accessory === "headphones" ? "selected" : ""}>Lo-Fi Headphones</option>
              <option value="crown" ${state.mochi.accessory === "crown" ? "selected" : ""}>Royal Crown 👑</option>
            </select>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Eye &amp; Blush Colors</span>
            <div style="display:flex;gap:8px">
              <input type="color" class="settings-color" id="mochiEyeColor" value="${state.mochi.eyeColor}" title="Eye Color" />
              <input type="color" class="settings-color" id="mochiCheekColor" value="${state.mochi.cheekColor}" title="Blush Color" />
            </div>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Whole-Screen Eye Tracking</span>
            <label class="ios-switch"><input type="checkbox" id="optEyeTrack" ${state.mochi.eyeTracking ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
        </div>
      `;

      body.querySelectorAll("[data-shell]").forEach((b) => {
        b.addEventListener("click", () => {
          state.shellMode = b.dataset.shell;
          saveState();
          applyPreferences();
          renderSettingsTab("notch");
        });
      });

      $("skinSelect").addEventListener("change", (e) => {
        state.skin = e.target.value;
        saveState();
        applyPreferences();
      });

      $("accentColorPicker").addEventListener("input", (e) => {
        state.accentColor = e.target.value;
        saveState();
        applyPreferences();
      });

      $("glassOpacityRange").addEventListener("input", (e) => {
        state.glassOpacity = Number(e.target.value);
        saveState();
        applyPreferences();
      });

      body.querySelectorAll("[data-scale]").forEach((b) => {
        b.addEventListener("click", () => {
          state.scale = Number(b.dataset.scale);
          saveState();
          applyPreferences();
          renderSettingsTab("notch");
        });
      });

      $("optMinimal").addEventListener("change", (e) => {
        state.minimalNotch = e.target.checked;
        saveState();
        applyPreferences();
      });

      $("optAmbientGlow").addEventListener("change", (e) => {
        state.ambientGlow = e.target.checked;
        saveState();
        applyPreferences();
      });

      $("optAutoStealthIdle").addEventListener("change", (e) => {
        state.autoStealthIdle = e.target.checked;
        state.stealthMode = e.target.checked;
        saveState();
        applyPreferences();
      });

      $("optAutoStealthFs").addEventListener("change", (e) => {
        state.autoStealthFullscreen = e.target.checked;
        saveState();
        applyPreferences();
      });

      $("stealthDelaySelect").addEventListener("change", (e) => {
        state.stealthHideDelayMs = Number(e.target.value);
        saveState();
        if (notchStage === "mochi") scheduleIdleStealth();
      });

      $("optMochi").addEventListener("change", (e) => {
        state.mochi.enabled = e.target.checked;
        saveState();
        applyPreferences();
      });

      $("mochiNameInput").addEventListener("input", (e) => {
        state.mochi.name = e.target.value;
        saveState();
        applyPreferences();
      });

      $("mochiEyeSelect").addEventListener("change", (e) => {
        state.mochi.eyeStyle = e.target.value;
        saveState();
        applyPreferences();
      });

      $("mochiPropSelect").addEventListener("change", (e) => {
        state.mochi.accessory = e.target.value;
        saveState();
        applyPreferences();
      });

      $("mochiEyeColor").addEventListener("input", (e) => {
        state.mochi.eyeColor = e.target.value;
        saveState();
        applyPreferences();
      });

      $("mochiCheekColor").addEventListener("input", (e) => {
        state.mochi.cheekColor = e.target.value;
        saveState();
        applyPreferences();
      });

      $("optEyeTrack").addEventListener("change", (e) => {
        state.mochi.eyeTracking = e.target.checked;
        saveState();
      });
    } else if (tab === "widgets") {
      const visible = state.activeWidgets.slice(0, state.widgetLayout);

      body.innerHTML = `
        <div class="setting-group-label">Grid Density &amp; Slot Order</div>
        <div class="setting-card">
          <div class="setting-row">
            <span class="setting-info-title">Widget Columns</span>
            <div class="seg-row cols-3" style="width:210px">
              ${[1, 2, 3]
                .map((n) => `<button type="button" class="seg-opt ${state.widgetLayout === n ? "is-active" : ""}" data-cols="${n}">${n}-Slot</button>`)
                .join("")}
            </div>
          </div>
          <div class="slot-order-bar">
            ${visible
              .map((wId, idx) => {
                const meta = WIDGET_CATALOG.find((x) => x.id === wId);
                return `
                  <div class="slot-chip">
                    <span>#${idx + 1} ${meta ? meta.name : wId}</span>
                    ${idx > 0 ? `<button type="button" class="mini-chip-action" data-swap="${idx}">←</button>` : ""}
                  </div>`;
              })
              .join("")}
          </div>
        </div>

        <div class="setting-group-label">Active Widgets (12 Available)</div>
        <div class="widget-pick-grid">
          ${WIDGET_CATALOG.map((w) => {
            const active = visible.includes(w.id);
            return `
              <button type="button" class="widget-pick-card ${active ? "is-selected" : ""}" data-wid="${w.id}">
                <div class="setting-info-title">${w.name}</div>
                <div class="setting-info-sub">${w.desc}</div>
              </button>`;
          }).join("")}
        </div>
      `;

      body.querySelectorAll("[data-cols]").forEach((b) => {
        b.addEventListener("click", () => {
          state.widgetLayout = Number(b.dataset.cols);
          saveState();
          renderWidgets();
          renderSettingsTab("widgets");
        });
      });

      body.querySelectorAll("[data-swap]").forEach((b) => {
        b.addEventListener("click", () => {
          const i = Number(b.dataset.swap);
          const tmp = state.activeWidgets[i - 1];
          state.activeWidgets[i - 1] = state.activeWidgets[i];
          state.activeWidgets[i] = tmp;
          saveState();
          renderWidgets();
          renderSettingsTab("widgets");
        });
      });

      body.querySelectorAll("[data-wid]").forEach((card) => {
        card.addEventListener("click", () => {
          const id = card.dataset.wid;
          const cols = state.widgetLayout;
          const current = state.activeWidgets.slice(0, cols);
          if (current.includes(id)) return;
          const next = [...current.slice(1), id];
          while (next.length < 3) {
            const filler = WIDGET_CATALOG.find((x) => !next.includes(x.id))?.id || "weather";
            next.push(filler);
          }
          state.activeWidgets = next;
          saveState();
          renderWidgets();
          renderSettingsTab("widgets");
        });
      });
    } else if (tab === "clockweather") {
      body.innerHTML = `
        <div class="setting-group-label">World Clock</div>
        <div class="setting-card">
          <div class="city-chip-list">
            ${wCfg.clock.cities
              .map(
                (c, i) => `<span class="city-pill">${escapeHtml(c.name)} ${wCfg.clock.cities.length > 1 ? `<button type="button" data-rm-city="${i}">✕</button>` : ""}</span>`
              )
              .join("")}
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Add City (up to 3)</span>
            <select class="settings-select" id="addCitySelect">
              <option value="">Choose city...</option>
              ${CITY_PRESETS.map((c, idx) => `<option value="${idx}">${c.name} (${c.tag})</option>`).join("")}
            </select>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">12-Hour Format &amp; Live Seconds</span>
            <div style="display:flex;gap:10px;align-items:center">
              <label style="font-size:11.5px"><input type="checkbox" id="optClock12" ${wCfg.clock.hour12 ? "checked" : ""}/> 12h</label>
              <label style="font-size:11.5px"><input type="checkbox" id="optClockSec" ${wCfg.clock.showSeconds ? "checked" : ""}/> Seconds</label>
            </div>
          </div>
        </div>

        <div class="setting-group-label">Live Weather</div>
        <div class="setting-card">
          <div class="setting-row">
            <span class="setting-info-title">City</span>
            <select class="settings-select" id="weatherCitySelect">
              ${WEATHER_PRESETS.map((p, i) => `<option value="${i}" ${wCfg.weather.city === p.name ? "selected" : ""}>${p.name}</option>`).join("")}
            </select>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Temperature Unit</span>
            <select class="settings-select" id="weatherUnitSelect">
              <option value="C" ${wCfg.weather.unit === "C" ? "selected" : ""}>Celsius (°C)</option>
              <option value="F" ${wCfg.weather.unit === "F" ? "selected" : ""}>Fahrenheit (°F)</option>
            </select>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Secondary Metric</span>
            <select class="settings-select" id="weatherMetricSelect">
              <option value="humidity" ${wCfg.weather.metric === "humidity" ? "selected" : ""}>Humidity</option>
              <option value="wind" ${wCfg.weather.metric === "wind" ? "selected" : ""}>Wind Speed</option>
              <option value="feels" ${wCfg.weather.metric === "feels" ? "selected" : ""}>Feels Like</option>
            </select>
          </div>
        </div>
      `;

      body.querySelectorAll("[data-rm-city]").forEach((b) => {
        b.addEventListener("click", () => {
          state.widgetConfig.clock.cities.splice(Number(b.dataset.rmCity), 1);
          saveState();
          renderWidgets();
          renderSettingsTab("clockweather");
        });
      });

      $("addCitySelect").addEventListener("change", (e) => {
        if (e.target.value === "") return;
        const preset = CITY_PRESETS[Number(e.target.value)];
        if (preset && state.widgetConfig.clock.cities.length < 3) {
          state.widgetConfig.clock.cities.push({ ...preset });
          saveState();
          renderWidgets();
          renderSettingsTab("clockweather");
        }
      });

      $("optClock12").addEventListener("change", (e) => {
        state.widgetConfig.clock.hour12 = e.target.checked;
        saveState();
        renderWidgets();
      });

      $("optClockSec").addEventListener("change", (e) => {
        state.widgetConfig.clock.showSeconds = e.target.checked;
        saveState();
        renderWidgets();
      });

      $("weatherCitySelect").addEventListener("change", (e) => {
        const p = WEATHER_PRESETS[Number(e.target.value)];
        if (p) {
          state.widgetConfig.weather.city = p.name;
          state.widgetConfig.weather.lat = p.lat;
          state.widgetConfig.weather.lon = p.lon;
          state.widgetConfig.weather.tz = p.tz;
          saveState();
          fetchLiveWeather();
          renderWidgets();
        }
      });

      $("weatherUnitSelect").addEventListener("change", (e) => {
        state.widgetConfig.weather.unit = e.target.value;
        saveState();
        renderWidgets();
      });

      $("weatherMetricSelect").addEventListener("change", (e) => {
        state.widgetConfig.weather.metric = e.target.value;
        saveState();
        renderWidgets();
      });
    } else if (tab === "focus") {
      body.innerHTML = `
        <div class="setting-group-label">Focus &amp; Hydration</div>
        <div class="setting-card">
          <div class="setting-row">
            <span class="setting-info-title">Focus Duration &amp; Water Goal</span>
            <div style="display:flex;gap:6px">
              <select class="settings-select" id="pomoMinsSelect">
                ${[15, 25, 45, 60].map((m) => `<option value="${m}" ${wCfg.pomodoro.focusMins === m ? "selected" : ""}>${m}m</option>`).join("")}
              </select>
              <select class="settings-select" id="waterGoalSelect">
                ${[6, 8, 10, 12].map((g) => `<option value="${g}" ${wCfg.pomodoro.waterGoal === g ? "selected" : ""}>${g} cups</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Completion Chime</span>
            <label class="ios-switch"><input type="checkbox" id="optPomoChime" ${wCfg.pomodoro.chime ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
        </div>

        <div class="setting-group-label">Daily Habits</div>
        <div class="setting-card">
          <div class="setting-row">
            <span class="setting-info-title">Streak (days)</span>
            <div style="display:flex;gap:6px;align-items:center">
              <input type="number" min="0" max="9999" class="settings-input settings-num-input" id="habitStreakInput" value="${Number(wCfg.habit.streak) || 0}" />
              <button type="button" class="mini-chip-action" id="resetHabitsBtn">Reset</button>
            </div>
          </div>
          <div class="habit-edit-list">
            ${(wCfg.habit.items || [])
              .map(
                (item, idx) => `
              <div class="habit-edit-row">
                <input type="text" class="settings-input habit-edit-input" data-habit-edit="${idx}" value="${escapeHtml(item.label)}" maxlength="24" placeholder="Habit label..." />
                <button type="button" class="mini-chip-action" data-habit-del="${idx}" title="Delete habit">✕</button>
              </div>`
              )
              .join("")}
          </div>
          <div class="setting-row">
            <span class="setting-info-sub">${(wCfg.habit.items || []).length} / 6 habits</span>
            <button type="button" class="mini-chip-action" id="addHabitBtn" ${(wCfg.habit.items || []).length >= 6 ? "disabled" : ""}>+ Add Habit</button>
          </div>
        </div>

        <div class="setting-group-label">Mandarin &amp; Zhuyin Deck</div>
        <div class="setting-card">
          <div class="zh-creator-grid">
            <input type="text" class="settings-input" id="zhNewHanzi" placeholder="Hanzi" />
            <input type="text" class="settings-input" id="zhNewZhuyin" placeholder="Zhuyin" />
            <input type="text" class="settings-input" id="zhNewPinyin" placeholder="Pinyin" />
            <input type="text" class="settings-input" id="zhNewMeaning" placeholder="Meaning" />
            <button type="button" class="mini-chip-action" id="addZhCardBtn">Add</button>
          </div>
          <div class="zh-deck-list">
            ${(wCfg.translator.cards || [])
              .map(
                (card, idx) => `
              <div class="zh-deck-row">
                <div class="zh-deck-meta">
                  <strong>${escapeHtml(card.hanzi)}</strong>
                  <span class="zh-deck-sub">${escapeHtml(card.zhuyin)}</span>
                  <span class="zh-deck-sub">${escapeHtml(card.pinyin)}</span>
                  <span class="zh-deck-sub">— ${escapeHtml(card.meaning)}</span>
                </div>
                <button type="button" class="mini-chip-action" data-zh-del="${idx}" title="Delete card">✕</button>
              </div>`
              )
              .join("") || `<div class="zh-deck-sub">Deck is empty. Add a card above or reset defaults.</div>`}
          </div>
          <div class="setting-row">
            <span class="setting-info-sub">${(wCfg.translator.cards || []).length} card(s) in deck</span>
            <button type="button" class="mini-chip-action" id="resetZhDeckBtn">Reset Defaults</button>
          </div>
        </div>

        <div class="setting-group-label">Event Countdown</div>
        <div class="setting-card">
          <div class="setting-row">
            <span class="setting-info-title">Event Title</span>
            <input type="text" class="settings-input" id="cdTitleInput" value="${escapeHtml(wCfg.countdown.title)}" />
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Target Date</span>
            <input type="datetime-local" class="settings-input" id="cdTargetInput" value="${escapeHtml(wCfg.countdown.target)}" />
          </div>
        </div>
      `;

      $("pomoMinsSelect").addEventListener("change", (e) => {
        state.widgetConfig.pomodoro.focusMins = Number(e.target.value);
        if (!pomoRunning) pomoSeconds = state.widgetConfig.pomodoro.focusMins * 60;
        saveState();
        renderWidgets();
      });

      $("waterGoalSelect").addEventListener("change", (e) => {
        state.widgetConfig.pomodoro.waterGoal = Number(e.target.value);
        saveState();
        renderWidgets();
      });

      $("optPomoChime").addEventListener("change", (e) => {
        state.widgetConfig.pomodoro.chime = e.target.checked;
        saveState();
      });

      $("habitStreakInput").addEventListener("input", (e) => {
        state.widgetConfig.habit.streak = Math.max(0, Number(e.target.value) || 0);
        saveState();
        renderWidgets();
      });

      body.querySelectorAll("[data-habit-edit]").forEach((inp) => {
        inp.addEventListener("input", () => {
          const idx = Number(inp.dataset.habitEdit);
          if (state.widgetConfig.habit.items[idx]) {
            state.widgetConfig.habit.items[idx].label = inp.value;
            saveState();
            renderWidgets();
          }
        });
      });

      body.querySelectorAll("[data-habit-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.widgetConfig.habit.items.splice(Number(btn.dataset.habitDel), 1);
          saveState();
          renderWidgets();
          renderSettingsTab("focus");
        });
      });

      $("addHabitBtn").addEventListener("click", () => {
        if (state.widgetConfig.habit.items.length >= 6) return;
        state.widgetConfig.habit.items.push({ label: "✨ New Habit", done: false });
        saveState();
        renderWidgets();
        renderSettingsTab("focus");
      });

      $("resetHabitsBtn").addEventListener("click", () => {
        state.widgetConfig.habit = structuredClone(DEFAULT_HABIT_CONFIG);
        saveState();
        renderWidgets();
        renderSettingsTab("focus");
      });

      $("addZhCardBtn").addEventListener("click", () => {
        const hanzi = $("zhNewHanzi").value.trim();
        const zhuyin = $("zhNewZhuyin").value.trim();
        const pinyin = $("zhNewPinyin").value.trim();
        const meaning = $("zhNewMeaning").value.trim();
        if (!hanzi && !meaning) return;
        if (!Array.isArray(state.widgetConfig.translator.cards)) {
          state.widgetConfig.translator.cards = [];
        }
        state.widgetConfig.translator.cards.push({
          hanzi: hanzi || meaning,
          zhuyin: zhuyin || "—",
          pinyin: pinyin || "—",
          meaning: meaning || hanzi,
        });
        state.widgetConfig.translator.index = state.widgetConfig.translator.cards.length - 1;
        saveState();
        renderWidgets();
        renderSettingsTab("focus");
      });

      body.querySelectorAll("[data-zh-del]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.zhDel);
          state.widgetConfig.translator.cards.splice(idx, 1);
          const len = state.widgetConfig.translator.cards.length;
          state.widgetConfig.translator.index = len ? state.widgetConfig.translator.index % len : 0;
          saveState();
          renderWidgets();
          renderSettingsTab("focus");
        });
      });

      $("resetZhDeckBtn").addEventListener("click", () => {
        state.widgetConfig.translator.cards = structuredClone(DEFAULT_ZHUYIN_CARDS);
        state.widgetConfig.translator.index = 0;
        saveState();
        renderWidgets();
        renderSettingsTab("focus");
      });

      $("cdTitleInput").addEventListener("input", (e) => {
        state.widgetConfig.countdown.title = e.target.value;
        saveState();
        renderWidgets();
      });

      $("cdTargetInput").addEventListener("input", (e) => {
        state.widgetConfig.countdown.target = e.target.value;
        saveState();
        renderWidgets();
      });
    } else if (tab === "lists") {
      body.innerHTML = `
        <div class="setting-group-label">TodoList</div>
        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Clear Completed Tasks</div>
              <div class="setting-info-sub">Remove all checked-off items from TodoList</div>
            </div>
            <button type="button" class="pill-btn" id="clearDoneTodosBtn">Clear Done</button>
          </div>
        </div>

        <div class="setting-group-label">Clipboard Vault</div>
        <div class="setting-card">
          <div class="setting-row">
            <div>
              <div class="setting-info-title">Capture Ctrl+V Only When Expanded</div>
              <div class="setting-info-sub">Prevents accidental captures while notch is resting</div>
            </div>
            <label class="ios-switch"><input type="checkbox" id="optPasteOnlyOpen" ${state.clipboardConfig.captureOnlyExpanded ? "checked" : ""}><span class="ios-slider"></span></label>
          </div>
          <div class="setting-row">
            <span class="setting-info-title">Max History Size</span>
            <select class="settings-select" id="clipMaxSelect">
              ${[10, 25, 50, 100].map((m) => `<option value="${m}" ${(state.clipboardConfig.maxItems || 25) === m ? "selected" : ""}>${m} items</option>`).join("")}
            </select>
          </div>
        </div>
      `;

      $("clearDoneTodosBtn").addEventListener("click", () => {
        state.todos = state.todos.filter((t) => !t.done);
        saveState();
        renderTodos();
        showToast("Cleared completed tasks");
      });

      $("optPasteOnlyOpen").addEventListener("change", (e) => {
        state.clipboardConfig.captureOnlyExpanded = e.target.checked;
        saveState();
      });

      $("clipMaxSelect").addEventListener("change", (e) => {
        state.clipboardConfig.maxItems = Number(e.target.value);
        saveState();
      });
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
     9. Event Wiring & Initialization
     ======================================================================== */

  let isHoveringModal = false;
  let lastIgnoredMouse = null;

  function syncDesktopMouseCapture() {
    const bridge = window.MochiDesktopBridge;
    if (!bridge?.isNative || typeof bridge.setIgnoreMouse !== "function") return;
    const modalOpen =
      $("settingsModal")?.classList.contains("is-open") ||
      $("previewModal")?.classList.contains("is-open");
    const shouldCapture = isHoveringNotch || isHoveringModal || isDraggingFiles || Boolean(modalOpen);
    const ignore = !shouldCapture;
    if (ignore !== lastIgnoredMouse) {
      lastIgnoredMouse = ignore;
      bridge.setIgnoreMouse(ignore);
    }
  }

  function collapseNotchImmediatelyIfFullscreen() {
    if (state.pinned || isDraggingFiles) return false;
    const modalOpen =
      $("settingsModal")?.classList.contains("is-open") ||
      $("previewModal")?.classList.contains("is-open");
    if (modalOpen) return false;
    if (isFullscreenStealthForced()) {
      clearTimeout(hoverTimer);
      clearTimeout(collapseTimer);
      clearTimeout(mochiIdleTimer);
      setNotchStage("stealth");
      return true;
    }
    return false;
  }

  function initDesktopBridgeIntegration() {
    const bridge = window.MochiDesktopBridge;
    if (!bridge?.isNative) return;

    document.documentElement.classList.add("is-desktop-app");
    syncDesktopMouseCapture();

    const togglePin = () => {
      state.pinned = !state.pinned;
      if (state.pinned) setNotchStage("big");
      else if (!isHoveringNotch) setNotchStage(isFullscreenStealthForced() ? "stealth" : "mochi");
      saveState();
      applyPreferences();
    };
    if (typeof bridge.onTogglePin === "function") bridge.onTogglePin(togglePin);
    else if (typeof bridge.onToggleNotch === "function") bridge.onToggleNotch(togglePin);

    if (typeof bridge.onSystemMediaUpdate === "function") {
      bridge.onSystemMediaUpdate((data) => applySystemMediaUpdate(data));
    }
    if (typeof bridge.getSystemMedia === "function") {
      bridge.getSystemMedia().then((data) => applySystemMediaUpdate(data)).catch(() => {});
    }

    const modalObserver = new MutationObserver(() => syncDesktopMouseCapture());
    ["settingsModal", "previewModal"].forEach((id) => {
      const node = $(id);
      if (node) modalObserver.observe(node, { attributes: true, attributeFilter: ["class"] });
    });
    if (typeof bridge.setBarEnabled === "function") {
      bridge.setBarEnabled(state.barEnabled !== false);
    }
    if (typeof bridge.onBarEnabledChanged === "function") {
      bridge.onBarEnabledChanged((enabled) => {
        setBarEnabled(enabled, false);
      });
    }
    if (typeof bridge.onFullscreenState === "function") {
      bridge.onFullscreenState((fs) => {
        isSystemFullscreen = Boolean(fs);
        if (isFullscreenStealthForced() && !state.pinned && !isHoveringNotch) {
          setNotchStage("stealth");
        } else if (!isSystemFullscreen && notchStage === "stealth" && !isIdleStealthAllowed()) {
          setNotchStage("mochi");
        }
      });
    }
    if (typeof bridge.getFullscreenState === "function") {
      bridge.getFullscreenState().then((fs) => {
        isSystemFullscreen = Boolean(fs);
        if (isFullscreenStealthForced() && !state.pinned && !isHoveringNotch) {
          setNotchStage("stealth");
        }
      }).catch(() => {});
    }
  }

  function initEvents() {
    if (window.MochiDesktopBridge?.isNative) {
      document.documentElement.classList.add("is-desktop-app");

      ["settingsModal", "previewModal"].forEach((id) => {
        const modal = $(id);
        if (!modal) return;
        modal.addEventListener("mouseenter", () => {
          if (modal.classList.contains("is-open")) {
            isHoveringModal = true;
            syncDesktopMouseCapture();
          }
        });
        modal.addEventListener("mouseleave", () => {
          isHoveringModal = false;
          syncDesktopMouseCapture();
        });
      });

      document.addEventListener("mousemove", (e) => {
        if (isDraggingFiles) return;
        const overUI = Boolean(
          e.target &&
          e.target.closest &&
          e.target.closest("#mochibar, #settingsModal.is-open, #previewModal.is-open")
        );
        if (!overUI && (isHoveringNotch || isHoveringModal)) {
          isHoveringNotch = false;
          isHoveringModal = false;
          collapseNotchImmediatelyIfFullscreen();
        }
        syncDesktopMouseCapture();
      });
    }

    // Hovering the notch:
    // - In fullscreen: opens immediately while cursor is inside the box
    // - Outside fullscreen: Stealth -> Mochi Face -> Big
    mochibar.addEventListener("mouseenter", () => {
      if (!state.barEnabled) return;
      isHoveringNotch = true;
      syncDesktopMouseCapture();
      clearTimeout(collapseTimer);
      clearTimeout(mochiIdleTimer);
      clearTimeout(hoverTimer);

      if (isFullscreenStealthForced()) {
        setNotchStage("big");
        return;
      }

      if (notchStage === "stealth") {
        setNotchStage("mochi");
        hoverTimer = setTimeout(() => {
          if (isHoveringNotch) setNotchStage("big");
        }, 260);
      } else if (notchStage === "mochi") {
        hoverTimer = setTimeout(() => {
          if (isHoveringNotch) setNotchStage("big");
        }, 120);
      }
    });

    // Leaving the notch:
    // - In fullscreen: immediately snaps back to Stealth (0ms delay)
    // - Outside fullscreen: Big -> Mochi Face (550ms) -> Stealth (idle delay)
    const handleNotchExit = () => {
      isHoveringNotch = false;
      syncDesktopMouseCapture();
      clearTimeout(hoverTimer);
      if (state.pinned || isDraggingFiles) return;

      if (collapseNotchImmediatelyIfFullscreen()) return;

      if (notchStage === "big") {
        clearTimeout(collapseTimer);
        collapseTimer = setTimeout(() => {
          if (!isHoveringNotch && !state.pinned) {
            setNotchStage("mochi");
          }
        }, 550);
      } else if (notchStage === "mochi") {
        scheduleIdleStealth();
      }
    };

    mochibar.addEventListener("mouseleave", handleNotchExit);
    document.addEventListener("mouseleave", () => {
      if (isHoveringNotch) handleNotchExit();
    });

    $("hideBarBtn")?.addEventListener("click", (e) => {
      e.stopPropagation();
      setBarEnabled(false, true);
    });

    document.addEventListener("fullscreenchange", () => {
      if (!window.MochiDesktopBridge?.isNative) {
        isSystemFullscreen = Boolean(document.fullscreenElement);
        if (isFullscreenStealthForced() && !state.pinned && !isHoveringNotch) {
          setNotchStage("stealth");
        }
      }
    });

    $("notchResting").addEventListener("click", () => {
      clearTimeout(hoverTimer);
      clearTimeout(mochiIdleTimer);
      if (isFullscreenStealthForced()) {
        setNotchStage("big");
      } else if (notchStage === "stealth") {
        setNotchStage("mochi");
        hoverTimer = setTimeout(() => {
          if (isHoveringNotch) setNotchStage("big");
        }, 260);
      } else {
        setNotchStage("big");
      }
    });

    $("pinNotchBtn").addEventListener("click", () => {
      state.pinned = !state.pinned;
      saveState();
      applyPreferences();
      showToast(state.pinned ? "Pinned" : "Unpinned");
    });

    $("spotlightToggleBtn").addEventListener("click", () => toggleSpotlight());
    $("spotlightForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("spotlightInput");
      routeSmartInput(input.value);
      input.value = "";
      toggleSpotlight(false);
    });

    $("prevSlideBtn").addEventListener("click", () => goToSlide(state.activeSlide - 1));
    $("nextSlideBtn").addEventListener("click", () => goToSlide(state.activeSlide + 1));

    document.querySelectorAll(".c-dot, .dock-item[data-slide]").forEach((el) => {
      el.addEventListener("click", () => goToSlide(Number(el.dataset.slide)));
    });

    $("carouselStage").addEventListener("wheel", (e) => {
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (Math.abs(delta) < 18 || wheelLock) return;
      e.preventDefault();
      wheelLock = true;
      goToSlide(state.activeSlide + (delta > 0 ? 1 : -1));
      setTimeout(() => (wheelLock = false), 260);
    }, { passive: false });

    $("playPauseBtn").addEventListener("click", () => togglePlayback());
    $("prevTrackBtn").addEventListener("click", () => selectTrack(trackIndex - 1));
    $("nextTrackBtn").addEventListener("click", () => selectTrack(trackIndex + 1));
    $("coverArtBtn").addEventListener("click", () => selectTrack(trackIndex + 1));

    $("speedCycleBtn").addEventListener("click", () => {
      const speeds = [1, 1.25, 0.85];
      const next = speeds[(speeds.indexOf(state.media.playbackSpeed || 1) + 1) % speeds.length];
      state.media.playbackSpeed = next;
      if (tracks[trackIndex].audioUrl) htmlAudio.playbackRate = next;
      saveState();
      syncMusicUI();
    });

    $("importAudioBtn").addEventListener("click", () => $("audioFilePicker").click());
    $("audioFilePicker").addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      const cleanTitle = file.name.replace(/\.[^/.]+$/, "");
      tracks.push({
        title: cleanTitle,
        artist: "Local Audio File",
        accent: "rgba(244, 114, 182, 0.3)",
        cover: "linear-gradient(135deg, #701a75, #3b0764)",
        duration: 180,
        audioUrl: url,
        chords: [],
        lyrics: [{ t: 0, text: `Playing local file: ${file.name}` }],
      });
      usingLocalAudio = true;
      selectTrack(tracks.length - 1);
      togglePlayback(true);
      showToast("Loaded local track");
      e.target.value = "";
    });

    $("musicScrubber").addEventListener("input", (e) => {
      if (window.MochiDesktopBridge?.isNative && !usingLocalAudio) return;
      trackElapsed = Number(e.target.value);
      if (tracks[trackIndex].audioUrl) htmlAudio.currentTime = trackElapsed;
      syncMusicUI();
    });

    $("volumeSlider").addEventListener("input", (e) => {
      const vol = Number(e.target.value);
      if (window.MochiDesktopBridge?.isNative && !usingLocalAudio) {
        if (Math.abs(vol - lastVolumeSliderVal) >= 0.04) {
          window.MochiDesktopBridge.mediaControl?.(vol > lastVolumeSliderVal ? "VOL_UP" : "VOL_DOWN");
          lastVolumeSliderVal = vol;
        }
        return;
      }
      htmlAudio.volume = vol;
      if (masterGain && audioCtx) {
        masterGain.gain.setValueAtTime(vol * 0.22, audioCtx.currentTime);
      }
    });

    $("muteToggleBtn").addEventListener("click", () => {
      if (window.MochiDesktopBridge?.isNative && !usingLocalAudio) {
        window.MochiDesktopBridge.mediaControl?.("VOL_MUTE");
        return;
      }
      const slider = $("volumeSlider");
      slider.value = Number(slider.value) > 0 ? "0" : "0.65";
      slider.dispatchEvent(new Event("input"));
    });

    $("lyricsToggleBtn").addEventListener("click", () => {
      if ($("lyricsToggleBtn").disabled) return;
      lyricsOpen = !lyricsOpen;
      $("lyricsToggleBtn").setAttribute("aria-pressed", String(lyricsOpen));
      document.querySelector(".music-stage-swap").classList.toggle("show-lyrics", lyricsOpen);
      syncMusicUI();
    });

    document.querySelectorAll("[data-tfilter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        todoFilter = btn.dataset.tfilter;
        document.querySelectorAll("[data-tfilter]").forEach((b) =>
          b.classList.toggle("is-active", b.dataset.tfilter === todoFilter)
        );
        renderTodos();
      });
    });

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
      isDraggingFiles = true;
      syncDesktopMouseCapture();
      setNotchStage("big");
      mochibar.classList.add("is-dragover");
    });

    document.addEventListener("dragleave", () => {
      dragCounter = Math.max(0, dragCounter - 1);
      if (dragCounter === 0) {
        isDraggingFiles = false;
        mochibar.classList.remove("is-dragover");
        syncDesktopMouseCapture();
      }
    });

    document.addEventListener("dragover", (e) => e.preventDefault());

    document.addEventListener("drop", (e) => {
      e.preventDefault();
      dragCounter = 0;
      isDraggingFiles = false;
      mochibar.classList.remove("is-dragover");
      syncDesktopMouseCapture();
      if (e.dataTransfer?.files?.length) handleFilesAdded(e.dataTransfer.files);
    });

    $("clipBarForm").addEventListener("submit", (e) => {
      e.preventDefault();
      const input = $("clipBarInput");
      const val = input.value.trim();
      if (!val) return;
      addClipItem(val);
      input.value = "";
    });

    $("clipSearchInput").addEventListener("input", (e) => {
      clipFilter = e.target.value;
      renderClipboard();
    });

    document.addEventListener("paste", (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName)) return;
      if ($("settingsModal").classList.contains("is-open") || $("previewModal").classList.contains("is-open")) return;
      if (state.clipboardConfig.captureOnlyExpanded && notchStage !== "big") return;
      const pasted = e.clipboardData?.getData("text");
      if (pasted) routeSmartInput(pasted);
    });

    $("settingsOpenBtn").addEventListener("click", () => {
      renderSettingsTab("general");
      $("settingsModal").classList.add("is-open");
    });
    $("cornerHelpBtn").addEventListener("click", () => {
      renderSettingsTab("general");
      $("settingsModal").classList.add("is-open");
    });
    $("settingsCloseBtn").addEventListener("click", () => {
      $("settingsModal").classList.remove("is-open");
      if (!isHoveringNotch) collapseNotchImmediatelyIfFullscreen();
    });
    $("settingsScrim").addEventListener("click", () => {
      $("settingsModal").classList.remove("is-open");
      if (!isHoveringNotch) collapseNotchImmediatelyIfFullscreen();
    });

    document.querySelectorAll(".rail-btn").forEach((btn) => {
      btn.addEventListener("click", () => renderSettingsTab(btn.dataset.tab));
    });

    $("previewCloseBtn").addEventListener("click", () => {
      $("previewModal").classList.remove("is-open");
      if (!isHoveringNotch) collapseNotchImmediatelyIfFullscreen();
    });
    $("previewScrim").addEventListener("click", () => {
      $("previewModal").classList.remove("is-open");
      if (!isHoveringNotch) collapseNotchImmediatelyIfFullscreen();
    });

    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey && e.shiftKey && e.code === "Space") {
        e.preventDefault();
        setBarEnabled(!state.barEnabled, true);
      } else if (e.ctrlKey && e.code === "Space") {
        e.preventDefault();
        state.pinned = !state.pinned;
        if (state.pinned) setNotchStage("big");
        else if (!isHoveringNotch) setNotchStage(isFullscreenStealthForced() ? "stealth" : "mochi");
        saveState();
        applyPreferences();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        toggleSpotlight(true);
      } else if (e.key === "Escape") {
        $("settingsModal").classList.remove("is-open");
        $("previewModal").classList.remove("is-open");
        toggleSpotlight(false);
        if (!isHoveringNotch) collapseNotchImmediatelyIfFullscreen();
      } else if (
        !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement?.tagName) &&
        notchStage === "big"
      ) {
        if (e.key === "ArrowLeft") goToSlide(state.activeSlide - 1);
        if (e.key === "ArrowRight") goToSlide(state.activeSlide + 1);
      }
    });
  }

  // Boot
  initDesktopBridgeIntegration();
  applyPreferences();
  renderWidgets();
  syncMusicUI();
  renderTodos();
  renderShelf();
  renderClipboard();
  goToSlide(state.activeSlide);
  updateClocks();
  setInterval(updateClocks, 1000);
  setInterval(() => {
    if (window.MochiDesktopBridge?.isNative && !usingLocalAudio && systemMedia.status === "Playing") {
      syncMusicUI();
    }
  }, 500);
  setInterval(refreshSysMonTelemetry, 2500);
  fetchLiveWeather();
  setInterval(fetchLiveWeather, 15 * 60 * 1000);
  fetchLiveFxRates();
  initBattery();
  startMochiLife();
  initEvents();
})();