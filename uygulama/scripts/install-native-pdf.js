"use strict";
// This installer runs AFTER `npx cap sync android` on every APK build.
// Capacitor generates the android directory afresh for a clean ZIP checkout,
// so keeping the Java source only in android/ would silently lose the PDF plugin.
const fs = require("node:fs");
const path = require("node:path");

function install(projectDir = path.resolve(__dirname, "..")) {
  const config = JSON.parse(fs.readFileSync(path.join(projectDir, "capacitor.config.json"), "utf8"));
  const appId = config.appId;
  if (!/^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)+$/.test(appId)) {
    throw new Error("Capacitor appId geçersiz.");
  }
  // The native files use the same known package as this project's appId.
  if (appId !== "com.mobilgaraj.deneme") {
    throw new Error("Android paket adı değişti. PDF eklentisi yeni paket adına uyarlanmalı.");
  }
  const androidDir = path.join(projectDir, "android");
  const manifest = path.join(androidDir, "app", "src", "main", "AndroidManifest.xml");
  if (!fs.existsSync(manifest)) throw new Error("Android projesi yok. Önce npx cap add android çalıştırın.");
  const srcDir = path.join(projectDir, "native", "android", "com", "mobilgaraj", "deneme");
  const dstDir = path.join(androidDir, "app", "src", "main", "java", "com", "mobilgaraj", "deneme");
  fs.mkdirSync(dstDir, { recursive: true });
  const activity = fs.readFileSync(path.join(srcDir, "MainActivity.java"), "utf8");
  const plugin = fs.readFileSync(path.join(srcDir, "MobilGarajPdfPlugin.java"), "utf8");
  if (!activity.includes("registerPlugin(MobilGarajPdfPlugin.class)")) throw new Error("MainActivity.java PDF kaydını başlatmıyor.");
  if (!plugin.includes('@CapacitorPlugin(name = "MobilGarajPdf")')) throw new Error("PDF eklentisi Capacitor'a kayıtlı değil.");
  if (!plugin.includes("MediaStore.Downloads") || !plugin.includes("ACTION_CREATE_DOCUMENT")) throw new Error("PDF indirme yolları eksik.");
  for (const [name, content] of [["MainActivity.java", activity], ["MobilGarajPdfPlugin.java", plugin]]) {
    fs.writeFileSync(path.join(dstDir, name), content, "utf8");
  }
  for (const name of ["MainActivity.java", "MobilGarajPdfPlugin.java"]) {
    if (!fs.existsSync(path.join(dstDir, name))) throw new Error("Android PDF eklentisi kopyalanamadı: " + name);
  }
  console.log("[OK] MobilGarajPdf Android eklentisi (kaydet, aç, paylaş) kuruldu.");
  return dstDir;
}
if (require.main === module) {
  try { install(); }
  catch (error) { console.error("[HATA] PDF eklentisi:", error.message); process.exitCode = 1; }
}
module.exports = { install };
