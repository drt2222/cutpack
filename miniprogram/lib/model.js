const {brands}=require('./collection');
const codes=[1,3,7,12,17,21,26,33,38,42,52,66,68,77,88,96,108,126,138,168,188,208,222,256,288,316,365,388,520,555,666,777,818,888,966,999];
const pad=n=>String(n).padStart(3,'0');
const demo={id:'demo',title:'我的日常收藏',kind:'personal',owner:'demo',members:[{name:'小满'}],tags:codes.map((n,i)=>({id:'d'+n,code:pad(n),brand:brands[i%5],drink:['多肉葡萄','生椰拿铁','伯牙绝弦','豆乳玉麒麟','鸭屎香宝藏茶'][i%5],date:'2026-10-'+String(28-i%24).padStart(2,'0'),note:i%3===0?'给平凡的一天，加一点甜。':'',author:'小满',user_id:'demo'}))};
module.exports={brands,pad,demo};
