/* Small in-memory read cache: 60s TTL + in-flight deduplication. */
const inventoryCache=new Map();
async function cachedInventoryRead(type,{force=false}={}){
 const now=Date.now(),existing=inventoryCache.get(type);
 if(!force&&existing&&existing.data&&now-existing.time<60000)return existing.data;
 if(!force&&existing?.promise)return existing.promise;
 const request=(async()=>{
  const fd=new FormData();fd.append('action','read');fd.append('type',type);fd.append('token',inventorySession?.token||'');
  const response=await fetch(scriptURL,{method:'POST',body:fd});
  if(!response.ok)throw Error('HTTP '+response.status);
  const data=await response.json();
  if(data.status!=='success')throw Error(data.message||'Gagal membaca data');
  if(data.type!==type||data.sheetName!==DEVICE_CONFIG[type].label)throw Error('Respons Google Sheets tidak cocok untuk '+type);
  inventoryCache.set(type,{data,time:Date.now()});return data;
 })();
 inventoryCache.set(type,{...existing,promise:request});
 try{return await request;}catch(error){inventoryCache.delete(type);throw error;}
}
function invalidateInventoryCache(type){if(type)inventoryCache.delete(type);else inventoryCache.clear();}
