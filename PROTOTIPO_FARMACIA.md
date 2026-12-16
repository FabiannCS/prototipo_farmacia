# Prototipo: Sistema de Ventas e Inventario para Farmacia

## 1. Objetivo

Construir un prototipo navegable para mostrar a cualquier farmacia cómo gestionaría sus **ventas** y su **inventario**. Funciona completamente en el navegador, con datos simulados y sin backend.

El flujo que debe quedar demostrado:

> Se registra un medicamento → ingresa un lote con su vencimiento → se vende por caja o por tableta → sale primero el lote que vence antes → se emite la nota → baja el stock → salta el aviso → se refleja en el dashboard.

## 2. Alcance

### Incluido
- Login simulado con dos roles: Administrador y Vendedor
- Dashboard sencillo con reportes y avisos
- Módulo de Ventas: venta por caja, blíster o unidad suelta, control de receta, nota de compra, historial
- Módulo de Inventario: registro de medicamentos, lotes y vencimientos (FEFO), almacenes tipo vitrina, ingresos, egresos, movimientos

### Fuera de alcance
- Backend, base de datos real o autenticación segura
- Gestión de usuarios (los dos usuarios vienen precargados)
- Facturación fiscal (SIN)
- Proveedores, caja y contabilidad como módulos propios
- Clientes como módulo propio
- Pasarelas de pago

No agregar funcionalidades fuera de esta lista sin consultarlo antes.

## 3. Reglas generales

- **Sin nombre comercial inventado.** Usar textos neutros: "Farmacia", "Sistema de gestión". Sin logo de marca, solo un icono genérico.
- El nombre de la farmacia vive en una sola constante (`config.js`) para personalizarlo antes de cada presentación.
- **No hay mostrador.** Los almacenes son vitrinas: "Vitrina 1", "Vitrina 2", etc., creables y renombrables.
- Interfaz en español. Moneda `Bs` con 2 decimales, configurable.
- Sin *lorem ipsum*. Datos de ejemplo con nombres genéricos (Paracetamol 500 mg, Ibuprofeno 400 mg).

## 4. Stack y estructura

- HTML5, CSS3 y JavaScript vanilla, sin frameworks ni build
- Persistencia simulada con `localStorage`
- Debe abrir con doble clic en `index.html`: usar `<script src>` clásicos, **no módulos ES** (fallan con `file://`)
- Gráficos en SVG o CSS, para que funcione sin internet

```
farmacia-prototipo/
├── index.html
├── css/
│   ├── tokens.css
│   ├── base.css
│   ├── components.css
│   └── views.css
├── js/
│   ├── config.js         # nombre, moneda, días de aviso
│   ├── data.js           # datos semilla
│   ├── store.js          # estado, localStorage, reglas de stock y FEFO
│   ├── auth.js           # sesión simulada y permisos
│   ├── router.js         # navegación y protección de vistas
│   ├── ui.js             # modales, toasts, animaciones
│   └── views/
│       ├── login.js
│       ├── dashboard.js
│       ├── ventas.js
│       └── inventario.js
└── assets/
    └── icons/
```

## 5. Roles

| Acción | Administrador | Vendedor |
|---|:---:|:---:|
| Registrar ventas y ver la nota | Sí | Sí |
| Ver historial de ventas | Sí | Sí |
| Anular ventas | Sí | No |
| Consultar productos, lotes y stock | Sí | Sí |
| Ver avisos de stock bajo y vencimiento | Sí | Sí |
| Registrar y editar medicamentos | Sí | No |
| Registrar lotes, ingresos y egresos | Sí | No |
| Gestionar vitrinas | Sí | No |
| Ver precios de compra y valor del inventario | Sí | No |
| Ver reportes completos del dashboard | Sí | No |
| Restablecer la demo | Sí | No |

Usuarios de prueba: `admin / admin123` y `vendedor / vendedor123`. La pantalla de login muestra dos botones de acceso rápido para agilizar la presentación.

## 6. Modelo de datos

El stock se guarda **siempre en la unidad mínima** (tableta, cápsula, frasco). Cajas y blísters son conversiones.

