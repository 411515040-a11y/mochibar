"use strict";

const {
  app,
  BrowserWindow,
  ipcMain,
  screen,
  globalShortcut,
  Tray,
  Menu,
  nativeImage,
  shell,
  desktopCapturer,
  clipboard,
} = require("electron");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const os = require("os");

const WINDOW_WIDTH = 760;
const WINDOW_HEIGHT = 540;

let mainWindow = null;
let tray = null;
let prevCpuSample = null;
let cursorPollTimer = null;
let lastCursorNorm = { nx: null, ny: null };
let lastIgnoreMouse = null;
let smtcProc = null;
let isBarVisible = true;
let isFullscreenActive = false;
let latestSystemMedia = {
  title: "",
  artist: "",
  album: "",
  status: "Closed",
  sourceApp: "",
  position: 0,
  duration: 0,
  thumbnail: "",
};

/* ============================================================================
1. System Telemetry & PNG Tray Icon
   ============================================================================ */

function sampleCpuTimes() {
  const cpus = os.cpus() || [];
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    const t = cpu.times;
    idle += t.idle;
    total += t.user + t.nice + t.sys + t.irq + t.idle;
  }
  return { idle, total, cores: cpus.length || 1 };
}

function getSystemStats() {
  const current = sampleCpuTimes();
  let cpu = 12;
  if (!prevCpuSample) {
    prevCpuSample = current;
    const busyRatio = current.total > 0 ? 1 - current.idle / current.total : 0.15;
    cpu = Math.max(1, Math.min(99, Math.round(busyRatio * 100)));
  } else {
    const idleDelta = current.idle - prevCpuSample.idle;
    const totalDelta = current.total - prevCpuSample.total;
    prevCpuSample = current;
    cpu = totalDelta > 0 ? Math.max(1, Math.min(99, Math.round((1 - idleDelta / totalDelta) * 100))) : 5;
  }
  const totalMem = os.totalmem();
  const freeMem = os.freemem();
  const mem = totalMem > 0 ? Math.min(99, Math.max(1, Math.round(((totalMem - freeMem) / totalMem) * 100))) : 50;
  return { cpu, mem, cores: current.cores, online: true };
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function createTrayIcon() {
  const size = 16;
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = 7.5;
  const cy = 7.5;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      const dist = Math.hypot(x - cx, y - cy);
      if (dist <= 7.2) {
        const isEye = (y === 6 || y === 7) && (x === 5 || x === 10);
        const isCheek = y === 9 && (x === 4 || x === 11);
        if (isEye) {
          raw[idx] = 255; raw[idx + 1] = 255; raw[idx + 2] = 255; raw[idx + 3] = 255;
        } else if (isCheek) {
          raw[idx] = 255; raw[idx + 1] = 138; raw[idx + 2] = 168; raw[idx + 3] = 230;
        } else {
          raw[idx] = 16; raw[idx + 1] = 18; raw[idx + 2] = 22; raw[idx + 3] = 255;
        }
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
  return nativeImage.createFromBuffer(png);
}

/* ============================================================================
2. Background Compiled-C# Windows SMTC, Fullscreen & Frame-Strip Worker
   ============================================================================ */

const SMTC_PS_SCRIPT = [
  "param([string]$Hwnd = '')",
  "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
  "[Console]::InputEncoding = [System.Text.Encoding]::UTF8",
  "Add-Type -AssemblyName System.Windows.Forms",
  "Add-Type -AssemblyName System.Drawing",
  "",
  '$csCode = @"',
  "using System;",
  "using System.Collections.Generic;",
  "using System.Diagnostics;",
  "using System.Globalization;",
  "using System.Runtime.CompilerServices;",
  "using System.Runtime.InteropServices;",
  "using System.Text;",
  "using System.Threading;",
  "using System.Windows.Forms;",
  "using Windows.Foundation;",
  "using Windows.Media.Control;",
  "using Windows.Storage.Streams;",
  "",
  "public class MochiSmtcHost : Form {",
  "  [StructLayout(LayoutKind.Sequential)]",
  "  private struct RECT { public int Left; public int Top; public int Right; public int Bottom; }",
  "",
  "  [StructLayout(LayoutKind.Sequential)]",
  "  private struct MONITORINFO { public int cbSize; public RECT rcMonitor; public RECT rcWork; public uint dwFlags; }",
  "",
  '  [DllImport("user32.dll")]',
  "  private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);",
  '  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]',
  "  private static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);",
  '  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")]',
  "  private static extern IntPtr SetWindowLongPtr(IntPtr hWnd, int nIndex, IntPtr dwNewLong);",
  '  [DllImport("user32.dll")]',
  "  private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);",
  '  [DllImport("user32.dll")]',
  "  private static extern IntPtr GetForegroundWindow();",
  '  [DllImport("user32.dll")]',
  "  private static extern IntPtr GetDesktopWindow();",
  '  [DllImport("user32.dll")]',
  "  private static extern IntPtr GetShellWindow();",
  '  [DllImport("user32.dll")]',
  "  private static extern bool IsWindowVisible(IntPtr hWnd);",
  '  [DllImport("user32.dll")]',
  "  private static extern bool IsIconic(IntPtr hWnd);",
  '  [DllImport("user32.dll")]',
  "  private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);",
  '  [DllImport("user32.dll")]',
  "  private static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint dwFlags);",
  '  [DllImport("user32.dll")]',
  "  private static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO lpmi);",
  '  [DllImport("user32.dll")]',
  "  private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);",
  '  [DllImport("user32.dll", CharSet = CharSet.Auto)]',
  "  private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);",
  '  [DllImport("shell32.dll")]',
  "  private static extern int SHQueryUserNotificationState(out int pquns);",
  "",
  "  private GlobalSystemMediaTransportControlsSessionManager _manager;",
  "  private readonly HashSet<int> _hookedSessions = new HashSet<int>();",
  "  private readonly object _emitLock = new object();",
  "  private System.Windows.Forms.Timer _pollTimer;",
  "  private string _activeAppId = string.Empty;",
  "  private string _lastThumbKey = string.Empty;",
  "  private string _lastThumbData = string.Empty;",
  "  private int _thumbAttempts = 0;",
  "  private bool _polling = false;",
  "  private int _lastFullscreen = -1;",
  "  private readonly uint _ownPid = (uint)Process.GetCurrentProcess().Id;",
  "  private uint _electronPid = 0;",
  "",
  "  private static T AwaitOp<T>(IAsyncOperation<T> op) {",
  "    if (op == null) return default(T);",
  "    int spins = 0;",
  "    while (op.Status == AsyncStatus.Started && spins < 250) {",
  "      Application.DoEvents();",
  "      Thread.Sleep(8);",
  "      spins++;",
  "    }",
  "    if (op.Status == AsyncStatus.Completed) {",
  "      return op.GetResults();",
  "    }",
  "    return default(T);",
  "  }",
  "",
  "  public MochiSmtcHost(string initialHwnd) {",
  "    this.ShowInTaskbar = false;",
  "    this.FormBorderStyle = FormBorderStyle.None;",
  "    this.Opacity = 0;",
  "    this.Size = new System.Drawing.Size(1, 1);",
  "    this.Location = new System.Drawing.Point(-32000, -32000);",
  "    long hw;",
  "    if (!string.IsNullOrWhiteSpace(initialHwnd) && long.TryParse(initialHwnd.Trim(), out hw) && hw != 0L) {",
  "      GetWindowThreadProcessId(new IntPtr(hw), out _electronPid);",
  "      StripCaption(hw);",
  "    }",
  "  }",
  "",
  "  protected override void OnLoad(EventArgs e) {",
  "    base.OnLoad(e);",
  "    this.Visible = false;",
  "    StartStdinLoop();",
  "    InitSmtc();",
  "    lock (_emitLock) {",
  '      Console.Out.WriteLine("SMTC_READY");',
  "      Console.Out.Flush();",
  "    }",
  "    _pollTimer = new System.Windows.Forms.Timer();",
  "    _pollTimer.Interval = 300;",
  "    _pollTimer.Tick += (s, ev) => { CheckFullscreen(); PollNow(); };",
  "    _pollTimer.Start();",
  "    CheckFullscreen();",
  "    PollNow();",
  "  }",
  "",
  "  private void CheckFullscreen() {",
  "    try {",
  "      IntPtr fg = GetForegroundWindow();",
  "      if (fg == IntPtr.Zero) return;",
  "      uint pid;",
  "      GetWindowThreadProcessId(fg, out pid);",
  "      if (pid == _ownPid || (_electronPid != 0 && pid == _electronPid)) {",
  "        return;",
  "      }",
  "      bool isFs = false;",
  "      if (fg != GetDesktopWindow() && fg != GetShellWindow() && IsWindowVisible(fg) && !IsIconic(fg)) {",
  "        StringBuilder cls = new StringBuilder(64);",
  "        GetClassName(fg, cls, cls.Capacity);",
  "        string clsName = cls.ToString();",
  '        if (clsName != "Progman" && clsName != "WorkerW" && clsName != "Shell_TrayWnd" && clsName != "Shell_SecondaryTrayWnd") {',
  "          int quns = 0;",
  "          bool hasQuns = (SHQueryUserNotificationState(out quns) == 0);",
  "          if (hasQuns && (quns == 2 || quns == 3 || quns == 4)) {",
  "            isFs = true;",
  "          } else {",
  "            RECT r;",
  "            if (GetWindowRect(fg, out r)) {",
  "              IntPtr mon = MonitorFromWindow(fg, 2);",
  "              MONITORINFO mi = new MONITORINFO();",
  "              mi.cbSize = Marshal.SizeOf(typeof(MONITORINFO));",
  "              if (mon != IntPtr.Zero && GetMonitorInfo(mon, ref mi)) {",
  "                bool coversMonitor = (r.Left <= mi.rcMonitor.Left && r.Top <= mi.rcMonitor.Top && r.Right >= mi.rcMonitor.Right && r.Bottom >= mi.rcMonitor.Bottom);",
  "                if (coversMonitor) {",
  "                  long style = GetWindowLongPtr(fg, -16).ToInt64();",
  "                  bool hasTitleBar = (style & 0x00C00000L) != 0;",
  "                  bool exactMonitorMatch = (Math.Abs(r.Left - mi.rcMonitor.Left) <= 1 && Math.Abs(r.Top - mi.rcMonitor.Top) <= 1 && Math.Abs(r.Right - mi.rcMonitor.Right) <= 1 && Math.Abs(r.Bottom - mi.rcMonitor.Bottom) <= 1);",
  "                  if (!hasTitleBar || exactMonitorMatch) {",
  "                    isFs = true;",
  "                  }",
  "                }",
  "              }",
  "            }",
  "          }",
  "        }",
  "      }",
  "      int val = isFs ? 1 : 0;",
  "      if (val != _lastFullscreen) {",
  "        _lastFullscreen = val;",
  "        lock (_emitLock) {",
  '          Console.Out.WriteLine("FULLSCREEN:" + val);',
  "          Console.Out.Flush();",
  "        }",
  "      }",
  "    } catch {}",
  "  }",
  "",
  "  private void InitSmtc() {",
  "    try {",
  "      _manager = AwaitOp<GlobalSystemMediaTransportControlsSessionManager>(GlobalSystemMediaTransportControlsSessionManager.RequestAsync());",
  "      if (_manager != null) {",
  "        _manager.SessionsChanged += (s, ev) => SafeBeginPoll();",
  "        _manager.CurrentSessionChanged += (s, ev) => SafeBeginPoll();",
  "      }",
  "    } catch (Exception ex) {",
  '      Console.Error.WriteLine("InitSmtc: " + ex.Message);',
  "    }",
  "  }",
  "",
  "  private void SafeBeginPoll() {",
  "    try {",
  "      if (!this.IsDisposed && this.IsHandleCreated) {",
  "        this.BeginInvoke((MethodInvoker)delegate { PollNow(); });",
  "      }",
  "    } catch {}",
  "  }",
  "",
  "  private void EnsureHooked(GlobalSystemMediaTransportControlsSession session) {",
  "    if (session == null) return;",
  "    int key = RuntimeHelpers.GetHashCode(session);",
  "    if (_hookedSessions.Contains(key)) return;",
  "    _hookedSessions.Add(key);",
  "    try {",
  "      session.PlaybackInfoChanged += (s, ev) => SafeBeginPoll();",
  "      session.MediaPropertiesChanged += (s, ev) => SafeBeginPoll();",
  "      session.TimelinePropertiesChanged += (s, ev) => SafeBeginPoll();",
  "    } catch {}",
  "  }",
  "",
  "  private GlobalSystemMediaTransportControlsSession GetBestSession() {",
  "    if (_manager == null) return null;",
  "    GlobalSystemMediaTransportControlsSession current = null;",
  "    try { current = _manager.GetCurrentSession(); } catch {}",
  "    IReadOnlyList<GlobalSystemMediaTransportControlsSession> sessions = null;",
  "    try { sessions = _manager.GetSessions(); } catch {}",
  "    if (sessions == null || sessions.Count == 0) {",
  "      EnsureHooked(current);",
  "      return current;",
  "    }",
  "",
  "    GlobalSystemMediaTransportControlsSession best = null;",
  "    int bestPlay = -1;",
  "    int bestSticky = -1;",
  "    long bestTicks = -1;",
  "    int bestCurr = -1;",
  "",
  "    for (int i = 0; i < sessions.Count; i++) {",
  "      GlobalSystemMediaTransportControlsSession s = sessions[i];",
  "      if (s == null) continue;",
  "      EnsureHooked(s);",
  "      try {",
  "        var info = s.GetPlaybackInfo();",
  "        if (info == null) continue;",
  "        var st = info.PlaybackStatus;",
  "        if (st == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Closed) continue;",
  "",
  "        string appId = s.SourceAppUserModelId ?? string.Empty;",
  "        var tl = s.GetTimelineProperties();",
  "        long ticks = (tl != null) ? tl.LastUpdatedTime.UtcTicks : 0L;",
  "        int play = (st == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing) ? 1 : 0;",
  "        int sticky = (!string.IsNullOrEmpty(_activeAppId) && appId == _activeAppId) ? 1 : 0;",
  "        int curr = (current != null && appId == (current.SourceAppUserModelId ?? string.Empty)) ? 1 : 0;",
  "",
  "        bool better = (best == null)",
  "          || (play > bestPlay)",
  "          || (play == bestPlay && sticky > bestSticky)",
  "          || (play == bestPlay && sticky == bestSticky && ticks > bestTicks)",
  "          || (play == bestPlay && sticky == bestSticky && ticks == bestTicks && curr > bestCurr);",
  "",
  "        if (better) {",
  "          best = s;",
  "          bestPlay = play;",
  "          bestSticky = sticky;",
  "          bestTicks = ticks;",
  "          bestCurr = curr;",
  "        }",
  "      } catch {}",
  "    }",
  "",
  "    if (best == null) best = current;",
  "    if (best != null) {",
  "      string chosenId = best.SourceAppUserModelId ?? string.Empty;",
  "      if (bestPlay == 1 || string.IsNullOrEmpty(_activeAppId)) {",
  "        _activeAppId = chosenId;",
  "      }",
  "    }",
  "    return best;",
  "  }",
  "",
  "  private string ReadThumbDataUrl(IRandomAccessStreamReference thumbRef) {",
  "    if (thumbRef == null) return string.Empty;",
  "    try {",
  "      using (var stream = AwaitOp<IRandomAccessStreamWithContentType>(thumbRef.OpenReadAsync())) {",
  "        if (stream == null || stream.Size == 0 || stream.Size > 5242880UL) return string.Empty;",
  "        uint size = (uint)stream.Size;",
  "        using (var inStream = stream.GetInputStreamAt(0))",
  "        using (var reader = new DataReader(inStream)) {",
  "          uint loaded = AwaitOp<uint>(reader.LoadAsync(size));",
  "          if (loaded == 0) return string.Empty;",
  "          byte[] bytes = new byte[loaded];",
  "          reader.ReadBytes(bytes);",
  "          string ct = stream.ContentType;",
  '          if (string.IsNullOrEmpty(ct) || !ct.StartsWith("image/")) {',
  "            if (bytes.Length >= 4 && bytes[0] == 0x89 && bytes[1] == 0x50 && bytes[2] == 0x4E && bytes[3] == 0x47) {",
  '              ct = "image/png";',
  "            } else if (bytes.Length >= 4 && bytes[0] == 0x52 && bytes[1] == 0x49 && bytes[2] == 0x46 && bytes[3] == 0x46) {",
  '              ct = "image/webp";',
  "            } else {",
  '              ct = "image/jpeg";',
  "            }",
  "          }",
  '          return "data:" + ct + ";base64," + Convert.ToBase64String(bytes);',
  "        }",
  "      }",
  "    } catch {",
  "      return string.Empty;",
  "    }",
  "  }",
  "",
  "  private static string EscapeJson(string s) {",
  "    if (string.IsNullOrEmpty(s)) return string.Empty;",
  "    var sb = new StringBuilder(s.Length + 8);",
  "    for (int i = 0; i < s.Length; i++) {",
  "      char c = s[i];",
  '      if (c == \'\\\\\') sb.Append("\\\\\\\\");',
  '      else if (c == \'"\') sb.Append("\\\\\\"");',
  '      else if (c == \'\\r\') sb.Append("\\\\r");',
  '      else if (c == \'\\n\') sb.Append("\\\\n");',
  '      else if (c == \'\\t\') sb.Append("\\\\t");',
  "      else if (c < 32) sb.AppendFormat(\"\\\\u{0:X4}\", (int)c);",
  "      else sb.Append(c);",
  "    }",
  "    return sb.ToString();",
  "  }",
  "",
  "  private void EmitJson(string title, string artist, string album, string status, string sourceApp, double pos, double dur, string thumb) {",
  "    string json = string.Format(",
  "      CultureInfo.InvariantCulture,",
  '      "MEDIA_JSON:{{\\"title\\":\\"{0}\\",\\"artist\\":\\"{1}\\",\\"album\\":\\"{2}\\",\\"status\\":\\"{3}\\",\\"sourceApp\\":\\"{4}\\",\\"position\\":{5:0.0},\\"duration\\":{6:0.0},\\"thumbnail\\":\\"{7}\\"}}",',
  "      EscapeJson(title),",
  "      EscapeJson(artist),",
  "      EscapeJson(album),",
  "      EscapeJson(status),",
  "      EscapeJson(sourceApp),",
  "      pos,",
  "      dur,",
  "      EscapeJson(thumb)",
  "    );",
  "    lock (_emitLock) {",
  "      Console.Out.WriteLine(json);",
  "      Console.Out.Flush();",
  "    }",
  "  }",
  "",
  "  public void PollNow() {",
  "    if (_polling) return;",
  "    _polling = true;",
  "    try {",
  "      var session = GetBestSession();",
  "      if (session == null) {",
  "        _activeAppId = string.Empty;",
  "        _lastThumbKey = string.Empty;",
  "        _lastThumbData = string.Empty;",
  "        _thumbAttempts = 0;",
  '        EmitJson("", "", "", "Closed", "", 0, 0, "");',
  "        return;",
  "      }",
  "",
  "      GlobalSystemMediaTransportControlsSessionMediaProperties props = null;",
  "      try {",
  "        props = AwaitOp<GlobalSystemMediaTransportControlsSessionMediaProperties>(session.TryGetMediaPropertiesAsync());",
  "      } catch {}",
  "",
  "      var pb = session.GetPlaybackInfo();",
  "      var tl = session.GetTimelineProperties();",
  '      string status = (pb != null) ? pb.PlaybackStatus.ToString() : "Closed";',
  "      double pos = 0;",
  "      double dur = 0;",
  "      if (tl != null) {",
  "        pos = Math.Max(0, tl.Position.TotalSeconds);",
  "        dur = Math.Max(0, tl.EndTime.TotalSeconds);",
  '        if (status == "Playing" && tl.LastUpdatedTime.Year > 2000) {',
  "          double elapsed = (DateTimeOffset.UtcNow - tl.LastUpdatedTime).TotalSeconds;",
  "          if (elapsed > 0 && elapsed < 86400) {",
  "            pos += elapsed;",
  "          }",
  "        }",
  "        if (dur > 0 && pos > dur) {",
  "          pos = dur;",
  "        }",
  "      }",
  "      string title = (props != null && props.Title != null) ? props.Title : string.Empty;",
  "      string artist = (props != null && props.Artist != null) ? props.Artist : string.Empty;",
  "      string album = (props != null && props.AlbumTitle != null) ? props.AlbumTitle : string.Empty;",
  "      string appId = session.SourceAppUserModelId ?? string.Empty;",
  "",
  '      string thumbKey = appId + "|" + title + "|" + artist + "|" + album;',
  "      if (thumbKey != _lastThumbKey) {",
  "        _lastThumbKey = thumbKey;",
  "        _lastThumbData = string.Empty;",
  "        _thumbAttempts = 0;",
  "      }",
  "      if (string.IsNullOrEmpty(_lastThumbData) && _thumbAttempts < 8 && props != null && props.Thumbnail != null) {",
  "        _thumbAttempts++;",
  "        _lastThumbData = ReadThumbDataUrl(props.Thumbnail);",
  "      }",
  "",
  "      EmitJson(title, artist, album, status, appId, pos, dur, _lastThumbData);",
  "    } catch {",
  '      EmitJson("", "", "", "Closed", "", 0, 0, "");',
  "    } finally {",
  "      _polling = false;",
  "    }",
  "  }",
  "",
  "  private static void Tap(byte vk) {",
  "    keybd_event(vk, 0, 0, UIntPtr.Zero);",
  "    keybd_event(vk, 0, 2, UIntPtr.Zero);",
  "  }",
  "",
  "  private static void StripCaption(long hwndVal) {",
  "    IntPtr hWnd = new IntPtr(hwndVal);",
  "    long style = GetWindowLongPtr(hWnd, -16).ToInt64();",
  "    long cleanStyle = style & ~0x00CF0000L;",
  "    if (cleanStyle != style) {",
  "      SetWindowLongPtr(hWnd, -16, new IntPtr(cleanStyle));",
  "    }",
  "    long exStyle = GetWindowLongPtr(hWnd, -20).ToInt64();",
  "    long cleanEx = exStyle & ~0x00000301L;",
  "    if (cleanEx != exStyle) {",
  "      SetWindowLongPtr(hWnd, -20, new IntPtr(cleanEx));",
  "    }",
  "    SetWindowPos(hWnd, IntPtr.Zero, 0, 0, 0, 0, 0x0037);",
  "  }",
  "",
  "  private void HandleCommand(string rawCmd) {",
  "    if (string.IsNullOrWhiteSpace(rawCmd)) return;",
  "    string cmd = rawCmd.Trim().ToUpperInvariant();",
  '    if (cmd.StartsWith("STRIP_FRAME ")) {',
  "      long hwndVal;",
  "      if (long.TryParse(cmd.Substring(12).Trim(), out hwndVal) && hwndVal != 0L) {",
  "        if (_electronPid == 0) GetWindowThreadProcessId(new IntPtr(hwndVal), out _electronPid);",
  "        StripCaption(hwndVal);",
  "      }",
  "      return;",
  "    }",
  "",
  "    var session = GetBestSession();",
  '    if (cmd == "TOGGLE") {',
  "      if (session != null) {",
  "        if (!string.IsNullOrEmpty(session.SourceAppUserModelId)) _activeAppId = session.SourceAppUserModelId;",
  "        var pbBefore = session.GetPlaybackInfo();",
  "        var beforeSt = (pbBefore != null) ? pbBefore.PlaybackStatus : GlobalSystemMediaTransportControlsSessionPlaybackStatus.Closed;",
  "        try {",
  "          if (beforeSt == GlobalSystemMediaTransportControlsSessionPlaybackStatus.Playing) {",
  "            AwaitOp<bool>(session.TryPauseAsync());",
  "          } else {",
  "            AwaitOp<bool>(session.TryPlayAsync());",
  "          }",
  "        } catch {}",
  "        Application.DoEvents();",
  "        Thread.Sleep(120);",
  "        Application.DoEvents();",
  "        var pbAfter = session.GetPlaybackInfo();",
  "        var afterSt = (pbAfter != null) ? pbAfter.PlaybackStatus : beforeSt;",
  "        if (afterSt == beforeSt) {",
  "          Tap(0xB3);",
  "          Thread.Sleep(100);",
  "          Application.DoEvents();",
  "        }",
  "      } else {",
  "        Tap(0xB3);",
  "        Thread.Sleep(110);",
  "      }",
  "      PollNow();",
  '    } else if (cmd == "NEXT") {',
  "      bool ok = false;",
  "      if (session != null) {",
  "        try { ok = AwaitOp<bool>(session.TrySkipNextAsync()); } catch {}",
  "      }",
  "      if (!ok) Tap(0xB0);",
  "      Thread.Sleep(150);",
  "      PollNow();",
  '    } else if (cmd == "PREV") {',
  "      bool ok = false;",
  "      if (session != null) {",
  "        try { ok = AwaitOp<bool>(session.TrySkipPreviousAsync()); } catch {}",
  "      }",
  "      if (!ok) Tap(0xB1);",
  "      Thread.Sleep(150);",
  "      PollNow();",
  '    } else if (cmd == "VOL_UP") {',
  "      Tap(0xAF);",
  '    } else if (cmd == "VOL_DOWN") {',
  "      Tap(0xAE);",
  '    } else if (cmd == "VOL_MUTE") {',
  "      Tap(0xAD);",
  "    }",
  "  }",
  "",
  "  private void StartStdinLoop() {",
  "    Thread t = new Thread(() => {",
  "      try {",
  "        string line;",
  "        while ((line = Console.In.ReadLine()) != null) {",
  "          string captured = line;",
  "          if (!this.IsDisposed && this.IsHandleCreated) {",
  "            this.BeginInvoke((MethodInvoker)delegate { HandleCommand(captured); });",
  "          }",
  "        }",
  "      } catch {}",
  "      Environment.Exit(0);",
  "    });",
  "    t.IsBackground = true;",
  "    t.Start();",
  "  }",
  "}",
  '"@',
  "",
  "$cp = New-Object System.CodeDom.Compiler.CompilerParameters",
  "$cp.GenerateInMemory = $true",
  "$cp.GenerateExecutable = $false",
  "[void]$cp.ReferencedAssemblies.Add('System.dll')",
  "[void]$cp.ReferencedAssemblies.Add('System.Core.dll')",
  "[void]$cp.ReferencedAssemblies.Add('System.Drawing.dll')",
  "[void]$cp.ReferencedAssemblies.Add('System.Windows.Forms.dll')",
  "",
  "$gacFacades = @(",
  "  'System.Runtime, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a',",
  "  'System.Runtime.InteropServices.WindowsRuntime, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a',",
  "  'System.Runtime.InteropServices, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a',",
  "  'System.Threading.Tasks, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a',",
  "  'System.IO, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a',",
  "  'System.Collections, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a',",
  "  'System.Globalization, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a',",
  "  'System.ObjectModel, Version=4.0.0.0, Culture=neutral, PublicKeyToken=b03f5f7f11d50a3a'",
  ")",
  "foreach ($asmName in $gacFacades) {",
  "  try {",
  "    $asm = [System.Reflection.Assembly]::Load($asmName)",
  "    if ($asm -and $asm.Location) { [void]$cp.ReferencedAssemblies.Add($asm.Location) }",
  "  } catch {}",
  "}",
  "",
  "$winmdDir = Join-Path $env:SystemRoot 'System32\\WinMetadata'",
  "foreach ($w in @('Windows.Foundation.winmd', 'Windows.Media.winmd', 'Windows.Storage.winmd')) {",
  "  $wp = Join-Path $winmdDir $w",
  "  if (Test-Path $wp) { [void]$cp.ReferencedAssemblies.Add($wp) }",
  "}",
  "",
  "$provider = New-Object Microsoft.CSharp.CSharpCodeProvider",
  "$results = $provider.CompileAssemblyFromSource($cp, $csCode)",
  "if ($results.Errors.HasErrors) {",
  "  foreach ($err in $results.Errors) {",
  "    [Console]::Error.WriteLine('CompileErr: ' + $err.ToString())",
  "  }",
  "  exit 1",
  "}",
  "",
  "$hostForm = New-Object MochiSmtcHost($Hwnd)",
  "[System.Windows.Forms.Application]::Run($hostForm)",
].join("\r\n");

function getMainWindowHwndString() {
  if (!mainWindow || mainWindow.isDestroyed()) return null;
  try {
    const buf = mainWindow.getNativeWindowHandle();
    if (!buf || buf.length < 4) return null;
    if (buf.length >= 8 && typeof buf.readBigUInt64LE === "function") {
      return buf.readBigUInt64LE(0).toString();
    }
    return buf.readUInt32LE(0).toString();
  } catch {
    return null;
  }
}

function stripNativeWindowFrame() {
  const hwndStr = getMainWindowHwndString();
  if (!hwndStr || !smtcProc || !smtcProc.stdin.writable) return;
  smtcProc.stdin.write(`STRIP_FRAME ${hwndStr}\n`);
}

function startSmtcWorker() {
  if (smtcProc || process.platform !== "win32") return;
  try {
    const psPath = path.join(os.tmpdir(), "mochibar_smtc_worker.ps1");
    fs.writeFileSync(psPath, "\uFEFF" + SMTC_PS_SCRIPT, "utf8");

    const psArgs = ["-Sta", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", psPath];
    const initialHwnd = getMainWindowHwndString();
    if (initialHwnd) {
      psArgs.push("-Hwnd", initialHwnd);
    }

    smtcProc = spawn("powershell.exe", psArgs, {
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"],
    });

    stripNativeWindowFrame();

    let buffer = "";
    smtcProc.stdout.on("data", (chunk) => {
      buffer += chunk.toString("utf8");
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || "";
      for (const line of lines) {
        if (line === "SMTC_READY") {
          stripNativeWindowFrame();
          continue;
        }
        if (line.startsWith("FULLSCREEN:")) {
          isFullscreenActive = line.slice("FULLSCREEN:".length).trim() === "1";
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("fullscreen-state", isFullscreenActive);
          }
          continue;
        }
        if (!line.startsWith("MEDIA_JSON:")) continue;
        try {
          const parsed = JSON.parse(line.slice("MEDIA_JSON:".length));
          latestSystemMedia = parsed;
          if (mainWindow && !mainWindow.isDestroyed()) {
            mainWindow.webContents.send("system-media-update", parsed);
          }
        } catch {}
      }
    });

    smtcProc.stderr.on("data", (err) => {
      const msg = err.toString("utf8").trim();
      if (msg) console.error("[MochiBar SMTC]", msg);
    });

    smtcProc.on("exit", () => {
      smtcProc = null;
    });
  } catch {
    smtcProc = null;
  }
}

function sendSmtcCommand(action) {
  if (!smtcProc || !smtcProc.stdin.writable) return;
  const allowed = new Set(["TOGGLE", "NEXT", "PREV", "VOL_UP", "VOL_DOWN", "VOL_MUTE"]);
  const cmd = String(action || "").toUpperCase();
  if (allowed.has(cmd)) {
    smtcProc.stdin.write(cmd + "\n");
  }
}

/* ============================================================================
3. Full-Screen Borderless Color Picker
   ============================================================================ */

async function pickScreenColorFromDesktop() {
  const primary = screen.getPrimaryDisplay();
  const { x, y, width, height } = primary.bounds;
  const sources = await desktopCapturer.getSources({
    types: ["screen"],
    thumbnailSize: primary.size,
  });
  const source =
    sources.find((s) => String(s.display_id) === String(primary.id)) || sources[0];
  if (!source || !source.thumbnail || source.thumbnail.isEmpty()) return null;

  const thumbnail = source.thumbnail;
  const dataUrl = thumbnail.toDataURL();

  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      ipcMain.removeListener("picker-commit", onCommit);
      ipcMain.removeListener("picker-cancel", onCancel);
      if (!pickerWin.isDestroyed()) pickerWin.destroy();
      resolve(val);
    };

    const pickerWin = new BrowserWindow({
      x,
      y,
      width,
      height,
      title: "",
      frame: false,
      transparent: true,
      backgroundColor: "#00000000",
      thickFrame: false,
      roundedCorners: false,
      hasShadow: false,
      alwaysOnTop: true,
      skipTaskbar: true,
      movable: false,
      fullscreenable: false,
      webPreferences: {
        nodeIntegration: true,
        contextIsolation: false,
      },
    });

    pickerWin.removeMenu();
    pickerWin.setMenuBarVisibility(false);
    pickerWin.setAlwaysOnTop(true, "screen-saver");

    const onCommit = (_ev, coords) => {
      try {
        const thumbSize = thumbnail.getSize();
        const px = Math.max(0, Math.min(thumbSize.width - 1, Math.round(coords.x)));
        const py = Math.max(0, Math.min(thumbSize.height - 1, Math.round(coords.y)));
        const bmp = thumbnail.crop({ x: px, y: py, width: 1, height: 1 }).toBitmap();
        const r = bmp[2];
        const g = bmp[1];
        const b = bmp[0];
        const hex =
          "#" +
          [r, g, b]
            .map((v) => v.toString(16).padStart(2, "0"))
            .join("")
            .toUpperCase();
        clipboard.writeText(hex);
        finish(hex);
      } catch {
        finish(null);
      }
    };

    const onCancel = () => finish(null);

    ipcMain.on("picker-commit", onCommit);
    ipcMain.on("picker-cancel", onCancel);
    pickerWin.on("closed", () => finish(null));

    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8" />
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  html, body {
    width: 100vw; height: 100vh; overflow: hidden;
    cursor: crosshair; user-select: none;
    background: #000;
  }
  #shot { position: fixed; inset: 0; width: 100vw; height: 100vh; object-fit: fill; pointer-events: none; }
  #loupe {
    position: fixed; pointer-events: none; transform: translate(16px, 16px);
    display: flex; align-items: center; gap: 8px;
    padding: 5px 10px 5px 6px; border-radius: 999px;
    background: rgba(15, 16, 22, 0.92); color: #fff;
    border: 1px solid rgba(255,255,255,0.22);
    box-shadow: 0 10px 28px rgba(0,0,0,0.55);
    font: 600 12px/1 "SF Mono", Consolas, monospace;
  }
  #swatch {
    width: 18px; height: 18px; border-radius: 50%;
    border: 2px solid #fff; flex-shrink: 0;
  }
