/* ==========================================================================
   Datos semilla del prototipo
   Todo es relativo a la fecha de hoy para que la demo no caduque.
   Las reglas de stock y FEFO NO viven aquí: se reciben como `reglas` desde
   store.js al construir el estado.
   ========================================================================== */

window.DATA = (function () {
  'use strict';

  var VERSION = CONFIG.versionDatos;

  var CATEGORIAS = [
    'Analgésicos y antifebriles',
    'Antiinflamatorios',
    'Antibióticos',
    'Antigripales y respiratorio',
    'Digestivos',
    'Dermatológicos y antisépticos',
    'Vitaminas y suplementos',
    'Cardiovasculares'
  ];

  var ALMACENES = [
    { id: 'alm-1', nombre: 'Vitrina 1', descripcion: 'Analgésicos y antigripales' },
    { id: 'alm-2', nombre: 'Vitrina 2', descripcion: 'Antibióticos y antiinflamatorios' },
    { id: 'alm-3', nombre: 'Vitrina 3', descripcion: 'Digestivos, dermatológicos y cuidado' },
    { id: 'alm-4', nombre: 'Vitrina 4', descripcion: 'Vitaminas y cardiovasculares' }
  ];

  /* ------------------------------------------------------------------------
     Catálogo de ejemplo.
     lotes: [numeroLote, cantidad, díasHastaVencimiento]
     Los precios de blíster y caja se derivan del precio por unidad mínima.
     ------------------------------------------------------------------------ */
  var PRODUCTOS = [
    {
      nombre: 'Paracetamol', concentracion: '500 mg', categoria: 'Analgésicos y antifebriles',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Alivio del dolor y de la fiebre.',
      laboratorio: 'Genérico', almacen: 1, upb: 10, upc: 100, precio: 0.5, stockMinimo: 40,
      requiereReceta: false, lotes: [['L-2401', 60, 45], ['L-2402', 300, 300]]
    },
    {
      nombre: 'Ibuprofeno', concentracion: '400 mg', categoria: 'Analgésicos y antifebriles',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antiinflamatorio y analgésico.',
      laboratorio: 'Genérico', almacen: 1, upb: 10, upc: 100, precio: 0.8, stockMinimo: 30,
      requiereReceta: false, lotes: [['L-2388', 24, 20], ['L-2395', 180, 400]]
    },
    {
      nombre: 'Ácido acetilsalicílico', concentracion: '500 mg', categoria: 'Analgésicos y antifebriles',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antiagregante y analgésico.',
      laboratorio: 'Genérico', almacen: 1, upb: 10, upc: 100, precio: 0.4, stockMinimo: 50,
      requiereReceta: false, lotes: [['L-2310', 40, 500]]
    },
    {
      nombre: 'Diclofenaco', concentracion: '50 mg', categoria: 'Antiinflamatorios',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antiinflamatorio no esteroideo.',
      laboratorio: 'Genérico', almacen: 2, upb: 10, upc: 50, precio: 0.6, stockMinimo: 25,
      requiereReceta: false, lotes: [['L-2415', 200, 600]]
    },
    {
      nombre: 'Amoxicilina', concentracion: '500 mg', categoria: 'Antibióticos',
      forma: 'cápsula', unidadMinima: 'cápsula', descripcion: 'Antibiótico de amplio espectro.',
      laboratorio: 'Genérico', almacen: 2, upb: 10, upc: 100, precio: 1.2, stockMinimo: 30,
      requiereReceta: true, lotes: [['L-2422', 18, 30], ['L-2423', 90, 360]]
    },
    {
      nombre: 'Azitromicina', concentracion: '500 mg', categoria: 'Antibióticos',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antibiótico para infecciones respiratorias.',
      laboratorio: 'Importado', almacen: 2, upb: 3, upc: 30, precio: 4.5, stockMinimo: 12,
      requiereReceta: true, lotes: [['L-2430', 9, 90]]
    },
    {
      nombre: 'Amoxicilina + ácido clavulánico', concentracion: '875 mg / 125 mg', categoria: 'Antibióticos',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antibiótico combinado de amplio espectro.',
      laboratorio: 'Importado', almacen: 2, upb: 7, upc: 28, precio: 5.5, stockMinimo: 20,
      requiereReceta: true, lotes: []
    },
    {
      nombre: 'Ciprofloxacino', concentracion: '500 mg', categoria: 'Antibióticos',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antibiótico fluoroquinolona.',
      laboratorio: 'Genérico', almacen: 2, upb: 10, upc: 100, precio: 1.5, stockMinimo: 20,
      requiereReceta: true, lotes: [['L-2440', 60, 240]]
    },
    {
      nombre: 'Metronidazol', concentracion: '500 mg', categoria: 'Antibióticos',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antibiótico para infecciones anaerobias.',
      laboratorio: 'Genérico', almacen: 2, upb: 10, upc: 100, precio: 0.9, stockMinimo: 20,
      requiereReceta: true, lotes: [['L-2445', 120, 500]]
    },
    {
      nombre: 'Loratadina', concentracion: '10 mg', categoria: 'Antigripales y respiratorio',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antihistamínico para alergias.',
      laboratorio: 'Genérico', almacen: 1, upb: 10, upc: 100, precio: 0.7, stockMinimo: 30,
      requiereReceta: false, lotes: [['L-2405', 8, 15], ['L-2406', 150, 420]]
    },
    {
      nombre: 'Cetirizina', concentracion: '10 mg', categoria: 'Antigripales y respiratorio',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antihistamínico de segunda generación.',
      laboratorio: 'Genérico', almacen: 1, upb: 10, upc: 100, precio: 0.75, stockMinimo: 25,
      requiereReceta: false, lotes: [['L-2450', 22, 200]]
    },
    {
      nombre: 'Dextrometorfano jarabe', concentracion: '15 mg / 5 ml', categoria: 'Antigripales y respiratorio',
      forma: 'jarabe', unidadMinima: 'frasco', descripcion: 'Antitusivo para tos seca.',
      laboratorio: 'Nacional', almacen: 1, upb: null, upc: null, precio: 18, stockMinimo: 6,
      requiereReceta: false, lotes: [['L-2455', 4, 60]]
    },
    {
      nombre: 'Ambroxol jarabe', concentracion: '30 mg / 5 ml', categoria: 'Antigripales y respiratorio',
      forma: 'jarabe', unidadMinima: 'frasco', descripcion: 'Mucolítico para tos con flema.',
      laboratorio: 'Nacional', almacen: 1, upb: null, upc: null, precio: 22, stockMinimo: 5,
      requiereReceta: false, lotes: [['L-2460', 12, 500]]
    },
    {
      nombre: 'Ibuprofeno pediátrico', concentracion: '100 mg / 5 ml', categoria: 'Analgésicos y antifebriles',
      forma: 'jarabe', unidadMinima: 'frasco', descripcion: 'Suspensión analgésica y antifebril para niños.',
      laboratorio: 'Nacional', almacen: 1, upb: null, upc: null, precio: 20, stockMinimo: 5,
      requiereReceta: false, lotes: []
    },
    {
      nombre: 'Diclofenaco gel', concentracion: '1 %', categoria: 'Antiinflamatorios',
      forma: 'crema', unidadMinima: 'frasco', descripcion: 'Gel antiinflamatorio de uso tópico.',
      laboratorio: 'Genérico', almacen: 2, upb: null, upc: null, precio: 25, stockMinimo: 4,
      requiereReceta: false, lotes: [['L-2465', 7, 350]]
    },
    {
      nombre: 'Clotrimazol crema', concentracion: '1 %', categoria: 'Dermatológicos y antisépticos',
      forma: 'crema', unidadMinima: 'frasco', descripcion: 'Antifúngico de uso tópico.',
      laboratorio: 'Genérico', almacen: 3, upb: null, upc: null, precio: 15.5, stockMinimo: 4,
      requiereReceta: false, lotes: [['L-2470', 3, 40]]
    },
    {
      nombre: 'Hidrocortisona crema', concentracion: '1 %', categoria: 'Dermatológicos y antisépticos',
      forma: 'crema', unidadMinima: 'frasco', descripcion: 'Corticoide de uso tópico.',
      laboratorio: 'Genérico', almacen: 3, upb: null, upc: null, precio: 12, stockMinimo: 4,
      requiereReceta: false, lotes: [['L-2475', 15, 450]]
    },
    {
      nombre: 'Omeprazol', concentracion: '20 mg', categoria: 'Digestivos',
      forma: 'cápsula', unidadMinima: 'cápsula', descripcion: 'Inhibidor de la bomba de protones.',
      laboratorio: 'Genérico', almacen: 3, upb: 10, upc: 100, precio: 0.9, stockMinimo: 40,
      requiereReceta: false, lotes: [['L-2480', 35, 25], ['L-2481', 240, 550]]
    },
    {
      nombre: 'Esomeprazol', concentracion: '20 mg', categoria: 'Digestivos',
      forma: 'cápsula', unidadMinima: 'cápsula', descripcion: 'Inhibidor de la bomba de protones.',
      laboratorio: 'Importado', almacen: 3, upb: 10, upc: 100, precio: 1.1, stockMinimo: 30,
      requiereReceta: false, lotes: [['L-2485', 90, 600]]
    },
    {
      nombre: 'Metoclopramida', concentracion: '10 mg', categoria: 'Digestivos',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antiemético y procinético.',
      laboratorio: 'Genérico', almacen: 3, upb: 10, upc: 100, precio: 0.45, stockMinimo: 30,
      requiereReceta: false, lotes: [['L-2490', 200, 600]]
    },
    {
      nombre: 'Sales de rehidratación oral', concentracion: 'Sobre 20 mEq', categoria: 'Digestivos',
      forma: 'otro', unidadMinima: 'sobre', descripcion: 'Rehidratación en casos de diarrea.',
      laboratorio: 'Nacional', almacen: 3, upb: null, upc: null, precio: 2.5, stockMinimo: 20,
      requiereReceta: false, lotes: [['L-2495', 45, 200]]
    },
    {
      nombre: 'Complejo B', concentracion: 'Vitaminas B1, B6 y B12', categoria: 'Vitaminas y suplementos',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Suplemento de vitaminas del complejo B.',
      laboratorio: 'Genérico', almacen: 4, upb: 10, upc: 100, precio: 0.55, stockMinimo: 50,
      requiereReceta: false, lotes: [['L-2500', 30, 30], ['L-2501', 300, 700]]
    },
    {
      nombre: 'Vitamina C', concentracion: '500 mg', categoria: 'Vitaminas y suplementos',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Suplemento antioxidante.',
      laboratorio: 'Genérico', almacen: 4, upb: 10, upc: 100, precio: 0.6, stockMinimo: 40,
      requiereReceta: false, lotes: [['L-2505', 90, 300]]
    },
    {
      nombre: 'Vitamina D3', concentracion: '1000 UI', categoria: 'Vitaminas y suplementos',
      forma: 'cápsula', unidadMinima: 'cápsula', descripcion: 'Suplemento para la absorción de calcio.',
      laboratorio: 'Importado', almacen: 4, upb: 10, upc: 100, precio: 1.1, stockMinimo: 30,
      requiereReceta: false, lotes: [['L-2510', 25, 120]]
    },
    {
      nombre: 'Sulfato ferroso', concentracion: '200 mg', categoria: 'Vitaminas y suplementos',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Suplemento para anemia ferropénica.',
      laboratorio: 'Genérico', almacen: 4, upb: 10, upc: 100, precio: 0.35, stockMinimo: 50,
      requiereReceta: false, lotes: [['L-2515', 500, 800]]
    },
    {
      nombre: 'Enalapril', concentracion: '10 mg', categoria: 'Cardiovasculares',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antihipertensivo inhibidor de la ECA.',
      laboratorio: 'Genérico', almacen: 4, upb: 10, upc: 100, precio: 0.5, stockMinimo: 40,
      requiereReceta: true, lotes: [['L-2520', 180, 400]]
    },
    {
      nombre: 'Losartán', concentracion: '50 mg', categoria: 'Cardiovasculares',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antihipertensivo antagonista de angiotensina.',
      laboratorio: 'Genérico', almacen: 4, upb: 10, upc: 100, precio: 0.65, stockMinimo: 40,
      requiereReceta: true, lotes: [['L-2525', 10, 55], ['L-2526', 260, 620]]
    },
    {
      nombre: 'Amlodipino', concentracion: '5 mg', categoria: 'Cardiovasculares',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antihipertensivo bloqueador de calcio.',
      laboratorio: 'Genérico', almacen: 4, upb: 10, upc: 100, precio: 0.55, stockMinimo: 30,
      requiereReceta: true, lotes: [['L-2530', 150, 480]]
    },
    {
      nombre: 'Metformina', concentracion: '850 mg', categoria: 'Cardiovasculares',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antidiabético oral.',
      laboratorio: 'Genérico', almacen: 4, upb: 10, upc: 100, precio: 0.45, stockMinimo: 50,
      requiereReceta: true, lotes: [['L-2535', 400, 540]]
    },
    {
      nombre: 'Glibenclamida', concentracion: '5 mg', categoria: 'Cardiovasculares',
      forma: 'tableta', unidadMinima: 'tableta', descripcion: 'Antidiabético oral.',
      laboratorio: 'Genérico', almacen: 4, upb: 10, upc: 100, precio: 0.4, stockMinimo: 30,
      requiereReceta: true, lotes: [['L-2540', 12, -10], ['L-2541', 80, 300]]
    },
    {
      nombre: 'Salbutamol inhalador', concentracion: '100 mcg / dosis', categoria: 'Antigripales y respiratorio',
      forma: 'otro', unidadMinima: 'inhalador', descripcion: 'Broncodilatador inhalado.',
      laboratorio: 'Importado', almacen: 4, upb: null, upc: null, precio: 35, stockMinimo: 3,
      requiereReceta: true, lotes: [['L-2545', 6, 220]]
    },
    {
      nombre: 'Alcohol 70 %', concentracion: '70 %', categoria: 'Dermatológicos y antisépticos',
      forma: 'otro', unidadMinima: 'frasco', descripcion: 'Antiséptico de uso externo.',
      laboratorio: 'Nacional', almacen: 3, upb: null, upc: null, precio: 10, stockMinimo: 6,
      requiereReceta: false, lotes: [['L-2550', 60, 900]]
    },
    {
      nombre: 'Agua oxigenada', concentracion: '10 volúmenes', categoria: 'Dermatológicos y antisépticos',
      forma: 'otro', unidadMinima: 'frasco', descripcion: 'Antiséptico para limpieza de heridas.',
      laboratorio: 'Nacional', almacen: 3, upb: null, upc: null, precio: 6, stockMinimo: 6,
      requiereReceta: false, lotes: [['L-2555', 4, 800]]
    },
    {
      nombre: 'Suero fisiológico', concentracion: '0,9 %', categoria: 'Dermatológicos y antisépticos',
      forma: 'otro', unidadMinima: 'frasco', descripcion: 'Solución isotónica para lavado.',
      laboratorio: 'Nacional', almacen: 3, upb: null, upc: null, precio: 8.5, stockMinimo: 5,
      requiereReceta: false, lotes: [['L-2560', 14, 700]]
    }
  ];

  /* ------------------------------------------------------------------------
     Utilidades de fecha (siempre locales, sin depender de la zona horaria)
     ------------------------------------------------------------------------ */

  function dos(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function fechaLocal(d) {
    return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
  }

  function fechaHoraLocal(d) {
    return fechaLocal(d) + 'T' + dos(d.getHours()) + ':' + dos(d.getMinutes()) + ':' + dos(d.getSeconds());
  }

  function hoyLocal() {
    return fechaLocal(new Date());
  }

  function sumarDias(baseISO, dias) {
    var d = new Date(baseISO + 'T12:00:00');
    d.setDate(d.getDate() + dias);
    return fechaLocal(d);
  }

  function diasEntre(desdeISO, hastaISO) {
    var a = new Date(desdeISO + 'T00:00:00');
    var b = new Date(hastaISO + 'T00:00:00');
    return Math.round((b.getTime() - a.getTime()) / 86400000);
  }

  function redondear(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  /* ------------------------------------------------------------------------
     Construcción del estado semilla
     `reglas` = {
       asignarLotesFEFO(lotes, productoId, cantidad) -> [{loteId, cantidad}] | null
       unidadesDe(producto, presentacion) -> number | null
       precioDe(producto, presentacion) -> number | null
     }
     ------------------------------------------------------------------------ */

  function construirEstado(reglas) {
    var hoy = hoyLocal();
    var almacenes = ALMACENES.map(function (a) {
      return { id: a.id, nombre: a.nombre, descripcion: a.descripcion };
    });

    var productos = [];
    var lotes = [];
    var movimientos = [];
    var ventas = [];
    var contadores = { producto: 0, lote: 0, movimiento: 0, venta: 0, nota: 0 };
    var usuarioBase = CONFIG.usuarios[0].nombre;
    var porId = {};

    /* --- Catálogo, lotes y movimientos de ingreso --- */
    PRODUCTOS.forEach(function (def) {
      contadores.producto += 1;
      var id = 'prod-' + ('000' + contadores.producto).slice(-3);

      var precios = { unidad: def.precio };
      if (def.upb) precios.blister = redondear(def.precio * def.upb * 0.9);
      if (def.upc) precios.caja = redondear(def.precio * def.upc * 0.8);

      var producto = {
        id: id,
        codigo: 'MED-' + ('0000' + contadores.producto).slice(-4),
        nombre: def.nombre,
        descripcion: def.descripcion || '',
        categoria: def.categoria,
        forma: def.forma,
        concentracion: def.concentracion || '',
        laboratorio: def.laboratorio || '',
        almacenId: 'alm-' + def.almacen,
        unidadMinima: def.unidadMinima,
        unidadesPorBlister: def.upb || null,
        unidadesPorCaja: def.upc || null,
        precios: precios,
        stockMinimo: def.stockMinimo,
        requiereReceta: !!def.requiereReceta,
        activo: true
      };
      productos.push(producto);
      porId[id] = producto;

      def.lotes.forEach(function (l) {
        contadores.lote += 1;
        var lote = {
          id: 'lote-' + ('000' + contadores.lote).slice(-3),
          productoId: id,
          numeroLote: l[0],
          fechaIngreso: sumarDias(hoy, -90),
          fechaVencimiento: sumarDias(hoy, l[2]),
          cantidadInicial: l[1],
          cantidadActual: l[1],
          precioCompraUnitario: redondear(def.precio * 0.62)
        };
        lotes.push(lote);

        contadores.movimiento += 1;
        movimientos.push({
          id: 'mov-' + ('0000' + contadores.movimiento).slice(-4),
          fecha: lote.fechaIngreso + 'T08:30:00',
          usuario: usuarioBase,
          productoId: id,
          loteId: lote.id,
          tipo: 'ingreso',
          motivo: 'compra',
          cantidad: lote.cantidadInicial,
          referencia: 'FAC-' + ('0000' + contadores.lote).slice(-4),
          observacion: 'Carga inicial de lote'
        });
      });
    });

    /* --- Ventas simuladas de los últimos 30 días ---
       Se generan con un generador determinista y se descuentan de los lotes
       usando la misma regla FEFO de store.js. Solo participan medicamentos con
       holgura de stock y sin lotes próximos a vencer, para que los avisos de
       la demo se mantengan. */

    var rand = (function () {
      var s = 20260214;
      return function () {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    })();

    var nombresCliente = ['María Fernández', 'Jorge Rojas', 'Carla Mendoza', 'Pedro Vargas', 'Lucía Herrera'];

    function lotesDe(pid) {
      return lotes.filter(function (l) { return l.productoId === pid; });
    }

    function disponiblesDe(pid) {
      return lotesDe(pid).reduce(function (s, l) {
        if (l.cantidadActual > 0 && l.fechaVencimiento >= hoy) return s + l.cantidadActual;
        return s;
      }, 0);
    }

    var elegibles = productos.filter(function (p) {
      if (disponiblesDe(p.id) <= p.stockMinimo + 20) return false;
      return !lotesDe(p.id).some(function (l) {
        return l.cantidadActual > 0 && l.fechaVencimiento >= hoy &&
          diasEntre(hoy, l.fechaVencimiento) <= CONFIG.diasAvisoVencimiento;
      });
    });

    function elegirProducto(usados) {
      for (var intento = 0; intento < 40; intento++) {
        var p = elegibles[Math.floor(rand() * elegibles.length)];
        if (!p || usados[p.id]) continue;
        if (disponiblesDe(p.id) <= 0) continue;
        return p;
      }
      return null;
    }

    function presentacionAleatoria(p) {
      var r = rand();
      if (p.unidadesPorCaja && r > 0.9) return 'caja';
      if (p.unidadesPorBlister && r > 0.55) return 'blister';
      return 'unidad';
    }

    function horaDeVenta(diaOffset, indice) {
      if (diaOffset === 0) {
        return fechaHoraLocal(new Date(Date.now() - (3 - indice) * 23 * 60000));
      }
      var hora = 8 + Math.floor(rand() * 10);
      var minuto = Math.floor(rand() * 60);
      return sumarDias(hoy, -diaOffset) + 'T' + dos(hora) + ':' + dos(minuto) + ':00';
    }

    function generarVenta(diaOffset, indice) {
      var items = [];
      var usados = {};
      var lineas = 1 + Math.floor(rand() * 3);

      for (var i = 0; i < lineas; i++) {
        var p = elegirProducto(usados);
        if (!p) continue;
        usados[p.id] = true;

        var pres = presentacionAleatoria(p);
        var cant = pres === 'unidad' ? 1 + Math.floor(rand() * 5)
          : pres === 'blister' ? 1 + Math.floor(rand() * 2)
            : 1;
        var unidades = cant * reglas.unidadesDe(p, pres);
        var asignacion = reglas.asignarLotesFEFO(lotes, p.id, unidades);
        if (!asignacion) continue;

        asignacion.forEach(function (a) {
          for (var k = 0; k < lotes.length; k++) {
            if (lotes[k].id === a.loteId) {
              lotes[k].cantidadActual -= a.cantidad;
              break;
            }
          }
        });

        var precio = reglas.precioDe(p, pres);
        items.push({
          productoId: p.id,
          nombre: p.nombre,
          presentacion: pres,
          cantidad: cant,
          unidadesTotales: unidades,
          precioUnitario: precio,
          subtotal: redondear(precio * cant),
          lotes: asignacion
        });
      }

      if (!items.length) return null;

      var subtotal = redondear(items.reduce(function (s, it) { return s + it.subtotal; }, 0));
      var descuento = rand() < 0.18 ? redondear(subtotal * 0.1) : 0;
      var total = redondear(subtotal - descuento);
      var r = rand();
      var metodoPago = r < 0.55 ? 'efectivo' : (r < 0.8 ? 'QR' : 'tarjeta');
      var montoRecibido = metodoPago === 'efectivo' ? Math.ceil(total / 10) * 10 : total;
      var cambio = redondear(montoRecibido - total);
      var requiere = items.some(function (it) {
        return porId[it.productoId] && porId[it.productoId].requiereReceta;
      });

      contadores.venta += 1;
      contadores.nota += 1;
      var numeroNota = 'NV-' + ('000000' + contadores.nota).slice(-6);
      var fecha = horaDeVenta(diaOffset, indice);
      var usuario = CONFIG.usuarios[rand() < 0.78 ? 1 : 0].nombre;
      var cliente = rand() < 0.3 ? nombresCliente[Math.floor(rand() * nombresCliente.length)] : '';

      var venta = {
        id: 'venta-' + ('0000' + contadores.venta).slice(-4),
        numeroNota: numeroNota,
        fecha: fecha,
        usuario: usuario,
        cliente: cliente,
        items: items,
        receta: requiere
          ? { verificada: true, referencia: rand() < 0.5 ? 'REC-' + (1000 + Math.floor(rand() * 9000)) : '' }
          : { verificada: false, referencia: '' },
        descuento: descuento,
        total: total,
        metodoPago: metodoPago,
        montoRecibido: montoRecibido,
        cambio: cambio,
        estado: 'completada'
      };

      items.forEach(function (it) {
        it.lotes.forEach(function (a) {
          contadores.movimiento += 1;
          movimientos.push({
            id: 'mov-' + ('0000' + contadores.movimiento).slice(-4),
            fecha: fecha,
            usuario: usuario,
            productoId: it.productoId,
            loteId: a.loteId,
            tipo: 'egreso',
            motivo: 'venta',
            cantidad: a.cantidad,
            referencia: numeroNota,
            observacion: ''
          });
        });
      });

      return venta;
    }

    for (var dia = 29; dia >= 0; dia--) {
      var ventasDelDia = (dia % 3 === 0) ? 3 : 1;
      for (var v = 0; v < ventasDelDia; v++) {
        var venta = generarVenta(dia, v);
        if (venta) ventas.push(venta);
      }
    }

    /* Orden cronológico para que la numeración de notas sea legible */
    ventas.sort(function (a, b) {
      return a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0;
    });

    return {
      version: VERSION,
      generadoEn: fechaHoraLocal(new Date()),
      almacenes: almacenes,
      productos: productos,
      lotes: lotes,
      movimientos: movimientos,
      ventas: ventas,
      contadores: contadores
    };
  }

  return {
    version: VERSION,
    categorias: CATEGORIAS,
    construirEstado: construirEstado
  };
})();
