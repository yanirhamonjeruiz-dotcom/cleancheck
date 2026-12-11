const $ = id => document.getElementById(id);
const realizada = r => r.estado !== "no_realizada";   // los registros antiguos cuentan como realizados
const etiqueta = r => realizada(r)
  ? '<span class="etiqueta-ok">Limpieza realizada</span>'
  : '<span class="etiqueta">Sin limpieza</span>';
const linkMapa = r => `https://www.google.com/maps?q=${r.lat},${r.lng}`;

/* ===== PANEL ===== */
function pintar() {
  const banos = getBanos();
  const registros = getRegistros();
  const hoy = registros.filter(r => esHoy(r.fecha));
  const conLimpiezaHoy = banos.filter(b => hoy.some(r => r.bano === b.id && realizada(r))).length;
  const conVisitaHoy = banos.filter(b => hoy.some(r => r.bano === b.id)).length;

  $("kpi-total").textContent = banos.length;
  $("kpi-hoy").textContent = conLimpiezaHoy;
  $("kpi-incidencias").textContent = hoy.filter(r => !realizada(r)).length;
  $("kpi-cobertura").textContent = (banos.length ? Math.round(conVisitaHoy / banos.length * 100) : 0) + "%";

  $("tabla-banos").innerHTML = banos.map(b => {
    const ultima = registros.find(r => r.bano === b.id);
    return `<tr>
      <td>${esc(b.id)}</td><td>${esc(b.lugar)}</td>
      <td>${ultima ? formatoFecha(ultima.fecha) + " " + etiqueta(ultima) : "Sin registros"}</td>
      <td><button type="button" class="boton-tabla" data-qr="${esc(b.id)}">Ver QR</button></td>
    </tr>`;
  }).join("");

  $("tabla-registros").innerHTML = registros.length ? registros.map((r, i) => `<tr class="fila-click" data-i="${i}">
      <td>${formatoFecha(r.fecha)}</td><td>${esc(r.bano)}</td>
      <td>${etiqueta(r)}</td>
      <td><a href="${linkMapa(r)}" target="_blank" rel="noopener">Ver mapa</a></td>
      <td><button type="button" class="boton-tabla">Ver detalle</button></td>
    </tr>`).join("")
    : `<tr><td colspan="5">Aún no hay registros.</td></tr>`;
}

/* ===== AGREGAR BAÑO ===== */
$("form-bano").addEventListener("submit", e => {
  e.preventDefault();
  const id = $("nuevo-id").value.trim().toUpperCase();
  const lugar = $("nuevo-lugar").value.trim();
  const msg = $("msg-form");
  const banos = getBanos();
  msg.hidden = false;
  if (banos.some(b => b.id === id)) {
    msg.textContent = "Ese código ya existe. Usa otro.";
    msg.className = "mensaje error";
    return;
  }
  banos.push({ id, lugar });
  guardar(KEY_BANOS, banos);
  msg.textContent = "Baño " + id + " agregado. Pulsa «Ver QR» para imprimirlo: el QR ya lleva el código y la ubicación.";
  msg.className = "mensaje ok";
  e.target.reset();
  pintar();
});

/* ===== QR: lleva el código Y la ubicación, así el operador no necesita nada más ===== */
let qrActual = "";
$("tabla-banos").addEventListener("click", e => {
  const id = e.target.dataset.qr;
  if (!id) return;
  const b = getBanos().find(x => x.id === id);
  const url = new URL("index.html", location.href);
  url.searchParams.set("id", b.id);
  url.searchParams.set("lugar", b.lugar);
  qrActual = b.id;

  $("qr-titulo").textContent = "QR del baño " + b.id;
  $("qr-imagen").innerHTML = "";
  $("qr-enlace").textContent = url.href;
  try {
    new QRCode($("qr-imagen"), { text: url.href, width: 220, height: 220, correctLevel: QRCode.CorrectLevel.L });
  } catch (err) {
    $("qr-imagen").textContent = "No se pudo generar el QR. Revisa tu conexión a internet.";
  }
  $("dialogo-qr").showModal();
});
$("qr-cerrar").addEventListener("click", () => $("dialogo-qr").close());
$("qr-imprimir").addEventListener("click", () => window.print());
$("qr-descargar").addEventListener("click", () => {
  const canvas = $("qr-imagen").querySelector("canvas");
  const img = $("qr-imagen").querySelector("img");
  const origen = canvas ? canvas.toDataURL("image/png") : (img ? img.src : null);
  if (!origen) return;
  const a = document.createElement("a");
  a.href = origen;
  a.download = "QR-" + qrActual + ".png";
  a.click();
});

