const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../ai-assistant-core');
const cars = [
 { id: 1, brand: 'Fiat', model: 'Egea', year: 2020, engine: '1.3 Multijet', fuel: 'Dizel', plate: '34 ABC 123', maintenances: [{type:'Yağ değişimi',date:'2025-01-01',km:40000}], accidents:[{description:'Park hasarı'}] },
 { id: 2, brand: 'Renault', model: 'Clio', year: 2023, engine: '1.0 TCe', plate: '06 XYZ 987', maintenances:[] }
];
test('Garaj sorusuna sadece marka/model/yıl yanıtı döner', () => {
  assert.equal(A.isInventoryQuestion('Garajımda hangi araba var?'),true);
  const answer=A.listCars(cars,'Garajımda hangi araba var?');
  assert.match(answer,/Fiat Egea \(2020\)/);
  assert.match(answer,/Renault Clio \(2023\)/);
  assert.doesNotMatch(answer,/Yağ değişimi|Park hasarı|34 ABC 123|Motor/);
});
test('Kaç araç sorusuna sayı dışında ayrıntı vermez',()=>assert.equal(A.listCars(cars,'Garajımda kaç araç var?'),'Garajında 2 araç var.'));
test('Bakım sorulursa sadece ilgili aracın bakımını anlatacak bağlam kurar',()=>{
  const ctx=A.context(cars, 'Fiat Egea bakım geçmişim nedir?',null);
  assert.match(ctx,/Yağ değişimi/);
  assert.doesNotMatch(ctx,/Park hasarı|34 ABC 123|Renault Clio/);
});
test('Güncel fiyat sorusu arama gerektirir',()=>{
  assert.equal(A.wantsWeb('2020 Egea piyasa değeri ne?'),true);
  assert.equal(A.wantsWeb('Arabamın bakımı ne zaman?'),false);
});
test('Piyasa aramasına özel bilgi sızdırılmaz',()=>{
  const v=A.publicVehicle(cars,'Fiat Egea kaç para?',null);
  assert.equal(v.brand,'Fiat');
  assert.equal(v.model,'Egea');
  assert.equal(v.plate,undefined);
  assert.equal(v.maintenances,undefined);
  assert.doesNotMatch(A.safePublicQuestion('34 ABC 123 plakalı aracımın fiyatı nedir?'),/34 ABC 123/);
});
test('Birden fazla araç varken belirtilmeyen araç rastgele seçilmez',()=>{
  assert.equal(A.chooseCars(cars,'Arabamın bakımını söyle',null).length,0);
});

test('Doğal Türkçe piyasa ve açık internet araştırması ifadeleri aramayı tetikler',()=>{
  for (const q of ['Fiat Egea için internette araştırma yap', 'Şu an piyasada Egea ne kadar?', '2026 Fiat kampanyaları neler?', 'İkinci el fiyatları nedir?', 'Bugün araç vergisi değişti mi?', 'Google’dan güncel haberleri araştır']) {
    assert.equal(A.wantsWeb(q), true, q);
  }
});
test('Kişisel garaj, bakım ve sıradan sorular web aramasını tetiklemez',()=>{
  for (const q of ['Garajımda hangi araçlar var?', 'Aracımın bakımı ne zaman?', 'Selam', 'Fiat Egea hangi motorla geldi?']) {
    assert.equal(A.wantsWeb(q), false, q);
  }
});