```js
almacen = {
  id, nombre, descripcion              // "Vitrina 1", "Analgésicos y antigripales"
}

producto = {
  id, codigo, nombre,
  descripcion,                         // opcional
  categoria, forma,                    // tableta, cápsula, jarabe, crema, ampolla, otro
  concentracion,                       // opcional, texto libre: "500 mg"
  laboratorio,                         // opcional, texto libre
  almacenId,
  unidadMinima,                        // "tableta", "frasco"
  unidadesPorBlister,                  // null si no aplica
  unidadesPorCaja,                     // null si no aplica
  precios: { unidad, blister, caja },  // solo las formas en que se vende
  stockMinimo,                         // en unidad mínima
  requiereReceta,                      // boolean
  activo
}

lote = {
  id, productoId, numeroLote,
  fechaIngreso, fechaVencimiento,
  cantidadInicial, cantidadActual,     // en unidad mínima
  precioCompraUnitario
}

movimiento = {
  id, fecha, usuario, productoId, loteId,
  tipo,                                // "ingreso" | "egreso"
  motivo,                              // compra, venta, vencido, dañado, ajuste, devolución, anulación
  cantidad, referencia, observacion
}

venta = {
  id, numeroNota,                      // "NV-000001"
  fecha, usuario, cliente,             // cliente opcional
  items: [{
    productoId, nombre,
    presentacion,                      // "unidad" | "blister" | "caja"
    cantidad, unidadesTotales,
    precioUnitario, subtotal,
    lotes: [{ loteId, cantidad }]      // de qué lotes salió
  }],
  receta: { verificada, referencia },  // si algún ítem la requiere
  descuento, total,
  metodoPago,                          // efectivo, QR, tarjeta
  montoRecibido, cambio,
  estado                               // "completada" | "anulada"
}
```

El stock de un producto **no se guarda**: se calcula sumando `cantidadActual` de sus lotes no vencidos.

## 7. Reglas de negocio

### Stock y presentaciones
1. No se puede vender ni egresar más que el stock disponible. Nunca hay stock negativo.
2. Las cantidades son enteros mayores a 0.
3. Al vender, convertir a unidad mínima: 2 blísters de 10 tabletas descuentan 20 tabletas.
4. La validación suma todas las líneas del mismo producto (1 caja + 5 tabletas sueltas se validan juntas).
5. El stock se muestra de forma legible: `235 tabletas (2 cajas, 3 blísters, 5 sueltas)`.

### Lotes y FEFO (primero en vencer, primero en salir)
6. Toda venta descuenta del lote no vencido con la fecha de vencimiento más próxima.
7. Si ese lote no alcanza, se completa con el siguiente. Ejemplo: lote A (vence en marzo) tiene 8 y lote B (vence en julio) tiene 100; vender 15 saca 8 de A y 7 de B.
8. Un lote vencido no se vende ni cuenta como stock disponible. Aparece en avisos para darle egreso con motivo `vencido`.
9. En un egreso manual, el administrador elige el lote.
10. Anular una venta devuelve las cantidades **a los mismos lotes** de donde salieron. Solo se anula una vez.

### Recetas
11. Los medicamentos con `requiereReceta` llevan una etiqueta visible en inventario y en ventas.
12. Si la venta incluye alguno, no se puede confirmar hasta marcar "Receta verificada". El número o referencia de la receta es opcional.

### Avisos y trazabilidad
13. **Agotado**: stock = 0. **Stock bajo**: 0 < stock <= stockMinimo. **Por vencer**: lote con 60 días o menos.
14. Todo cambio de stock deja un movimiento con usuario y lote.
15. La nota guarda nombre y precio del momento de la venta.
16. Todas estas reglas viven en `store.js`. Las vistas no modifican lotes directamente.

## 8. Pantallas

### 8.1 Login
- Usuario, contraseña, mensaje de error y botones de acceso rápido por rol
- Cerrar sesión disponible desde el sidebar

### 8.2 Dashboard
- Indicadores: ventas de hoy (Bs), número de ventas, productos con stock bajo, lotes por vencer
- Gráfico de ventas de los últimos 7 días
- Top 5 productos más vendidos, sin contar ventas anuladas
- Resumen de inventario por vitrina
- Avisos: agotados, stock bajo, lotes por vencer y lotes vencidos
- El vendedor ve solo sus ventas del día y los avisos

