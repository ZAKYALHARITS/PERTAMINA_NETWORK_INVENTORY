/* =====================================================
   PERTAMINA RU II DUMAI
   INTERACTIVE PIE CHART - CLICK TO POP
===================================================== */

(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  const DEVICES = [
    { name: "Switch", color: "#5277ce" },
    { name: "Access Point", color: "#94d66c" },
    { name: "Indoor Rack", color: "#ffc75c" },
  ];

  let values = [0, 0, 0];
  let slices = [];
  let legendButtons = [];
  let activeSlice = -1;

  function element(id) {
    return document.getElementById(id);
  }

  function createSVG(tag) {
    return document.createElementNS(SVG_NS, tag);
  }

  function point(angle) {
    const radians = (angle * Math.PI) / 180;

    return {
      x: 100 + 90 * Math.cos(radians),
      y: 100 + 90 * Math.sin(radians),
    };
  }

  function createPath(start, span) {
    const first = point(start);

    if (span >= 359.999) {
      const middle = point(start + 180);

      return `
                M 100 100
                L ${first.x} ${first.y}
                A 90 90 0 1 1 ${middle.x} ${middle.y}
                A 90 90 0 1 1 ${first.x} ${first.y}
                Z
            `;
    }

    const last = point(start + span);

    return `
            M 100 100
            L ${first.x} ${first.y}
            A 90 90 0 ${span > 180 ? 1 : 0} 1
            ${last.x} ${last.y}
            Z
        `;
  }

  function updateDetails() {
    const detail = element("pie-detail");

    if (!detail) return;

    if (activeSlice === -1) {
      detail.textContent = "Klik salah satu bagian diagram untuk melihat rincian.";
      return;
    }

    const total = values.reduce((sum, n) => sum + n, 0);
    const value = values[activeSlice];

    const percentage = total ? ((value / total) * 100).toFixed(1) : "0.0";

    detail.textContent = `${DEVICES[activeSlice].name}: ` + `${value} perangkat (${percentage}%)`;
  }

  function updateSelection() {
    slices.forEach((slice, index) => {
      if (!slice) return;

      const selected = index === activeSlice;
      const distance = selected ? 14 : 0;
      const radians = (slice.midAngle * Math.PI) / 180;

      const x = Math.cos(radians) * distance;
      const y = Math.sin(radians) * distance;

      slice.path.style.transform = `translate(${x}px, ${y}px)`;

      slice.path.style.filter = selected ? "drop-shadow(0 7px 6px rgba(0,0,0,.35))" : "none";

      slice.path.setAttribute("aria-pressed", String(selected));
    });

    legendButtons.forEach((button, index) => {
      button.setAttribute("aria-pressed", String(index === activeSlice));
    });

    updateDetails();
  }

  function selectSlice(index) {
    if (!slices[index]) return;

    activeSlice = activeSlice === index ? -1 : index;

    updateSelection();
  }

  function renderPieChart(counts) {
    const container = element("distribution-donut");
    const legend = element("distribution-legend");

    if (!container || !legend) return;

    values = DEVICES.map((_, index) => {
      const number = Number(counts[index]);

      return Number.isFinite(number) ? Math.max(0, Math.floor(number)) : 0;
    });

    const total = values.reduce((sum, n) => sum + n, 0);

    activeSlice = -1;
    slices = [];
    legendButtons = [];

    container.classList.add("interactive-pie-container");
    container.style.background = "transparent";

    container.replaceChildren();
    legend.replaceChildren();

    const svg = createSVG("svg");

    svg.setAttribute("viewBox", "-22 -22 244 244");
    svg.setAttribute("class", "interactive-pie-svg");
    svg.setAttribute("role", "group");
    svg.setAttribute("aria-label", "Distribusi perangkat jaringan interaktif");

    container.appendChild(svg);

    let startAngle = -90;

    values.forEach((value, index) => {
      const span = total ? (value / total) * 360 : 0;

      const midAngle = startAngle + span / 2;

      if (value > 0) {
        const path = createSVG("path");

        path.setAttribute("d", createPath(startAngle, span));

        path.setAttribute("fill", DEVICES[index].color);

        path.setAttribute("class", "interactive-pie-slice");

        path.setAttribute("role", "button");
        path.setAttribute("tabindex", "0");
        path.setAttribute("aria-pressed", "false");

        path.setAttribute("aria-label", `${DEVICES[index].name}: ${value} perangkat`);

        path.addEventListener("click", () => {
          selectSlice(index);
        });

        path.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            selectSlice(index);
          }
        });

        svg.appendChild(path);

        slices[index] = {
          path,
          midAngle,
        };
      } else {
        slices[index] = null;
      }

      const button = document.createElement("button");

      button.type = "button";
      button.className = "interactive-pie-legend-item";
      button.disabled = value === 0;
      button.setAttribute("aria-pressed", "false");

      const dot = document.createElement("span");
      dot.className = "interactive-pie-dot";
      dot.style.backgroundColor = DEVICES[index].color;

      const label = document.createElement("span");
      label.textContent = DEVICES[index].name;

      const amount = document.createElement("strong");

      amount.textContent = total ? `${value} (${((value / total) * 100).toFixed(1)}%)` : "0 (0.0%)";

      button.append(dot, label, amount);

      button.addEventListener("click", () => {
        selectSlice(index);
      });

      legend.appendChild(button);
      legendButtons[index] = button;

      startAngle += span;
    });

    if (total === 0) {
      const empty = createSVG("circle");

      empty.setAttribute("cx", "100");
      empty.setAttribute("cy", "100");
      empty.setAttribute("r", "90");
      empty.setAttribute("fill", "#294b6b");

      svg.appendChild(empty);
    }

    let detail = element("pie-detail");

    if (!detail) {
      detail = document.createElement("p");
      detail.id = "pie-detail";
      detail.className = "pie-detail";
      detail.setAttribute("aria-live", "polite");

      legend.after(detail);
    }

    updateDetails();
  }

  function resetPieChart() {
    activeSlice = -1;
    updateSelection();
  }

  window.renderInventoryPieChart = renderPieChart;
  window.resetInventoryPieChart = resetPieChart;
})();
