import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

test('native cloud consent fits WeChat modal limits and grants consent only after confirmation',async()=>{
  const source=await readFile(new URL('../miniprogram/lib/privacy.js',import.meta.url),'utf8');
  const storage=new Map();let decision='cancel',modalCalls=0;
  const context={module:{exports:{}},wx:{
    getStorageSync:key=>storage.get(key),
    setStorageSync:(key,value)=>storage.set(key,value),
    showModal:options=>{
      modalCalls++;
      // Real devices reject button labels longer than four characters.
      for(const key of ['confirmText','cancelText']){
        if(Array.from(options[key]).length>4){options.fail({errMsg:'showModal:fail '+key+' length exceeds limit'});return}
      }
      if(decision==='fail')options.fail({errMsg:'showModal:fail'});
      else options.success({confirm:decision==='confirm',cancel:decision==='cancel'});
    }
  }};
  vm.runInNewContext(source,context);
  const {cloudConsent}=context.module.exports;
  await assert.rejects(cloudConsent(),/未同意云端处理/);
  assert.equal(storage.size,0);
  decision='fail';await assert.rejects(cloudConsent(),/暂时无法显示隐私说明/);
  assert.equal(storage.size,0);
  decision='confirm';await cloudConsent();
  assert.equal(storage.size,1);
  await cloudConsent();assert.equal(modalCalls,3,'accepted consent should not reopen the modal');
});

test('native writes require consent and fresh WeChat credentials; read requests do not trigger login',async()=>{
  const source=await readFile(new URL('../miniprogram/lib/api.js',import.meta.url),'utf8');
  let consent=false,loginCalls=0;const sent=[];
  const context={module:{exports:{}},require:()=>({cloudConsent:async()=>{if(!consent)throw new Error('declined')}}),wx:{
    getStorageSync:()=> 'session',
    login:({success})=>success({code:'code-'+(++loginCalls)}),
    request:args=>{sent.push(args);args.success({statusCode:200,data:{ok:true}})}
  }};
  vm.runInNewContext(source,context);
  const {request}=context.module.exports;
  await assert.rejects(request('/tags',{code:'001'}),/declined/);
  assert.equal(sent.length,0);assert.equal(loginCalls,0);
  await request('/me');assert.equal(loginCalls,0);
  consent=true;
  await request('/tags',{code:'001'});await request('/profile',{name:'测试'});
  assert.equal(sent[1].data.wxCode,'code-1');assert.equal(sent[2].data.wxCode,'code-2');
  assert.equal(sent[1].header.Authorization,'Bearer session');
  context.wx.login=({fail})=>fail();
  await assert.rejects(request('/albums',{title:'一起集'}),/微信登录/);
  assert.equal(sent.length,3,'failed identity check must not send a write');
});
