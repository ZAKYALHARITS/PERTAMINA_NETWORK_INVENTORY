/* ============================================================
   ASSET NETWORK INVENTORY
   PT PERTAMINA PATRA NIAGA
   REFINERY UNIT II DUMAI

   DASHBOARD.JS

   FEATURES:
- AUTO DASHBOARD AFTER LOGIN
- GOOGLE SHEETS DATA (SWITCH, ACCESS POINT, INDOOR RACK)
- PULLOUT (PENARIKAN) PROGRESS & TARGET MANAGER (SIDEBAR MENU)
- LIVE PERCENTAGE & REMAINING UNIT CALCULATION
- INTERACTIVE EXPLODED PIE CHART
- SEARCH, FILTER, PAGINATION, DARK/LIGHT MODE
============================================================ */

let dashboardOpen = false;
let installationManagerOpen = false;

const overviewState = {
  rows: [],
  page: 1,
  size: 10,
  initialized: false,
  results: null,
  installSummary: null,
  loading: false,
  sequence: 0,
  lastUpdated: 0,
  role: "USER",
  managerFilter: "all",
  managerSearch: "",
};

const DASHBOARD_TYPES = ["switch", "ap", "rack"];

const DASHBOARD_TYPE_LABELS = {
  switch: "Switch",
  ap: "Access Point (AP)",
  rack: "Indoor Rack",
};

const STATUS_PENARIKAN_DONE = "SUDAH PENARIKAN";
const STATUS_PENARIKAN_PENDING = "BELUM PENARIKAN";

const dashEl = (id) => document.getElementById(id);

/* ============================================================
   HTML ESCAPE
============================================================ */

function overviewEscape(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character],
  );
}

/* ============================================================
   SESSION & API RESOLVERS
============================================================ */

function getStoredInventorySession() {
  if (typeof inventorySession !== "undefined" && inventorySession && inventorySession.token) {
    return inventorySession;
  }
  for (const store of [sessionStorage, localStorage]) {
    try {
      const raw = store.getItem("inventory_session");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.token) return parsed;
      }
    } catch (_) {}
  }
  return null;
}

function resolveInventoryApiUrl() {
  if (typeof scriptURL !== "undefined" && scriptURL) return scriptURL;
  if (typeof SCRIPT_URL !== "undefined" && SCRIPT_URL) return SCRIPT_URL;
  if (typeof API_URL !== "undefined" && API_URL) return API_URL;
  return "";
}

function resolveSessionToken() {
  const sess = getStoredInventorySession();
  if (sess?.token) return sess.token;

  const keys = ["pertamina_token", "session_token", "auth_token", "token"];
  for (const key of keys) {
    const val = sessionStorage.getItem(key) || localStorage.getItem(key);
    if (val) return val;
  }
  return "";
}

async function postInventoryAction(payload) {
  const url = resolveInventoryApiUrl();
  const token = resolveSessionToken();
  if (!url) throw new Error("URL Web App Apps Script (scriptURL) tidak ditemukan.");
  if (!token) throw new Error("Sesi login tidak ditemukan. Silakan login ulang.");

  const body = new URLSearchParams(Object.assign({ token }, payload));
  const res = await fetch(url, { method: "POST", body });
  const json = await res.json();
  if (json.status !== "success") {
    throw new Error(json.message || "Operasi gagal diproses.");
  }
  return json;
}

/* ============================================================
   DEVICE & STATUS PENARIKAN HELPERS
============================================================ */

function dashboardStatus(type, row) {
  const field = type === "switch" ? "kelayakan" : "kondisi";
  return String(row[field] || "")
    .trim()
    .toUpperCase();
}

function dashboardInstallStatus(row) {
  const raw = String(row?.status_pemasangan || row?.status_penarikan || "")
    .trim()
    .toUpperCase();

  const isDone = raw === "SUDAH PENARIKAN" || raw === "SUDAH PENARIKKAN" || raw === "TERPASANG" || raw === "SUDAH TERPASANG" || raw === "INSTALLED";

  return isDone ? STATUS_PENARIKAN_DONE : STATUS_PENARIKAN_PENDING;
}

function detectDashboardAdmin(results) {
  const sess = getStoredInventorySession();
  if (sess?.role) {
    overviewState.role = String(sess.role).toUpperCase();
    return overviewState.role === "ADMIN";
  }

  const fromApi = results?.find((r) => r.role)?.role;
  if (fromApi) {
    overviewState.role = String(fromApi).toUpperCase();
    return overviewState.role === "ADMIN";
  }

  const roleText = (dashEl("profile-role")?.textContent || dashEl("account-role")?.textContent || dashEl("role-label")?.textContent || "").trim().toUpperCase();

  if (roleText.includes("ADMIN")) return true;
  if (document.body.classList.contains("is-admin")) return true;
  return overviewState.role === "ADMIN";
}

function formatPercent(doneCount, total) {
  if (!total || total <= 0) return 0;
  const pct = (doneCount * 100) / total;
  return Number.isInteger(pct) ? pct : Number(pct.toFixed(1));
}

