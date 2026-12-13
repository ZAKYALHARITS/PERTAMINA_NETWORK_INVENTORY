/* Berita Acara multi-perangkat: selected assets + one local image per asset.
 * No photo is uploaded, cached remotely, or persisted.
 */
(function () {
  'use strict';
  const byId = id => document.getElementById(id);
  const deviceTypes = ['switch', 'ap', 'rack'];
  const dataByType = {switch: [], ap: [], rack: []};
  const selected = new Map();
  let pickerRows = [];
  let loadingSeq = 0;
  const keyOf = (type, rowNumber) => `${type}:${rowNumber}`;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const titleOf = (type, item) => type === 'switch' ? (item.nama_merek || 'Switch') : (item.nama_perangkat || item.merek || DEVICE_CONFIG[type].label);
  const conditionOf = (type, item) => String(item[type === 'switch' ? 'kelayakan' : 'kondisi'] || '').toUpperCase();
  const showMessage = (icon, title, text) => window.Swal ? Swal.fire({icon, title, text}) : alert(`${title}: ${text}`);
  const isAdmin = () => typeof inventorySession !== 'undefined' && inventorySession && inventorySession.role === 'ADMIN';
  const photoFormats = ['image/jpeg', 'image/png', 'image/webp'];

  function renderPicker() {
    const filter = byId('ba-type').value;
    const q = byId('ba-search').value.trim().toLowerCase();
    pickerRows = deviceTypes.flatMap(type => dataByType[type].map(item => ({type, item})))
      .filter(({type, item}) => (filter === 'all' || type === filter) && (!q || Object.values(item).join(' ').toLowerCase().includes(q)));
    byId('ba-available').textContent = `${pickerRows.length} perangkat ditampilkan`;
    byId('ba-items').innerHTML = pickerRows.length ? pickerRows.map(({type, item}) => {
      const key = keyOf(type, item.rowNumber);
      return `<label class="ba-item"><input type="checkbox" data-key="${escape(key)}" ${selected.has(key) ? 'checked' : ''}><span class="ba-item-body"><strong>${escape(titleOf(type, item))}</strong><small>${escape(DEVICE_CONFIG[type].label)} • No. ${escape(item.nomor)} • ${escape(item.tarikan_dari || '-')}</small></span><span class="ba-condition ${conditionOf(type,item)==='RUSAK'?'is-bad':'is-good'}">${escape(conditionOf(type,item)||'-')}</span></label>`;
    }).join('') : '<div class="ba-empty">Tidak ada perangkat yang cocok atau koneksi belum berhasil.</div>';
    byId('ba-count').textContent = String(selected.size);
  }
  function renderSelected() {
    byId('ba-count').textContent = String(selected.size);
    byId('ba-selected').innerHTML = selected.size ? [...selected.entries()].map(([key, entry], index) => {
      const {type, item, file, url} = entry;
      return `<article class="ba-selected-card"><div class="ba-selected-head"><span class="ba-index">${index+1}</span><div><strong>${escape(titleOf(type,item))}</strong><small>${escape(DEVICE_CONFIG[type].label)} • No. ${escape(item.nomor)}</small></div><button type="button" data-remove="${escape(key)}" title="Hapus dari pilihan" aria-label="Hapus ${escape(titleOf(type,item))}"><i class="bi bi-x-lg"></i></button></div><div class="ba-photo-row">${url?`<img src="${url}" alt="Foto ${escape(titleOf(type,item))}">`:'<div class="ba-photo-placeholder"><i class="bi bi-image"></i><span>Belum ada foto</span></div>'}<label class="ba-photo-label"><i class="bi bi-camera"></i> ${file?'Ganti foto':'Pilih foto'}<input type="file" accept="image/jpeg,image/png,image/webp" data-photo="${escape(key)}" aria-label="Foto ${escape(titleOf(type,item))}"></label></div></article>`;
    }).join('') : '<div class="ba-empty">Belum ada perangkat dipilih. Centang perangkat dari daftar di sebelah kiri.</div>';
  }
  function remove(key) {
    const entry = selected.get(key);
    if (entry?.url) URL.revokeObjectURL(entry.url);
    selected.delete(key);renderPicker();renderSelected();
  }
  function clearSelection() { [...selected.keys()].forEach(remove); }
  async function loadAll() {
    if (!isAdmin()) return;
    const seq = ++loadingSeq;
    byId('ba-load').disabled = true;
    byId('ba-load-status').textContent = 'Mengambil data dari ketiga tab Google Sheets...';
    const results = await Promise.all(deviceTypes.map(async type => {
      try {
        const payload = await cachedInventoryRead(type);
        if(payload.status!=='success')throw Error(payload.message||'Gagal membaca data');
        if(payload.type!==type || payload.sheetName!==DEVICE_CONFIG[type].label)throw Error('Tab yang dikembalikan tidak sesuai');
        return {type,rows:Array.isArray(payload.data)?payload.data:[]};
      } catch(error) {return {type,error:error.message};}
    }));
    if(seq!==loadingSeq)return;
    results.forEach(result => {dataByType[result.type] = result.rows || [];});
    const errors = results.filter(r=>r.error);
    byId('ba-load-status').textContent = errors.length ? `Sebagian data gagal dimuat: ${errors.map(r=>DEVICE_CONFIG[r.type].label+' ('+r.error+')').join('; ')}` : `Siap memilih perangkat dari ${results.reduce((n,r)=>n+r.rows.length,0)} data inventaris.`;
    byId('ba-load-status').classList.toggle('ba-error',!!errors.length);
    byId('ba-load').disabled = false;
    renderPicker();
  }
  function readImage(file) {
    return new Promise((resolve,reject)=>{
      const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(Error('Gagal membaca foto.'));reader.readAsDataURL(file);
    });
  }
  function imageDimensions(src) {
    return new Promise((resolve,reject)=>{
      const img=new Image();img.onload=()=>resolve({width:img.naturalWidth,height:img.naturalHeight});img.onerror=()=>reject(Error('Format foto tidak dapat dibaca.'));img.src=src;
    });
  }
  function formatDate(value) {const [y,m,d]=value.split('-');return `${d}/${m}/${y}`;}
  function drawHeader(doc, title, pageWidth) {
    doc.setFillColor(0,85,165);doc.rect(14,10,(pageWidth-28)*.65,2.4,'F');
    doc.setFillColor(237,28,36);doc.rect(14+(pageWidth-28)*.65,10,(pageWidth-28)*.2,2.4,'F');
    doc.setFillColor(122,184,0);doc.rect(14+(pageWidth-28)*.85,10,(pageWidth-28)*.15,2.4,'F');
    doc.setFont('helvetica','bold');doc.setTextColor(0,53,102);doc.setFontSize(11);
    doc.text('PT PERTAMINA PATRA NIAGA - REFINERY UNIT II DUMAI',14,21);
    doc.setFontSize(12);doc.text(title,14,29);
    doc.setDrawColor(189,208,227);doc.line(14,33,pageWidth-14,33);
  }
  async function makePDF() {
    if(!isAdmin())return showMessage('error','Akses ditolak','Hanya Admin dapat membuat Berita Acara.');
    if(!selected.size)return showMessage('info','Belum ada perangkat','Pilih minimal satu perangkat terlebih dahulu.');
    if(!window.jspdf?.jsPDF)return showMessage('error','Library PDF belum siap','Periksa koneksi internet.');
    const number=byId('ba-number').value.trim(),date=byId('ba-date').value,location=byId('ba-location').value.trim(),pic=byId('ba-pic').value.trim(),notes=byId('ba-notes').value.trim();
    if(!number||!date||!location||!pic)return showMessage('warning','Informasi belum lengkap','Isi nomor BA, tanggal, lokasi, dan nama petugas.');
    const missing=[...selected.values()].filter(e=>!e.file);
    if(missing.length)return showMessage('warning','Foto belum lengkap',`Masih ada ${missing.length} perangkat tanpa foto. Tambahkan satu foto untuk setiap perangkat.`);
    const button=byId('make-ba');button.disabled=true;button.textContent='Menyiapkan PDF dan foto...';
    try {
      const doc=new window.jspdf.jsPDF({orientation:'portrait',unit:'mm',format:'a4'});
      const pageWidth=doc.internal.pageSize.getWidth(),pageHeight=doc.internal.pageSize.getHeight();
      const entries=[...selected.values()];
      drawHeader(doc,'BERITA ACARA PENARIKAN PERANGKAT JARINGAN',pageWidth);
      doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(34,51,72);
      const metadata=[`Nomor BA: ${number}`,`Tanggal: ${formatDate(date)}`,`Lokasi kegiatan: ${location}`,`Petugas/PIC: ${pic}`,`Jumlah perangkat: ${entries.length}`];
      let y=40;
      for(const line of metadata){const lines=doc.splitTextToSize(line,pageWidth-28);doc.text(lines,14,y);y+=lines.length*4.6+2;}
      if(notes){const lines=doc.splitTextToSize('Keterangan: '+notes,pageWidth-28);doc.text(lines,14,y);y+=lines.length*4.6+4;}
      const body=entries.map((entry,i)=>[String(i+1),DEVICE_CONFIG[entry.type].label,String(entry.item.nomor||'-'),titleOf(entry.type,entry.item),String(entry.item.tarikan_dari||'-'),conditionOf(entry.type,entry.item)||'-']);
      doc.autoTable({startY:y+4,head:[['NO','JENIS','NOMOR','NAMA/MEREK','TARIKAN DARI','KONDISI']],body,theme:'grid',margin:{left:14,right:14,top:39,bottom:20},styles:{font:'helvetica',fontSize:7.5,cellPadding:2.2},headStyles:{fillColor:[0,53,102]},didDrawPage: data=>{if(data.pageNumber>1)drawHeader(doc,'BERITA ACARA PENARIKAN PERANGKAT',pageWidth);}});
      y=(doc.lastAutoTable?.finalY||y)+10;
      if(y+43>pageHeight-15){doc.addPage();drawHeader(doc,'PENGESAHAN BERITA ACARA',pageWidth);y=45;}
      doc.setFontSize(8.5);doc.text(`Dumai, ${formatDate(date)}`,pageWidth-14,y,{align:'right'});
      doc.text('Mengetahui / Penanggung Jawab,',48,y+7,{align:'center'});doc.text('Petugas Penarikan,',pageWidth-48,y+7,{align:'center'});
      doc.text('( ____________________ )',48,y+34,{align:'center'});doc.text('( ____________________ )',pageWidth-48,y+34,{align:'center'});
      // Four images per A4 attachment page (two columns x two rows).
      for(let i=0;i<entries.length;i++){
        const entry=entries[i],slot=i%4;
        if(slot===0){doc.addPage();drawHeader(doc,'LAMPIRAN DOKUMENTASI FOTO',pageWidth);}
        const dataUrl=await readImage(entry.file);
        const dim=await imageDimensions(dataUrl);
        let format=entry.file.type==='image/png'?'PNG':'JPEG',pdfImage=dataUrl;
        if(entry.file.type==='image/webp'){
          const image=new Image();image.src=dataUrl;await image.decode();
          const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
          canvas.getContext('2d').drawImage(image,0,0);pdfImage=canvas.toDataURL('image/jpeg',0.88);
        }
        const col=slot%2,row=Math.floor(slot/2),x=14+col*94,top=40+row*124,boxW=88,boxH=91;
        const scale=Math.min(boxW/dim.width,boxH/dim.height),iw=dim.width*scale,ih=dim.height*scale;
        doc.setDrawColor(180,200,220);doc.rect(x,top,boxW,boxH);
        doc.addImage(pdfImage,format,x+(boxW-iw)/2,top+(boxH-ih)/2,iw,ih);
        doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(30,50,70);
        const title=(i+1)+'. '+DEVICE_CONFIG[entry.type].label+' - '+titleOf(entry.type,entry.item);
        doc.text(doc.splitTextToSize(title,boxW),x,top+boxH+5);
        doc.text(doc.splitTextToSize('Lokasi: '+(entry.item.tarikan_dari||'-'),boxW),x,top+boxH+13);
      }
      const pages=doc.internal.getNumberOfPages();
      for(let n=1;n<=pages;n++){doc.setPage(n);doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(110,126,145);doc.text(`Pertamina RU II Dumai | ${number} | Halaman ${n} dari ${pages}`,14,pageHeight-8);}
      const filename='berita-acara-'+date+'-'+number.replace(/[^a-z0-9_-]/gi,'_').slice(0,40)+'.pdf';doc.save(filename);
      showMessage('success','PDF berhasil dibuat',`${entries.length} perangkat dan ${entries.length} foto telah dimasukkan ke PDF.`);
    } catch(error){console.error(error);showMessage('error','Gagal membuat PDF',error.message||'Terjadi kesalahan saat memproses foto.');}
    finally{button.disabled=false;button.innerHTML='<i class="bi bi-file-earmark-pdf"></i> Buat PDF Berita Acara';}
  }
  byId('ba-items').addEventListener('change',e=>{
    const checkbox=e.target.closest('input[data-key]');if(!checkbox)return;
    const key=checkbox.dataset.key;
    if(checkbox.checked){
      const row=pickerRows.find(({type,item})=>keyOf(type,item.rowNumber)===key);
      if(row&&!selected.has(key))selected.set(key,{type:row.type,item:{...row.item},file:null,url:null});
    }else remove(key);
    renderPicker();renderSelected();
  });
  byId('ba-selected').addEventListener('click',e=>{const button=e.target.closest('button[data-remove]');if(button)remove(button.dataset.remove);});
  byId('ba-selected').addEventListener('change',e=>{
    const input=e.target.closest('input[data-photo]');if(!input)return;
    const entry=selected.get(input.dataset.photo),file=input.files?.[0];if(!entry||!file)return;
    if(!photoFormats.includes(file.type)||file.size>5*1024*1024){showMessage('warning','Foto tidak sesuai','Gunakan JPG, PNG, atau WebP maksimal 5 MB.');input.value='';return;}
    if(entry.url)URL.revokeObjectURL(entry.url);
    entry.file=file;entry.url=URL.createObjectURL(file);renderSelected();
  });
  byId('ba-type').addEventListener('change',renderPicker);
  byId('ba-search').addEventListener('input',renderPicker);
  byId('ba-load').addEventListener('click',loadAll);
  byId('ba-clear').addEventListener('click',clearSelection);
  byId('make-ba').addEventListener('click',makePDF);
  const today=new Date();byId('ba-date').value=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
  window.addEventListener('beforeunload',()=>{selected.forEach(e=>{if(e.url)URL.revokeObjectURL(e.url);});});
  // Load once when admin is signed in; no photos leave the browser.
  window.refreshBaAssets=()=>{if(isAdmin())loadAll();};
  // Lazy-load when opening the dedicated sidebar page.
})();
