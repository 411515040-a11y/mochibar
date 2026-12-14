"use strict";

const { contextBridge, ipcRenderer, webUtils } = require("electron");

function subscribeChannel(channel, cb) {
  if (typeof cb !== "function") return () => {};
  const handler = (_event, payload) => cb(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

contextBridge.exposeInMainWorld("MochiDesktopBridge", {
  isNative: true,
  platform: process.platform,
  setIgnoreMouse: (ignore) => ipcRenderer.send("set-ignore-mouse", Boolean(ignore)),
  setBarEnabled: (enabled) => ipcRenderer.send("set-bar-enabled", Boolean(enabled)),
  onBarEnabledChanged: (cb) => subscribeChannel("bar-enabled-changed", cb),
  onFullscreenState: (cb) => subscribeChannel("fullscreen-state", cb),
  getFullscreenState: () => ipcRenderer.invoke("get-fullscreen-state"),
  getSystemStats: () => ipcRenderer.invoke("get-system-stats"),
  onTogglePin: (cb) => subscribeChannel("toggle-pin", cb),
  onGlobalCursor: (cb) => subscribeChannel("global-cursor", cb),
  mediaControl: (action) => ipcRenderer.send("media-control", action),
  onSystemMediaUpdate: (cb) => subscribeChannel("system-media-update", cb),
  getSystemMedia: () => ipcRenderer.invoke("get-system-media"),
  openPath: (filePath) => ipcRenderer.invoke("open-path", filePath),
  openExternal: (url) => ipcRenderer.invoke("open-external", url),
  pickScreenColor: () => ipcRenderer.invoke("pick-screen-color"),
  getLoginItem: () => ipcRenderer.invoke("get-login-item"),
  setLoginItem: (openAtLogin) => ipcRenderer.invoke("set-login-item", Boolean(openAtLogin)),
  getPathForFile: (file) => {
    try {
      return webUtils?.getPathForFile ? webUtils.getPathForFile(file) : file?.path || null;
    } catch {
      return file?.path || null;
    }
  },
});