function installStatus(row) {
  const val = String(row?.status_pemasangan || "")
    .trim()
    .toUpperCase();
  return val === "TERPASANG" || val === "SUDAH TERPASANG" ? "TERPASANG" : "BELUM TERPASANG";
}

function ensureInstallFilterButtons() {
  const filtersBox = el("filters");
  if (!filtersBox) return;

  if (!filtersBox.querySelector('[data-filter="TERPASANG"]')) {
    const btnInstalled = document.createElement("button");
    btnInstalled.dataset.filter = "TERPASANG";
    btnInstalled.textContent = "TERPASANG";
    btnInstalled.addEventListener("click", () => {
      state.filter = "TERPASANG";
      currentPage = 1;
      filtersBox.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.filter === "TERPASANG"));
      table();
    });
    filtersBox.appendChild(btnInstalled);
  }

  if (!filtersBox.querySelector('[data-filter="BELUM TERPASANG"]')) {
    const btnUninstalled = document.createElement("button");
    btnUninstalled.dataset.filter = "BELUM TERPASANG";
    btnUninstalled.textContent = "BELUM TERPASANG";
    btnUninstalled.addEventListener("click", () => {
      state.filter = "BELUM TERPASANG";
      currentPage = 1;
      filtersBox.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b.dataset.filter === "BELUM TERPASANG"));
      table();
    });
    filtersBox.appendChild(btnUninstalled);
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
  const installed = state.rows.filter((r) => installStatus(r) === "TERPASANG").length;
  const remaining = Math.max(0, n - installed);

  el("total").textContent = n;
  el("bagus").textContent = g;
  el("rusak").textContent = b;

  const gp = n ? Math.round((g * 100) / n) : 0;
  const bp = n ? Math.round((b * 100) / n) : 0;
  const ip = n ? Number(((installed * 100) / n).toFixed(1)) : 0;

  el("bagus-pct").textContent = gp + "% dari total";
  el("rusak-pct").textContent = bp + "% dari total";
  el("fill-bagus").style.width = gp + "%";
  el("fill-rusak").style.width = bp + "%";

  if (el("sheet-info")) {
    el("sheet-info").textContent = `Tab: ${config().label} • Terpasang: ${installed}/${n} (${ip}%) • Sisa: ${remaining}`;
  }

  // Tandai dashboard agar memuat ulang persentase terbaru saat dibuka kembali
  if (typeof overviewState !== "undefined") {
    overviewState.initialized = false;
  }
}
