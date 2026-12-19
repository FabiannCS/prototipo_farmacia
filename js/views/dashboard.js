/* ==========================================================================
   Vista · Dashboard
   - Administrador: indicadores del día, ventas de los últimos 7 días, Top 5
     de productos, inventario por vitrina y avisos.
   - Vendedor: indicadores de sus ventas del día, lista de esas ventas y avisos.
   Los cálculos se apoyan en Store; aquí solo se agregan para pintar.
   ========================================================================== */

(function () {
  'use strict';

  var DIAS_CORTOS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  var DIAS_LARGOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  var PAGOS = { efectivo: 'Efectivo', QR: 'QR', tarjeta: 'Tarjeta' };

  var TIPOS_AVISO = ['agotados', 'stockBajo', 'porVencer', 'vencidos'];
  var ETIQUETAS_AVISO = {
    agotados: 'Agotados',
    stockBajo: 'Stock bajo',
    porVencer: 'Por vencer',
    vencidos: 'Vencidos'
  };
  var VACIO_AVISO = {
    agotados: 'No hay productos agotados.',
    stockBajo: 'No hay productos con stock bajo.',
    porVencer: 'No hay lotes por vencer en los próximos ' + CONFIG.diasAvisoVencimiento + ' días.',
    vencidos: 'No hay lotes vencidos.'
  };

  var SVG = {
    restablecer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4v5h5"/><path d="M5.2 15.2A7.5 7.5 0 1 0 6.6 7.6L4 9.5"/></svg>'
  };

  function sinMovimiento() {
    return typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function textoKpi(valor, formato) {
    return formato === 'bs' ? UI.bs(valor) : String(Math.round(valor));
  }

  function redondear(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function dos(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function fechaLocalISO(d) {
    return d.getFullYear() + '-' + dos(d.getMonth() + 1) + '-' + dos(d.getDate());
  }

  /* Fecha YYYY-MM-DD como objeto local, sin desfase de zona horaria */
  function parsearFecha(iso) {
    var p = String(iso).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }

  function sumarDias(iso, dias) {
    var d = parsearFecha(iso);
    d.setDate(d.getDate() + dias);
    return fechaLocalISO(d);
  }

  function capitalizar(texto) {
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }

  function nombreHtml(producto, respaldo) {
    if (!producto) return UI.esc(respaldo || '');
    return UI.esc(producto.nombre) +
      (producto.concentracion
        ? ' <span class="celda-nombre__conc">' + UI.esc(producto.concentracion) + '</span>'
        : '');
  }

  function textoUnidades(producto, unidades) {
    var unidad = producto && producto.unidadMinima ? producto.unidadMinima : 'unidad';
    return unidades + ' ' + Store.plural(unidad, unidades);
  }

  function nombreAlmacen(producto) {
    if (!producto || !producto.almacenId) return '';
    var almacen = Store.getAlmacen(producto.almacenId);
    return almacen ? almacen.nombre : '';
  }

  /* ------------------------------------------------------------------------
     Cálculo de indicadores, serie, ranking, inventario y avisos
     ------------------------------------------------------------------------ */

  function calcular(esCompleto, sesion) {
    var hoy = Store.hoyISO();
    var usuario = sesion && sesion.nombre ? sesion.nombre : '';
    var ventas = Store.getVentas({});

    var ventasHoy = ventas.filter(function (v) {
      return v.fecha.slice(0, 10) === hoy;
    });
    if (!esCompleto) {
      ventasHoy = ventasHoy.filter(function (v) {
        return v.usuario === usuario;
      });
    }

    var completadasHoy = ventasHoy.filter(function (v) {
      return v.estado === 'completada';
    });
    var totalHoy = redondear(completadasHoy.reduce(function (suma, v) {
      return suma + (Number(v.total) || 0);
    }, 0));

    /* Serie de los últimos 7 días (solo administrador) */
    var serie = [];
    var porFecha = {};
    for (var i = 6; i >= 0; i--) {
      var fecha = sumarDias(hoy, -i);
      var dia = { fecha: fecha, total: 0, ventas: 0 };
      serie.push(dia);
      porFecha[fecha] = dia;
    }

    var ranking = {};

    if (esCompleto) {
      ventas.forEach(function (v) {
        if (v.estado !== 'completada') return;

        var diaVenta = porFecha[v.fecha.slice(0, 10)];
        if (diaVenta) {
          diaVenta.total += Number(v.total) || 0;
          diaVenta.ventas += 1;
        }

        (v.items || []).forEach(function (item) {
          var clave = item.productoId || item.nombre;
          if (!clave) return;
          var acumulado = ranking[clave];
          if (!acumulado) {
            acumulado = ranking[clave] = {
              productoId: item.productoId,
              nombre: item.nombre,
              unidades: 0,
              importe: 0
            };
          }
          var unidades = Number(item.unidadesTotales) || 0;
          var importe = Number(item.subtotal);
          if (!isFinite(importe)) {
            importe = (Number(item.precioUnitario) || 0) * (Number(item.cantidad) || 0);
          }
          acumulado.unidades += unidades;
          acumulado.importe += importe;
        });
      });

      serie.forEach(function (d) {
        d.total = redondear(d.total);
      });
    }

    var top = Object.keys(ranking).map(function (clave) {
      return ranking[clave];
    }).sort(function (a, b) {
      if (b.unidades !== a.unidades) return b.unidades - a.unidades;
      if (b.importe !== a.importe) return b.importe - a.importe;
      return String(a.nombre).localeCompare(String(b.nombre), 'es');
    }).slice(0, 5).map(function (fila) {
      var producto = fila.productoId ? Store.getProducto(fila.productoId) : null;
      return {
        producto: producto,
        nombre: fila.nombre,
        unidades: fila.unidades,
        importe: redondear(fila.importe)
      };
    });

    var maxSerie = serie.reduce(function (mayor, d) {
      return d.total > mayor ? d.total : mayor;
    }, 0);

    var totalSerie = redondear(serie.reduce(function (suma, d) {
      return suma + d.total;
    }, 0));

    var inventario = Store.resumenInventario();
    var totalProductos = 0;
    var totalUnidades = 0;
    inventario.forEach(function (r) {
      totalProductos += r.productos;
      totalUnidades += r.unidades;
    });

    return {
      hoy: hoy,
      totalHoy: totalHoy,
      numeroVentasHoy: completadasHoy.length,
      ventasHoy: ventasHoy,
      serie: serie,
      maxSerie: maxSerie,
      totalSerie: totalSerie,
      top: top,
      inventario: inventario,
      inventarioProductos: totalProductos,
      inventarioUnidades: totalUnidades,
      valorInventario: Store.valorInventario(),
      avisos: Store.getAvisos()
    };
  }

  /* ------------------------------------------------------------------------
     Indicadores
     ------------------------------------------------------------------------ */

  function indicador(etiqueta, clave, valor, formato, nota, tono, animar) {
    var inicial = animar ? textoKpi(0, formato) : textoKpi(valor, formato);
    return '<div class="dash-tira__item">' +
      '<dt class="dash-tira__etiqueta">' + UI.esc(etiqueta) + '</dt>' +
      '<dd>' +
        '<span class="dash-tira__valor' + (tono ? ' dash-tira__valor--' + tono : '') + '" data-kpi="' + clave +
          '" data-valor="' + UI.esc(String(valor)) + '" data-formato="' + UI.esc(formato) + '">' + UI.esc(inicial) + '</span>' +
        '<span class="dash-tira__nota">' + UI.esc(nota) + '</span>' +
      '</dd>' +
    '</div>';
  }

  function animarIndicadores(contenedor) {
    if (sinMovimiento()) return;
    var nodos = contenedor.querySelectorAll('[data-kpi][data-valor]');
    Array.prototype.forEach.call(nodos, function (el) {
      var destino = Number(el.getAttribute('data-valor')) || 0;
      var formato = el.getAttribute('data-formato');
      var duracion = 420;
      var inicio = null;

      function paso(ts) {
        if (!el.isConnected) return;
        if (inicio === null) inicio = ts;
        var t = Math.min(1, (ts - inicio) / duracion);
        var suave = 1 - Math.pow(1 - t, 3);
        el.textContent = textoKpi(destino * suave, formato);
        if (t < 1) requestAnimationFrame(paso);
        else el.textContent = textoKpi(destino, formato);
      }

      requestAnimationFrame(paso);
    });
  }

  function renderIndicadores(datos, esCompleto) {
    var avisos = datos.avisos;
    var animar = !sinMovimiento();
    var notaStockBajo = avisos.agotados.length
      ? 'Y ' + avisos.agotados.length + ' ' + (avisos.agotados.length === 1 ? 'agotado' : 'agotados')
      : 'Sin agotados';
    var notaPorVencer = 'Hasta ' + CONFIG.diasAvisoVencimiento + ' días';

    return '<section class="dash-tira" aria-label="Indicadores de hoy">' +
      '<dl class="dash-tira__rejilla">' +
        indicador(
          esCompleto ? 'Ventas de hoy' : 'Tus ventas de hoy',
          'ventas-hoy',
          datos.totalHoy,
          'bs',
          'Solo ventas completadas',
          '',
          animar
        ) +
        indicador(
          esCompleto ? 'Número de ventas' : 'Tus ventas completadas',
          'num-ventas',
          datos.numeroVentasHoy,
          'entero',
          esCompleto ? 'Completadas hoy' : 'Hoy',
          '',
          animar
        ) +
        indicador(
          'Productos con stock bajo',
          'stock-bajo',
          avisos.stockBajo.length,
          'entero',
          notaStockBajo,
          avisos.stockBajo.length ? 'aviso' : '',
          animar
        ) +
        indicador(
          'Lotes por vencer',
          'por-vencer',
          avisos.porVencer.length,
          'entero',
          notaPorVencer,
          avisos.porVencer.length ? 'aviso' : '',
          animar
        ) +
      '</dl>' +
    '</section>';
  }

  /* ------------------------------------------------------------------------
     Gráfico de ventas de los últimos 7 días
     ------------------------------------------------------------------------ */

  function renderGrafico(datos) {
    var filas = datos.serie.map(function (d) {
      var f = parsearFecha(d.fecha);
      var esHoy = d.fecha === datos.hoy;
      var etiqueta = esHoy ? 'Hoy' : DIAS_CORTOS[f.getDay()] + ' ' + f.getDate();
      var titulo = capitalizar(DIAS_LARGOS[f.getDay()]) + ' ' + UI.fechaCorta(d.fecha);
      var pct = 0;
      if (d.total > 0 && datos.maxSerie > 0) {
        pct = Math.max(3, Math.round((d.total / datos.maxSerie) * 100));
      }
      return '<li class="dash-barras__fila' + (esHoy ? ' dash-barras__fila--hoy' : '') + '"' + (esHoy ? ' aria-current="date"' : '') + '>' +
        '<span class="dash-barras__dia" title="' + UI.esc(titulo) + '">' + UI.esc(etiqueta) + '</span>' +
        '<span class="dash-barras__pista" aria-hidden="true">' +
          '<span class="dash-barras__barra" style="width:' + pct + '%"></span>' +
        '</span>' +
        '<span class="dash-barras__valor' + (d.total === 0 ? ' dash-barras__valor--cero' : '') + '">' + UI.bs(d.total) + '</span>' +
      '</li>';
    }).join('');

    return '<section class="card dash-card dash-card--grafico" aria-labelledby="dash-titulo-grafico">' +
      '<div class="card__head dash-card__cab">' +
        '<div>' +
          '<h2 id="dash-titulo-grafico">Ventas de los últimos 7 días</h2>' +
          '<p>Importe diario de ventas completadas</p>' +
        '</div>' +
        '<span class="dash-card__meta">Total <strong>' + UI.bs(datos.totalSerie) + '</strong></span>' +
      '</div>' +
      '<div class="card__body">' +
        '<ol class="dash-barras">' + filas + '</ol>' +
      '</div>' +
    '</section>';
  }

  /* ------------------------------------------------------------------------
     Top 5 de productos más vendidos
     ------------------------------------------------------------------------ */

  function renderTop(datos) {
    var filas;
    if (!datos.top.length) {
      filas = '<p class="dash-vacio">Todavía no hay ventas completadas para calcular el ranking.</p>';
    } else {
      filas = '<ol class="dash-top">' + datos.top.map(function (fila, i) {
        var almacen = nombreAlmacen(fila.producto);
        return '<li class="dash-top__fila">' +
          '<span class="dash-top__puesto"><span class="sr-only">Puesto </span>' + (i + 1) + '</span>' +
          '<div class="dash-top__info">' +
            '<strong>' + nombreHtml(fila.producto, fila.nombre) + '</strong>' +
            (almacen ? '<span class="celda-sub">' + UI.esc(almacen) + '</span>' : '') +
          '</div>' +
          '<div class="dash-top__cifras">' +
            '<strong>' + UI.esc(textoUnidades(fila.producto, fila.unidades)) + '</strong>' +
            '<span>' + UI.bs(fila.importe) + '</span>' +
          '</div>' +
        '</li>';
      }).join('') + '</ol>';
    }

    return '<section class="card dash-card" aria-labelledby="dash-titulo-top">' +
      '<div class="card__head dash-card__cab">' +
        '<div>' +
          '<h2 id="dash-titulo-top">Productos más vendidos</h2>' +
          '<p>Top 5 por unidades vendidas · sin ventas anuladas</p>' +
        '</div>' +
      '</div>' +
      '<div class="card__body">' + filas + '</div>' +
    '</section>';
  }

  /* ------------------------------------------------------------------------
     Inventario por vitrina
     ------------------------------------------------------------------------ */

  function renderInventario(datos) {
    var filas = datos.inventario.map(function (r) {
      var descripcion = r.almacen.descripcion
        ? '<span class="celda-sub">' + UI.esc(r.almacen.descripcion) + '</span>'
        : '';
      return '<tr>' +
        '<td>' +
          '<span class="dash-tabla__vitrina">' +
            '<strong>' + UI.esc(r.almacen.nombre) + '</strong>' +
            descripcion +
          '</span>' +
        '</td>' +
        '<td class="num">' + r.productos + '</td>' +
        '<td class="num">' + r.unidades + '</td>' +
        '<td class="num">' + UI.bs(r.valor) + '</td>' +
      '</tr>';
    }).join('');

    return '<section class="card dash-card" aria-labelledby="dash-titulo-inventario">' +
      '<div class="card__head">' +
        '<h2 id="dash-titulo-inventario">Inventario por vitrina</h2>' +
        '<p>Productos activos, unidades disponibles y valor a precio de compra</p>' +
      '</div>' +
      '<div class="dash-tabla-envoltura">' +
        '<table class="tabla dash-tabla">' +
          '<thead>' +
            '<tr>' +
              '<th scope="col">Vitrina</th>' +
              '<th scope="col" class="num">Productos</th>' +
              '<th scope="col" class="num">Unidades</th>' +
              '<th scope="col" class="num">Valor</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>' + filas + '</tbody>' +
          '<tfoot>' +
            '<tr>' +
              '<th scope="row">Total</th>' +
              '<td class="num">' + datos.inventarioProductos + '</td>' +
              '<td class="num">' + datos.inventarioUnidades + '</td>' +
              '<td class="num">' + UI.bs(datos.valorInventario) + '</td>' +
            '</tr>' +
          '</tfoot>' +
        '</table>' +
      '</div>' +
    '</section>';
  }

  /* ------------------------------------------------------------------------
     Avisos con pestañas
     ------------------------------------------------------------------------ */

  function itemAviso(nombreHtmlProducto, sub, badge, claseBadge) {
    return '<li class="aviso-item">' +
      '<div class="aviso-item__info">' +
        '<strong class="aviso-item__nombre">' + nombreHtmlProducto + '</strong>' +
        '<span class="aviso-item__sub">' + UI.esc(sub) + '</span>' +
      '</div>' +
      '<span class="badge ' + claseBadge + '">' + UI.esc(badge) + '</span>' +
    '</li>';
  }

  function listaAvisos(tipo, avisos) {
    if (!avisos[tipo].length) {
      return '<p class="dash-vacio">' + UI.esc(VACIO_AVISO[tipo]) + '</p>';
    }

    var filas = avisos[tipo].map(function (registro) {
      if (tipo === 'agotados') {
        var p = registro;
        var almacen = nombreAlmacen(p);
        var minimo = p.stockMinimo + ' ' + Store.plural(p.unidadMinima, p.stockMinimo);
        var sub = (almacen ? almacen + ' · ' : '') + 'Stock mínimo ' + minimo;
        return itemAviso(nombreHtml(p), sub, 'Agotado', 'badge--peligro');
      }

      if (tipo === 'stockBajo') {
        var prod = registro;
        var almacenBajo = nombreAlmacen(prod);
        var disponibles = Store.stockUnidades(prod.id);
        var minimoBajo = prod.stockMinimo + ' ' + Store.plural(prod.unidadMinima, prod.stockMinimo);
        var subBajo = textoUnidades(prod, disponibles) + (disponibles === 1 ? ' disponible' : ' disponibles') +
          ' · mínimo ' + minimoBajo +
          (almacenBajo ? ' · ' + almacenBajo : '');
        return itemAviso(nombreHtml(prod), subBajo, 'Stock bajo', 'badge--aviso');
      }

      var porVencer = tipo === 'porVencer';
      var lote = registro.lote;
      var producto = registro.producto;
      var dias = registro.dias;
      var subLote = 'Lote ' + lote.numeroLote + ' · ' +
        (porVencer ? 'vence ' : 'venció ') + UI.fechaCorta(lote.fechaVencimiento);

      if (porVencer) {
        var textoDias = dias === 0
          ? 'Vence hoy'
          : dias + ' ' + (dias === 1 ? 'día' : 'días');
        return itemAviso(nombreHtml(producto), subLote, textoDias, 'badge--aviso');
      }

      var pasados = Math.abs(dias);
      return itemAviso(
        nombreHtml(producto),
        subLote,
        'Hace ' + pasados + ' ' + (pasados === 1 ? 'día' : 'días'),
        'badge--peligro'
      );
    }).join('');

    return '<ul class="dash-avisos__lista">' + filas + '</ul>';
  }

  function renderAvisos(avisos) {
    var inicial = 'agotados';
    for (var i = 0; i < TIPOS_AVISO.length; i++) {
      if (avisos[TIPOS_AVISO[i]].length) {
        inicial = TIPOS_AVISO[i];
        break;
      }
    }

    var tabs = TIPOS_AVISO.map(function (tipo) {
      var activo = tipo === inicial;
      var n = avisos[tipo].length;
      return '<button type="button" class="dash-tab" role="tab" id="dash-tab-' + tipo + '"' +
        ' aria-selected="' + (activo ? 'true' : 'false') + '"' +
        ' aria-controls="dash-panel-' + tipo + '"' +
        ' tabindex="' + (activo ? '0' : '-1') + '"' +
        ' data-aviso-tab="' + tipo + '">' +
        '<span>' + UI.esc(ETIQUETAS_AVISO[tipo]) + '</span>' +
        '<span class="dash-tab__cuenta">' + n + '</span>' +
      '</button>';
    }).join('');

    var paneles = TIPOS_AVISO.map(function (tipo) {
      var activo = tipo === inicial;
      return '<div class="dash-panel" id="dash-panel-' + tipo + '" role="tabpanel"' +
        ' aria-labelledby="dash-tab-' + tipo + '" tabindex="0"' +
        ' data-aviso-panel="' + tipo + '"' + (activo ? '' : ' hidden') + '>' +
        listaAvisos(tipo, avisos) +
      '</div>';
    }).join('');

    return '<section class="card dash-card" aria-labelledby="dash-titulo-avisos">' +
      '<div class="card__head">' +
        '<h2 id="dash-titulo-avisos">Avisos</h2>' +
        '<p>Stock agotado, stock bajo y vencimientos de lotes</p>' +
      '</div>' +
      '<div class="dash-avisos" data-avisos>' +
        '<div class="dash-tabs" role="tablist" aria-label="Avisos de stock y vencimientos">' + tabs + '</div>' +
        '<div class="dash-paneles">' + paneles + '</div>' +
      '</div>' +
    '</section>';
  }

  function enlazarAvisos(contenedor) {
    var raiz = contenedor.querySelector('[data-avisos]');
    if (!raiz) return;

    var tabs = Array.prototype.slice.call(raiz.querySelectorAll('[data-aviso-tab]'));
    var paneles = Array.prototype.slice.call(raiz.querySelectorAll('[data-aviso-panel]'));
    if (!tabs.length) return;

    function activar(tipo, enfocar) {
      tabs.forEach(function (tab) {
        var activo = tab.getAttribute('data-aviso-tab') === tipo;
        tab.setAttribute('aria-selected', activo ? 'true' : 'false');
        tab.tabIndex = activo ? 0 : -1;
        if (activo && enfocar) tab.focus();
      });
      paneles.forEach(function (panel) {
        panel.hidden = panel.getAttribute('data-aviso-panel') !== tipo;
      });
    }

    tabs.forEach(function (tab, indice) {
      tab.addEventListener('click', function () {
        activar(tab.getAttribute('data-aviso-tab'), false);
      });
      tab.addEventListener('keydown', function (e) {
        var destino = -1;
        if (e.key === 'ArrowRight') destino = (indice + 1) % tabs.length;
        else if (e.key === 'ArrowLeft') destino = (indice - 1 + tabs.length) % tabs.length;
        else if (e.key === 'Home') destino = 0;
        else if (e.key === 'End') destino = tabs.length - 1;
        if (destino < 0) return;
        e.preventDefault();
        activar(tabs[destino].getAttribute('data-aviso-tab'), true);
      });
    });
  }

  /* ------------------------------------------------------------------------
     Ventas del día del vendedor
     ------------------------------------------------------------------------ */

  function renderVentasDia(datos) {
    var contenido;
    if (!datos.ventasHoy.length) {
      contenido = '<div class="dash-panel">' +
        '<p class="dash-vacio">Todavía no registraste ventas hoy. <a href="#/ventas">Registrar una venta</a></p>' +
      '</div>';
    } else {
      var filas = datos.ventasHoy.map(function (v) {
        var anulada = v.estado === 'anulada';
        var badge = anulada
          ? '<span class="badge badge--peligro">Anulada</span>'
          : '<span class="badge badge--acento">Completada</span>';
        var hora = v.fecha.indexOf('T') >= 0 ? v.fecha.slice(11, 16) : '';
        var items = v.items || [];
        var detalles = [];
        if (v.cliente) detalles.push(v.cliente);
        detalles.push(items.length + ' ' + (items.length === 1 ? 'ítem' : 'ítems'));
        if (PAGOS[v.metodoPago]) detalles.push(PAGOS[v.metodoPago]);

        return '<li class="dash-venta' + (anulada ? ' dash-venta--anulada' : '') + '">' +
          '<div class="dash-venta__info">' +
            '<div class="dash-venta__cab">' +
              '<strong class="dash-venta__nota">' + UI.esc(v.numeroNota) + '</strong>' +
              (hora ? '<span class="dash-venta__hora">' + UI.esc(hora) + '</span>' : '') +
              badge +
            '</div>' +
            '<span class="dash-venta__sub">' + UI.esc(detalles.join(' · ')) + '</span>' +
          '</div>' +
          '<span class="dash-venta__total">' + UI.bs(v.total) + '</span>' +
        '</li>';
      }).join('');

      contenido = '<div class="dash-panel" tabindex="0">' +
        '<ul class="dash-ventas">' + filas + '</ul>' +
      '</div>';
    }

    return '<section class="card dash-card" aria-labelledby="dash-titulo-mis-ventas">' +
      '<div class="card__head">' +
        '<h2 id="dash-titulo-mis-ventas">Tus ventas de hoy</h2>' +
        '<p>Solo tus ventas; las anuladas aparecen marcadas</p>' +
      '</div>' +
      contenido +
    '</section>';
  }

  /* ------------------------------------------------------------------------
     Restablecer demo (solo administrador)
     ------------------------------------------------------------------------ */

  function confirmarResetDemo() {
    if (!Auth.puede('demo.restablecer')) return;
    var modal = UI.modal({
      titulo: 'Restablecer demo',
      descripcion: 'Volver a los datos iniciales de la farmacia',
      contenido: '<p class="modal__texto">Se borrarán las ventas, los movimientos y los cambios de inventario hechos en esta demo. ' +
        'Volverán los medicamentos, lotes y usuarios de prueba. Esta acción no se puede deshacer.</p>',
      pie: '<button type="button" class="btn btn--secundario" data-modal-cerrar>Cancelar</button>' +
        '<button type="button" class="btn btn--peligro" data-confirmar-reset>Restablecer demo</button>'
    });
    modal.elemento.querySelector('[data-confirmar-reset]').addEventListener('click', function () {
      Store.reiniciarDemo();
      document.dispatchEvent(new CustomEvent('demo:reiniciada'));
      modal.cerrar();
      UI.toast('Demo restablecida con los datos iniciales.', 'exito');
      Router.render();
    });
  }

  /* ------------------------------------------------------------------------
     Vista
     ------------------------------------------------------------------------ */

  window.Router.registrar('dashboard', function (contenedor) {
    var esCompleto = Auth.puede('dashboard.completo');
    var sesion = Auth.sesion() || { nombre: '' };
    var datos = calcular(esCompleto, sesion);
    var fHoy = parsearFecha(datos.hoy);
    var fechaHtml = '<p class="dash-fecha">Hoy · ' +
      UI.esc(DIAS_LARGOS[fHoy.getDay()] + ' ' + UI.fechaCorta(datos.hoy)) +
    '</p>';
    var accionesHtml;
    if (esCompleto) {
      accionesHtml = '<div class="page-head__acciones dash-cabecera">' +
        fechaHtml +
        '<button type="button" class="btn btn--secundario" data-reset-demo>' + SVG.restablecer + 'Restablecer demo</button>' +
      '</div>';
    } else {
      accionesHtml = fechaHtml;
    }

    var cuerpo;
    if (esCompleto) {
      cuerpo = '<div class="dash-grid">' +
        renderGrafico(datos) +
        renderAvisos(datos.avisos) +
        renderTop(datos) +
        renderInventario(datos) +
      '</div>';
    } else {
      cuerpo = '<div class="dash-grid dash-grid--vendedor">' +
        renderVentasDia(datos) +
        renderAvisos(datos.avisos) +
      '</div>';
    }

    contenedor.innerHTML =
      '<div class="vista">' +
        '<header class="page-head">' +
          '<div>' +
            '<h1>Dashboard</h1>' +
            '<p class="page-head__desc">' +
              (esCompleto
                ? 'Resumen de ventas, stock y vencimientos de la farmacia.'
                : 'Tus ventas de hoy y los avisos de la farmacia.') +
            '</p>' +
          '</div>' +
          accionesHtml +
        '</header>' +
        renderIndicadores(datos, esCompleto) +
        cuerpo +
      '</div>';

    enlazarAvisos(contenedor);
    animarIndicadores(contenedor);

    var botonReset = contenedor.querySelector('[data-reset-demo]');
    if (botonReset) {
      botonReset.addEventListener('click', confirmarResetDemo);
    }
  });
})();
