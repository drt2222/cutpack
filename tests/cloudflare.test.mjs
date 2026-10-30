import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash,createCipheriv,randomBytes} from 'node:crypto';
import {getPlatformProxy} from 'wrangler';
import {APP_ID,digest} from '../cloudflare/wechat.mjs';
import worker,{parseModelOutput,readModelOutput} from '../cloudflare/worker.mjs';

test('WeChat transport fails closed and exposes only safe diagnostic codes',async()=>{
  const secret='private-test-secret';
  const cases=[
    [()=>{throw new Error('failed https://example.test/?secret='+secret)},'WX_UPSTREAM_NETWORK'],
    [()=>new Response(null,{status:302,headers:{Location:'https://example.test/?secret='+secret}}),'WX_UPSTREAM_HTTP_302'],
    [()=>new Response('not-json '+secret),'WX_UPSTREAM_JSON']
  ];
  for(const [result,code] of cases){
    let calls=0;
    const response=await worker.fetch(new Request('https://test/api/wechat-login',{method:'POST',body:JSON.stringify({code:'test-code'})}),{
      WECHAT_APP_SECRET:secret,
      WECHAT_FETCH:async(url,options)=>{calls++;assert.equal(options.redirect,'manual');return result()}
    });
    assert.equal(response.status,503);
    assert.deepEqual(await response.json(),{error:'微信服务暂不可用，请稍后再试',code});
    assert.equal(calls,1,'redirects must not forward credentials');
  }
});

