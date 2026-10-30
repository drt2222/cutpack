// Explicit opt-in live smoke test; synthetic accounts are erased in finally.
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const base='https://cutpack.jianhao-agent-bridge.com';
const accounts=[];
function api(path,data,token,expected=200){
 const args=['--http1.1','--silent','--show-error','--connect-timeout','8','--max-time',path==='/scan'?'90':'25','--write-out','\n%{http_code}'];
 if(process.env.CUTPACK_TEST_IP)args.push('--resolve',`cutpack.jianhao-agent-bridge.com:443:${process.env.CUTPACK_TEST_IP}`);
 // Headers and payload travel over stdin, never process arguments or logs.
 const config=['url = '+JSON.stringify(base+'/api'+path),'header = "Content-Type: application/json"'];
 if(token)config.push('header = '+JSON.stringify('Authorization: Bearer '+token));
 if(data!==undefined)config.push('data = '+JSON.stringify(JSON.stringify(data)));
 const p=spawnSync('curl',[...args,'--config','-'],{input:config.join('\n'),encoding:'utf8',timeout:95000});
 if(p.status!==0)throw new Error('Network request failed: '+path+' '+p.stderr);
 const split=p.stdout.lastIndexOf('\n'),status=Number(p.stdout.slice(split+1));
 const result=JSON.parse(p.stdout.slice(0,split));
 assert.equal(status,expected,path+': '+(result.error||'unexpected response'));
 return result;
}
try{
 assert.equal(api('/health').ok,true);console.log('HTTPS health: passed');
 const a=api('/register',{name:'部署验证甲'});accounts.push(a);
 const b=api('/register',{name:'部署验证乙'});accounts.push(b);
 assert.equal(api('/login',{recovery:a.recovery}).user.id,a.user.id);
 const photo='data:image/png;base64,'+readFileSync(new URL('../tests/fixtures/label.png',import.meta.url)).toString('base64');
 const label={albumId:a.albums[0].id,code:'088',brand:'喜茶',drink:'多肉葡萄',date:'2026-10-29',photo};
 const saved=api('/tags',label,a.token);
 api('/photo',{id:saved.tagId},b.token,403);
 assert.equal(api('/photo',{id:saved.tagId},a.token).photo,photo);
 assert.equal(JSON.stringify(api('/me',undefined,a.token)).includes('base64'),false);
 const group=api('/albums',{title:'部署验证共同册'},a.token);
 api('/join',{invite:group.invite},b.token);
 const shared=api('/tags',{...label,albumId:group.albumId},b.token);
 assert.equal(api('/photo',{id:shared.tagId},a.token).photo,photo);
 console.log('Cloud recovery, collection, private/shared photos: passed');
 try{const ocr=api('/scan',{photo},a.token);console.log('Real cloud OCR:',JSON.stringify(ocr));assert.equal(ocr.code,'088');assert.equal(ocr.brand,'喜茶');assert.equal(ocr.drink,'多肉葡萄')}
 catch(e){console.error('Real cloud OCR NOT verified:',e.message);process.exitCode=1}
}finally{
 for(const a of accounts){try{api('/delete-account',{recovery:a.recovery},a.token);console.log('Synthetic account erased')}catch(e){console.error('Cleanup failed:',e.message);process.exitCode=1}}
}
