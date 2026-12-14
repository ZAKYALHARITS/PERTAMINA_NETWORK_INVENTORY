"use strict";
const el = (id) => document.getElementById(id),
  state = { type: "switch", rows: [], filter: "ALL", edit: null, seq: 0, verified: false };
const config = () => DEVICE_CONFIG[state.type];
const safe = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const alertUser = (icon, title, text) => (window.Swal ? Swal.fire({ icon, title, text }) : alert(title + ": " + text));
const opts = {
  "rack-size": ["4U", "6U", "8U", "10U", "12U", "15U", "20U", "22U", "27U", "42U"],
  "ap-completeness": ["POE DAN POWER LENGKAP", "POE DAN POWER TIDAK LENGKAP"],
  "rack-completeness": ["LENGKAP", "TIDAK LENGKAP"],
  replacement: ["SUDAH DIGANTI", "BELUM DIGANTI", "DALAM PROSES"],
  pic: ["UDIN", "AGUS", "SMITH", "IRWAN"],
};
