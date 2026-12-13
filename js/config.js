// URL Web App asli dipertahankan. Deploy ulang Code.gs versi terbaru pada deployment yang sama.
const scriptURL = "https://script.google.com/macros/s/AKfycbyDZRFYSkf4W_UrIP-xUtOmGfBVjKTAI90pHPsF3OkvMgpxe-COkB73O6lWdt7pMOa1/exec";
const DEVICE_CONFIG = {
  switch: {
    label: "Switch",
    row: 6,
    fields: [
      ["nomor", "Nomor", "number"],
      ["nama_merek", "Nama Merek", "text"],
      ["keterangan_port", "Keterangan Port", "port"],
      ["tarikan_dari", "Tarikan Dari", "text"],
      ["kelayakan", "Kelayakan", "status"],
      ["status_pemasangan", "Status Pemasangan", "install-status"],
    ],
  },
  ap: {
    label: "Access Point",
    row: 7,
    fields: [
      ["nomor", "No", "number"],
      ["nama_perangkat", "Nama Perangkat", "text"],
      ["merek", "Merek", "text"],
      ["tarikan_dari", "Tarikan Dari", "text"],
      ["kondisi", "Kondisi", "status"],
      ["kelengkapan", "Kelengkapan", "ap-completeness"],
      ["pic", "PIC", "pic"],
      ["status_pemasangan", "Status Pemasangan", "install-status"],
    ],
  },
  rack: {
    label: "Indoor Rack",
    row: 5,
    fields: [
      ["nomor", "No", "number"],
      ["nama_perangkat", "Nama Perangkat", "text"],
      ["merek", "Merek", "text"],
      ["ukuran_rack", "Ukuran Rack", "rack-size"],
      ["tarikan_dari", "Tarikan Dari", "text"],
      ["kondisi", "Kondisi", "status"],
      ["kelengkapan", "Kelengkapan", "rack-completeness"],
      ["status_penggantian", "Status Penggantian", "replacement"],
      ["pic", "PIC", "pic"],
      ["status_pemasangan", "Status Pemasangan", "install-status"],
    ],
  },
};

const inventorySession = (() => {
  try {
    const s = JSON.parse(sessionStorage.getItem("inventory_session") || "null");
    return s && s.expires > Date.now() && ["ADMIN", "USER"].includes(s.role) ? s : null;
  } catch {
    return null;
  }
})();
