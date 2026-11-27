/* Mobil Garaj - fiyat sorularında rakam üretmeden ilan arama bağlantısı sunan yardımcılar.
   Diğer web sorularının hata ve kaynak kontrollerini de destekler. */
"use strict";

function isPriceQuestion(question) {
    const normalized = String(question || "").toLocaleLowerCase("tr-TR")
        .replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u")
        .replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c");
    return /\b(?:fiyat\w*|piyasa\w*|ilan\w*|emsal\w*|deger\w*|ederi|ne\s+eder|kac\s+para|kac\s+eder|kaca\s+sat\w*|kac\s+sat\w*|kactan\s+sat\w*|kac\s+tl|ne\s+kadar|satiliyor|satilir)\b/.test(normalized);
}

// Fiyat isteyen kullanıcıya rakam uydurmadan, kendi aracına özel arama bağlantısı sun.
function priceLinkReply({ vehicleName = "", searchTerms = "" } = {}) {
    const name = String(vehicleName || "").trim().slice(0, 180);
    const q = String(searchTerms || "ikinci el araç fiyatları Türkiye").trim().slice(0, 360);
    return {
        reply: name
            ? `${name} için güncel fiyat bilgisi veremiyorum. İnternetten benzer ilanları araştırabilirsiniz.`
            : "Güncel araç fiyat bilgisi veremiyorum. İnternetten ilanları araştırabilirsiniz.",
        searchUrl: `https://www.google.com/search?q=${encodeURIComponent(q)}`,
        webUsed: false,
        searchStatus: "manual_search"
    };
}

// Sadece bir yıl sayısı geçmesi gerçek fiyat bulunduğu anlamına gelmez.
function hasTLAmount(text) {
    const s = String(text || "");
    return /(?:₺\s*\d[\d.,\s]{3,}|\b\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?\s*(?:TL|TRY|₺)\b|\b\d{3,8}(?:[.,]\d+)?\s*(?:TL|TRY|₺)\b|\b\d+(?:[.,]\d+)?\s*(?:bin|milyon)\s*(?:TL|₺)\b)/i.test(s);
}
function sourcePresent(text) {
    return /https?:\/\/|〖\d+†|【\d+†|\[\d+\]/.test(String(text || ""));
}
function marketError(status, err) {
    if (status === 401 || status === 403) return { code: "auth", text: "Groq arama yetkisi veya API anahtarı geçersiz." };
    if (status === 429) return { code: "quota", text: "Groq arama kullanım sınırına ulaşıldı." };
    if (status === 400 || status === 422) return { code: "request", text: "Groq tarayıcı araması isteğini kabul etmedi." };
    if (err?.name === "TimeoutError" || err?.name === "AbortError") return { code: "timeout", text: "İnternet araştırması zaman aşımına uğradı." };
    return { code: "service", text: "İnternet araştırma servisine erişilemedi." };
}
function priceSearchPrompt({ vehicleName, detail, mileageKm, question, date }) {
    const name = [vehicleName, detail].filter(Boolean).join(" ").trim();
    const km = Number.isInteger(mileageKm) && mileageKm > 0 ? mileageKm : null;
    const kmText = km === null ? "Kilometre kayıtlı değil" : `Kayıtlı kilometre: ${km.toLocaleString("tr-TR")} km`;
    return `Türkiye'de ${name || "bu araç"} için güncel ikinci el emsal SATILIK ilanlarını tarayıcı aramasıyla araştır.\n`+
        `Bugün: ${date}. ${kmText}.\n`+
        `Kullanıcı fiyat soruyor: ${question}.\n`+
        `Aracın marka, model, üretim yılı, motor/şanzıman ve özellikle kilometre verisine en yakın en az 2-3 gerçek ilanı bulmaya çalış. `+
        `ilan fiyatı (TL), model yılı, kilometre ve kaynağı karşılaştır. İlanlar arasında ciddi farklılık varsa daha geniş aralık belirt. `+
        `Emsal kilometreleri farklıysa ve kanıt yetersizse bunu açıkça söyle; matematiksel kesinlik iddia etme. `+
        `Birincil hedef: kullanıcının bu aracı yaklaşık KAÇ TL'ye ilana koyabileceğini söyle. `+
        `Doğrulanmış emsaller varsa cevabın ilk cümlesi 'Yaklaşık ... TL aralığında ilana koyabilirsin.' şeklinde olsun. `+
        `İkinci cümlede kilometreye göre kısa gerekçe ve ilan kaynaklarını URL veya arama alıntısıyla ver. `+
        `İlan fiyatı ile kesin satış fiyatını karıştırma; pazarlık, kondisyon, hasar ve donanım farkını kısaca belirt. `+
        `Gerçek fiyat ve kaynak bulamazsan ASLA fiyat uydurma. `+
        `Yanıtın en fazla 3 kısa cümle olsun; YANIT: ile başlat.`;
}

module.exports = { isPriceQuestion, priceLinkReply, hasTLAmount, sourcePresent, marketError, priceSearchPrompt };
