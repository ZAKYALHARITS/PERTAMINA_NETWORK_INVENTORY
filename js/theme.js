/* Visual theme preference, stored locally. No database changes. */
(function () {
  const STORAGE_KEY = "pertamina-theme";
  const root = document.documentElement;
  const saved = localStorage.getItem(STORAGE_KEY);

  // Default wajib 'dark' untuk User & Admin kecuali user memilih 'light'
  let theme = saved === "light" ? "light" : "dark";
  if (!saved) {
    localStorage.setItem(STORAGE_KEY, "dark");
  }

  function apply() {
    root.dataset.theme = theme;
    root.setAttribute("data-theme", theme);

    document.querySelectorAll("#theme-toggle, #sidebar-theme-toggle").forEach((button) => {
      const icon = button.querySelector("i");
      const label = button.querySelector("span");

      if (icon) {
        icon.className = theme === "dark" ? "bi bi-sun" : "bi bi-moon-stars";
      }
      if (label) {
        label.textContent = theme === "dark" ? "Mode Terang" : "Mode Gelap";
      }
      button.setAttribute("aria-pressed", String(theme === "light"));
    });
  }

  document.querySelectorAll("#theme-toggle, #sidebar-theme-toggle").forEach((button) => {
    button.addEventListener("click", () => {
      theme = theme === "dark" ? "light" : "dark";
      localStorage.setItem(STORAGE_KEY, theme);
      apply();
    });
  });

  apply();
})();

/* Dropdown profil User pada header */
(function () {
  const trigger = document.getElementById("top-profile-toggle");
  const menu = document.getElementById("top-profile-menu");
  const account = document.getElementById("account-bar");

  if (!trigger || !menu || !account) return;

  menu.appendChild(account);
  account.hidden = false;

  const open = () => {
    menu.hidden = !menu.hidden;
    trigger.setAttribute("aria-expanded", String(!menu.hidden));
  };

  trigger.addEventListener("click", open);

  document.addEventListener("click", (e) => {
    if (!menu.contains(e.target) && !trigger.contains(e.target)) {
      menu.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
    }
  });
})();
