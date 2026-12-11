/* Datos compartidos. Usa localStorage como "base de datos" de prototipo. */
const KEY_BANOS = "cc_banos";
const KEY_REGISTROS = "cc_registros";

const BANOS_INICIALES = [
  { id: "BQ-0142", lugar: "Obra Los Aromos, Los Ángeles" },
  { id: "BQ-0143", lugar: "Obra Los Aromos, acceso norte" },
  { id: "BQ-0210", lugar: "Planta Forestal, Nacimiento" }
];

function leer(clave, porDefecto) {
  try { return JSON.parse(localStorage.getItem(clave)) || porDefecto; }
  catch (e) { return porDefecto; }
}
function guardar(clave, valor) {
  try { localStorage.setItem(clave, JSON.stringify(valor)); return true; }
  catch (e) { return false; }
}
function getBanos() {
  let b = leer(KEY_BANOS, null);
  if (!b) { b = BANOS_INICIALES; guardar(KEY_BANOS, b); }
  return b;
}
function getRegistros() { return leer(KEY_REGISTROS, []); }
function addRegistro(r) {
  const lista = getRegistros();
  lista.unshift(r);
  return guardar(KEY_REGISTROS, lista);
}
function esHoy(iso) { return new Date(iso).toDateString() === new Date().toDateString(); }
function formatoFecha(iso) {
  return new Date(iso).toLocaleString("es-CL", { dateStyle: "short", timeStyle: "short" });
}
function esc(t) {
  return String(t).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}