const params = new URLSearchParams(location.search);
const $ = id => document.getElementById(id);
const datos = { lat: null, lng: null, foto: null, fotoInc: null };

/* El QR trae el código y la ubicación del baño, así funciona aunque el baño sea nuevo
   y este celular no lo conozca. Sin ?id= se usa el primer baño (modo prueba). */
const idQR = (params.get("id") || "").slice(0, 20);
const local = getBanos().find(b => b.id === idQR);
const bano = idQR
  ? { id: idQR, lugar: (params.get("lugar") || (local ? local.lugar : "Ubicación no indicada")).slice(0, 80) }
  : getBanos()[0];

function mostrarMensaje(texto, ok, id = "mensaje") {
  const m = $(id);
  m.textContent = texto;
  m.className = "mensaje " + (ok ? "ok" : "error");
  m.hidden = false;
}

$("bano-id").textContent = "Baño " + bano.id;
$("bano-lugar").textContent = bano.lugar;

/* PASO 1: GPS */
$("btn-gps").addEventListener("click", () => {
  if (!navigator.geolocation) { $("estado-gps").textContent = "Tu navegador no permite ubicación."; return; }
  $("estado-gps").textContent = "Buscando ubicación…";
  navigator.geolocation.getCurrentPosition(
    pos => {
      datos.lat = pos.coords.latitude;
      datos.lng = pos.coords.longitude;
      $("estado-gps").textContent = "Ubicación lista (±" + Math.round(pos.coords.accuracy) + " m)";
    },
    () => { $("estado-gps").textContent = "No se pudo obtener la ubicación. Activa el GPS y los permisos del navegador."; },
    { enableHighAccuracy: true, timeout: 15000 }
  );
});

/* FOTOS (se reducen de tamaño para que quepan en el almacenamiento) */
function reducirFoto(archivo, alTerminar) {
  if (!archivo) return;
  const lector = new FileReader();
  lector.onload = () => {
    const img = new Image();
    img.onload = () => {
      const escala = Math.min(1, 600 / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = img.width * escala;
      canvas.height = img.height * escala;
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      alTerminar(canvas.toDataURL("image/jpeg", 0.6));
    };
    img.src = lector.result;
  };
  lector.readAsDataURL(archivo);
}
$("foto").addEventListener("change", e => reducirFoto(e.target.files[0], url => {
  datos.foto = url;
  $("vista-previa").src = url;
  $("vista-previa").hidden = false;
  $("estado-foto").textContent = "Foto lista";
}));
$("foto-inc").addEventListener("change", e => reducirFoto(e.target.files[0], url => {
  datos.fotoInc = url;
  $("vista-previa-inc").src = url;
  $("vista-previa-inc").hidden = false;
  $("estado-foto-inc").textContent = "Foto lista";
}));

function bloquearBotones() {
  $("btn-registrar").disabled = true;
  $("btn-sin-limpieza").disabled = true;
}

/* REGISTRAR LIMPIEZA REALIZADA */
$("btn-registrar").addEventListener("click", () => {
  const tareas = [...document.querySelectorAll("input[name=tarea]:checked")].map(c => c.value);
  if (datos.lat === null) return mostrarMensaje("Falta el paso 1: obtén tu ubicación.", false);
  if (tareas.length === 0) return mostrarMensaje("Falta el paso 2: marca al menos una tarea.", false);
  if (!datos.foto) return mostrarMensaje("Falta el paso 3: toma la foto de respaldo.", false);

  const ok = addRegistro({
    bano: bano.id, lugar: bano.lugar, operador: "Juan Pérez",
    fecha: new Date().toISOString(), lat: datos.lat, lng: datos.lng,
    estado: "realizada", motivo: "", detalle: "", tareas, foto: datos.foto
  });
  if (!ok) return mostrarMensaje("No se pudo guardar el registro. Intenta de nuevo.", false);

  mostrarMensaje("Limpieza registrada correctamente.", true);
  bloquearBotones();
});

/* VENTANA: NO SE PUDO REALIZAR LA LIMPIEZA */
$("btn-sin-limpieza").addEventListener("click", () => {
  $("msg-inc").hidden = true;
  $("dialogo-incidencia").showModal();
});
$("btn-cancelar-inc").addEventListener("click", () => $("dialogo-incidencia").close());

$("btn-registrar-inc").addEventListener("click", () => {
  const sel = document.querySelector("input[name=motivo]:checked");
  const motivo = sel ? sel.value : "";
  const detalle = $("detalle").value.trim();
  const error = t => mostrarMensaje(t, false, "msg-inc");

  if (datos.lat === null) return error("Primero cierra esta ventana y obtén tu ubicación (paso 1).");
  if (!motivo) return error("Indica qué ocurrió.");
  if (motivo === "Otro motivo" && !detalle) return error("Escribe el detalle del motivo.");
  if (!datos.fotoInc) return error("Toma la foto de respaldo.");

  const ok = addRegistro({
    bano: bano.id, lugar: bano.lugar, operador: "Juan Pérez",
    fecha: new Date().toISOString(), lat: datos.lat, lng: datos.lng,
    estado: "no_realizada", motivo, detalle, tareas: [], foto: datos.fotoInc
  });
  if (!ok) return error("No se pudo guardar el registro. Intenta de nuevo.");

  $("dialogo-incidencia").close();
  mostrarMensaje("Visita registrada sin limpieza. El supervisor verá el motivo y la foto.", true);
  bloquearBotones();
});