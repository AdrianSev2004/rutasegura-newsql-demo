# RutaSegura NewSQL

RutaSegura es una aplicación web sencilla para demostrar el uso de una base de datos **NewSQL** en un caso urbano real: el reporte ciudadano de incidencias de tránsito en Lima, Perú.

La idea principal es mostrar cómo un ciudadano puede registrar problemas como vehículos mal estacionados, bloqueo de cocheras, invasión de veredas, accidentes o conductas imprudentes. Estos reportes se guardan en **CockroachDB**, una base de datos NewSQL compatible con SQL y diseñada para sistemas distribuidos.

---

## Objetivo del proyecto

El objetivo no es construir una aplicación municipal completa, sino una **demo académica clara** para explicar cómo se aplica NewSQL en un sistema realista.

La aplicación permite:

- Registrar reportes ciudadanos de tránsito.
- Guardar los datos en CockroachDB usando SQL.
- Consultar los reportes desde un panel simple.
- Cambiar el estado de atención de cada incidencia.
- Visualizar estadísticas por distrito, prioridad y tipo de incidente.
- Explicar de forma visual por qué CockroachDB se considera NewSQL.

---

## Tecnologías utilizadas

| Capa | Tecnología | Uso dentro del proyecto |
|---|---|---|
| Frontend | HTML, CSS y JavaScript | Interfaz simple para registrar y visualizar reportes |
| Backend | Node.js + Express | API REST para manejar reportes y estadísticas |
| Base de datos | CockroachDB | Base NewSQL donde se almacenan los reportes |
| Driver | pg | Conexión desde Node.js usando protocolo PostgreSQL |
| Contenedor | Docker | Ejecución local de CockroachDB |

---

## ¿Dónde se aplica NewSQL?

CockroachDB se usa como base de datos principal. En esta demo se puede explicar NewSQL así:

1. **SQL:** los reportes se almacenan en una tabla relacional llamada `reportes_transito`.
2. **ACID:** cada registro o actualización de estado se realiza como una operación transaccional.
3. **Escalabilidad horizontal:** CockroachDB está diseñado para poder distribuir datos entre varios nodos.
4. **Alta disponibilidad:** en un escenario real, la base puede seguir funcionando aunque falle un nodo del clúster.
5. **Uso práctico:** un sistema como RutaSegura podría crecer por distritos, municipalidades o zonas de Lima sin abandonar SQL.

---

## Estructura del proyecto

```text
rutasegura-newsql-demo/
├── backend/
│   ├── src/
│   │   ├── db.js
│   │   ├── schema.sql
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── docker-compose.yml
├── .gitignore
└── README.md
```

---

## Requisitos previos

Antes de ejecutar el proyecto necesitas tener instalado:

- Docker Desktop
- Node.js
- npm

En Windows, si PowerShell bloquea `npm`, usa `npm.cmd`.

---

## Ejecución paso a paso

### 1. Entrar a la carpeta del proyecto

```powershell
cd C:\Users\Adrian\Desktop\rutasegura-newsql-demo
```

### 2. Levantar CockroachDB con Docker

```powershell
docker compose up -d
```

Verifica que el contenedor esté corriendo:

```powershell
docker ps
```

Debe aparecer un contenedor llamado:

```text
rutasegura-cockroachdb
```

También puedes abrir el panel de CockroachDB en:

```text
http://localhost:8080
```

### 3. Configurar el backend

```powershell
cd backend
copy .env.example .env
npm.cmd install
npm.cmd run dev
```

Si usas una terminal donde npm no está bloqueado, también puedes usar:

```powershell
npm install
npm run dev
```

### 4. Abrir la aplicación

En el navegador:

```text
http://localhost:3000
```

---

## Flujo de la aplicación

1. El usuario registra una incidencia de tránsito desde el formulario.
2. El frontend envía los datos al backend mediante `fetch`.
3. El backend valida la información y ejecuta un `INSERT` SQL.
4. CockroachDB guarda el reporte en la tabla `reportes_transito`.
5. El panel consulta los datos mediante `SELECT` y muestra estadísticas.
6. El administrador puede cambiar el estado del reporte con un `UPDATE`.

---

## Tabla principal

La tabla principal del sistema es:

```sql
CREATE TABLE IF NOT EXISTS reportes_transito (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_incidente STRING NOT NULL,
  distrito STRING NOT NULL,
  ubicacion STRING NOT NULL,
  descripcion STRING NOT NULL,
  prioridad STRING NOT NULL DEFAULT 'MEDIA',
  estado STRING NOT NULL DEFAULT 'PENDIENTE',
  latitud DECIMAL(9,6),
  longitud DECIMAL(9,6),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);
```

Esta tabla representa la información ciudadana registrada sobre problemas de tránsito en Lima.

---

## Endpoints principales

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Verifica conexión entre backend y CockroachDB |
| GET | `/api/newsql` | Muestra información didáctica sobre NewSQL |
| GET | `/api/reportes` | Lista reportes registrados |
| POST | `/api/reportes` | Registra un nuevo reporte ciudadano |
| PATCH | `/api/reportes/:id/estado` | Cambia el estado de un reporte |
| DELETE | `/api/reportes` | Limpia la demo eliminando todos los reportes |
| POST | `/api/demo/semilla` | Carga reportes de ejemplo |
| GET | `/api/estadisticas` | Muestra estadísticas del sistema |

---

## Cómo explicarlo en una exposición

Puedes explicarlo de esta manera:

> RutaSegura usa CockroachDB como base de datos NewSQL. Cuando un ciudadano registra un problema de tránsito, el backend guarda el reporte en una tabla relacional usando SQL. La ventaja de usar NewSQL es que se mantiene la consistencia de las transacciones, como en una base SQL tradicional, pero con una arquitectura pensada para escalar horizontalmente si la aplicación crece a más distritos o municipalidades.

Luego puedes mostrar:

1. El formulario de reporte ciudadano.
2. La lista de incidencias guardadas.
3. El panel “NewSQL en acción”.
4. CockroachDB Console en `http://localhost:8080`.
5. Una consulta SQL simple por distrito.

---

## Consulta SQL útil para demostrar

Desde CockroachDB puedes explicar que los datos se pueden consultar con SQL tradicional:

```sql
SELECT distrito, count(*)
FROM reportes_transito
GROUP BY distrito
ORDER BY count DESC;
```

Esto permite identificar distritos con más incidencias y apoyar la toma de decisiones urbanas.

---

## Conclusión

RutaSegura demuestra de forma sencilla cómo una aplicación ciudadana puede aprovechar una base de datos NewSQL. El sistema mantiene una estructura relacional y consultas SQL, pero usa una tecnología moderna orientada a escalabilidad, consistencia y disponibilidad. Por eso, NewSQL resulta útil para aplicaciones que podrían crecer rápidamente y necesitar manejo confiable de datos, como reportes de tránsito, plataformas municipales, servicios financieros o comercio electrónico.
