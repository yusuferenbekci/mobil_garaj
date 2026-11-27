/* Mobil Garaj Android baglanti ayarlari. API anahtari ASLA uygulamaya koyulmaz. */
(function (window) {
    "use strict";
    const KEY = "mobilGaraj_serverUrl";
    const nativeApp = window.location.protocol === "https:" &&
        window.location.hostname === "localhost" && !window.location.port;
    const stored = nativeApp ? (window.localStorage.getItem(KEY) || "").trim() : "";
    const serverUrl = stored.replace(/\/+$/, "");
    const valid = /^https?:\/\/[a-z0-9\-.]+(?::\d{1,5})?$/i.test(serverUrl);
    window.MobilGarajMobile = {
        isNativeApp: nativeApp,
        serverUrl: valid ? serverUrl : "",
        apiBase: nativeApp ? (valid ? serverUrl + "/api" : "") : null,
        settingsPage: "index.html?ayar=1"
    };
    if (nativeApp && !valid && !window.location.pathname.endsWith("/index.html")) {
        window.location.replace("index.html?ayar=1");
    }
    // Kayitli oturum varsa login ekranini atla; garajini dogrudan ac.
    if ((!nativeApp || valid) && window.location.pathname.endsWith("/login.html") &&
        window.MobilGarajSession && window.MobilGarajSession.hasSession()) {
        window.location.replace("home.html");
        return;
    }
    if (nativeApp) {
        window.addEventListener("DOMContentLoaded", function () {
            if (!window.location.pathname.endsWith("/login.html")) return;
            const a = document.createElement("a");
            a.href = "index.html?ayar=1";
            a.textContent = "Sunucu ayarları";
            a.setAttribute("aria-label", "Sunucu bağlantı ayarlarını değiştir");
            a.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:1000;padding:9px 12px;border-radius:12px;background:rgba(14,35,61,.85);color:white;font:12px sans-serif;text-decoration:none";
            document.body.appendChild(a);
        });
    }
})(window);
