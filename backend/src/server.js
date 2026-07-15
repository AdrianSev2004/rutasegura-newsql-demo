const express = require("express");
const cors = require("cors");
const path = require("path");
const { pool, initDatabase } = require("./db");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, "../../frontend")));

const TIPOS = new Set([
  "MAL_ESTACIONADO",
  "BLOQUEO_COCHERA",
  "INVASION_VEREDA",
  "ACCIDENTE",
  "CONDUCTA_IMPRUDENTE"
]);

const ESTADOS = new Set(["PENDIENTE", "EN_REVISION", "ATENDIDO"]);
const PRIORIDADES = new Set(["BAJA", "MEDIA", "ALTA"]);

function limpiar(valor) {
  return typeof valor === "string" ? valor.trim() : "";
}

function mayus(valor) {
  return limpiar(valor).toUpperCase();
}

function validarReporte(body) {
  const tipo_incidente = mayus(body.tipo_incidente);
  const distrito = limpiar(body.distrito);
  const ubicacion = limpiar(body.ubicacion);
  const descripcion = limpiar(body.descripcion);
  const prioridad = mayus(body.prioridad || "MEDIA");
  const latitud = body.latitud === "" || body.latitud === undefined ? null : Number(body.latitud);
  const longitud = body.longitud === "" || body.longitud === undefined ? null : Number(body.longitud);

  if (!TIPOS.has(tipo_incidente)) {
    return { error: "Selecciona un tipo de incidente válido." };
  }
  if (!distrito || !ubicacion || !descripcion) {
    return { error: "Distrito, ubicación y descripción son obligatorios." };
  }
  if (descripcion.length < 8) {
    return { error: "La descripción debe tener al menos 8 caracteres." };
  }
  if (!PRIORIDADES.has(prioridad)) {
    return { error: "Selecciona una prioridad válida." };
  }
  if (latitud !== null && (Number.isNaN(latitud) || latitud < -90 || latitud > 90)) {
    return { error: "Latitud inválida." };
  }
  if (longitud !== null && (Number.isNaN(longitud) || longitud < -180 || longitud > 180)) {
    return { error: "Longitud inválida." };
  }

  return { data: { tipo_incidente, distrito, ubicacion, descripcion, prioridad, latitud, longitud } };
}

app.get("/api/health", async (_req, res) => {
  try {
    const result = await pool.query(`
      SELECT now() AS hora_servidor, current_database() AS base_datos, version() AS motor
    `);
    res.json({
      ok: true,
      mensaje: "Backend conectado correctamente a CockroachDB",
      newsql: "CockroachDB usa SQL + transacciones ACID + arquitectura distribuida",
      ...result.rows[0]
    });
  } catch (error) {
    res.status(500).json({ ok: false, error: error.message });
  }
});

app.get("/api/reportes", async (req, res) => {
  try {
    const filtros = [];
    const valores = [];
    let n = 1;

    const distrito = limpiar(req.query.distrito);
    const tipo = mayus(req.query.tipo_incidente);
    const estado = mayus(req.query.estado);

    if (distrito) {
      filtros.push(`LOWER(distrito) = LOWER($${n++})`);
      valores.push(distrito);
    }
    if (tipo && TIPOS.has(tipo)) {
      filtros.push(`tipo_incidente = $${n++}`);
      valores.push(tipo);
    }
    if (estado && ESTADOS.has(estado)) {
      filtros.push(`estado = $${n++}`);
      valores.push(estado);
    }

    const where = filtros.length ? `WHERE ${filtros.join(" AND ")}` : "";
    const result = await pool.query(
      `
        SELECT id, tipo_incidente, distrito, ubicacion, descripcion, prioridad,
               estado, latitud, longitud, creado_en, actualizado_en
        FROM reportes_transito
        ${where}
        ORDER BY creado_en DESC
        LIMIT 50
      `,
      valores
    );
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: "No se pudieron listar los reportes.", detalle: error.message });
  }
});

app.post("/api/reportes", async (req, res) => {
  try {
    const validacion = validarReporte(req.body);
    if (validacion.error) return res.status(400).json({ error: validacion.error });

    const { tipo_incidente, distrito, ubicacion, descripcion, prioridad, latitud, longitud } = validacion.data;
    const result = await pool.query(
      `
        INSERT INTO reportes_transito
          (tipo_incidente, distrito, ubicacion, descripcion, prioridad, latitud, longitud)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING id, tipo_incidente, distrito, ubicacion, descripcion, prioridad,
                  estado, latitud, longitud, creado_en, actualizado_en
      `,
      [tipo_incidente, distrito, ubicacion, descripcion, prioridad, latitud, longitud]
    );

    res.status(201).json({
      mensaje: "Reporte guardado en CockroachDB usando SQL transaccional.",
      reporte: result.rows[0]
    });
  } catch (error) {
    res.status(500).json({ error: "No se pudo registrar el reporte.", detalle: error.message });
  }
});