/* ===== DETALLE DE UN REGISTRO (clic en la fila) ===== */
function verDetalle(r) {
  if (!r) return;
  const tareas = r.tareas.length
    ? "<ul>" + r.tareas.map(t => "<li>" + esc(t) + "</li>").join("") + "</ul>"
    : "—";
  const filaResultado = realizada(r)
    ? `<dt>Tareas realizadas</dt><dd>${tareas}</dd>`
    : `<dt>Motivo</dt><dd>${esc(r.motivo)}</dd>` + (r.detalle ? `<dt>Detalle</dt><dd>${esc(r.detalle)}</dd>` : "");

  $("detalle-contenido").innerHTML = `
    <h2>Baño ${esc(r.bano)}</h2>
    <p class="ayuda">${esc(r.lugar)}</p>
    <dl class="detalle-lista">
      <dt>Fecha y hora</dt><dd>${formatoFecha(r.fecha)}</dd>
      <dt>Operador</dt><dd>${esc(r.operador)}</dd>
      <dt>Resultado</dt><dd>${etiqueta(r)}</dd>
      ${filaResultado}
      <dt>Ubicación GPS</dt><dd>${Number(r.lat).toFixed(5)}, ${Number(r.lng).toFixed(5)} ·
        <a href="${linkMapa(r)}" target="_blank" rel="noopener">Ver mapa</a></dd>
    </dl>
    <img class="foto-detalle" src="${r.foto}" alt="Foto de respaldo">`;
  $("dialogo-detalle").showModal();
}
$("tabla-registros").addEventListener("click", e => {
  if (e.target.closest("a")) return;                       // el enlace al mapa funciona normal
  const fila = e.target.closest("tr[data-i]");
  if (fila) verDetalle(getRegistros()[Number(fila.dataset.i)]);
});
$("detalle-cerrar").addEventListener("click", () => $("dialogo-detalle").close());

/* ===== INFORME: primero se ve, después se descarga ===== */
/* El motivo de por qué no se limpió aparece aquí, en el informe */
function detalleInforme(r) {
  if (realizada(r)) return "<strong>Tareas:</strong> " + (r.tareas.length ? r.tareas.map(esc).join(", ") : "—");
  return "<strong>Motivo:</strong> " + esc(r.motivo) +
    (r.detalle ? "<br><strong>Detalle:</strong> " + esc(r.detalle) : "");
}

$("btn-informe").addEventListener("click", () => {
  const registros = getRegistros();
  const sin = registros.filter(r => !realizada(r)).length;

  $("informe-fecha").textContent = "Generado el " +
    new Date().toLocaleString("es-CL", { dateStyle: "long", timeStyle: "short" });

  $("informe-resumen").innerHTML = `
    <div class="resumen-item"><span class="cifra">${registros.length}</span><span>Registros</span></div>
    <div class="resumen-item"><span class="cifra">${registros.length - sin}</span><span>Limpiezas realizadas</span></div>
    <div class="resumen-item rojo"><span class="cifra">${sin}</span><span>Sin limpieza</span></div>`;

  $("informe-cuerpo").innerHTML = registros.length ? registros.map(r => `<tr>
      <td>${formatoFecha(r.fecha)}</td>
      <td><strong>${esc(r.bano)}</strong></td>
      <td>${esc(r.lugar)}</td>
      <td>${esc(r.operador)}</td>
      <td>${etiqueta(r)}</td>
      <td class="col-detalle">${detalleInforme(r)}</td>
    </tr>`).join("")
    : `<tr><td colspan="6">Aún no hay registros.</td></tr>`;

  $("informe-descargar").disabled = registros.length === 0;
  $("informe-imprimir").disabled = registros.length === 0;
  $("dialogo-informe").showModal();
});
$("informe-cerrar").addEventListener("click", () => $("dialogo-informe").close());
$("informe-imprimir").addEventListener("click", () => window.print());

$("informe-descargar").addEventListener("click", () => {
  const filas = [["Fecha", "Baño", "Ubicación", "Operador", "Resultado", "Motivo", "Detalle", "Tareas", "Latitud", "Longitud"]];
  getRegistros().forEach(r => filas.push([
    formatoFecha(r.fecha), r.bano, r.lugar, r.operador,
    realizada(r) ? "Limpieza realizada" : "Sin limpieza",
    r.motivo || "", r.detalle || "", r.tareas.join(" | "), r.lat, r.lng
  ]));
  const csv = "\uFEFF" + filas.map(f => f.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(";")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = "informe-cleancheck.csv";
  a.click();
});

pintar();