### 8.3 Ventas
**Nueva venta** (dos columnas):
- Izquierda: buscador por nombre o código, filtro por categoría, productos con stock y etiqueta de receta
- Cada producto elige la presentación (unidad, blíster o caja) en su fila y se agrega con un clic; la cantidad se ajusta con − / + en el detalle
- Derecha: detalle simple, total, casilla de receta cuando aplique, método de pago, monto recibido y cambio (sin descuento manual)
- "Confirmar venta" deshabilitado si no hay ítems, falta verificar la receta o el pago no alcanza

**Nota de compra** (modal al confirmar):
- Número, fecha y hora, cliente, vendedor
- Productos con presentación, cantidad, precio y subtotal
- Subtotal, descuento (solo si la venta lo tiene; las nuevas se registran sin descuento), total, método de pago, monto recibido y cambio
- Leyenda: "Documento sin valor fiscal"
- Imprimir (`window.print()` con CSS a 80 mm) y Nueva venta

**Historial:**
- Filtro por fecha, búsqueda por número de nota, ver nota, anular (solo administrador)

### 8.4 Inventario
**Medicamentos:** tabla con búsqueda y filtros por vitrina, categoría, estado y receta.

**Registrar medicamento:** formulario con campos generales y de texto libre, sin depender de un catálogo de nombres exactos, en 4 bloques:

| Bloque | Campos obligatorios | Campos opcionales |
|---|---|---|
| Datos generales | Nombre, categoría, forma, vitrina | Código (se autogenera), descripción, concentración, laboratorio |
| Presentación y precios | Unidad mínima, precio por unidad | Unidades por blíster, unidades por caja, precio por blíster, precio por caja |
| Control | Stock mínimo | Requiere receta (por defecto no) |
| Primer lote | Ninguno | Número de lote, cantidad, fecha de vencimiento, precio de compra |

Si se empieza a llenar el primer lote, cantidad y vencimiento pasan a ser obligatorios. Si no hay número de lote, se autogenera.

**Detalle del medicamento:** sus datos y la tabla de sus lotes, ordenados por vencimiento, marcando cuál sale primero.

**Registrar ingreso:** medicamento, lote nuevo o existente, cantidad (en cajas, blísters o unidades), vencimiento, precio de compra, referencia.

**Registrar egreso:** medicamento, lote, cantidad, motivo, observación.

**Movimientos:** historial con filtros por tipo, medicamento, lote, usuario y fecha.

**Vitrinas:** crear, editar y ver qué medicamentos contiene cada una.

## 9. Diseño (con la skill impeccable)

Todo el trabajo visual se hace con la skill **impeccable**. Contexto para pasarle:

- **Usuario:** personal de farmacia, no técnico, que trabaja rápido y con clientes esperando
- **Tipo de interfaz:** herramienta de trabajo (producto), no landing page
- **Personalidad:** limpia, confiable, sanitaria, ágil
- **Color:** base clara y neutra con acento verde o verde azulado. Rojo y ámbar reservados para agotado, stock bajo y vencimientos
- **Tipografía:** sans legible, números tabulares en precios y cantidades
- **Layout:** sidebar con Dashboard, Ventas e Inventario. Prioridad escritorio (1366 px), usable en tablet
- **Evitar:** degradados morados, glassmorphism, tarjetas dentro de tarjetas, exceso de sombras, emojis como iconos
- **Estados:** diseñar vacío, error, éxito y deshabilitado. El color nunca es el único indicador

### Animaciones
- Transición entre vistas (150-250 ms)
- Entrada y salida de ítems en el detalle de venta
- Conteo animado en los indicadores
- Toast al registrar venta, medicamento, ingreso o egreso
- Resaltado breve de la fila cuyo stock cambió
- Respetar `prefers-reduced-motion`

## 10. Datos simulados

- 4 vitrinas
- 30-40 medicamentos en 6-8 categorías, con tabletas, jarabes y cremas
- Varios medicamentos con 2 o 3 lotes, para poder mostrar FEFO
- Al menos 5 con stock bajo, 2 agotados, 4 lotes por vencer y 1 lote vencido
- Al menos 6 medicamentos con receta
- 40-60 ventas en los últimos 30 días
- Fechas de ventas y vencimientos **relativas a hoy**, para que la demo no caduque
- Botón **"Restablecer demo"**

## 11. Tareas

Ejecutar en orden. No pasar de fase sin cumplir el "Listo cuando".

### Fase 0: Base
- [x] T0.1 Crear estructura de carpetas y archivos
- [x] T0.2 Definir el contexto de diseño con impeccable usando la sección 9
- [x] T0.3 Crear `tokens.css` y `base.css`
- [x] T0.4 Maquetar sidebar, área de contenido y `router.js`

