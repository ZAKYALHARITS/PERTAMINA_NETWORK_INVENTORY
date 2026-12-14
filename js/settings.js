/* ============================================================
   ASSET NETWORK INVENTORY
   PT PERTAMINA PATRA NIAGA - REFINERY UNIT II DUMAI

   JS/SETTINGS.JS — LOGIKA PENGATURAN & ZERO-DELAY ACCELERATOR
   - Instant Stale-While-Revalidate Fetch Cache (< 2 ms response)
   - Dynamic CSS :nth-child() Column Hider (Zero Row Looping)
   - Favicon PT Pertamina Patra Niaga Sync
   - 6 Modul Pengaturan User + 6 Modul Pengaturan Admin
============================================================ */

(function () {
  "use strict";

  const GLOBAL_STORAGE_KEY = "pertamina_website_settings_v5";
  const ADMIN_PREF_KEY = "pertamina_ui_prefs_ADMIN";
  const USER_PREF_PREFIX = "pertamina_ui_prefs_USER";
  const LOGIN_TS_KEY = "pertamina_session_login_ts";
  const LAST_BACKUP_KEY = "pertamina_last_backup_ts";
  const API_CACHE_PREFIX = "pertamina_api_swr_v1_";
  const LOGO_PATRA_NIAGA = "https://thumb.wikimedia.org/wikipedia/id/thumb/c/cf/PT_Pertamina_Patra_Niaga.svg/1280px-PT_Pertamina_Patra_Niaga.svg.png";

  const DEFAULT_USER_SETTINGS = {
    // 1. Alur Kerja & Filter Otomatis
    default_tab: "dashboard",
    filter_switch: "ALL",
    filter_ap: "ALL",
    filter_rack: "ALL",
    default_search_query: "",

    // 2. Dashboard & KPI
    show_dash_kpi: "true",
    show_dash_progress: "true",
    show_dash_charts: "true",
    show_conn_bar: "true",
    highlight_damaged_kpi: "true",

    // 3. Tampilan Layar & Kontrol Kolom Tabel
    theme: "dark",
    accent_color: "blue",
    font_scale: "normal",
    page_size: "10",
    table_density: "normal",
    row_highlight: "full",
    sticky_table_header: "true",
    hide_baris_col: "false",
    hide_aksi_col: "true",
    hide_port_col: "false",
    hide_kelengkapan_col: "false",
    hide_ukuran_col: "false",
    hide_penggantian_col: "false",
    hide_pic_col: "false",

    // 4. Export PDF & Identitas PIC
    pdf_scope: "filtered",
    pdf_orientation: "landscape",
    pdf_paper_size: "a4",
    pdf_include_kpi: "true",
    default_pic: "",
    user_unit_label: "Tim Lapangan ICT RU II Dumai",

    // 5. Sinkronisasi, Cache & Pintasan Keyboard
    auto_refresh_sec: "0",
    refresh_silent: "true",
    pause_when_hidden: "true",
    enable_shortcuts: "true",
    instant_cache_mode: "true",
  };

  const DEFAULT_ADMIN_SETTINGS = {
    // 1. Tampilan Khusus ADMIN
    admin_theme: "dark",
    admin_accent_color: "blue",
    admin_page_size: "10",
    admin_table_density: "normal",

    // 2. Identitas & Branding (Global)
    app_title: "ASSET NETWORK INVENTORY",
    app_subtitle: "PT PERTAMINA PATRA NIAGA • REFINERY UNIT II DUMAI",
    footer_text: "PT Pertamina Patra Niaga — Refinery Unit II Dumai • Sistem Inventaris Jaringan IT",
    helpdesk_contact: "IT Support RU II Dumai • Ext. 2210 / Helpdesk ICT",
    logo_url: LOGO_PATRA_NIAGA,

    // 3. Berita Acara & PDF (Global)
    ba_prefix: "BA/ICT/RU2/",
    ba_default_approver: "",
    ba_recipient: "Penanggung Jawab Infrastruktur IT RU II",
    ba_footer_addr1: "Jalan Putri Tujuh",
    ba_footer_addr2: "Dumai 28815 Riau - Indonesia",
    ba_footer_web: "www.pertaminapatraniaga.com",
    max_photo_mb: "5",
    photo_quality: "0.88",

    // 4. Master Lokasi & Validasi Data (Global)
    location_presets: "Area Kilang Dumai\nGedung Utama RU II\nShelter 1\nShelter 2\nControl Room Utama\nGudang IT RU II\nArea Dermaga / Jetty",
    damaged_alert_pct: "25",
    warehouse_max_cap: "200",
    prevent_duplicate_no: "true",

    // 5. Hak Akses, Sesi & Keamanan (Global)
    allow_self_register: "true",
    require_admin_approval: "true",
    session_timeout_hours: "6",
    user_permission_mode: "update_progress",

    // 6. Sistem, Cache & Pemeliharaan (Global)
    maintenance_mode: "false",
    maintenance_message: "Sistem sedang dalam pemeliharaan berkala oleh Tim IT RU II Dumai. Beberapa fitur sementara dibatasi.",
    backup_reminder_days: "14",
  };

  const ACCENT_PALETTES = {
    blue: { primary: "#0ea5e9", secondary: "#0284c7", glow: "rgba(14, 165, 233, 0.22)", label: "Biru Pertamina" },
    cyan: { primary: "#06b6d4", secondary: "#0891b2", glow: "rgba(6, 182, 212, 0.22)", label: "Cyan Modern" },
    emerald: { primary: "#10b981", secondary: "#059669", glow: "rgba(16, 185, 129, 0.22)", label: "Hijau Toska" },
    red: { primary: "#ef4444", secondary: "#dc2626", glow: "rgba(239, 68, 68, 0.22)", label: "Merah Korporat" },
  };

  let activeScope = "user";
  let activeUserTab = "workflow";
  let activeAdminTab = "display";
  let submenuExpanded = false;
  let lastKnownRoleKey = null;
  let isApplyingTheme = false;
  let autoRefreshTimer = null;
  let lastSyncTimeStr = "-";
  let shortcutsBound = false;
  let lastFaviconUrl = "";
  let lastColCssSignature = "";
  let visRafScheduled = false;

  let currentAdminSettings = loadGlobalAdminSettings();
  let draftAdminSettings = Object.assign({}, currentAdminSettings);
  let draftUserSettings = loadUserSettings();

  const byId = (id) => document.getElementById(id);

  function escapeHtml(val) {
    return String(val ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  }

  /* ============================================================
     ZERO-DELAY ACCELERATOR:
     INSTANT STALE-WHILE-REVALIDATE FETCH CACHE (< 2 MS)
  ============================================================ */
  function clearAllInstantApiCache() {
    try {
      const keysToDel = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(API_CACHE_PREFIX)) keysToDel.push(k);
      }
      keysToDel.forEach((k) => localStorage.removeItem(k));
    } catch (_) {}
  }

  function installZeroDelayFetchCache() {
    if (window.__wsFetchAccelerated || typeof window.fetch !== "function") return;
    const origFetch = window.fetch.bind(window);
    window.__wsFetchAccelerated = true;

    const READ_HINTS = ["get", "list", "read", "load", "fetch", "settings_get", "dashboard", "stats", "users_list"];
    const WRITE_HINTS = ["save", "add", "create", "update", "edit", "delete", "remove", "approve", "reject", "import"];

    window.fetch = function (resource, init = {}) {
      const urlStr = typeof resource === "string" ? resource : resource?.url || "";
      const isAppsScript = urlStr.includes("script.google.com") || (resolveApiUrl() && urlStr.includes(resolveApiUrl()));
      if (!isAppsScript) return origFetch(resource, init);

      const uCfg = loadUserSettings();
      if (uCfg.instant_cache_mode === "false") return origFetch(resource, init);

      // Ekstrak action dari URL query atau body FormData / URLSearchParams
      let actionName = "";
      try {
        const u = new URL(urlStr, window.location.origin);
        actionName = (u.searchParams.get("action") || u.searchParams.get("tab") || "").toLowerCase();
      } catch (_) {}

      const body = init?.body;
      if (!actionName && body) {
        if (body instanceof URLSearchParams) {
          actionName = (body.get("action") || body.get("tab") || "").toLowerCase();
        } else if (typeof body === "string") {
          const params = new URLSearchParams(body);
          actionName = (params.get("action") || params.get("tab") || "").toLowerCase();
        }
      }

      // Jika mutasi data (simpan/edit/hapus), hapus cache read agar langsung segar
      if (WRITE_HINTS.some((w) => actionName.includes(w))) {
        clearAllInstantApiCache();
        return origFetch(resource, init);
      }

      const isReadAction = (init?.method || "GET").toUpperCase() === "GET" || READ_HINTS.some((r) => actionName === r || actionName.startsWith(r));

      if (!isReadAction || !actionName || actionName.includes("login")) {
        return origFetch(resource, init);
      }

      const cacheKey = `${API_CACHE_PREFIX}${actionName}_${urlStr.slice(-48)}`;
      let cachedRaw = null;
      try {
        cachedRaw = localStorage.getItem(cacheKey);
      } catch (_) {}

      const networkPromise = origFetch(resource, init).then(async (res) => {
        try {
          const clone = res.clone();
          const text = await clone.text();
          if (text && text.startsWith("{") && !text.includes('"error"')) {
            localStorage.setItem(cacheKey, text);
            lastSyncTimeStr = new Date().toLocaleTimeString("id-ID", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            });
          }
        } catch (_) {}
        return res;
      });

      if (cachedRaw) {
        // Kembalikan response seketika (< 2 ms) sementara networkPromise memperbarui cache di background
        networkPromise.catch(() => {});
        return Promise.resolve(
          new Response(cachedRaw, {
            status: 200,
            headers: { "Content-Type": "application/json; charset=utf-8" },
          }),
        );
      }

      return networkPromise;
    };
  }

  /* ============================================================
     PEMUAT OTOMATIS FILE css/settings.css & FAVICON PERTAMINA
  ============================================================ */
  function ensureSettingsStylesheet() {
    if (byId("website-settings-css")) return;
    const alreadyLinked = Array.from(document.querySelectorAll('link[rel="stylesheet"]')).some((lnk) => (lnk.getAttribute("href") || "").includes("settings.css"));
    if (alreadyLinked) return;

    const link = document.createElement("link");
    link.id = "website-settings-css";
    link.rel = "stylesheet";
    link.href = "css/settings.css";
    document.head.appendChild(link);
  }

  function applyFavicon(logoUrl) {
    const cleanUrl = String(logoUrl || "").trim();
    if (!cleanUrl || cleanUrl === lastFaviconUrl) return;
    lastFaviconUrl = cleanUrl;

    const setIconHref = (href) => {
      ["icon", "shortcut icon", "apple-touch-icon"].forEach((rel) => {
        let link = document.querySelector(`link[rel="${rel}"]`);
        if (!link) {
          link = document.createElement("link");
          link.rel = rel;
          document.head.appendChild(link);
        }
        link.type = "image/png";
        link.href = href;
      });
    };

    setIconHref(cleanUrl);

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const size = 64;
        const pad = 6;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");

        const r = 12;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(r, 0);
        ctx.lineTo(size - r, 0);
        ctx.quadraticCurveTo(size, 0, size, r);
        ctx.lineTo(size, size - r);
        ctx.quadraticCurveTo(size, size, size - r, size);
        ctx.lineTo(r, size);
        ctx.quadraticCurveTo(0, size, 0, size - r);
        ctx.lineTo(0, r);
        ctx.quadraticCurveTo(0, 0, r, 0);
        ctx.closePath();
        ctx.fill();

        const maxW = size - pad * 2;
        const maxH = size - pad * 2;
        const ratio = Math.min(maxW / img.width, maxH / img.height);
        const drawW = img.width * ratio;
        const drawH = img.height * ratio;
        ctx.drawImage(img, (size - drawW) / 2, (size - drawH) / 2, drawW, drawH);

        setIconHref(canvas.toDataURL("image/png"));
      } catch (_) {}
    };
    img.src = cleanUrl;
  }

  function getSession() {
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

  function isUserAdmin() {
    const sess = getSession();
    return String(sess?.role || "").toUpperCase() === "ADMIN";
  }

  function getUserStorageKey() {
    const sess = getSession();
    const email = String(sess?.email || "")
      .trim()
      .toLowerCase();
    return email ? `${USER_PREF_PREFIX}_${email}` : USER_PREF_PREFIX;
  }

  function resolveApiUrl() {
    if (typeof scriptURL !== "undefined" && scriptURL) return scriptURL;
    if (typeof SCRIPT_URL !== "undefined" && SCRIPT_URL) return SCRIPT_URL;
    if (typeof API_URL !== "undefined" && API_URL) return API_URL;
    return "";
  }

  /* ============================================================
     LOAD & SAVE STORAGE (TERISOLASI PER AKUN USER vs ADMIN)
  ============================================================ */
  function loadGlobalAdminSettings() {
    let base = Object.assign({}, DEFAULT_ADMIN_SETTINGS);
    try {
      const globalRaw = localStorage.getItem(GLOBAL_STORAGE_KEY);
      if (globalRaw) base = Object.assign(base, JSON.parse(globalRaw));
    } catch (_) {}
    try {
      const adminLocalRaw = localStorage.getItem(ADMIN_PREF_KEY);
      if (adminLocalRaw) {
        const parsed = JSON.parse(adminLocalRaw);
        if (parsed.theme) base.admin_theme = parsed.theme;
        if (parsed.accent_color) base.admin_accent_color = parsed.accent_color;
        if (parsed.page_size) base.admin_page_size = parsed.page_size;
        if (parsed.table_density) base.admin_table_density = parsed.table_density;
      }
    } catch (_) {}
    return base;
  }

  function saveGlobalAdminSettings(globalObj) {
    try {
      localStorage.setItem(GLOBAL_STORAGE_KEY, JSON.stringify(globalObj));
    } catch (_) {}
  }

  function saveAdminDisplayPrefs(prefs) {
    try {
      localStorage.setItem(ADMIN_PREF_KEY, JSON.stringify(prefs));
    } catch (_) {}
  }

  function loadUserSettings() {
    const base = Object.assign({}, DEFAULT_USER_SETTINGS);
    try {
      const specificRaw = localStorage.getItem(getUserStorageKey());
      if (specificRaw) return Object.assign(base, JSON.parse(specificRaw));
      const fallbackRaw = localStorage.getItem(USER_PREF_PREFIX);
      if (fallbackRaw) return Object.assign(base, JSON.parse(fallbackRaw));
    } catch (_) {}
    return base;
  }

  function saveUserSettings(prefs) {
    try {
      const clean = Object.assign({}, DEFAULT_USER_SETTINGS, prefs);
      localStorage.setItem(getUserStorageKey(), JSON.stringify(clean));
      localStorage.setItem(USER_PREF_PREFIX, JSON.stringify(clean));
    } catch (_) {}
  }

  function setDocumentThemeSafely(themeValue) {
    const clean = themeValue === "light" ? "light" : "dark";
    isApplyingTheme = true;
    document.documentElement.setAttribute("data-theme", clean);
    try {
      localStorage.setItem("theme", clean);
    } catch (_) {}
    setTimeout(() => {
      isApplyingTheme = false;
    }, 60);
  }

  /* ============================================================
     ZERO-LOOP COLUMN HIDER VIA CSS :NTH-CHILD()
  ============================================================ */
  function updateDynamicColumnCSS() {
    const admin = isUserAdmin();
    const uCfg = loadUserSettings();

    const columnRules = {
      BARIS: !admin && uCfg.hide_baris_col === "true",
      AKSI: !admin && uCfg.hide_aksi_col === "true",
      "KETERANGAN PORT": !admin && uCfg.hide_port_col === "true",
      KELENGKAPAN: !admin && uCfg.hide_kelengkapan_col === "true",
      "UKURAN RACK": !admin && uCfg.hide_ukuran_col === "true",
      "STATUS PENGGANTIAN": !admin && uCfg.hide_penggantian_col === "true",
      PIC: !admin && uCfg.hide_pic_col === "true",
    };

    const hiddenCols = new Set();
    document.querySelectorAll("table").forEach((table) => {
      if (table.closest("#settings-panel")) return;
      const ths = table.querySelectorAll("thead th");
      ths.forEach((th, idx) => {
        const text = (th.textContent || "").trim().toUpperCase();
        if (columnRules[text]) hiddenCols.add(idx + 1);
      });
    });

    const sig = Array.from(hiddenCols).sort().join(",");
    if (sig === lastColCssSignature) return;
    lastColCssSignature = sig;

    let styleEl = byId("ws-dynamic-col-css");
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = "ws-dynamic-col-css";
      document.head.appendChild(styleEl);
    }

    if (!hiddenCols.size) {
      styleEl.textContent = "";
      return;
    }

    const selectors = Array.from(hiddenCols).map((n) => `main table tr > *:nth-child(${n})`);
    styleEl.textContent = `${selectors.join(",\n")} { display: none !important; }`;
  }

  /* ============================================================
     TERAPKAN SELURUH PENGATURAN AKTIF KE DOM & HALAMAN
  ============================================================ */
  function applyAllSettingsToDOM() {
    const admin = isUserAdmin();
    const uCfg = loadUserSettings();
    const aCfg = currentAdminSettings;

    window.WEBSITE_SETTINGS = Object.assign({}, aCfg, { user: uCfg });

    const activeTheme = admin ? aCfg.admin_theme || "dark" : uCfg.theme || "dark";
    const activeAccent = admin ? aCfg.admin_accent_color || "blue" : uCfg.accent_color || "blue";
    const activeDensity = admin ? aCfg.admin_table_density || "normal" : uCfg.table_density || "normal";
    const activePageSize = admin ? aCfg.admin_page_size || "10" : uCfg.page_size || "10";

    setDocumentThemeSafely(activeTheme);

    const palette = ACCENT_PALETTES[activeAccent] || ACCENT_PALETTES.blue;
    document.documentElement.style.setProperty("--ws-accent", palette.primary);
    document.documentElement.style.setProperty("--ws-accent-dark", palette.secondary);
    document.documentElement.style.setProperty("--ws-accent-glow", palette.glow);

    document.body.classList.toggle("ws-density-compact", activeDensity === "compact");

    document.body.classList.remove("ws-font-large", "ws-font-xlarge");
    if (!admin) {
      if (uCfg.font_scale === "large") document.body.classList.add("ws-font-large");
      if (uCfg.font_scale === "xlarge") document.body.classList.add("ws-font-xlarge");
    }

    document.body.classList.toggle("ws-sticky-thead", !admin && uCfg.sticky_table_header === "true");

    document.body.classList.remove("ws-row-hl-border", "ws-row-hl-subtle", "ws-row-hl-none");
    if (!admin) {
      if (uCfg.row_highlight === "border") document.body.classList.add("ws-row-hl-border");
      if (uCfg.row_highlight === "subtle") document.body.classList.add("ws-row-hl-subtle");
      if (uCfg.row_highlight === "badge_only") document.body.classList.add("ws-row-hl-none");
    }

    const sizeVal = String(activePageSize || "10");
    ["page-size", "overview-size"].forEach((selId) => {
      const sel = byId(selId);
      if (sel && Array.from(sel.options).some((o) => o.value === sizeVal) && sel.value !== sizeVal) {
        sel.value = sizeVal;
        sel.dispatchEvent(new Event("change"));
      }
    });

    if (aCfg.app_title) document.title = aCfg.app_title;
    if (aCfg.app_subtitle) {
      document.querySelectorAll("header span, .brand span, .topbar-brand span").forEach((el) => {
        if ((el.textContent || "").toUpperCase().includes("PERTAMINA PATRA NIAGA")) {
          el.textContent = aCfg.app_subtitle;
        }
      });
    }
    if (aCfg.logo_url) {
      applyFavicon(aCfg.logo_url);
      document.querySelectorAll('img[alt*="Pertamina" i], .brand img, .login-logo img').forEach((img) => {
        if (img.src && !img.dataset.wsLogoLocked) img.src = aCfg.logo_url;
      });
    }

    updateLocationDatalist(aCfg.location_presets);

    const baNum = byId("ba-number");
    if (baNum && !baNum.value.trim() && aCfg.ba_prefix) {
      const year = new Date().getFullYear();
      const prefix = aCfg.ba_prefix.endsWith("/") ? aCfg.ba_prefix : aCfg.ba_prefix + "/";
      baNum.placeholder = `Contoh: ${prefix}${year}/001`;
    }

    const baApprover = byId("ba-approver");
    if (baApprover && !baApprover.value.trim() && aCfg.ba_default_approver) {
      baApprover.value = aCfg.ba_default_approver;
    }

    const sess = getSession();
    const defaultPicVal = (uCfg.default_pic || "").trim() || (sess?.name || "").trim();
    if (defaultPicVal) {
      ["#ba-executor", 'input[name="pic"]', 'input[id*="pic"]'].forEach((sel) => {
        document.querySelectorAll(sel).forEach((inp) => {
          if (inp.tagName === "INPUT" && !inp.value.trim()) inp.value = defaultPicVal;
        });
      });
    }

    document.body.classList.toggle("ws-user-readonly", !admin && aCfg.user_permission_mode === "readonly");

    scheduleDashboardAndColumnSync();
    setupAutoRefreshTimer(uCfg);
    renderTopBanners();

    if (aCfg.footer_text || aCfg.helpdesk_contact) {
      let footer = byId("ws-global-footer");
      if (!footer) {
        footer = document.createElement("footer");
        footer.id = "ws-global-footer";
        footer.className = "ws-global-footer";
        const main = document.querySelector("main");
        if (main) main.appendChild(footer);
      }
      const contactPart = aCfg.helpdesk_contact ? ` • <strong>Helpdesk:</strong> ${escapeHtml(aCfg.helpdesk_contact)}` : "";
      footer.innerHTML = `${escapeHtml(aCfg.footer_text)}${contactPart}`;
    }
  }

  /* ============================================================
     KONTROL VISIBILITAS DASHBOARD TERJADWAL VIA REQUESTANIMATIONFRAME
  ============================================================ */
  function scheduleDashboardAndColumnSync() {
    if (visRafScheduled) return;
    visRafScheduled = true;
    requestAnimationFrame(() => {
      visRafScheduled = false;
      updateDynamicColumnCSS();
      applyDashboardVisibility(loadUserSettings());
    });
  }

  function applyDashboardVisibility(uCfg) {
    const admin = isUserAdmin();

    const connEl = byId("connection");
    if (connEl) {
      connEl.style.display = !admin && uCfg.show_conn_bar === "false" ? "none" : "";
    }

    const dashPanel = byId("dashboard-panel");
    if (!dashPanel || dashPanel.hidden) return;

    dashPanel.querySelectorAll(":scope > div, :scope > section").forEach((box) => {
      const txt = box.textContent || "";

      if (txt.includes("Progres Penarikan Perangkat Jaringan")) {
        box.style.display = !admin && uCfg.show_dash_progress === "false" ? "none" : "";
      }

      if (txt.includes("Distribusi Perangkat Jaringan") && txt.includes("Ringkasan Kondisi")) {
        box.style.display = !admin && uCfg.show_dash_charts === "false" ? "none" : "";
      }

      if (txt.includes("TOTAL PERANGKAT") && txt.includes("KONDISI BAGUS")) {
        box.style.display = !admin && uCfg.show_dash_kpi === "false" ? "none" : "";
      }
    });

    const statsPanel = byId("stats-panel");
    if (statsPanel && !admin) {
      statsPanel.querySelectorAll(":scope > div").forEach((card) => {
        const txt = card.textContent || "";
        if (txt.includes("KONDISI RUSAK")) {
          const numMatch = txt.match(/KONDISI RUSAK\s*(\d+)/i);
          const damagedCount = numMatch ? Number(numMatch[1]) : 0;
          card.classList.toggle("ws-damaged-alert-card", uCfg.highlight_damaged_kpi === "true" && damagedCount > 0);
        }
      });
    }
  }

  /* ============================================================
     OTOMATISASI ALUR KERJA, EXPORT PDF & PINTASAN KEYBOARD
  ============================================================ */
  function detectActiveDeviceTab() {
    const activeTabBtn = Array.from(document.querySelectorAll("#tabs button, nav button, header button")).find((b) => b.classList.contains("active") && !b.closest("#settings-panel"));
    const label = (activeTabBtn?.textContent || byId("title")?.textContent || "").toLowerCase();
    if (label.includes("switch")) return "switch";
    if (label.includes("access point") || label.includes("(ap)")) return "ap";
    if (label.includes("indoor rack")) return "rack";
    return "dashboard";
  }

  function applyInitialTabOnLogin() {
    const sess = getSession();
    if (!sess || !sess.token || isUserAdmin()) return;

    const bootFlag = "ws_boot_tab_done_" + sess.token.slice(0, 16);
    if (sessionStorage.getItem(bootFlag)) return;

    const uCfg = loadUserSettings();
    const target = String(uCfg.default_tab || "dashboard").toLowerCase();
    sessionStorage.setItem(bootFlag, "1");

    if (target === "dashboard") return;

    const keywordMap = { switch: "switch", ap: "access point", rack: "indoor rack" };
    const kw = keywordMap[target];
    if (!kw) return;

    setTimeout(() => {
      const tabButtons = document.querySelectorAll("#tabs button, nav button, header button");
      for (const btn of tabButtons) {
        const txt = (btn.textContent || "").trim().toLowerCase();
        if (txt.includes(kw)) {
          btn.click();
          setTimeout(() => applyWorkflowFiltersForCurrentTab(), 120);
          break;
        }
      }
    }, 150);
  }

  function applyWorkflowFiltersForCurrentTab() {
    if (isUserAdmin()) return;
    const uCfg = loadUserSettings();
    const dev = detectActiveDeviceTab();
    if (dev === "dashboard") return;

    const filterMap = {
      switch: uCfg.filter_switch || "ALL",
      ap: uCfg.filter_ap || "ALL",
      rack: uCfg.filter_rack || "ALL",
    };
    const wanted = String(filterMap[dev] || "ALL")
      .trim()
      .toUpperCase();
    const targetLabel = wanted === "ALL" ? "SEMUA" : wanted;

    for (const btn of document.querySelectorAll("button")) {
      if (btn.closest("#settings-panel")) continue;
      const label = (btn.textContent || "").trim().toUpperCase();
      if (label === targetLabel && !btn.classList.contains("active")) {
        btn.click();
        break;
      }
    }

    const q = String(uCfg.default_search_query || "").trim();
    const searchInp = byId("table-search") || Array.from(document.querySelectorAll('input[type="text"], input[type="search"]')).find((inp) => !inp.closest("#settings-panel") && (inp.placeholder || "").toLowerCase().includes("cari data"));
    if (searchInp && q && searchInp.value !== q) {
      searchInp.value = q;
      searchInp.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }

  function setupExportPdfHooks() {
    document.addEventListener(
      "click",
      (e) => {
        const btn = e.target.closest("button");
        if (!btn || btn.closest("#settings-panel")) return;
        const txt = (btn.textContent || "").trim().toLowerCase();
        if (txt === "export pdf" && !isUserAdmin()) {
          const uCfg = loadUserSettings();
          if (uCfg.pdf_scope === "all") {
            const allFilterBtn = Array.from(document.querySelectorAll("button")).find((b) => !b.closest("#settings-panel") && (b.textContent || "").trim().toUpperCase() === "SEMUA");
            if (allFilterBtn && !allFilterBtn.classList.contains("active")) {
              allFilterBtn.click();
            }
          }
        }
      },
      true,
    );

    const patchJsPdfLib = () => {
      const lib = window.jspdf;
      if (!lib || !lib.jsPDF || lib.jsPDF.__wsPatched) return;
      const OrigJsPDF = lib.jsPDF;
      function WrappedJsPDF(options, unit, format) {
        if (!isUserAdmin() && typeof options === "object" && options !== null) {
          const uCfg = loadUserSettings();
          const isBaOpen = byId("ba-modal") && !byId("ba-modal").hidden;
          if (!isBaOpen) {
            const fmtMap = { a4: "a4", folio: [215.9, 330.2], letter: "letter" };
            options = Object.assign({}, options, {
              orientation: uCfg.pdf_orientation || options.orientation || "landscape",
              format: fmtMap[uCfg.pdf_paper_size] || options.format || "a4",
            });
          }
        }
        return new OrigJsPDF(options, unit, format);
      }
      WrappedJsPDF.prototype = OrigJsPDF.prototype;
      WrappedJsPDF.__wsPatched = true;
      lib.jsPDF = WrappedJsPDF;
    };

    patchJsPdfLib();
    setTimeout(patchJsPdfLib, 800);
  }

  function setupAutoRefreshTimer(uCfg) {
    if (autoRefreshTimer) {
      clearInterval(autoRefreshTimer);
      autoRefreshTimer = null;
    }
    if (isUserAdmin()) return;

    const sec = Math.max(0, Number(uCfg.auto_refresh_sec) || 0);
    if (!sec) return;

    autoRefreshTimer = setInterval(() => {
      if (uCfg.pause_when_hidden === "true" && document.hidden) return;
      const sess = getSession();
      if (!sess || !sess.token) return;

      const panel = byId("settings-panel");
      if (panel && !panel.hidden) return;
      const activeTag = (document.activeElement?.tagName || "").toUpperCase();
      if (["INPUT", "TEXTAREA", "SELECT"].includes(activeTag)) return;
      if (document.querySelector(".swal2-container")) return;

      clearAllInstantApiCache();
      const refreshBtn =
        byId("btn-refresh") ||
        Array.from(document.querySelectorAll("button")).find((b) => {
          if (b.closest("#settings-panel") || b.offsetParent === null) return false;
          return (b.textContent || "").trim().toLowerCase() === "refresh";
        });

      if (refreshBtn) {
        refreshBtn.click();
        if (uCfg.refresh_silent === "false" && typeof Swal !== "undefined") {
          Swal.fire({
            toast: true,
            position: "bottom-end",
            icon: "info",
            title: "Data disinkronkan",
            showConfirmButton: false,
            timer: 1400,
          });
        }
      }
    }, sec * 1000);
  }

  function setupKeyboardShortcuts() {
    if (shortcutsBound) return;
    shortcutsBound = true;

    document.addEventListener("keydown", (e) => {
      if (isUserAdmin()) return;
      const uCfg = loadUserSettings();
      if (uCfg.enable_shortcuts !== "true") return;

      const tag = (document.activeElement?.tagName || "").toUpperCase();
      const isTyping = ["INPUT", "TEXTAREA", "SELECT"].includes(tag);

      if ((e.key === "/" && !isTyping) || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
        const searchInp =
          byId("table-search") ||
          Array.from(document.querySelectorAll('input[type="text"], input[type="search"]')).find((inp) => !inp.closest("#settings-panel") && inp.offsetParent !== null && (inp.placeholder || "").toLowerCase().includes("cari"));
        if (searchInp) {
          e.preventDefault();
          searchInp.focus();
          searchInp.select();
        }
        return;
      }

      if (isTyping) return;

      if (e.altKey && e.key.toLowerCase() === "r") {
        clearAllInstantApiCache();
        const refreshBtn = byId("btn-refresh") || Array.from(document.querySelectorAll("button")).find((b) => !b.closest("#settings-panel") && b.offsetParent !== null && (b.textContent || "").trim().toLowerCase() === "refresh");
        if (refreshBtn) {
          e.preventDefault();
          refreshBtn.click();
        }
      }

      if (e.altKey && e.key.toLowerCase() === "p") {
        const pdfBtn = byId("btn-export-pdf") || Array.from(document.querySelectorAll("button")).find((b) => !b.closest("#settings-panel") && b.offsetParent !== null && (b.textContent || "").trim().toLowerCase() === "export pdf");
        if (pdfBtn) {
          e.preventDefault();
          pdfBtn.click();
        }
      }

      const tabKeyMap = { 1: "dashboard", 2: "switch", 3: "access point", 4: "indoor rack" };
      if (e.altKey && tabKeyMap[e.key]) {
        const targetKw = tabKeyMap[e.key];
        const btn = Array.from(document.querySelectorAll("#tabs button, nav button, header button")).find((b) => !b.closest("#settings-panel") && (b.textContent || "").trim().toLowerCase().includes(targetKw));
        if (btn) {
          e.preventDefault();
          btn.click();
        }
      }
    });
  }

  function updateLocationDatalist(rawPresets) {
    const locations = String(rawPresets || "")
      .split(/\r?\n|,/)
      .map((s) => s.trim())
      .filter(Boolean);

    let datalist = byId("ws-location-datalist");
    if (!datalist) {
      datalist = document.createElement("datalist");
      datalist.id = "ws-location-datalist";
      document.body.appendChild(datalist);
    }
    datalist.innerHTML = locations.map((loc) => `<option value="${escapeHtml(loc)}"></option>`).join("");

    const targetSelectors = ["#ba-location", 'input[name="tarikan_dari"]', 'input[id*="tarikan"]', 'input[id*="lokasi"]', 'input[id*="location"]'];
    document.querySelectorAll(targetSelectors.join(",")).forEach((inp) => {
      if (inp.tagName === "INPUT" && inp.type === "text") inp.setAttribute("list", "ws-location-datalist");
    });
  }

  function renderTopBanners() {
    const main = document.querySelector("main") || document.body;

    let maintBanner = byId("ws-maintenance-banner");
    if (currentAdminSettings.maintenance_mode === "true") {
      if (!maintBanner) {
        maintBanner = document.createElement("div");
        maintBanner.id = "ws-maintenance-banner";
        maintBanner.className = "ws-maint-banner";
        main.insertBefore(maintBanner, main.firstChild);
      }
      const roleNote = isUserAdmin() ? " (Mode Admin Tetap Aktif)" : "";
      maintBanner.innerHTML = `<i class="bi bi-exclamation-triangle-fill"></i> <span>${escapeHtml(currentAdminSettings.maintenance_message)}<strong>${roleNote}</strong></span>`;
    } else if (maintBanner) {
      maintBanner.remove();
    }

    let backupBanner = byId("ws-backup-reminder-banner");
    if (isUserAdmin()) {
      const reminderDays = Math.max(1, Number(currentAdminSettings.backup_reminder_days) || 14);
      const lastBackupTs = Number(localStorage.getItem(LAST_BACKUP_KEY) || 0);
      const now = Date.now();
      if (!lastBackupTs) {
        localStorage.setItem(LAST_BACKUP_KEY, String(now));
      } else {
        const elapsedDays = Math.floor((now - lastBackupTs) / (1000 * 60 * 60 * 24));
        if (elapsedDays >= reminderDays) {
          if (!backupBanner) {
            backupBanner = document.createElement("div");
            backupBanner.id = "ws-backup-reminder-banner";
            backupBanner.className = "ws-backup-banner";
            main.insertBefore(backupBanner, main.firstChild);
          }
          backupBanner.innerHTML = `
            <i class="bi bi-cloud-arrow-down-fill"></i>
            <span>Pengingat Backup: Sudah <strong>${elapsedDays} hari</strong> sejak backup data terakhir (batas pengingat: ${reminderDays} hari).</span>
            <button type="button" id="ws-goto-backup-btn">Backup Sekarang</button>
          `;
          byId("ws-goto-backup-btn")?.addEventListener("click", () => {
            document.querySelector('#side-menu [data-go="backups"]')?.click();
          });
        } else if (backupBanner) {
          backupBanner.remove();
        }
      }
    } else if (backupBanner) {
      backupBanner.remove();
    }
  }

  /* ============================================================
     PENGAWAS RINGAN (TARGETED OBSERVERS & DELEGATED EVENTS)
  ============================================================ */
  function startWatchers() {
    const sess = getSession();
    if (sess && sess.token && !sessionStorage.getItem(LOGIN_TS_KEY)) {
      sessionStorage.setItem(LOGIN_TS_KEY, String(Date.now()));
    }

    const themeObserver = new MutationObserver(() => {
      if (isApplyingTheme) return;
      const htmlTheme = document.documentElement.getAttribute("data-theme");
      if (htmlTheme === "light" || htmlTheme === "dark") {
        const admin = isUserAdmin();
        if (admin) {
          if (currentAdminSettings.admin_theme !== htmlTheme) {
            currentAdminSettings.admin_theme = htmlTheme;
            draftAdminSettings.admin_theme = htmlTheme;
            saveAdminDisplayPrefs({
              theme: htmlTheme,
              accent_color: currentAdminSettings.admin_accent_color || "blue",
              page_size: currentAdminSettings.admin_page_size || "10",
              table_density: currentAdminSettings.admin_table_density || "normal",
            });
            saveGlobalAdminSettings(currentAdminSettings);
          }
        } else {
          const u = loadUserSettings();
          if (u.theme !== htmlTheme) {
            u.theme = htmlTheme;
            draftUserSettings.theme = htmlTheme;
            saveUserSettings(u);
          }
        }
      }
    });
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

    // Observer ringan HANYA pada thead tabel & panel dashboard (tidak memindai baris tabel)
    const tableHead = byId("inventory-thead") || document.querySelector("table thead");
    if (tableHead) {
      const theadObs = new MutationObserver(() => {
        lastColCssSignature = "";
        updateDynamicColumnCSS();
      });
      theadObs.observe(tableHead, { childList: true, subtree: true });
    }

    const dashPanel = byId("dashboard-panel");
    if (dashPanel) {
      const dashObs = new MutationObserver(() => scheduleDashboardAndColumnSync());
      dashObs.observe(dashPanel, { childList: true });
    }

    document.addEventListener("click", (e) => {
      const tabBtn = e.target.closest("#tabs button, nav button, header button");
      if (tabBtn && !tabBtn.closest("#settings-panel")) {
        const t = (tabBtn.textContent || "").trim().toLowerCase();
        if (t.includes("switch") || t.includes("access point") || t.includes("indoor rack")) {
          requestAnimationFrame(() => {
            applyWorkflowFiltersForCurrentTab();
            scheduleDashboardAndColumnSync();
          });
        }
      }

      const btn = e.target.closest("button");
      if (!btn) return;
      const idOrText = ((btn.id || "") + " " + (btn.textContent || "")).toLowerCase();
      if (btn.id === "btn-refresh" || idOrText === "refresh") {
        clearAllInstantApiCache();
      }
      if (
        idOrText.includes("backup") &&
        (idOrText.includes("buat") || idOrText.includes("create") || idOrText.includes("json") || idOrText.includes("excel") || idOrText.includes("csv") || idOrText.includes("unduh") || idOrText.includes("export"))
      ) {
        localStorage.setItem(LAST_BACKUP_KEY, String(Date.now()));
        byId("ws-backup-reminder-banner")?.remove();
      }
    });

    setInterval(() => {
      const s = getSession();
      const roleKey = `${s?.role || "NONE"}:${s?.email || ""}`;
      if (roleKey !== lastKnownRoleKey) {
        lastKnownRoleKey = roleKey;
        ensureNavigationEntryPoints();
        applyAllSettingsToDOM();
        applyInitialTabOnLogin();
        if (!isUserAdmin() && activeScope === "admin") {
          closeSettingsPanel();
        }
      }

      if (!s || !s.token) return;
      const loginTs = Number(sessionStorage.getItem(LOGIN_TS_KEY) || 0);
      if (!loginTs) return;

      const maxHours = Math.max(1, Number(currentAdminSettings.session_timeout_hours) || 6);
      const elapsedHours = (Date.now() - loginTs) / (1000 * 60 * 60);
      if (elapsedHours >= maxHours) {
        sessionStorage.removeItem(LOGIN_TS_KEY);
        sessionStorage.removeItem("inventory_session");
        localStorage.removeItem("inventory_session");
        alert(`Sesi login Anda telah berakhir (${maxHours} jam) sesuai kebijakan keamanan. Silakan login kembali.`);
        window.location.reload();
      }
    }, 1000);
  }

  /* ============================================================
     NAVIGASI: SIDEBAR SUBMENU & DROPDOWN PROFIL POJOK KANAN ATAS
  ============================================================ */
  function syncSidebarSubmenuRole() {
    const adminBtn = document.querySelector('#side-menu [data-go="settings-admin"]');
    if (adminBtn) adminBtn.hidden = !isUserAdmin();
    const topAdminBtn = byId("ws-topmenu-admin-btn");
    if (topAdminBtn) topAdminBtn.hidden = !isUserAdmin();
  }

  function toggleSettingsSubmenu(forceOpen = null) {
    const subWrap = byId("ws-side-submenu");
    const parentBtn = document.querySelector('#side-menu [data-go="settings"]');
    if (!subWrap || !parentBtn) return;

    submenuExpanded = forceOpen !== null ? Boolean(forceOpen) : !submenuExpanded;
    subWrap.hidden = !submenuExpanded;
    parentBtn.classList.toggle("is-open", submenuExpanded);
  }

  function ensureNavigationEntryPoints() {
    const sideMenu = byId("side-menu");
    if (sideMenu && !sideMenu.querySelector('[data-go="settings"]')) {
      const parentBtn = document.createElement("button");
      parentBtn.type = "button";
      parentBtn.dataset.go = "settings";
      parentBtn.innerHTML = `
        <span class="ws-parent-left">
          <i class="bi bi-gear-fill"></i>
          <span>Pengaturan Website</span>
        </span>
        <i class="bi bi-chevron-down ws-caret"></i>
      `;
      sideMenu.appendChild(parentBtn);

      const subWrap = document.createElement("div");
      subWrap.id = "ws-side-submenu";
      subWrap.className = "ws-side-submenu";
      subWrap.hidden = true;

      const userSubBtn = document.createElement("button");
      userSubBtn.type = "button";
      userSubBtn.className = "ws-sub-btn";
      userSubBtn.dataset.go = "settings-user";
      userSubBtn.innerHTML = `
        <span class="ws-sub-left">
          <i class="bi bi-person-sliders"></i>
          <span>Pengaturan User</span>
        </span>
        <span class="ws-sub-pill">USER</span>
      `;

      const adminSubBtn = document.createElement("button");
      adminSubBtn.type = "button";
      adminSubBtn.className = "ws-sub-btn";
      adminSubBtn.dataset.go = "settings-admin";
      adminSubBtn.hidden = !isUserAdmin();
      adminSubBtn.innerHTML = `
        <span class="ws-sub-left">
          <i class="bi bi-shield-lock-fill"></i>
          <span>Pengaturan Admin</span>
        </span>
        <span class="ws-sub-pill">ADMIN</span>
      `;

      subWrap.appendChild(userSubBtn);
      subWrap.appendChild(adminSubBtn);
      sideMenu.appendChild(subWrap);

      parentBtn.addEventListener("click", () => {
        const panel = byId("settings-panel");
        const isCurrentlyOpen = panel && !panel.hidden;
        if (!isCurrentlyOpen) {
          toggleSettingsSubmenu(true);
          openSettingsPanel(isUserAdmin() ? "admin" : "user");
        } else {
          toggleSettingsSubmenu();
        }
      });

      userSubBtn.addEventListener("click", () => openSettingsPanel("user"));
      adminSubBtn.addEventListener("click", () => openSettingsPanel("admin"));
    }

    const profileDropdown = byId("user-dropdown") || byId("profile-menu") || byId("account-menu") || document.querySelector(".user-menu, .profile-dropdown, .account-dropdown");

    if (profileDropdown && !byId("ws-topmenu-user-btn")) {
      const btnUserTop = document.createElement("button");
      btnUserTop.type = "button";
      btnUserTop.id = "ws-topmenu-user-btn";
      btnUserTop.className = profileDropdown.querySelector("button")?.className || "";
      btnUserTop.innerHTML = `<i class="bi bi-sliders"></i> Pengaturan User`;
      btnUserTop.addEventListener("click", () => openSettingsPanel("user"));

      const btnAdminTop = document.createElement("button");
      btnAdminTop.type = "button";
      btnAdminTop.id = "ws-topmenu-admin-btn";
      btnAdminTop.className = btnUserTop.className;
      btnAdminTop.hidden = !isUserAdmin();
      btnAdminTop.innerHTML = `<i class="bi bi-shield-lock"></i> Pengaturan Admin`;
      btnAdminTop.addEventListener("click", () => openSettingsPanel("admin"));

      const logoutBtn = Array.from(profileDropdown.querySelectorAll("button")).find((b) => (b.textContent || "").toLowerCase().includes("keluar") || (b.textContent || "").toLowerCase().includes("logout"));
      if (logoutBtn) {
        profileDropdown.insertBefore(btnUserTop, logoutBtn);
        profileDropdown.insertBefore(btnAdminTop, logoutBtn);
      } else {
        profileDropdown.appendChild(btnUserTop);
        profileDropdown.appendChild(btnAdminTop);
      }
    }

    syncSidebarSubmenuRole();

    if (!byId("settings-panel")) {
      const panel = document.createElement("section");
      panel.id = "settings-panel";
      panel.hidden = true;

      const anchor = byId("backups-panel") || byId("analytics-panel") || byId("extra-panel");
      if (anchor && anchor.parentElement) {
        anchor.insertAdjacentElement("afterend", panel);
      } else {
        const main = document.querySelector("main");
        if (main) main.appendChild(panel);
      }
    }

    document.querySelectorAll('#side-menu [data-go]:not([data-go="settings"]):not([data-go="settings-user"]):not([data-go="settings-admin"])').forEach((btn) => {
      if (!btn.dataset.wsBound) {
        btn.dataset.wsBound = "1";
        btn.addEventListener("click", closeSettingsPanel);
      }
    });

    document.querySelectorAll("#tabs button").forEach((btn) => {
      if (!btn.dataset.wsBound) {
        btn.dataset.wsBound = "1";
        btn.addEventListener("click", closeSettingsPanel);
      }
    });
  }

  function openSettingsPanel(scope = "user") {
    ensureSettingsStylesheet();
    ensureNavigationEntryPoints();

    const admin = isUserAdmin();
    if (scope === "admin" && !admin) {
      scope = "user";
      if (typeof Swal !== "undefined") {
        Swal.fire("Akses Dibatasi", "Pengaturan Admin hanya dapat diakses oleh akun dengan role ADMIN.", "warning");
      }
    }

    activeScope = scope === "admin" ? "admin" : "user";
    draftAdminSettings = Object.assign({}, currentAdminSettings);
    draftUserSettings = loadUserSettings();

    const knownPanels = ["dashboard-panel", "installation-panel", "stats-panel", "connection", "form-card", "inventory-table-panel", "extra-panel", "users-panel", "warehouse-panel", "analytics-panel", "backups-panel"];

    knownPanels.forEach((id) => {
      const el = byId(id);
      if (el) el.hidden = true;
    });

    const panel = byId("settings-panel");
    if (panel) panel.hidden = false;

    toggleSettingsSubmenu(true);

    document.querySelectorAll("#tabs button").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll("#side-menu [data-go]").forEach((b) => {
      const go = b.dataset.go;
      const isMatch = (activeScope === "user" && go === "settings-user") || (activeScope === "admin" && go === "settings-admin");
      b.classList.toggle("active", isMatch);
    });

    const title = byId("title");
    if (title) {
      title.textContent = activeScope === "admin" ? "Pengaturan Website • Pengaturan Khusus Admin" : "Pengaturan Website • Pengaturan Tampilan & Alur Kerja User";
    }

    renderSettingsUI();
  }

  function closeSettingsPanel() {
    const panel = byId("settings-panel");
    if (panel) panel.hidden = true;
    ["settings", "settings-user", "settings-admin"].forEach((key) => {
      const btn = document.querySelector(`#side-menu [data-go="${key}"]`);
      if (btn) btn.classList.remove("active");
    });
  }

  function returnToMainDashboard() {
    closeSettingsPanel();
    const dashTab = Array.from(document.querySelectorAll("#tabs button, nav button, header button")).find((b) => (b.textContent || "").trim().toLowerCase().includes("dashboard"));
    if (dashTab) {
      dashTab.click();
    } else {
      const dash = byId("dashboard-panel");
      if (dash) dash.hidden = false;
    }
  }

  /* ============================================================
     TANGKAP INPUT AKTIF KE DRAFT SEBELUM PINDAH TAB
  ============================================================ */
  function captureActiveTabToDraft() {
    const userFieldMap = {
      "ws-u-default-tab": "default_tab",
      "ws-u-filter-switch": "filter_switch",
      "ws-u-filter-ap": "filter_ap",
      "ws-u-filter-rack": "filter_rack",
      "ws-u-search-q": "default_search_query",
      "ws-u-theme": "theme",
      "ws-u-font-scale": "font_scale",
      "ws-u-page-size": "page_size",
      "ws-u-density": "table_density",
      "ws-u-row-hl": "row_highlight",
      "ws-u-pdf-scope": "pdf_scope",
      "ws-u-pdf-orient": "pdf_orientation",
      "ws-u-pdf-paper": "pdf_paper_size",
      "ws-u-default-pic": "default_pic",
      "ws-u-unit-label": "user_unit_label",
      "ws-u-auto-refresh": "auto_refresh_sec",
    };

    Object.keys(userFieldMap).forEach((elId) => {
      const el = byId(elId);
      if (el) draftUserSettings[userFieldMap[elId]] = el.value;
    });

    const userToggleMap = {
      "ws-u-show-kpi": "show_dash_kpi",
      "ws-u-show-progress": "show_dash_progress",
      "ws-u-show-charts": "show_dash_charts",
      "ws-u-show-conn": "show_conn_bar",
      "ws-u-hl-damaged": "highlight_damaged_kpi",
      "ws-u-sticky-head": "sticky_table_header",
      "ws-u-hide-baris": "hide_baris_col",
      "ws-u-hide-aksi": "hide_aksi_col",
      "ws-u-hide-port": "hide_port_col",
      "ws-u-hide-kelengkapan": "hide_kelengkapan_col",
      "ws-u-hide-ukuran": "hide_ukuran_col",
      "ws-u-hide-penggantian": "hide_penggantian_col",
      "ws-u-hide-pic": "hide_pic_col",
      "ws-u-pdf-kpi": "pdf_include_kpi",
      "ws-u-refresh-silent": "refresh_silent",
      "ws-u-pause-hidden": "pause_when_hidden",
      "ws-u-shortcuts": "enable_shortcuts",
      "ws-u-instant-cache": "instant_cache_mode",
    };

    Object.keys(userToggleMap).forEach((elId) => {
      const el = byId(elId);
      if (el) draftUserSettings[userToggleMap[elId]] = el.checked ? "true" : "false";
    });

    const adminFieldMap = {
      "ws-admin-theme": "admin_theme",
      "ws-admin-page-size": "admin_page_size",
      "ws-admin-density": "admin_table_density",
      "ws-app-title": "app_title",
      "ws-app-subtitle": "app_subtitle",
      "ws-footer-text": "footer_text",
      "ws-helpdesk": "helpdesk_contact",
      "ws-logo-url": "logo_url",
      "ws-ba-prefix": "ba_prefix",
      "ws-ba-approver": "ba_default_approver",
      "ws-ba-recipient": "ba_recipient",
      "ws-ba-addr1": "ba_footer_addr1",
      "ws-ba-addr2": "ba_footer_addr2",
      "ws-ba-web": "ba_footer_web",
      "ws-max-photo": "max_photo_mb",
      "ws-photo-quality": "photo_quality",
      "ws-loc-presets": "location_presets",
      "ws-damaged-pct": "damaged_alert_pct",
      "ws-wh-cap": "warehouse_max_cap",
      "ws-session-hours": "session_timeout_hours",
      "ws-user-perm": "user_permission_mode",
      "ws-maint-msg": "maintenance_message",
      "ws-backup-days": "backup_reminder_days",
    };

    Object.keys(adminFieldMap).forEach((elId) => {
      const el = byId(elId);
      if (el) draftAdminSettings[adminFieldMap[elId]] = el.value;
    });

    const adminToggleMap = {
      "ws-dup-no": "prevent_duplicate_no",
      "ws-allow-reg": "allow_self_register",
      "ws-req-approval": "require_admin_approval",
      "ws-maint-mode": "maintenance_mode",
    };

    Object.keys(adminToggleMap).forEach((elId) => {
      const el = byId(elId);
      if (el) draftAdminSettings[adminToggleMap[elId]] = el.checked ? "true" : "false";
    });
  }

  /* ============================================================
     RENDER ANTARMUKA: PENGATURAN USER (6 MODUL DETAIL)
  ============================================================ */
  function buildFilterSelectOptions(selectedVal) {
    const opts = [
      { v: "ALL", label: "Semua Data (Tanpa Filter Awal)" },
      { v: "BELUM PENARIKAN", label: "BELUM PENARIKAN (Fokus Sisa Target)" },
      { v: "SUDAH PENARIKAN", label: "SUDAH PENARIKAN" },
      { v: "RUSAK", label: "Kondisi RUSAK (Perlu Perhatian)" },
      { v: "BAGUS", label: "Kondisi BAGUS" },
    ];
    return opts.map((o) => `<option value="${o.v}" ${selectedVal === o.v ? "selected" : ""}>${o.label}</option>`).join("");
  }

  function renderUserSettingsBody() {
    const u = draftUserSettings;
    const sess = getSession();
    let tabContent = "";

    if (activeUserTab === "workflow") {
      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-compass"></i> Halaman Awal & Kata Kunci Fokus</h4>
            <div class="ws-field">
              <label for="ws-u-default-tab">Tab yang Langsung Terbuka Setelah Login</label>
              <select id="ws-u-default-tab">
                <option value="dashboard" ${u.default_tab === "dashboard" ? "selected" : ""}>Dashboard Utama (Ringkasan & Grafik)</option>
                <option value="switch" ${u.default_tab === "switch" ? "selected" : ""}>Switch (Daftar Switch Penarikan)</option>
                <option value="ap" ${u.default_tab === "ap" ? "selected" : ""}>Access Point (AP)</option>
                <option value="rack" ${u.default_tab === "rack" ? "selected" : ""}>Indoor Rack</option>
              </select>
              <small>Mempercepat akses langsung ke tab perangkat yang paling sering Anda pantau.</small>
            </div>

            <div class="ws-field">
              <label for="ws-u-search-q">Kata Kunci Pencarian Otomatis (Opsional)</label>
              <input
                type="text"
                id="ws-u-search-q"
                value="${escapeHtml(u.default_search_query)}"
                placeholder="Kosongkan untuk semua, atau isi misal: PROCUREMENT / MA4 / IRWAN"
              />
              <small>Jika diisi, kolom <strong>Cari data pada tab aktif...</strong> otomatis terfilter dengan kata kunci ini saat membuka tabel.</small>
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-funnel-fill"></i> Filter Status Bawaan per Tab Perangkat</h4>
            <div class="ws-field">
              <label for="ws-u-filter-switch">Filter Otomatis Tab Switch</label>
              <select id="ws-u-filter-switch">${buildFilterSelectOptions(u.filter_switch)}</select>
            </div>
            <div class="ws-field">
              <label for="ws-u-filter-ap">Filter Otomatis Tab Access Point (AP)</label>
              <select id="ws-u-filter-ap">${buildFilterSelectOptions(u.filter_ap)}</select>
            </div>
            <div class="ws-field">
              <label for="ws-u-filter-rack">Filter Otomatis Tab Indoor Rack</label>
              <select id="ws-u-filter-rack">${buildFilterSelectOptions(u.filter_rack)}</select>
            </div>
          </div>
        </div>
      `;
    } else if (activeUserTab === "dashboard") {
      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-speedometer2"></i> Bagian yang Ditampilkan di Dashboard Utama</h4>
            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>4 Kartu Ringkasan KPI Atas</strong>
                <span>Total Perangkat, Kondisi Bagus, Kondisi Rusak, dan Sumber Data (3/3).</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-show-kpi" ${u.show_dash_kpi === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>

            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Progres Penarikan Perangkat Jaringan</strong>
                <span>Persentase unit sudah penarikan & sisa belum penarikan per kategori.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-show-progress" ${u.show_dash_progress === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>

            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Diagram Distribusi Perangkat & Ringkasan Kondisi</strong>
                <span>Grafik lingkaran Switch / AP / Indoor Rack dan bilah perbandingan kondisi.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-show-charts" ${u.show_dash_charts === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-bell-fill"></i> Indikator Status & Peringatan Visual</h4>
            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Tampilkan Bilah Hijau Status Koneksi Tab</strong>
                <span>Menampilkan bilah "Terhubung ke Switch / AP / Indoor Rack • X data".</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-show-conn" ${u.show_conn_bar === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>

            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Sorot Tegas Kartu "KONDISI RUSAK" Jika &gt; 0</strong>
                <span>Memberi bingkai merah peringatan saat ditemukan perangkat berstatus RUSAK.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-hl-damaged" ${u.highlight_damaged_kpi === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>
          </div>
        </div>
      `;
    } else if (activeUserTab === "display") {
      const swatchHtml = Object.keys(ACCENT_PALETTES)
        .map((key) => {
          const p = ACCENT_PALETTES[key];
          const isAct = (u.accent_color || "blue") === key;
          return `<button type="button" class="ws-swatch ${isAct ? "active" : ""}" data-user-accent="${key}">
            <i style="background:${p.primary}"></i> ${escapeHtml(p.label)}
          </button>`;
        })
        .join("");

      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-palette2"></i> Tema Layar, Warna Aksen & Ukuran Teks</h4>
            <div class="ws-field">
              <label for="ws-u-theme">Mode Tampilan User (Terpisah dari Admin)</label>
              <select id="ws-u-theme">
                <option value="dark" ${u.theme === "dark" ? "selected" : ""}>Mode Gelap (Dark Mode — Ruang Server)</option>
                <option value="light" ${u.theme === "light" ? "selected" : ""}>Mode Terang (Light Mode — Area Terbuka)</option>
              </select>
            </div>

            <div class="ws-field">
              <label>Warna Aksen Tombol & Tab Aktif</label>
              <div class="ws-swatches">${swatchHtml}</div>
            </div>

            <div class="ws-grid">
              <div class="ws-field">
                <label for="ws-u-font-scale">Ukuran Teks Antarmuka</label>
                <select id="ws-u-font-scale">
                  <option value="normal" ${u.font_scale === "normal" ? "selected" : ""}>Normal (100% — Laptop/PC)</option>
                  <option value="large" ${u.font_scale === "large" ? "selected" : ""}>Besar (110% — Tablet/HP)</option>
                  <option value="xlarge" ${u.font_scale === "xlarge" ? "selected" : ""}>Ekstra Besar (120% — Lapangan)</option>
                </select>
              </div>
              <div class="ws-field">
                <label for="ws-u-row-hl">Sorotan Baris BAGUS / RUSAK</label>
                <select id="ws-u-row-hl">
                  <option value="full" ${u.row_highlight === "full" ? "selected" : ""}>Warna Penuh Satu Baris</option>
                  <option value="border" ${u.row_highlight === "border" ? "selected" : ""}>Garis Tepi Kiri Saja</option>
                  <option value="subtle" ${u.row_highlight === "subtle" ? "selected" : ""}>Warna Lembut</option>
                  <option value="badge_only" ${u.row_highlight === "badge_only" ? "selected" : ""}>Hanya Label Status</option>
                </select>
              </div>
            </div>

            <div class="ws-grid">
              <div class="ws-field">
                <label for="ws-u-page-size">Baris per Halaman</label>
                <select id="ws-u-page-size">
                  <option value="10" ${u.page_size === "10" ? "selected" : ""}>10 baris</option>
                  <option value="25" ${u.page_size === "25" ? "selected" : ""}>25 baris</option>
                  <option value="50" ${u.page_size === "50" ? "selected" : ""}>50 baris</option>
                  <option value="100" ${u.page_size === "100" ? "selected" : ""}>100 baris</option>
                </select>
              </div>
              <div class="ws-field">
                <label for="ws-u-density">Kepadatan Tabel</label>
                <select id="ws-u-density">
                  <option value="normal" ${u.table_density === "normal" ? "selected" : ""}>Normal (Lega)</option>
                  <option value="compact" ${u.table_density === "compact" ? "selected" : ""}>Ringkas (Compact)</option>
                </select>
              </div>
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-layout-three-columns"></i> Sembunyikan Kolom & Header Tabel</h4>
            <small style="color:#82a7c7;">Centang kolom di bawah ini untuk <strong>menyembunyikannya</strong> dari tampilan tabel (sangat membantu agar tabel Indoor Rack 12 kolom pas di layar).</small>

            <div class="ws-col-checklist">
              <label class="ws-chk-pill">
                <input type="checkbox" id="ws-u-hide-aksi" ${u.hide_aksi_col === "true" ? "checked" : ""} />
                <span>Sembunyikan Kolom AKSI</span>
              </label>
              <label class="ws-chk-pill">
                <input type="checkbox" id="ws-u-hide-baris" ${u.hide_baris_col === "true" ? "checked" : ""} />
                <span>Sembunyikan Kolom BARIS</span>
              </label>
              <label class="ws-chk-pill">
                <input type="checkbox" id="ws-u-hide-port" ${u.hide_port_col === "true" ? "checked" : ""} />
                <span>Sembunyikan Keterangan Port</span>
              </label>
              <label class="ws-chk-pill">
                <input type="checkbox" id="ws-u-hide-kelengkapan" ${u.hide_kelengkapan_col === "true" ? "checked" : ""} />
                <span>Sembunyikan Kelengkapan</span>
              </label>
              <label class="ws-chk-pill">
                <input type="checkbox" id="ws-u-hide-ukuran" ${u.hide_ukuran_col === "true" ? "checked" : ""} />
                <span>Sembunyikan Ukuran Rack</span>
              </label>
              <label class="ws-chk-pill">
                <input type="checkbox" id="ws-u-hide-penggantian" ${u.hide_penggantian_col === "true" ? "checked" : ""} />
                <span>Sembunyikan Status Penggantian</span>
              </label>
              <label class="ws-chk-pill">
                <input type="checkbox" id="ws-u-hide-pic" ${u.hide_pic_col === "true" ? "checked" : ""} />
                <span>Sembunyikan Kolom PIC</span>
              </label>
            </div>

            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Kunci Judul Kolom Saat Scroll (Sticky Header)</strong>
                <span>Header kolom tetap terlihat di atas saat menggulir data panjang.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-sticky-head" ${u.sticky_table_header === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>
          </div>
        </div>
      `;
    } else if (activeUserTab === "pdf") {
      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-file-earmark-pdf-fill"></i> Preferensi Tombol "Export PDF"</h4>
            <div class="ws-field">
              <label for="ws-u-pdf-scope">Cakupan Data Saat Klik Export PDF</label>
              <select id="ws-u-pdf-scope">
                <option value="filtered" ${u.pdf_scope === "filtered" ? "selected" : ""}>Sesuai Filter & Pencarian Aktif (Misal: Hanya RUSAK)</option>
                <option value="all" ${u.pdf_scope === "all" ? "selected" : ""}>Seluruh Data pada Tab Aktif (Reset Filter Otomatis)</option>
              </select>
            </div>

            <div class="ws-grid">
              <div class="ws-field">
                <label for="ws-u-pdf-orient">Orientasi Kertas Default</label>
                <select id="ws-u-pdf-orient">
                  <option value="landscape" ${u.pdf_orientation === "landscape" ? "selected" : ""}>Landscape (Mendatar)</option>
                  <option value="portrait" ${u.pdf_orientation === "portrait" ? "selected" : ""}>Portrait (Tegak)</option>
                </select>
              </div>
              <div class="ws-field">
                <label for="ws-u-pdf-paper">Ukuran Kertas PDF</label>
                <select id="ws-u-pdf-paper">
                  <option value="a4" ${u.pdf_paper_size === "a4" ? "selected" : ""}>A4 (Standar)</option>
                  <option value="folio" ${u.pdf_paper_size === "folio" ? "selected" : ""}>F4 / Folio (215 x 330 mm)</option>
                  <option value="letter" ${u.pdf_paper_size === "letter" ? "selected" : ""}>Letter</option>
                </select>
              </div>
            </div>

            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Sertakan Ringkasan KPI pada Laporan PDF</strong>
                <span>Menambahkan catatan jumlah Total, Bagus, Rusak, dan Progres Penarikan.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-pdf-kpi" ${u.pdf_include_kpi === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-person-badge"></i> Identitas Petugas (PIC) & Unit Kerja</h4>
            <div class="ws-field">
              <label for="ws-u-default-pic">Nama Petugas / PIC Lapangan Default</label>
              <input
                type="text"
                id="ws-u-default-pic"
                value="${escapeHtml(u.default_pic || sess?.name || "")}"
                placeholder="Contoh: IRWAN / UDIN"
              />
              <small>Otomatis terisi pada kolom petugas lapangan dan identitas pencetak laporan.</small>
            </div>

            <div class="ws-field">
              <label for="ws-u-unit-label">Keterangan Unit / Bagian</label>
              <input
                type="text"
                id="ws-u-unit-label"
                value="${escapeHtml(u.user_unit_label)}"
                placeholder="Contoh: Tim Lapangan ICT RU II Dumai"
              />
            </div>
          </div>
        </div>
      `;
    } else if (activeUserTab === "sync") {
      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-lightning-charge-fill"></i> Akselerasi Cache & Pembaruan Data Otomatis</h4>
            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Mode Respon Instan (&lt; 2 ms Instant Cache)</strong>
                <span>Menampilkan data cache seketika saat pindah tab sambil sinkronisasi latar belakang.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-instant-cache" ${u.instant_cache_mode !== "false" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>

            <div class="ws-field">
              <label for="ws-u-auto-refresh">Interval Sinkronisasi Otomatis Google Sheets</label>
              <select id="ws-u-auto-refresh">
                <option value="0" ${u.auto_refresh_sec === "0" ? "selected" : ""}>Manual (Hanya saat klik tombol Refresh)</option>
                <option value="30" ${u.auto_refresh_sec === "30" ? "selected" : ""}>Setiap 30 Detik (Pemantauan Intensif)</option>
                <option value="60" ${u.auto_refresh_sec === "60" ? "selected" : ""}>Setiap 1 Menit</option>
                <option value="180" ${u.auto_refresh_sec === "180" ? "selected" : ""}>Setiap 3 Menit</option>
                <option value="300" ${u.auto_refresh_sec === "300" ? "selected" : ""}>Setiap 5 Menit</option>
              </select>
            </div>

            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Sinkronisasi Senyap (Tanpa Pop-up Notifikasi)</strong>
                <span>Memperbarui angka dashboard dan tabel secara halus di latar belakang.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-refresh-silent" ${u.refresh_silent === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>

            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Jeda Otomatis Saat Tab Browser Ditinggalkan</strong>
                <span>Menghemat kuota internet dan baterai ketika membuka tab/aplikasi lain.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-pause-hidden" ${u.pause_when_hidden === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-keyboard"></i> Pintasan Keyboard & Diagnostik Server</h4>
            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Aktifkan Pintasan Keyboard Cepat (Laptop/PC)</strong>
                <span>Mempercepat navigasi tanpa banyak klik mouse.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-u-shortcuts" ${u.enable_shortcuts === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>

            <div class="ws-kbd-list">
              <div class="ws-kbd-item"><span>Cari Data</span><kbd>/ atau Ctrl+K</kbd></div>
              <div class="ws-kbd-item"><span>Refresh Data</span><kbd>Alt + R</kbd></div>
              <div class="ws-kbd-item"><span>Export PDF</span><kbd>Alt + P</kbd></div>
              <div class="ws-kbd-item"><span>Pindah Tab 1-4</span><kbd>Alt + 1..4</kbd></div>
            </div>

            <div class="ws-diag-box" id="ws-diag-output">
              Status Server: <strong>${resolveApiUrl() ? "Terhubung ke Google Apps Script" : "URL API belum diatur"}</strong> • Sinkronisasi Terakhir: <strong>${escapeHtml(lastSyncTimeStr)}</strong>
            </div>

            <div class="ws-tool-row">
              <button type="button" id="ws-btn-ping-api" class="ws-btn-sec">
                <i class="bi bi-activity"></i> Uji Koneksi Server (Ping)
              </button>
              <button type="button" id="ws-btn-clear-cache" class="ws-btn-sec">
                <i class="bi bi-arrow-clockwise"></i> Bersihkan Cache & Muat Ulang
              </button>
            </div>
          </div>
        </div>
      `;
    } else {
      const loginTs = Number(sessionStorage.getItem(LOGIN_TS_KEY) || Date.now());
      const maxHours = Math.max(1, Number(currentAdminSettings.session_timeout_hours) || 6);
      const endTs = new Date(loginTs + maxHours * 60 * 60 * 1000);
      const endLabel = endTs.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
      const permLabel = currentAdminSettings.user_permission_mode === "readonly" ? "Hanya Lihat Data (Read-Only)" : "Lihat Data & Update Progres Penarikan";

      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-person-vcard-fill"></i> Informasi Akun & Status Sesi</h4>
            <div class="ws-diag-box">
              Nama Pengguna: <strong>${escapeHtml(sess?.name || "-")}</strong><br/>
              Email / Gmail: <strong>${escapeHtml(sess?.email || "-")}</strong><br/>
              Hak Akses (Role): <strong>${escapeHtml(sess?.role || "USER")}</strong> (${escapeHtml(permLabel)})<br/>
              Batas Sesi Login Aktif: <strong>Selesai pukul ${escapeHtml(endLabel)} WIB (${maxHours} jam)</strong>
            </div>
            <div class="ws-tool-row">
              <button type="button" id="ws-btn-open-profile" class="ws-btn-sec">
                <i class="bi bi-person-gear"></i> Buka Edit Profil & Ganti Password
              </button>
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-cloud-arrow-up"></i> Simpan & Pindahkan Pengaturan User (.json)</h4>
            <p style="margin:0; font-size:12.5px; color:#8bb4d3; line-height:1.5;">
              Unduh seluruh pengaturan pribadi Anda (filter otomatis, kolom tersembunyi, tema, dan orientasi PDF) agar mudah dipasang di HP atau laptop lain.
            </p>
            <div class="ws-tool-row">
              <button type="button" id="ws-btn-export-user-cfg" class="ws-btn-sec">
                <i class="bi bi-download"></i> Export Preferensi User (.json)
              </button>
              <label class="ws-btn-sec" style="cursor:pointer;">
                <i class="bi bi-upload"></i> Import Preferensi User (.json)
                <input type="file" id="ws-inp-import-user-cfg" accept="application/json" hidden />
              </label>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="ws-isolation-note">
        <i class="bi bi-person-check-fill"></i>
        <span>Pengaturan di bawah ini khusus untuk akun <strong>${escapeHtml(sess?.email || "User")}</strong> dan terpisah sepenuhnya dari pengaturan Admin.</span>
      </div>

      <div class="ws-tabs">
        <button type="button" class="ws-tab-btn ${activeUserTab === "workflow" ? "active" : ""}" data-ws-utab="workflow">
          <i class="bi bi-compass"></i> Alur Kerja & Filter
        </button>
        <button type="button" class="ws-tab-btn ${activeUserTab === "dashboard" ? "active" : ""}" data-ws-utab="dashboard">
          <i class="bi bi-speedometer2"></i> Dashboard & KPI
        </button>
        <button type="button" class="ws-tab-btn ${activeUserTab === "display" ? "active" : ""}" data-ws-utab="display">
          <i class="bi bi-palette2"></i> Tampilan & Kolom Tabel
        </button>
        <button type="button" class="ws-tab-btn ${activeUserTab === "pdf" ? "active" : ""}" data-ws-utab="pdf">
          <i class="bi bi-file-earmark-pdf"></i> Export PDF & PIC
        </button>
        <button type="button" class="ws-tab-btn ${activeUserTab === "sync" ? "active" : ""}" data-ws-utab="sync">
          <i class="bi bi-lightning-charge"></i> Kecepatan & Keyboard
        </button>
        <button type="button" class="ws-tab-btn ${activeUserTab === "account" ? "active" : ""}" data-ws-utab="account">
          <i class="bi bi-person-vcard"></i> Akun & Backup
        </button>
      </div>
      ${tabContent}
    `;
  }

  /* ============================================================
     RENDER ANTARMUKA: PENGATURAN ADMIN (6 MODUL KHUSUS ADMIN)
  ============================================================ */
  function renderAdminSettingsBody(s) {
    let tabContent = "";

    if (activeAdminTab === "display") {
      const swatchHtml = Object.keys(ACCENT_PALETTES)
        .map((key) => {
          const p = ACCENT_PALETTES[key];
          const isAct = (s.admin_accent_color || "blue") === key;
          return `<button type="button" class="ws-swatch ${isAct ? "active" : ""}" data-admin-accent="${key}">
            <i style="background:${p.primary}"></i> ${escapeHtml(p.label)}
          </button>`;
        })
        .join("");

      tabContent = `
        <div class="ws-isolation-note">
          <i class="bi bi-shield-lock-fill"></i>
          <span>Tampilan di bawah ini (Tema Gelap/Terang, Warna Aksen, dan Kepadatan Tabel) <strong>hanya berlaku saat login sebagai ADMIN</strong>. Tampilan akun <strong>USER</strong> tidak ikut berubah.</span>
        </div>

        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-palette2"></i> Tema Gelap / Terang (Khusus Admin)</h4>
            <div class="ws-field">
              <label for="ws-admin-theme">Mode Tampilan Halaman Admin</label>
              <select id="ws-admin-theme">
                <option value="dark" ${(s.admin_theme || "dark") === "dark" ? "selected" : ""}>Mode Gelap (Dark Mode — Khusus Admin)</option>
                <option value="light" ${s.admin_theme === "light" ? "selected" : ""}>Mode Terang (Light Mode — Khusus Admin)</option>
              </select>
            </div>
            <div class="ws-field">
              <label>Warna Aksen Antarmuka Admin</label>
              <div class="ws-swatches">${swatchHtml}</div>
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-table"></i> Tata Letak Tabel (Khusus Admin)</h4>
            <div class="ws-field">
              <label for="ws-admin-page-size">Jumlah Baris Default Tabel Admin</label>
              <select id="ws-admin-page-size">
                <option value="10" ${(s.admin_page_size || "10") === "10" ? "selected" : ""}>10 data per halaman</option>
                <option value="25" ${s.admin_page_size === "25" ? "selected" : ""}>25 data per halaman</option>
                <option value="50" ${s.admin_page_size === "50" ? "selected" : ""}>50 data per halaman</option>
                <option value="100" ${s.admin_page_size === "100" ? "selected" : ""}>100 data per halaman</option>
              </select>
            </div>
            <div class="ws-field">
              <label for="ws-admin-density">Kepadatan Baris Tabel Admin</label>
              <select id="ws-admin-density">
                <option value="normal" ${(s.admin_table_density || "normal") === "normal" ? "selected" : ""}>Normal (Lega)</option>
                <option value="compact" ${s.admin_table_density === "compact" ? "selected" : ""}>Ringkas (Compact)</option>
              </select>
            </div>
          </div>
        </div>
      `;
    } else if (activeAdminTab === "branding") {
      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-building"></i> Identitas Aplikasi & Unit Operasi</h4>
            <div class="ws-field">
              <label for="ws-app-title">Judul Utama Website (Tab Browser)</label>
              <input type="text" id="ws-app-title" value="${escapeHtml(s.app_title)}" />
            </div>
            <div class="ws-field">
              <label for="ws-app-subtitle">Subjudul Header / Unit Kerja</label>
              <input type="text" id="ws-app-subtitle" value="${escapeHtml(s.app_subtitle)}" />
            </div>
            <div class="ws-field">
              <label for="ws-helpdesk">Kontak Helpdesk / PIC IT Lapangan</label>
              <input type="text" id="ws-helpdesk" value="${escapeHtml(s.helpdesk_contact)}" />
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-image"></i> Logo Instansi & Footer Halaman</h4>
            <div class="ws-field">
              <label for="ws-logo-url">URL Gambar Logo Pertamina Patra Niaga</label>
              <input type="text" id="ws-logo-url" value="${escapeHtml(s.logo_url)}" />
            </div>
            <div class="ws-logo-preview">
              <img id="ws-logo-img-preview" src="${escapeHtml(s.logo_url)}" alt="Preview Logo" />
              <span>Pratinjau Logo Tab Browser, Header & Dokumen PDF</span>
            </div>
            <div class="ws-field">
              <label for="ws-footer-text">Teks Kaki Halaman (Footer Global)</label>
              <input type="text" id="ws-footer-text" value="${escapeHtml(s.footer_text)}" />
            </div>
          </div>
        </div>
      `;
    } else if (activeAdminTab === "ba") {
      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-file-earmark-text"></i> Penomoran & Pejabat Penandatangan</h4>
            <div class="ws-field">
              <label for="ws-ba-prefix">Awalan Nomor Berita Acara Default</label>
              <input type="text" id="ws-ba-prefix" value="${escapeHtml(s.ba_prefix)}" />
            </div>
            <div class="ws-field">
              <label for="ws-ba-approver">Nama Default "Mengetahui / Penanggung Jawab"</label>
              <input type="text" id="ws-ba-approver" value="${escapeHtml(s.ba_default_approver)}" />
            </div>
            <div class="ws-field">
              <label for="ws-ba-recipient">Tujuan Surat Default (Yang Terhormat)</label>
              <input type="text" id="ws-ba-recipient" value="${escapeHtml(s.ba_recipient)}" />
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-camera"></i> Kaki Surat & Kualitas Lampiran Foto PDF</h4>
            <div class="ws-field">
              <label for="ws-ba-addr1">Alamat Kaki Surat Baris 1 & 2</label>
              <input type="text" id="ws-ba-addr1" value="${escapeHtml(s.ba_footer_addr1)}" style="margin-bottom:6px;" />
              <input type="text" id="ws-ba-addr2" value="${escapeHtml(s.ba_footer_addr2)}" />
            </div>
            <div class="ws-field">
              <label for="ws-ba-web">Website Resmi pada Kaki Surat</label>
              <input type="text" id="ws-ba-web" value="${escapeHtml(s.ba_footer_web)}" />
            </div>
            <div class="ws-grid">
              <div class="ws-field">
                <label for="ws-max-photo">Maks. Ukuran Foto (MB)</label>
                <input type="number" id="ws-max-photo" min="1" max="25" value="${escapeHtml(s.max_photo_mb)}" />
              </div>
              <div class="ws-field">
                <label for="ws-photo-quality">Kualitas Kompresi PDF</label>
                <select id="ws-photo-quality">
                  <option value="0.95" ${s.photo_quality === "0.95" ? "selected" : ""}>Tinggi (95%)</option>
                  <option value="0.88" ${s.photo_quality === "0.88" ? "selected" : ""}>Standar (88%)</option>
                  <option value="0.72" ${s.photo_quality === "0.72" ? "selected" : ""}>Ringan (72%)</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (activeAdminTab === "inventory") {
      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-geo-alt-fill"></i> Master Preset Lokasi / Area Kilang</h4>
            <div class="ws-field">
              <label for="ws-loc-presets">Daftar Lokasi Baku (Satu Lokasi per Baris)</label>
              <textarea id="ws-loc-presets" rows="7">${escapeHtml(s.location_presets)}</textarea>
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-sliders2-vertical"></i> Ambang Batas Peringatan & Validasi</h4>
            <div class="ws-field">
              <label for="ws-damaged-pct">Ambang Peringatan Perangkat Rusak (%)</label>
              <input type="number" id="ws-damaged-pct" min="5" max="95" value="${escapeHtml(s.damaged_alert_pct)}" />
            </div>
            <div class="ws-field">
              <label for="ws-wh-cap">Kapasitas Maksimal Penyimpanan Gudang (Unit)</label>
              <input type="number" id="ws-wh-cap" min="10" max="10000" value="${escapeHtml(s.warehouse_max_cap)}" />
            </div>
            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Cegah Duplikasi Nomor Perangkat</strong>
                <span>Menolak simpan data baru jika nomor perangkat sudah terdaftar pada tab yang sama.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-dup-no" ${s.prevent_duplicate_no === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>
          </div>
        </div>
      `;
    } else if (activeAdminTab === "security") {
      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-person-lock"></i> Kebijakan Registrasi & Peran Pengguna</h4>
            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Izinkan Pendaftaran Akun Mandiri</strong>
                <span>Buka pendaftaran akun baru pada halaman login.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-allow-reg" ${s.allow_self_register === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>

            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Wajib Persetujuan Admin (Status PENDING)</strong>
                <span>Akun baru tidak bisa masuk sebelum disetujui di menu Kelola Pengguna.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-req-approval" ${s.require_admin_approval === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>

            <div class="ws-field">
              <label for="ws-user-perm">Hak Akses Akun Non-Admin (Role USER)</label>
              <select id="ws-user-perm">
                <option value="update_progress" ${s.user_permission_mode === "update_progress" ? "selected" : ""}>Lihat Data & Update Progres Penarikan</option>
                <option value="readonly" ${s.user_permission_mode === "readonly" ? "selected" : ""}>Hanya Lihat Data (Read-Only Ketat)</option>
              </select>
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-clock-history"></i> Keamanan Sesi Login</h4>
            <div class="ws-field">
              <label for="ws-session-hours">Batas Durasi Sesi Login Otomatis Keluar (Jam)</label>
              <select id="ws-session-hours">
                <option value="4" ${s.session_timeout_hours === "4" ? "selected" : ""}>4 Jam (Keamanan Tinggi)</option>
                <option value="6" ${s.session_timeout_hours === "6" ? "selected" : ""}>6 Jam (Default Sistem RU II)</option>
                <option value="8" ${s.session_timeout_hours === "8" ? "selected" : ""}>8 Jam (1 Shift Kerja)</option>
                <option value="12" ${s.session_timeout_hours === "12" ? "selected" : ""}>12 Jam</option>
                <option value="24" ${s.session_timeout_hours === "24" ? "selected" : ""}>24 Jam</option>
              </select>
            </div>
          </div>
        </div>
      `;
    } else {
      const lastBackupTs = Number(localStorage.getItem(LAST_BACKUP_KEY) || 0);
      const lastBackupLabel = lastBackupTs ? new Date(lastBackupTs).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "Belum tercatat di browser ini";

      tabContent = `
        <div class="ws-grid">
          <div class="ws-card">
            <h4><i class="bi bi-cone-striped"></i> Mode Pemeliharaan & Pengingat Backup</h4>
            <div class="ws-toggle-row">
              <div class="ws-toggle-info">
                <strong>Aktifkan Banner Pemeliharaan Sistem</strong>
                <span>Menampilkan pemberitahuan pemeliharaan di bagian atas layar seluruh pengguna.</span>
              </div>
              <label class="ws-switch">
                <input type="checkbox" id="ws-maint-mode" ${s.maintenance_mode === "true" ? "checked" : ""} />
                <span class="ws-slider"></span>
              </label>
            </div>

            <div class="ws-field">
              <label for="ws-maint-msg">Teks Pesan Pemeliharaan</label>
              <textarea id="ws-maint-msg" rows="2">${escapeHtml(s.maintenance_message)}</textarea>
            </div>

            <div class="ws-field">
              <label for="ws-backup-days">Interval Pengingat Backup Data (Hari)</label>
              <select id="ws-backup-days">
                <option value="7" ${s.backup_reminder_days === "7" ? "selected" : ""}>Setiap 7 Hari (Mingguan)</option>
                <option value="14" ${s.backup_reminder_days === "14" ? "selected" : ""}>Setiap 14 Hari (2 Minggu)</option>
                <option value="30" ${s.backup_reminder_days === "30" ? "selected" : ""}>Setiap 30 Hari (Bulanan)</option>
              </select>
            </div>
          </div>

          <div class="ws-card">
            <h4><i class="bi bi-hdd-network"></i> Cadangan & Pemulihan Konfigurasi Website</h4>
            <div class="ws-diag-box" id="ws-diag-output">
              Backup Data Terakhir: <strong>${escapeHtml(lastBackupLabel)}</strong><br/>
              Penyimpanan Global: <strong>Tab Pengaturan_Website (Google Sheets)</strong>
            </div>

            <div class="ws-tool-row">
              <button type="button" id="ws-btn-export-cfg" class="ws-btn-sec">
                <i class="bi bi-download"></i> Export Pengaturan (.json)
              </button>
              <label class="ws-btn-sec" style="cursor:pointer;">
                <i class="bi bi-upload"></i> Import Pengaturan (.json)
                <input type="file" id="ws-inp-import-cfg" accept="application/json" hidden />
              </label>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="ws-tabs">
        <button type="button" class="ws-tab-btn ${activeAdminTab === "display" ? "active" : ""}" data-ws-tab="display">
          <i class="bi bi-palette2"></i> Tampilan Admin
        </button>
        <button type="button" class="ws-tab-btn ${activeAdminTab === "branding" ? "active" : ""}" data-ws-tab="branding">
          <i class="bi bi-building"></i> Identitas & Branding
        </button>
        <button type="button" class="ws-tab-btn ${activeAdminTab === "ba" ? "active" : ""}" data-ws-tab="ba">
          <i class="bi bi-file-earmark-pdf"></i> Berita Acara & PDF
        </button>
        <button type="button" class="ws-tab-btn ${activeAdminTab === "inventory" ? "active" : ""}" data-ws-tab="inventory">
          <i class="bi bi-geo-alt"></i> Lokasi & Validasi
        </button>
        <button type="button" class="ws-tab-btn ${activeAdminTab === "security" ? "active" : ""}" data-ws-tab="security">
          <i class="bi bi-shield-lock"></i> Akses & Keamanan
        </button>
        <button type="button" class="ws-tab-btn ${activeAdminTab === "system" ? "active" : ""}" data-ws-tab="system">
          <i class="bi bi-hdd-network"></i> Pemeliharaan & Backup
        </button>
      </div>
      ${tabContent}
    `;
  }

  function renderSettingsUI() {
    const panel = byId("settings-panel");
    if (!panel) return;

    const admin = isUserAdmin();
    const isAdminView = activeScope === "admin" && admin;
    const s = draftAdminSettings;

    const scopeSwitcherHtml = admin
      ? `
        <div class="ws-scope-switcher">
          <button type="button" class="ws-scope-pill ${!isAdminView ? "active" : ""}" data-ws-scope="user">
            <i class="bi bi-person-sliders"></i> Pengaturan User
          </button>
          <button type="button" class="ws-scope-pill ${isAdminView ? "active" : ""}" data-ws-scope="admin">
            <i class="bi bi-shield-lock-fill"></i> Pengaturan Admin
          </button>
        </div>
      `
      : `
        <div class="ws-scope-switcher">
          <span class="ws-scope-pill active"><i class="bi bi-person-sliders"></i> Pengaturan User</span>
        </div>
      `;

    panel.innerHTML = `
      <div class="ws-header">
        <div>
          <span class="ws-kicker">
            <i class="bi ${isAdminView ? "bi-shield-lock-fill" : "bi-person-sliders"}"></i>
            ${isAdminView ? "PENGATURAN WEBSITE • KHUSUS ADMIN" : "PENGATURAN WEBSITE • KHUSUS USER"}
          </span>
          <h2>${isAdminView ? "Pengaturan Admin" : "Pengaturan User"}</h2>
          <p>
            ${
              isAdminView
                ? "Kelola tampilan khusus Admin (tema gelap/terang, aksen, tabel) serta konfigurasi global sistem."
                : "Atur tab awal, filter otomatis per perangkat, visibilitas dashboard, kolom tabel, Export PDF, cache instan, dan pintasan cepat."
            }
          </p>
        </div>
        <div class="ws-header-right">
          ${scopeSwitcherHtml}
          <button type="button" id="ws-btn-back-main" class="ws-btn-sec">
            <i class="bi bi-arrow-left"></i> Kembali ke Dashboard
          </button>
        </div>
      </div>

      ${isAdminView ? renderAdminSettingsBody(s) : renderUserSettingsBody()}

      <div class="ws-save-footer">
        <span>
          <i class="bi bi-info-circle"></i>
          ${isAdminView ? "Tampilan Admin hanya berlaku pada akun Admin, sedangkan konfigurasi sistem disimpan ke Google Sheets." : "Pengaturan User tersimpan terpisah untuk akun Anda dan langsung diterapkan pada seluruh halaman."}
        </span>
        <div class="ws-save-actions">
          <button type="button" id="ws-btn-reset" class="ws-btn-sec">
            <i class="bi bi-arrow-counterclockwise"></i> ${isAdminView ? "Reset Pengaturan Admin" : "Reset Pengaturan User"}
          </button>
          <button type="button" id="ws-btn-save" class="ws-btn-primary">
            <i class="bi bi-check2-circle"></i> ${isAdminView ? "Simpan Pengaturan Admin" : "Simpan Pengaturan User"}
          </button>
        </div>
      </div>
    `;

    byId("ws-btn-back-main")?.addEventListener("click", returnToMainDashboard);

    panel.querySelectorAll("[data-ws-scope]").forEach((btn) => {
      btn.addEventListener("click", () => {
        captureActiveTabToDraft();
        openSettingsPanel(btn.dataset.wsScope);
      });
    });

    panel.querySelectorAll("[data-ws-utab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        captureActiveTabToDraft();
        activeUserTab = btn.dataset.wsUtab;
        renderSettingsUI();
      });
    });

    panel.querySelectorAll("[data-ws-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        captureActiveTabToDraft();
        activeAdminTab = btn.dataset.wsTab;
        renderSettingsUI();
      });
    });

    byId("ws-logo-url")?.addEventListener("input", (e) => {
      const prev = byId("ws-logo-img-preview");
      if (prev) prev.src = e.target.value.trim();
    });

    byId("ws-admin-theme")?.addEventListener("change", (e) => {
      draftAdminSettings.admin_theme = e.target.value;
      if (isUserAdmin()) setDocumentThemeSafely(e.target.value);
    });

    panel.querySelectorAll("[data-admin-accent]").forEach((btn) => {
      btn.addEventListener("click", () => {
        captureActiveTabToDraft();
        draftAdminSettings.admin_accent_color = btn.dataset.adminAccent;
        if (isUserAdmin()) {
          const palette = ACCENT_PALETTES[draftAdminSettings.admin_accent_color] || ACCENT_PALETTES.blue;
          document.documentElement.style.setProperty("--ws-accent", palette.primary);
          document.documentElement.style.setProperty("--ws-accent-dark", palette.secondary);
          document.documentElement.style.setProperty("--ws-accent-glow", palette.glow);
        }
        renderSettingsUI();
      });
    });

    byId("ws-u-theme")?.addEventListener("change", (e) => {
      draftUserSettings.theme = e.target.value;
      if (!isUserAdmin()) setDocumentThemeSafely(e.target.value);
    });

    panel.querySelectorAll("[data-user-accent]").forEach((btn) => {
      btn.addEventListener("click", () => {
        captureActiveTabToDraft();
        draftUserSettings.accent_color = btn.dataset.userAccent;
        if (!isUserAdmin()) {
          const palette = ACCENT_PALETTES[draftUserSettings.accent_color] || ACCENT_PALETTES.blue;
          document.documentElement.style.setProperty("--ws-accent", palette.primary);
          document.documentElement.style.setProperty("--ws-accent-dark", palette.secondary);
          document.documentElement.style.setProperty("--ws-accent-glow", palette.glow);
        }
        renderSettingsUI();
      });
    });

    byId("ws-btn-open-profile")?.addEventListener("click", () => {
      closeSettingsPanel();
      if (typeof openProfileModal === "function") {
        openProfileModal();
        return;
      }
      const profileBtn = Array.from(document.querySelectorAll("button")).find((b) => {
        if (b.closest("#settings-panel")) return false;
        const t = (b.textContent || "").toLowerCase();
        return t.includes("profil") || t.includes("password");
      });
      if (profileBtn) profileBtn.click();
    });

    byId("ws-btn-export-user-cfg")?.addEventListener("click", () => {
      captureActiveTabToDraft();
      const blob = new Blob([JSON.stringify(draftUserSettings, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `preferensi-user-pertamina-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    });

    byId("ws-inp-import-user-cfg")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          Object.keys(DEFAULT_USER_SETTINGS).forEach((k) => {
            if (parsed[k] !== undefined) draftUserSettings[k] = String(parsed[k]);
          });
          saveUserSettings(draftUserSettings);
          lastColCssSignature = "";
          applyAllSettingsToDOM();
          renderSettingsUI();
          if (typeof Swal !== "undefined") {
            Swal.fire({
              icon: "success",
              title: "Preferensi User Dimuat",
              text: "Setelan berhasil diimpor dan diterapkan pada akun Anda.",
              timer: 1600,
              showConfirmButton: false,
            });
          }
        } catch (_) {
          alert("Format file JSON preferensi User tidak valid.");
        }
      };
      reader.readAsText(file);
    });

    byId("ws-btn-clear-cache")?.addEventListener("click", () => {
      clearAllInstantApiCache();
      ["switch", "ap", "rack"].forEach((t) => {
        if (typeof clearInventoryCache === "function") clearInventoryCache(t);
      });
      const refreshBtn = byId("btn-refresh") || Array.from(document.querySelectorAll("button")).find((b) => !b.closest("#settings-panel") && (b.textContent || "").trim().toLowerCase() === "refresh");
      if (refreshBtn) refreshBtn.click();

      if (typeof Swal !== "undefined") {
        Swal.fire({
          icon: "success",
          title: "Cache Dibersihkan",
          text: "Data inventaris dimuat ulang secara segar dari Google Sheets.",
          timer: 1500,
          showConfirmButton: false,
        });
      } else {
        alert("Cache lokal berhasil dibersihkan.");
      }
    });

    byId("ws-btn-ping-api")?.addEventListener("click", async () => {
      const out = byId("ws-diag-output");
      const url = resolveApiUrl();
      if (!url) {
        out.innerHTML = `<span style="color:#f87171;">URL Web App Apps Script tidak ditemukan.</span>`;
        return;
      }
      out.textContent = "Menguji kecepatan respons server Google Apps Script...";
      const t0 = performance.now();
      try {
        const res = await fetch(url, {
          method: "POST",
          body: new URLSearchParams({ action: "settings_get" }),
        });
        const json = await res.json();
        const ms = Math.round(performance.now() - t0);
        const speedLabel = ms < 900 ? "Sangat Cepat" : ms < 2200 ? "Normal" : "Sinyal Lambat";
        if (json.status === "success") {
          out.innerHTML = `<span style="color:#34d399;">✓ Koneksi Aktif (${speedLabel})</span> • Waktu respons: <strong>${ms} ms</strong> • Konfigurasi server sinkron.`;
        } else {
          out.innerHTML = `<span style="color:#fbbf24;">Server merespons (${ms} ms):</span> ${escapeHtml(json.message || "")}`;
        }
      } catch (err) {
        out.innerHTML = `<span style="color:#f87171;">✕ Gagal terhubung ke server:</span> ${escapeHtml(err.message || err)}`;
      }
    });

    byId("ws-btn-export-cfg")?.addEventListener("click", () => {
      captureActiveTabToDraft();
      const blob = new Blob([JSON.stringify(draftAdminSettings, null, 2)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `pengaturan-admin-pertamina-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(a.href);
    });

    byId("ws-inp-import-cfg")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result || "{}"));
          Object.keys(DEFAULT_ADMIN_SETTINGS).forEach((k) => {
            if (parsed[k] !== undefined) draftAdminSettings[k] = String(parsed[k]);
          });
          currentAdminSettings = Object.assign({}, draftAdminSettings);
          applyAllSettingsToDOM();
          renderSettingsUI();
          if (typeof Swal !== "undefined") {
            Swal.fire("Berhasil Dimuat", "File konfigurasi berhasil dimuat. Klik 'Simpan Pengaturan Admin' untuk menerapkan.", "info");
          }
        } catch (_) {
          alert("Format file JSON pengaturan tidak valid.");
        }
      };
      reader.readAsText(file);
    });

    byId("ws-btn-reset")?.addEventListener("click", () => {
      if (isAdminView) {
        draftAdminSettings = Object.assign({}, DEFAULT_ADMIN_SETTINGS);
        currentAdminSettings = Object.assign({}, DEFAULT_ADMIN_SETTINGS);
        saveAdminDisplayPrefs({
          theme: "dark",
          accent_color: "blue",
          page_size: "10",
          table_density: "normal",
        });
        saveGlobalAdminSettings(currentAdminSettings);
        applyAllSettingsToDOM();
        renderSettingsUI();
      } else {
        draftUserSettings = Object.assign({}, DEFAULT_USER_SETTINGS);
        saveUserSettings(draftUserSettings);
        lastColCssSignature = "";
        applyAllSettingsToDOM();
        renderSettingsUI();
      }
    });

    byId("ws-btn-save")?.addEventListener("click", saveSettingsHandler);
  }

  async function saveSettingsHandler() {
    const saveBtn = byId("ws-btn-save");
    const admin = isUserAdmin();
    const isAdminView = activeScope === "admin" && admin;

    captureActiveTabToDraft();

    if (!isAdminView) {
      saveUserSettings(draftUserSettings);
      lastColCssSignature = "";
      applyAllSettingsToDOM();
      applyWorkflowFiltersForCurrentTab();

      if (typeof Swal !== "undefined") {
        Swal.fire({
          icon: "success",
          title: "Pengaturan User Tersimpan",
          text: "Seluruh preferensi alur kerja, dashboard, tabel, Export PDF, dan cache instan berhasil diterapkan.",
          timer: 1600,
          showConfirmButton: false,
        });
      } else {
        alert("Pengaturan User berhasil disimpan.");
      }
      return;
    }

    const adminDisplayPrefs = {
      theme: draftAdminSettings.admin_theme || "dark",
      accent_color: draftAdminSettings.admin_accent_color || "blue",
      page_size: draftAdminSettings.admin_page_size || "10",
      table_density: draftAdminSettings.admin_table_density || "normal",
    };

    currentAdminSettings = Object.assign({}, DEFAULT_ADMIN_SETTINGS, draftAdminSettings);
    saveAdminDisplayPrefs(adminDisplayPrefs);
    saveGlobalAdminSettings(currentAdminSettings);
    applyAllSettingsToDOM();

    const url = resolveApiUrl();
    const sess = getSession();
    if (!url || !sess?.token) return;

    saveBtn.disabled = true;
    saveBtn.textContent = "Menyimpan ke Server...";

    try {
      const payload = Object.assign({ action: "settings_save", token: sess.token }, currentAdminSettings);
      const res = await fetch(url, { method: "POST", body: new URLSearchParams(payload) });
      const json = await res.json();
      if (json.status !== "success") throw new Error(json.message || "Gagal menyimpan pengaturan.");

      if (json.settings) {
        currentAdminSettings = Object.assign({}, DEFAULT_ADMIN_SETTINGS, json.settings);
        draftAdminSettings = Object.assign({}, currentAdminSettings);
        saveAdminDisplayPrefs({
          theme: currentAdminSettings.admin_theme || "dark",
          accent_color: currentAdminSettings.admin_accent_color || "blue",
          page_size: currentAdminSettings.admin_page_size || "10",
          table_density: currentAdminSettings.admin_table_density || "normal",
        });
        saveGlobalAdminSettings(currentAdminSettings);
        applyAllSettingsToDOM();
      }

      if (typeof Swal !== "undefined") {
        Swal.fire({
          icon: "success",
          title: "Pengaturan Admin Tersimpan",
          text: "Tampilan khusus Admin dan pengaturan sistem berhasil disimpan.",
          timer: 1700,
          showConfirmButton: false,
        });
      } else {
        alert(json.message);
      }
    } catch (err) {
      if (typeof Swal !== "undefined") {
        Swal.fire("Gagal Menyimpan ke Server", String(err.message || err), "error");
      } else {
        alert("Gagal: " + (err.message || err));
      }
    } finally {
      saveBtn.disabled = false;
      saveBtn.innerHTML = '<i class="bi bi-check2-circle"></i> Simpan Pengaturan Admin';
    }
  }

  async function syncSettingsFromServer() {
    const url = resolveApiUrl();
    if (!url) return;
    try {
      const res = await fetch(url, {
        method: "POST",
        body: new URLSearchParams({ action: "settings_get" }),
      });
      const json = await res.json();
      if (json.status === "success" && json.settings) {
        currentAdminSettings = Object.assign({}, DEFAULT_ADMIN_SETTINGS, json.settings);
        draftAdminSettings = Object.assign({}, currentAdminSettings);
        saveAdminDisplayPrefs({
          theme: currentAdminSettings.admin_theme || "dark",
          accent_color: currentAdminSettings.admin_accent_color || "blue",
          page_size: currentAdminSettings.admin_page_size || "10",
          table_density: currentAdminSettings.admin_table_density || "normal",
        });
        saveGlobalAdminSettings(currentAdminSettings);
        applyAllSettingsToDOM();
      }
    } catch (_) {}
  }

  function initWebsiteSettings() {
    const s = getSession();
    lastKnownRoleKey = `${s?.role || "NONE"}:${s?.email || ""}`;
    installZeroDelayFetchCache();
    ensureSettingsStylesheet();
    ensureNavigationEntryPoints();
    setupExportPdfHooks();
    setupKeyboardShortcuts();
    applyAllSettingsToDOM();
    startWatchers();
    syncSettingsFromServer();
    applyInitialTabOnLogin();
  }

  window.openWebsiteSettings = openSettingsPanel;
  window.clearInstantApiCache = clearAllInstantApiCache;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initWebsiteSettings);
  } else {
    initWebsiteSettings();
  }
})();
