import {createDecipheriv, timingSafeEqual} from 'node:crypto';

export const APP_ID = 'wx7fb2e20afed0b87e';
const encoder = new TextEncoder();
export const digest = async (value, algorithm='SHA-256') => Array.from(new Uint8Array(await crypto.subtle.digest(algorithm, encoder.encode(value))), b=>b.toString(16).padStart(2,'0')).join('');
const fail = (message,status=503) => {throw Object.assign(new Error(message),{status})};
const tokenCache = new Map();

async function call(env,url,init={}) {
  const unavailable = code => {throw Object.assign(new Error('微信服务暂不可用，请稍后再试'),{status:503,code})};
  let response;
  try {
    response = await (env.WECHAT_FETCH || fetch)(url,{...init,signal:AbortSignal.timeout(15000),redirect:'manual'});
  } catch { unavailable('WX_UPSTREAM_NETWORK'); }
  if (!response.ok) unavailable('WX_UPSTREAM_HTTP_'+response.status);
  try { return await response.json(); }
  catch { unavailable('WX_UPSTREAM_JSON'); }
}
function configured(env) {
  if (!env.WECHAT_APP_SECRET) fail('微信登录尚未配置，请稍后再试');
}
export async function exchangeCode(env,code) {
  configured(env);
  if (typeof code!=='string'||!code||code.length>256) fail('请重新点击微信登录',400);
  const query = new URLSearchParams({appid:APP_ID,secret:env.WECHAT_APP_SECRET,js_code:code,grant_type:'authorization_code'});
  const result = await call(env,'https://api.weixin.qq.com/sns/jscode2session?'+query);
  if (result.errcode || typeof result.openid!=='string' || !result.openid) fail('微信登录凭证已失效，请重新登录',401);
  // Never persist or return the WeChat session key or unionid.
  return result.openid;
}
async function accessToken(env) {
  configured(env);
  const key = await digest(env.WECHAT_APP_SECRET);
  const cached = tokenCache.get(key);
  if(cached?.expires>Date.now()) return cached.token;
  const r = await call(env,'https://api.weixin.qq.com/cgi-bin/stable_token',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({grant_type:'client_credential',appid:APP_ID,secret:env.WECHAT_APP_SECRET,force_refresh:false})
  });
  if(r.errcode || !r.access_token || !Number.isFinite(r.expires_in)) fail('内容检查服务尚未就绪，请稍后再试');
  tokenCache.set(key,{token:r.access_token,expires:Date.now()+Math.max(0,r.expires_in-120)*1000});
  return r.access_token;
}
async function securityCall(env,path,data) {
  const token = await accessToken(env);
  const r = await call(env,'https://api.weixin.qq.com/wxa/'+path+'?access_token='+encodeURIComponent(token),{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)
  });
  if(r.errcode!==0) {
    if([40001,40014,42001].includes(r.errcode)) tokenCache.delete(await digest(env.WECHAT_APP_SECRET));
    if(r.errcode===61010) fail('请重新进入小程序后再提交',403);
    fail('内容检查暂不可用，本次内容尚未公开，请稍后重试');
  }
  return r;
}
export async function checkText(env,openid,content,scene=4) {
  const r=await securityCall(env,'msg_sec_check',{openid,content,scene,version:2});
  if(r.result?.suggest!=='pass') fail('这段内容暂未通过检查，请修改后重试',422);
}
export async function checkImage(env,openid,url) {
  if(!env.WECHAT_CALLBACK_TOKEN || !env.WECHAT_ENCODING_AES_KEY) fail('图片检查服务尚未配置，请稍后重试');
  const r=await securityCall(env,'media_check_async',{openid,media_url:url,media_type:2,scene:4,version:2});
  if(typeof r.trace_id!=='string'||!r.trace_id) fail('图片检查未返回任务编号，请稍后重试');
  return r.trace_id;
}
const same = (a,b) => typeof a==='string'&&typeof b==='string'&&Buffer.byteLength(a)===Buffer.byteLength(b)&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export async function verifyCallback(request,env,payload) {
  const q=new URL(request.url).searchParams;
  if(!env.WECHAT_CALLBACK_TOKEN) fail('回调尚未配置');
  const timestamp=q.get('timestamp'),nonce=q.get('nonce');
  if(!timestamp||!nonce||Math.abs(Date.now()/1000-Number(timestamp))>600||!Number.isFinite(Number(timestamp))) fail('无效回调',403);
  const parts=[env.WECHAT_CALLBACK_TOKEN,timestamp,nonce];
  if(request.method==='GET') {
    if(!same(await digest(parts.sort().join(''),'SHA-1'),q.get('signature'))) fail('无效回调',403);
    return q.get('echostr')||'';
  }
  // Require encrypted JSON callbacks: the signature binds the encrypted body.
  if(!env.WECHAT_ENCODING_AES_KEY||q.get('encrypt_type')!=='aes'||typeof payload?.Encrypt!=='string') fail('需要加密消息',403);
  if(!same(await digest([...parts,payload.Encrypt].sort().join(''),'SHA-1'),q.get('msg_signature'))) fail('无效回调',403);
  try {
    const key=Buffer.from(env.WECHAT_ENCODING_AES_KEY+'=','base64');
    if(key.length!==32) throw new Error();
    const decipher=createDecipheriv('aes-256-cbc',key,key.subarray(0,16));
    decipher.setAutoPadding(false);
    let raw=Buffer.concat([decipher.update(Buffer.from(payload.Encrypt,'base64')),decipher.final()]);
    const padding=raw[raw.length-1];
    if(padding<1||padding>32||!raw.subarray(-padding).every(b=>b===padding)) throw new Error();
    raw=raw.subarray(0,-padding);
    if(raw.length<20) throw new Error();
    const length=raw.readUInt32BE(16);
    if(length>raw.length-20||raw.subarray(20+length).toString()!==APP_ID) throw new Error();
    return JSON.parse(raw.subarray(20,20+length).toString());
  } catch { fail('无效回调',403); }
}
