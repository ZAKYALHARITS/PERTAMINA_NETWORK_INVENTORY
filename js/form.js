function field([key, label, kind]) {
  if (kind === "status") {
    return `<fieldset><legend>${safe(label)}</legend><div class="choices"><label><input type="radio" name="${key}" value="BAGUS" required><span>BAGUS</span></label><label><input type="radio" name="${key}" value="RUSAK" required><span>RUSAK</span></label></div></fieldset>`;
  }
  if (kind === "install-status") {
    return `<label class="field">${safe(label)}<select name="${key}" required><option value="BELUM PENARIKAN" selected>BELUM PENARIKAN</option><option value="SUDAH PENARIKAN">SUDAH PENARIKAN</option></select></label>`;
  }
  if (opts[kind]) {
    return `<label class="field">${safe(label)}<select name="${key}" required><option value="">-- Pilih ${safe(label)} --</option>${opts[kind].map((v) => `<option value="${safe(v)}">${safe(v)}</option>`).join("")}</select></label>`;
  }
  if (kind === "port") {
    return `<label class="field">${safe(label)}<input name="${key}" list="ports" placeholder="Contoh: 24 PORT" required><datalist id="ports"><option value="8 PORT"><option value="24 PORT"><option value="48 PORT"><option value="64 PORT"></datalist></label>`;
  }
  return `<label class="field">${safe(label)}<input name="${key}" type="${kind === "number" ? "number" : "text"}" ${kind === "number" ? 'min="1"' : ""} placeholder="Masukkan ${safe(label)}" required></label>`;
}

function resetForm() {
  state.edit = null;
  el("fields").innerHTML = config().fields.map(field).join("");
  el("edit-banner").hidden = true;
  el("form-title").textContent = "Input data " + config().label + " baru";
  el("form-desc").textContent = "Data masuk ke tab " + config().label;
  el("submit").textContent = "Simpan ke Google Sheet";

  const formEls = el("asset-form").elements;
  if (state.type === "ap" && formEls.kelengkapan) {
    formEls.kelengkapan.value = "POE DAN POWER LENGKAP";
  }
  if (formEls.status_pemasangan) {
    formEls.status_pemasangan.value = "BELUM PENARIKAN";
  }
  setNumber();
}

function setNumber() {
  if (state.edit !== null) return;
  const input = el("asset-form").elements.nomor;
  if (input && !input.value) {
    input.value = Math.max(0, ...state.rows.map((r) => Number(r.nomor) || 0)) + 1;
  }
}

function editRow(number) {
  if (!state.verified) return;
  const row = state.rows.find((r) => Number(r.rowNumber) === number);
  if (!row) return;
  state.edit = number;

  for (const [key, , kind] of config().fields) {
    const controls = el("asset-form").elements[key];
    if (!controls) continue;

    if (kind === "status") {
      for (const input of controls) {
        input.checked = input.value === row[key];
      }
    } else {
      let value = row[key] || "";
      if (kind === "install-status") {
        const rawStatus = String(value).trim().toUpperCase();
        if (rawStatus === "SUDAH PENARIKAN" || rawStatus === "SUDAH PENARIKKAN" || rawStatus === "TERPASANG" || rawStatus === "SUDAH TERPASANG") {
          value = "SUDAH PENARIKAN";
        } else if (!rawStatus || rawStatus === "BELUM PENARIKAN" || rawStatus === "BELUM PENARIKKAN" || rawStatus === "BELUM TERPASANG") {
          value = "BELUM PENARIKAN";
        } else {
          value = rawStatus;
        }
      }

      if (controls.tagName === "SELECT" && value && !Array.from(controls.options).some((o) => o.value === value)) {
        controls.add(new Option(value, value));
      }
      controls.value = value;
    }
  }

  el("edit-label").textContent = "Mengedit " + config().label + " baris " + number;
  el("edit-banner").hidden = false;
  el("form-title").textContent = "Edit " + config().label + " (Baris " + number + ")";
  el("submit").textContent = "Update Baris " + number;
  el("form-card").scrollIntoView({ behavior: "smooth" });
}
