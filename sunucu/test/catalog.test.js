const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const {loadCatalog,listModels,modelDetails}=require('../catalog');
const {parseCsv,buildExpandedCatalog,fuelTr}=require('../tools/motor_verilerini_guncelle');
const catalog=loadCatalog();

test('Markalar ve yaygın motor seçenekleri local JSON\'da hazır',()=>{
  assert.ok(catalog.brands.length>=102);
  assert.ok(catalog.meta.toplam_model>=1252);
  assert.ok(catalog.meta.toplam_motor_varyanti>=700);
});
test('İsim eşleştirmeleri ve arama',()=>{
  assert.ok(listModels(catalog,'skoda').includes('Octavia'));
  assert.ok(listModels(catalog,'Fiat').includes('Egea'));
  assert.ok(listModels(catalog,'FIAT').includes('Egea Cross'));
  assert.equal(listModels(catalog,'yok'),null);
});
test('Fiat Egea motorları, yakıtları, beygir ve yılları',()=>{
  const e=modelDetails(catalog,'Fiat','Egea');
  assert.equal(e.minYear,2015);
  assert.equal(e.maxYear,2026);
  const expect=[
    ['1.4 Fire',95,'Benzin',2015,2026],
    ['1.6 E-TorQ',110,'Benzin',2016,2020],
    ['1.0 FireFly Turbo',100,'Benzin',2021,2024],
    ['1.3 MultiJet',95,'Dizel',2015,2024],
    ['1.6 MultiJet',120,'Dizel',2015,2020],
    ['1.6 MultiJet',130,'Dizel',2021,2026],
    ['1.5 T4 Hybrid',130,'Hibrit',2022,2024]
  ];
  for(const [name,hp,fuel,start,end] of expect){
    const one=e.engines.find(m=>m.name===name && m.hp===hp && m.fuel===fuel);
    assert.ok(one,`${name} ${hp}`);
    assert.equal(one.startYear,start);
    assert.equal(one.endYear,end);
    assert.equal(one.marketVerified,true);
  }
});
test('Yaygın modellerin motor seçenekleri ilk açılışta var',()=>{
  for(const [b,m] of [['Renault','Clio'],['Renault','Megane'],['Volkswagen','Golf'],['Toyota','Corolla'],['Opel','Astra'],['Hyundai','i20'],['Peugeot','3008'],['Honda','Civic']]){
    const detail=modelDetails(catalog,b,m);
    assert.ok(detail.engines.length>=4,`${b} ${m}`);
    assert.ok(detail.engines.every(e=>e.hp>0 && e.fuel));
    assert.ok(detail.engines.some(e=>e.marketVerified===false),'Kaynak pazara özgü doğrulanmadı');
  }
});
test('Motor kaydı olmayan model için uydurma HP yapılmıyor',()=>{
  const detail=modelDetails(catalog,'Abarth','500');
  assert.ok(detail);assert.equal(detail.hasEngineData,false);assert.deepEqual(detail.engines,[]);
});
test('CSV ayrıştırıcı tırnaklı, virgüllü ve satır atlamalı alanları destekliyor',()=>{
  const rows=parseCsv('a,b,c\n"Audi",A3,"2.0 TDI, DSG"\n"Fiat",Egea,"1.4, Fire"\n');
  assert.deepEqual(rows[0],{a:'Audi',b:'A3',c:'2.0 TDI, DSG'});
  assert.equal(rows[1].c,'1.4, Fire');
  assert.equal(fuelTr('Hybrid Gasoline'),'Hibrit');
  assert.equal(fuelTr('Diesel'),'Dizel');
});
test('Büyük CSV içe alımı mevcut Egea motorlarını ve marka/model yapısını koruyor',()=>{
  const file=JSON.parse(fs.readFileSync(catalog.filePath,'utf8'));
  const models=Array.from({length:1100},(_,i)=>({make:'BMW',model:`Mock-${i}`,year_start:'2010',year_end:'2016'}));
  const engines=Array.from({length:11000},(_,i)=>({
    make:'BMW',model:`Mock-${i%1100}`,engine_label:`2.0 TEST ${i} HP`,fuel_type:'Diesel',
    gen_year_start:'2011',gen_year_end:'2015',power_hp:'150',displacement_cc:'2998',
    transmission:'6 speed',generation:'First'}));
  const result=buildExpandedCatalog(file,models,engines);
  assert.ok(result.meta.toplam_motor_varyanti>=11700);
  assert.equal(result.meta.global_engines_imported,true);
  const b=result.markalar.find(b=>b.marka==='Fiat');
  assert.ok(b.modeller.find(m=>m.model==='Egea').motorlar.some(e=>e.motor==='1.4 Fire'));
  const bm=result.markalar.find(b=>b.marka==='BMW');
  assert.equal(bm.modeller.find(m=>m.model==='Mock-42').motorlar[0].motor_hacmi_cc,2998);
});
