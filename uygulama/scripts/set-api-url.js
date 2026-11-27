"use strict";
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
const addressFile = path.join(root, "SUNUCU_ADRESI.txt");
let raw;
try { raw = fs.readFileSync(addressFile, "utf8").trim().replace(/\/+$/, ""); }
catch (_) { console.error("[HATA] SUNUCU_ADRESI.txt eksik."); process.exit(1); }
let url;
try { url = new URL(raw); }
catch (_) { console.error("[HATA] SUNUCU_ADRESI.txt icine Render HTTPS adresini yaz."); process.exit(1); }
if (url.protocol !== "https:" || url.pathname !== "/" || url.search || url.hash ||
    url.username || url.password || url.port || !/^[a-z0-9.-]+$/i.test(url.hostname) ||
    /SENIN|ORNEK|EXAMPLE/i.test(url.hostname) ||
    /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/i.test(url.hostname)) {
    console.error("[HATA] Gecerli bir HTTPS sunucu adresi gerekiyor (ornegin https://mobil-garaj.onrender.com).");
    process.exit(1);
}
const script = "/* PUBLIC endpoint. No API keys or secrets here. */\n" +
    "window.MOBIL_GARAJ_API_URL = " + JSON.stringify(url.origin) + ";\n";
fs.writeFileSync(path.join(root,"uygulama","www","backend-config.js"), script, "utf8");
console.log("[OK] APK internetteki sunucuya otomatik baglanacak: " + url.origin);
