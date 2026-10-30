import test from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile} from 'node:fs/promises';
import {existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {once} from 'node:events';
import {progress} from '../server/domain.mjs';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
const root=resolve(import.meta.dirname,'..');
test('persistent API: recovery, membership, invitations, ownership and real OCR', {timeout:60000},async()=>{
  const dir=await mkdtemp(resolve(tmpdir(),'sipnote-test-'));let child,base;
  async function start(){
    child=spawn(process.execPath,['server/index.mjs','--production'],{cwd:root,env:{...process.env,PORT:'0',SIPNOTE_DATA_DIR:dir},stdio:['ignore','pipe','pipe']});
    let output=''; await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(new Error('Server startup timeout')),10000);child.stdout.on('data',chunk=>{output+=chunk;const m=output.match(/http:\/\/localhost:(\d+)/);if(m){base='http://127.0.0.1:'+m[1];clearTimeout(timeout);resolve()}});child.on('exit',()=>{clearTimeout(timeout);reject(new Error('Server exited before startup'))})});
  }
  async function stop(){const done=once(child,'exit');child.kill();await done;child=null}
  async function api(path,data,token,status=200){const r=await fetch(base+'/api'+path,{method:data===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});const b=await r.json();assert.equal(r.status,status,b.error);return b;}
  try{
    // Exercise the upgrade from the original three-column user schema.
    const legacy=new DatabaseSync(resolve(dir,'sipnote.sqlite'));
    legacy.exec('CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT NOT NULL,recovery TEXT UNIQUE NOT NULL)');
    legacy.prepare('INSERT INTO users VALUES(?,?,?)').run('legacy','原有收藏家',createHash('sha256').update('legacy-test-key').digest('hex'));
    legacy.close();
    await start(); await api('/me',undefined,undefined,401);
    const old=await api('/login',{recovery:'legacy-test-key'});assert.equal(old.user.name,'原有收藏家');assert.equal(old.user.theme,'manner');
    const a=await api('/register',{name:'测试甲'}),b=await api('/register',{name:'测试乙',theme:'liruotao'});
    assert.equal(a.user.theme,'manner');assert.equal(b.user.theme,'liruotao');
    await api('/preferences',{theme:'luckin'},undefined,401);
    assert.equal((await api('/preferences',{theme:'luckin'},a.token)).user.theme,'luckin');
    await api('/preferences',{theme:'unknown'},a.token,400);
    assert.equal((await api('/me',undefined,b.token)).user.theme,'liruotao');
    assert.equal(a.albums[0].tags.length,0);
    const recovered=await api('/login',{recovery:a.recovery});assert.equal(recovered.user.id,a.user.id);assert.notEqual(recovered.token,a.token);assert.equal(recovered.user.theme,'luckin');
    await api('/login',{recovery:'invalid'},undefined,400);
    const label={albumId:a.albums[0].id,code:'88',brand:'喜茶',drink:'多肉葡萄',date:'2026-10-01',note:'自动测试'};
    await api('/tags',label,b.token,403);
    const first=await api('/tags',label,a.token);const duplicate=await api('/tags',label,a.token);
    assert.equal(progress(duplicate.albums[0].tags).unique,1);assert.equal(duplicate.albums[0].tags.length,2);
    const group=await api('/albums',{title:'测试共同册'},a.token);
    const groupLabel={...label,albumId:group.albumId};await api('/tags',groupLabel,b.token,403);
    const joined=await api('/join',{invite:group.invite},b.token);assert.equal(joined.albums.find(x=>x.id===group.albumId).members.length,2);
    const contributed=await api('/tags',groupLabel,b.token);await api('/delete-tag',{id:contributed.tagId},a.token,403);
    await api('/invite',{albumId:group.albumId},b.token,403);
    const rotated=await api('/invite',{albumId:group.albumId},a.token);assert.notEqual(rotated.invite,group.invite);
    await api('/join',{invite:group.invite},b.token,400);
    assert.equal((await api('/me',undefined,b.token)).albums.some(x=>x.id===a.albums[0].id),false);
    await api('/tags',{...label,code:'000'},a.token,400);
    if(existsSync(resolve(root,'server/recognize'))){
      const photo='data:image/png;base64,'+(await readFile(resolve(root,'tests/fixtures/label.png'))).toString('base64');
      const ocr=await api('/scan',{photo},a.token);assert.equal(ocr.code,'088');assert.equal(ocr.brand,'喜茶');assert.equal(ocr.drink,'多肉葡萄');
    }
    await stop();await start();
    const persisted=await api('/login',{recovery:a.recovery});assert.equal(persisted.albums[0].tags.length,2);assert.equal(persisted.user.theme,'luckin');
    await api('/delete-tag',{id:first.tagId},persisted.token);assert.equal((await api('/me',undefined,persisted.token)).albums[0].tags.length,1);
    await api('/logout',{},persisted.token);await api('/me',undefined,persisted.token,401);
  }finally{if(child)await stop();await rm(dir,{recursive:true,force:true})}
});