</style>
</head>
<body>
  <img id="shot" src="${dataUrl}" />
  <div id="loupe"><span id="swatch"></span><span id="hex">#000000</span></div>
  <script>
    const { ipcRenderer } = require("electron");
    const img = document.getElementById("shot");
    const loupe = document.getElementById("loupe");
    const swatch = document.getElementById("swatch");
    const hexEl = document.getElementById("hex");
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    img.onload = () => {
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      ctx.drawImage(img, 0, 0);
    };
    function sampleHex(cx, cy) {
      if (!canvas.width) return "#000000";
      const sx = Math.max(0, Math.min(canvas.width - 1, Math.round(cx * canvas.width / window.innerWidth)));
      const sy = Math.max(0, Math.min(canvas.height - 1, Math.round(cy * canvas.height / window.innerHeight)));
      const d = ctx.getImageData(sx, sy, 1, 1).data;
      return "#" + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, "0")).join("").toUpperCase();
    }
    window.addEventListener("mousemove", (e) => {
      const hex = sampleHex(e.clientX, e.clientY);
      swatch.style.background = hex;
      hexEl.textContent = hex;
      const lx = e.clientX + 130 > window.innerWidth ? e.clientX - 120 : e.clientX;
      const ly = e.clientY + 50 > window.innerHeight ? e.clientY - 46 : e.clientY;
      loupe.style.left = lx + "px";
      loupe.style.top = ly + "px";
    });
    window.addEventListener("mousedown", (e) => {
      if (e.button === 2) { ipcRenderer.send("picker-cancel"); return; }
      ipcRenderer.send("picker-commit", { x: e.clientX, y: e.clientY });
    });
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") ipcRenderer.send("picker-cancel");
    });
  </script>