function computeDashboardInstallation(results, serverSummary = null) {
  const summary = {};
  let overallSheetTotal = 0;
  let overallTargetTotal = 0;
  let overallDone = 0;

  DASHBOARD_TYPES.forEach((type) => {
    const found = results.find((item) => item.type === type);
    const rows = found?.rows || [];
    const srv = serverSummary?.[type] || found?.installation || {};

    const tercatatSheet = rows.length;
    const tambahanRencana = Number.isFinite(Number(srv.tambahan_rencana)) ? Number(srv.tambahan_rencana) : 0;
    const totalTarget = tercatatSheet + tambahanRencana;

    const sheetDone = rows.filter((r) => dashboardInstallStatus(r) === STATUS_PENARIKAN_DONE).length;
    const serverDoneRaw = srv.sudah_penarikan !== undefined && srv.sudah_penarikan !== null ? Number(srv.sudah_penarikan) : srv.terpasang !== undefined && srv.terpasang !== null ? Number(srv.terpasang) : null;

    let sudahPenarikan = serverDoneRaw !== null && Number.isFinite(serverDoneRaw) ? Math.max(serverDoneRaw, sheetDone) : sheetDone;
    sudahPenarikan = Math.max(0, Math.min(sudahPenarikan, totalTarget));

    const belumPenarikan = Math.max(0, totalTarget - sudahPenarikan);
    const persen = formatPercent(sudahPenarikan, totalTarget);

    summary[type] = {
      type,
      label: DASHBOARD_TYPE_LABELS[type] || type.toUpperCase(),
      tercatatSheet,
      tambahanRencana,
      total: totalTarget,
      terpasang: sudahPenarikan,
      belumTerpasang: belumPenarikan,
      persen,
    };

    overallSheetTotal += tercatatSheet;
    overallTargetTotal += totalTarget;
    overallDone += sudahPenarikan;
  });

  const overallRemaining = Math.max(0, overallTargetTotal - overallDone);
  summary.overall = {
    tercatatSheet: overallSheetTotal,
    total: overallTargetTotal,
    terpasang: overallDone,
    belumTerpasang: overallRemaining,
    persen: formatPercent(overallDone, overallTargetTotal),
  };

  return summary;
}

/* ============================================================
   SCOPED STYLES FOR PENARIKAN DASHBOARD & SIDEBAR MANAGER
============================================================ */

function injectInstallationStyles() {
  if (document.getElementById("install-progress-styles")) return;

  const style = document.createElement("style");
  style.id = "install-progress-styles";
  style.textContent = `
    .install-progress-panel {
      margin: 18px 0 22px;
      padding: 18px 20px;
      border-radius: 16px;
      background: rgba(14, 30, 48, 0.88);
      border: 1px solid rgba(110, 175, 225, 0.2);
    }

    .install-progress-head {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 14px;
    }

    .install-progress-head h3 {
      margin: 0;
      font-size: 16px;
      font-weight: 700;
      color: #f1f8ff;
    }

    .install-progress-head p {
      margin: 3px 0 0;
      font-size: 12px;
      color: #9dc0da;
    }

    .install-head-actions {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
    }

    .install-overall-badge {
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      background: rgba(22, 198, 160, 0.16);
      color: #3be8c3;
      border: 1px solid rgba(22, 198, 160, 0.35);
    }

    .install-manage-shortcut {
      padding: 6px 12px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      border: 1px solid rgba(56, 189, 248, 0.45);
      background: rgba(14, 165, 233, 0.18);
      color: #7dd3fc;
      cursor: pointer;
    }

    .install-manage-shortcut:hover {
      background: rgba(14, 165, 233, 0.3);
    }

    .install-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
    }

    .install-card {
      padding: 14px 16px;
      border-radius: 14px;
      background: rgba(9, 21, 35, 0.85);
      border: 1px solid rgba(125, 185, 230, 0.16);
    }

    .install-card-top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 8px;
    }

    .install-card-title {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #a8cbe4;
    }

    .install-card-pct {
      font-size: 18px;
      font-weight: 800;
      color: #38bdf8;
    }

    .install-card-numbers {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 12px;
      margin-bottom: 9px;
      color: #dceeff;
    }

    .install-card-numbers .rem {
      color: #fbbf24;
      font-weight: 600;
    }

    .install-card-sub {
      font-size: 11px;
      color: #8bb4d3;
      margin-bottom: 8px;
    }

    .install-track {
      height: 7px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.1);
      overflow: hidden;
    }

    .install-track > b {
      display: block;
      height: 100%;
      border-radius: 999px;
      background: linear-gradient(90deg, #0ea5e9, #16c6a0);
      transition: width 0.25s ease;
    }

    /* HALAMAN MENU SIDEBAR: PROGRES PENARIKAN */
    .install-page-head {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin-bottom: 18px;
    }

    .install-page-head h2 {
      margin: 4px 0;
    }

    .install-summary-strip {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }

    .install-stat-box {
      padding: 14px;
      border-radius: 12px;
      background: rgba(9, 21, 35, 0.85);
      border: 1px solid rgba(125, 185, 230, 0.18);
    }

    .install-stat-box span {
      display: block;
      font-size: 11px;
      font-weight: 700;
      color: #93bbd8;
      text-transform: uppercase;
    }

    .install-stat-box strong {
      display: block;
      margin-top: 6px;
      font-size: 22px;
      font-weight: 800;
      color: #f3f9ff;
    }

    .install-stat-box small {
      display: block;
      margin-top: 4px;
      font-size: 11px;
      color: #7dd3fc;
    }

    .install-editor-grid {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 16px;
    }

    .install-editor-card {
      padding: 16px;
      border-radius: 14px;
      background: rgba(11, 25, 42, 0.92);
      border: 1px solid rgba(125, 185, 230, 0.22);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }

    .install-editor-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .install-editor-header h4 {
      margin: 0;
      font-size: 15px;
      font-weight: 800;
      color: #f1f8ff;
    }

    .install-editor-pct {
      font-size: 20px;
      font-weight: 800;
      color: #2ce6be;
    }

    .install-meta-row {
      display: flex;
      justify-content: space-between;
      font-size: 12px;
      color: #a8cbe4;
      padding: 6px 10px;
      border-radius: 8px;
      background: rgba(255, 255, 255, 0.04);
    }

    .install-control-group {
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .install-control-group label {
      font-size: 11px;
      font-weight: 700;
      color: #b7d7ee;
    }

    .install-stepper {
      display: flex;
      align-items: center;
      gap: 6px;
    }

    .install-stepper button {
      width: 34px;
      height: 36px;
      border-radius: 8px;
      border: 1px solid rgba(130, 190, 235, 0.3);
      background: rgba(255, 255, 255, 0.07);
      color: #f1f8ff;
      font-weight: 800;
      font-size: 16px;
      cursor: pointer;
    }

    .install-stepper button:hover {
      background: rgba(14, 165, 233, 0.25);
    }

    .install-stepper input {
      flex: 1;
      min-width: 0;
      height: 36px;
      text-align: center;
      border-radius: 8px;
      border: 1px solid rgba(130, 190, 235, 0.32);
      background: rgba(6, 15, 26, 0.95);
      color: #ffffff;
      font-weight: 800;
      font-size: 14px;
    }

    .install-save-bar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px;
      border-radius: 12px;
      background: rgba(14, 165, 233, 0.1);
      border: 1px solid rgba(56, 189, 248, 0.28);
      margin-bottom: 22px;
    }

    .install-save-bar span {
      font-size: 12px;
      color: #cbe6fa;
    }

    .install-save-btn {
      padding: 10px 18px;
      border: 0;
      border-radius: 10px;
      background: linear-gradient(135deg, #0ea5e9, #0284c7);
      color: #fff;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }

    .install-save-btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }

    .install-device-list-box {
      margin-top: 8px;
    }

    .install-device-toolbar {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin: 10px 0 12px;
    }

    .install-device-toolbar input,
    .install-device-toolbar select {
      padding: 8px 12px;
      border-radius: 9px;
      border: 1px solid rgba(130, 190, 235, 0.28);
      background: rgba(7, 17, 29, 0.9);
      color: #f3f9ff;
      font-size: 12px;
    }

    .install-device-toolbar input {
      flex: 1;
      min-width: 200px;
    }

    .install-toggle-row-btn {
      padding: 4px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      cursor: pointer;
      border: 1px solid transparent;
    }

    .install-pill {
      display: inline-block;
      padding: 3px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.02em;
    }

    .install-pill-yes {
      background: rgba(22, 198, 160, 0.16);
      color: #2ce6be;
      border-color: rgba(22, 198, 160, 0.35);
    }

    .install-pill-no {
      background: rgba(251, 191, 36, 0.14);
      color: #fbbf24;
      border-color: rgba(251, 191, 36, 0.32);
    }

    /* LIGHT MODE */
    html[data-theme="light"] .install-progress-panel,
    html[data-theme="light"] .install-editor-card,
    html[data-theme="light"] .install-stat-box {
      background: #f8fbff;
      border-color: #cfe0ee;
    }

    html[data-theme="light"] .install-progress-head h3,
    html[data-theme="light"] .install-editor-header h4,
    html[data-theme="light"] .install-stat-box strong {
      color: #102d47;
    }

    html[data-theme="light"] .install-progress-head p,
    html[data-theme="light"] .install-stat-box span {
      color: #4f6f8a;
    }

    html[data-theme="light"] .install-card {
      background: #ffffff;
      border-color: #d7e6f2;
    }

    html[data-theme="light"] .install-card-title,
    html[data-theme="light"] .install-control-group label,
    html[data-theme="light"] .install-meta-row {
      color: #2c4e6b;
    }

    html[data-theme="light"] .install-card-numbers {
      color: #173b59;
    }

    html[data-theme="light"] .install-stepper input,
    html[data-theme="light"] .install-device-toolbar input,
    html[data-theme="light"] .install-device-toolbar select {
      background: #ffffff;
      border-color: #bfd5e6;
      color: #102d47;
    }

    html[data-theme="light"] .install-stepper button {
      background: #eef5fb;
      color: #102d47;
      border-color: #bfd5e6;
    }

    html[data-theme="light"] .install-pill-yes {
      background: #dcfce7;
      color: #15803d;
      border-color: #86efac;
    }

    html[data-theme="light"] .install-pill-no {
      background: #fef3c7;
      color: #b45309;
      border-color: #fcd34d;
    }

    @media (max-width: 960px) {
      .install-grid,
      .install-editor-grid {
        grid-template-columns: 1fr;
      }
      .install-summary-strip {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `;
  document.head.appendChild(style);
}

