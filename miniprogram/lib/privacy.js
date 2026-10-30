const CONSENT_VERSION='cutpack-cloud-20261030-v3';
function cloudConsent(){
 if(wx.getStorageSync(CONSENT_VERSION))return Promise.resolve();
 return new Promise((resolve,reject)=>wx.showModal({title:'云端收藏与照片识别',content:'微信 OpenID 用于账户关联与换设备登录，昵称、自选头像、收藏文字和压缩照片会保存在 Cloudflare 云服务，照片识别由 Cloudflare Workers AI 处理，数据可能在境外处理\n昵称、册名、标签文字、自选头像和收藏照片将交由微信检查内容安全，照片通过后才会展示\n上传前请遮挡姓名、电话和地址\n头像仅自己可见，用于展示个人形象并跨设备同步；个人册仅自己可见，共同册成员可看本册照片；可在「我的」删除标签或注销账户\n拒绝后仍可浏览示例',confirmText:'同意继续',cancelText:'暂不同意',success:r=>{if(r.confirm){wx.setStorageSync(CONSENT_VERSION,true);resolve()}else reject(new Error('未同意云端处理，照片不会上传'))},fail:()=>reject(new Error('暂时无法显示隐私说明'))}));
}
function authorizeMedia(){return new Promise((resolve,reject)=>{if(!wx.requirePrivacyAuthorize)return resolve();wx.requirePrivacyAuthorize({success:resolve,fail:()=>reject(new Error('请先同意小程序隐私保护指引'))})})}
module.exports={cloudConsent,authorizeMedia};
