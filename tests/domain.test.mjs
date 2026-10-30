import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeCode,validateTag,parseOCR,progress} from '../server/domain.mjs';
test('codes retain leading zeros and reject out-of-range or prefixed input',()=>{
  assert.equal(normalizeCode('1'),'001'); assert.equal(normalizeCode('088'),'088'); assert.equal(normalizeCode(999),'999');
  for(const code of ['000','1000','A088','12.5','-1','',null])assert.throws(()=>normalizeCode(code));
});
test('dates and required fields are validated',()=>{
  const t={code:'88',brand:'喜茶',drink:'多肉葡萄',date:'2026-10-01'};
  assert.equal(validateTag(t).code,'088');
  for(const date of ['2026-02-30','2026-13-01','2099-01-01','invalid'])assert.throws(()=>validateTag({...t,date}));
  assert.throws(()=>validateTag({...t,brand:''}));assert.throws(()=>validateTag({...t,drink:''}));
});
test('OCR extracts explicit fields and English brand aliases',()=>{
  const r=parseOCR(['HEYTEA 喜茶','取餐码 A088','饮品：多肉葡萄','电话 13812345678']);
  assert.equal(r.brand,'喜茶'); assert.equal(r.code,'088'); assert.equal(r.drink,'多肉葡萄');assert.equal(r.needsReview,true);
});
test('ambiguous OCR and long order IDs never silently choose a code',()=>{
  assert.equal(parseOCR(['取餐码 012','取餐码 088']).code,'');
  assert.equal(parseOCR(['001','002','电话 13812345678']).code,'');
  assert.equal(parseOCR(['订单编号 123456789','取餐码 1234']).code,'');
  assert.equal(parseOCR(['000']).code,'');
  assert.equal(parseOCR(['A999']).code,'999');
});
test('duplicate memories do not inflate milestone progress',()=>{
  assert.deepEqual(progress([{code:'088',brand:'喜茶'},{code:'088',brand:'喜茶'},{code:'001',brand:'古茗'}]),{unique:2,total:3,brands:2,percent:0.2});
});