/* ============================================================
   RENDER PENARIKAN CARD IN MAIN DASHBOARD
============================================================ */

function renderDashboardInstallation(results, serverSummary = null) {
  injectInstallationStyles();

  const kpiBox = dashEl("dashboard-cards");
  if (!kpiBox) return;

  let panel = dashEl("installation-progress-panel");
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "installation-progress-panel";
    panel.className = "install-progress-panel";
    kpiBox.insertAdjacentElement("afterend", panel);
  }

  const stats = computeDashboardInstallation(results, serverSummary);
  const isAdmin = detectDashboardAdmin(results);

  const cardsHtml = DASHBOARD_TYPES.map((type) => {
    const item = stats[type];
    const extraNote = item.tambahanRencana > 0 ? `Sheet: ${item.tercatatSheet} + Tambahan Rencana: ${item.tambahanRencana} unit` : `Tercatat di sheet ${item.label}: ${item.tercatatSheet} unit`;

    return `
      <div class="install-card">
        <div class="install-card-top">
          <span class="install-card-title">${overviewEscape(item.label)}</span>
          <span class="install-card-pct">${item.persen}%</span>
        </div>
        <div class="install-card-numbers">
          <span>Sudah Penarikan: <strong>${item.terpasang} / ${item.total}</strong> unit</span>
          <span class="rem">Belum Penarikan: ${item.belumTerpasang} unit</span>
        </div>
        <div class="install-card-sub">${overviewEscape(extraNote)}</div>
        <div class="install-track">
          <b style="width:${item.persen}%"></b>
        </div>
      </div>
    `;
  }).join("");

  const shortcutBtn = isAdmin
    ? `<button type="button" id="dash-open-install-menu" class="install-manage-shortcut">
         <i class="bi bi-sliders2-vertical"></i> Atur Progres & Tambah Unit
       </button>`
    : "";

  panel.innerHTML = `
    <div class="install-progress-head">
      <div>
        <h3>Progres Penarikan Perangkat Jaringan</h3>
        <p>Persentase unit sudah penarikan dan sisa perangkat yang belum penarikan per kategori</p>
      </div>
      <div class="install-head-actions">
        <span class="install-overall-badge">
          Sudah Penarikan: ${stats.overall.terpasang}/${stats.overall.total} (${stats.overall.persen}%) • Belum Penarikan: ${stats.overall.belumTerpasang}
        </span>
        ${shortcutBtn}
      </div>
    </div>
    <div class="install-grid">${cardsHtml}</div>
  `;

  dashEl("dash-open-install-menu")?.addEventListener("click", openInstallationManager);
}

