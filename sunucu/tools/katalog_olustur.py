#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""Türkiye otomobil veri paketi üreticisi; Python 3.9+, ek paket gerekmez.

  python katalog_olustur.py
  python katalog_olustur.py --cevrimdisi
  python katalog_olustur.py --yalniz-turkiye

Ana kaynak: gor3a/vehicle-makes-models (ODbL 1.0).
DİKKAT: global motor varyantları Türkiye pazarına özel doğrulanmış değildir.
"""
import argparse
import csv
import datetime as dt
import io
import json
import pathlib
import re
import unicodedata
import urllib.request
from collections import OrderedDict

ROOT = pathlib.Path(__file__).resolve().parent
NOW = '2026-11-17'
CSV_MODELS_URL = 'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/csv/makes-models.csv'
CSV_ENGINES_URL = 'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/csv/engines.csv'
EXTRA_MODELS_URL = 'https://raw.githubusercontent.com/serhatkildaci/global-car-models/main/data/models.json'
ODMD_URL = 'https://www.odmd.org.tr/folders/2837/categorial1docs/6198/ODMD%20Bas%C4%B1n%20Bulteni%203%20Kas%C4%B1m%202026.pdf'

# ODMD, 3 Kasım 2026 bülteni s.18, Ocak-Ekim 2026 otomobil satış toplamları.
ODMD = {
    'Alfa Romeo':965,'Alpine':221,'Aston Martin':17,'Audi':12988,'Bentley':36,
    'BMW':19667,'BYD':6901,'Cadillac':14,'Chery':18665,'Chevrolet':5,
    'Citroën':25186,'CUPRA':6475,'Dacia':11842,'DS Automobiles':777,
    'Farizon':0,'Ferrari':23,'Fiat':30179,'Ford':7667,'Foton':0,'GMC':2,
    'Honda':6545,'Hongqi':20,'Hyundai':52186,'Isuzu':0,'IVECO':0,
    'Jaguar':0,'Jeep':6819,'Karsan':0,'Kia':22711,'Lamborghini':23,
    'Land Rover':1053,'Lexus':296,'Maserati':85,'Maxus':0,
    'Mercedes-Benz':23713,'MG':2582,'MINI':8781,'Nissan':18777,
    'Opel':24218,'Peugeot':36397,'Porsche':1048,'Renault':105417,
    'SEAT':3873,'Škoda':32614,'Smart':0,'Subaru':134,'Suzuki':3520,
    'Tenax':0,'Tesla':6118,'Togg':44187,'Toyota':51556,
    'Volkswagen':58754,'Volvo':14609,
}
GROUP_SALES = {
    'KGM': ('KGM / SsangYong', 15099),
    'SsangYong': ('KGM / SsangYong', 15099),
    'Omoda': ('Omoda / Jaecoo', 10151),
    'Jaecoo': ('Omoda / Jaecoo', 10151),
}
# 2025 sektör/distribütör raporunda geçtiği için ayrıca Türkiye bağlantısı belgelenen markalar.
DISTRIBUTORS_2025 = {'Leapmotor','Skywell','SWM','Mitsubishi','Lotus','Rolls-Royce'}
HISTORICAL_TR = {'Anadol','Tofaş','Devrim'}
ALIASES = {
    'citroen':'Citroën','citroën':'Citroën','cupra':'CUPRA','ds':'DS Automobiles',
    'ds automobiles':'DS Automobiles','skoda':'Škoda','škoda':'Škoda','mini':'MINI',
    'seat':'SEAT','smart':'Smart','mercedes benz':'Mercedes-Benz',
    'kg mobility':'KGM','ssangyong':'SsangYong','togg':'Togg','tofas':'Tofaş',
    'tofaş':'Tofaş','omoda':'Omoda','jaecoo':'Jaecoo',
}
FUELS = {
    'gasoline':'Benzin','petrol':'Benzin','diesel':'Dizel',
    'electric':'Elektrik','electrical':'Elektrik',
    'hybrid':'Hibrit','phev':'Şarj edilebilir hibrit',
    'lpg':'LPG','cng':'CNG','natural gas':'Doğalgaz (CNG)',
    'hydrogen':'Hidrojen','ethanol':'Etanol','flex fuel':'Esnek yakıt',
    'biofuel':'Biyoyakıt','mild hybrid':'Hafif hibrit',
}


def normalize(v):
    s = unicodedata.normalize('NFKD', str(v or ''))
    s = ''.join(c for c in s if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+',' ',s.casefold()).strip()


def canonical_brand(s):
    return ALIASES.get(normalize(s), str(s).strip())


def integer(v):
    try:
        return int(v) if v not in (None,'','-') else None
    except (ValueError,TypeError):
        return None


def number(v):
    if v in (None,'','-'):return None
    try:
        n=float(v)
        return int(n) if n.is_integer() else round(n,3)
    except (TypeError,ValueError):
        return None


def fuel_tr(v):
    if not v:return None
    s = str(v).strip()
    low = s.casefold()
    if low in FUELS:return FUELS[low]
    if '+' in low or '/' in low:
        parts = re.split(r'\s*[/+]\s*',low)
        return ' + '.join(FUELS.get(p.strip(),p.strip()) for p in parts)
    if 'plug' in low and 'hybrid' in low:return 'Şarj edilebilir hibrit'
    if 'mild' in low and 'hybrid' in low:return 'Hafif hibrit'
    return s


def fetch(url, expected='text'):
    req = urllib.request.Request(url, headers={'User-Agent':'TurkeyCarsDatasetBuilder/1.0','Accept':'*/*'})
    with urllib.request.urlopen(req,timeout=75) as response:
        data=response.read()
    return json.loads(data.decode('utf-8-sig')) if expected == 'json' else data.decode('utf-8-sig')


def load_seed():
    brands=OrderedDict()
    for raw in (ROOT/'seed_markalar.txt').read_text(encoding='utf-8').splitlines():
        raw=raw.strip()
        if not raw or raw.startswith('#'):continue
        name, sep, rest=raw.partition('|')
        if not sep:raise ValueError(f'Geçersiz seed kaydı: {raw}')
        name=canonical_brand(name)
        brands.setdefault(name, OrderedDict())
        for model_name in rest.split(';'):
            model_name=model_name.strip()
            if model_name:
                add_model(brands,name,model_name,seed=True)
    for b in ODMD:
        brands.setdefault(b,OrderedDict())
    for b in GROUP_SALES:
        brands.setdefault(b,OrderedDict())
    return brands


def add_model(brands,brand,model,seed=False,year_start=None,year_end=None):
    brand=canonical_brand(brand)
    model=str(model).strip()
    if not model:return None
    models=brands.setdefault(brand,OrderedDict())
    key=normalize(model)
    if key not in models:
        models[key]={
            'model':model,'model_uretim_baslangic_yili':year_start,
            'model_uretim_bitis_yili':year_end,
            'uretim_devam_ediyor_mu':None,
            'turkiyede_satildi_mi':None,
            'turkiyede_uretiliyor_mu':None,
            'veri_kaynaklari':['elle_derlenen_model_listesi'] if seed else [],
            'motorlar':[]
        }
    rec=models[key]
    if year_start is not None and rec['model_uretim_baslangic_yili'] is None:
        rec['model_uretim_baslangic_yili']=year_start
    if year_end is not None and rec['model_uretim_bitis_yili'] is None:
        rec['model_uretim_bitis_yili']=year_end
    return rec


def attach_seeds(brands):
    # Bu sınırlı örnekler aşağıdaki açık sayfalardan ayrıca tek tek kontrol edildi.
    examples=[
        ('Togg','T10X','88.5 kWh AWD', 'Elektrik',435, None,2022,None,'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/json/togg.json'),
        ('Togg','T10X','88.5 kWh RWD', 'Elektrik',218, None,2022,None,'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/json/togg.json'),
        ('Togg','T10X','52.4 kWh RWD', 'Elektrik',218, None,2022,None,'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/json/togg.json'),
        ('Togg','T10F','88.5 kWh AWD', 'Elektrik',435, None,2024,None,'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/json/togg.json'),
        ('Togg','T10F','88.5 kWh RWD', 'Elektrik',218, None,2024,None,'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/json/togg.json'),
        ('Togg','T10F','52.4 kWh RWD', 'Elektrik',218, None,2024,None,'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/json/togg.json'),
        ('Renault','11','1.1L 4MT FWD', 'Benzin',48,1108,1983,1986,'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/json/renault.json'),
        ('Fiat','124','1.6L 4MT RWD', 'Benzin',104,1592,1972,1976,'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/json/fiat.json'),
        ('Toyota','4Runner','2.4L', 'Benzin',281.9,None,2024,None,'https://raw.githubusercontent.com/gor3a/vehicle-makes-models/main/data/json/toyota.json'),
        ('Tofaş','Şahin','1.4', 'Benzin',71,1372,None,2003,'https://turkatav.org/ansiklopedi/tofas'),
        ('Tofaş','Şahin','1.6 S', 'Benzin',80,1581,None,2003,'https://turkatav.org/ansiklopedi/tofas'),
        ('Tofaş','Doğan','1.6 S', 'Benzin',83,1581,None,2003,'https://turkatav.org/ansiklopedi/tofas'),
        ('Tofaş','Kartal','1.6', 'Benzin',80,1581,None,2003,'https://turkatav.org/ansiklopedi/tofas'),
    ]
    for brand, model, engine, fuel, hp, cc, start, stop, source in examples:
        target=add_model(brands,brand,model,year_start=start,year_end=stop)
        target['motorlar'].append({
            'motor':engine,'yakit_tipi':fuel,'yakit_tipi_orijinal':None,
            'beygir_hp':hp,'motor_hacmi_cc':cc,
            'nesil':None,'nesil_baslangic_yili':start,'nesil_bitis_yili':stop,
            'tork_nm':None,'sanziman':None,'cekis':None,
            'turkiye_pazarina_ozel_dogrulandi_mi':False,
            'kaynak':source,
        })


def merge_models_csv(brands, raw):
    row_count=0
    for row in csv.DictReader(io.StringIO(raw)):
        if not row.get('make') or not row.get('model'):continue
        rec=add_model(brands,row['make'],row['model'],
            year_start=integer(row.get('year_start')),
            year_end=integer(row.get('year_end')))
        if 'gor3a_model_csv' not in rec['veri_kaynaklari']:
            rec['veri_kaynaklari'].append('gor3a_model_csv')
        row_count+=1
    return row_count


def merge_engines_csv(brands, raw):
    row_count=0
    seen=set()
    rdr=csv.DictReader(io.StringIO(raw))
    required={'make','model','engine_label','fuel_type','power_hp'}
    if not required.issubset(set(rdr.fieldnames or [])):
        raise ValueError('Kaynak engine CSV kolonları beklenen şemaya uymuyor.')
    for row in rdr:
        make=row.get('make','').strip()
        model=row.get('model','').strip()
        if not (make and model):continue
        mod=add_model(brands,make,model,
                year_start=integer(row.get('gen_year_start')),
                year_end=integer(row.get('gen_year_end')))
        rec={
            'motor':row.get('engine_label') or None,
            'yakit_tipi':fuel_tr(row.get('fuel_type')),
            'yakit_tipi_orijinal':row.get('fuel_type') or None,
            'beygir_hp':number(row.get('power_hp')),
            'motor_hacmi_cc':integer(row.get('displacement_cc')),
            'nesil':row.get('generation') or None,
            'nesil_baslangic_yili':integer(row.get('gen_year_start')),
            'nesil_bitis_yili':integer(row.get('gen_year_end')),
            'tork_nm':number(row.get('torque_nm')),
            'sanziman':row.get('transmission') or None,
            'cekis':row.get('drivetrain') or None,
            'turkiye_pazarina_ozel_dogrulandi_mi':False,
            'kaynak':'gor3a/vehicle-makes-models: data/csv/engines.csv',
        }
        dedup=(canonical_brand(make),normalize(model),*(str(rec[k]) for k in
            ['motor','nesil','nesil_baslangic_yili','beygir_hp','yakit_tipi','sanziman','cekis']))
        if dedup in seen:continue
        seen.add(dedup)
        # Seed kaydındaki örnek motoru tutmak yerine geniş kaynak kaydı geldiyse seed'i ayıkla;
        # yalnız kaynak değeri mevcut varyantların silinmesini engelle.
        if any(e.get('kaynak','').startswith('https://raw.githubusercontent.com/gor3a/') for e in mod['motorlar']):
            mod['motorlar']=[e for e in mod['motorlar'] if not e.get('kaynak','').startswith('https://raw.githubusercontent.com/gor3a/')]
        mod['motorlar'].append(rec)
        row_count+=1
    return row_count


def merge_extra_models(brands, data):
    count=0
    for make, models in data.items():
        if not isinstance(models,list):continue
        for item in models:
            if not isinstance(item,str):continue
            rec=add_model(brands,make,item)
            if 'serhatkildaci_global_models' not in rec['veri_kaynaklari']:
                rec['veri_kaynaklari'].append('serhatkildaci_global_models')
            count+=1
    return count


def brand_metadata(name):
    x={
        'marka':name,'turkiye_baglantisi':'doğrulanmamış / global kaynak',
        'turkiyede_2026_yeni_otomobil_satisi_var_mi':None,
        'ocak_ekim_2026_otomobil_satis_adedi':None,
        '2026_satis_donemi':'2026-01-01/2026-10-31',
        '2026_satis_kaynagi':None,
    }
    if name in ODMD:
        n=ODMD[name]
        x.update(turkiye_baglantisi='ODMD Ocak-Ekim 2026 marka satırında var',
            turkiyede_2026_yeni_otomobil_satisi_var_mi=bool(n),
            ocak_ekim_2026_otomobil_satis_adedi=n,
            **{'2026_satis_kaynagi':ODMD_URL})
    elif name in GROUP_SALES:
        group,total=GROUP_SALES[name]
        x.update(turkiye_baglantisi='ODMD birleşik marka satırında var',
                 turkiyede_2026_yeni_otomobil_satisi_var_mi=True,
                 **{'2026_satis_grubu':group,'2026_grup_toplam_otomobil_satisi':total,
                    '2026_satis_kaynagi':ODMD_URL})
    elif name in HISTORICAL_TR:
        x['turkiye_baglantisi']='Türkiye tarihî otomotiv markası/projesi'
    elif name in DISTRIBUTORS_2025:
        x['turkiye_baglantisi']='2025 distribütör raporunda kayıtlı'
    return x


def catalog(brands,only_tr=False,offline=False,log=None):
    data=[]
    for name, models in brands.items():
        md=brand_metadata(name)
        if only_tr and md['turkiye_baglantisi']=='doğrulanmamış / global kaynak':
            continue
        mm=sorted(models.values(),key=lambda x:normalize(x['model']))
        for m in mm:
            end=m['model_uretim_bitis_yili']
            start=m['model_uretim_baslangic_yili']
            if end is not None and end < 2026:
                m['uretim_devam_ediyor_mu']=False
            elif end is not None and end >= 2026:
                # Yıl aralığı veri seti modeli; mevcut üretim durumu yine kesin değil.
                m['uretim_devam_ediyor_mu']=None
            m['motorlar'].sort(key=lambda e:(str(e.get('nesil') or ''),str(e.get('motor') or ''),str(e.get('beygir_hp') or '')))
            m['motor_sayisi']=len(m['motorlar'])
            if start is None and end is None and not m['motorlar']:
                m['kayit_durumu']='yalnız_ad_mevcut'
            else:
                m['kayit_durumu']='motor_verisi_var' if m['motorlar'] else 'motor_bilgisi_eksik'
        md['modeller']=mm
        md['model_sayisi']=len(mm)
        md['motor_varyanti_sayisi']=sum(x['motor_sayisi'] for x in mm)
        data.append(md)
    data.sort(key=lambda x:normalize(x['marka']))
    result={
        'meta':{
            'ad':'Türkiye ilişkili otomobil markaları + dünya çapındaki marka-model-motor varyantları',
            'olusturma_tarihi':NOW,'dil':'tr','veri_yapisi':'marka > model > motor',
            'dunya_motori_turkiye_satisini_kanitlamaz':True,
            'tum_markalar_modeller_motorlar_eksiksiz_mi':False,
            'motor_kayitlari_gercek_dunyada_turkiyede_satilmis_olmayabilir':True,
            'model_satis_uretim_durumlarinda_null_anlami':'Kaynaklar ile doğrulanmadı; satılmıyor veya üretilmiyor anlamına gelmez.',
            'cevrimdisi_seed_mi':offline,
            'ulusal_satisa_dair_donem':'2026 Ocak-Ekim',
            'kaynaklar':[
                {'isim':'ODMD 3 Kasım 2026 bülteni, s. 18','url':ODMD_URL,'tur':'resmî pazar istatistiği'},
                {'isim':'gor3a/vehicle-makes-models','url':'https://github.com/gor3a/vehicle-makes-models','lisans':'ODbL 1.0','tur':'global model-motor bilgileri'},
                {'isim':'serhatkildaci/global-car-models','url':'https://github.com/serhatkildaci/global-car-models','lisans':'MIT','tur':'global model adları'},
                {'isim':'Anadol yıllık üretim adetleri','url':'https://www.anadolturkey.com/web/images/stories/anadol_uretim_adetleri.pdf','tur':'tarihî model adları'},
                {'isim':'Tofaş tarihi ve modelleri','url':'https://turkatav.org/ansiklopedi/tofas','tur':'tarihî model ve bazı motorlar'},
                {'isim':'Otomotiv Sektör Raporu 2025','url':'https://www.erdem-erdem.av.tr/uploads/file/2025-yili-otomotiv-sektor-raporu.pdf','tur':'pazar dağıtım şirketleri'},
            ],
            'toplam_marka':len(data),
            'toplam_model':sum(x['model_sayisi'] for x in data),
            'toplam_motor_varyanti':sum(x['motor_varyanti_sayisi'] for x in data),
            'motoru_bulunamayan_model_sayisi':sum(1 for b in data for m in b['modeller'] if not m['motorlar']),
        },
        'markalar':data
    }
    if log:
        result['meta']['islem_gunlugu']=log
    return result


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--cevrimdisi',action='store_true',help='İnternete bağlanma; yalnız yerel başlangıç JSON')
    ap.add_argument('--yalniz-turkiye',action='store_true',help='ODMD, tarihî ve distribütörü belgeli markaları filtrele')
    ap.add_argument('--cikti',default='turkiye_otomobil_katalogu.json',help='Oluşturulacak JSON dosyası')
    args=ap.parse_args()
    brands=load_seed()
    attach_seeds(brands)
    logs=[]
    if not args.cevrimdisi:
        for desc,url,kind,func in [
            ('global marka-model',CSV_MODELS_URL,'text',merge_models_csv),
            ('global motor varyantları',CSV_ENGINES_URL,'text',merge_engines_csv),
            ('ikinci kaynak model adları',EXTRA_MODELS_URL,'json',merge_extra_models),
        ]:
            try:
                count=func(brands,fetch(url,kind))
                logs.append({'kaynak':desc,'durum':'başarılı','kayıt':count,'url':url})
                print(desc+': '+str(count)+' kayıt')
            except Exception as e:
                logs.append({'kaynak':desc,'durum':'erişilemedi','hata':str(e),'url':url})
                print('UYARI: '+desc+' alınamadı: '+str(e))
    output=catalog(brands,args.yalniz_turkiye,offline=args.cevrimdisi,log=logs)
    filepath=pathlib.Path(args.cikti)
    if not filepath.is_absolute():filepath=ROOT/filepath
    filepath.write_text(json.dumps(output,ensure_ascii=False,indent=2),encoding='utf-8')
    print('JSON:', filepath)
    print('MARKA:',output['meta']['toplam_marka'],
          'MODEL:',output['meta']['toplam_model'],
          'MOTOR:',output['meta']['toplam_motor_varyanti'])
    if logs and not any(x['durum']=='başarılı' for x in logs):
        print('UYARI: İnternet kaynaklarına erişilemedi; çıktı yalnız sınırlı başlangıç verisidir.')

if __name__=='__main__':
    main()
