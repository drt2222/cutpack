import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {catalog,brands,evaluateMilestones,stickersFor} from '../shared/collection.js';
import {parseOCR} from '../server/domain.mjs';
const tag=(code,extra={})=>({code,brand:'瑞幸咖啡',drink:'生椰拿铁',date:'2026-10-01',note:'',photo:null,...extra});
const byId=items=>Object.fromEntries(items.map(m=>[m.id,m]));
test('General milestones measure distinct codes, brands, dates and actual group contributions',()=>{
 const tags=[tag('111',{user_id:'a',note:'开心'}),tag('111',{user_id:'a'}),tag('111',{brand:'喜茶',user_id:'b'}),tag('222',{date:'2026-10-02'}),tag('333'),tag('520'),tag('999')];
 const ms=byId(evaluateMilestones(tags,'group'));
 assert.equal(Object.values(ms).filter(m=>m.category!=='brand').length,28);
 assert.equal(ms['number-10'].value,5);assert.equal(ms['explore-3'].value,2);
 assert.equal(ms['loyal-5'].value,5);assert.equal(ms['days-3'].value,2);
 assert.equal(ms.palindrome.value,4);assert.equal(ms.triple.value,4);
 assert.equal(ms.love.unlocked,true);assert.equal(ms.forever.unlocked,true);
 assert.equal(ms.notes.value,1);assert.equal(ms.photos.value,0);assert.equal(ms.drinks.value,2);
 assert.equal(ms['together-2'].unlocked,true);assert.equal(ms['together-3'].unlocked,false);
 assert.equal(byId(evaluateMilestones(tags,'personal'))['together-2'].value,0);
 assert.ok(evaluateMilestones([]).every(m=>m.count===0&&!m.unlocked));
 assert.ok(Object.values(ms).every(m=>m.percent>=0&&m.percent<=100));
});
test('every distinct brand gets a sticker, including existing custom brand data',()=>{
 const cups=stickersFor([tag('003'),tag('003'),tag('003',{brand:'库迪'}),tag('003',{brand:'旧品牌'}),tag('004',{brand:'喜茶'})],'003');
 assert.deepEqual(cups.map(c=>c.id),['luckin','cotti','custom']);assert.equal(cups[2].brand,'旧品牌');
 assert.equal(brands.includes('其他'),false);assert.equal(catalog.length,18);
 const luminance=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
 for(const b of catalog){const a=luminance(b.color),f=luminance(b.onAccent);assert.ok((Math.max(a,f)+.05)/(Math.min(a,f)+.05)>=4.5,b.name+' foreground contrast')}

});
test('all nine additional brands have OCR aliases',()=>{
 for(const [printed,brand] of [['COTTI','库迪'],['MANNER','Manner'],['M STAND','MStand'],['Seesaw','Seesaw'],['一点点','一点点'],['李若桃','李若桃'],['茉酸奶','茉酸奶'],['煲珠公','煲珠公'],['牧白手作','牧白手作']]){
  const r=parseOCR([printed,'取餐号 003','饮品：招牌拿铁']);assert.equal(r.brand,brand,printed);assert.equal(r.code,'003');
 }
});
test('native generated model evaluates the same data as the browser',()=>{
 const context={module:{exports:{}}};vm.runInNewContext(readFileSync(new URL('../miniprogram/lib/collection.js',import.meta.url),'utf8'),context);
 const tags=Array.from({length:60},(_,i)=>tag(String(i+1).padStart(3,'0'),{brand:brands[i%brands.length],user_id:'user'+i%3}));
 assert.deepEqual(JSON.parse(JSON.stringify(context.module.exports.evaluateMilestones(tags,'group'))),evaluateMilestones(tags,'group'));
});

test('brand series track only their own distinct codes and recalculate after deletion',()=>{
 const tags=[tag('003'),tag('003'),tag('004'),tag('003',{brand:'库迪'})];
 const ms=byId(evaluateMilestones(tags));
 assert.equal(ms['brand-luckin-1'].unlocked,true);
 assert.equal(ms['brand-luckin-5'].value,2);
 assert.equal(ms['brand-cotti-5'].value,1);
 assert.equal(ms['brand-manner-1'].unlocked,false);
 const brandBadges=Object.values(ms).filter(m=>m.category==='brand');
 assert.equal(brandBadges.length,18*7);
 assert.equal(new Set(brandBadges.map(m=>m.id)).size,126);
 for(const b of catalog){
  const series=brandBadges.filter(m=>m.brandId===b.id);
  assert.deepEqual(series.map(m=>m.n),[1,5,10,30,100,300,999]);
  assert.ok(series.every(m=>m.brand===b.brand&&m.color===b.color));
 }
 const full=Array.from({length:999},(_,i)=>tag(String(i+1).padStart(3,'0')));
 assert.equal(byId(evaluateMilestones(full))['brand-luckin-999'].unlocked,true);
 assert.equal(byId(evaluateMilestones(full.slice(1)))['brand-luckin-999'].unlocked,false);
 assert.equal(byId(evaluateMilestones(tags.filter(t=>t.brand!=='库迪')))['brand-cotti-1'].unlocked,false);
});