test('D1 backend: privacy, recovery, expiry, atomic photo capacity, shared albums and account erasure', {timeout:60000},async()=>{
  const mf=await getPlatformProxy({configPath:'cloudflare/wrangler.jsonc',persist:false,remoteBindings:false});
  try{
    const DB=mf.env.DB;
    // SQLite migrations are executed statement-by-statement, preserving trigger bodies.
    for(const file of ['0001_initial.sql','0002_wechat_safety.sql','0003_avatar_and_scan_cache.sql']){
      const sql=await readFile(new URL('../cloudflare/migrations/'+file,import.meta.url),'utf8');
      for(const line of sql.split('\n').filter(Boolean))await DB.prepare(line).run();
    }
    const images=[];let textMode='pass',imageError=false;
    const env={DB,WECHAT_APP_SECRET:'test-'+randomBytes(16).toString('hex'),WECHAT_CALLBACK_TOKEN:'test-callback',WECHAT_ENCODING_AES_KEY:randomBytes(32).toString('base64').slice(0,-1),WECHAT_FETCH:async(url,options)=>{
      const u=new URL(url),b=options.body?JSON.parse(options.body):{};
      if(u.pathname.endsWith('jscode2session'))return Response.json(u.searchParams.get('js_code')==='invalid'?{errcode:40029}:{openid:'openid-'+u.searchParams.get('js_code')});
      if(u.pathname.endsWith('stable_token'))return Response.json({access_token:'test-token',expires_in:7200});
      if(u.pathname.endsWith('msg_sec_check'))return Response.json({errcode:0,result:{suggest:textMode}});
      if(u.pathname.endsWith('media_check_async')){images.push(b.media_url);return Response.json(imageError?{errcode:-1}:{errcode:0,trace_id:'trace-'+images.length})}
      throw new Error('Unexpected upstream');
    }};
    const codes=new Map();
    async function callback(trace,suggest='pass',tamper=false){
      const key=Buffer.from(env.WECHAT_ENCODING_AES_KEY+'=','base64');
      const event=Buffer.from(JSON.stringify({Event:'wxa_media_check',appid:APP_ID,version:2,trace_id:trace,errcode:0,result:{suggest}}));
      const length=Buffer.alloc(4);length.writeUInt32BE(event.length);
      const raw=Buffer.concat([randomBytes(16),length,event,Buffer.from(APP_ID)]),pad=32-raw.length%32;
      const cipher=createCipheriv('aes-256-cbc',key,key.subarray(0,16));cipher.setAutoPadding(false);
      const Encrypt=Buffer.concat([cipher.update(Buffer.concat([raw,Buffer.alloc(pad,pad)])),cipher.final()]).toString('base64');
      const timestamp=String(Math.floor(Date.now()/1000)),nonce='test';
      const sig=await digest([env.WECHAT_CALLBACK_TOKEN,timestamp,nonce,Encrypt].sort().join(''),'SHA-1');
      return worker.fetch(new Request('https://test/api/wechat-callback?'+new URLSearchParams({timestamp,nonce,encrypt_type:'aes',msg_signature:tamper?'forged':sig}),{method:'POST',body:JSON.stringify({Encrypt})}),env);
    }
    async function api(path,data,token,status=200){
      if(data&&codes.has(token)&&['/tags','/albums','/profile','/retry-review','/avatar-upload','/avatar-delete'].includes(path)&&!('wxCode' in data))data={...data,wxCode:codes.get(token)};
      const r=await worker.fetch(new Request('https://test/api'+path,{method:data===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)}),env);
      const b=await r.json();assert.equal(r.status,status,b.error);return b;
    }
    await api('/me',undefined,undefined,401);
    await api('/register',{name:'测试甲'},undefined,403);
    await api('/wechat-login',{code:'invalid'},undefined,401);
    const secret=env.WECHAT_APP_SECRET;delete env.WECHAT_APP_SECRET;
    await api('/wechat-login',{code:'a'},undefined,503);env.WECHAT_APP_SECRET=secret;
    const a=await api('/wechat-login',{code:'a',name:'测试甲'}),b=await api('/wechat-login',{code:'b',name:'测试乙'});
    codes.set(a.token,'a');codes.set(b.token,'b');
    assert.equal((await api('/wechat-login',{code:'a'})).user.id,a.user.id);
    assert.equal(a.user.wechatLinked,1);
    await api('/wechat-login',{code:'b',recovery:a.recovery},undefined,409);
    assert.equal(JSON.stringify(a).includes('openid-'),false);
    const recovered=await api('/login',{recovery:a.recovery});assert.equal(recovered.user.id,a.user.id);
    assert.notEqual(recovered.token,a.token);
    await DB.prepare('UPDATE sessions SET expires=0 WHERE token=?').bind(createHash('sha256').update(recovered.token).digest('hex')).run();
    await api('/me',undefined,recovered.token,401);
    const photo='data:image/png;base64,'+(await readFile(new URL('fixtures/label.png',import.meta.url))).toString('base64');
    const label={albumId:a.albums[0].id,code:'88',brand:'喜茶',drink:'多肉葡萄',date:'2026-10-01',photo};
    await api('/tags',label,b.token,403);
    await api('/tags',{...label,code:'000'},a.token,400);
    await api('/tags',{...label,wxCode:'b'},a.token,403);
    textMode='risky';await api('/tags',label,a.token,422);textMode='pass';
    const saved=await api('/tags',label,a.token);assert.equal(saved.albums[0].tags.length,0);
    assert.equal(saved.pending[0].moderation,'pending');
    assert.equal((await worker.fetch(new Request(images[0]),env)).status,200);
    assert.equal((await worker.fetch(new Request(images[0]+'0'),env)).status,404);
    assert.equal((await callback('trace-1','pass',true)).status,403);
    assert.equal((await api('/me',undefined,a.token)).albums[0].tags.length,0);
    assert.equal((await callback('trace-1')).status,200);
    assert.equal((await callback('trace-1','risky')).status,200,'duplicate callback must not change an accepted result');
    assert.equal((await api('/me',undefined,a.token)).albums[0].tags[0].photo,true);
    assert.equal((await worker.fetch(new Request(images[0]),env)).status,404,'callback revokes image download capability');
    assert.equal(JSON.stringify(await api('/me',undefined,a.token)).includes('base64'),false);
    await api('/photo',{id:saved.tagId},b.token,403);
    assert.equal((await api('/photo',{id:saved.tagId},a.token)).photo,photo);
    assert.equal((await DB.prepare('SELECT bytes FROM storage').first()).bytes,photo.length);
    await DB.prepare('UPDATE storage SET bytes=314572800').run();
    await api('/tags',label,a.token,507);
    assert.equal((await api('/me',undefined,a.token)).albums[0].tags.length,1,'quota failure must roll back tag too');
    await DB.prepare('UPDATE storage SET bytes=?').bind(photo.length).run();
    const group=await api('/albums',{title:'一起集'},a.token);
    await api('/join',{invite:group.invite},b.token);
    const shared=await api('/tags',{...label,albumId:group.albumId},b.token);
    await api('/photo',{id:shared.tagId},a.token,403);
    assert.equal((await api('/me',undefined,a.token)).pending.length,0,'other members cannot read pending metadata');
    assert.equal((await callback('trace-2')).status,200);
    assert.equal((await api('/photo',{id:shared.tagId},a.token)).photo,photo);
    imageError=true;
    const failed=await api('/tags',{...label,albumId:group.albumId},b.token);
    assert.equal(failed.pending[0].moderation,'error');
    imageError=false;
    const retried=await api('/retry-review',{id:failed.tagId},b.token);
    assert.equal(retried.pending[0].moderation,'pending');
    await api('/retry-review',{id:failed.tagId},b.token,409);
    assert.equal((await callback('trace-4','risky')).status,200);
    await api('/photo',{id:failed.tagId},a.token,403);
    assert.equal((await api('/me',undefined,b.token)).pending[0].moderation,'rejected');
    // Legacy content is hidden until reviewed; unreviewed names are masked for peers.
    await DB.prepare("UPDATE tags SET moderation='legacy' WHERE id=?").bind(shared.tagId).run();
    await DB.prepare('UPDATE users SET name_reviewed=0 WHERE id=?').bind(b.user.id).run();
    const masked=await api('/me',undefined,a.token);
    assert.equal(masked.albums.find(x=>x.id===group.albumId).tags.length,0);
    assert.equal(masked.albums.find(x=>x.id===group.albumId).members.find(x=>x.id===b.user.id).name,'收藏家');
    await api('/delete-tag',{id:shared.tagId},a.token,403);
    await api('/invite',{albumId:group.albumId},b.token,403);
    await api('/invite',{albumId:group.albumId},a.token);
    await api('/join',{invite:group.invite},b.token,400);
    await api('/scan',{photo},a.token,503);
    // Model stubbing tests response handling and quotas, not real OCR quality.
    env.AI={run:async()=>new Response(JSON.stringify({choices:[{message:{content:'品牌：喜茶\n取餐码：088\n饮品：多肉葡萄'},finish_reason:'stop'}],usage:{}})).body};
    const scanned=await api('/scan',{photo},a.token);
    assert.equal(scanned.code,'088');assert.equal(scanned.brand,'喜茶');assert.equal(scanned.drink,'多肉葡萄');assert.equal(scanned.needsReview,true);
    await DB.prepare('UPDATE daily_usage SET count=20 WHERE key=?').bind('scan:user:'+a.user.id).run();
    assert.equal((await api('/scan',{photo},a.token)).cached,true,'same photo retry must not charge another inference');
    await api('/scan',{photo:photo.replace(/.$/,'A')},a.token,429);
    await api('/scan',{photo},b.token);
    assert.equal((await DB.prepare('SELECT count(*) AS n FROM scan_cache').first()).n,2,'recognition caches must be isolated by account');
    await DB.prepare('UPDATE scan_cache SET expires=0 WHERE user_id=?').bind(a.user.id).run();
    await api('/scan',{photo},a.token,429,'expired cache must not bypass quotas');
    // Custom avatars remain private and unavailable until WeChat approves them.
    await api('/avatar-upload',{photo,wxCode:'b'},a.token,403);
    const avatar=await api('/avatar-upload',{photo},a.token);
    assert.equal(avatar.user.avatarStatus,'pending');
    assert.equal(avatar.user.avatarVersion,'');
    assert.equal((await api('/avatar',{},a.token)).photo,'');
    const avatarIndex=images.length;
    assert.equal((await worker.fetch(new Request(images[avatarIndex-1]),env)).status,200);
    await api('/avatar-upload',{photo},a.token,409);
    assert.equal((await callback('trace-'+avatarIndex)).status,200);
    assert.equal((await callback('trace-'+avatarIndex,'risky')).status,200);
    assert.equal((await api('/avatar',{},a.token)).photo,photo);
    assert.equal((await api('/avatar',{id:a.user.id},b.token)).photo,'','another account cannot request the avatar by id');
    assert.equal((await worker.fetch(new Request(images[avatarIndex-1]),env)).status,404);
    const signedIn=await api('/wechat-login',{code:'a'});
    assert.equal((await api('/avatar',{},signedIn.token)).photo,photo,'new device session restores approved avatar');
    assert.equal(JSON.stringify(signedIn).includes('base64'),false,'startup must not transfer avatar bytes');
    await api('/avatar-upload',{photo},a.token);
    await callback('trace-'+images.length,'risky');
    assert.equal((await api('/avatar',{},a.token)).photo,photo,'rejected replacement must preserve old avatar');
    assert.equal((await api('/me',undefined,a.token)).user.avatarStatus,'rejected');
    assert.equal((await DB.prepare('SELECT candidate FROM avatars WHERE user_id=?').bind(a.user.id).first()).candidate,'','failed candidate must be erased');
    imageError=true;await api('/avatar-upload',{photo},a.token);imageError=false;
    assert.equal((await api('/me',undefined,a.token)).user.avatarStatus,'error');
    assert.equal((await api('/avatar',{},a.token)).photo,photo);
    await api('/avatar-delete',{},a.token);
    assert.equal((await api('/avatar',{},a.token)).photo,'');
    await api('/avatar-upload',{photo},a.token);
    await callback('trace-'+images.length);

    await api('/delete-account',{recovery:b.recovery},a.token,400);
    await api('/delete-account',{recovery:a.recovery},a.token);
    await api('/me',undefined,a.token,401);
    assert.equal((await api('/me',undefined,b.token)).albums.length,1,'owner erasure removes owned group');
    assert.equal((await DB.prepare('SELECT count(*) AS n FROM photos').first()).n,0);
    assert.equal((await DB.prepare('SELECT bytes FROM storage').first()).bytes,0,'cascade must release storage including avatars');
    assert.equal((await DB.prepare('SELECT count(*) AS n FROM avatars').first()).n,0);
    assert.equal((await DB.prepare('SELECT count(*) AS n FROM scan_cache WHERE user_id=?').bind(a.user.id).first()).n,0);
    await api('/login',{recovery:a.recovery},undefined,400);
    await api('/delete-account',{wxCode:'b'},b.token);
  }finally{await mf.dispose()}
});