/* ============================================================
   SIDEBAR MENU: PENGATURAN PROGRES PENARIKAN (3 SHEET)
============================================================ */

function renderInstallationManager(results, serverSummary = null) {
  injectInstallationStyles();

  const panelSection = dashEl("installation-panel");
  if (panelSection) {
    const kicker = panelSection.querySelector(".ba-kicker");
    const heading = panelSection.querySelector(".install-page-head h2");
    const desc = panelSection.querySelector(".install-page-head p");
    if (kicker) kicker.innerHTML = '<i class="bi bi-sliders2-vertical"></i> KONTROL PENARIKAN • 3 SHEET AKTIF';
    if (heading) heading.textContent = "Pengaturan Progres Penarikan Perangkat";
    if (desc) {
      desc.innerHTML =
        "Data diambil dari sheet <strong>Switch</strong>, <strong>Access Point</strong>, dan <strong>Indoor Rack</strong>. Atur jumlah sudah penarikan atau tambah rencana perangkat lagi untuk menghitung persentase secara langsung.";
    }
  }

  const container = dashEl("installation-manager-body");
  if (!container) return;

  const stats = computeDashboardInstallation(results, serverSummary);

  const editorCards = DASHBOARD_TYPES.map((type) => {
    const item = stats[type];
    return `
      <div class="install-editor-card" data-editor-card="${type}" data-sheet-count="${item.tercatatSheet}">
        <div class="install-editor-header">
          <h4>${overviewEscape(item.label)}</h4>
          <span class="install-editor-pct" data-live-pct="${type}">${item.persen}%</span>
        </div>

        <div class="install-meta-row">
          <span>Data di Sheet: <strong>${item.tercatatSheet} unit</strong></span>
          <span>Belum Penarikan: <strong style="color:#fbbf24" data-live-rem="${type}">${item.belumTerpasang} unit</strong></span>
        </div>

        <div class="install-track">
          <b data-live-bar="${type}" style="width:${item.persen}%"></b>
        </div>

        <div class="install-control-group">
          <label>Jumlah Sudah Penarikan (Unit)</label>
          <div class="install-stepper">
            <button type="button" data-step-target="installed-${type}" data-delta="-1">−</button>
            <input
              type="number"
              id="installed-${type}"
              min="0"
              max="${item.total}"
              step="1"
              data-field="installed"
              data-type="${type}"
              value="${item.terpasang}"
            />
            <button type="button" data-step-target="installed-${type}" data-delta="1">+</button>
          </div>
        </div>

        <div class="install-control-group">
          <label>Tambah Rencana Perangkat Lagi (+ Unit)</label>
          <div class="install-stepper">
            <button type="button" data-step-target="extra-${type}" data-delta="-1">−</button>
            <input
              type="number"
              id="extra-${type}"
              min="0"
              step="1"
              data-field="extra"
              data-type="${type}"
              value="${item.tambahanRencana}"
            />
            <button type="button" data-step-target="extra-${type}" data-delta="1">+</button>
          </div>
        </div>

        <div class="install-meta-row">
          <span>Total Target Penarikan</span>
          <strong data-live-target="${type}">${item.total} unit</strong>
        </div>
      </div>
    `;
  }).join("");

  const allDevices = results.flatMap((res) =>
    res.rows.map((r) => ({
      type: res.type,
      category: DASHBOARD_TYPE_LABELS[res.type],
      rowNumber: r.rowNumber,
      nomor: r.nomor || "-",
      name: res.type === "switch" ? r.nama_merek || "-" : r.nama_perangkat || r.merek || "-",
      location: r.tarikan_dari || "-",
      installStatus: dashboardInstallStatus(r),
    })),
  );

  const filteredDevices = allDevices.filter((d) => {
    const matchType = overviewState.managerFilter === "all" || d.type === overviewState.managerFilter;
    const q = overviewState.managerSearch.toLowerCase().trim();
    const matchQ = !q || [d.category, d.nomor, d.name, d.location, d.installStatus].join(" ").toLowerCase().includes(q);
    return matchType && matchQ;
  });

  container.innerHTML = `
    <div class="install-summary-strip">
      <div class="install-stat-box">
        <span>Data Tercatat di 3 Sheet</span>
        <strong>${stats.overall.tercatatSheet} Unit</strong>
        <small>Switch • Access Point • Indoor Rack</small>
      </div>
      <div class="install-stat-box">
        <span>Total Target Penarikan</span>
        <strong id="mgr-overall-target">${stats.overall.total} Unit</strong>
        <small>Termasuk tambahan rencana</small>
      </div>
      <div class="install-stat-box">
        <span>Sudah Penarikan</span>
        <strong id="mgr-overall-installed" style="color:#2ce6be">${stats.overall.terpasang} Unit</strong>
        <small id="mgr-overall-pct">${stats.overall.persen}% selesai</small>
      </div>
      <div class="install-stat-box">
        <span>Belum Penarikan</span>
        <strong id="mgr-overall-rem" style="color:#fbbf24">${stats.overall.belumTerpasang} Unit</strong>
        <small>Sisa unit belum penarikan</small>
      </div>
    </div>

    <div class="install-editor-grid">${editorCards}</div>

    <div class="install-save-bar">
      <span>
        <i class="bi bi-info-circle"></i>
        Perubahan jumlah sudah penarikan otomatis memperbarui status penarikan di Google Sheets dan Dashboard Utama.
      </span>
      <button type="button" id="mgr-save-all-btn" class="install-save-btn">
        <i class="bi bi-check2-circle"></i> Simpan & Sinkronkan Persentase
      </button>
    </div>

    <div class="install-device-list-box">
      <h3>Daftar Perangkat dari 3 Sheet (Klik Status untuk Ubah Sudah / Belum Penarikan Per Unit)</h3>
      <div class="install-device-toolbar">
        <select id="mgr-filter-type">
          <option value="all" ${overviewState.managerFilter === "all" ? "selected" : ""}>Semua Sheet (3 Tab)</option>
          <option value="switch" ${overviewState.managerFilter === "switch" ? "selected" : ""}>Switch</option>
          <option value="ap" ${overviewState.managerFilter === "ap" ? "selected" : ""}>Access Point</option>
          <option value="rack" ${overviewState.managerFilter === "rack" ? "selected" : ""}>Indoor Rack</option>
        </select>
        <input type="search" id="mgr-search-device" placeholder="Cari perangkat atau lokasi dari 3 sheet..." value="${overviewEscape(overviewState.managerSearch)}" />
      </div>

      <div class="overview-table-scroll">
        <table>
          <thead>
            <tr>
              <th>BARIS</th>
              <th>KATEGORI</th>
              <th>NAMA PERANGKAT / MEREK</th>
              <th>LOKASI / TARIKAN</th>
              <th>STATUS PENARIKAN</th>
            </tr>
          </thead>
          <tbody id="mgr-device-tbody">
            ${
              filteredDevices
                .map((d) => {
                  const isDone = d.installStatus === STATUS_PENARIKAN_DONE;
                  return `
                    <tr>
                      <td>B${overviewEscape(d.rowNumber)}</td>
                      <td>${overviewEscape(d.category)}</td>
                      <td><strong>${overviewEscape(d.name)}</strong></td>
                      <td>${overviewEscape(d.location)}</td>
                      <td>
                        <button
                          type="button"
                          class="install-toggle-row-btn ${isDone ? "install-pill-yes" : "install-pill-no"}"
                          data-toggle-row="${d.rowNumber}"
                          data-toggle-type="${d.type}"
                          data-current-status="${d.installStatus}"
                          title="Klik untuk ubah status penarikan"
                        >
                          ${isDone ? "✓ SUDAH PENARIKAN" : "BELUM PENARIKAN"}
                        </button>
                      </td>
                    </tr>
                  `;
                })
                .join("") || `<tr><td colspan="5" class="empty">Tidak ada perangkat ditemukan.</td></tr>`
            }
          </tbody>
        </table>
      </div>
    </div>
  `;

  // Live recalculation saat input angka diubah
  function recalculateLivePreview() {
    let sumTarget = 0;
    let sumDone = 0;

    DASHBOARD_TYPES.forEach((type) => {
      const card = container.querySelector(`[data-editor-card="${type}"]`);
      const sheetCount = Number(card?.dataset.sheetCount || 0);
      const installedInput = dashEl(`installed-${type}`);
      const extraInput = dashEl(`extra-${type}`);

      const extraVal = Math.max(0, Math.floor(Number(extraInput?.value || 0)));
      const targetVal = sheetCount + extraVal;

      if (installedInput) {
        installedInput.max = String(targetVal);
      }

      let doneVal = Math.max(0, Math.floor(Number(installedInput?.value || 0)));
      if (doneVal > targetVal) {
        doneVal = targetVal;
        if (installedInput) installedInput.value = String(targetVal);
      }

      const remVal = Math.max(0, targetVal - doneVal);
      const pctVal = formatPercent(doneVal, targetVal);

      const pctEl = container.querySelector(`[data-live-pct="${type}"]`);
      const remEl = container.querySelector(`[data-live-rem="${type}"]`);
      const barEl = container.querySelector(`[data-live-bar="${type}"]`);
      const tgtEl = container.querySelector(`[data-live-target="${type}"]`);

      if (pctEl) pctEl.textContent = `${pctVal}%`;
      if (remEl) remEl.textContent = `${remVal} unit`;
      if (barEl) barEl.style.width = `${pctVal}%`;
      if (tgtEl) tgtEl.textContent = `${targetVal} unit`;

      sumTarget += targetVal;
      sumDone += doneVal;
    });

    const sumRem = Math.max(0, sumTarget - sumDone);
    const sumPct = formatPercent(sumDone, sumTarget);

    if (dashEl("mgr-overall-target")) dashEl("mgr-overall-target").textContent = `${sumTarget} Unit`;
    if (dashEl("mgr-overall-installed")) dashEl("mgr-overall-installed").textContent = `${sumDone} Unit`;
    if (dashEl("mgr-overall-pct")) dashEl("mgr-overall-pct").textContent = `${sumPct}% selesai`;
    if (dashEl("mgr-overall-rem")) dashEl("mgr-overall-rem").textContent = `${sumRem} Unit`;
  }

  container.querySelectorAll("[data-step-target]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = dashEl(btn.dataset.stepTarget);
      if (!input) return;
      const delta = Number(btn.dataset.delta || 0);
      const next = Math.max(0, Math.floor(Number(input.value || 0)) + delta);
      input.value = String(next);
      recalculateLivePreview();
    });
  });

  container.querySelectorAll('input[type="number"]').forEach((inp) => {
    inp.addEventListener("input", recalculateLivePreview);
  });

  // Simpan semua pengaturan ke Google Sheets
  dashEl("mgr-save-all-btn")?.addEventListener("click", async () => {
    const btn = dashEl("mgr-save-all-btn");
    btn.disabled = true;
    btn.textContent = "Menyimpan & Menyinkronkan...";

    try {
      let latestSummary = null;
      for (const type of DASHBOARD_TYPES) {
        const doneVal = Math.max(0, Math.floor(Number(dashEl(`installed-${type}`)?.value || 0)));
        const extraVal = Math.max(0, Math.floor(Number(dashEl(`extra-${type}`)?.value || 0)));

        const res = await postInventoryAction({
          action: "installation_save",
          type,
          jumlah_terpasang: String(doneVal),
          tambahan_rencana: String(extraVal),
        });
        if (res.summary) latestSummary = res.summary;
        if (typeof clearInventoryCache === "function") {
          clearInventoryCache(type);
        }
      }

      overviewState.installSummary = latestSummary;
      overviewState.initialized = false;

      if (typeof Swal !== "undefined") {
        Swal.fire({
          icon: "success",
          title: "Progres Penarikan Tersimpan",
          text: "Data 3 sheet dan persentase penarikan telah diperbarui.",
          timer: 1700,
          showConfirmButton: false,
        });
      }

      await loadAllThreeSheets(true);
    } catch (err) {
      console.error(err);
      if (typeof Swal !== "undefined") {
        Swal.fire("Gagal Menyimpan", String(err.message || err), "error");
      } else {
        alert("Gagal menyimpan: " + (err.message || err));
      }
    } finally {
      btn.disabled = false;
      btn.innerHTML = '<i class="bi bi-check2-circle"></i> Simpan & Sinkronkan Persentase';
    }
  });

  // Filter & Search tabel 3 sheet
  dashEl("mgr-filter-type")?.addEventListener("change", (e) => {
    overviewState.managerFilter = e.target.value;
    renderInstallationManager(results, serverSummary);
  });

  dashEl("mgr-search-device")?.addEventListener("input", (e) => {
    overviewState.managerSearch = e.target.value;
    renderInstallationManager(results, serverSummary);
  });

  // Toggle per baris perangkat (SUDAH PENARIKAN <-> BELUM PENARIKAN)
  container.querySelectorAll("[data-toggle-row]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const type = btn.dataset.toggleType;
      const rowNum = btn.dataset.toggleRow;
      const nextStatus = btn.dataset.currentStatus === STATUS_PENARIKAN_DONE ? STATUS_PENARIKAN_PENDING : STATUS_PENARIKAN_DONE;

      btn.disabled = true;
      btn.textContent = "Menyimpan...";

      try {
        const res = await postInventoryAction({
          action: "installation_save",
          type,
          row_number: String(rowNum),
          status_pemasangan: nextStatus,
        });
        if (res.summary) overviewState.installSummary = res.summary;
        if (typeof clearInventoryCache === "function") {
          clearInventoryCache(type);
        }
        overviewState.initialized = false;
        await loadAllThreeSheets(true);
      } catch (err) {
        btn.disabled = false;
        btn.textContent = btn.dataset.currentStatus;
        if (typeof Swal !== "undefined") {
          Swal.fire("Gagal", String(err.message || err), "error");
        } else {
          alert(err.message || err);
        }
      }
    });
  });
}

