const {request,toast,BASE_URL,loginCode}=require('../../lib/api');
const {brands,pad,demo}=require('../../lib/model');
const {catalog,categories,defaultTheme,getTheme,themeStyle,evaluateMilestones,stickersFor}=require('../../lib/collection');
const {loadSnapshot,saveSnapshot,clearSnapshot}=require('../../lib/cache');
const {prepareImage,call}=require('../../lib/image');
Page({
 data:{catalog,categories,dimension:'all',badgeBrand:'all',badgeBrandIndex:0,badgeBrandOptions:['全部品牌 · 18 个系列'].concat(brands),theme:getTheme(defaultTheme),themeStyle:themeStyle(defaultTheme),page:'album',isDemo:true,user:null,avatarPhoto:'',avatarHint:'点击头像，换一张喜欢的照片',syncHint:'',pending:[],albums:[],album:demo,albumId:'demo',range:0,brand:'全部品牌',brandOptions:['全部品牌'].concat(brands),query:'',view:'numbers',modal:'',busy:false,name:'',recovery:'',savedRecovery:'',invite:'',groupTitle:'我们的快乐水',selected:null,poster:'',ranges:Array.from({length:10},(_,i)=>({value:i,label:pad(i*100+1)+'–'+pad(Math.min(999,(i+1)*100))})),tabs:[{id:'album',label:'收集册',glyph:'▤'},{id:'rewards',label:'里程碑',glyph:'✧'},{id:'together',label:'一起集',glyph:'♧'},{id:'profile',label:'我的',glyph:'☺'}]},
 onLoad(options){this.applyTheme(wx.getStorageSync('sipnote-theme')||defaultTheme);this.pendingInvite=options.invite||'';const cached=loadSnapshot(wx.getStorageSync('sipnote-token'));if(cached){this.apply(cached,true);this.setData({syncHint:'已载入本机缓存，正在同步'})}else this.derive();wx.showShareMenu({menus:['shareAppMessage','shareTimeline']});},
 onShow(){this.refresh();clearInterval(this.poll);this.poll=setInterval(()=>this.refresh(true),60000)},onHide(){clearInterval(this.poll)},onUnload(){clearInterval(this.poll)},onPullDownRefresh(){this.refresh().finally(()=>wx.stopPullDownRefresh())},
 async refresh(silent){
  const token=wx.getStorageSync('sipnote-token');if(!token)return;
  if(this.refreshing)return this.refreshing;
  const revision=this.revision||0;
  this.refreshing=(async()=>{try{
   const s=await request('/me');
   if(token!==wx.getStorageSync('sipnote-token')||revision!==(this.revision||0))return;
   this.apply(s);this.setData({syncHint:''});
   if(this.pendingInvite){this.setData({invite:this.pendingInvite,modal:'join'});this.pendingInvite=''}
  }catch(e){
   if(token!==wx.getStorageSync('sipnote-token'))return;
   if(e.status===401){wx.removeStorageSync('sipnote-token');this.resetAccount();this.setData({modal:'account'})}
   else this.setData({syncHint:'暂未同步，显示本机已有收藏'});
   if(!silent)toast(e.message);
  }finally{this.refreshing=null}})();return this.refreshing;
 },
 apply(s,fromCache=false){
  const signature=JSON.stringify({user:s.user,pending:s.pending,albums:s.albums});
  if(!fromCache)saveSnapshot(wx.getStorageSync('sipnote-token'),s);
  if(signature===this.snapshotSignature){this.loadAvatar();return}
  this.snapshotSignature=signature;this.revision=(this.revision||0)+1;
  this.applyTheme(s.user.theme||defaultTheme);
  const album=s.albums.find(a=>a.id===this.data.albumId)||s.albums[0];
  this.setData({user:s.user,pending:(s.pending||[]).map(t=>Object.assign({},t,{statusLabel:({pending:'检查中',rejected:'未通过，请删除后重新上传',error:'检查失败，可重试',legacy:'旧标签，等待检查',timeout:'检查超时，可重试'})[t.moderation]||'等待检查'})),albums:s.albums,album,albumId:album.id,isDemo:false,avatarHint:({pending:'头像检查中，通过后自动更新',rejected:'头像未通过检查，请换一张',error:'头像检查失败，请重新上传',timeout:'头像检查超时，请重新上传'})[s.user.avatarStatus]||'点击头像，换一张喜欢的照片'});
  this.derive();this.loadAvatar();
 },
 async loadAvatar(){
  const version=this.data.user?.avatarVersion,owner=this.data.user?.id;
  if(!version){this.avatarVersion='';this.setData({avatarPhoto:''});return}
  if(this.avatarVersion===version||this.avatarLoading===version)return;
  this.avatarLoading=version;
  try{const r=await request('/avatar',{});if(this.data.user?.id===owner&&this.data.user?.avatarVersion===r.version){this.avatarVersion=r.version;this.setData({avatarPhoto:r.photo})}}
  catch{}finally{this.avatarLoading=''}
 },
 changeAvatar(){
  if(this.data.isDemo||!this.data.user.wechatLinked){this.setData({modal:'account'});return}
  this.work(async()=>{
   await require('../../lib/privacy').cloudConsent();await require('../../lib/privacy').authorizeMedia();
   let selected;try{selected=await call(wx.chooseMedia,{count:1,mediaType:['image'],sourceType:['album','camera'],sizeType:['compressed']})}catch(e){if(/cancel/.test(e.errMsg||''))return;throw new Error('暂时无法打开相册，请检查权限')}
   const {photo}=await prepareImage(selected.tempFiles[0].tempFilePath,{avatar:true});
   const s=await request('/avatar-upload',{photo});this.apply(s);
   toast(s.user.avatarStatus==='error'?'头像检查失败，请重新上传':'头像已上传，通过检查后自动更新');
  });
 },
 derive(){const a=this.data.album,tags=a.tags;const unique=new Set(tags.map(t=>t.code)).size;const filtered=tags.filter(t=>(this.data.brand==='全部品牌'||t.brand===this.data.brand)&&(!this.data.query||t.code.includes(this.data.query)||t.drink.includes(this.data.query)));const found=new Set(filtered.map(t=>t.code));if(this.statsTags!==tags){this.statsTags=tags;this.cachedMilestones=evaluateMilestones(tags,a.kind)}const ms=this.cachedMilestones;const byCode=new Map();for(const t of filtered){if(!byCode.has(t.code))byCode.set(t.code,[]);byCode.get(t.code).push(t)}const next=ms.find(m=>!m.unlocked)||ms[ms.length-1];const numbers=Array.from({length:this.data.range===9?99:100},(_,i)=>{const code=pad(this.data.range*100+i+1);const cups=stickersFor(byCode.get(code)||[],code);return {code,cups:cups.slice(0,2),more:Math.max(0,cups.length-2),collected:found.has(code),special:['001','088','520','999'].includes(code)}}).filter(n=>!this.data.query||n.code.includes(this.data.query)||found.has(n.code));this.setData({unique,total:tags.length,brandCount:new Set(tags.map(t=>t.brand)).size,percent:(unique/999*100).toFixed(1),visibleMilestones:this.data.page==='rewards'?ms.filter(m=>(this.data.dimension==='all'||m.category===this.data.dimension)&&(this.data.dimension!=='brand'||this.data.badgeBrand==='all'||m.brandId===this.data.badgeBrand)):[],milestoneTotal:ms.length,unlocked:ms.filter(m=>m.unlocked).length,next,remaining:Math.max(0,next.n-next.count),numbers,filtered,recent:tags.slice(0,4),groups:this.data.albums.filter(a=>a.kind==='group').map(a=>({id:a.id,title:a.title,owner:a.owner,count:new Set(a.tags.map(t=>t.code)).size,memberNames:a.members.map(m=>m.name).join('、')})),albumNames:this.data.albums.map(a=>a.title)})},
 applyTheme(id){const theme=getTheme(id);this.setData({theme,themeStyle:themeStyle(theme.id)});wx.setStorageSync('sipnote-theme',theme.id)},
 chooseTheme(e){const id=e.currentTarget.dataset.id;this.work(async()=>{if(!this.data.isDemo)this.apply(await request('/preferences',{theme:id}));this.applyTheme(id);toast('已换上'+getTheme(id).name)})},
 filterBadgeBrand(e){const i=Number(e.detail.value);this.setData({badgeBrandIndex:i,badgeBrand:i?catalog[i-1].id:'all'});this.derive()},
 filterDimension(e){this.setData({dimension:e.currentTarget.dataset.id});this.derive()},
 tab(e){this.setData({page:e.currentTarget.dataset.id});this.derive();wx.pageScrollTo({scrollTop:0,duration:0})},
 open(e){this.setData({modal:e.currentTarget.dataset.modal||'account'})},close(){if(!this.data.busy){this.setData({modal:'',savedRecovery:''});if(this.pendingInvite&&!this.data.isDemo){this.setData({invite:this.pendingInvite,modal:'join'});this.pendingInvite=''}}},noop(){},
 input(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value})},
 switchRange(e){this.setData({range:Number(e.currentTarget.dataset.value)});this.derive()},switchView(e){this.setData({view:e.currentTarget.dataset.value});this.derive()},
 filterBrand(e){this.setData({brand:this.data.brandOptions[Number(e.detail.value)]});this.derive()},search(e){this.setData({query:e.detail.value});this.derive()},
 chooseAlbum(e){const album=this.data.albums[Number(e.detail.value)];this.setData({album,albumId:album.id});this.derive()},
 async work(fn){if(this.data.busy)return;this.setData({busy:true});try{await fn()}catch(e){toast(e.message)}finally{this.setData({busy:false})}},
 createAccount(){this.work(async()=>{await require('../../lib/privacy').cloudConsent();const s=await request('/wechat-login',{code:await loginCode(),name:this.data.name,theme:this.data.theme.id});wx.setStorageSync('sipnote-token',s.token);this.apply(s);this.setData({savedRecovery:s.recovery||'',modal:s.recovery?'recovery':''});toast('微信登录成功')})},
 login(){this.work(async()=>{await require('../../lib/privacy').cloudConsent();const s=await request('/wechat-login',{code:await loginCode(),recovery:this.data.recovery});wx.setStorageSync('sipnote-token',s.token);this.apply(s);this.setData({modal:'',recovery:''});if(this.pendingInvite){this.setData({invite:this.pendingInvite,modal:'join'});this.pendingInvite=''}toast('收藏已恢复')})},
 copyRecovery(){wx.setClipboardData({data:this.data.savedRecovery,success:()=>toast('已复制，请保存在安全的位置')})},
 scan(e){if(this.data.isDemo||!this.data.user.wechatLinked){this.setData({modal:'account'});return}wx.navigateTo({url:'/pages/scan/scan?albumId='+encodeURIComponent(this.data.albumId)+'&source='+(e?.currentTarget?.dataset?.source==='album'?'album':'camera')})},
 numberTap(e){const t=this.data.filtered.find(t=>t.code===e.currentTarget.dataset.code);if(t)this.showDetail(t);else toast(e.currentTarget.dataset.code+' 还在等你，遇见了再慢慢集')},
 detail(e){const t=this.data.album.tags.find(t=>t.id===e.currentTarget.dataset.id);if(t)this.showDetail(t)},
 async showDetail(t){this.setData({selected:t,selectedPhoto:typeof t.photo==='string'?t.photo:'',photoLoading:t.photo===true,sameCode:this.data.album.tags.filter(x=>x.code===t.code),modal:'detail'});if(t.photo!==true)return;try{const r=await request('/photo',{id:t.id});if(this.data.selected?.id===t.id)this.setData({selectedPhoto:r.photo})}catch(e){toast(e.message)}finally{if(this.data.selected?.id===t.id)this.setData({photoLoading:false})}},
 removeTag(){wx.showModal({title:'删除这枚标签？',content:'删除无法撤销，收藏进度会按剩余标签重新计算',confirmText:'确认删除',success:r=>{if(r.confirm)this.work(async()=>{this.apply(await request('/delete-tag',{id:this.data.selected.id}));this.setData({modal:''});toast('标签已删除')})}})},
 newGroup(){this.setData({modal:this.data.isDemo?'account':'group'})},joinPrompt(){this.setData({modal:this.data.isDemo?'account':'join',invite:''})},
 createGroup(){this.work(async()=>{const s=await request('/albums',{title:this.data.groupTitle});this.setData({albumId:s.albumId});this.apply(s);this.setData({invite:s.invite,modal:'invite'})})},
 join(){this.work(async()=>{const s=await request('/join',{invite:this.data.invite});this.setData({albumId:s.albumId});this.apply(s);this.setData({modal:'',page:'album'});toast('已加入共同收集册')})},
 openGroup(e){const a=this.data.albums.find(a=>a.id===e.currentTarget.dataset.id);this.setData({albumId:a.id,album:a,page:'album'});this.derive()},
 inviteGroup(e){this.work(async()=>{const r=await request('/invite',{albumId:e.currentTarget.dataset.id});this.setData({invite:r.invite,modal:'invite'})})},copyInvite(){wx.setClipboardData({data:this.data.invite})},
 editName(){if(this.data.isDemo){this.setData({modal:'account'});return}this.setData({name:this.data.user.name,modal:'name'})},saveName(){this.work(async()=>{this.apply(await request('/profile',{name:this.data.name}));this.setData({modal:''})})},
 logout(){wx.showModal({title:'退出当前账户',content:'换设备后使用同一个微信登录即可恢复收藏；尚未关联微信的旧账户请先保存恢复码',success:r=>{if(r.confirm)this.work(async()=>{await request('/logout',{});wx.removeStorageSync('sipnote-token');this.resetAccount()})}})},
 resetAccount(){clearSnapshot();this.revision=(this.revision||0)+1;this.snapshotSignature='';this.avatarVersion='';this.setData({avatarPhoto:'',avatarHint:'点击头像，换一张喜欢的照片',syncHint:'',user:null,pending:[],albums:[],album:demo,albumId:'demo',isDemo:true,selected:null,selectedPhoto:'',modal:'',recovery:'',invite:'',savedRecovery:''});this.derive()},
 retryReview(e){this.work(async()=>{this.apply(await request('/retry-review',{id:e.currentTarget.dataset.id}));toast('已更新检查状态')})},
 deletePending(e){const id=e.currentTarget.dataset.id;wx.showModal({title:'删除这枚待检查标签？',content:'删除后无法恢复',success:r=>{if(r.confirm)this.work(async()=>{this.apply(await request('/delete-tag',{id}));toast('已删除')})}})},
 deleteAccount(){this.setData({modal:'deleteAccount',recovery:''})},
 confirmDeleteAccount(){wx.showModal({title:'永久注销账户？',content:'将删除你的全部标签、照片及你创建的共同册，包括这些共同册中朋友的收藏；删除后恢复码也会失效，请先导出收藏清单，并自行保留照片；清单不含照片',confirmText:'永久注销',confirmColor:'#b34c41',success:r=>{if(r.confirm)this.work(async()=>{await request('/delete-account',this.data.user.wechatLinked?{wxCode:await loginCode()}:{recovery:this.data.recovery});wx.removeStorageSync('sipnote-token');this.resetAccount();toast('账户和收藏已删除')})}})},
 exportData(){if(this.data.isDemo){this.setData({modal:'account'});return}this.work(async()=>{const s=await request('/me');const path=wx.env.USER_DATA_PATH+'/sipnote-backup.json';await new Promise((resolve,reject)=>wx.getFileSystemManager().writeFile({filePath:path,data:JSON.stringify(s,null,2),encoding:'utf8',success:resolve,fail:reject}));wx.shareFileMessage({filePath:path,fileName:'杯签收集册-收藏清单.json',fail:()=>toast('清单已生成，未发送成功，可重试导出')})})},
 share(){this.setData({modal:'share',poster:''});wx.nextTick(()=>{this.createSelectorQuery().select('#posterCanvas').fields({node:true,size:true}).exec(res=>{if(!res[0])return toast('海报画布暂未就绪，请重试');const canvas=res[0].node;canvas.width=750;canvas.height=1000;const c=canvas.getContext('2d');c.fillStyle=this.data.theme.wash;c.fillRect(0,0,750,1000);c.fillStyle=this.data.theme.soft;c.beginPath();c.arc(650,120,190,0,Math.PI*2);c.fill();c.fillStyle=this.data.theme.ink;c.font='20px sans-serif';c.fillText('C U T P A C K  /  杯签收集册',55,72);c.font='bold 48px sans-serif';c.fillText('把小欢喜，',55,180);c.fillText('一杯杯收藏',55,245);c.fillStyle='#fffdf5';c.fillRect(55,300,640,470);c.fillStyle=this.data.theme.ink;c.font='bold 118px sans-serif';c.fillText(String(this.data.unique).padStart(3,'0'),100,470);c.font='23px sans-serif';c.fillText('个不同号码 / 999',110,520);c.fillStyle=this.data.theme.soft;c.fillRect(110,555,530,8);c.fillStyle=this.data.theme.color;c.fillRect(110,555,530*this.data.unique/999,8);c.font='20px sans-serif';c.fillText(this.data.total+' 枚标签   ·   '+this.data.brandCount+' 个品牌',110,615);c.font='19px monospace';Array.from(new Set(this.data.album.tags.map(t=>t.code))).slice(0,16).forEach((code,i)=>{c.fillStyle=this.data.theme.soft;c.fillRect(108+i%8*67,655+Math.floor(i/8)*40,56,30);c.fillStyle=this.data.theme.ink;c.fillText(code,118+i%8*67,678+Math.floor(i/8)*40)});c.font='21px sans-serif';c.fillText('不必赶进度，日常自有惊喜',55,865);c.font='17px sans-serif';c.fillStyle='#a1ab93';c.fillText(this.data.isDemo?'示例数据 · 仅供预览':'每一杯，皆是日常',55,940);wx.canvasToTempFilePath({canvas,fileType:'png',success:r=>this.setData({poster:r.tempFilePath}),fail:()=>toast('海报生成失败，请重试')},this)})})},
 async savePoster(){if(!this.data.poster)return;try{await require('../../lib/privacy').authorizeMedia()}catch(e){toast(e.message);return}wx.saveImageToPhotosAlbum({filePath:this.data.poster,success:()=>toast('海报已保存，可去朋友圈或小红书发布'),fail:r=>{if(/auth deny|authorize|auth denied/.test(r.errMsg))wx.showModal({title:'允许保存到相册',content:'请在设置中允许保存图片，再试一次',confirmText:'去设置',success:r=>{if(r.confirm)wx.openSetting({})}});else toast('未保存图片，请重试或取消后再操作')}})},
 onShareAppMessage(e){const invite=e&&e.target&&e.target.dataset.purpose==='invite'?this.data.invite:'';return {title:invite?'来杯签收集册，和我一起收集日常的小欢喜':'杯签收集册 · 每一杯，皆是日常',path:'/pages/index/index'+(invite?'?invite='+encodeURIComponent(invite):''),...(this.data.poster&&!invite?{imageUrl:this.data.poster}:{})}},onShareTimeline(){return {title:'杯签收集册 · 把每一杯小欢喜收藏起来',query:'',...(this.data.poster?{imageUrl:this.data.poster}:{})}}
})
