/* ============================================================
   ASSET NETWORK INVENTORY
   PT PERTAMINA PATRA NIAGA
   REFINERY UNIT II DUMAI

   USERS.JS — KELOLA PENGGUNA (KHUSUS ADMIN)
   - TAMBAH AKUN BARU
   - UBAH HAK AKSES (ADMIN / USER)
   - UBAH STATUS PERSETUJUAN (APPROVED / PENDING / REJECTED)
   - RESET PASSWORD
   - HAPUS PENGGUNA (DENGAN KONFIRMASI & PROTEKSI AKUN SENDIRI)
============================================================ */

(function () {
  const userEl = (id) => document.getElementById(id);

  function escapeUserHtml(val) {
    return String(val ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  }

  function resolveUsersScriptUrl() {
    if (typeof scriptURL !== "undefined" && scriptURL) return scriptURL;
    if (typeof SCRIPT_URL !== "undefined" && SCRIPT_URL) return SCRIPT_URL;
    if (typeof API_URL !== "undefined" && API_URL) return API_URL;
    return "";
  }

  function resolveUsersSession() {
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
    const tokenKeys = ["pertamina_token", "session_token", "auth_token", "token"];
    for (const key of tokenKeys) {
      const tok = sessionStorage.getItem(key) || localStorage.getItem(key);
      if (tok) return { token: tok, email: "" };
    }
    return null;
  }

  async function callUsersApi(payload) {
    const url = resolveUsersScriptUrl();
    const sess = resolveUsersSession();
    if (!url) throw new Error("URL Web App Apps Script belum dikonfigurasi.");
    if (!sess?.token) throw new Error("Sesi login tidak ditemukan. Silakan login ulang.");

    const body = new URLSearchParams(Object.assign({ token: sess.token }, payload));
    const response = await fetch(url, {
      method: "POST",
      body,
    });

    const data = await response.json();
    if (data.status !== "success") {
      throw new Error(data.message || "Gagal memproses permintaan pengguna.");
    }
    return data;
  }

  function injectUsersDeleteStyles() {
    if (document.getElementById("users-delete-styles")) return;

    const style = document.createElement("style");
    style.id = "users-delete-styles";
    style.textContent = `
      .users-list .user-item,
      .users-list .user-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 12px;
        padding: 14px 4px;
        border-bottom: 1px solid rgba(130, 190, 235, 0.14);
      }

      .users-list .user-item:last-child,
      .users-list .user-row:last-child {
        border-bottom: 0;
      }

      .users-list .user-meta {
        display: flex;
        align-items: center;
        gap: 12px;
        min-width: 190px;
        flex: 1;
      }

      .users-list .user-avatar {
        width: 40px;
        height: 40px;
        flex: 0 0 40px;
        border-radius: 12px;
        display: grid;
        place-items: center;
        background: rgba(56, 189, 248, 0.14);
        border: 1px solid rgba(56, 189, 248, 0.28);
        color: #7dd3fc;
        font-size: 16px;
      }

      .users-list .user-info {
        min-width: 0;
      }

      .users-list .user-info strong {
        display: block;
        font-size: 13.5px;
        font-weight: 700;
        color: #f3f9ff;
        overflow-wrap: anywhere;
      }

      .users-list .user-info small {
        display: block;
        margin-top: 3px;
        font-size: 11.5px;
        color: #93b8d4;
      }

      .users-list .user-self-badge {
        display: inline-block;
        margin-left: 6px;
        padding: 1px 7px;
        border-radius: 999px;
        font-size: 10px;
        font-weight: 700;
        background: rgba(56, 189, 248, 0.18);
        color: #7dd3fc;
        border: 1px solid rgba(56, 189, 248, 0.35);
      }

      .users-list .user-actions {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
      }

      .users-list .user-actions select {
        height: 36px;
        padding: 0 10px;
        border-radius: 10px;
        border: 1px solid rgba(135, 195, 240, 0.25);
        background: rgba(12, 30, 50, 0.9);
        color: #f1f8ff;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }

      .users-list .user-icon-btn {
        width: 36px;
        height: 36px;
        border-radius: 10px;
        border: 1px solid rgba(135, 195, 240, 0.25);
        background: rgba(16, 38, 62, 0.85);
        color: #dbeeff;
        display: inline-grid;
        place-items: center;
        cursor: pointer;
        transition:
          background 0.2s ease,
          border-color 0.2s ease,
          color 0.2s ease,
          transform 0.15s ease;
      }

      .users-list .user-icon-btn:hover:not(:disabled) {
        background: rgba(56, 189, 248, 0.2);
        border-color: rgba(56, 189, 248, 0.45);
        color: #ffffff;
      }

      .users-list .user-delete-btn {
        border-color: rgba(244, 63, 94, 0.32);
        background: rgba(244, 63, 94, 0.12);
        color: #fda4af;
      }

      .users-list .user-delete-btn:hover:not(:disabled) {
        background: rgba(244, 63, 94, 0.26);
        border-color: rgba(244, 63, 94, 0.6);
        color: #ffe4e6;
      }

      .users-list .user-icon-btn:disabled,
      .users-list .user-actions select:disabled {
        opacity: 0.45;
        cursor: not-allowed;
      }

      /* LIGHT MODE */
      html[data-theme="light"] .users-list .user-item,
      html[data-theme="light"] .users-list .user-row {
        border-bottom-color: #d6e5f2;
      }

      html[data-theme="light"] .users-list .user-avatar {
        background: #eaf4fc;
        border-color: #bfd9ee;
        color: #0284c7;
      }

      html[data-theme="light"] .users-list .user-info strong {
        color: #102d47;
      }

      html[data-theme="light"] .users-list .user-info small {
        color: #4f6f8a;
      }

      html[data-theme="light"] .users-list .user-actions select,
      html[data-theme="light"] .users-list .user-icon-btn {
        background: #f4f9fd;
        border-color: #c3d8e9;
        color: #153957;
      }

      html[data-theme="light"] .users-list .user-delete-btn {
        background: #fff1f2;
        border-color: #fecdd3;
        color: #be123c;
      }

      html[data-theme="light"] .users-list .user-delete-btn:hover:not(:disabled) {
        background: #ffe4e6;
        border-color: #fda4af;
        color: #9f1239;
      }
    `;
    document.head.appendChild(style);
  }

  function showUserAlert(icon, title, text) {
    if (typeof Swal !== "undefined") {
      return Swal.fire({
        icon,
        title,
        text,
        timer: icon === "success" ? 1800 : undefined,
        showConfirmButton: icon !== "success",
      });
    }
    alert(title + (text ? "\n" + text : ""));
    return Promise.resolve();
  }

  async function loadUsersList() {
    injectUsersDeleteStyles();

    const statusEl = userEl("users-status");
    const listEl = userEl("users-list");
    if (!listEl) return;

    if (statusEl) statusEl.textContent = "Memuat daftar akun...";

    try {
      const res = await callUsersApi({ action: "users_list" });
      const users = Array.isArray(res.users) ? res.users : [];
      const sess = resolveUsersSession();
      const currentEmail = String(res.currentUser || sess?.email || "")
        .trim()
        .toLowerCase();

      if (statusEl) {
        statusEl.textContent = `${users.length} akun terdaftar`;
      }

      if (!users.length) {
        listEl.innerHTML = `<div class="ba-empty">Belum ada akun terdaftar pada tab login.</div>`;
        return;
      }

      listEl.innerHTML = users
        .map((u, index) => {
          const emailLower = String(u.email || "").toLowerCase();
          const isSelf = currentEmail && emailLower === currentEmail;
          const nomorText = u.no ? `Nomor ${escapeUserHtml(u.no)}` : `Nomor ${index + 1}`;
          const role = String(u.role || "USER").toUpperCase();
          const approval = String(u.approval || "PENDING").toUpperCase();

          return `
            <div class="user-item" data-user-email="${escapeUserHtml(emailLower)}">
              <div class="user-meta">
                <span class="user-avatar" aria-hidden="true">
                  <i class="bi bi-person"></i>
                </span>
                <div class="user-info">
                  <strong>
                    ${escapeUserHtml(u.email)}
                    ${isSelf ? '<span class="user-self-badge">Akun Anda</span>' : ""}
                  </strong>
                  <small>${nomorText}</small>
                </div>
              </div>

              <div class="user-actions">
                <select
                  class="user-role-select"
                  data-email="${escapeUserHtml(emailLower)}"
                  aria-label="Hak akses ${escapeUserHtml(u.email)}"
                  ${isSelf ? 'disabled title="Tidak dapat mengubah hak akses akun sendiri"' : ""}
                >
                  <option value="USER" ${role === "USER" ? "selected" : ""}>USER</option>
                  <option value="ADMIN" ${role === "ADMIN" ? "selected" : ""}>ADMIN</option>
                </select>

                <select
                  class="user-approval-select"
                  data-email="${escapeUserHtml(emailLower)}"
                  aria-label="Status persetujuan ${escapeUserHtml(u.email)}"
                  ${isSelf ? 'disabled title="Akun sendiri harus tetap APPROVED"' : ""}
                >
                  <option value="APPROVED" ${approval === "APPROVED" ? "selected" : ""}>APPROVED</option>
                  <option value="PENDING" ${approval === "PENDING" ? "selected" : ""}>PENDING</option>
                  <option value="REJECTED" ${approval === "REJECTED" ? "selected" : ""}>REJECTED</option>
                </select>

                <button
                  type="button"
                  class="user-icon-btn user-reset-btn"
                  data-email="${escapeUserHtml(emailLower)}"
                  title="Reset Password"
                  aria-label="Reset Password ${escapeUserHtml(u.email)}"
                >
                  <i class="bi bi-key"></i>
                </button>

                <button
                  type="button"
                  class="user-icon-btn user-delete-btn"
                  data-email="${escapeUserHtml(emailLower)}"
                  title="${isSelf ? "Akun yang sedang login tidak dapat dihapus" : "Hapus Pengguna"}"
                  aria-label="Hapus Pengguna ${escapeUserHtml(u.email)}"
                  ${isSelf ? "disabled" : ""}
                >
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>
          `;
        })
        .join("");

      bindUserRowEvents(listEl);
    } catch (err) {
      console.error("Gagal memuat pengguna:", err);
      if (statusEl) statusEl.textContent = "Gagal memuat pengguna: " + (err.message || err);
    }
  }

  function bindUserRowEvents(listEl) {
    // 1. UBAH ROLE (ADMIN / USER)
    listEl.querySelectorAll(".user-role-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const email = sel.dataset.email;
        const role = sel.value;
        sel.disabled = true;

        try {
          const res = await callUsersApi({
            action: "users_update",
            email,
            role,
          });
          await showUserAlert("success", "Hak Akses Diperbarui", res.message || `Role ${email} diubah ke ${role}.`);
          await loadUsersList();
        } catch (err) {
          await showUserAlert("error", "Gagal Mengubah Hak Akses", err.message || String(err));
          await loadUsersList();
        }
      });
    });

    // 2. UBAH PERSETUJUAN (APPROVED / PENDING / REJECTED)
    listEl.querySelectorAll(".user-approval-select").forEach((sel) => {
      sel.addEventListener("change", async () => {
        const email = sel.dataset.email;
        const approval = sel.value;
        sel.disabled = true;

        try {
          const res = await callUsersApi({
            action: "users_approve",
            email,
            approval,
          });
          await showUserAlert("success", "Status Diperbarui", res.message || `Status ${email} diubah ke ${approval}.`);
          await loadUsersList();
        } catch (err) {
          await showUserAlert("error", "Gagal Mengubah Status", err.message || String(err));
          await loadUsersList();
        }
      });
    });

    // 3. RESET PASSWORD
    listEl.querySelectorAll(".user-reset-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const email = btn.dataset.email;
        let newPassword = "";

        if (typeof Swal !== "undefined") {
          const result = await Swal.fire({
            title: "Reset Password Akun",
            text: `Masukkan password baru untuk ${email} (minimal 12 karakter):`,
            input: "password",
            inputAttributes: {
              minlength: 12,
              maxlength: 128,
              autocomplete: "new-password",
              placeholder: "Minimal 12 karakter",
            },
            showCancelButton: true,
            confirmButtonText: "Simpan Password",
            cancelButtonText: "Batal",
            inputValidator: (value) => {
              if (!value || value.length < 12) {
                return "Password wajib minimal 12 karakter!";
              }
              return null;
            },
          });
          if (!result.isConfirmed) return;
          newPassword = result.value;
        } else {
          newPassword = prompt(`Masukkan password baru untuk ${email} (minimal 12 karakter):`) || "";
          if (!newPassword) return;
          if (newPassword.length < 12) {
            alert("Password wajib minimal 12 karakter!");
            return;
          }
        }

        btn.disabled = true;
        try {
          const res = await callUsersApi({
            action: "users_reset_password",
            email,
            password: newPassword,
          });
          await showUserAlert("success", "Password Direset", res.message || `Password ${email} berhasil diperbarui.`);
        } catch (err) {
          await showUserAlert("error", "Gagal Reset Password", err.message || String(err));
        } finally {
          btn.disabled = false;
        }
      });
    });

    // 4. HAPUS PENGGUNA
    listEl.querySelectorAll(".user-delete-btn").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const email = btn.dataset.email;
        let confirmed = false;

        if (typeof Swal !== "undefined") {
          const result = await Swal.fire({
            icon: "warning",
            title: "Hapus Pengguna?",
            html: `Akun <strong>${escapeUserHtml(email)}</strong> akan dihapus permanen dari tab <strong>login</strong> dan tidak dapat masuk ke sistem lagi.`,
            showCancelButton: true,
            confirmButtonColor: "#e11d48",
            confirmButtonText: "Ya, Hapus Akun",
            cancelButtonText: "Batal",
          });
          confirmed = Boolean(result.isConfirmed);
        } else {
          confirmed = confirm(`Hapus akun ${email} secara permanen dari tab login?`);
        }

        if (!confirmed) return;

        btn.disabled = true;
        try {
          const res = await callUsersApi({
            action: "users_delete",
            email,
          });
          await showUserAlert("success", "Pengguna Dihapus", res.message || `Akun ${email} berhasil dihapus.`);
          await loadUsersList();
        } catch (err) {
          btn.disabled = false;
          await showUserAlert("error", "Gagal Menghapus Pengguna", err.message || String(err));
        }
      });
    });
  }

  function initUsersManager() {
    const form = userEl("users-form");
    const refreshBtn = userEl("users-refresh");

    form?.addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = (userEl("new-user-email")?.value || "").trim().toLowerCase();
      const password = userEl("new-user-password")?.value || "";
      const role = (userEl("new-user-role")?.value || "USER").toUpperCase();
      const submitBtn = userEl("users-create");

      if (!email || password.length < 12) {
        await showUserAlert("warning", "Data Belum Lengkap", "Isi email yang valid dan password minimal 12 karakter.");
        return;
      }

      if (submitBtn) {
        submitBtn.disabled = true;
      }

      try {
        const res = await callUsersApi({
          action: "users_create",
          email,
          password,
          role,
        });
        form.reset();
        await showUserAlert("success", "Pengguna Ditambahkan", res.message || `Akun ${email} berhasil dibuat.`);
        await loadUsersList();
      } catch (err) {
        await showUserAlert("error", "Gagal Menambah Pengguna", err.message || String(err));
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
        }
      }
    });

    refreshBtn?.addEventListener("click", loadUsersList);

    document.querySelector('[data-go="users"]')?.addEventListener("click", () => {
      setTimeout(loadUsersList, 50);
    });

    // Muat otomatis jika panel sudah terbuka saat halaman dimuat
    const panel = userEl("users-panel");
    if (panel && !panel.hidden) {
      loadUsersList();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initUsersManager, { once: true });
  } else {
    initUsersManager();
  }

  window.loadUsersList = loadUsersList;
})();
