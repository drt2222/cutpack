const call=(fn,args)=>new Promise((resolve,reject)=>fn({...args,success:resolve,fail:reject}));
// Keep image bytes out of page data: only the local preview path crosses setData.
async function prepareImage(path,{avatar=false}={}){
 const info=await call(wx.getImageInfo,{src:path});
 const maxEdge=avatar?512:1200,limit=avatar?100000:700000;
 const fs=wx.getFileSystemManager();
 let localPath=path;
 for(const [edge,quality] of [[maxEdge,avatar?75:72],[avatar?320:960,55]]){
  const scale=Math.min(1,edge/Math.max(info.width,info.height));
  const result=await call(wx.compressImage,{src:path,quality,compressedWidth:Math.max(1,Math.round(info.width*scale)),compressedHeight:Math.max(1,Math.round(info.height*scale))});
  localPath=result.tempFilePath;
  // Check size before reading and encoding; oversized attempts never allocate base64.
  const stat=await call(fs.getFileInfo.bind(fs),{filePath:localPath});
  if(Math.ceil(stat.size/3)*4+32>limit)continue;
  const image=await call(fs.readFile.bind(fs),{filePath:localPath,encoding:'base64'});
  // compressImage may retain PNG; identify by the encoded signature, not the suffix.
  const type=image.data.startsWith('/9j/')?'jpeg':image.data.startsWith('iVBORw0KGgo')?'png':'';
  if(!type)throw new Error('请选择 JPG 或 PNG 图片');
  const photo='data:image/'+type+';base64,'+image.data;
  if(photo.length<=limit)return {photo,localPath};
 }
 throw new Error(avatar?'头像过大，请裁剪后重试':'图片压缩后仍过大，请裁剪到标签区域后重试');
}
module.exports={prepareImage,call};
