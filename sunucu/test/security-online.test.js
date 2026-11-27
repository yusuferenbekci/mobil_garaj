const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const crypto = require('node:crypto');
const actualLoad = Module._load;
const users = new Map();
const sessions = new Map();
let nextId = 1;
const mockPool = {
  async query(sql, p = []) {
    if (/^CREATE TABLE/.test(sql)) return [[], []];
    if (sql.startsWith('SELECT id FROM users WHERE email')) {
      const found = [...users.values()].filter(u=>u.email === p[0]); return [found.map(u=>({id:u.id})), []];
    }
    if (sql.startsWith('INSERT INTO users')) {
      const id = nextId++; users.set(id, {id, full_name:p[0],email:p[1],password_hash:p[2],role:p[3],theme:'blue'});
      return [{insertId:id}, []];
    }
    if (sql.startsWith('INSERT INTO auth_sessions')) { sessions.set(p[0],p[1]); return [{}, []]; }
    if (sql.startsWith('SELECT user_id FROM auth_sessions')) {
      return [sessions.has(p[0]) ? [{user_id:sessions.get(p[0])}] : [], []];
    }
    if (sql.startsWith('SELECT * FROM users WHERE email')) {
      return [[...users.values()].filter(u=>u.email === p[0]), []];
    }
    if (sql.startsWith('SELECT id FROM cars WHERE')) return [[], []];
    if (sql.startsWith('SELECT * FROM cars WHERE')) return [[], []];
    if (sql.startsWith('DELETE FROM auth_sessions')) { sessions.delete(p[0]); return [{}, []]; }
    if (sql.startsWith('UPDATE auth_sessions')) return [{}, []];
    throw new Error('Unmocked query: ' + sql.slice(0,100));
  }
};
Module._load = function(request, parent, isMain) {
  if (request === 'mysql2/promise') return {createPool: () => mockPool};
  return actualLoad.apply(this, arguments);
};
const { app } = require('../server.js');
Module._load = actualLoad;

test('public deployment: token needed; account boundaries and code protected', async () => {
  const server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    let r = await fetch(base+'/api/users/1/cars');
    assert.equal(r.status,401);
    r = await fetch(base+'/server.js'); assert.equal(r.status,404);
    r = await fetch(base+'/sql_kurulum.sql'); assert.equal(r.status,404);
    r = await fetch(base+'/api/catalog/status'); assert.equal(r.status,200);
    r = await fetch(base+'/api/register', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({fullName:'Test User',email:'demo@example.com',password:'secret-password-123',role:'user'})});
    assert.equal(r.status,200);
    const account=await r.json();
    assert.match(account.token,/^[0-9a-f]{64}$/);
    const headers={Authorization:'Bearer '+account.token};
    r=await fetch(base+'/api/users/2/cars',{headers}); assert.equal(r.status,403);
    r=await fetch(base+'/api/users/1/cars',{headers}); assert.equal(r.status,200);
    r=await fetch(base+'/api/cars/900/documents',{method:'PUT',headers:{...headers,'Content-Type':'application/json'},body:'{}'}); assert.equal(r.status,404);
    r=await fetch(base+'/api/logout',{method:'POST',headers}); assert.equal(r.status,200);
    r=await fetch(base+'/api/users/1/cars',{headers}); assert.equal(r.status,401);
  } finally { await new Promise(resolve=>server.close(resolve)); }
});
