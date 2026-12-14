function installStatus(row) {
  const val = String(row?.status_pemasangan || row?.status_penarikan || "")
    .trim()
    .toUpperCase();
  return val === "SUDAH PENARIKAN" || val === "SUDAH PENARIKKAN" || val === "TERPASANG" || val === "SUDAH TERPASANG" ? "SUDAH PENARIKAN" : "BELUM PENARIKAN";
}

function ensureInstallFilterButtons() {
  const filtersBox = el("filters");
  if (!filtersBox) return;

  if (!filtersBox.querySelector('[data-filter="SUDAH PENARIKAN"]')) {
    const btnDone = document.createElement("button");
    btnDone.dataset.filter = "SUDAH PENARIKAN";
    btnDone.textContent = "SUDAH PENARIKAN";
    btnDone.addEventListener("click", () => {
      state.filter = "SUDAH PENARIKAN";
      currentPage = 1;
      filtersBox.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.filter === "SUDAH PENARIKAN"));
      table();
    });
    filtersBox.appendChild(btnDone);
  }

  if (!filtersBox.querySelector('[data-filter="BELUM PENARIKAN"]')) {
    const btnPending = document.createElement("button");
    btnPending.dataset.filter = "BELUM PENARIKAN";
    btnPending.textContent = "BELUM PENARIKAN";
    btnPending.addEventListener("click", () => {
      state.filter = "BELUM PENARIKAN";
      currentPage = 1;
      filtersBox.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.filter === "BELUM PENARIKAN"));
      table();
    });
    filtersBox.appendChild(btnPending);
  }
}

function switchType(type) {
  if (!DEVICE_CONFIG[type]) return;
  state.type = type;
  currentPage = 1;
  state.rows = [];
  state.filter = "ALL";
  el("search").value = "";
  el("title").textContent = "Daftar " + config().label + " Penarikan Pasca Penggantian Baru";
  el("total-label").textContent = "TOTAL " + config().label.toUpperCase();
  el("sheet-info").textContent = "Tab: " + config().label + " (Baris " + config().row + "+)";
  el("table-title").textContent = "Rekap data " + config().label + " tersimpan";
  el("footer").textContent = "Satu File Spreadsheet • Tab Aktif: " + config().label;
  el("thead").innerHTML =
    "<tr><th>BARIS</th>" +
    config()
      .fields.map((f) => "<th>" + safe(f[1]) + "</th>")
      .join("") +
    "<th>AKSI</th></tr>";

  ensureInstallFilterButtons();

  document.querySelectorAll("#tabs button").forEach((b) => b.classList.toggle("active", b.dataset.type === type));
  document.querySelectorAll("#filters button").forEach((b) => b.classList.toggle("active", b.dataset.filter === "ALL"));
  resetForm();
  stats();
  load();
}

function status(row) {
  return String(row[state.type === "switch" ? "kelayakan" : "kondisi"] || "").toUpperCase();
}

function stats() {
  const n = state.rows.length;
  const g = state.rows.filter((r) => status(r) === "BAGUS").length;
  const b = state.rows.filter((r) => status(r) === "RUSAK").length;
  const done = state.rows.filter((r) => installStatus(r) === "SUDAH PENARIKAN").length;
  const remaining = Math.max(0, n - done);

  el("total").textContent = n;
  el("bagus").textContent = g;
  el("rusak").textContent = b;

  const gp = n ? Math.round((g * 100) / n) : 0;
  const bp = n ? Math.round((b * 100) / n) : 0;
  const ip = n ? Number(((done * 100) / n).toFixed(1)) : 0;

  el("bagus-pct").textContent = gp + "% dari total";
  el("rusak-pct").textContent = bp + "% dari total";
  el("fill-bagus").style.width = gp + "%";
  el("fill-rusak").style.width = bp + "%";

  if (el("sheet-info")) {
    el("sheet-info").textContent = `Tab: ${config().label} • Sudah Penarikan: ${done}/${n} (${ip}%) • Belum Penarikan: ${remaining}`;
  }

  // Tandai dashboard agar memuat ulang persentase terbaru saat dibuka kembali
  if (typeof overviewState !== "undefined") {
    overviewState.initialized = false;
  }
}
