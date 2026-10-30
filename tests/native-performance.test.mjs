import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

async function load(name,wx,deps={}){const context={wx,module:{exports:{}},Date,require:n=>deps[n]};vm.runInNewContext(await readFile(new URL('../miniprogram/lib/'+name+'.js',import.meta.url),'utf8'),context);return context.module.exports}

test('photo preparation bounds both axes, skips oversized base64 reads and keeps native aspect ratio',async()=>{
 const sizes=[600000,90000],compressed=[];let reads=0;
 const wx={getImageInfo:({success})=>success({width:4000,height:3000}),compressImage:args=>{compressed.push(args);args.success({tempFilePath:'photo-'+compressed.length})},getFileSystemManager:()=>({getFileInfo:({success})=>success({size:sizes.shift()}),readFile:({success})=>{reads++;success({data:'/9j/AAAA'})}})};
 const {prepareImage}=await load('image',wx);
 const r=await prepareImage('original');
 assert.equal(compressed.length,2);assert.equal(reads,1,'oversize attempts must not be encoded');
 assert.equal(compressed[0].compressedWidth,1200);assert.equal(compressed[0].compressedHeight,900);
 assert.equal(compressed[1].compressedWidth,960);assert.equal(compressed[1].compressedHeight,720);
 assert.equal(r.photo,'data:image/jpeg;base64,/9j/AAAA');assert.equal(r.localPath,'photo-2');
 wx.getImageInfo=({success})=>success({width:1200,height:4000});sizes.push(1000);compressed.length=0;
 await prepareImage('avatar',{avatar:true});assert.equal(compressed[0].compressedWidth,154);assert.equal(compressed[0].compressedHeight,512);
 wx.getImageInfo=({success})=>success({width:80,height:100});sizes.push(1000);compressed.length=0;
 await prepareImage('small');assert.equal(compressed[0].compressedWidth,80);assert.equal(compressed[0].compressedHeight,100,'small photos should not be enlarged');
});

test('snapshot cache isolates sessions, expires, omits recovery credentials and clears on logout',async()=>{
 const store=new Map(),cache=await load('cache',{getStorageSync:k=>store.get(k),setStorageSync:(k,v)=>store.set(k,v),removeStorageSync:k=>store.delete(k)});
 cache.saveSnapshot('session-a',{user:{id:'a'},albums:[],pending:[],token:'secret-token',recovery:'secret-recovery'});
 assert.equal(cache.loadSnapshot('session-a').user.id,'a');assert.equal(cache.loadSnapshot('session-b'),null);assert.equal(cache.loadSnapshot(''),null);
 assert.equal(JSON.stringify([...store.values()]).includes('secret'),false);
 [...store.values()][0].at-=3600001;assert.equal(cache.loadSnapshot('session-a'),null);
 cache.clearSnapshot();assert.equal(store.size,0);
});

test('index rendering avoids initial full badge payload and refreshes cannot restore a logged-out account',async()=>{
 const store=new Map([['sipnote-token','session-a']]);let resolveRequest,definition,requests=0;
 const wx={getStorageSync:k=>store.get(k),setStorageSync:(k,v)=>store.set(k,v),removeStorageSync:k=>store.delete(k)};
 const modules={};
 for(const name of ['collection','model','cache'])modules['../../lib/'+name]=await load(name,wx,{'./collection':modules['../../lib/collection']});
 modules['../../lib/api']={request:()=>{requests++;return new Promise(r=>resolveRequest=r)},toast:()=>{}};modules['../../lib/image']={};
 vm.runInNewContext(await readFile(new URL('../miniprogram/pages/index/index.js',import.meta.url),'utf8'),{Page:d=>definition=d,wx,require:n=>modules[n]});
 const page={...definition,data:{...definition.data},setData(patch){Object.assign(this.data,patch)}};
 page.derive();assert.equal(page.data.visibleMilestones.length,0);assert.equal(page.data.milestones,undefined);assert.equal(page.data.numbers.length,100);
 page.data.page='rewards';page.derive();assert.equal(page.data.visibleMilestones.length,154);
 const pending=page.refresh();page.refresh();assert.equal(requests,1,'concurrent reads should be coalesced');
 store.delete('sipnote-token');page.resetAccount();
 resolveRequest({user:{id:'a'},albums:[]});await pending;
 assert.equal(page.data.user,null);assert.equal(page.data.isDemo,true);assert.equal(store.has('cutpack-snapshot-v1'),false);
});
