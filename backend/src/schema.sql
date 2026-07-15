CREATE TABLE IF NOT EXISTS reportes_transito (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tipo_incidente STRING NOT NULL CHECK (tipo_incidente IN (
    'MAL_ESTACIONADO',
    'BLOQUEO_COCHERA',
    'INVASION_VEREDA',
    'ACCIDENTE',
    'CONDUCTA_IMPRUDENTE'
  )),
  distrito STRING NOT NULL,
  ubicacion STRING NOT NULL,
  descripcion STRING NOT NULL,
  prioridad STRING NOT NULL DEFAULT 'MEDIA' CHECK (prioridad IN ('BAJA', 'MEDIA', 'ALTA')),
  estado STRING NOT NULL DEFAULT 'PENDIENTE' CHECK (estado IN ('PENDIENTE', 'EN_REVISION', 'ATENDIDO')),
  latitud DECIMAL(9,6),
  longitud DECIMAL(9,6),
  creado_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_reportes_transito_distrito ON reportes_transito (distrito);
CREATE INDEX IF NOT EXISTS idx_reportes_transito_tipo ON reportes_transito (tipo_incidente);
CREATE INDEX IF NOT EXISTS idx_reportes_transito_estado ON reportes_transito (estado);
CREATE INDEX IF NOT EXISTS idx_reportes_transito_prioridad ON reportes_transito (prioridad);
CREATE INDEX IF NOT EXISTS idx_reportes_transito_creado ON reportes_transito (creado_en DESC);