**Listo cuando:** se navega entre secciones sin errores en consola.

### Fase 1: Datos, lotes y FEFO
- [x] T1.1 Crear `config.js` y `data.js`
- [x] T1.2 Crear `store.js` con persistencia en `localStorage`
- [x] T1.3 Conversión entre caja, blíster y unidad
- [x] T1.4 Cálculo de stock disponible a partir de los lotes
- [x] T1.5 Descuento FEFO, incluyendo ventas que abarcan varios lotes
- [x] T1.6 Devolución a los lotes de origen al anular

**Listo cuando:** con A = 8 (vence antes) y B = 100, vender 15 deja A = 0 y B = 93, y anular devuelve A = 8 y B = 100.

### Fase 2: Login y roles
- [x] T2.1 Pantalla de login con acceso rápido
- [x] T2.2 Sesión simulada y cierre de sesión
- [x] T2.3 Protección de vistas y acciones según la sección 5

**Listo cuando:** el vendedor no puede entrar a una vista de administrador, ni siquiera escribiendo la URL.

### Fase 3: Inventario
- [x] T3.1 Gestión de vitrinas
- [x] T3.2 Tabla de medicamentos con búsqueda y filtros
- [x] T3.3 Formulario de registro de medicamento con primer lote
- [x] T3.4 Editar y desactivar medicamentos
- [x] T3.5 Detalle con lotes y vencimientos
- [x] T3.6 Ingresos y egresos por lote
- [x] T3.7 Historial de movimientos

**Listo cuando:** se registra un medicamento nuevo con su lote, aparece en la tabla con el stock correcto y sigue ahí tras recargar.

### Fase 4: Ventas
- [x] T4.1 Buscador de medicamentos vendibles
- [x] T4.2 Selector de presentación en la fila y cantidad en el detalle
- [x] T4.3 Detalle de venta simple, pago y cambio
- [x] T4.4 Verificación de receta
- [x] T4.5 Confirmación con descuento FEFO y movimientos
- [x] T4.6 Nota de compra con vista de impresión
- [x] T4.7 Historial y anulación

**Listo cuando:** se puede vender 1 tableta suelta, se puede vender 1 caja, y un medicamento con receta no se vende sin verificarla.

### Fase 5: Dashboard
- [x] T5.1 Indicadores principales
- [x] T5.2 Gráfico de ventas de 7 días
- [x] T5.3 Productos más vendidos
- [x] T5.4 Resumen por vitrina
- [x] T5.5 Avisos de stock y de lotes
- [x] T5.6 Vista reducida para el vendedor

**Listo cuando:** una venta que deja un medicamento en su stock mínimo hace aparecer el aviso y actualiza las cifras.

### Fase 6: Pulido
- [ ] T6.1 Animaciones
- [ ] T6.2 Estados vacíos, de error y de éxito
- [ ] T6.3 Responsive (1366 px y tablet)
- [ ] T6.4 Auditoría y pulido visual con impeccable
- [ ] T6.5 "Restablecer demo" y revisión de que no haya nombres comerciales inventados

**Listo cuando:** se completa el guion de la sección 12 de principio a fin sin errores.

## 12. Guion de demostración

1. Entrar como administrador y mostrar los avisos del dashboard
2. Registrar un medicamento nuevo con su primer lote
3. Abrir un medicamento con dos lotes y señalar cuál sale primero
4. Cerrar sesión y entrar como vendedor
5. Vender unas tabletas sueltas de ese medicamento, en cantidad suficiente para pasar al segundo lote
6. Agregar un medicamento con receta y mostrar que pide verificación
7. Cobrar en efectivo, mostrar el cambio y la nota de compra
8. Volver como administrador, enseñar el descuento por lotes en Movimientos
9. Anular la venta y mostrar que el stock regresa a cada lote
10. Restablecer la demo

## 13. Instrucciones para el agente que implemente

- Leer este documento completo antes de escribir código.
- Trabajar fase por fase y marcar cada tarea al terminarla.
- Probar el criterio "Listo cuando" antes de avanzar y reportar el resultado.
- Si algo es ambiguo o contradice este documento, preguntar antes de asumir.
- Mantenerlo simple: es un prototipo de presentación.
