/* Add accessibility behaviors without duplicating auth.js/theme.js listeners. */
(function () {
  "use strict";
  const trigger = document.getElementById("profile-toggle");
  const menu = document.getElementById("profile-menu");
  if (!trigger || !menu) return;
  function close() {
    menu.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !menu.hidden) {
      close();
      trigger.focus();
    }
  });
  document.addEventListener("click", (event) => {
    if (!menu.hidden && !menu.contains(event.target) && !trigger.contains(event.target)) close();
  });
})();