test('OCR truncated answers and ambiguous numbers require review',()=>{
  assert.throws(()=>parseModelOutput({answer:'喜茶',finish_reason:'length'}));
  assert.throws(()=>parseModelOutput({result:{answer:'喜茶',finish_reason:'length'}}));
  assert.throws(()=>parseModelOutput({choices:[{message:{content:'喜茶'},finish_reason:'length'}]}));
  const p=parseModelOutput({answer:'喜茶\n取餐码：088\n取餐码：089\n多肉葡萄',finish_reason:'stop'});
  assert.equal(p.code,'');assert.equal(p.needsReview,true);
});

test('Workers AI stream decoding preserves split Chinese characters and rejects invalid/oversized output',async()=>{
  const expected={answer:'喜茶\n088\n多肉葡萄',finish_reason:'stop'};
  const bytes=new TextEncoder().encode(JSON.stringify(expected));
  const stream=new ReadableStream({start(controller){for(const byte of bytes)controller.enqueue(new Uint8Array([byte]));controller.close()}});
  assert.deepEqual(await readModelOutput(stream),expected);
  assert.equal(parseModelOutput(await readModelOutput(expected)).code,'088');
  await assert.rejects(readModelOutput(new Response('not json').body),{status:503});
  let cancelled=false;
  const tooLong=new ReadableStream({start(c){c.enqueue(new Uint8Array(65537))},cancel(){cancelled=true}});
  await assert.rejects(readModelOutput(tooLong),{status:422});
  assert.equal(cancelled,true);
});
