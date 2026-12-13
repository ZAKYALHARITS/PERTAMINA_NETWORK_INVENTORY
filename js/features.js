/* Admin feature pages. Backend verifies role on every request. */
(function(){
 const el=id=>document.getElementById(id);
 const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
 async function request(action,values={}){
  if(inventorySession?.role!=='ADMIN')throw Error('Hanya Admin.');
  const fd=new FormData();fd.append('action',action);fd.append('token',inventorySession.token);Object.entries(values).forEach(([k,v])=>fd.append(k,v));
  const res=await fetch(scriptURL,{method:'POST',body:fd});if(!res.ok)throw Error('HTTP '+res.status);
  const data=await res.json();if(data.status!=='success')throw Error(data.message||'Permintaan gagal');return data;
 }
 async function loadWarehouse(){try{const d=await request('warehouse_list');el('warehouse-status').textContent=d.rows.length+' catatan gudang';el('warehouse-list').innerHTML=d.rows.map(x=>`<div class="feature-row"><div><strong>${safe(x.type)} • Baris ${safe(x.row_number)}</strong><small>${safe(x.gudang)} / ${safe(x.rak)} • ${safe(x.tanggal)}</small></div><span>${safe(x.status)}</span></div>`).join('')||'<p>Belum ada data gudang.</p>';}catch(e){el('warehouse-status').textContent=e.message;}}
 async function loadMonthlyAnalytics(){try{const d=await request('warehouse_list'),counts={};d.rows.forEach(x=>{const key=String(x.tanggal||'').slice(0,7);if(/^\d{4}-\d{2}$/.test(key))counts[key]=(counts[key]||0)+1;});const months=Object.keys(counts).sort().reverse(),max=Math.max(1,...Object.values(counts));el('monthly-chart').innerHTML=months.map(k=>`<div class="month-row"><span>${safe(k)}</span><div class="month-track"><b style="width:${counts[k]/max*100}%"></b></div><strong>${counts[k]}</strong></div>`).join('')||'<p>Belum ada data bertanggal.</p>';}catch(e){el('monthly-chart').textContent=e.message;}}
 window.loadWarehouse=loadWarehouse;window.loadMonthlyAnalytics=loadMonthlyAnalytics;
 el('warehouse-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;try{await request('warehouse_save',Object.fromEntries(new FormData(form)));el('warehouse-status').textContent='Berhasil disimpan.';await loadWarehouse();}catch(err){el('warehouse-status').textContent='Gagal: '+err.message;}});
 el('analytics-refresh').addEventListener('click',loadMonthlyAnalytics);
 el('backup-create').addEventListener('click',async()=>{const b=el('backup-create');b.disabled=true;el('backup-status').textContent='Membuat backup...';try{const d=await request('backup_create');el('backup-status').textContent='Backup dibuat: '+d.name+' (Drive file ID: '+d.fileId+')';}catch(e){el('backup-status').textContent='Gagal: '+e.message;}finally{b.disabled=false;}});
})();
