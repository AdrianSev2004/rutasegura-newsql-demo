const API = "";

const form = document.querySelector("#reportForm");
const message = document.querySelector("#message");
const reportsBox = document.querySelector("#reports");
const statusBox = document.querySelector("#statusBox");
const totalReports = document.querySelector("#totalReports");
const highPriority = document.querySelector("#highPriority");
const districtStats = document.querySelector("#districtStats");
const seedBtn = document.querySelector("#seedBtn");
const refreshBtn = document.querySelector("#refreshBtn");
const clearBtn = document.querySelector("#clearBtn");
const filterTipo = document.querySelector("#filterTipo");
const filterEstado = document.querySelector("#filterEstado");

const nombresTipo = {
  MAL_ESTACIONADO: "Vehículo mal estacionado",
  BLOQUEO_COCHERA: "Bloqueo de cochera",
  INVASION_VEREDA: "Invasión de vereda",
  ACCIDENTE: "Accidente de tránsito",
  CONDUCTA_IMPRUDENTE: "Conducta imprudente"
};

const nombresEstado = {
  PENDIENTE: "Pendiente",
  EN_REVISION: "En revisión",
  ATENDIDO: "Atendido"
};

function setMessage(texto, tipo = "") {
  message.textContent = texto;
  message.className = `message ${tipo}`.trim();
}

async function requestJSON(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || data.detalle || "Error inesperado");
  }
  return data;
}

function formatDate(value) {
  return new Intl.DateTimeFormat("es-PE", {
    dateStyle: "short",
    timeStyle: "short"
  }).format(new Date(value));
}

function estadoSiguiente(estado) {
  if (estado === "PENDIENTE") return "EN_REVISION";
  if (estado === "EN_REVISION") return "ATENDIDO";
  return "PENDIENTE";
}

async function cargarEstadoNewSQL() {
  try {
    const info = await requestJSON(`${API}/api/newsql`);
    statusBox.innerHTML = `
      <div>Conectado a <strong>${info.motor}</strong></div>
      <small>Base: ${info.base_datos} · Registros: ${info.reportes_guardados}</small>
    `;
  } catch (error) {
    statusBox.textContent = "No se pudo conectar con CockroachDB. Revisa Docker y el backend.";
    statusBox.style.background = "#fee2e2";
    statusBox.style.color = "#991b1b";
  }
}

async function cargarEstadisticas() {
  const stats = await requestJSON(`${API}/api/estadisticas`);
  totalReports.textContent = stats.total;
  highPriority.textContent = stats.prioridadAlta;

  if (!stats.porDistrito.length) {
    districtStats.innerHTML = `<div class="empty">Aún no hay datos por distrito.</div>`;
    return;
  }

  const max = Math.max(...stats.porDistrito.map((item) => item.total));
  districtStats.innerHTML = stats.porDistrito
    .map((item) => {
      const width = Math.max((item.total / max) * 100, 8);
      return `
        <div class="bar-row">
          <span>${item.distrito}</span>
          <div class="bar"><span style="width: ${width}%"></span></div>
          <strong>${item.total}</strong>
        </div>
      `;
    })
    .join("");
}

async function cargarReportes() {
  const params = new URLSearchParams();
  if (filterTipo.value) params.set("tipo_incidente", filterTipo.value);
  if (filterEstado.value) params.set("estado", filterEstado.value);

  const reportes = await requestJSON(`${API}/api/reportes?${params.toString()}`);

  if (!reportes.length) {
    reportsBox.innerHTML = `<div class="empty">No hay reportes. Usa el formulario o presiona “Cargar demo”.</div>`;
    return;
  }

  reportsBox.innerHTML = reportes
    .map((reporte) => {
      const siguiente = estadoSiguiente(reporte.estado);
      return `
        <article class="report">
          <div class="report-header">
            <h3>${nombresTipo[reporte.tipo_incidente] || reporte.tipo_incidente}</h3>
            <span class="badge ${reporte.prioridad.toLowerCase()}">${reporte.prioridad}</span>
          </div>
          <p>${reporte.descripcion}</p>
          <div class="meta">
            <span class="badge">${reporte.distrito}</span>
            <span class="badge">${reporte.ubicacion}</span>
            <span class="badge">Estado: ${nombresEstado[reporte.estado]}</span>
            <span class="badge">${formatDate(reporte.creado_en)}</span>
          </div>
          <div class="actions">
            <button data-id="${reporte.id}" data-estado="${siguiente}">
              Cambiar a ${nombresEstado[siguiente]}
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

async function refrescarTodo() {
  await Promise.all([cargarEstadoNewSQL(), cargarEstadisticas(), cargarReportes()]);
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  setMessage("Guardando reporte en CockroachDB...");

  const formData = new FormData(form);
  const payload = Object.fromEntries(formData.entries());

  try {
    const result = await requestJSON(`${API}/api/reportes`, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    setMessage(result.mensaje, "ok");
    form.reset();
    await refrescarTodo();
  } catch (error) {
    setMessage(error.message, "error");
  }
});

reportsBox.addEventListener("click", async (event) => {
  const button = event.target.closest("button[data-id]");
  if (!button) return;

  const id = button.dataset.id;
  const estado = button.dataset.estado;

  try {
    await requestJSON(`${API}/api/reportes/${id}/estado`, {
      method: "PATCH",
      body: JSON.stringify({ estado })
    });
    await refrescarTodo();
  } catch (error) {
    setMessage(error.message, "error");
  }
});

seedBtn.addEventListener("click", async () => {
  try {
    const result = await requestJSON(`${API}/api/demo/semilla`, { method: "POST" });
    setMessage(result.mensaje, "ok");
    await refrescarTodo();
  } catch (error) {
    setMessage(error.message, "error");
  }
});

refreshBtn.addEventListener("click", refrescarTodo);
filterTipo.addEventListener("change", cargarReportes);
filterEstado.addEventListener("change", cargarReportes);

clearBtn.addEventListener("click", async () => {
  const confirmado = confirm("¿Eliminar todos los reportes de la demo?");
  if (!confirmado) return;

  try {
    const result = await requestJSON(`${API}/api/reportes`, { method: "DELETE" });
    setMessage(result.mensaje, "ok");
    await refrescarTodo();
  } catch (error) {
    setMessage(error.message, "error");
  }
});

refrescarTodo().catch((error) => {
  setMessage(error.message, "error");
});
