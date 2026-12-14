/* Berita Acara multi-perangkat: format surat resmi PT Pertamina Patra Niaga RU II Dumai
- Terintegrasi otomatis dengan konfigurasi dari Pengaturan Website (window.WEBSITE_SETTINGS).
- Input lengkap: Petugas Penarikan (PIC) & Mengetahui / Penanggung Jawab.
- Perbaikan kontras kartu, label, & font formulir Berita Acara.
- Selected assets + one local image per asset (4 foto per halaman lampiran).
 */
(function () {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const deviceTypes = ["switch", "ap", "rack"];
  const dataByType = { switch: [], ap: [], rack: [] };
  const selected = new Map();
  let pickerRows = [];
  let loadingSeq = 0;

  const DEFAULT_LOGO_URL = "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e6/Pertamina_Logo.svg/3840px-Pertamina_Logo.svg.png";
  let cachedLogoAsset = null;
  let cachedLogoSrc = "";

  const BULAN_INDO = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

  const getCfg = () => window.WEBSITE_SETTINGS || {};
  const keyOf = (type, rowNumber) => `${type}:${rowNumber}`;
  const escape = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const titleOf = (type, item) => (type === "switch" ? item.nama_merek || "Switch" : item.nama_perangkat || item.merek || DEVICE_CONFIG[type].label);
  const conditionOf = (type, item) => String(item[type === "switch" ? "kelayakan" : "kondisi"] || "").toUpperCase();
  const showMessage = (icon, title, text) => (window.Swal ? Swal.fire({ icon, title, text }) : alert(`${title}: ${text}`));
  const isAdmin = () => typeof inventorySession !== "undefined" && inventorySession && inventorySession.role === "ADMIN";
  const photoFormats = ["image/jpeg", "image/png", "image/webp"];

  function ensureApproverField() {
    if (byId("ba-approver")) return;
    const picInput = byId("ba-pic");
    if (!picInput || !picInput.parentElement) return;

    const parent = picInput.parentElement;

    if (parent.tagName === "LABEL") {
      const clonedLabel = parent.cloneNode(true);
      const input = clonedLabel.querySelector("input");
      if (input) {
        input.id = "ba-approver";
        input.name = "ba-approver";
        input.value = getCfg().ba_default_approver || "";
        input.required = false;
        input.placeholder = "Nama penanggung jawab / atasan";
      }
      const textSpan = clonedLabel.querySelector("span");
      if (textSpan) {
        textSpan.textContent = "Mengetahui / Penanggung Jawab";
      } else {
        Array.from(clonedLabel.childNodes).forEach((node) => {
          if (node.nodeType === Node.TEXT_NODE && node.textContent.trim()) {
            node.textContent = "Mengetahui / Penanggung Jawab ";
          }
        });
      }
      parent.insertAdjacentElement("afterend", clonedLabel);
      return;
    }

    const fieldCount = parent.querySelectorAll("input, textarea, select").length;
    if (fieldCount === 1) {
      const clonedGroup = parent.cloneNode(true);
      const label = clonedGroup.querySelector("label");
      if (label) {
        label.setAttribute("for", "ba-approver");
        label.textContent = "Mengetahui / Penanggung Jawab";
      }
      const input = clonedGroup.querySelector("input");
      if (input) {
        input.id = "ba-approver";
        input.name = "ba-approver";
        input.value = getCfg().ba_default_approver || "";
        input.required = false;
        input.placeholder = "Nama penanggung jawab / atasan";
      }
      parent.insertAdjacentElement("afterend", clonedGroup);
      return;
    }

    const picLabel = parent.querySelector('label[for="ba-pic"]') || (picInput.previousElementSibling?.tagName === "LABEL" ? picInput.previousElementSibling : null);

    const newLabel = picLabel ? picLabel.cloneNode(true) : document.createElement("label");
    newLabel.setAttribute("for", "ba-approver");
    newLabel.textContent = "Mengetahui / Penanggung Jawab";

    const newInput = picInput.cloneNode(true);
    newInput.id = "ba-approver";
    newInput.name = "ba-approver";
    newInput.value = getCfg().ba_default_approver || "";
    newInput.required = false;
    newInput.placeholder = "Nama penanggung jawab / atasan";

    picInput.insertAdjacentElement("afterend", newLabel);
    newLabel.insertAdjacentElement("afterend", newInput);
  }

  function enhanceBaFormUI() {
    ensureApproverField();

    const notesEl = byId("ba-notes");
    if (notesEl) notesEl.setAttribute("spellcheck", "false");

    const numInput = byId("ba-number");
    if (numInput && notesEl) {
      let container = numInput.parentElement;
      while (container && container !== document.body) {
        if (container.contains(notesEl)) {
          container.classList.add("ba-form-surface");
          break;
        }
        container = container.parentElement;
      }
    }

    if (document.getElementById("ba-form-typography-fix")) return;

    const style = document.createElement("style");
    style.id = "ba-form-typography-fix";
    style.textContent = `
      html body .ba-form-surface {
        background: #0f2137 !important;
        background-color: #0f2137 !important;
        border: 1px solid rgba(110, 175, 225, 0.26) !important;
        box-shadow: 0 14px 34px rgba(2, 8, 18, 0.45) !important;
      }

      html body .ba-form-surface label,
      html body label[for^="ba-"] {
        display: block !important;
        font-family: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 13px !important;
        font-weight: 700 !important;
        letter-spacing: 0.01em !important;
        color: #dbeafe !important;
        margin-bottom: 7px !important;
        opacity: 1 !important;
      }

      html body #ba-number,
      html body #ba-date,
      html body #ba-location,
      html body #ba-pic,
      html body #ba-approver,
      html body #ba-notes,
      html body #ba-type,
      html body #ba-search {
        font-family: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif !important;
        font-size: 14px !important;
        font-weight: 600 !important;
        line-height: 1.45 !important;
        letter-spacing: 0.01em !important;
        color: #f8fbff !important;
        background: #162c46 !important;
        background-color: #162c46 !important;
        border: 1px solid rgba(125, 185, 230, 0.28) !important;
        border-radius: 12px !important;
        padding: 11px 15px !important;
      }

      html body #ba-notes {
        min-height: 92px !important;
        resize: vertical !important;
      }

      html body #ba-number::placeholder,
      html body #ba-location::placeholder,
      html body #ba-pic::placeholder,
      html body #ba-approver::placeholder,
      html body #ba-notes::placeholder,
      html body #ba-search::placeholder {
        font-family: 'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif !important;
        font-weight: 500 !important;
        color: #7ea3c4 !important;
        opacity: 1 !important;
      }

      html[data-theme="light"] body .ba-form-surface {
        background: #ffffff !important;
        background-color: #ffffff !important;
        border: 1px solid #cfe0ee !important;
        box-shadow: 0 10px 26px rgba(15, 41, 66, 0.07) !important;
      }

      html[data-theme="light"] body .ba-form-surface label,
      html[data-theme="light"] body label[for^="ba-"] {
        color: #0f2942 !important;
      }

      html[data-theme="light"] body #ba-number,
      html[data-theme="light"] body #ba-date,
      html[data-theme="light"] body #ba-location,
      html[data-theme="light"] body #ba-pic,
      html[data-theme="light"] body #ba-approver,
      html[data-theme="light"] body #ba-notes,
      html[data-theme="light"] body #ba-type,
      html[data-theme="light"] body #ba-search {
        background: #f4f8fc !important;
        background-color: #f4f8fc !important;
        color: #0f2942 !important;
        border: 1px solid #bfd5e6 !important;
      }
    `;
    document.head.appendChild(style);
  }

  function renderPicker() {
    const filter = byId("ba-type").value;
    const q = byId("ba-search").value.trim().toLowerCase();
    pickerRows = deviceTypes.flatMap((type) => dataByType[type].map((item) => ({ type, item }))).filter(({ type, item }) => (filter === "all" || type === filter) && (!q || Object.values(item).join(" ").toLowerCase().includes(q)));

    byId("ba-available").textContent = `${pickerRows.length} perangkat ditampilkan`;
    byId("ba-items").innerHTML = pickerRows.length
      ? pickerRows
          .map(({ type, item }) => {
            const key = keyOf(type, item.rowNumber);
            return `<label class="ba-item"><input type="checkbox" data-key="${escape(key)}" ${selected.has(key) ? "checked" : ""}><span class="ba-item-body"><strong>${escape(titleOf(type, item))}</strong><small>${escape(DEVICE_CONFIG[type].label)} • No. ${escape(item.nomor)} • ${escape(item.tarikan_dari || "-")}</small></span><span class="ba-condition ${conditionOf(type, item) === "RUSAK" ? "is-bad" : "is-good"}">${escape(conditionOf(type, item) || "-")}</span></label>`;
          })
          .join("")
      : '<div class="ba-empty">Tidak ada perangkat yang cocok atau koneksi belum berhasil.</div>';
    byId("ba-count").textContent = String(selected.size);
  }

  function renderSelected() {
    byId("ba-count").textContent = String(selected.size);
    byId("ba-selected").innerHTML = selected.size
      ? [...selected.entries()]
          .map(([key, entry], index) => {
            const { type, item, file, url } = entry;
            return `<article class="ba-selected-card"><div class="ba-selected-head"><span class="ba-index">${index + 1}</span><div><strong>${escape(titleOf(type, item))}</strong><small>${escape(DEVICE_CONFIG[type].label)} • No. ${escape(item.nomor)}</small></div><button type="button" data-remove="${escape(key)}" title="Hapus dari pilihan" aria-label="Hapus ${escape(titleOf(type, item))}"><i class="bi bi-x-lg"></i></button></div><div class="ba-photo-row">${url ? `<img src="${url}" alt="Foto ${escape(titleOf(type, item))}">` : '<div class="ba-photo-placeholder"><i class="bi bi-image"></i><span>Belum ada foto</span></div>'}<label class="ba-photo-label"><i class="bi bi-camera"></i> ${file ? "Ganti foto" : "Pilih foto"}<input type="file" accept="image/jpeg,image/png,image/webp" data-photo="${escape(key)}" aria-label="Foto ${escape(titleOf(type, item))}"></label></div></article>`;
          })
          .join("")
      : '<div class="ba-empty">Belum ada perangkat dipilih. Centang perangkat dari daftar di sebelah kiri.</div>';
  }

  function remove(key) {
    const entry = selected.get(key);
    if (entry?.url) URL.revokeObjectURL(entry.url);
    selected.delete(key);
    renderPicker();
    renderSelected();
  }

  function clearSelection() {
    [...selected.keys()].forEach(remove);
  }

  async function loadAll() {
    if (!isAdmin()) return;
    const seq = ++loadingSeq;
    byId("ba-load").disabled = true;
    byId("ba-load-status").textContent = "Mengambil data dari ketiga tab Google Sheets...";

    const results = await Promise.all(
      deviceTypes.map(async (type) => {
        try {
          const payload = await cachedInventoryRead(type);
          if (payload.status !== "success") throw Error(payload.message || "Gagal membaca data");
          if (payload.type !== type || payload.sheetName !== DEVICE_CONFIG[type].label) {
            throw Error("Tab yang dikembalikan tidak sesuai");
          }
          return { type, rows: Array.isArray(payload.data) ? payload.data : [] };
        } catch (error) {
          return { type, error: error.message };
        }
      }),
    );

    if (seq !== loadingSeq) return;
    results.forEach((result) => {
      dataByType[result.type] = result.rows || [];
    });

    const errors = results.filter((r) => r.error);
    byId("ba-load-status").textContent = errors.length
      ? `Sebagian data gagal dimuat: ${errors.map((r) => DEVICE_CONFIG[r.type].label + " (" + r.error + ")").join("; ")}`
      : `Siap memilih perangkat dari ${results.reduce((n, r) => n + r.rows.length, 0)} data inventaris.`;
    byId("ba-load-status").classList.toggle("ba-error", !!errors.length);
    byId("ba-load").disabled = false;
    renderPicker();
  }

  function readImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(Error("Gagal membaca foto."));
      reader.readAsDataURL(file);
    });
  }

  function imageDimensions(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => reject(Error("Format foto tidak dapat dibaca."));
      img.src = src;
    });
  }

  function formatDateIndo(value) {
    const parts = String(value || "").split("-");
    if (parts.length !== 3) return value;
    const day = Number(parts[2]);
    const monthName = BULAN_INDO[Number(parts[1]) - 1] || parts[1];
    return `${day} ${monthName} ${parts[0]}`;
  }

  function loadPertaminaLogo() {
    const targetUrl = getCfg().logo_url || DEFAULT_LOGO_URL;
    if (cachedLogoAsset && cachedLogoSrc === targetUrl) return Promise.resolve(cachedLogoAsset);

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const targetW = Math.min(img.naturalWidth || 900, 900);
          const ratio = (img.naturalHeight || 260) / (img.naturalWidth || 900);
          const targetH = Math.max(1, Math.round(targetW * ratio));
          const canvas = document.createElement("canvas");
          canvas.width = targetW;
          canvas.height = targetH;
          canvas.getContext("2d").drawImage(img, 0, 0, targetW, targetH);
          cachedLogoAsset = { dataUrl: canvas.toDataURL("image/png"), width: targetW, height: targetH };
          cachedLogoSrc = targetUrl;
          resolve(cachedLogoAsset);
        } catch (_) {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = targetUrl;
    });
  }

  function drawPertaminaLetterhead(doc, pageWidth, pageHeight, logoAsset) {
    const cfg = getCfg();
    const marginX = 20;

    if (logoAsset && logoAsset.dataUrl) {
      const logoW = 48;
      const logoH = logoW * (logoAsset.height / logoAsset.width);
      const logoX = pageWidth - marginX - logoW;
      const logoY = 10;
      doc.addImage(logoAsset.dataUrl, "PNG", logoX, logoY, logoW, logoH);
    } else {
      const logoRightEdge = pageWidth - marginX;
      const iconX = logoRightEdge - 46;
      const iconY = 11;

      doc.setFillColor(0, 85, 165);
      doc.lines(
        [
          [3.3, 0],
          [-1.6, 8.2],
          [-3.3, 0],
        ],
        iconX,
        iconY + 3.2,
        [1, 1],
        "F",
        true,
      );
      doc.setFillColor(122, 184, 0);
      doc.lines(
        [
          [5.1, 0],
          [-0.7, 3.2],
          [-5.1, 0],
        ],
        iconX + 4.2,
        iconY + 0.6,
        [1, 1],
        "F",
        true,
      );
      doc.setFillColor(237, 28, 36);
      doc.lines(
        [
          [5.1, 0],
          [-0.7, 3.2],
          [-5.1, 0],
        ],
        iconX + 3.4,
        iconY + 4.4,
        [1, 1],
        "F",
        true,
      );

      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      doc.setTextColor(20, 20, 20);
      doc.text("PERTAMINA", iconX + 10.8, iconY + 5.7);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.2);
      doc.setTextColor(237, 28, 36);
      doc.text("PATRA NIAGA", iconX + 10.8, iconY + 9.7);
    }

    const addrX = pageWidth - 62;
    const addrY = pageHeight - 23;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(55, 65, 81);
    doc.text(cfg.ba_footer_addr1 || "Jalan Putri Tujuh", addrX, addrY);
    doc.text(cfg.ba_footer_addr2 || "Dumai 28815 Riau - Indonesia", addrX, addrY + 3.6);
    doc.text(cfg.ba_footer_web || "www.pertaminapatraniaga.com", addrX, addrY + 7.2);

    doc.setFillColor(237, 28, 36);
    doc.rect(0, pageHeight - 12.5, pageWidth, 5.2, "F");
  }

  async function makePDF() {
    if (!isAdmin()) return showMessage("error", "Akses ditolak", "Hanya Admin dapat membuat Berita Acara.");
    if (!selected.size) return showMessage("info", "Belum ada perangkat", "Pilih minimal satu perangkat terlebih dahulu.");
    if (!window.jspdf?.jsPDF) return showMessage("error", "Library PDF belum siap", "Periksa koneksi internet.");

    const cfg = getCfg();
    const number = byId("ba-number").value.trim();
    const date = byId("ba-date").value;
    const location = byId("ba-location").value.trim();
    const pic = byId("ba-pic").value.trim();
    const approver = (byId("ba-approver")?.value || cfg.ba_default_approver || "").trim();
    const notes = byId("ba-notes").value.trim();
    const quality = Math.max(0.5, Math.min(1, Number(cfg.photo_quality) || 0.88));

    if (!number || !date || !location || !pic) {
      return showMessage("warning", "Informasi belum lengkap", "Isi nomor BA, tanggal, lokasi, dan nama petugas.");
    }

    const missing = [...selected.values()].filter((e) => !e.file);
    if (missing.length) {
      return showMessage("warning", "Foto belum lengkap", `Masih ada ${missing.length} perangkat tanpa foto. Tambahkan satu foto untuk setiap perangkat.`);
    }

    const button = byId("make-ba");
    button.disabled = true;
    button.textContent = "Menyiapkan PDF dan foto...";

    try {
      const logoAsset = await loadPertaminaLogo();
      const doc = new window.jspdf.jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const marginX = 20;
      const contentWidth = pageWidth - marginX * 2;
      const entries = [...selected.values()];
      const tanggalIndo = formatDateIndo(date);

      drawPertaminaLetterhead(doc, pageWidth, pageHeight, logoAsset);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(25, 25, 25);

      let y = 31;
      doc.text(`Dumai, ${tanggalIndo}`, marginX, y);
      y += 4.8;
      doc.text(`No. ${number}`, marginX, y);

      y += 9;
      doc.text("Lampiran", marginX, y);
      doc.text(`: 1 (Satu) Berkas Dokumentasi Foto (${entries.length} Unit)`, marginX + 20, y);

      y += 4.8;
      doc.text("Perihal", marginX, y);
      doc.setFont("helvetica", "bold");
      const perihalLines = doc.splitTextToSize(`Berita Acara Penarikan Perangkat Jaringan (${location})`, contentWidth - 23);
      doc.text(": ", marginX + 20, y);
      doc.text(perihalLines, marginX + 22.5, y);
      y += perihalLines.length * 4.6;

      y += 5.5;
      doc.setFont("helvetica", "normal");
      doc.text("Yang terhormat", marginX, y);
      y += 4.8;
      doc.text(cfg.ba_recipient || "Penanggung Jawab Infrastruktur IT RU II", marginX, y);
      y += 4.8;
      doc.text("Di tempat", marginX, y);

      y += 9.5;
      doc.text("Dengan hormat,", marginX, y);

      y += 7;
      const introText = `Sehubungan dengan kegiatan penarikan perangkat jaringan pasca penggantian perangkat baru di lingkungan PT Pertamina Patra Niaga Refinery Unit II Dumai pada tanggal ${tanggalIndo} bertempat di ${location}, bersama ini disampaikan Berita Acara Penarikan Perangkat Jaringan dengan rincian sebagai berikut :`;
      const introLines = doc.splitTextToSize(introText, contentWidth);
      doc.text(introLines, marginX, y, { align: "justify", maxWidth: contentWidth });
      y += introLines.length * 4.7 + 3;

      const body = entries.map((entry, i) => [
        `${i + 1}.`,
        DEVICE_CONFIG[entry.type].label,
        String(entry.item.nomor || "-"),
        titleOf(entry.type, entry.item),
        String(entry.item.tarikan_dari || "-"),
        conditionOf(entry.type, entry.item) || "-",
      ]);

      doc.autoTable({
        startY: y,
        head: [["No", "Jenis Perangkat", "Nomor", "Nama / Merek", "Tarikan Dari", "Kondisi"]],
        body,
        theme: "grid",
        margin: { left: marginX, right: marginX, top: 30, bottom: 28 },
        styles: {
          font: "helvetica",
          fontSize: 8.5,
          textColor: [20, 20, 20],
          lineColor: [45, 45, 45],
          lineWidth: 0.25,
          cellPadding: { top: 2.6, right: 2.5, bottom: 2.6, left: 2.5 },
          valign: "middle",
        },
        headStyles: {
          fillColor: [248, 250, 252],
          textColor: [15, 23, 42],
          fontStyle: "bold",
          halign: "center",
          lineColor: [45, 45, 45],
          lineWidth: 0.3,
        },
        columnStyles: {
          0: { halign: "center", cellWidth: 10 },
          1: { halign: "left", cellWidth: 28 },
          2: { halign: "center", cellWidth: 16 },
          3: { halign: "left" },
          4: { halign: "left", cellWidth: 36 },
          5: { halign: "center", cellWidth: 20, fontStyle: "bold" },
        },
        didDrawPage: (data) => {
          if (data.pageNumber > 1) {
            drawPertaminaLetterhead(doc, pageWidth, pageHeight, logoAsset);
          }
        },
      });

      y = (doc.lastAutoTable?.finalY || y) + 7;

      if (notes) {
        const noteLines = doc.splitTextToSize(`Keterangan : ${notes}`, contentWidth);
        if (y + noteLines.length * 4.6 + 50 > pageHeight - 28) {
          doc.addPage();
          drawPertaminaLetterhead(doc, pageWidth, pageHeight, logoAsset);
          y = 32;
        }
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.2);
        doc.text(noteLines, marginX, y);
        y += noteLines.length * 4.6 + 4;
      }

      const closingText = "Demikian Berita Acara Penarikan Perangkat Jaringan ini dibuat dengan sebenar-benarnya untuk dapat dipergunakan sebagaimana mestinya. Atas perhatian dan kerjasamanya diucapkan terima kasih.";
      const closingLines = doc.splitTextToSize(closingText, contentWidth);

      if (y + closingLines.length * 4.7 + 44 > pageHeight - 28) {
        doc.addPage();
        drawPertaminaLetterhead(doc, pageWidth, pageHeight, logoAsset);
        y = 32;
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text(closingLines, marginX, y, { align: "justify", maxWidth: contentWidth });
      y += closingLines.length * 4.7 + 9;

      const leftSignX = marginX;
      const rightSignX = pageWidth - marginX - 55;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.text("Mengetahui / Penanggung Jawab,", leftSignX, y);
      doc.text("Petugas Penarikan,", rightSignX, y);

      y += 24;
      doc.setFont("helvetica", "bold");
      doc.setLineWidth(0.3);

      if (approver) {
        doc.text(approver, leftSignX, y);
        doc.line(leftSignX, y + 1, leftSignX + Math.max(42, doc.getTextWidth(approver)), y + 1);
      } else {
        doc.text("( _______________________ )", leftSignX, y);
      }

      doc.text(pic, rightSignX, y);
      doc.line(rightSignX, y + 1, rightSignX + Math.max(36, doc.getTextWidth(pic)), y + 1);

      for (let i = 0; i < entries.length; i++) {
        const entry = entries[i];
        const slot = i % 4;
        if (slot === 0) {
          doc.addPage();
          drawPertaminaLetterhead(doc, pageWidth, pageHeight, logoAsset);

          doc.setFont("helvetica", "bold");
          doc.setFontSize(10.5);
          doc.setTextColor(20, 20, 20);
          doc.text("LAMPIRAN DOKUMENTASI FOTO PENARIKAN PERANGKAT", marginX, 29);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8.5);
          doc.setTextColor(75, 85, 99);
          doc.text(`No. ${number}  |  Tanggal: ${tanggalIndo}  |  Lokasi: ${location}`, marginX, 34);
        }

        const dataUrl = await readImage(entry.file);
        const dim = await imageDimensions(dataUrl);
        let format = entry.file.type === "image/png" ? "PNG" : "JPEG";
        let pdfImage = dataUrl;

        if (entry.file.type === "image/webp" || quality < 0.94) {
          const image = new Image();
          image.src = dataUrl;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          canvas.getContext("2d").drawImage(image, 0, 0);
          pdfImage = canvas.toDataURL("image/jpeg", quality);
          format = "JPEG";
        }

        const col = slot % 2;
        const row = Math.floor(slot / 2);
        const boxW = 81;
        const boxH = 82;
        const x = marginX + col * 89;
        const top = 39 + row * 114;

        const scale = Math.min(boxW / dim.width, boxH / dim.height);
        const iw = dim.width * scale;
        const ih = dim.height * scale;

        doc.setDrawColor(160, 175, 190);
        doc.setLineWidth(0.25);
        doc.rect(x, top, boxW, boxH);
        doc.addImage(pdfImage, format, x + (boxW - iw) / 2, top + (boxH - ih) / 2, iw, ih);

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(20, 20, 20);
        const title = `${i + 1}. ${DEVICE_CONFIG[entry.type].label} - ${titleOf(entry.type, entry.item)}`;
        doc.text(doc.splitTextToSize(title, boxW), x, top + boxH + 4.5);

        doc.setFont("helvetica", "normal");
        doc.setFontSize(7.5);
        doc.setTextColor(55, 65, 81);
        doc.text(doc.splitTextToSize(`Lokasi: ${entry.item.tarikan_dari || "-"} (${conditionOf(entry.type, entry.item) || "-"})`, boxW), x, top + boxH + 11.5);
      }

      const pages = doc.internal.getNumberOfPages();
      for (let n = 1; n <= pages; n++) {
        doc.setPage(n);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(7);
        doc.setTextColor(100, 116, 139);
        doc.text(`Dokumen Resmi PT Pertamina Patra Niaga RU II Dumai • Halaman ${n} dari ${pages}`, marginX, pageHeight - 3.5);
      }

      const filename = "berita-acara-" + date + "-" + number.replace(/[^a-z0-9_-]/gi, "_").slice(0, 40) + ".pdf";
      doc.save(filename);
      showMessage("success", "PDF berhasil dibuat", `${entries.length} perangkat dan ${entries.length} foto telah dimasukkan ke PDF.`);
    } catch (error) {
      console.error(error);
      showMessage("error", "Gagal membuat PDF", error.message || "Terjadi kesalahan saat memproses foto.");
    } finally {
      button.disabled = false;
      button.innerHTML = '<i class="bi bi-file-earmark-pdf"></i> Buat PDF Berita Acara';
    }
  }

  byId("ba-items").addEventListener("change", (e) => {
    const checkbox = e.target.closest("input[data-key]");
    if (!checkbox) return;
    const key = checkbox.dataset.key;
    if (checkbox.checked) {
      const row = pickerRows.find(({ type, item }) => keyOf(type, item.rowNumber) === key);
      if (row && !selected.has(key)) selected.set(key, { type: row.type, item: { ...row.item }, file: null, url: null });
    } else {
      remove(key);
    }
    renderPicker();
    renderSelected();
  });

  byId("ba-selected").addEventListener("click", (e) => {
    const button = e.target.closest("button[data-remove]");
    if (button) remove(button.dataset.remove);
  });

  byId("ba-selected").addEventListener("change", (e) => {
    const input = e.target.closest("input[data-photo]");
    if (!input) return;
    const entry = selected.get(input.dataset.photo);
    const file = input.files?.[0];
    if (!entry || !file) return;
    const maxMb = Math.max(1, Number(getCfg().max_photo_mb) || 5);
    if (!photoFormats.includes(file.type) || file.size > maxMb * 1024 * 1024) {
      showMessage("warning", "Foto tidak sesuai", `Gunakan JPG, PNG, atau WebP maksimal ${maxMb} MB.`);
      input.value = "";
      return;
    }
    if (entry.url) URL.revokeObjectURL(entry.url);
    entry.file = file;
    entry.url = URL.createObjectURL(file);
    renderSelected();
  });

  byId("ba-type").addEventListener("change", renderPicker);
  byId("ba-search").addEventListener("input", renderPicker);
  byId("ba-load").addEventListener("click", loadAll);
  byId("ba-clear").addEventListener("click", clearSelection);
  byId("make-ba").addEventListener("click", makePDF);

  const today = new Date();
  byId("ba-date").value = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, "0"), String(today.getDate()).padStart(2, "0")].join("-");

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", enhanceBaFormUI);
  } else {
    enhanceBaFormUI();
  }

  loadPertaminaLogo();

  window.addEventListener("beforeunload", () => {
    selected.forEach((e) => {
      if (e.url) URL.revokeObjectURL(e.url);
    });
  });

  window.refreshBaAssets = () => {
    enhanceBaFormUI();
    if (isAdmin()) loadAll();
  };
})();