app.patch("/api/reportes/:id/estado", async (req, res) => {
  try {
    const estado = mayus(req.body.estado);
    if (!ESTADOS.has(estado)) return res.status(400).json({ error: "Estado inválido." });

    const result = await pool.query(
      `
        UPDATE reportes_transito
        SET estado = $1, actualizado_en = now()
        WHERE id = $2
        RETURNING id, tipo_incidente, distrito, ubicacion, descripcion, prioridad,
                  estado, latitud, longitud, creado_en, actualizado_en
      `,
      [estado, req.params.id]
    );

    if (result.rowCount === 0) return res.status(404).json({ error: "Reporte no encontrado." });
    res.json({ mensaje: "Estado actualizado con una operación SQL ACID.", reporte: result.rows[0] });
  } catch (error) {
    res.status(500).json({ error: "No se pudo actualizar el estado.", detalle: error.message });
  }
});

app.delete("/api/reportes", async (_req, res) => {
  try {
    await pool.query("DELETE FROM reportes_transito");
    res.json({ mensaje: "Reportes eliminados. La tabla quedó vacía para una nueva demostración." });
  } catch (error) {
    res.status(500).json({ error: "No se pudieron eliminar los reportes.", detalle: error.message });
  }
});

app.post("/api/demo/semilla", async (_req, res) => {
  try {
    const datos = [
      ["MAL_ESTACIONADO", "San Miguel", "Av. La Marina cuadra 22", "Vehículo estacionado en zona rígida y genera congestión.", "MEDIA", -12.0764, -77.0951],
      ["BLOQUEO_COCHERA", "Magdalena", "Jr. Bolognesi 180", "Auto bloquea ingreso de cochera de vivienda.", "MEDIA", -12.0901, -77.0679],
      ["INVASION_VEREDA", "Pueblo Libre", "Av. Brasil con Bolívar", "Motocicleta sobre vereda impide paso de peatones.", "BAJA", -12.0767, -77.0621],
      ["ACCIDENTE", "Miraflores", "Av. Arequipa con Angamos", "Choque leve entre dos vehículos, tránsito lento.", "ALTA", -12.1115, -77.0297],
      ["CONDUCTA_IMPRUDENTE", "San Isidro", "Av. Javier Prado", "Vehículo realiza maniobras peligrosas en hora punta.", "ALTA", -12.0964, -77.0368]
    ];

    for (const fila of datos) {
      await pool.query(
        `
          INSERT INTO reportes_transito
            (tipo_incidente, distrito, ubicacion, descripcion, prioridad, latitud, longitud)
          VALUES ($1, $2, $3, $4, $5, $6, $7)
        `,
        fila
      );
    }

    res.status(201).json({ mensaje: "Se insertaron reportes de ejemplo para la exposición.", insertados: datos.length });
  } catch (error) {
    res.status(500).json({ error: "No se pudo cargar la demo.", detalle: error.message });
  }
});

app.get("/api/estadisticas", async (_req, res) => {
  try {
    const total = await pool.query("SELECT count(*)::INT AS total FROM reportes_transito");
    const porTipo = await pool.query("SELECT tipo_incidente, count(*)::INT AS total FROM reportes_transito GROUP BY tipo_incidente ORDER BY total DESC");
    const porDistrito = await pool.query("SELECT distrito, count(*)::INT AS total FROM reportes_transito GROUP BY distrito ORDER BY total DESC LIMIT 5");
    const porEstado = await pool.query("SELECT estado, count(*)::INT AS total FROM reportes_transito GROUP BY estado ORDER BY total DESC");
    const prioridadAlta = await pool.query("SELECT count(*)::INT AS total FROM reportes_transito WHERE prioridad = 'ALTA'");

    res.json({
      total: total.rows[0].total,
      prioridadAlta: prioridadAlta.rows[0].total,
      porTipo: porTipo.rows,
      porDistrito: porDistrito.rows,
      porEstado: porEstado.rows
    });
  } catch (error) {
    res.status(500).json({ error: "No se pudieron calcular estadísticas.", detalle: error.message });
  }
});

app.get("/api/newsql", async (_req, res) => {
  try {
    const db = await pool.query("SELECT current_database() AS base_datos, now() AS hora_actual");
    const total = await pool.query("SELECT count(*)::INT AS reportes_guardados FROM reportes_transito");
    res.json({
      base_datos: db.rows[0].base_datos,
      hora_actual: db.rows[0].hora_actual,
      reportes_guardados: total.rows[0].reportes_guardados,
      motor: "CockroachDB",
      categoria: "NewSQL / Distributed SQL",
      por_que_es_newsql: [
        "Permite usar SQL para consultar datos relacionales.",
        "Mantiene transacciones ACID para guardar reportes de forma confiable.",
        "Está diseñado para escalar horizontalmente con varios nodos.",
        "Puede tolerar fallos mejor que una base tradicional de un solo servidor."
      ],
      consulta_ejemplo: "SELECT distrito, count(*) FROM reportes_transito GROUP BY distrito ORDER BY count DESC;"
    });
  } catch (error) {
    res.status(500).json({ error: "No se pudo obtener la información NewSQL.", detalle: error.message });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "../../frontend/index.html"));
});

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`RutaSegura NewSQL Demo disponible en http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("Error inicializando CockroachDB:", error.message);
    console.error("Verifica que Docker esté corriendo y que CockroachDB use el puerto 26257.");
    process.exit(1);
  });