/* ============================================================
   FILTER & RENDER OVERVIEW TABLE
============================================================ */

function overviewRows() {
  const query = (dashEl("overview-search")?.value || "").toLowerCase().trim();
  const type = dashEl("overview-filter")?.value || "all";

  return overviewState.rows.filter((item) => {
    const matchesType = type === "all" || item.type === type;
    const text = [item.name, item.location, item.number, item.spec, item.category, item.status, item.installStatus].join(" ").toLowerCase();
    return matchesType && (!query || text.includes(query));
  });
}

function renderOverviewTable() {
  const tbody = dashEl("overview-body");
  if (!tbody) return;

  const theadRow = tbody.closest("table")?.querySelector("thead tr");
  if (theadRow) {
    const existingCol = theadRow.querySelector('[data-col="install"]');
    if (existingCol) {
      existingCol.textContent = "STATUS PENARIKAN";
    } else if (theadRow.children.length === 6) {
      const th = document.createElement("th");
      th.dataset.col = "install";
      th.textContent = "STATUS PENARIKAN";
      theadRow.appendChild(th);
    }
  }

  const rows = overviewRows();
  const pages = Math.max(1, Math.ceil(rows.length / overviewState.size));
  overviewState.page = Math.max(1, Math.min(overviewState.page, pages));

  const start = (overviewState.page - 1) * overviewState.size;
  const visibleRows = rows.slice(start, start + overviewState.size);

  tbody.innerHTML =
    visibleRows
      .map((item) => {
        const statusClass = item.status === "BAGUS" ? "good-pill" : item.status === "RUSAK" ? "bad-pill" : "";
        const installClass = item.installStatus === STATUS_PENARIKAN_DONE ? "install-pill-yes" : "install-pill-no";

        return `
            <tr>
                <td>
                    <span class="device-id">
                        ${overviewEscape(item.type.toUpperCase())}-${overviewEscape(item.number)}
                    </span>
                </td>
                <td>${overviewEscape(item.category)}</td>
                <td><strong>${overviewEscape(item.name)}</strong></td>
                <td>${overviewEscape(item.location)}</td>
                <td>${overviewEscape(item.spec)}</td>
                <td>
                    <span class="condition-pill ${statusClass}">
                        ${overviewEscape(item.status || "-")}
                    </span>
                </td>
                <td>
                    <span class="install-pill ${installClass}">
                        ${overviewEscape(item.installStatus)}
                    </span>
                </td>
            </tr>
        `;
      })
      .join("") ||
    `
        <tr>
            <td colspan="7" class="empty">
                Tidak ada perangkat yang cocok.
            </td>
        </tr>
    `;

  if (dashEl("overview-info")) {
    dashEl("overview-info").textContent = rows.length ? `${start + 1}-${Math.min(start + overviewState.size, rows.length)} dari ${rows.length} data` : "0 data";
  }

  if (dashEl("overview-page")) {
    dashEl("overview-page").textContent = `${overviewState.page} / ${pages}`;
  }

  if (dashEl("overview-prev")) {
    dashEl("overview-prev").disabled = overviewState.page <= 1;
  }

  if (dashEl("overview-next")) {
    dashEl("overview-next").disabled = overviewState.page >= pages;
  }
}