</body>
</html>`;

    pickerWin.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(html));
  });
}

/* ============================================================================
4. Notch Window, Cursor Tracking & System Tray
   ============================================================================ */

function centerWindowAtTop() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  const primary = screen.getPrimaryDisplay();
  const { x, y, width } = primary.bounds;
  const targetX = Math.round(x + (width - WINDOW_WIDTH) / 2);
  mainWindow.setPosition(targetX, y);
  mainWindow.setAlwaysOnTop(true, "screen-saver");
  stripNativeWindowFrame();
}

function setBarEnabledHost(enabled) {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  isBarVisible = Boolean(enabled);
  if (isBarVisible) {
    centerWindowAtTop();
    mainWindow.showInactive();
  } else {
    mainWindow.setIgnoreMouseEvents(true, { forward: true });
    lastIgnoreMouse = true;
    mainWindow.hide();
  }
  updateTrayMenu();
}

function toggleNotchFromHost() {
  if (!mainWindow || mainWindow.isDestroyed()) return;
  if (!isBarVisible) {
    setBarEnabledHost(true);
    mainWindow.webContents.send("bar-enabled-changed", true);
  }
  mainWindow.webContents.send("toggle-pin");
}

function startGlobalCursorPoll() {
  if (cursorPollTimer) clearInterval(cursorPollTimer);
  cursorPollTimer = setInterval(() => {
    if (!mainWindow || mainWindow.isDestroyed() || !isBarVisible) return;
    const cursor = screen.getCursorScreenPoint();
    const { x, y, width, height } = screen.getPrimaryDisplay().bounds;
    const nx = Math.max(-1, Math.min(1, ((cursor.x - x) / Math.max(1, width)) * 2 - 1));
    const ny = Math.max(0, Math.min(1, (cursor.y - y) / Math.max(1, height)));
    if (
      lastCursorNorm.nx === null ||
      Math.abs(nx - lastCursorNorm.nx) > 0.002 ||
      Math.abs(ny - lastCursorNorm.ny) > 0.002
    ) {
      lastCursorNorm = { nx, ny };
      mainWindow.webContents.send("global-cursor", { nx, ny });
    }
  }, 50);
}

function createNotchWindow() {
  Menu.setApplicationMenu(null);

  const primary = screen.getPrimaryDisplay();
  const { x, y, width } = primary.bounds;
  const startX = Math.round(x + (width - WINDOW_WIDTH) / 2);

  mainWindow = new BrowserWindow({
    title: "",
    width: WINDOW_WIDTH,
    height: WINDOW_HEIGHT,
    x: startX,
    y,
    type: "toolbar",
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    thickFrame: false,
    roundedCorners: false,
    focusable: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    movable: false,
    fullscreenable: false,
    hasShadow: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.on("page-title-updated", (e) => e.preventDefault());
  mainWindow.removeMenu();
  mainWindow.setMenuBarVisibility(false);
  mainWindow.setAlwaysOnTop(true, "screen-saver");
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  mainWindow.setIgnoreMouseEvents(true, { forward: true });

  mainWindow.on("show", () => stripNativeWindowFrame());
  mainWindow.on("focus", () => stripNativeWindowFrame());
  mainWindow.on("blur", () => stripNativeWindowFrame());

  mainWindow.loadFile(path.join(__dirname, "index_5.html"));

  mainWindow.once("ready-to-show", () => {
    centerWindowAtTop();
    stripNativeWindowFrame();
    setTimeout(() => stripNativeWindowFrame(), 250);
    setTimeout(() => stripNativeWindowFrame(), 800);
    setTimeout(() => stripNativeWindowFrame(), 1600);
    if (isBarVisible) mainWindow.showInactive();
  });

  mainWindow.on("closed", () => {
    if (cursorPollTimer) {
      clearInterval(cursorPollTimer);
      cursorPollTimer = null;
    }
    mainWindow = null;
  });

  startGlobalCursorPoll();
}

function updateTrayMenu() {
  if (!tray) return;
  const contextMenu = Menu.buildFromTemplate([
    {
      label: isBarVisible ? "Turn MochiBar Off" : "Turn MochiBar On",
      click: () => {
        setBarEnabledHost(!isBarVisible);
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send("bar-enabled-changed", isBarVisible);
        }
      },
    },
    { label: "Toggle Pin", click: () => toggleNotchFromHost() },
    { label: "Re-center Notch", click: () => centerWindowAtTop() },
    { type: "separator" },
    { label: "Quit MochiBar", click: () => app.quit() },
  ]);
  tray.setContextMenu(contextMenu);
}

function createSystemTray() {
  tray = new Tray(createTrayIcon());
  tray.setToolTip("MochiBar — Ctrl+Space to pin · Ctrl+Shift+Space to toggle on/off");
  updateTrayMenu();
  tray.on("click", () => toggleNotchFromHost());
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    centerWindowAtTop();
    toggleNotchFromHost();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);

    ipcMain.on("set-ignore-mouse", (_event, ignore) => {
      if (!mainWindow || mainWindow.isDestroyed()) return;
      const shouldIgnore = Boolean(ignore);
      mainWindow.setIgnoreMouseEvents(shouldIgnore, { forward: true });
      if (lastIgnoreMouse !== shouldIgnore) {
        lastIgnoreMouse = shouldIgnore;
        mainWindow.setFocusable(!shouldIgnore);
        stripNativeWindowFrame();
        setTimeout(() => stripNativeWindowFrame(), 15);
        setTimeout(() => stripNativeWindowFrame(), 60);
      }
    });

    ipcMain.on("set-bar-enabled", (_event, enabled) => {
      setBarEnabledHost(Boolean(enabled));
    });

    ipcMain.handle("get-fullscreen-state", () => isFullscreenActive);
    ipcMain.handle("get-system-stats", () => getSystemStats());
    ipcMain.handle("get-system-media", () => latestSystemMedia);
    ipcMain.on("media-control", (_event, action) => sendSmtcCommand(action));

    ipcMain.handle("open-path", async (_event, filePath) => {
      if (!filePath) return "";
      return shell.openPath(String(filePath));
    });
    ipcMain.handle("open-external", async (_event, url) => {
      if (!url) return;
      return shell.openExternal(String(url));
    });
    ipcMain.handle("pick-screen-color", () => pickScreenColorFromDesktop());

    ipcMain.handle("get-login-item", () => Boolean(app.getLoginItemSettings().openAtLogin));
    ipcMain.handle("set-login-item", (_event, openAtLogin) => {
      app.setLoginItemSettings({ openAtLogin: Boolean(openAtLogin) });
      return Boolean(app.getLoginItemSettings().openAtLogin);
    });

    if (app.isPackaged) {
      const startupFlag = path.join(app.getPath("userData"), "startup-initialized.flag");
      if (!fs.existsSync(startupFlag)) {
        app.setLoginItemSettings({ openAtLogin: true });
        try {
          fs.writeFileSync(startupFlag, "1", "utf8");
        } catch {}
      }
    }

    createNotchWindow();
    startSmtcWorker();
    createSystemTray();

    globalShortcut.register("Control+Space", () => toggleNotchFromHost());
    globalShortcut.register("Control+Shift+Space", () => {
      setBarEnabledHost(!isBarVisible);
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send("bar-enabled-changed", isBarVisible);
      }
    });
    screen.on("display-metrics-changed", () => centerWindowAtTop());
  });
}

app.on("will-quit", () => {
  globalShortcut.unregisterAll();
  if (cursorPollTimer) clearInterval(cursorPollTimer);
  if (smtcProc) {
    try { smtcProc.kill(); } catch {}
    smtcProc = null;
  }
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});