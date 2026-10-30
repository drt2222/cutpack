// Generated from shared/collection.js by npm run assets.
// Canonical catalogue and collection rules. Run npm run assets after editing.
const catalog = [
 ['heytea','喜茶','喜茶黑','#000000','HEYTEA'],
 ['luckin','瑞幸咖啡','瑞幸蓝','#0A2DB8','luckin'],
 ['chagee','霸王茶姬','霸王茶姬蓝','#011E41','CHAGEE'],
 ['chabaidao','茶百道','茶百道蓝','#0A4CDE','茶百道'],
 ['nayuki','奈雪的茶','奈雪绿','#A7D400','奈雪'],
 ['goodme','古茗','古茗金','#C1AF88','古茗'],
 ['mixue','蜜雪冰城','蜜雪红','#E60012','蜜雪'],
 ['starbucks','星巴克','星巴克绿','#00754A','STARBUCKS'],
 ['auntie','沪上阿姨','沪上阿姨棕','#3F2021','沪上阿姨'],
 ['cotti','库迪','库迪红','#9D2235','COTTI'],
 ['manner','Manner','Manner黑','#000000','MANNER'],
 ['mstand','MStand','MStand黑','#000000','M STAND'],
 ['seesaw','Seesaw','Seesaw黄','#FFDD00','Seesaw'],
 ['yidiandian','一点点','一点点绿','#006837','1點點'],
 ['liruotao','李若桃','李若桃粉','#AC6380','李若桃'],
 ['moms','茉酸奶','茉酸奶绿','#6B7E45','茉酸奶'],
 ['baozhugong','煲珠公','煲珠公红','#AE4F42','煲珠公'],
 ['mubai','牧白手作','牧白奶茶棕','#98765D','牧白手作']
].map(([id,brand,name,color,wordmark])=>({id,brand,name,color,wordmark,soft:mix(color,.9),wash:mix(color,.96),ink:mix(color,.65,'#292429'),onAccent:contrastText(color)}));
function contrastText(hex){const rgb=[1,3,5].map(i=>{const v=parseInt(hex.slice(i,i+2),16)/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?'#000000':'#FFFFFF'}
function mix(hex,amount,base='#FFFFFF'){const rgb=[1,3,5].map(i=>Math.round(parseInt(hex.slice(i,i+2),16)*(1-amount)+parseInt(base.slice(i,i+2),16)*amount));return '#'+rgb.map(x=>x.toString(16).padStart(2,'0')).join('')}
const brands=catalog.map(b=>b.brand);
const defaultTheme='manner';
function getTheme(id){return catalog.find(b=>b.id===id)||catalog.find(b=>b.id===defaultTheme)}
function themeStyle(id){const t=getTheme(id);return `--accent:${t.color};--on-accent:${t.onAccent};--sage:${t.color};--soft:${t.soft};--wash:${t.wash};--ink:${t.ink};`}
function brandInfo(brand){return catalog.find(b=>b.brand===brand)||{id:'custom',brand,name:brand,color:'#8B748B',wordmark:brand,soft:'#F1ECF1',wash:'#FAF7FA',ink:'#5E485E'}}
function stickersFor(tags,code){const names=[...new Set(tags.filter(t=>t.code===code).map(t=>t.brand))];return names.map(b=>brandInfo(b))}
const categories=[{id:'all',name:'全部徽章',glyph:'✦'},{id:'numbers',name:'号码收藏',glyph:'▤'},{id:'explore',name:'品牌探索',glyph:'✿'},{id:'brand',name:'品牌专属',glyph:'♜'},{id:'loyal',name:'一见钟情',glyph:'♡'},{id:'days',name:'日常足迹',glyph:'☀'},{id:'special',name:'趣味号码',glyph:'☆'},{id:'memories',name:'回忆手帐',glyph:'✎'},{id:'together',name:'好友共集',glyph:'☺'}];
const definition=(id,category,n,name,desc,metric,unit,icon,glyph)=>({id,category,n,name,desc,metric,unit,icon,glyph,brandId:'',brand:'',color:'',soft:'',tier:0});
const milestones=[
 ...[1,10,50,100,200,300,500,999].map((n,i)=>definition('number-'+n,'numbers',n,['第一口欢喜','小小收藏家','半百小确幸','百分甜蜜','双倍心动','日常珍藏家','半千繁星','圆满收藏'][i],`收藏 ${n} 个不同号码`,'numbers','个号码',['sprout','cup','medal','star','heart','book','star','crown'][i],'✦')),
 ...[3,6,12,18].map((n,i)=>definition('explore-'+n,'explore',n,['三色下午茶','六味漫游','风味地图','品牌环游记'][i],`收藏 ${n} 个不同品牌`,'brands','个品牌','sprout','✿')),
 ...[5,20,50].map((n,i)=>definition('loyal-'+n,'loyal',n,['心有所属','偏爱日记','长情收藏家'][i],`同一品牌集齐 ${n} 个不同号码`,'loyal','个号码','heart','♡')),
 ...[3,10,30].map((n,i)=>definition('days-'+n,'days',n,['三日小记','十日好心情','三十页日常'][i],`在 ${n} 个不同日期留下收藏，不必连续`,'days','天','book','☀')),
 definition('palindrome','special',5,'回文小魔法','集齐 5 个回文号码，如 121、232','palindrome','个号码','star','☆'),
 definition('triple','special',3,'叠叠乐','集齐 3 个三叠号码，如 111、222','triple','个号码','star','✧'),
 definition('love','special',1,'一杯告白','收藏一枚 520 号标签','love','枚','heart','♡'),
 definition('forever','special',1,'久久的欢喜','收藏一枚 999 号标签','forever','枚','crown','♛'),
 definition('notes','memories',5,'写给日常的信','为 5 枚标签写下心情','notes','篇','book','✎'),
 definition('photos','memories',10,'口袋照相馆','收藏 10 枚带照片的标签','photos','张','camera','◎'),
 definition('drinks','memories',10,'风味调色盘','收藏 10 款饮品，同品牌同饮品只算一次','drinks','款','cup','♧'),
 ...[2,3,5].map((n,i)=>definition('together-'+n,'together',n,['双人快乐水','三人小分队','甜蜜朋友圈'][i],`共同册中 ${n} 位朋友各自留下标签`,'contributors','位','users','☺')),
 ...catalog.flatMap(b=>[1,5,10,30,100,300,999].map((n,i)=>({
  ...definition(`brand-${b.id}-${n}`,'brand',n,`${b.brand} · ${['初次心动','渐渐熟悉','十分快乐','常驻日常','百分偏爱','挚爱珍藏','全号典藏'][i]}`,`收藏 ${b.brand} 的 ${n} 个不同号码`,'brandCodes','个号码','cup','♡'),
  brandId:b.id,brand:b.brand,color:b.color,soft:b.soft,tier:i+1
 })))
];
function evaluateMilestones(tags,kind='personal'){
 const codes=new Set(tags.map(t=>t.code)),byBrand=new Map();
 for(const t of tags){if(!byBrand.has(t.brand))byBrand.set(t.brand,new Set());byBrand.get(t.brand).add(t.code)}
 const metrics={numbers:codes.size,brands:byBrand.size,loyal:Math.max(0,...[...byBrand.values()].map(x=>x.size)),days:new Set(tags.map(t=>t.date)).size,palindrome:[...codes].filter(c=>c.length===3&&c[0]===c[2]).length,triple:[...codes].filter(c=>/^([1-9])\1\1$/.test(c)).length,love:codes.has('520')?1:0,forever:codes.has('999')?1:0,notes:tags.filter(t=>t.note?.trim()).length,photos:tags.filter(t=>t.photo).length,drinks:new Set(tags.map(t=>t.brand+'\0'+t.drink.trim())).size,contributors:kind==='group'?new Set(tags.map(t=>t.user_id).filter(Boolean)).size:0};
 return milestones.map(m=>{const value=m.category==='brand'?(byBrand.get(m.brand)?.size||0):metrics[m.metric];return {...m,value,count:Math.min(value,m.n),percent:Math.min(100,value/m.n*100),unlocked:value>=m.n}});
}

module.exports={catalog,brands,defaultTheme,getTheme,themeStyle,brandInfo,stickersFor,categories,milestones,evaluateMilestones};
