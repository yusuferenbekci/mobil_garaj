/**
 * Mobil Garaj JSON katalog adaptörü.
 * Katalog, marka/model/motor verisini kayıpsız taşır; eksik alanlara değer uydurmaz.
 */
const fs = require('node:fs');
const path = require('node:path');

const CATALOG_PATH = process.env.CAR_CATALOG_PATH
    ? path.resolve(process.env.CAR_CATALOG_PATH)
    : path.join(__dirname, 'data', 'turkiye_otomobil_katalogu.json');

const aliases = new Map([
    ['skoda', 'Škoda'],
    ['cupra', 'CUPRA'],
    ['seat', 'SEAT'],
    ['mini', 'MINI'],
    ['togg', 'Togg'],
    ['ssangyong / kgm', 'SsangYong']
]);
const normalize = (value) => String(value || '')
    .trim()
    .toLocaleLowerCase('tr-TR')
    .replace(/ı/g, 'i')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
const yr = (value) => Number.isInteger(value) && value >= 1880 && value <= 2100 ? value : null;
const hp = (value) => typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

function loadCatalog(filePath = CATALOG_PATH) {
    const root = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    if (!root || !Array.isArray(root.markalar)) {
        throw new Error('Katalog biçimi geçersiz: markalar dizisi bulunamadı.');
    }
    const byBrand = new Map();
    for (const entry of root.markalar) {
        if (!entry || !entry.marka || !Array.isArray(entry.modeller)) continue;
        const models = new Map();
        for (const model of entry.modeller) {
            if (!model || !model.model) continue;
            const nameKey = normalize(model.model);
            if (!models.has(nameKey)) models.set(nameKey, model);
        }
        byBrand.set(normalize(entry.marka), { ...entry, models });
    }
    return {
        filePath,
        meta: root.meta || {},
        brands: [...byBrand.values()].map(b => b.marka).sort((a, b) => a.localeCompare(b, 'tr')),
        byBrand
    };
}

function findBrand(catalog, brand) {
    const key = normalize(brand);
    return catalog.byBrand.get(key) || catalog.byBrand.get(normalize(aliases.get(key))) || null;
}
function listModels(catalog, brand) {
    const found = findBrand(catalog, brand);
    if (!found) return null;
    return [...found.models.values()].map(m => m.model).sort((a, b) => a.localeCompare(b, 'tr'));
}
function modelDetails(catalog, brand, model) {
    const found = findBrand(catalog, brand);
    if (!found) return null;
    const record = found.models.get(normalize(model));
    if (!record) return null;
    const engines = (Array.isArray(record.motorlar) ? record.motorlar : []).map((motor) => ({
        name: String(motor.motor || '').trim(),
        fuel: motor.yakit_tipi || null,
        hp: hp(motor.beygir_hp),
        cc: motor.motor_hacmi_cc || null,
        generation: motor.nesil || null,
        startYear: yr(motor.nesil_baslangic_yili),
        endYear: yr(motor.nesil_bitis_yili),
        marketVerified: motor.turkiye_pazarina_ozel_dogrulandi_mi === true,
        source: motor.kaynak || null,
        recordType: motor.kayit_turu || null
    })).filter(m => m.name);
    return {
        brand: found.marka,
        model: record.model,
        minYear: yr(record.model_uretim_baslangic_yili),
        maxYear: yr(record.model_uretim_bitis_yili),
        productionContinues: record.uretim_devam_ediyor_mu,
        soldInTurkey: record.turkiyede_satildi_mi,
        madeInTurkey: record.turkiyede_uretiliyor_mu,
        engines,
        hasEngineData: engines.length > 0,
        source: 'local-json',
        note: engines.length ? 'Küresel ve referans motor verileri Türkiye satışı veya seçilen yılda kesin bulunduğu anlamına gelmeyebilir.' : 'Bu modelin motor kayıtları henüz katalogda bulunmuyor.'
    };
}
module.exports = { loadCatalog, findBrand, listModels, modelDetails, normalize };
