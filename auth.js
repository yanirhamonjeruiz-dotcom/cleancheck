/* Acceso del supervisor (solo para prototipo: ver nota de seguridad) */
const USUARIO = "supervisor";
const CLAVE = "ambipar2026";

function haySesion() {
  try { return sessionStorage.getItem("cc_sesion") === "ok"; }
  catch (e) { return false; }
}
function iniciarSesion(usuario, clave) {
  if (usuario === USUARIO && clave === CLAVE) {
    try { sessionStorage.setItem("cc_sesion", "ok"); } catch (e) {}
    return true;
  }
  return false;
}
function cerrarSesion() {
  try { sessionStorage.removeItem("cc_sesion"); } catch (e) {}
  location.href = "login.html";
}
function exigirSesion() {
  if (!haySesion()) location.replace("login.html");
}