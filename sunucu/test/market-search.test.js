const test=require('node:test');
const assert=require('node:assert/strict');
const m=require('../market-search');
test('fiyat sorularını ayırır',()=>{
  assert.equal(m.isPriceQuestion('Kaç satılıyor bu?'),true);
  assert.equal(m.isPriceQuestion('2020 Egea güncel fiyatları'),true);
  assert.equal(m.isPriceQuestion('Güncel otomobil kampanyalarını araştır'),false);
});
test('somut TL fiyatını yıl ve boş reddetme ifadesinden ayırır',()=>{
  for(const text of ['2012 Renault Koleos: yaklaşık 650.000–850.000 TL, ilanlara göre.', 'Fiyat: ₺780.000', 'Ortalama 850 bin TL'])
    assert.equal(m.hasTLAmount(text),true,text);
  for(const text of ['Renault Koleos (2012)', 'Güncel fiyat veremem', 'https://arabam.com/arama?yil=2012'])
    assert.equal(m.hasTLAmount(text),false,text);
});
test('kaynak kontrolü ve arama metninde kişisel veri olmaması',()=>{
  assert.equal(m.sourcePresent('Kaynak: https://arabam.com/'),true);
  assert.equal(m.sourcePresent('〖2†L14-L15〗'),true);
  assert.equal(m.sourcePresent('Tahmini fiyat 800000 TL'),false);
  const prompt=m.priceSearchPrompt({vehicleName:'Renault Koleos 2012',detail:'2.0 dCi',question:'kaç satılıyor bu?',date:'25.11.2026'});
  assert.match(prompt,/Renault Koleos 2012/);
  assert.match(prompt,/ilan fiyatı|ilan fiyatlarını|ilan fiyatı/i);
  assert.doesNotMatch(prompt,/plaka|34 ABC/i);
});
test('arama servis hatası kullanıcıya anlaşılır kod döner',()=>{
  assert.equal(m.marketError(429).code,'quota');
  assert.equal(m.marketError(401).code,'auth');
  assert.equal(m.marketError(0,{name:'TimeoutError'}).code,'timeout');
});

test('Emsal fiyat sorgusu kayıtlı kilometre ve motoru içerir',()=>{
  const prompt=m.priceSearchPrompt({vehicleName:'Renault Koleos 2012',detail:'2.0 dCi Dizel Otomatik',mileageKm:189500,question:'Koleos kaç eder?',date:'25.11.2026'});
  assert.match(prompt,/189\.500 km/);
  assert.match(prompt,/2\.0 dCi/);
  assert.match(prompt,/yaklaşık KAÇ TL/i);
  assert.doesNotMatch(prompt,/plaka|34 XX 999/);
});

test("Garajdaki araç kaç eder fiyat sorgusudur",()=>{assert.equal(m.isPriceQuestion("Garajımdaki Koleos kaç eder?"),true);});

// Fiyat soruları artık AI'ye rakam tahmin ettirmez; kullanıcıya emsal ilanları açar.
test('Fiyat yanıtı yalnızca araca özel arama bağlantısı sunar', () => {
  const result = m.priceLinkReply({
    vehicleName: 'Renault Koleos 2012',
    searchTerms: 'Renault Koleos 2012 2.0 dCi 189500 km ikinci el ilan fiyatı Türkiye'
  });
  assert.match(result.reply, /fiyat bilgisi veremiyorum/i);
  assert.match(result.reply, /İnternetten.*araştırabilirsiniz/i);
  assert.doesNotMatch(result.reply, /\b\d{5,}\b|\bTL\b|₺/);
  assert.match(result.searchUrl, /^https:\/\/www\.google\.com\/search\?q=/);
  assert.match(decodeURIComponent(new URL(result.searchUrl).searchParams.get('q')), /Koleos 2012.*189500 km/);
  assert.equal(result.webUsed, false);
  assert.equal(result.searchStatus, 'manual_search');
});
