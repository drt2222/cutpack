// 正式云端地址；浏览器本地预览仍使用独立的 Node/SQLite 后端。
const BASE_URL = 'https://cutpack.jianhao-agent-bridge.com';
function send(path,data){return new Promise((resolve,reject)=>wx.request({url:BASE_URL+'/api'+path,method:data===undefined?'GET':'POST',data,header:{'content-type':'application/json',Authorization:'Bearer '+(wx.getStorageSync('sipnote-token')||'')},timeout:60000,success:r=>r.statusCode>=200&&r.statusCode<300?resolve(r.data):reject(Object.assign(new Error(r.data.error||'请求失败'),{status:r.statusCode})),fail:()=>reject(new Error('连接失败，请检查服务地址和网络'))}));}
function toast(title){wx.showToast({title,icon:'none',duration:3000})}
function loginCode(){return new Promise((resolve,reject)=>wx.login({timeout:15000,success:r=>r.code?resolve(r.code):reject(new Error('微信登录失败，请重试')),fail:()=>reject(new Error('微信登录暂不可用，请重试'))}));}
async function request(path,data){
 if(['/profile','/albums','/tags','/retry-review','/avatar-upload','/avatar-delete'].includes(path)){
  await require('./privacy').cloudConsent();
  data=Object.assign({},data,{wxCode:await loginCode()});
 }
 return send(path,data);
}
module.exports={request,toast,BASE_URL,loginCode};
