/* Mobil Garaj: HTTPS endpoint is fixed when the APK is built. */
(function (window) {
    "use strict";
    const nativeApp = window.location.protocol === "https:" &&
        window.location.hostname === "localhost" && !window.location.port;
    const configured = String(window.MOBIL_GARAJ_API_URL || "").replace(/\/+$/, "");
    const valid = /^https:\/\/[a-z\d.-]+$/i.test(configured);
    window.MobilGarajMobile = {
        isNativeApp: nativeApp,
        serverUrl: nativeApp && valid ? configured : "",
        apiBase: nativeApp && valid ? configured + "/api" : null
    };
    if (nativeApp && valid) {
        const urlKey = "mobilGaraj_serverUrl";
        const sessionServer = window.localStorage.getItem("mobilGaraj_loginServer");
        if (sessionServer && sessionServer !== configured) window.MobilGarajSession?.clear?.();
        window.localStorage.setItem(urlKey, configured);
    }
    if (window.location.pathname.endsWith("/login.html") &&
        window.MobilGarajSession?.hasSession?.()) {
        window.location.replace("home.html");
    }
})(window);
