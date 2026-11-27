"use strict";
const fs = require("node:fs");
const path = require("node:path");
function prepare(projectDir = path.resolve(__dirname, "..")) {
  const src = path.join(projectDir, "assets", "logo.png");
  const dst = path.join(projectDir, "www", "images", "app-logo.png");
  if (!fs.existsSync(src)) {
    // No false promise: we cannot recover a user's logo from a past APK.
    console.log("[BILGI] Logo seçilmemiş. Logolu APK için LOGO_EKLE_VE_APK_YAP.bat çalıştırın.");
    return false;
  }
  const buf=fs.readFileSync(src);
  if (buf.length<24 || !buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) {
    throw new Error("Logo PNG değil: uygulama/assets/logo.png");
  }
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.writeFileSync(dst,buf);
  console.log("[OK] Seçilen logo bağlantı ekranına eklendi (uygulama/www/images/app-logo.png).");
  return true;
}
if (require.main === module) {
  try { prepare(); }
  catch (error) { console.error("[HATA] Logo:",error.message); process.exitCode=1; }
}
module.exports={prepare};
