/* Mobil Garaj: sade sohbet davranışı ve soruyla sınırlı garaj bağlamı.
 * Hem tarayıcıda hem Node.js testlerinde kullanılabilir.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === "object" && module.exports) module.exports = api;
    if (root) root.MobilGarajAssistant = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
    "use strict";
    const clean = (value, max = 180) => String(value == null ? "" : value).replace(/\s+/g, " ").trim().slice(0, max);
    const lower = (value) => clean(value, 1000).toLocaleLowerCase("tr-TR");
    const simple = (value) => lower(value).replace(/ı/g, "i").replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ö/g, "o").replace(/ç/g, "c");
    // Tek bir kelimenin birebir eşleşmesine bağlı kalma: "piyasada", "fiyatları",
    // "internetten araştır", "web'den bak" gibi doğal Türkçe soruları da algıla.
    // Sıradan garaj/bakım soruları internete gönderilmez.
    const wantsWeb = (question) => {
        const s = simple(question);
        return /\b(?:internet\w*|web\w*|google\w*|online|internete|arastir\w*|kaynak\w*|haber\w*|guncel\w*|bugun|simdi|son\s+durum|piyasa\w*|fiyat\w*|ilan\w*|emsal\w*|kampanya\w*|indirim\w*|satis\s+fiyat\w*|liste\s+fiyat\w*|ikinci\s+el|2\s*\.?\s*el|ne\s+eder|ederi|degerle\w*|degeri|kac\s+para|kac\s+eder|kaca\s+sat\w*|kac\s+sat\w*|kactan\s+sat\w*|kaca\s+gider|bu\s+ne\s+kadar|ne\s+kadar\s+eder|ne\s+kadara\s+sat\w*|satilir\s+mi|satiliyor\s+(?:bu|o|arac|araba)\b|kac\s+tl|otv|mtv|vergi\s+orani|faiz\s+orani)\b/.test(s);
    };
    const topics = (question) => {
        const s = simple(question);
        return {
            maintenance: /bakim|servis|yag|filtre|triger|masraf/.test(s),
            accident: /kaza|hasar|carp|kaza gecmis/.test(s),
            expertise: /ekspertiz|boya|degisen|kaporta/.test(s),
            documents: /muayene|sigorta|kasko|police/.test(s),
            plate: /plaka/.test(s),
            mileage: /kilometre|km\b/.test(s),
            specs: /motor|yakit|sanziman|beygir|hp\b|donanim/.test(s)
        };
    };
    const isInventoryQuestion = (question) => {
        const s = simple(question);
        const garage = /garaj|arac|araba|otomobil|tasit|portfoy/.test(s);
        const list = /hangi|neler|liste|say|goster|ne var|kac tane|kac arac|kac araba|nelerdir|araclarim|arabalarim|arabam var|garaj\w*.*(?:araba|arac)\w*\s+ne\??$/.test(s);
        return garage && list && !wantsWeb(question);
    };
    const isCountQuestion = (question) => /\b(kac|sayisi|toplam)\b/.test(simple(question)) && /arac|araba|otomobil/.test(simple(question));
    const isHello = (question) => /^(selam|merhaba|sa|hey|gunaydin|iyi gunler|iyi aksamlar)[!. ]*$/.test(simple(question));
    const carName = (c) => [clean(c.brand, 55), clean(c.model, 70), c.year ? `(${clean(c.year, 4)})` : ""].filter(Boolean).join(" ");
    const listCars = (cars, question) => {
        if (!cars.length) return "Garajında henüz kayıtlı araç yok.";
        if (isCountQuestion(question)) return `Garajında ${cars.length} araç var.`;
        const includeMaint = topics(question).maintenance;
        return cars.map((c, i) => {
            const maint = Array.isArray(c.maintenances) ? c.maintenances : [];
            return `${i + 1}. ${carName(c)}${includeMaint ? ` — Bakım: ${maint.length ? maint.map(m => clean(m.type, 45)).join(", ") : "Kayıt yok"}` : ""}`;
        }).join("\n");
    };
    // Son konuşulan aracı hatırla: "Renault Koleos (2012)" sonrasında
    // "Kaç satılıyor bu?" sorusu aynı aracı ifade eder.
    // Birden fazla araç geçtiyse yanlış araç seçmek yerine sor.
    const namedCars = (cars, text) => {
        const s = simple(text);
        const matches = cars.map(c => {
            const model = simple(c.model || "");
            const brand = simple(c.brand || "");
            const plate = simple(c.plate || "");
            let score = 0;
            if (model.length >= 3 && s.includes(model)) score += 4;
            if (brand.length >= 3 && s.includes(brand)) score += 2;
            if (plate.length >= 5 && s.includes(plate)) score += 6;
            if (score && c.year && new RegExp(`\\b${String(c.year)}\\b`).test(s)) score += 2;
            return { car: c, score };
        }).filter(x => x.score > 0);
        if (!matches.length) return [];
        const top = Math.max(...matches.map(x => x.score));
        return matches.filter(x => x.score === top).map(x => x.car);
    };
    const chooseCars = (cars, question, active, history = []) => {
        if (!Array.isArray(cars) || !cars.length) return [];
        const explicit = namedCars(cars, question);
        if (explicit.length) return explicit;
        // Geçmişe en yeni mesajdan başla. Çoklu araç listesinde tahmin yürütme.
        if (Array.isArray(history)) {
            for (const message of history.slice(-8).reverse()) {
                if (!message || typeof message.content !== "string") continue;
                const previous = namedCars(cars, message.content);
                if (previous.length > 1) return []; // Birden fazla araç içeren son mesaj belirsiz.
                if (previous.length === 1) return previous;
            }
        }
        if (active && cars.some(c => String(c.id) === String(active.id))) {
            return cars.filter(c => String(c.id) === String(active.id));
        }
        return cars.length === 1 ? cars.slice() : [];
    };
    const formatDate = (d) => {
        if (!d) return "belirtilmemiş";
        const s = String(d).slice(0, 10);
        return /^\d{4}-\d\d-\d\d$/.test(s) ? `${s.slice(8, 10)}.${s.slice(5, 7)}.${s.slice(0, 4)}` : clean(d, 25);
    };
    const context = (cars, question, active, history = []) => {
        const selected = chooseCars(cars, question, active, history);
        const t = topics(question);
        if (!selected.length) return cars.length > 1 ? "Birden fazla araç var; hangisi olduğunu sor." : "Kayıtlı araç bulunamadı.";
        return selected.slice(0, 8).map(c => {
            const lines = [`Araç: ${carName(c)}`];
            if (t.plate) lines.push(`Plaka: ${clean(c.plate, 20)}`);
            if (t.mileage) lines.push(`KM: ${clean(c.currentKm, 20)}`);
            if (t.specs) lines.push(`Motor: ${clean(c.engine, 120)}; Yakıt: ${clean(c.fuel, 30)}; Şanzıman: ${clean(c.transmission, 30)}`);
            if (t.maintenance) lines.push(`Bakımlar: ${Array.isArray(c.maintenances) && c.maintenances.length ? c.maintenances.slice(0, 12).map(m => `${clean(m.type, 45)} (${formatDate(m.date)}, ${clean(m.km, 15)} km${m.note ? `, ${clean(m.note, 70)}` : ""})`).join("; ") : "Kayıt yok"}`);
            if (t.documents) { const d = c.documents || {}; lines.push(`Muayene: ${formatDate(d.inspectionDate)}; Sigorta: ${formatDate(d.insuranceDate)}; Kasko: ${formatDate(d.kaskoDate)}`); }
            if (t.accident) lines.push(`Kazalar: ${Array.isArray(c.accidents) && c.accidents.length ? c.accidents.slice(0, 8).map(a => `${formatDate(a.date)}: ${clean(a.description, 160)}`).join("; ") : "Kayıt yok"}`);
            if (t.expertise) { const parts = c.expertise?.parts || {}; lines.push(`Ekspertiz: ${Object.keys(parts).length ? Object.entries(parts).slice(0, 20).map(([k, v]) => `${clean(k, 40)} ${clean(v, 30)}`).join("; ") : "Kayıt yok"}`); }
            return lines.join("\n");
        }).join("\n\n");
    };
    // Piyasa sorgusunda plaka, kullanıcı adı ve geçmiş kaydı taşımıyoruz.
    const publicVehicle = (cars, question, active, history = []) => {
        const selected = chooseCars(cars, question, active, history);
        if (selected.length !== 1) return null;
        const c = selected[0];
        return {
            brand: clean(c.brand, 50).replace(/[^\p{L}\p{N} .-]/gu, ""),
            model: clean(c.model, 60).replace(/[^\p{L}\p{N} .-]/gu, ""),
            year: Number(c.year) > 1900 && Number(c.year) < 2100 ? Number(c.year) : null,
            engine: clean(c.engine, 80).replace(/[^\p{L}\p{N} .\-+/]/gu, ""),
            fuel: clean(c.fuel, 30).replace(/[^\p{L}\p{N} .-]/gu, ""),
            transmission: clean(c.transmission, 30).replace(/[^\p{L}\p{N} .-]/gu, ""),
            // Garajdaki kayıtlı kilometreyi kullan; plaka veya bakım geçmişi paylaşma.
            mileageKm: (() => {
                const raw = String(c.currentKm ?? "").trim();
                const digits = /^\d{1,7}$/.test(raw) ? raw : /^\d{1,3}(?:[., ]\d{3})+$/.test(raw) ? raw.replace(/[., ]/g, "") : "";
                const km = Number(digits);
                return Number.isSafeInteger(km) && km > 0 && km <= 2000000 ? km : null;
            })()
        };
    };
    const safePublicQuestion = (question) => clean(question, 300)
        .replace(/[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}/g, "[eposta]")
        .replace(/\b\d{2}\s?[A-Za-zÇĞİÖŞÜ]{1,3}\s?\d{2,5}\b/gi, "[plaka]")
        .replace(/\b(?:\+?90\s*)?0?5\d{9}\b/g, "[telefon]");
    return { wantsWeb, topics, isInventoryQuestion, isCountQuestion, isHello, carName, listCars, chooseCars, context, publicVehicle, safePublicQuestion };
});
