# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Estático: HTML5, CSS3 y JavaScript vanilla con `<script src>` clásicos. Sin frameworks, sin build y sin módulos ES, para abrir con doble clic en `index.html`. Persistencia simulada con `localStorage`.

## Users

Personal de farmacia no técnico: administrador y vendedor. Trabajan de pie, con clientes esperando, en un escritorio de 1366 px o una tablet. Necesitan registrar una venta o consultar stock en segundos, sin capacitación previa.

## Product Purpose

Prototipo navegable para mostrar cómo una farmacia gestionaría sus ventas y su inventario: registrar medicamentos, ingresar lotes con vencimiento, vender por caja, blíster o unidad suelta con salida FEFO, emitir una nota y reflejar el movimiento en avisos y reportes.

## Positioning

La demo hace visible el mecanismo que otros prototipos esconden: cada venta descuenta de lotes concretos, primero el que vence antes, y la anulación devuelve exactamente esas unidades a sus lotes de origen. Todo el estado es inspeccionable en el navegador.

## Operating Context

- Se presenta en vivo frente a dueños o encargados de farmacia.
- No hay backend ni datos reales: todo es simulado y restablecible.
- No existe mostrador: el stock vive en vitrinas creables y renombrables.
- La moneda es `Bs` con dos decimales.
- La demo debe funcionar sin internet y no caducar: las fechas son relativas a hoy.

## Capabilities and Constraints

Incluido: login simulado con dos roles, dashboard con avisos, ventas por presentación con control de receta y nota de compra, inventario con vitrinas, medicamentos, lotes, ingresos, egresos y movimientos.

Fuera de alcance: backend, base de datos, autenticación segura, facturación fiscal, proveedores, caja, contabilidad, clientes como módulo y pasarelas de pago.

Reglas técnicas: el stock se guarda en unidad mínima y se calcula sumando lotes no vencidos; nunca hay stock negativo; las reglas de stock y FEFO viven solo en `store.js`; las vistas no modifican lotes directamente.

## Brand Commitments

- Sin nombre comercial inventado ni logo de marca: "Farmacia" y "Sistema de gestión" con un icono genérico.
- El nombre de la farmacia se personaliza en una sola constante de `config.js`.
- Interfaz en español, tono directo y operativo.
- Personalidad visual: limpia, confiable, sanitaria y ágil.
- Base clara y neutra con acento verde azulado; rojo y ámbar reservados para agotado, stock bajo y vencimientos.
- Tipografía sans legible con números tabulares en precios y cantidades.
- Prioridad escritorio (1366 px), usable en tablet.
- Evitar degradados morados, glassmorphism, tarjetas dentro de tarjetas, exceso de sombras y emojis como iconos.
- El color nunca es el único indicador de estado.

## Evidence on Hand

Datos de ejemplo genéricos definidos en `data.js`: 4 vitrinas, 34 medicamentos, lotes con vencimientos relativos, ventas de los últimos 30 días y un lote vencido. No hay testimonios, métricas reales ni material de marca; no deben inventarse.

## Product Principles

1. La regla de negocio se demuestra, no se explica: vender, ver el lote afectado y anular es el argumento.
2. Una sola fuente de verdad: `store.js` concentra stock, FEFO, movimientos y ventas.
3. Densidad legible: mucha información por pantalla sin sacrificar escaneo rápido.
4. Estados explícitos: vacío, error, éxito, deshabilitado y alerta siempre con texto además de color.
5. Nada que caduque: fechas relativas, datos restablecibles y cero dependencias de red.

## Accessibility & Inclusion

Contraste mínimo AA, foco visible, navegación por teclado, etiquetas asociadas a campos, `aria-live` para avisos y respeto por `prefers-reduced-motion`. El color se acompaña siempre de texto o icono.
