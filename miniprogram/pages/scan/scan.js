const {request,toast}=require('../../lib/api');
const {brands,defaultTheme,themeStyle}=require('../../lib/collection');
const {cloudConsent,authorizeMedia}=require('../../lib/privacy');
const {prepareImage,call}=require('../../lib/image');
Page({
 data:{brands,themeStyle:themeStyle(defaultTheme),albumId:'',busy:false,stage:'',code:'',brand:'',drink:'',date:'',today:'',note:'',localPhoto:'',source:'camera'},
 onLoad(options){const today=new Date(Date.now()+8*3600000).toISOString().slice(0,10);this.setData({themeStyle:themeStyle(wx.getStorageSync('sipnote-theme')||defaultTheme),albumId:options.albumId||'',source:options.source==='album'?'album':'camera',date:today,today})},
 brandChange(e){this.setData({brand:brands[Number(e.detail.value)]})},
 input(e){this.setData({[e.currentTarget.dataset.field]:e.detail.value})},
 dateChange(e){this.setData({date:e.detail.value})},
 async choose(e){
  if(this.data.busy)return;
  const source=e?.currentTarget?.dataset?.source||this.data.source;
  this.setData({source:source==='album'?'album':'camera',busy:true});
  try{
   await cloudConsent();await authorizeMedia();
   const r=await call(wx.chooseMedia,{count:1,mediaType:['image'],sourceType:[this.data.source],sizeType:['compressed'],camera:'back'});
   await this.recognize(r.tempFiles[0].tempFilePath);
  }catch(e){if(!/cancel/.test(e.errMsg||''))toast(e.message||'暂时无法打开相机或相册，请检查权限')}
  finally{this.setData({busy:false})}
 },
 async recognize(path){
  this.photo='';
  this.setData({busy:true,stage:'正在压缩照片',localPhoto:path,code:'',brand:'',drink:''});
  try{
   const {photo,localPath}=await prepareImage(path);
   this.photo=photo;
   this.setData({localPhoto:localPath,stage:'正在识别品牌、号码和饮品'});
   const r=await request('/scan',{photo});
   this.setData({code:r.code,brand:r.brand,drink:r.drink});
   toast(r.code?'识别完成，请核对后收藏':'未识别到明确号码，请手动补充');
  }catch(e){toast(e.message||'识别失败，可手动填写')}
  finally{this.setData({busy:false})}
 },
 async save(){
  if(this.data.busy)return;this.setData({busy:true});
  try{await cloudConsent();this.setData({stage:'正在保存并提交图片检查'});const {albumId,code,brand,drink,date,note}=this.data;const photo=this.photo||'';const result=await request('/tags',{albumId,photo,code,brand,drink,date,note});const failed=(result.pending||[]).some(t=>t.id===result.tagId&&t.moderation==='error');wx.showModal({title:result.awaitingReview?'标签已保存，等待检查':'收藏成功',content:failed?'图片检查暂不可用，请在「我的 → 待检查标签」重试':result.awaitingReview?'照片通过检查后自动入册，可在「我的」查看状态；检查前不计入收藏进度':'又留住一份小欢喜',showCancel:false,success:()=>wx.navigateBack()})}
  catch(e){toast(e.message)}finally{this.setData({busy:false})}
 }
});
