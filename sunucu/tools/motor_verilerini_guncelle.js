/**
 * Mobil Garaj: open database 31k+ engine variants importer (ODbL-1.0).
 * Run: node tools/motor_verilerini_guncelle.js
 * Imports on top of local market-focused curated seed, never overwriting it.
 * https://github.com/gor3a/vehicle-makes-models (data sourced from autoevolution.com).
 * Important: global presence does NOT mean sold in Türkiye; ODbL attribution/share-alike applies.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { normalize } = require('../catalog');
const ROOT = path.resolve(__dirname, '..');
const TARGET = process.env.CAR_CATALOG_PATH
  ? path.resolve(process.env.CAR_CATALOG_PATH)
  : path.join(ROOT,'data','turkiye_otomobil_katalogu.json');
const GLOBAL_BASE = 'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/csv/';
const ENGINE_URL = GLOBAL_BASE + 'engines.csv';
const MODEL_URL = GLOBAL_BASE + 'makes-models.csv';
const SOURCE_NAME = 'gor3a/vehicle-makes-models: data/csv/engines.csv';

function parseCsv(text) {
  const rows=[];
  let fields=[],value='',quoted=false;
  const s=text.charCodeAt(0)===0xFEFF ? text.slice(1):text;
  for(let i=0;i<s.length;i++){
    const c=s[i];
    if(c==='"') {
      if(quoted && s[i+1]==='"'){value+='"';i++;}
      else quoted=!quoted;
    } else if(c===',' && !quoted){fields.push(value);value='';}
    else if((c==='\n'||c==='\r')&&!quoted){
      if(c==='\r' && s[i+1]==='\n')i++;
      fields.push(value);value='';
      if(fields.length>1 || fields[0]!=='')rows.push(fields);
      fields=[];
    }else value+=c;
  }
  if(fields.length||value){fields.push(value);rows.push(fields);}
  if(!rows.length)throw new Error('CSV boş');
  const header=rows.shift();
  return rows.map(row=>Object.fromEntries(header.map((name,i)=>[name.trim(),(row[i]||'').trim()])));
}
const int=v=>{const n=Number(v);return String(v||'').trim() && Number.isInteger(n) && n>0 ? n:null;};
const year=v=>{const n=int(v);return n!=null && n>=1880 && n<=2100?n:null;};
const num=v=>{const n=Number(v);return String(v||'').trim() && Number.isFinite(n) && n>0 ? n:null;};
function fuelTr(v) {
  const original=String(v||'').trim(),s=original.toLowerCase();
  if(!s)return null;
  if(/plug|phev/.test(s))return 'Şarj edilebilir hibrit';
  if(/mild|mhev/.test(s))return 'Hafif hibrit';
  if(/hybrid/.test(s))return 'Hibrit';
  if(/electric/.test(s))return 'Elektrik';
  if(/diesel/.test(s))return 'Dizel';
  if(/gasoline|petrol/.test(s))return 'Benzin';
  if(/lpg/.test(s))return 'LPG';
  if(/cng|natural gas/.test(s))return 'CNG';
  if(/hydrogen/.test(s))return 'Hidrojen';
  return original;
}
function canonicalBrand(brands, name) {
  const alias={skoda:'skoda',škoda:'skoda',citroen:'citroen', 'ds':'ds automobiles', 'mercedes benz':'mercedes benz','mini':'mini', 'seat':'seat', 'cupra':'cupra', 'ssangyong':'ssangyong', 'kgm':'kgm',togg:'togg'};
  const k=normalize(name);
  const want=normalize(alias[k]||name);
  return brands.get(want)||null;
}
function newModel(name,start=null,end=null){
  return {model:name,model_uretim_baslangic_yili:start,model_uretim_bitis_yili:end,
    uretim_devam_ediyor_mu:null,turkiyede_satildi_mi:null,turkiyede_uretiliyor_mu:null,
    veri_kaynaklari:['gor3a_model_csv'],motorlar:[],motor_sayisi:0,kayit_durumu:'motor_bilgisi_eksik'};
}
function buildExpandedCatalog(seed, modelRows,engineRows){
  if(!Array.isArray(seed.markalar))throw new Error('Katalog formatı geçersiz');
  if(modelRows.length<1000)throw new Error('Küresel model kaynağı beklenenden az kayıt döndürdü');
  if(engineRows.length<10000)throw new Error('Küresel motor kaynağı beklenenden az kayıt döndürdü');
  const brands=new Map(seed.markalar.map(b=>[normalize(b.marka),b]));
  const modelMaps=new Map();
  function brandOf(name){
    const nameKey=normalize(name);
    let b=canonicalBrand(brands,name);
    if(!b){
      b={marka:name,turkiye_baglantisi:'Küresel kaynak; Türkiye pazar bilgisi doğrulanmadı',
        turkiyede_2026_yeni_otomobil_satisi_var_mi:null,ocak_ekim_2026_otomobil_satis_adedi:null,
        modeller:[],model_sayisi:0,motor_varyanti_sayisi:0};
      brands.set(nameKey,b);
    }
    if(!modelMaps.has(b))modelMaps.set(b,new Map(b.modeller.map(m=>[normalize(m.model),m])));
    return b;
  }
  function modelOf(brand,model,start,end){
    const b=brandOf(brand),map=modelMaps.get(b),key=normalize(model);
    let m=map.get(key);
    if(!m){m=newModel(model,start,end);b.modeller.push(m);map.set(key,m);}
    else {
      // Don't erase or falsely extend Türkiye-specific years given in a curated record.
      if(m.model_uretim_baslangic_yili==null && start)m.model_uretim_baslangic_yili=start;
      if(m.model_uretim_bitis_yili==null && end)m.model_uretim_bitis_yili=end;
    }
    return m;
  }
  for(const row of modelRows){
    if(!row.make||!row.model)continue;
    const m=modelOf(row.make,row.model,year(row.year_start),year(row.year_end));
    if(!m.veri_kaynaklari.includes('gor3a_model_csv'))m.veri_kaynaklari.push('gor3a_model_csv');
  }
  const seen=new Set(),clearedReferences=new WeakSet();let imported=0;
  for(const row of engineRows){
    if(!row.make || !row.model || !row.engine_label)continue;
    const m=modelOf(row.make,row.model,year(row.gen_year_start),year(row.gen_year_end));
    // Source-backed engines replace uncertain short-list entries for the same model.
    // Preserve independently researched Türkiye-specific Egea records.
    if (!clearedReferences.has(m)) {
      m.motorlar=m.motorlar.filter(e=>e.kayit_turu!=='referans_motor');
      clearedReferences.add(m);
    }
    const key=[normalize(row.make),normalize(row.model),normalize(row.generation),normalize(row.engine_label),row.fuel_type,row.power_hp,row.transmission,row.drivetrain].join('|');
    if(seen.has(key))continue;
    seen.add(key);
    m.motorlar.push({
      motor:row.engine_label,yakit_tipi:fuelTr(row.fuel_type),yakit_tipi_orijinal:row.fuel_type||null,
      beygir_hp:num(row.power_hp),motor_hacmi_cc:int(row.displacement_cc),
      nesil:row.generation||null,nesil_baslangic_yili:year(row.gen_year_start),nesil_bitis_yili:year(row.gen_year_end),
      tork_nm:num(row.torque_nm),sanziman:row.transmission||null,cekis:row.drivetrain||null,
      turkiye_pazarina_ozel_dogrulandi_mi:false,kaynak:SOURCE_NAME,kayit_turu:'kuresel_kaynak'
    });
    imported++;
  }
  const all=[...brands.values()];
  for(const brand of all){
    brand.modeller.sort((a,b)=>a.model.localeCompare(b.model,'tr'));
    for(const mod of brand.modeller){
      mod.motorlar.sort((a,b)=>(a.nesil_baslangic_yili||0)-(b.nesil_baslangic_yili||0)||String(a.motor).localeCompare(String(b.motor),'tr'));
      mod.motor_sayisi=mod.motorlar.length;
      mod.kayit_durumu=mod.motor_sayisi?'motor_verisi_var':'motor_bilgisi_eksik';
    }
    brand.model_sayisi=brand.modeller.length;
    brand.motor_varyanti_sayisi=brand.modeller.reduce((n,m)=>n+m.motor_sayisi,0);
  }
  all.sort((a,b)=>a.marka.localeCompare(b.marka,'tr'));
  seed.markalar=all;
  const meta=seed.meta||{};
  meta.cevrimdisi_seed_mi=false;
  meta.global_engines_imported=true;
  meta.global_kaynak_cekilme_tarihi=new Date().toISOString();
  meta.global_motor_kayitlari=imported;
  meta.toplam_marka=all.length;
  meta.toplam_model=all.reduce((n,b)=>n+b.model_sayisi,0);
  meta.toplam_motor_varyanti=all.reduce((n,b)=>n+b.motor_varyanti_sayisi,0);
  meta.motoru_bulunamayan_model_sayisi=all.reduce((n,b)=>n+b.modeller.filter(m=>!m.motor_sayisi).length,0);
  meta.tum_markalar_modeller_motorlar_eksiksiz_mi=false;
  meta.dunya_motori_turkiye_satisini_kanitlamaz=true;
  meta.odbl_atif='gor3a/vehicle-makes-models ve kaynak autoevolution.com; türetilmiş veritabanı ODbL 1.0';
  seed.meta=meta;
  return seed;
}
async function download(url, timeoutMs=100000){
  const res=await fetch(url,{signal:AbortSignal.timeout(timeoutMs),headers:{'User-Agent':'Mobil-Garaj-Data-Importer/2.0','Accept':'text/csv'}});
  if(!res.ok)throw new Error(`Veri kaynağı HTTP ${res.status}: ${url}`);
  return res.text();
}
async function updateCatalog({force=false, engineText,modelText}={}){
  const seed=JSON.parse(fs.readFileSync(TARGET,'utf8'));
  if(seed.meta?.global_engines_imported&&!force)return {skipped:true,meta:seed.meta};
  const [modelCsv,engineCsv]=await Promise.all([
    modelText!==undefined?Promise.resolve(modelText):download(MODEL_URL),
    engineText!==undefined?Promise.resolve(engineText):download(ENGINE_URL)
  ]);
  const result=buildExpandedCatalog(seed,parseCsv(modelCsv),parseCsv(engineCsv));
  const tmp=TARGET+'.tmp.'+process.pid;
  try{fs.writeFileSync(tmp,JSON.stringify(result),{encoding:'utf8'});fs.renameSync(tmp,TARGET);}
  finally{if(fs.existsSync(tmp))fs.unlinkSync(tmp);}
  return {skipped:false,meta:result.meta};
}
if(require.main===module){
  updateCatalog({force:process.argv.includes('--force')})
   .then(result=>console.log(result.skipped?'Küresel veri zaten yüklü.':'Motor verileri güncellendi:',JSON.stringify({marka:result.meta.toplam_marka,model:result.meta.toplam_model,motor:result.meta.toplam_motor_varyanti})))
   .catch(e=>{console.error('Motor güncellemesi başarısız:',e.message);process.exitCode=1;});
}
module.exports={parseCsv,buildExpandedCatalog,updateCatalog,fuelTr,MODEL_URL,ENGINE_URL};
