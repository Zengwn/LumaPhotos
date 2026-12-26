// Keep local files, bundled resources and our file-backed media handler only.
function localPath(value) {
  if (typeof value !== "string" || /^[\\/]{2}|^[a-z][a-z0-9+.-]+:\/\//i.test(value))
    throw Error("离线模式仅支持本机路径");
  return value;
}
function allowed(value) {
  try {
    const u = new URL(value);
    if (u.protocol === "luma-media:") return u.host === "library" && /^\/r\d+$/.test(u.pathname);
    if (u.protocol === "file:") return !u.host && !/^[\\/]{2}/.test(decodeURIComponent(u.pathname));
    return ["blob:", "data:"].includes(u.protocol) || value === "about:blank";
  } catch { return false; }
}
function beforeReady(cmd) {
  for (const flag of ["disable-background-networking", "disable-component-update",
    "disable-domain-reliability", "disable-sync", "no-first-run", "no-default-browser-check",
    "disable-breakpad", "disable-client-side-phishing-detection", "disable-quic",
    "no-proxy-server", "disable-extensions", "dns-prefetch-disable"]) cmd.appendSwitch(flag);
  cmd.appendSwitch("host-resolver-rules", "MAP * ~NOTFOUND");
  cmd.appendSwitch("force-webrtc-ip-handling-policy", "disable_non_proxied_udp");
  cmd.appendSwitch("disable-features", [cmd.getSwitchValue("disable-features"), "MediaRouter",
    "OptimizationHints", "AutofillServerCommunication", "DialMediaRouteProvider",
    "CastMediaRouteProvider", "Translate", "NetworkTimeServiceQuerying",
    "CertificateTransparencyComponentUpdater", "InterestFeedContentSuggestions"].filter(Boolean).join(","));
}
function restrict(s) {
  s.setPermissionCheckHandler(() => false);
  s.setPermissionRequestHandler((wc, permission, reply) => reply(false));
  // Set a non-network dictionary base before touching the spellchecker service.
  // Disabling the UI alone can initialize a default dictionary on a clean profile.
  if (process.platform !== "darwin") {
    s.setSpellCheckerDictionaryDownloadURL(require("node:url").pathToFileURL(require("node:path").join(__dirname,"disabled-dictionaries") + require("node:path").sep).href);
    s.setSpellCheckerLanguages([]);
  }
  s.setSpellCheckerEnabled(false);
  s.webRequest.onBeforeRequest((request, done) => done({ cancel: !allowed(request.url) }));
}
module.exports = { beforeReady, restrict, localPath, allowed };
