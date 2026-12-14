function formatTableCell(key, row) {
  if (key === "status_pemasangan") {
    const label =
      typeof installStatus === "function"
        ? installStatus(row)
        : ["SUDAH PENARIKAN", "SUDAH PENARIKKAN", "TERPASANG", "SUDAH TERPASANG"].includes(
              String(row[key] || "")
                .trim()
                .toUpperCase(),
            )
          ? "SUDAH PENARIKAN"
          : "BELUM PENARIKAN";

    const isDone = label === "SUDAH PENARIKAN";
    const cls = isDone ? "install-pill install-pill-yes" : "install-pill install-pill-no";
    return `<span class="${cls}">${safe(label)}</span>`;
  }
  return safe(row[key]);
}

function visible() {
  const q = el("search").value.trim().toLowerCase();
  return state.rows.filter((r) => {
    const rowInstall =
      typeof installStatus === "function"
        ? installStatus(r)
        : ["SUDAH PENARIKAN", "SUDAH PENARIKKAN", "TERPASANG", "SUDAH TERPASANG"].includes(
              String(r.status_pemasangan || "")
                .trim()
                .toUpperCase(),
            )
          ? "SUDAH PENARIKAN"
          : "BELUM PENARIKAN";

    const matchesFilter = state.filter === "ALL" || (state.filter === "SUDAH PENARIKAN" && rowInstall === "SUDAH PENARIKAN") || (state.filter === "BELUM PENARIKAN" && rowInstall === "BELUM PENARIKAN") || status(r) === state.filter;

    const matchesQuery =
      !q ||
      config().fields.some(([key]) => {
        const val = key === "status_pemasangan" ? rowInstall : String(r[key] || "");
        return val.toLowerCase().includes(q);
      });

    return matchesFilter && matchesQuery;
  });
}

let currentPage = 1;
function table() {
  const all = visible();
  const size = Number(el("page-size").value) || 10;
  const pages = Math.max(1, Math.ceil(all.length / size));
  currentPage = Math.max(1, Math.min(currentPage, pages));

  const rows = all.slice((currentPage - 1) * size, currentPage * size);
  const count = config().fields.length + 2;

  el("page-info").textContent = all.length ? `${(currentPage - 1) * size + 1}-${Math.min(currentPage * size, all.length)} dari ${all.length} data` : "0 data";
  el("page-current").textContent = `${currentPage} / ${pages}`;
  el("page-prev").disabled = currentPage === 1;
  el("page-next").disabled = currentPage >= pages;

  el("tbody").innerHTML = rows.length
    ? rows
        .map(
          (r) =>
            `<tr class="${status(r) === "BAGUS" ? "good" : status(r) === "RUSAK" ? "bad" : ""}"><td>B${safe(r.rowNumber)}</td>${config()
              .fields.map(([key]) => `<td>${formatTableCell(key, r)}</td>`)
              .join("")}<td><div class="actions"><button data-action="edit" data-row="${r.rowNumber}">Edit</button><button data-action="delete" data-row="${r.rowNumber}">Hapus</button></div></td></tr>`,
        )
        .join("")
    : `<tr><td colspan="${count}" class="empty">Tidak ada data yang cocok.</td></tr>`;
}

el("page-size").addEventListener("change", () => {
  currentPage = 1;
  table();
});
el("page-prev").addEventListener("click", () => {
  currentPage--;
  table();
});
el("page-next").addEventListener("click", () => {
  currentPage++;
  table();
});
