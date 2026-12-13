document.getElementById('register-form').addEventListener('submit',async event=>{
 event.preventDefault();const form=event.currentTarget,button=document.getElementById('register-btn'),status=document.getElementById('register-status');
 status.textContent='';const fd=new FormData(form);
 if(fd.get('password')!==fd.get('confirm_password')){status.textContent='Konfirmasi password tidak cocok.';return;}
 fd.append('action','register');button.disabled=true;button.textContent='Mendaftarkan...';
 try{
  const response=await fetch(scriptURL,{method:'POST',body:fd});
  if(!response.ok)throw Error('HTTP '+response.status);
  const data=await response.json();if(data.status!=='success')throw Error(data.message||'Pendaftaran gagal.');
  status.textContent='Akun USER berhasil dibuat. Silakan masuk melalui halaman Login.';form.reset();
 }catch(err){status.textContent=err.message;}finally{button.disabled=false;button.textContent='Daftar Sekarang';}
});
