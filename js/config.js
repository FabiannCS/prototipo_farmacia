/* ==========================================================================
   Configuración del prototipo
   Un solo lugar para personalizar la farmacia, la moneda y los avisos.
   ========================================================================== */

window.CONFIG = {
  /* Nombre de la farmacia. Único punto de personalización antes de una demo. */
  farmaciaNombre: 'Farmacia',

  /* Moneda y formato numérico */
  moneda: 'Bs',
  decimales: 2,

  /* Días de anticipación con que se avisa un lote por vencer */
  diasAvisoVencimiento: 60,

  /* Persistencia simulada */
  claveAlmacenamiento: 'farmacia.prototipo.v1',
  versionDatos: 1,

  /* Usuarios de prueba (autenticación simulada) */
  usuarios: [
    { id: 'usr-admin', usuario: 'admin', clave: 'admin123', nombre: 'Ana Quispe', rol: 'administrador' },
    { id: 'usr-vendedor', usuario: 'vendedor', clave: 'vendedor123', nombre: 'Luis Mamani', rol: 'vendedor' }
  ]
};
