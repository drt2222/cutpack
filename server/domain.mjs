export {brands as BRANDS} from '../shared/collection.js';
export function normalizeCode(input) {
  const value = String(input ?? '').trim();
  if (!/^\d{1,3}$/.test(value) || Number(value) < 1 || Number(value) > 999) throw new Error('请输入 001–999 之间的取餐码');
  return value.padStart(3, '0');
}
export function validateTag(input) {
  const code = normalizeCode(input.code);
  const brand = String(input.brand ?? '').trim();
  const drink = String(input.drink ?? '').trim();
  if (!brand || brand.length > 30) throw new Error('请填写品牌（最多 30 字）');
  if (!drink || drink.length > 60) throw new Error('请填写饮品名称（最多 60 字）');
  const date = String(input.date ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) || new Date(date).toISOString().slice(0,10)!==date || date > new Date(Date.now()+8*3600000).toISOString().slice(0,10)) throw new Error('请选择有效的收集日期（不能晚于今天）');
  const note = String(input.note ?? '').trim().slice(0,200);
  return {code,brand,drink,date,note};
}
export function parseOCR(lines) {
  const text=lines.join('\n');
  const aliases = [['喜茶',/喜茶|HEYTEA/i],['瑞幸咖啡',/瑞幸|luckin/i],['霸王茶姬',/霸王茶姬|CHAGEE/i],['茶百道',/茶百道|CHABAIDAO/i],['奈雪的茶',/奈雪|NAYUKI/i],['古茗',/古茗|GOODME/i],['蜜雪冰城',/蜜雪|MIXUE/i],['星巴克',/星巴克|STARBUCKS/i],['沪上阿姨',/沪上阿姨/],['库迪',/库迪|COTTI/i],['Manner',/MANNER/i],['MStand',/M\s*STAND/i],['Seesaw',/SEESAW/i],['一点点',/一点点|1點點|1点点/],['李若桃',/李若桃/],['茉酸奶',/茉酸奶|MOM[’']?S\s*YOGURT/i],['煲珠公',/煲珠公/],['牧白手作',/牧白手作|牧白/]];
  const brand=aliases.find(([,r])=>r.test(text))?.[0] || '';
  const marked=[...text.matchAll(/(?:取餐(?:码|号)|取单号|叫号|取茶号|取杯号|订单尾号)[\s:：#]*[A-Za-z]?(\d{1,3})(?!\d)/g)].map(m=>m[1].padStart(3,'0'));
  const candidates=[...new Set(marked)];
  const standalone=lines.filter(x=>/^\s*[A-Za-z]?\d{3}\s*$/.test(x));
  const raw=candidates.length ? (candidates.length===1?candidates[0]:'') : (standalone.length===1 ? standalone[0].replace(/\D/g,'') : '');
  const code=raw && Number(raw)>0 ? raw.padStart(3,'0') : '';
  const drinkLine=lines.find(x=>/(?:饮品|品名|商品名称)[：:]/.test(x));
  const drink=drinkLine ? drinkLine.replace(/^.*?(?:饮品|品名|商品名称)[：:]\s*/,'').trim() : lines.find(x=>x!==brand && !/取餐|电话|订单|门店|地址|小计|合计|备注/.test(x) && /拿铁|美式|伯牙绝弦|多肉葡萄|奶茶|柠檬茶|果茶|芝芝|轻乳茶|茉莉|观音|抹茶|生椰|乌龙/.test(x)) || '';
  return {brand,code,drink:drink.slice(0,60),lines,needsReview:true};
}
export function progress(tags) {
  const unique = new Set(tags.map(t=>t.code)).size;
  return {unique,total:tags.length,brands:new Set(tags.map(t=>t.brand)).size,percent:Math.round(unique/999*1000)/10};
}
