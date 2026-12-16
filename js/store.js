/* ==========================================================================
   Store · única fuente de verdad del prototipo
   - Persistencia simulada en localStorage
   - Stock siempre en unidad mínima, calculado desde los lotes no vencidos
   - Conversión caja / blíster / unidad
   - Descuento FEFO (primero en vencer, primero en salir)
   - Ventas, anulación con devolución a los lotes de origen, movimientos y avisos
   Las vistas leen de aquí y nunca modifican lotes directamente.
   ========================================================================== */

window.Store = (function () {
  'use strict';

  var CLAVE = CONFIG.claveAlmacenamiento;
  var estado = null;
  var oyentes = [];

  var PLURALES = {
    'tableta': 'tabletas',
    'cápsula': 'cápsulas',
    'capsula': 'capsulas',
    'frasco': 'frascos',
    'sobre': 'sobres',
    'inhalador': 'inhaladores',
    'ampolla': 'ampollas',
    'unidad': 'unidades'
  };

  var ETIQUETAS_PRESENTACION = {
    unidad: 'Unidad',
    blister: 'Blíster',
    caja: 'Caja'
  };

  var FORMAS = ['tableta', 'cápsula', 'jarabe', 'crema', 'ampolla', 'otro'];
  var UNIDADES_MINIMAS = ['tableta', 'cápsula', 'frasco', 'sobre', 'inhalador', 'ampolla', 'unidad'];
  var MOTIVOS_EGRESO = ['vencido', 'dañado', 'ajuste'];

  /* ------------------------------------------------------------------------
     Fechas (siempre locales)
     ------------------------------------------------------------------------ */

  function dos(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function hoyISO() {
    var d = new Date();
    return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
  }

  function ahoraISO() {
    var d = new Date();
    return hoyISO() + 'T' + dos(d.getHours()) + ':' + dos(d.getMinutes()) + ':' + dos(d.getSeconds());
  }

  function diasHasta(fechaISO) {
    var hoy = new Date(hoyISO() + 'T00:00:00');
    var f = new Date(fechaISO + 'T00:00:00');
    return Math.round((f.getTime() - hoy.getTime()) / 86400000);
  }

  function esVencido(lote) {
    return !!lote && lote.fechaVencimiento < hoyISO();
  }

  /* ------------------------------------------------------------------------
     Persistencia
     ------------------------------------------------------------------------ */

  function leerGuardado() {
    try {
      var crudo = localStorage.getItem(CLAVE);
      return crudo ? JSON.parse(crudo) : null;
    } catch (e) {
      return null;
    }
  }

  function guardar() {
    try {
      localStorage.setItem(CLAVE, JSON.stringify(estado));
    } catch (e) {
      /* Sin almacenamiento disponible: la demo sigue en memoria. */
    }
  }

  function crearEstadoInicial() {
    return DATA.construirEstado({
      asignarLotesFEFO: asignarLotesFEFO,
      unidadesDe: unidadesPorPresentacion,
      precioDe: precioPresentacion
    });
  }

  function inicializar() {
    if (estado) return estado;
    var guardado = leerGuardado();
    if (guardado && guardado.version === CONFIG.versionDatos && guardado.productos && guardado.lotes) {
      estado = guardado;
    } else {
      estado = crearEstadoInicial();
      guardar();
    }
    return estado;
  }

  function reiniciarDemo() {
    try {
      localStorage.removeItem(CLAVE);
    } catch (e) {
      /* nada que limpiar */
    }
    estado = crearEstadoInicial();
    guardar();
    notificar();
    return estado;
  }

  function suscribir(fn) {
    if (typeof fn !== 'function') return function () {};
    oyentes.push(fn);
    return function () {
      var i = oyentes.indexOf(fn);
      if (i >= 0) oyentes.splice(i, 1);
    };
  }

  function notificar() {
    oyentes.forEach(function (fn) {
      fn(estado);
    });
  }

  /* ------------------------------------------------------------------------
     Utilidades numéricas y de texto
     ------------------------------------------------------------------------ */

  function redondear(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function plural(unidad, cantidad) {
    if (cantidad === 1) return unidad;
    return PLURALES[unidad] || (unidad + 's');
  }

  function formatoNumero(n) {
    return CONFIG.moneda + ' ' + Number(n).toFixed(CONFIG.decimales);
  }

  function fallo(mensaje) {
    return { ok: false, error: mensaje };
  }

  function texto(valor) {
    return String(valor === null || valor === undefined ? '' : valor).trim();
  }

  /* Número desde un campo de formulario. Vacío = null; inválido = NaN. */
  function numeroDe(valor) {
    if (valor === null || valor === undefined) return null;
    if (typeof valor === 'string' && valor.trim() === '') return null;
    var n = Number(valor);
    return isFinite(n) ? n : NaN;
  }

  function fechaValida(iso) {
    var t = texto(iso);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t)) return false;
    var d = new Date(t + 'T00:00:00');
    if (isNaN(d.getTime())) return false;
    return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate()) === t;
  }

  function codigoEnUso(codigo, idExcluir) {
    var buscado = texto(codigo).toLowerCase();
    return estado.productos.some(function (p) {
      return p.id !== idExcluir && texto(p.codigo).toLowerCase() === buscado;
    });
  }

  function numeroLoteEnUso(productoId, numero, idExcluir) {
    var buscado = texto(numero).toLowerCase();
    return estado.lotes.some(function (l) {
      return l.productoId === productoId && l.id !== idExcluir &&
        texto(l.numeroLote).toLowerCase() === buscado;
    });
  }

  function generarNumeroLote() {
    var max = 2500;
    estado.lotes.forEach(function (l) {
      var m = /^L-(\d+)$/i.exec(texto(l.numeroLote));
      if (m) max = Math.max(max, Number(m[1]));
    });
    var numero;
    do {
      max += 1;
      numero = 'L-' + max;
    } while (estado.lotes.some(function (l) {
      return texto(l.numeroLote).toLowerCase() === numero.toLowerCase();
    }));
    return numero;
  }

  /* ------------------------------------------------------------------------
     Catálogo
     ------------------------------------------------------------------------ */

  function getEstado() {
    return inicializar();
  }

  function getAlmacenes() {
    inicializar();
    return estado.almacenes;
  }

  function getAlmacen(id) {
    inicializar();
    for (var i = 0; i < estado.almacenes.length; i++) {
      if (estado.almacenes[i].id === id) return estado.almacenes[i];
    }
    return null;
  }

  function getCategorias() {
    return DATA.categorias.slice();
  }

  function getProductos(opciones) {
    inicializar();
    var incluirInactivos = !!(opciones && opciones.incluirInactivos);
    return estado.productos.filter(function (p) {
      return incluirInactivos || p.activo;
    });
  }

  function getProducto(id) {
    inicializar();
    for (var i = 0; i < estado.productos.length; i++) {
      if (estado.productos[i].id === id) return estado.productos[i];
    }
    return null;
  }

  function getLote(id) {
    inicializar();
    for (var i = 0; i < estado.lotes.length; i++) {
      if (estado.lotes[i].id === id) return estado.lotes[i];
    }
    return null;
  }

  /* Lotes de un producto ordenados por vencimiento (el más próximo primero) */
  function getLotes(productoId) {
    inicializar();
    return estado.lotes
      .filter(function (l) { return l.productoId === productoId; })
      .sort(function (a, b) {
        if (a.fechaVencimiento !== b.fechaVencimiento) {
          return a.fechaVencimiento < b.fechaVencimiento ? -1 : 1;
        }
        return a.fechaIngreso < b.fechaIngreso ? -1 : a.fechaIngreso > b.fechaIngreso ? 1 : 0;
      });
  }

  function getLotesDisponibles(productoId) {
    return getLotes(productoId).filter(function (l) {
      return l.cantidadActual > 0 && !esVencido(l);
    });
  }

  /* ------------------------------------------------------------------------
     Stock (calculado desde los lotes, nunca guardado)
     ------------------------------------------------------------------------ */

  function stockUnidades(productoId) {
    return getLotesDisponibles(productoId).reduce(function (total, l) {
      return total + l.cantidadActual;
    }, 0);
  }

  /* Unidades atrapadas en lotes vencidos: no cuentan como stock vendible */
  function stockVencido(productoId) {
    inicializar();
    return estado.lotes.reduce(function (total, l) {
      if (l.productoId === productoId && l.cantidadActual > 0 && esVencido(l)) {
        return total + l.cantidadActual;
      }
      return total;
    }, 0);
  }

  function desgloseStock(productoId) {
    var producto = getProducto(productoId);
    var unidades = stockUnidades(productoId);
    var res = { unidades: unidades, cajas: 0, blisters: 0, sueltas: unidades };
    if (!producto) return res;

    if (producto.unidadesPorCaja) {
      res.cajas = Math.floor(res.sueltas / producto.unidadesPorCaja);
      res.sueltas = res.sueltas % producto.unidadesPorCaja;
    }
    if (producto.unidadesPorBlister) {
      res.blisters = Math.floor(res.sueltas / producto.unidadesPorBlister);
      res.sueltas = res.sueltas % producto.unidadesPorBlister;
    }
    return res;
  }

  /* "235 tabletas (2 cajas, 3 blísters, 5 sueltas)" */
  function textoStock(productoId) {
    var producto = getProducto(productoId);
    var d = desgloseStock(productoId);
    var unidad = producto ? producto.unidadMinima : 'unidad';
    var partes = [];

    if (d.cajas > 0) partes.push(d.cajas + (d.cajas === 1 ? ' caja' : ' cajas'));
    if (d.blisters > 0) partes.push(d.blisters + (d.blisters === 1 ? ' blíster' : ' blísters'));
    if (d.sueltas > 0) partes.push(d.sueltas + (d.sueltas === 1 ? ' suelta' : ' sueltas'));

    var detalle = partes.length ? ' (' + partes.join(', ') + ')' : '';
    return d.unidades + ' ' + plural(unidad, d.unidades) + detalle;
  }

  /* 'agotado' | 'bajo' | 'ok' | 'inactivo' */
  function estadoStock(productoId) {
    var producto = getProducto(productoId);
    if (!producto || !producto.activo) return 'inactivo';
    var unidades = stockUnidades(productoId);
    if (unidades === 0) return 'agotado';
    if (unidades <= producto.stockMinimo) return 'bajo';
    return 'ok';
  }

  /* ------------------------------------------------------------------------
     Presentaciones y conversiones
     ------------------------------------------------------------------------ */

  function unidadesPorPresentacion(producto, presentacion) {
    if (!producto) return null;
    if (presentacion === 'unidad') return 1;
    if (presentacion === 'blister') return producto.unidadesPorBlister || null;
    if (presentacion === 'caja') return producto.unidadesPorCaja || null;
    return null;
  }

  function precioPresentacion(producto, presentacion) {
    if (!producto || !producto.precios) return null;
    var precio = producto.precios[presentacion];
    return typeof precio === 'number' ? precio : null;
  }

  function presentaciones(producto) {
    return ['unidad', 'blister', 'caja']
      .filter(function (clave) {
        return unidadesPorPresentacion(producto, clave) !== null &&
          precioPresentacion(producto, clave) !== null;
      })
      .map(function (clave) {
        return {
          clave: clave,
          etiqueta: ETIQUETAS_PRESENTACION[clave],
          unidades: unidadesPorPresentacion(producto, clave),
          precio: precioPresentacion(producto, clave)
        };
      });
  }

  /* 2 blísters de 10 tabletas = 20 unidades mínimas */
  function aUnidades(producto, presentacion, cantidad) {
    var factor = unidadesPorPresentacion(producto, presentacion);
    if (!factor) return null;
    var n = Number(cantidad);
    if (!isFinite(n) || Math.floor(n) !== n || n <= 0) return null;
    return factor * n;
  }

  /* ------------------------------------------------------------------------
     FEFO · primero en vencer, primero en salir
     Recibe una lista de lotes (puede ser una copia de trabajo) y devuelve
     el reparto [{ loteId, cantidad }] o null si no alcanza el stock.
     Nunca usa lotes vencidos ni deja cantidades negativas.
     ------------------------------------------------------------------------ */

  function asignarLotesFEFO(lotes, productoId, cantidad) {
    var disponibles = lotes
      .filter(function (l) {
        return l.productoId === productoId && l.cantidadActual > 0 && !esVencido(l);
      })
      .sort(function (a, b) {
        if (a.fechaVencimiento !== b.fechaVencimiento) {
          return a.fechaVencimiento < b.fechaVencimiento ? -1 : 1;
        }
        return a.fechaIngreso < b.fechaIngreso ? -1 : a.fechaIngreso > b.fechaIngreso ? 1 : 0;
      });

    var restante = cantidad;
    var asignados = [];

    for (var i = 0; i < disponibles.length && restante > 0; i++) {
      var lote = disponibles[i];
      var usar = Math.min(lote.cantidadActual, restante);
      if (usar > 0) {
        asignados.push({ loteId: lote.id, cantidad: usar });
        restante -= usar;
      }
    }

    return restante === 0 ? asignados : null;
  }

  /* ------------------------------------------------------------------------
     Ventas
     ------------------------------------------------------------------------ */

  /* Valida y arma la venta sin tocar el stock. Lo usan tanto la vista para
     habilitar "Confirmar venta" como registrarVenta para ejecutar. */
  function prepararVenta(datos) {
    inicializar();
    datos = datos || {};
    var lineas = Array.isArray(datos.items) ? datos.items : [];
    if (!lineas.length) return fallo('Agrega al menos un medicamento a la venta.');

    var items = [];
    var requeridos = {};

    for (var i = 0; i < lineas.length; i++) {
      var linea = lineas[i] || {};
      var producto = getProducto(linea.productoId);
      if (!producto) return fallo('Uno de los medicamentos ya no existe.');
      if (!producto.activo) return fallo(producto.nombre + ' está desactivado y no se puede vender.');

      var cantidad = Number(linea.cantidad);
      if (!isFinite(cantidad) || Math.floor(cantidad) !== cantidad || cantidad <= 0) {
        return fallo('Las cantidades deben ser números enteros mayores a 0.');
      }

      var factor = unidadesPorPresentacion(producto, linea.presentacion);
      if (!factor) {
        return fallo('La presentación "' + linea.presentacion + '" no está disponible para ' + producto.nombre + '.');
      }

      var precio = precioPresentacion(producto, linea.presentacion);
      if (precio === null) {
        return fallo('No hay precio configurado para esa presentación de ' + producto.nombre + '.');
      }

      var unidades = factor * cantidad;
      requeridos[producto.id] = (requeridos[producto.id] || 0) + unidades;

      items.push({
        productoId: producto.id,
        nombre: producto.nombre,
        presentacion: linea.presentacion,
        cantidad: cantidad,
        unidadesTotales: unidades,
        precioUnitario: precio,
        subtotal: redondear(precio * cantidad),
        lotes: [],
        requiereReceta: !!producto.requiereReceta
      });
    }

    var requiereReceta = items.some(function (it) { return it.requiereReceta; });
    var subtotal = redondear(items.reduce(function (s, it) { return s + it.subtotal; }, 0));

    var descuentoCrudo = Number(datos.descuento || 0);
    var descuentoValido = isFinite(descuentoCrudo) && descuentoCrudo >= 0;
    var descuento = descuentoValido ? redondear(descuentoCrudo) : 0;
    var total = Math.max(0, redondear(subtotal - descuento));

    /* Fallo con resultado parcial: la vista muestra subtotal, descuento y
       total aunque la venta todavía no se pueda confirmar. */
    function parcial(mensaje) {
      return {
        ok: false,
        error: mensaje,
        items: items,
        requiereReceta: requiereReceta,
        subtotal: subtotal,
        descuento: descuento,
        total: total
      };
    }

    /* La validación de stock suma todas las líneas del mismo producto */
    var ids = Object.keys(requeridos);
    for (var j = 0; j < ids.length; j++) {
      var disponible = stockUnidades(ids[j]);
      if (requeridos[ids[j]] > disponible) {
        var prod = getProducto(ids[j]);
        return parcial(
          'Stock insuficiente de ' + prod.nombre + ': se requieren ' +
          requeridos[ids[j]] + ' ' + plural(prod.unidadMinima, requeridos[ids[j]]) +
          ' y hay ' + disponible + ' disponibles.'
        );
      }
    }

    var receta = datos.receta || {};
    if (requiereReceta && !receta.verificada) {
      return parcial('Marca "Receta verificada" para confirmar la venta.');
    }

    if (!descuentoValido) return parcial('El descuento no es válido.');
    if (descuento > subtotal) return parcial('El descuento no puede superar el subtotal.');

    var metodos = ['efectivo', 'QR', 'tarjeta'];
    var metodoPago = metodos.indexOf(datos.metodoPago) >= 0 ? datos.metodoPago : 'efectivo';
    var montoRecibido;
    if (metodoPago === 'efectivo') {
      montoRecibido = Number(datos.montoRecibido);
      if (!isFinite(montoRecibido) || montoRecibido < total) {
        return parcial('El monto recibido no alcanza para cubrir el total de ' + formatoNumero(total) + '.');
      }
      montoRecibido = redondear(montoRecibido);
    } else {
      montoRecibido = total;
    }
    var cambio = redondear(montoRecibido - total);

    return {
      ok: true,
      items: items,
      requiereReceta: requiereReceta,
      receta: {
        verificada: !!receta.verificada,
        referencia: String(receta.referencia || '').trim()
      },
      subtotal: subtotal,
      descuento: descuento,
      total: total,
      metodoPago: metodoPago,
      montoRecibido: montoRecibido,
      cambio: cambio,
      cliente: String(datos.cliente || '').trim(),
      usuario: datos.usuario || 'Sistema',
      fecha: datos.fecha || ahoraISO()
    };
  }

  function registrarVenta(datos) {
    var prep = prepararVenta(datos);
    if (!prep.ok) return prep;

    /* Se reparte sobre una copia de trabajo: si una línea falla, no se toca
       ningún lote real. */
    var trabajo = estado.lotes.map(function (l) {
      return {
        id: l.id,
        productoId: l.productoId,
        cantidadActual: l.cantidadActual,
        fechaVencimiento: l.fechaVencimiento,
        fechaIngreso: l.fechaIngreso
      };
    });
    var porId = {};
    trabajo.forEach(function (l) { porId[l.id] = l; });

    for (var i = 0; i < prep.items.length; i++) {
      var item = prep.items[i];
      var asignacion = asignarLotesFEFO(trabajo, item.productoId, item.unidadesTotales);
      if (!asignacion) {
        return fallo('Stock insuficiente de ' + item.nombre + ' al confirmar la venta.');
      }
      asignacion.forEach(function (a) {
        porId[a.loteId].cantidadActual -= a.cantidad;
      });
      item.lotes = asignacion;
    }

    /* Confirmar: numerar y aplicar */
    estado.contadores.venta += 1;
    estado.contadores.nota += 1;
    var numeroNota = 'NV-' + ('000000' + estado.contadores.nota).slice(-6);

    var venta = {
      id: 'venta-' + ('0000' + estado.contadores.venta).slice(-4),
      numeroNota: numeroNota,
      fecha: prep.fecha,
      usuario: prep.usuario,
      cliente: prep.cliente,
      items: prep.items.map(function (it) {
        return {
          productoId: it.productoId,
          nombre: it.nombre,
          presentacion: it.presentacion,
          cantidad: it.cantidad,
          unidadesTotales: it.unidadesTotales,
          precioUnitario: it.precioUnitario,
          subtotal: it.subtotal,
          lotes: it.lotes
        };
      }),
      receta: prep.receta,
      subtotal: prep.subtotal,
      descuento: prep.descuento,
      total: prep.total,
      metodoPago: prep.metodoPago,
      montoRecibido: prep.montoRecibido,
      cambio: prep.cambio,
      estado: 'completada'
    };

    venta.items.forEach(function (it) {
      it.lotes.forEach(function (a) {
        var lote = getLote(a.loteId);
        if (!lote) return;
        lote.cantidadActual -= a.cantidad;
        registrarMovimiento({
          fecha: venta.fecha,
          usuario: venta.usuario,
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

    estado.ventas.push(venta);
    guardar();
    notificar();
    return { ok: true, venta: venta };
  }

  /* Anular devuelve las unidades a los mismos lotes de donde salieron. */
  function anularVenta(ventaId, usuario) {
    inicializar();
    var venta = getVenta(ventaId);
    if (!venta) return fallo('No se encontró la venta.');
    if (venta.estado !== 'completada') return fallo('Esta venta ya fue anulada.');

    var usuarioFinal = usuario || 'Sistema';
    var fecha = ahoraISO();

    venta.items.forEach(function (item) {
      item.lotes.forEach(function (a) {
        var lote = getLote(a.loteId);
        if (lote) lote.cantidadActual += a.cantidad;
        registrarMovimiento({
          fecha: fecha,
          usuario: usuarioFinal,
          productoId: item.productoId,
          loteId: a.loteId,
          tipo: 'ingreso',
          motivo: 'anulación',
          cantidad: a.cantidad,
          referencia: venta.numeroNota,
          observacion: 'Devolución por anulación de venta'
        });
      });
    });

    venta.estado = 'anulada';
    venta.anuladaEn = fecha;
    venta.anuladaPor = usuarioFinal;

    guardar();
    notificar();
    return { ok: true, venta: venta };
  }

  function getVenta(id) {
    inicializar();
    for (var i = 0; i < estado.ventas.length; i++) {
      if (estado.ventas[i].id === id) return estado.ventas[i];
    }
    return null;
  }

  function getVentas(filtros) {
    inicializar();
    filtros = filtros || {};
    var texto = (filtros.texto || '').trim().toLowerCase();

    return estado.ventas
      .filter(function (v) {
        var dia = v.fecha.slice(0, 10);
        if (filtros.desde && dia < filtros.desde) return false;
        if (filtros.hasta && dia > filtros.hasta) return false;
        if (filtros.estado && v.estado !== filtros.estado) return false;
        if (filtros.usuario && v.usuario !== filtros.usuario) return false;
        if (texto) {
          var coincide = v.numeroNota.toLowerCase().indexOf(texto) >= 0 ||
            (v.cliente || '').toLowerCase().indexOf(texto) >= 0 ||
            (v.usuario || '').toLowerCase().indexOf(texto) >= 0;
          if (!coincide) return false;
        }
        return true;
      })
      .sort(function (a, b) {
        return a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0;
      });
  }

  /* ------------------------------------------------------------------------
     Movimientos
     ------------------------------------------------------------------------ */

  function registrarMovimiento(datos) {
    estado.contadores.movimiento += 1;
    var registro = {
      id: 'mov-' + ('0000' + estado.contadores.movimiento).slice(-4),
      fecha: datos.fecha || ahoraISO(),
      usuario: datos.usuario || 'Sistema',
      productoId: datos.productoId,
      loteId: datos.loteId,
      tipo: datos.tipo,
      motivo: datos.motivo,
      cantidad: datos.cantidad,
      referencia: datos.referencia || '',
      observacion: datos.observacion || ''
    };
    estado.movimientos.push(registro);
    return registro;
  }

  function getMovimientos(filtros) {
    inicializar();
    filtros = filtros || {};
    var texto = (filtros.texto || '').trim().toLowerCase();

    return estado.movimientos
      .filter(function (m) {
        var dia = m.fecha.slice(0, 10);
        if (filtros.tipo && m.tipo !== filtros.tipo) return false;
        if (filtros.motivo && m.motivo !== filtros.motivo) return false;
        if (filtros.productoId && m.productoId !== filtros.productoId) return false;
        if (filtros.loteId && m.loteId !== filtros.loteId) return false;
        if (filtros.usuario && m.usuario !== filtros.usuario) return false;
        if (filtros.desde && dia < filtros.desde) return false;
        if (filtros.hasta && dia > filtros.hasta) return false;
        if (texto) {
          var coincide = (m.referencia || '').toLowerCase().indexOf(texto) >= 0 ||
            (m.observacion || '').toLowerCase().indexOf(texto) >= 0;
          if (!coincide) return false;
        }
        return true;
      })
      .sort(function (a, b) {
        return a.fecha < b.fecha ? 1 : a.fecha > b.fecha ? -1 : 0;
      });
  }

  /* ------------------------------------------------------------------------
     Avisos e inventario
     ------------------------------------------------------------------------ */

  function getAvisos() {
    inicializar();
    var agotados = [];
    var stockBajo = [];

    estado.productos.forEach(function (p) {
      if (!p.activo) return;
      var unidades = stockUnidades(p.id);
      if (unidades === 0) agotados.push(p);
      else if (unidades <= p.stockMinimo) stockBajo.push(p);
    });

    stockBajo.sort(function (a, b) {
      return stockUnidades(a.id) - stockUnidades(b.id);
    });

    var porVencer = [];
    var vencidos = [];
    estado.lotes.forEach(function (l) {
      if (l.cantidadActual <= 0) return;
      var producto = getProducto(l.productoId);
      if (!producto || !producto.activo) return;
      var dias = diasHasta(l.fechaVencimiento);
      if (dias < 0) {
        vencidos.push({ lote: l, producto: producto, dias: dias });
      } else if (dias <= CONFIG.diasAvisoVencimiento) {
        porVencer.push({ lote: l, producto: producto, dias: dias });
      }
    });

    porVencer.sort(function (a, b) { return a.dias - b.dias; });
    vencidos.sort(function (a, b) { return a.dias - b.dias; });

    return {
      agotados: agotados,
      stockBajo: stockBajo,
      porVencer: porVencer,
      vencidos: vencidos
    };
  }

  function resumenInventario() {
    inicializar();
    return estado.almacenes.map(function (a) {
      var productos = estado.productos.filter(function (p) {
        return p.activo && p.almacenId === a.id;
      });
      var unidades = 0;
      var valor = 0;
      productos.forEach(function (p) {
        unidades += stockUnidades(p.id);
      });
      estado.lotes.forEach(function (l) {
        var producto = getProducto(l.productoId);
        if (!producto || !producto.activo || producto.almacenId !== a.id) return;
        if (l.cantidadActual > 0 && !esVencido(l)) {
          valor += l.cantidadActual * l.precioCompraUnitario;
        }
      });
      return {
        almacen: a,
        productos: productos.length,
        unidades: unidades,
        valor: redondear(valor)
      };
    });
  }

  function valorInventario() {
    return redondear(resumenInventario().reduce(function (s, r) { return s + r.valor; }, 0));
  }

  /* 'agotado' | 'vencido' | 'por-vencer' | 'vigente' */
  function estadoLote(lote) {
    if (!lote || lote.cantidadActual <= 0) return 'agotado';
    if (esVencido(lote)) return 'vencido';
    if (diasHasta(lote.fechaVencimiento) <= CONFIG.diasAvisoVencimiento) return 'por-vencer';
    return 'vigente';
  }

  /* ------------------------------------------------------------------------
     Gestión de medicamentos (solo roles autorizados desde la vista)
     ------------------------------------------------------------------------ */

  function validarDatosProducto(datos, idActual, esNuevo) {
    datos = datos || {};

    var nombre = texto(datos.nombre);
    if (!nombre) return fallo('El nombre del medicamento es obligatorio.');

    var categoria = texto(datos.categoria);
    if (DATA.categorias.indexOf(categoria) < 0) return fallo('Selecciona una categoría válida.');

    var forma = texto(datos.forma);
    if (FORMAS.indexOf(forma) < 0) return fallo('Selecciona una forma farmacéutica válida.');

    var almacenId = texto(datos.almacenId);
    if (!getAlmacen(almacenId)) return fallo('Selecciona una vitrina válida.');

    var unidadMinima = texto(datos.unidadMinima);
    if (UNIDADES_MINIMAS.indexOf(unidadMinima) < 0) return fallo('Selecciona una unidad mínima válida.');

    var codigo = texto(datos.codigo);
    if (!esNuevo && !codigo) return fallo('El código del medicamento es obligatorio.');
    if (codigo && codigoEnUso(codigo, idActual)) {
      return fallo('Ya existe un medicamento con el código ' + codigo + '.');
    }

    var preciosIn = datos.precios || {};
    var precioUnidad = numeroDe(preciosIn.unidad);
    if (precioUnidad === null || isNaN(precioUnidad) || precioUnidad <= 0) {
      return fallo('El precio por unidad debe ser un número mayor a 0.');
    }

    var upb = numeroDe(datos.unidadesPorBlister);
    var precioBlister = numeroDe(preciosIn.blister);
    if (upb === null && precioBlister !== null) {
      return fallo('Indica cuántas unidades trae el blíster o deja vacío su precio.');
    }
    if (upb !== null && precioBlister === null) {
      return fallo('Indica el precio por blíster o deja vacías sus unidades.');
    }
    if (upb !== null) {
      if (isNaN(upb) || Math.floor(upb) !== upb || upb < 2) {
        return fallo('Las unidades por blíster deben ser un número entero mayor o igual a 2.');
      }
      if (isNaN(precioBlister) || precioBlister <= 0) {
        return fallo('El precio por blíster debe ser un número mayor a 0.');
      }
    }

    var upc = numeroDe(datos.unidadesPorCaja);
    var precioCaja = numeroDe(preciosIn.caja);
    if (upc === null && precioCaja !== null) {
      return fallo('Indica cuántas unidades trae la caja o deja vacío su precio.');
    }
    if (upc !== null && precioCaja === null) {
      return fallo('Indica el precio por caja o deja vacías sus unidades.');
    }
    if (upc !== null) {
      if (isNaN(upc) || Math.floor(upc) !== upc || upc < 2) {
        return fallo('Las unidades por caja deben ser un número entero mayor o igual a 2.');
      }
      if (isNaN(precioCaja) || precioCaja <= 0) {
        return fallo('El precio por caja debe ser un número mayor a 0.');
      }
    }

    var stockMinimo = numeroDe(datos.stockMinimo);
    if (stockMinimo === null) return fallo('El stock mínimo es obligatorio.');
    if (isNaN(stockMinimo) || Math.floor(stockMinimo) !== stockMinimo || stockMinimo < 0) {
      return fallo('El stock mínimo debe ser un número entero mayor o igual a 0.');
    }

    var precios = { unidad: redondear(precioUnidad) };
    if (upb !== null) precios.blister = redondear(precioBlister);
    if (upc !== null) precios.caja = redondear(precioCaja);

    return {
      ok: true,
      datos: {
        nombre: nombre,
        codigo: codigo,
        descripcion: texto(datos.descripcion),
        categoria: categoria,
        forma: forma,
        concentracion: texto(datos.concentracion),
        laboratorio: texto(datos.laboratorio),
        almacenId: almacenId,
        unidadMinima: unidadMinima,
        unidadesPorBlister: upb,
        unidadesPorCaja: upc,
        precios: precios,
        stockMinimo: stockMinimo,
        requiereReceta: !!datos.requiereReceta
      }
    };
  }

  /* Si se empezó a llenar el primer lote: cantidad y vencimiento obligatorios */
  function validarPrimerLote(datos) {
    datos = datos || {};
    var numeroLote = texto(datos.numeroLote);
    var cantidad = numeroDe(datos.cantidad);
    var fechaVencimiento = texto(datos.fechaVencimiento);
    var precioCrudo = numeroDe(datos.precioCompraUnitario);

    var empezado = !!(numeroLote || fechaVencimiento || cantidad !== null || precioCrudo !== null);
    if (!empezado) return { ok: true, lote: null };

    if (cantidad === null) return fallo('Indica la cantidad del primer lote.');
    if (isNaN(cantidad) || Math.floor(cantidad) !== cantidad || cantidad <= 0) {
      return fallo('La cantidad del primer lote debe ser un número entero mayor a 0.');
    }
    if (!fechaVencimiento) return fallo('Indica la fecha de vencimiento del primer lote.');
    if (!fechaValida(fechaVencimiento)) return fallo('La fecha de vencimiento del primer lote no es válida.');
    if (fechaVencimiento < hoyISO()) {
      return fallo('La fecha de vencimiento del primer lote no puede ser anterior a hoy.');
    }
    var precioCompra = 0;
    if (precioCrudo !== null) {
      if (isNaN(precioCrudo) || precioCrudo < 0) {
        return fallo('El precio de compra del primer lote debe ser un número mayor o igual a 0.');
      }
      precioCompra = redondear(precioCrudo);
    }

    return {
      ok: true,
      lote: {
        numeroLote: numeroLote,
        cantidad: cantidad,
        fechaVencimiento: fechaVencimiento,
        precioCompraUnitario: precioCompra
      }
    };
  }

  function crearProducto(datos, usuario) {
    inicializar();
    var val = validarDatosProducto(datos, null, true);
    if (!val.ok) return val;

    var primer = validarPrimerLote(datos.primerLote);
    if (!primer.ok) return primer;

    var usuarioFinal = texto(usuario) || 'Sistema';
    estado.contadores.producto += 1;
    var numero = estado.contadores.producto;

    var codigo = val.datos.codigo;
    if (!codigo) {
      var intento = numero;
      do {
        codigo = 'MED-' + ('0000' + intento).slice(-4);
        intento += 1;
      } while (codigoEnUso(codigo, null));
    }

    var producto = {
      id: 'prod-' + ('000' + numero).slice(-3),
      codigo: codigo,
      nombre: val.datos.nombre,
      descripcion: val.datos.descripcion,
      categoria: val.datos.categoria,
      forma: val.datos.forma,
      concentracion: val.datos.concentracion,
      laboratorio: val.datos.laboratorio,
      almacenId: val.datos.almacenId,
      unidadMinima: val.datos.unidadMinima,
      unidadesPorBlister: val.datos.unidadesPorBlister,
      unidadesPorCaja: val.datos.unidadesPorCaja,
      precios: val.datos.precios,
      stockMinimo: val.datos.stockMinimo,
      requiereReceta: val.datos.requiereReceta,
      activo: true
    };
    estado.productos.push(producto);

    var loteCreado = null;
    if (primer.lote) {
      estado.contadores.lote += 1;
      var numeroLote = primer.lote.numeroLote || generarNumeroLote();
      loteCreado = {
        id: 'lote-' + ('000' + estado.contadores.lote).slice(-3),
        productoId: producto.id,
        numeroLote: numeroLote,
        fechaIngreso: hoyISO(),
        fechaVencimiento: primer.lote.fechaVencimiento,
        cantidadInicial: primer.lote.cantidad,
        cantidadActual: primer.lote.cantidad,
        precioCompraUnitario: primer.lote.precioCompraUnitario
      };
      estado.lotes.push(loteCreado);
      registrarMovimiento({
        fecha: ahoraISO(),
        usuario: usuarioFinal,
        productoId: producto.id,
        loteId: loteCreado.id,
        tipo: 'ingreso',
        motivo: 'compra',
        cantidad: primer.lote.cantidad,
        referencia: 'Registro inicial',
        observacion: 'Primer lote al registrar el medicamento'
      });
    }

    guardar();
    notificar();
    return { ok: true, producto: producto, lote: loteCreado };
  }

  function editarProducto(id, datos) {
    inicializar();
    var producto = getProducto(id);
    if (!producto) return fallo('No se encontró el medicamento.');

    var val = validarDatosProducto(datos, id, false);
    if (!val.ok) return val;

    producto.codigo = val.datos.codigo;
    producto.nombre = val.datos.nombre;
    producto.descripcion = val.datos.descripcion;
    producto.categoria = val.datos.categoria;
    producto.forma = val.datos.forma;
    producto.concentracion = val.datos.concentracion;
    producto.laboratorio = val.datos.laboratorio;
    producto.almacenId = val.datos.almacenId;
    producto.unidadMinima = val.datos.unidadMinima;
    producto.unidadesPorBlister = val.datos.unidadesPorBlister;
    producto.unidadesPorCaja = val.datos.unidadesPorCaja;
    producto.precios = val.datos.precios;
    producto.stockMinimo = val.datos.stockMinimo;
    producto.requiereReceta = val.datos.requiereReceta;

    guardar();
    notificar();
    return { ok: true, producto: producto };
  }

  function cambiarActivoProducto(id, activo) {
    inicializar();
    var producto = getProducto(id);
    if (!producto) return fallo('No se encontró el medicamento.');
    producto.activo = !!activo;
    guardar();
    notificar();
    return { ok: true, producto: producto };
  }

  /* ------------------------------------------------------------------------
     Vitrinas (almacenes)
     ------------------------------------------------------------------------ */

  function nombreAlmacenEnUso(nombre, idExcluir) {
    var buscado = texto(nombre).toLowerCase();
    return estado.almacenes.some(function (a) {
      return a.id !== idExcluir && texto(a.nombre).toLowerCase() === buscado;
    });
  }

  function crearAlmacen(datos) {
    inicializar();
    datos = datos || {};
    var nombre = texto(datos.nombre);
    if (!nombre) return fallo('El nombre de la vitrina es obligatorio.');
    if (nombreAlmacenEnUso(nombre, null)) return fallo('Ya existe una vitrina con ese nombre.');

    var max = 0;
    estado.almacenes.forEach(function (a) {
      var m = /^alm-(\d+)$/.exec(a.id);
      if (m) max = Math.max(max, Number(m[1]));
    });

    var almacen = {
      id: 'alm-' + (max + 1),
      nombre: nombre,
      descripcion: texto(datos.descripcion)
    };
    estado.almacenes.push(almacen);
    guardar();
    notificar();
    return { ok: true, almacen: almacen };
  }

  function editarAlmacen(id, datos) {
    inicializar();
    var almacen = getAlmacen(id);
    if (!almacen) return fallo('No se encontró la vitrina.');
    datos = datos || {};
    var nombre = texto(datos.nombre);
    if (!nombre) return fallo('El nombre de la vitrina es obligatorio.');
    if (nombreAlmacenEnUso(nombre, id)) return fallo('Ya existe una vitrina con ese nombre.');
    almacen.nombre = nombre;
    almacen.descripcion = texto(datos.descripcion);
    guardar();
    notificar();
    return { ok: true, almacen: almacen };
  }

  /* ------------------------------------------------------------------------
     Ingresos y egresos manuales
     ------------------------------------------------------------------------ */

  function registrarIngreso(datos) {
    inicializar();
    datos = datos || {};

    var producto = getProducto(datos.productoId);
    if (!producto) return fallo('Selecciona un medicamento válido.');
    if (!producto.activo) return fallo(producto.nombre + ' está desactivado. Reactívalo para registrar movimientos.');

    var presentacion = texto(datos.presentacion) || 'unidad';
    var factor = unidadesPorPresentacion(producto, presentacion);
    if (!factor) return fallo('La presentación seleccionada no está disponible para ' + producto.nombre + '.');

    var cantidad = numeroDe(datos.cantidad);
    if (cantidad === null || isNaN(cantidad) || Math.floor(cantidad) !== cantidad || cantidad <= 0) {
      return fallo('La cantidad debe ser un número entero mayor a 0.');
    }
    var unidades = factor * cantidad;

    var precioCrudo = numeroDe(datos.precioCompraUnitario);
    if (precioCrudo !== null && (isNaN(precioCrudo) || precioCrudo < 0)) {
      return fallo('El precio de compra debe ser un número mayor o igual a 0.');
    }
    var precioCompra = precioCrudo === null ? null : redondear(precioCrudo);
    var referencia = texto(datos.referencia);
    var usuarioFinal = texto(datos.usuario) || 'Sistema';
    var lote;
    var observacion;

    if (!datos.loteId) {
      var fecha = texto(datos.fechaVencimiento);
      if (!fecha) return fallo('Indica la fecha de vencimiento del lote.');
      if (!fechaValida(fecha)) return fallo('La fecha de vencimiento no es válida.');
      if (fecha < hoyISO()) return fallo('La fecha de vencimiento no puede ser anterior a hoy.');

      var numero = texto(datos.numeroLote);
      if (numero && numeroLoteEnUso(producto.id, numero, null)) {
        return fallo('El medicamento ya tiene un lote con el número ' + numero + '.');
      }
      if (!numero) numero = generarNumeroLote();

      estado.contadores.lote += 1;
      lote = {
        id: 'lote-' + ('000' + estado.contadores.lote).slice(-3),
        productoId: producto.id,
        numeroLote: numero,
        fechaIngreso: hoyISO(),
        fechaVencimiento: fecha,
        cantidadInicial: unidades,
        cantidadActual: unidades,
        precioCompraUnitario: precioCompra === null ? 0 : precioCompra
      };
      estado.lotes.push(lote);
      observacion = 'Ingreso de lote nuevo';
    } else {
      lote = getLote(datos.loteId);
      if (!lote || lote.productoId !== producto.id) return fallo('Selecciona un lote válido del medicamento.');
      if (esVencido(lote)) return fallo('El lote ' + lote.numeroLote + ' está vencido; no se le puede ingresar stock.');
      lote.cantidadActual += unidades;
      lote.cantidadInicial += unidades;
      if (precioCompra !== null) lote.precioCompraUnitario = precioCompra;
      observacion = 'Ingreso a lote existente';
    }

    registrarMovimiento({
      fecha: ahoraISO(),
      usuario: usuarioFinal,
      productoId: producto.id,
      loteId: lote.id,
      tipo: 'ingreso',
      motivo: 'compra',
      cantidad: unidades,
      referencia: referencia,
      observacion: observacion
    });

    guardar();
    notificar();
    return { ok: true, producto: producto, lote: lote, unidades: unidades, presentacion: presentacion };
  }

  function registrarEgreso(datos) {
    inicializar();
    datos = datos || {};

    var producto = getProducto(datos.productoId);
    if (!producto) return fallo('Selecciona un medicamento válido.');
    if (!producto.activo) return fallo(producto.nombre + ' está desactivado. Reactívalo para registrar movimientos.');

    var lote = getLote(datos.loteId);
    if (!lote || lote.productoId !== producto.id) return fallo('Selecciona un lote válido del medicamento.');

    var cantidad = numeroDe(datos.cantidad);
    if (cantidad === null || isNaN(cantidad) || Math.floor(cantidad) !== cantidad || cantidad <= 0) {
      return fallo('La cantidad debe ser un número entero mayor a 0.');
    }
    if (cantidad > lote.cantidadActual) {
      return fallo('La cantidad supera el stock del lote ' + lote.numeroLote + ' (' +
        lote.cantidadActual + ' ' + plural(producto.unidadMinima, lote.cantidadActual) + ').');
    }

    var motivo = texto(datos.motivo);
    if (MOTIVOS_EGRESO.indexOf(motivo) < 0) return fallo('Selecciona un motivo de egreso válido.');

    var observacion = texto(datos.observacion);
    var usuarioFinal = texto(datos.usuario) || 'Sistema';

    lote.cantidadActual -= cantidad;
    registrarMovimiento({
      fecha: ahoraISO(),
      usuario: usuarioFinal,
      productoId: producto.id,
      loteId: lote.id,
      tipo: 'egreso',
      motivo: motivo,
      cantidad: cantidad,
      referencia: '',
      observacion: observacion
    });

    guardar();
    notificar();
    return { ok: true, producto: producto, lote: lote, unidades: cantidad };
  }

  /* ------------------------------------------------------------------------
     API pública
     ------------------------------------------------------------------------ */

  return {
    /* ciclo de vida */
    inicializar: inicializar,
    reiniciarDemo: reiniciarDemo,
    suscribir: suscribir,
    /* fechas */
    hoyISO: hoyISO,
    ahoraISO: ahoraISO,
    diasHasta: diasHasta,
    esVencido: esVencido,
    /* catálogo */
    getEstado: getEstado,
    getAlmacenes: getAlmacenes,
    getAlmacen: getAlmacen,
    getCategorias: getCategorias,
    getProductos: getProductos,
    getProducto: getProducto,
    getLotes: getLotes,
    getLotesDisponibles: getLotesDisponibles,
    getLote: getLote,
    /* gestión de catálogo, vitrinas, ingresos y egresos */
    plural: plural,
    crearProducto: crearProducto,
    editarProducto: editarProducto,
    cambiarActivoProducto: cambiarActivoProducto,
    crearAlmacen: crearAlmacen,
    editarAlmacen: editarAlmacen,
    registrarIngreso: registrarIngreso,
    registrarEgreso: registrarEgreso,
    estadoLote: estadoLote,
    /* stock y presentaciones */
    stockUnidades: stockUnidades,
    stockVencido: stockVencido,
    desgloseStock: desgloseStock,
    textoStock: textoStock,
    estadoStock: estadoStock,
    unidadesPorPresentacion: unidadesPorPresentacion,
    precioPresentacion: precioPresentacion,
    presentaciones: presentaciones,
    aUnidades: aUnidades,
    /* FEFO */
    asignarLotesFEFO: asignarLotesFEFO,
    /* ventas */
    prepararVenta: prepararVenta,
    registrarVenta: registrarVenta,
    anularVenta: anularVenta,
    getVenta: getVenta,
    getVentas: getVentas,
    /* movimientos */
    getMovimientos: getMovimientos,
    /* avisos e inventario */
    getAvisos: getAvisos,
    resumenInventario: resumenInventario,
    valorInventario: valorInventario
  };
})();
