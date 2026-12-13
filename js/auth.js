/* UI role state. Real authorization is enforced by updated Code.gs. */
if(!inventorySession){location.replace('login.html');}
else{
 document.getElementById('account-name').textContent=inventorySession.email;
 document.getElementById('account-role').textContent=inventorySession.role;
 document.getElementById('profile-name').textContent=inventorySession.email.split('@')[0];
 document.getElementById('profile-role').textContent=inventorySession.role;
 document.getElementById('profile-email').textContent=inventorySession.email;
 document.getElementById('account-bar').hidden=inventorySession.role==='ADMIN';
 const profileToggle=document.getElementById('profile-toggle'),profileMenu=document.getElementById('profile-menu');
 profileToggle.addEventListener('click',()=>{profileMenu.hidden=!profileMenu.hidden;profileToggle.setAttribute('aria-expanded',String(!profileMenu.hidden));});
 document.getElementById('profile-logout').addEventListener('click',()=>document.getElementById('logout').click());
 document.body.classList.toggle('admin-layout',inventorySession.role==='ADMIN');
 document.getElementById('admin-sidebar').hidden=inventorySession.role!=='ADMIN';
 document.getElementById('role-label').textContent=inventorySession.role==='ADMIN'?'DASHBOARD ADMIN':'DASHBOARD USER • MONITORING';
 document.getElementById('logout').addEventListener('click',async()=>{const fd=new FormData();fd.append('action','logout');fd.append('token',inventorySession.token);try{await fetch(scriptURL,{method:'POST',body:fd});}catch{}sessionStorage.removeItem('inventory_session');location.replace('login.html');});
 if(inventorySession.role==='USER'){
  document.getElementById('form-card').hidden=true;
  document.getElementById('extra-panel').hidden=true;
  const style=document.createElement('style');style.textContent='[data-action="edit"],[data-action="delete"]{display:none!important}';document.head.append(style);
 }
 const markMenu=()=>document.querySelectorAll('#side-menu [data-go]').forEach(btn=>btn.classList.toggle('active',document.querySelector('#tabs button.active')?.dataset.type===btn.dataset.go));
 document.querySelectorAll('#tabs button').forEach(btn=>btn.addEventListener('click',markMenu));
 document.querySelector('[data-type="dashboard"]').click();markMenu();
}