/* ============================================================
   KPI STATISTICS, PIE CHART & CONDITION SUMMARY
============================================================ */

function renderDashboardKPI(results) {
  const box = dashEl("dashboard-cards");
  if (!box) return;

  const total = results.reduce((sum, result) => sum + result.rows.length, 0);
  const good = results.reduce((sum, result) => sum + result.rows.filter((row) => dashboardStatus(result.type, row) === "BAGUS").length, 0);
  const bad = results.reduce((sum, result) => sum + result.rows.filter((row) => dashboardStatus(result.type, row) === "RUSAK").length, 0);
  const failures = results.filter((result) => result.error);
  const percent = (value) => (total ? Math.round((value * 100) / total) : 0);

  box.innerHTML = `
        <article class="overview-kpi kpi-total">
            <span>TOTAL PERANGKAT</span>
            <strong>${total}</strong>
            <small>Switch • Access Point • Indoor Rack</small>
            <i class="bi bi-diagram-3"></i>
        </article>

        <article class="overview-kpi kpi-good">
            <span>KONDISI BAGUS</span>
            <strong>${good}</strong>
            <small>${percent(good)}% dari perangkat terbaca</small>
            <div class="kpi-track">
                <b style="width:${percent(good)}%"></b>
            </div>
        </article>

        <article class="overview-kpi kpi-bad">
            <span>KONDISI RUSAK</span>
            <strong>${bad}</strong>
            <small>${percent(bad)}% memerlukan perhatian</small>
            <div class="kpi-track">
                <b style="width:${percent(bad)}%"></b>
            </div>
        </article>

        <article class="overview-kpi kpi-covered">
            <span>SUMBER DATA</span>
            <strong>${DASHBOARD_TYPES.length - failures.length}/3</strong>
            <small>Tab Google Sheets berhasil dibaca</small>
            <div class="kpi-track">
                <b style="width:${((DASHBOARD_TYPES.length - failures.length) / DASHBOARD_TYPES.length) * 100}%"></b>
            </div>
        </article>
    `;

  return { total, good, bad, failures };
}

