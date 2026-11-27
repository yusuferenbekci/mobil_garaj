'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const f=path.join(root,'SUNUCU_ADRESI.txt');
const out=path.join(root,'uygulama/www/backend-config.js');
const before=fs.readFileSync(f,'utf8');
const oldOut=fs.readFileSync(out,'utf8');
try {
 fs.writeFileSync(f,'https://demo-mobilgaraj.onrender.com\n');
 execFileSync('node',[path.join(__dirname,'set-api-url.js')]);
 const env={window:{}};vm.runInNewContext(fs.readFileSync(out,'utf8'),env);
 assert.equal(env.window.MOBIL_GARAJ_API_URL,'https://demo-mobilgaraj.onrender.com');
 let denied=false;
 fs.writeFileSync(f,'http://192.168.1.2:3000\n');
 try{execFileSync('node',[path.join(__dirname,'set-api-url.js')],{stdio:'pipe'})}catch(_){denied=true}
 assert.equal(denied,true,'Local IP must be rejected');
 console.log('PASS: URL embedded; local IP rejected; no address input on index');
 const index=fs.readFileSync(path.join(root,'uygulama/www/index.html'),'utf8');
 assert(!index.includes('<input'));
 assert(index.includes('İnternet bağlantısı gerekli'));
 assert(index.includes('location.replace'));
}finally{fs.writeFileSync(f,before);fs.writeFileSync(out,oldOut)}
