const test = require('node:test');
const assert = require('node:assert/strict');
const A = require('../ai-assistant-core');
const cars = [
  {id: 1, brand:'Renault', model:'Koleos', year:2012, plate:'34 XX 999', engine:'2.0 dCi', maintenances:[{type:'Yağ değişimi'}]},
  {id: 2, brand:'Fiat', model:'Egea', year:2020, plate:'34 YY 222'}
];
const hist = [
  {role:'user', content:'Garajımdaki araba ne?'},
  {role:'assistant', content:'Renault Koleos (2012)'}
];
test('Kısa satış/fiyat sorusu web gerektirir', () => {
  for (const q of ['kaç satılıyor bu', 'Bu kaç para?', 'Ne kadara satılıyor?', 'Kaça satılır bu?', 'Kaç TL eder?']) {
    assert.equal(A.wantsWeb(q), true, q);
  }
});
test('Önceki cevaptaki araç fiyat sorusuna taşınır', () => {
  const car = A.chooseCars(cars, 'kaç satılıyor bu', null, hist);
  assert.deepEqual(car.map(c => c.id), [1]);
  const v = A.publicVehicle(cars,'kaç satılıyor bu',null,hist);
  assert.deepEqual([v.brand,v.model,v.year], ['Renault','Koleos',2012]);
  assert.equal(v.plate, undefined);
});
test('Geçmişteki araç açık ekranda seçili farklı araçtan önce gelir', () => {
  assert.equal(A.chooseCars(cars, 'kaç satılıyor bu', cars[1], hist)[0].id, 1);
});
test('Kullanıcı başka araç adı yazarsa en son konuşulanı geçersiz kılar', () => {
  assert.equal(A.chooseCars(cars,'Fiat Egea piyasası nedir?',cars[0],hist)[0].id, 2);
});
test('Birden fazla araçtan söz edilen son mesaj belirsizse tahmin yürütmez', () => {
  const h = [{role:'assistant',content:'1. Renault Koleos (2012)\n2. Fiat Egea (2020)'}];
  assert.deepEqual(A.chooseCars(cars, 'kaç satılıyor bu', null, h), []);
});
test('Tek araçlı garajda devam sorusunda araç bulunur', () => {
  assert.equal(A.chooseCars([cars[0]],'kaç satılıyor bu',null,[])[0].model, 'Koleos');
});
test('Garajdaki araba ne sorusu liste sorusudur', () => {
  assert.equal(A.isInventoryQuestion('Tamam garajımdaki araba ne?'), true);
});
test('Garaj bilgisine bakım yalnız sorulduğunda eklenir',()=>{
  assert.doesNotMatch(A.context(cars,'Kaç satılıyor bu?',null,hist),/Yağ değişimi|34 XX 999/);
  assert.match(A.context(cars,'Bunun bakımı ne?',null,hist),/Yağ değişimi/);
});

// Modeli kullanıcı yazmasa da doğrudan kayıtlı garajdan bulmalı.
test('Garajımdaki Koleos kaç eder -> kayıtlı 2012 Koleos ve km alınır', () => {
  const c = {...cars[0], currentKm: 189500, fuel: 'Dizel', transmission: 'Otomatik'};
  const match=A.chooseCars([c,cars[1]], 'Garajımdaki Koleos kaça satılır?', null, []);
  assert.equal(match[0].model, 'Koleos');
  const publicV=A.publicVehicle([c,cars[1]],'Garajımdaki Koleos kaça satılır?',null,[]);
  assert.deepEqual([publicV.brand,publicV.model,publicV.year,publicV.mileageKm], ['Renault','Koleos',2012,189500]);
  assert.equal(publicV.fuel,'Dizel');
  assert.equal(publicV.transmission,'Otomatik');
  assert.equal(publicV.plate,undefined);
  assert.equal(publicV.maintenances,undefined);
  assert.equal(publicV.accidents,undefined);
});
test('KM belirtilmemişse uydurulmaz', () => {
  assert.equal(A.publicVehicle(cars,'Koleos kaç para?',null,[]).mileageKm,null);
});
test('Aynı modelden birden fazla araç varsa araç seçimi yapılmaz', () => {
  const other={...cars[0], id: 3, year: 2018};
  assert.equal(A.publicVehicle([cars[0],other], 'Garajımdaki Koleos kaça satılır?',null,[]),null);
});

test("Garajdaki Koleos kaç eder aramayı tetikler",()=>{assert.equal(A.wantsWeb("Garajımdaki Koleos kaç eder?"),true);});