function renderDashboardDistribution(results) {
  const counts = DASHBOARD_TYPES.map((type) => {
    const result = results.find((item) => item.type === type);
    return result?.rows?.length || 0;
  });

  if (typeof window.renderInventoryPieChart === "function") {
    window.renderInventoryPieChart(counts);
  }
}

function renderDashboardConditions(results, statistics) {
  const container = dashEl("condition-summary");
  if (!container) return;

  const { total, good, bad, failures } = statistics;
  const percent = (value) => (total ? Math.round((value * 100) / total) : 0);

  container.innerHTML = `
        <div class="condition-line">
            <span>BAGUS</span>
            <strong>${good}</strong>
        </div>

        <div class="condition-progress">
            <b style="width:${percent(good)}%; background:#16c6a0;"></b>
        </div>

        <div class="condition-line">
            <span>RUSAK</span>
            <strong>${bad}</strong>
        </div>

        <div class="condition-progress">
            <b style="width:${percent(bad)}%; background:#ff657b;"></b>
        </div>

        ${failures.length ? `<p class="overview-warning">Gagal memuat: ${failures.map((result) => overviewEscape(DEVICE_CONFIG[result.type].label)).join(", ")}</p>` : `<p class="overview-success">Semua tab inventaris terhubung.</p>`}
    `;
}

function buildOverviewRows(results) {
  return results.flatMap((result) => {
    const type = result.type;
    return result.rows.map((row) => ({
      type,
      category: DEVICE_CONFIG[type].label,
      number: String(row.nomor || "-"),
      name: String(type === "switch" ? row.nama_merek || "-" : row.nama_perangkat || row.merek || "-"),
      location: String(row.tarikan_dari || "-"),
      spec: String(type === "switch" ? row.keterangan_port || "-" : type === "rack" ? row.ukuran_rack || "-" : row.merek || "-"),
      status: dashboardStatus(type, row),
      installStatus: dashboardInstallStatus(row),
    }));
  });
}

/* ============================================================
   PAINT & LOAD FROM 3 SHEETS
============================================================ */

function paintDashboard(results, serverSummary = null) {
  if (dashboardOpen) {
    const statistics = renderDashboardKPI(results);
    if (statistics) {
      renderDashboardInstallation(results, serverSummary);
      renderDashboardDistribution(results);
      renderDashboardConditions(results, statistics);
      overviewState.rows = buildOverviewRows(results);
      overviewState.page = 1;
      renderOverviewTable();
    }
  }

  if (installationManagerOpen) {
    renderInstallationManager(results, serverSummary);
  }

  overviewState.results = results;
  overviewState.installSummary = serverSummary;
  overviewState.initialized = true;
  overviewState.lastUpdated = Date.now();
}

