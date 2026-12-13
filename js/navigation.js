/* Client-side routing: standalone panels without full page reloads. */
(function(){
 const ids=['dashboard-panel','stats-panel','connection','form-card','inventory-table-panel','extra-panel','users-panel'];
 const get=id=>document.getElementById(id);
 const show=(id,visible)=>{const node=get(id);if(node)node.hidden=!visible;};
 function route(name){
  const admin=inventorySession?.role==='ADMIN';
  const dashboard=name==='dashboard';const inventory=['switch','ap','rack'].includes(name);
  show('dashboard-panel',dashboard);
  if(dashboard){document.getElementById('title').textContent='Dashboard Utama • Monitoring Infrastruktur Jaringan';}else if(inventory){document.getElementById('title').textContent='Daftar '+DEVICE_CONFIG[name].label+' Penarikan Pasca Penggantian Baru';}show('stats-panel',inventory);show('connection',inventory);
  show('form-card',inventory&&admin);show('inventory-table-panel',inventory);
  show('extra-panel',name==='ba'&&admin);show('users-panel',name==='users'&&admin);show('warehouse-panel',name==='warehouse'&&admin);show('analytics-panel',name==='analytics'&&admin);show('backups-panel',name==='backups'&&admin);
  document.querySelectorAll('#side-menu [data-go]').forEach(b=>b.classList.toggle('active',b.dataset.go===name));
  if(name==='users'&&admin&&window.refreshUsers)window.refreshUsers();
  if(name==='ba'&&admin&&window.refreshBaAssets)window.refreshBaAssets();if(name==='warehouse'&&admin&&window.loadWarehouse)window.loadWarehouse();if(name==='analytics'&&admin&&window.loadMonthlyAnalytics)window.loadMonthlyAnalytics();
  window.scrollTo({top:0,behavior:'auto'});
 }
 window.inventoryRoute=route;
 document.querySelectorAll('#side-menu [data-go]').forEach(button=>button.addEventListener('click',()=>{
  const name=button.dataset.go;
  if(['dashboard','switch','ap','rack'].includes(name))document.querySelector(`#tabs [data-type="${name}"]`)?.click();
  route(name);
 }));
 document.querySelectorAll('#tabs [data-type]').forEach(button=>button.addEventListener('click',()=>route(button.dataset.type)));
 const active='dashboard';
 route(active);
})();
