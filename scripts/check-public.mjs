import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const blockedDirs = new Set(['node_modules', '.git', '.gradle', 'build', '.idea', 'android', '__pycache__']);
const forbidden = [
  /^\.env$/i, /^\.env\.(?!example$)/i,
  /\.(?:jks|keystore|pem|p12|pfx|key|apk|aab|dump)$/i,
  /^local\.properties$/i,
];
const patterns = [
  ['Groq API key', /gsk_[A-Za-z0-9]{20,}/g],
  ['OpenAI API key', /sk-(?:proj-)?[A-Za-z0-9_\-]{30,}/g],
  ['Private key', /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g],
  ['GitHub token', /gh[pousr]_[A-Za-z0-9]{30,}/g],
];
const violations = [];
function walk(dir) {
  for (const ent of fs.readdirSync(dir,{withFileTypes:true})) {
    const file = path.join(dir, ent.name);
    const rel = path.relative(root,file).replaceAll('\\','/');
    if (ent.isDirectory()) { if(!blockedDirs.has(ent.name)) walk(file); continue; }
    if (forbidden.some(r=>r.test(ent.name))) {violations.push('Yasak dosya: '+rel); continue;}
    const stat=fs.statSync(file);
    if(stat.size>20_000_000) {violations.push('Boyutu ayrica kontrol edin (>20 MB): '+rel); continue;}
    if (/\.(?:png|jpg|jpeg|gif|webp|ico|pdf|zip)$/i.test(ent.name)) continue;
    const content=fs.readFileSync(file,'utf8');
    for(const [label,re] of patterns){re.lastIndex=0;if(re.test(content))violations.push(label+' olasi sizinti: '+rel);}
  }
}
walk(root);
if(violations.length){console.error('[UYARI] Public repo kontrolu sorunlari:\n'+violations.map(x=>' - '+x).join('\n'));process.exitCode=1;}
else console.log('[OK] Bilinen anahtar desenleri ve yasak dosya adlari bulunmadi. Bu kontrol tam guvenlik denetimi DEGILDIR.');