async function loadAllThreeSheets(force = false) {
  if (overviewState.loading) return;

  const cacheStillValid = overviewState.initialized && Date.now() - overviewState.lastUpdated < 60000;
  if (!force && cacheStillValid && overviewState.results) {
    paintDashboard(overviewState.results, overviewState.installSummary);
    return;
  }

  const box = dashEl("dashboard-cards");
  const refreshButton = dashEl("overview-refresh");
  const mgrRefreshBtn = dashEl("install-page-refresh");

  if (!overviewState.initialized && box && !box.children.length && dashboardOpen) {
    box.innerHTML = `<div class="dashboard-loading" role="status">Mengambil data Google Sheets...</div>`;
  }

  if (installationManagerOpen && dashEl("installation-manager-body") && !overviewState.initialized) {
    dashEl("installation-manager-body").innerHTML = `<div class="dashboard-loading" role="status">Memuat data Switch, Access Point, dan Indoor Rack...</div>`;
  }

  overviewState.loading = true;
  if (refreshButton) {
    refreshButton.disabled = true;
    refreshButton.textContent = "↻ Memperbarui...";
  }
  if (mgrRefreshBtn) mgrRefreshBtn.disabled = true;

  const requestId = ++overviewState.sequence;
  const forceFresh = force || !overviewState.initialized;

  try {
    const serverSummary = {};
    const [liveSummaryRes, ...results] = await Promise.all([
      postInventoryAction({ action: "installation_summary" }).catch(() => null),
      ...DASHBOARD_TYPES.map(async (type) => {
        try {
          const response = await cachedInventoryRead(type, { force: forceFresh });

          if (response.status !== "success" || response.type !== type || response.sheetName !== DEVICE_CONFIG[type].label) {
            throw new Error(response.message || "Respons tab tidak sesuai.");
          }

          if (response.role) {
            overviewState.role = String(response.role).toUpperCase();
          }
          if (response.installation) {
            serverSummary[type] = response.installation;
          }

          return {
            type,
            role: response.role,
            installation: response.installation,
            rows: Array.isArray(response.data) ? response.data : [],
          };
        } catch (error) {
          return {
            type,
            rows: [],
            error: error.message,
          };
        }
      }),
    ]);

    if (requestId !== overviewState.sequence) return;

    if (liveSummaryRes?.role) {
      overviewState.role = String(liveSummaryRes.role).toUpperCase();
    }
    if (liveSummaryRes?.summary) {
      DASHBOARD_TYPES.forEach((t) => {
        if (liveSummaryRes.summary[t]) {
          serverSummary[t] = liveSummaryRes.summary[t];
        }
      });
    }

    const allFailed = results.every((result) => result.error);
    if (allFailed && overviewState.initialized) return;

    paintDashboard(results, serverSummary);
  } catch (error) {
    console.error("Dashboard error:", error);
  } finally {
    overviewState.loading = false;
    if (refreshButton) {
      refreshButton.disabled = false;
      refreshButton.textContent = "↻ Refresh";
    }
    if (mgrRefreshBtn) mgrRefreshBtn.disabled = false;
  }
}

async function renderCombinedDashboard(force = false) {
  if (!dashboardOpen) return;
  await loadAllThreeSheets(force);
}

/* ============================================================
   NAVIGATION HANDLERS (DASHBOARD & MENU SIDEBAR BARU)
============================================================ */

const ALL_MAIN_PANELS = ["dashboard-panel", "installation-panel", "stats-panel", "connection", "form-card", "inventory-table-panel", "extra-panel", "users-panel", "warehouse-panel", "analytics-panel", "backups-panel"];

function openCombinedDashboard() {
  dashboardOpen = true;
  installationManagerOpen = false;

  ALL_MAIN_PANELS.forEach((id) => {
    const el = dashEl(id);
    if (el) el.hidden = id !== "dashboard-panel";
  });

  document.querySelectorAll("#tabs button").forEach((button) => {
    button.classList.toggle("active", button.dataset.type === "dashboard");
  });

  document.querySelectorAll("#side-menu [data-go]").forEach((button) => {
    button.classList.toggle("active", button.dataset.go === "dashboard");
  });

  const title = dashEl("title");
  if (title) {
    title.textContent = "Dashboard Utama • Monitoring Infrastruktur Jaringan";
  }

  if (overviewState.results) {
    paintDashboard(overviewState.results, overviewState.installSummary);
  }

  loadAllThreeSheets(false);
}

function closeCombinedDashboard() {
  dashboardOpen = false;
  const dashboard = dashEl("dashboard-panel");
  if (dashboard) dashboard.hidden = true;
}

function openInstallationManager() {
  dashboardOpen = false;
  installationManagerOpen = true;

  ALL_MAIN_PANELS.forEach((id) => {
    const el = dashEl(id);
    if (el) el.hidden = id !== "installation-panel";
  });

  document.querySelectorAll("#tabs button").forEach((button) => {
    button.classList.remove("active");
  });

  document.querySelectorAll("#side-menu [data-go]").forEach((button) => {
    button.classList.toggle("active", button.dataset.go === "installation");
  });

  const title = dashEl("title");
  if (title) {
    title.textContent = "Progres Penarikan • Monitoring & Target 3 Sheet";
  }

  if (overviewState.results) {
    paintDashboard(overviewState.results, overviewState.installSummary);
  }

  loadAllThreeSheets(false);
}

function closeInstallationManager() {
  installationManagerOpen = false;
  const panel = dashEl("installation-panel");
  if (panel) panel.hidden = true;
}

function initDashboard() {
  openCombinedDashboard();
}

/* ============================================================
   EVENT LISTENERS
============================================================ */

document.querySelector('[data-type="dashboard"]')?.addEventListener("click", openCombinedDashboard);

document.querySelectorAll('#tabs button:not([data-type="dashboard"])').forEach((button) => {
  button.addEventListener("click", () => {
    closeCombinedDashboard();
    closeInstallationManager();
  });
});

// SIDEBAR MENU: PROGRES PENARIKAN & SINKRONISASI PANEL LAIN
document.querySelectorAll("#side-menu [data-go]").forEach((button) => {
  button.addEventListener("click", () => {
    const target = button.dataset.go;
    if (target === "installation") {
      openInstallationManager();
    } else if (target === "dashboard") {
      closeInstallationManager();
      openCombinedDashboard();
    } else {
      closeCombinedDashboard();
      closeInstallationManager();
    }
  });
});

dashEl("install-page-refresh")?.addEventListener("click", () => {
  loadAllThreeSheets(true);
});

dashEl("overview-search")?.addEventListener("input", () => {
  overviewState.page = 1;
  renderOverviewTable();
});

dashEl("overview-filter")?.addEventListener("change", () => {
  overviewState.page = 1;
  renderOverviewTable();
});

dashEl("overview-prev")?.addEventListener("click", () => {
  overviewState.page--;
  renderOverviewTable();
});

dashEl("overview-next")?.addEventListener("click", () => {
  overviewState.page++;
  renderOverviewTable();
});

dashEl("overview-refresh")?.addEventListener("click", () => {
  loadAllThreeSheets(true);
});

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initDashboard, { once: true });
} else {
  initDashboard();
}
