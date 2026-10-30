import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync } from 'node:fs';
import { writeFile, rm, mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { validateTag, parseOCR } from './domain.mjs';
import {catalog,defaultTheme} from '../shared/collection.js';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const dataDir=process.env.SIPNOTE_DATA_DIR || resolve(root,'data'); mkdirSync(dataDir,{recursive:true});
const db = new DatabaseSync(resolve(dataDir,'sipnote.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT NOT NULL,recovery TEXT UNIQUE NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id));
CREATE TABLE IF NOT EXISTS albums(id TEXT PRIMARY KEY,title TEXT NOT NULL,kind TEXT NOT NULL,owner TEXT NOT NULL REFERENCES users(id),invite TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS members(album_id TEXT REFERENCES albums(id),user_id TEXT REFERENCES users(id),PRIMARY KEY(album_id,user_id));
CREATE TABLE IF NOT EXISTS tags(id TEXT PRIMARY KEY,album_id TEXT NOT NULL REFERENCES albums(id),user_id TEXT NOT NULL REFERENCES users(id),code TEXT NOT NULL,brand TEXT NOT NULL,drink TEXT NOT NULL,date TEXT NOT NULL,note TEXT NOT NULL,photo TEXT,created TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS tags_album ON tags(album_id);`);
// Additive migration preserves existing accounts, sessions and collections.
if(!db.prepare('PRAGMA table_info(users)').all().some(c=>c.name==='theme')) db.exec("ALTER TABLE users ADD COLUMN theme TEXT NOT NULL DEFAULT 'manner'");
const id=()=>randomBytes(12).toString('hex');
const hash=x=>createHash('sha256').update(x).digest('hex');
const session=user=>{const token=randomBytes(32).toString('hex');db.prepare('INSERT INTO sessions VALUES(?,?)').run(hash(token),user);return token};
const run=promisify(execFile);
let vite;
if(!process.argv.includes('--production')) vite=await (await import('vite')).createServer({root,server:{middlewareMode:true},appType:'spa'});
function json(res,status,body){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(body));}
async function body(req){let data='',size=0;for await(const chunk of req){size+=chunk.length;if(size>4*1024*1024)throw Object.assign(new Error('图片过大，请选择小于 3 MB 的照片'),{status:413});data+=chunk;}try{return JSON.parse(data||'{}')}catch{throw new Error('请求格式不正确')}}
function access(user,album){if(!db.prepare('SELECT 1 FROM members WHERE album_id=? AND user_id=?').get(album,user))throw Object.assign(new Error('你还没有加入这本收集册'),{status:403});}
function snapshot(user){const u=db.prepare('SELECT id,name,theme FROM users WHERE id=?').get(user);const albums=db.prepare('SELECT a.id,a.title,a.kind,a.owner FROM albums a JOIN members m ON a.id=m.album_id WHERE m.user_id=?').all(user).map(a=>({...a,members:db.prepare('SELECT u.id,u.name FROM users u JOIN members m ON u.id=m.user_id WHERE m.album_id=?').all(a.id),tags:db.prepare('SELECT t.*,u.name AS author FROM tags t JOIN users u ON t.user_id=u.id WHERE album_id=? ORDER BY created DESC').all(a.id)}));return {user:u,albums};}
const limits=new Map();
function rate(req){const key=req.socket.remoteAddress;const now=Date.now();let v=limits.get(key);if(!v||now>v.end){v={count:0,end:now+60000};limits.set(key,v)}if(++v.count>90)throw Object.assign(new Error('操作有点频繁，稍后再试'),{status:429});if(limits.size>10000)for(const[k,v]of limits)if(v.end<now)limits.delete(k);}
const server=http.createServer(async(req,res)=>{try{
const url=new URL(req.url,'http://localhost');
if(!url.pathname.startsWith('/api/')){
if(vite)return vite.middlewares(req,res);
const path=resolve(root,'dist','.'+decodeURIComponent(url.pathname));const base=resolve(root,'dist');
if(path!==base&&!path.startsWith(base+'/'))return json(res,403,{error:'路径不可访问'});
const file=existsSync(path)&&extname(path)?path:resolve(base,'index.html');
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'};
res.writeHead(200,{'Content-Type':mime[extname(file)]||'application/octet-stream'});return res.end(readFileSync(file));}
rate(req);
if(req.method==='GET'&&url.pathname==='/api/health')return json(res,200,{ok:true,ocr:existsSync(resolve(root,'server/recognize'))});
if(req.method==='POST'&&['/api/register','/api/login'].includes(url.pathname)){
const b=await body(req);let user,recovery;
if(url.pathname==='/api/register'){
const name=String(b.name||'').trim();if(!name||name.length>20)throw new Error('昵称需要 1–20 个字');
user=id();recovery=randomBytes(18).toString('hex');const album=id();
db.exec('BEGIN');try{db.prepare('INSERT INTO users(id,name,recovery,theme) VALUES(?,?,?,?)').run(user,name,hash(recovery),catalog.some(t=>t.id===b.theme)?b.theme:defaultTheme);db.prepare('INSERT INTO albums VALUES(?,?,?,?,NULL)').run(album,'我的日常收藏','personal',user);db.prepare('INSERT INTO members VALUES(?,?)').run(album,user);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e;}
}else{const row=db.prepare('SELECT id FROM users WHERE recovery=?').get(hash(String(b.recovery||'').trim()));if(!row)throw new Error('恢复码不正确，请检查后重试');user=row.id;}
return json(res,200,{token:session(user),recovery,...snapshot(user)});}
const token=(req.headers.authorization||'').replace(/^Bearer /,'');const user=db.prepare('SELECT user_id FROM sessions WHERE token=?').get(hash(token))?.user_id;
if(!user)return json(res,401,{error:'请先创建你的收集册或使用恢复码登录'});
if(req.method==='GET'&&url.pathname==='/api/me')return json(res,200,snapshot(user));
const b=await body(req);
if(req.method==='POST'&&url.pathname==='/api/logout'){db.prepare('DELETE FROM sessions WHERE token=?').run(hash(token));return json(res,200,{ok:true});}
if(req.method==='POST'&&url.pathname==='/api/preferences'){if(!catalog.some(t=>t.id===b.theme))throw new Error('请选择有效的品牌主题');db.prepare('UPDATE users SET theme=? WHERE id=?').run(b.theme,user);return json(res,200,snapshot(user));}
if(req.method==='POST'&&url.pathname==='/api/profile'){const name=String(b.name||'').trim();if(!name||name.length>20)throw new Error('昵称需要 1–20 个字');db.prepare('UPDATE users SET name=? WHERE id=?').run(name,user);return json(res,200,snapshot(user));}
if(req.method==='POST'&&url.pathname==='/api/albums'){
const title=String(b.title||'').trim();if(!title||title.length>30)throw new Error('册名需要 1–30 个字');const album=id(),invite=randomBytes(16).toString('hex');
db.exec('BEGIN');try{db.prepare('INSERT INTO albums VALUES(?,?,?,?,?)').run(album,title,'group',user,hash(invite));db.prepare('INSERT INTO members VALUES(?,?)').run(album,user);db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e;}return json(res,200,{...snapshot(user),invite,albumId:album});}
if(req.method==='POST'&&url.pathname==='/api/join'){const album=db.prepare('SELECT id FROM albums WHERE invite=?').get(hash(String(b.invite||'').trim()));if(!album)throw new Error('邀请码无效，请向册主获取新的邀请码');db.prepare('INSERT OR IGNORE INTO members VALUES(?,?)').run(album.id,user);return json(res,200,{...snapshot(user),albumId:album.id});}
if(req.method==='POST'&&url.pathname==='/api/invite'){access(user,b.albumId);const album=db.prepare('SELECT owner,kind FROM albums WHERE id=?').get(b.albumId);if(album.owner!==user||album.kind!=='group')return json(res,403,{error:'只有共同册的创建者可以生成邀请码'});const invite=randomBytes(16).toString('hex');db.prepare('UPDATE albums SET invite=? WHERE id=?').run(hash(invite),b.albumId);return json(res,200,{invite});}
if(req.method==='POST'&&url.pathname==='/api/tags'){
access(user,b.albumId);const t=validateTag(b);let photo=null;
if(b.photo){if(!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(b.photo)||b.photo.length>3000000)throw new Error('图片格式或大小不支持');photo=b.photo;}
const tagId=id();db.prepare('INSERT INTO tags VALUES(?,?,?,?,?,?,?,?,?,?)').run(tagId,b.albumId,user,t.code,t.brand,t.drink,t.date,t.note,photo,new Date().toISOString());return json(res,200,{...snapshot(user),tagId});}
if(req.method==='POST'&&url.pathname==='/api/delete-tag'){const tag=db.prepare('SELECT * FROM tags WHERE id=?').get(b.id);if(!tag||tag.user_id!==user)return json(res,403,{error:'只能删除自己上传的标签'});db.prepare('DELETE FROM tags WHERE id=?').run(b.id);return json(res,200,snapshot(user));}
if(req.method==='POST'&&url.pathname==='/api/scan'){
if(!existsSync(resolve(root,'server/recognize')))return json(res,503,{error:'当前服务器尚未配置图片识别，可以先手动填写'});
const match=String(b.photo||'').match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/);if(!match)throw new Error('请选择 JPG、PNG 或 WebP 图片');
const temp=await mkdtemp(resolve(tmpdir(),'sipnote-'));try{const file=resolve(temp,'label.'+(match[1]==='jpeg'?'jpg':match[1]));await writeFile(file,Buffer.from(match[2],'base64'));const {stdout}=await run(resolve(root,'server/recognize'),[file],{timeout:45000,maxBuffer:1024*1024});return json(res,200,parseOCR(JSON.parse(stdout).lines));}finally{await rm(temp,{recursive:true,force:true});}}
return json(res,404,{error:'接口不存在'});
}catch(e){json(res,e.status||400,{error:e.message||'服务暂时不可用'});}});
server.listen(Number(process.env.PORT||5188),'0.0.0.0',()=>console.log('杯签 Sipnote → http://localhost:'+server.address().port));
