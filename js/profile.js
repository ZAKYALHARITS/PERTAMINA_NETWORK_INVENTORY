/* ============================================================
   ASSET NETWORK INVENTORY
   PT PERTAMINA PATRA NIAGA - REFINERY UNIT II DUMAI
   SELF-SERVICE USER PROFILE (NAMA, EMAIL & PASSWORD)
============================================================ */

(function () {
  const profileState = {
    name: "",
    email: "",
    role: "USER",
    loaded: false,
  };

  function getProfileSession() {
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

  function updateStoredSession(newEmail, newName) {
    if (typeof inventorySession !== "undefined" && inventorySession) {
      inventorySession.email = newEmail;
      inventorySession.name = newName;
    }
    for (const store of [sessionStorage, localStorage]) {
      try {
        const raw = store.getItem("inventory_session");
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.token) {
            parsed.email = newEmail;
            parsed.name = newName;
            store.setItem("inventory_session", JSON.stringify(parsed));
          }
        }
      } catch (_) {}
    }
  }

  function resolveApiUrl() {
    if (typeof scriptURL !== "undefined" && scriptURL) return scriptURL;
    if (typeof SCRIPT_URL !== "undefined" && SCRIPT_URL) return SCRIPT_URL;
    if (typeof API_URL !== "undefined" && API_URL) return API_URL;
    return "";
  }

  async function callProfileApi(payload) {
    const sess = getProfileSession();
    const url = resolveApiUrl();
    if (!url) throw new Error("URL Web App Apps Script tidak ditemukan.");
    if (!sess?.token) throw new Error("Sesi login tidak ditemukan. Silakan login ulang.");

    const body = new URLSearchParams(Object.assign({ token: sess.token }, payload));
    const res = await fetch(url, { method: "POST", body });
    const json = await res.json();
    if (json.status !== "success") {
      throw new Error(json.message || "Gagal memproses profil.");
    }
    return json;
  }

  function injectProfileStyles() {
    if (document.getElementById("self-profile-styles")) return;
    const style = document.createElement("style");
    style.id = "self-profile-styles";
    style.textContent = `
      /* PERAPIHAN BLOK INFO USER DI DROPDOWN PROFIL */
      .profile-info-stack {
        display: flex !important;
        flex-direction: column !important;
        align-items: flex-start !important;
        justify-content: center !important;
        text-align: left !important;
        gap: 3px !important;
        min-width: 0;
      }

      .profile-display-name-tag {
        display: block !important;
        background: transparent !important;
        border: 0 !important;
        padding: 0 !important;
        margin: 0 !important;
        border-radius: 0 !important;
        box-shadow: none !important;
        font-size: 15px !important;
        font-weight: 800 !important;
        line-height: 1.25 !important;
        color: #f8fbff !important;
        letter-spacing: 0.01em !important;
        text-transform: capitalize;
      }

      .profile-display-email-tag {
        display: block !important;
        background: transparent !important;
        border: 0 !important;
        padding: 0 !important;
        margin: 0 0 4px 0 !important;
        border-radius: 0 !important;
        font-size: 12.5px !important;
        font-weight: 500 !important;
        line-height: 1.2 !important;
        color: #9dc0da !important;
        word-break: break-all;
      }

      /* TOMBOL UBAH PROFIL SERASI DENGAN MODE TERANG & KELUAR */
      .profile-edit-trigger {
        width: 100% !important;
        display: flex !important;
        align-items: center !important;
        justify-content: flex-start !important;
        gap: 10px !important;
        margin: 12px 0 8px 0 !important;
        padding: 9px 14px !important;
        border-radius: 12px !important;
        border: 1px solid rgba(56, 189, 248, 0.32) !important;
        background: rgba(14, 165, 233, 0.08) !important;
        color: #7dd3fc !important;
        font-size: 13px !important;
        font-weight: 700 !important;
        cursor: pointer;
        transition: all 0.2s ease;
        box-sizing: border-box !important;
      }

      .profile-edit-trigger i {
        font-size: 15px !important;
        color: #38bdf8 !important;
        flex-shrink: 0;
      }

      .profile-edit-trigger-pill {
        display: inline-flex !important;
        align-items: center !important;
        padding: 4px 12px !important;
        border-radius: 999px !important;
        background: rgba(56, 189, 248, 0.16) !important;
        color: #7dd3fc !important;
        font-size: 12.5px !important;
        font-weight: 700 !important;
        line-height: 1.2 !important;
      }

      .profile-edit-trigger:hover {
        background: rgba(14, 165, 233, 0.18) !important;
        border-color: rgba(56, 189, 248, 0.6) !important;
      }

      .profile-edit-trigger:hover .profile-edit-trigger-pill {
        background: rgba(56, 189, 248, 0.28) !important;
        color: #ffffff !important;
      }

      /* LIGHT MODE DROPDOWN */
      html[data-theme="light"] .profile-display-name-tag {
        color: #0f2942 !important;
      }

      html[data-theme="light"] .profile-display-email-tag {
        color: #4f6f8a !important;
      }

      html[data-theme="light"] .profile-edit-trigger {
        background: #f0f9ff !important;
        border-color: #bae6fd !important;
      }

      html[data-theme="light"] .profile-edit-trigger i {
        color: #0284c7 !important;
      }

      html[data-theme="light"] .profile-edit-trigger-pill {
        background: #e0f2fe !important;
        color: #0369a1 !important;
      }

      html[data-theme="light"] .profile-edit-trigger:hover {
        background: #e0f2fe !important;
        border-color: #7dd3fc !important;
      }

      /* MODAL OVERLAY */
      .self-profile-backdrop {
        position: fixed;
        inset: 0;
        z-index: 99999;
        background: rgba(4, 11, 20, 0.78);
        backdrop-filter: blur(6px);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 16px;
      }

      .self-profile-backdrop[hidden] {
        display: none;
      }

      .self-profile-modal {
        width: 100%;
        max-width: 460px;
        border-radius: 18px;
        background: #0d1d30;
        border: 1px solid rgba(110, 175, 225, 0.28);
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.55);
        color: #f1f8ff;
        overflow: hidden;
        animation: profileModalPop 0.18s ease-out;
      }

      @keyframes profileModalPop {
        from { opacity: 0; transform: translateY(10px) scale(0.98); }
        to { opacity: 1; transform: translateY(0) scale(1); }
      }

      .self-profile-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 20px;
        background: rgba(8, 19, 32, 0.9);
        border-bottom: 1px solid rgba(110, 175, 225, 0.18);
      }

      .self-profile-head-title {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .self-profile-head-title h3 {
        margin: 0;
        font-size: 16px;
        font-weight: 800;
        color: #f8fbff;
      }

      .self-profile-role-pill {
        padding: 3px 9px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 800;
        background: rgba(56, 189, 248, 0.18);
        color: #38bdf8;
        border: 1px solid rgba(56, 189, 248, 0.35);
      }

      .self-profile-close {
        width: 32px;
        height: 32px;
        border-radius: 9px;
        border: 1px solid rgba(130, 190, 235, 0.25);
        background: rgba(255, 255, 255, 0.05);
        color: #cbd5e1;
        font-size: 18px;
        cursor: pointer;
      }

      .self-profile-close:hover {
        background: rgba(239, 68, 68, 0.2);
        color: #fca5a5;
      }

      .self-profile-form {
        padding: 18px 20px 20px;
        display: flex;
        flex-direction: column;
        gap: 13px;
      }

      .self-profile-group {
        display: flex;
        flex-direction: column;
        gap: 5px;
      }

      .self-profile-group label {
        font-size: 12px;
        font-weight: 700;
        color: #b7d7ee;
      }

      .self-profile-input-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }

      .self-profile-input-wrap input {
        width: 100%;
        padding: 10px 38px 10px 12px;
        border-radius: 10px;
        border: 1px solid rgba(125, 185, 230, 0.28);
        background: rgba(6, 14, 24, 0.92);
        color: #ffffff;
        font-size: 13px;
        outline: none;
        box-sizing: border-box;
      }

      .self-profile-input-wrap input:focus {
        border-color: #38bdf8;
        box-shadow: 0 0 0 3px rgba(56, 189, 248, 0.15);
      }

      .self-profile-eye {
        position: absolute;
        right: 10px;
        background: none;
        border: 0;
        color: #8bb4d3;
        cursor: pointer;
        font-size: 14px;
        padding: 4px;
      }

      .self-profile-divider {
        margin: 4px 0 0;
        padding-top: 10px;
        border-top: 1px dashed rgba(125, 185, 230, 0.22);
        font-size: 11px;
        font-weight: 700;
        color: #7dd3fc;
      }

      .self-profile-actions {
        display: flex;
        justify-content: flex-end;
        gap: 10px;
        margin-top: 6px;
      }

      .self-profile-btn-cancel {
        padding: 10px 15px;
        border-radius: 10px;
        border: 1px solid rgba(130, 190, 235, 0.28);
        background: transparent;
        color: #cbd5e1;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }

      .self-profile-btn-save {
        padding: 10px 18px;
        border-radius: 10px;
        border: 0;
        background: linear-gradient(135deg, #0ea5e9, #0284c7);
        color: #ffffff;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
      }

      .self-profile-btn-save:disabled {
        opacity: 0.6;
        cursor: not-allowed;
      }

      /* LIGHT MODE MODAL */
      html[data-theme="light"] .self-profile-modal {
        background: #ffffff;
        border-color: #cbd5e1;
        color: #0f172a;
      }

      html[data-theme="light"] .self-profile-head {
        background: #f8fafc;
        border-bottom-color: #e2e8f0;
      }

      html[data-theme="light"] .self-profile-head-title h3 {
        color: #0f172a;
      }

      html[data-theme="light"] .self-profile-group label {
        color: #334155;
      }

      html[data-theme="light"] .self-profile-input-wrap input {
        background: #f8fafc;
        border-color: #cbd5e1;
        color: #0f172a;
      }

      html[data-theme="light"] .self-profile-btn-cancel {
        color: #475569;
        border-color: #cbd5e1;
      }
    `;
    document.head.appendChild(style);
  }

  function syncVisibleUserUI(oldEmail, newEmail, newName) {
    if (oldEmail && newEmail && oldEmail !== newEmail) {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (node.nodeValue && node.nodeValue.includes(oldEmail)) {
          node.nodeValue = node.nodeValue.replaceAll(oldEmail, newEmail);
        }
      }
    }

    const nameTag = document.getElementById("profile-dropdown-name");
    if (nameTag) {
      nameTag.textContent = newName;
    }
  }

  function injectDropdownButton() {
    if (document.getElementById("btn-open-profile-modal")) return;

    const sess = getProfileSession();
    if (!sess) return;

    const buttons = Array.from(document.querySelectorAll("button, a"));
    const logoutBtn = buttons.find((el) => {
      const txt = (el.textContent || "").trim().toLowerCase();
      return txt === "keluar" || txt === "logout";
    });

    if (!logoutBtn) return;

    const container = logoutBtn.parentElement;
    if (container && !document.getElementById("profile-dropdown-name")) {
      const textEls = Array.from(container.querySelectorAll("*")).filter((el) => (el.textContent || "").includes("@"));
      const emailEl = textEls[textEls.length - 1];
      if (emailEl && emailEl.parentElement) {
        const infoWrapper = emailEl.parentElement;
        infoWrapper.classList.add("profile-info-stack");
        emailEl.classList.add("profile-display-email-tag");

        const nameEl = document.createElement("div");
        nameEl.id = "profile-dropdown-name";
        nameEl.className = "profile-display-name-tag";
        nameEl.textContent = profileState.name || sess.name || sess.email.split("@")[0];
        infoWrapper.insertBefore(nameEl, emailEl);
      }
    }

    const editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.id = "btn-open-profile-modal";
    editBtn.className = "profile-edit-trigger";
    editBtn.innerHTML = '<i class="bi bi-person-gear"></i><span class="profile-edit-trigger-pill">Ubah Profil & Password</span>';
    editBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      openProfileModal();
    });

    logoutBtn.parentElement.insertBefore(editBtn, logoutBtn);
  }

  function buildProfileModal() {
    if (document.getElementById("self-profile-backdrop")) return;

    const backdrop = document.createElement("div");
    backdrop.id = "self-profile-backdrop";
    backdrop.className = "self-profile-backdrop";
    backdrop.hidden = true;

    backdrop.innerHTML = `
      <div class="self-profile-modal" role="dialog" aria-modal="true" aria-labelledby="self-profile-title">
        <div class="self-profile-head">
          <div class="self-profile-head-title">
            <h3 id="self-profile-title">Ubah Profil Akun</h3>
            <span class="self-profile-role-pill" id="self-profile-role-badge">USER</span>
          </div>
          <button type="button" class="self-profile-close" id="self-profile-close-btn" title="Tutup">&times;</button>
        </div>

        <form class="self-profile-form" id="self-profile-form">
          <div class="self-profile-group">
            <label for="prof-name">Nama Lengkap / Nama Tampilan</label>
            <div class="self-profile-input-wrap">
              <input type="text" id="prof-name" required minlength="2" maxlength="80" placeholder="Masukkan nama Anda" />
            </div>
          </div>

          <div class="self-profile-group">
            <label for="prof-email">Email / Gmail Login</label>
            <div class="self-profile-input-wrap">
              <input type="email" id="prof-email" required maxlength="254" placeholder="nama@gmail.com" />
            </div>
          </div>

          <div class="self-profile-group">
            <label for="prof-current-pass">Password Saat Ini (Wajib untuk konfirmasi)</label>
            <div class="self-profile-input-wrap">
              <input type="password" id="prof-current-pass" required placeholder="Masukkan password Anda saat ini" />
              <button type="button" class="self-profile-eye" data-eye="prof-current-pass" title="Lihat/Sembunyikan">👁</button>
            </div>
          </div>

          <div class="self-profile-divider">
            Ganti Password Baru (Opsional — kosongkan jika tidak ingin mengubah password)
          </div>

          <div class="self-profile-group">
            <label for="prof-new-pass">Password Baru (Minimal 12 karakter)</label>
            <div class="self-profile-input-wrap">
              <input type="password" id="prof-new-pass" minlength="12" maxlength="128" placeholder="Kosongkan jika password tetap" />
              <button type="button" class="self-profile-eye" data-eye="prof-new-pass" title="Lihat/Sembunyikan">👁</button>
            </div>
          </div>

          <div class="self-profile-group">
            <label for="prof-confirm-pass">Konfirmasi Password Baru</label>
            <div class="self-profile-input-wrap">
              <input type="password" id="prof-confirm-pass" minlength="12" maxlength="128" placeholder="Ulangi password baru" />
              <button type="button" class="self-profile-eye" data-eye="prof-confirm-pass" title="Lihat/Sembunyikan">👁</button>
            </div>
          </div>

          <div class="self-profile-actions">
            <button type="button" class="self-profile-btn-cancel" id="self-profile-cancel-btn">Batal</button>
            <button type="submit" class="self-profile-btn-save" id="self-profile-save-btn">Simpan Perubahan</button>
          </div>
        </form>
      </div>
    `;

    document.body.appendChild(backdrop);

    const closeModal = () => {
      backdrop.hidden = true;
    };

    document.getElementById("self-profile-close-btn")?.addEventListener("click", closeModal);
    document.getElementById("self-profile-cancel-btn")?.addEventListener("click", closeModal);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeModal();
    });

    backdrop.querySelectorAll("[data-eye]").forEach((eyeBtn) => {
      eyeBtn.addEventListener("click", () => {
        const target = document.getElementById(eyeBtn.dataset.eye);
        if (!target) return;
        target.type = target.type === "password" ? "text" : "password";
      });
    });

    document.getElementById("self-profile-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();

      const saveBtn = document.getElementById("self-profile-save-btn");
      const nameVal = document.getElementById("prof-name").value.trim();
      const emailVal = document.getElementById("prof-email").value.trim().toLowerCase();
      const currentPassVal = document.getElementById("prof-current-pass").value;
      const newPassVal = document.getElementById("prof-new-pass").value;
      const confirmPassVal = document.getElementById("prof-confirm-pass").value;

      if (newPassVal && newPassVal !== confirmPassVal) {
        if (typeof Swal !== "undefined") {
          Swal.fire("Password Tidak Cocok", "Konfirmasi password baru harus sama dengan password baru.", "warning");
        } else {
          alert("Konfirmasi password baru tidak cocok.");
        }
        return;
      }

      const oldEmail = profileState.email || getProfileSession()?.email || "";
      saveBtn.disabled = true;
      saveBtn.textContent = "Menyimpan...";

      try {
        const res = await callProfileApi({
          action: "profile_update",
          name: nameVal,
          email: emailVal,
          current_password: currentPassVal,
          new_password: newPassVal,
          confirm_password: confirmPassVal,
        });

        profileState.name = res.name;
        profileState.email = res.email;
        profileState.role = res.role;

        updateStoredSession(res.email, res.name);
        syncVisibleUserUI(oldEmail, res.email, res.name);
        closeModal();

        if (typeof Swal !== "undefined") {
          Swal.fire({
            icon: "success",
            title: "Profil Diperbarui",
            text: res.message,
            timer: 2000,
            showConfirmButton: false,
          });
        } else {
          alert(res.message);
        }
      } catch (err) {
        if (typeof Swal !== "undefined") {
          Swal.fire("Gagal Memperbarui Profil", String(err.message || err), "error");
        } else {
          alert("Gagal: " + (err.message || err));
        }
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Simpan Perubahan";
      }
    });
  }

  async function openProfileModal() {
    injectProfileStyles();
    buildProfileModal();

    const sess = getProfileSession();
    const backdrop = document.getElementById("self-profile-backdrop");
    const nameInput = document.getElementById("prof-name");
    const emailInput = document.getElementById("prof-email");
    const roleBadge = document.getElementById("self-profile-role-badge");

    document.getElementById("prof-current-pass").value = "";
    document.getElementById("prof-new-pass").value = "";
    document.getElementById("prof-confirm-pass").value = "";

    const fallbackEmail = profileState.email || sess?.email || "";
    const fallbackName = profileState.name || sess?.name || fallbackEmail.split("@")[0];
    const fallbackRole = profileState.role || sess?.role || "USER";

    nameInput.value = fallbackName;
    emailInput.value = fallbackEmail;
    roleBadge.textContent = fallbackRole;
    backdrop.hidden = false;

    try {
      const fresh = await callProfileApi({ action: "profile_get" });
      profileState.name = fresh.name;
      profileState.email = fresh.email;
      profileState.role = fresh.role;
      profileState.loaded = true;

      nameInput.value = fresh.name;
      emailInput.value = fresh.email;
      roleBadge.textContent = fresh.role;
      updateStoredSession(fresh.email, fresh.name);
      syncVisibleUserUI(fallbackEmail, fresh.email, fresh.name);
    } catch (_) {}
  }

  async function initSelfProfile() {
    const sess = getProfileSession();
    if (!sess) return;

    injectProfileStyles();
    buildProfileModal();
    injectDropdownButton();

    try {
      const res = await callProfileApi({ action: "profile_get" });
      profileState.name = res.name;
      profileState.email = res.email;
      profileState.role = res.role;
      profileState.loaded = true;

      updateStoredSession(res.email, res.name);
      injectDropdownButton();
      syncVisibleUserUI(sess.email, res.email, res.name);
    } catch (_) {}
  }

  window.openUserProfileModal = openProfileModal;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initSelfProfile);
  } else {
    initSelfProfile();
  }
})();
