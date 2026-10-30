const KEY='cutpack-snapshot-v1',TTL=60*60*1000;
function loadSnapshot(token){
 try{const c=wx.getStorageSync(KEY);return token&&c&&c.session===token&&Date.now()-c.at<TTL&&c.at<=Date.now()?c.snapshot:null}catch{return null}
}
function saveSnapshot(token,snapshot){
 if(!token||!snapshot?.user||!Array.isArray(snapshot.albums))return;
 // Do not persist login responses (recovery code/token) or original photos.
 const clean={user:snapshot.user,pending:snapshot.pending||[],albums:snapshot.albums};
 try{wx.setStorageSync(KEY,{session:token,at:Date.now(),snapshot:clean})}catch{}
}
function clearSnapshot(){wx.removeStorageSync(KEY)}
module.exports={loadSnapshot,saveSnapshot,clearSnapshot};
