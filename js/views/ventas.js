/* ==========================================================================
   Vista · Ventas
   - Nueva venta: buscador de medicamentos con stock, presentación en línea,
     detalle simple con total, control de receta, pago y nota de compra.
   - Historial: filtros por fecha y número de nota, ver nota y anular
     (solo administrador).
   Las reglas viven en Store; aquí solo se pinta y se pide.
   ========================================================================== */

(function () {
  'use strict';

  var SVG = {
    buscar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
    mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    recibo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3.5h12v17l-3-2-3 2-3-2-3 2z"/><path d="M9.5 8.5h5M9.5 12h5M9.5 15.5h3"/></svg>',
    imprimir: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 9V4h10v5"/><rect x="4" y="9" width="16" height="7" rx="1.5"/><path d="M7 13.5h10V20H7z"/></svg>',
    alerta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 3 20h18z"/><path d="M12 10v4M12 17h.01"/></svg>'
  };

  var PAGOS = { efectivo: 'Efectivo', QR: 'QR', tarjeta: 'Tarjeta' };
  var PRESENTACIONES = { unidad: 'Unidad', blister: 'Blíster', caja: 'Caja' };
  var PRESENTACIONES_PLURAL = { unidad: 'unidades', blister: 'blísters', caja: 'cajas' };

  /* Estado del módulo: sobrevive a los cambios de pestaña, se reinicia al
     confirmar una venta o al pulsar "Nueva venta". */
  function carritoInicial() { return []; }
  function formInicial() {
    return {
      recetaVerificada: false,
      recetaRef: '',
      metodoPago: 'efectivo',
      montoRecibido: ''
    };
  }
  function filtrosCatalogoIniciales() { return { texto: '', categoria: '' }; }
  function filtrosHistorialIniciales() { return { texto: '', desde: '', hasta: '' }; }

  var carrito = carritoInicial();
  var formVenta = formInicial();
  var filtrosCatalogo = filtrosCatalogoIniciales();
  var filtrosHistorial = filtrosHistorialIniciales();
  /* Línea recién agregada: se anima al pintar; se limpia tras usarla. */
  var claveEntrada = '';

  /* ------------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------------ */

  function redondear(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function usuarioActual() {
    var sesion = Auth.sesion();
    return sesion ? sesion.nombre : 'Sistema';
  }

  function sinMovimiento() {
    return typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function claveLinea(linea) {
    return linea.productoId + '|' + linea.presentacion;
  }

  function etiquetaPresentacion(clave) {
    return PRESENTACIONES[clave] || clave;
  }

  function pluralPresentacion(clave, cantidad) {
    if (cantidad === 1) return etiquetaPresentacion(clave).toLowerCase();
    return PRESENTACIONES_PLURAL[clave] || (clave + 's');
  }

  function nombreCompleto(p) {
    return p.nombre + (p.concentracion ? ' ' + p.concentracion : '');
  }

  function badgeReceta(p) {
    return p.requiereReceta
      ? '<span class="badge badge--receta">Requiere receta</span>'
      : '';
  }

  function resumenStock(p) {
    var d = Store.desgloseStock(p.id);
    return d.unidades + ' ' + Store.plural(p.unidadMinima, d.unidades);
  }

  function precioLinea(linea) {
    var producto = Store.getProducto(linea.productoId);
    if (!producto) return 0;
    var precio = Store.precioPresentacion(producto, linea.presentacion);
    return precio === null ? 0 : precio;
  }

  function unidadesLinea(linea) {
    var producto = Store.getProducto(linea.productoId);
    if (!producto) return 0;
    return Store.aUnidades(producto, linea.presentacion, linea.cantidad) || 0;
  }

  function lineasParaStore() {
    return carrito.map(function (linea) {
      return {
        productoId: linea.productoId,
        presentacion: linea.presentacion,
        cantidad: linea.cantidad
      };
    });
  }

  function fusionarLinea(lineas, nueva) {
    var copia = lineas.map(function (linea) {
      return { productoId: linea.productoId, presentacion: linea.presentacion, cantidad: linea.cantidad };
    });
    for (var i = 0; i < copia.length; i++) {
      if (copia[i].productoId === nueva.productoId && copia[i].presentacion === nueva.presentacion) {
        copia[i].cantidad += nueva.cantidad;
        return copia;
      }
    }
    copia.push(nueva);
    return copia;
  }

  /* Valida un carrito candidato sin exigir receta ni pago: la vista usa el
     mismo criterio de stock que Store para aceptar o rechazar una línea. */
  function validarLineas(lineas) {
    return Store.prepararVenta({
      items: lineas,
      receta: { verificada: true },
      descuento: 0,
      metodoPago: 'tarjeta'
    });
  }

  function datosVenta() {
    return {
      items: lineasParaStore(),
      descuento: 0,
      receta: {
        verificada: formVenta.recetaVerificada,
        referencia: formVenta.recetaRef
      },
      metodoPago: formVenta.metodoPago,
      montoRecibido: formVenta.montoRecibido === '' ? 0 : Number(formVenta.montoRecibido),
      usuario: usuarioActual()
    };
  }

  function subtotalVenta(venta) {
    if (typeof venta.subtotal === 'number') return venta.subtotal;
    return redondear((venta.items || []).reduce(function (suma, item) {
      return suma + Number(item.subtotal || 0);
    }, 0));
  }

  function etiquetaPago(metodo) {
    return PAGOS[metodo] || metodo;
  }

  function opciones(lista, valorSeleccionado) {
    return lista.map(function (opcion) {
      return '<option value="' + UI.esc(opcion.valor) + '"' +
        (String(valorSeleccionado) === String(opcion.valor) ? ' selected' : '') + '>' +
        UI.esc(opcion.etiqueta) + '</option>';
    }).join('');
  }

  /* ------------------------------------------------------------------------
     Render principal y pestañas
     ------------------------------------------------------------------------ */

  window.Router.registrar('ventas', function (contenedor, params, clave) {
    var pestana = clave === 'ventas/historial' ? 'historial' : 'nueva';

    contenedor.innerHTML =
      '<div class="vista">' +
        '<header class="page-head">' +
          '<div>' +
            '<h1>Ventas</h1>' +
            '<p class="page-head__desc">Registra ventas por unidad, blíster o caja y consulta el historial.</p>' +
          '</div>' +
        '</header>' +
        '<nav class="tabs" aria-label="Secciones de ventas">' +
          '<a class="tab" href="#/ventas"' + (pestana === 'nueva' ? ' aria-current="page"' : '') + '>Nueva venta</a>' +
          '<a class="tab" href="#/ventas/historial"' + (pestana === 'historial' ? ' aria-current="page"' : '') + '>Historial</a>' +
        '</nav>' +
        '<div class="tab-panel" id="tab-ventas"></div>' +
      '</div>';

    var raiz = contenedor.querySelector('.vista');
    var panel = raiz.querySelector('#tab-ventas');

    if (pestana === 'historial') montarHistorial(panel);
    else montarNuevaVenta(panel);

    raiz.addEventListener('click', function (e) {
      var boton = e.target.closest ? e.target.closest('button') : null;
      if (!boton) return;

      if (boton.hasAttribute('data-agregar')) {
        agregarAlCarrito(boton);
        return;
      }
      if (boton.hasAttribute('data-menos')) {
        cambiarCantidad(Number(boton.getAttribute('data-indice')), -1);
        return;
      }
      if (boton.hasAttribute('data-mas')) {
        cambiarCantidad(Number(boton.getAttribute('data-indice')), 1);
        return;
      }
      if (boton.hasAttribute('data-quitar')) {
        quitarLinea(Number(boton.getAttribute('data-indice')));
        return;
      }
      if (boton.hasAttribute('data-ver-nota')) {
        abrirNota(boton.getAttribute('data-ver-nota'), { nueva: false });
        return;
      }
      if (boton.hasAttribute('data-anular')) {
        confirmarAnular(boton.getAttribute('data-anular'));
        return;
      }
      if (boton.hasAttribute('data-limpiar-hist')) {
        limpiarHistorial();
        return;
      }
    });
  });

  /* ------------------------------------------------------------------------
     Nueva venta
     ------------------------------------------------------------------------ */

  function montarNuevaVenta(panel) {
    claveEntrada = '';
    var categorias = Store.getCategorias().map(function (categoria) {
      return { valor: categoria, etiqueta: categoria };
    });

    panel.innerHTML =
      '<div class="venta">' +
        '<section class="card venta__catalogo" aria-labelledby="vc-titulo">' +
          '<div class="card__head">' +
            '<h2 id="vc-titulo">Medicamentos</h2>' +
            '<p>Busca por nombre o código, elige la presentación y agrega.</p>' +
          '</div>' +
          '<div class="venta__filtros">' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="vc-texto">Buscar</label>' +
              '<div class="buscador">' + SVG.buscar +
                '<input class="input" id="vc-texto" type="search" placeholder="Nombre o código" autocomplete="off" value="' + UI.esc(filtrosCatalogo.texto) + '">' +
              '</div>' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="vc-categoria">Categoría</label>' +
              '<select class="select" id="vc-categoria">' +
                opciones([{ valor: '', etiqueta: 'Todas las categorías' }].concat(categorias), filtrosCatalogo.categoria) +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="venta__lista" id="vc-lista"></div>' +
        '</section>' +

        '<section class="card venta__detalle" aria-labelledby="vd-titulo">' +
          '<div class="card__head">' +
            '<h2 id="vd-titulo">Detalle de venta</h2>' +
            '<p>Revisa los productos y completa el pago.</p>' +
          '</div>' +
          '<div class="venta__detalle-cuerpo">' +
            '<div class="venta__items" id="vd-items"></div>' +
            formHTML() +
          '</div>' +
        '</section>' +
      '</div>';

    var texto = panel.querySelector('#vc-texto');
    var categoria = panel.querySelector('#vc-categoria');

    texto.addEventListener('input', function () {
      filtrosCatalogo.texto = texto.value;
      pintarCatalogo();
    });
    categoria.addEventListener('change', function () {
      filtrosCatalogo.categoria = categoria.value;
      pintarCatalogo();
    });

    conectarFormulario(panel);
    pintarCatalogo();
    pintarItems();
    actualizarResumen();
  }

  function formHTML() {
    var recibidoOculto = formVenta.metodoPago !== 'efectivo' ? ' hidden' : '';
    return '<form class="venta__form" id="venta-form" novalidate>' +
      '<div class="resumen">' +
        '<span>Total</span>' +
        '<strong id="vd-total">' + UI.bs(0) + '</strong>' +
      '</div>' +

      '<fieldset class="bloque-form">' +
        '<legend>Pago</legend>' +
        '<div class="opciones-radio">' +
          radioPago('efectivo') + radioPago('QR') + radioPago('tarjeta') +
        '</div>' +
        '<div class="pago__fila">' +
          '<div class="campo" id="vd-campo-recibido"' + recibidoOculto + '>' +
            '<label class="campo__etiqueta" for="vd-recibido">Monto recibido</label>' +
            '<input class="input" id="vd-recibido" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0.00" value="' + UI.esc(formVenta.montoRecibido) + '">' +
          '</div>' +
          '<div class="pago__cambio">' +
            '<span class="campo__etiqueta">Cambio</span>' +
            '<strong class="pago__cambio-valor" id="vd-cambio">' + UI.bs(0) + '</strong>' +
          '</div>' +
        '</div>' +
      '</fieldset>' +

      '<fieldset class="bloque-form" id="vd-receta" hidden>' +
        '<legend>Receta</legend>' +
        '<p class="bloque-form__ayuda">Uno de los productos requiere receta. Verifícala antes de confirmar.</p>' +
        '<label class="check"><input type="checkbox" id="vd-receta-check"' + (formVenta.recetaVerificada ? ' checked' : '') + '> Receta verificada</label>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="vd-receta-ref">Referencia <span class="opcional">(opcional)</span></label>' +
          '<input class="input" id="vd-receta-ref" type="text" placeholder="N.º de receta o médico" autocomplete="off" value="' + UI.esc(formVenta.recetaRef) + '">' +
        '</div>' +
      '</fieldset>' +

      '<p class="form-error" id="vd-error" hidden></p>' +
      '<button type="submit" class="btn venta__confirmar" id="vd-confirmar" disabled>Confirmar venta</button>' +
    '</form>';
  }

  function radioPago(valor) {
    return '<label class="check"><input type="radio" name="metodo-pago" value="' + valor + '"' +
      (formVenta.metodoPago === valor ? ' checked' : '') + '> ' + PAGOS[valor] + '</label>';
  }

  function conectarFormulario(panel) {
    var form = panel.querySelector('#venta-form');
    var recibido = panel.querySelector('#vd-recibido');
    var recetaCheck = panel.querySelector('#vd-receta-check');
    var recetaRef = panel.querySelector('#vd-receta-ref');

    panel.querySelectorAll('input[name="metodo-pago"]').forEach(function (radio) {
      radio.addEventListener('change', function () {
        if (!radio.checked) return;
        formVenta.metodoPago = radio.value;
        var campo = panel.querySelector('#vd-campo-recibido');
        if (campo) campo.hidden = formVenta.metodoPago !== 'efectivo';
        actualizarResumen();
      });
    });

    recibido.addEventListener('input', function () {
      formVenta.montoRecibido = recibido.value;
      actualizarResumen();
    });

    recetaCheck.addEventListener('change', function () {
      formVenta.recetaVerificada = recetaCheck.checked;
      actualizarResumen();
    });

    recetaRef.addEventListener('input', function () {
      formVenta.recetaRef = recetaRef.value;
      actualizarResumen();
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      confirmarVenta();
    });
  }

  function productosCatalogo() {
    var texto = filtrosCatalogo.texto.trim().toLowerCase();
    return Store.getProductos().filter(function (p) {
      if (Store.stockUnidades(p.id) <= 0) return false;
      if (filtrosCatalogo.categoria && p.categoria !== filtrosCatalogo.categoria) return false;
      if (texto) {
        var campo = (p.nombre + ' ' + p.codigo).toLowerCase();
        if (campo.indexOf(texto) < 0) return false;
      }
      return true;
    }).sort(function (a, b) {
      return a.nombre.localeCompare(b.nombre, 'es');
    });
  }

  function pintarCatalogo() {
    var caja = document.getElementById('vc-lista');
    if (!caja) return;
    var lista = productosCatalogo();

    if (!lista.length) {
      var filtrado = filtrosCatalogo.texto || filtrosCatalogo.categoria;
      caja.innerHTML =
        '<div class="empty empty--compacta venta__vacio">' +
          '<span class="empty__icono" aria-hidden="true">' + SVG.buscar + '</span>' +
          '<h3>' + (filtrado ? 'Sin resultados' : 'Sin stock disponible') + '</h3>' +
          '<p>' + (filtrado
            ? 'Ningún medicamento coincide con la búsqueda o la categoría elegida.'
            : 'Todos los medicamentos están agotados o inactivos.') + '</p>' +
        '</div>';
      return;
    }

    caja.innerHTML = lista.map(function (p) {
      var presentaciones = Store.presentaciones(p);
      return '<article class="prod-venta">' +
        '<div class="prod-venta__info">' +
          '<strong class="prod-venta__nombre">' + UI.esc(nombreCompleto(p)) + '</strong>' +
          '<span class="celda-sub">' + UI.esc(p.codigo) + ' · ' + UI.esc(p.categoria) + '</span>' +
          '<div class="celda-badges">' +
            '<span class="badge">' + UI.esc(resumenStock(p)) + '</span>' +
            badgeReceta(p) +
          '</div>' +
        '</div>' +
        '<div class="prod-venta__lado">' +
          '<select class="select" data-presentacion="' + UI.esc(p.id) + '" aria-label="Presentación de ' + UI.esc(nombreCompleto(p)) + '">' +
            presentaciones.map(function (pres) {
              return '<option value="' + UI.esc(pres.clave) + '">' + UI.esc(pres.etiqueta) + ' · ' + UI.bs(pres.precio) + '</option>';
            }).join('') +
          '</select>' +
          '<button type="button" class="btn btn--secundario btn--chico" data-agregar="' + UI.esc(p.id) + '">' + SVG.mas + 'Agregar</button>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function pintarItems() {
    var caja = document.getElementById('vd-items');
    if (!caja) return;

    if (!carrito.length) {
      caja.innerHTML =
        '<div class="empty empty--compacta venta__vacio">' +
          '<span class="empty__icono" aria-hidden="true">' + SVG.recibo + '</span>' +
          '<h3>La venta está vacía</h3>' +
          '<p>Agrega medicamentos desde el catálogo para comenzar.</p>' +
        '</div>';
      return;
    }

    caja.innerHTML = carrito.map(function (linea, indice) {
      var producto = Store.getProducto(linea.productoId);
      if (!producto) return '';
      var precio = precioLinea(linea);
      var unidades = unidadesLinea(linea);
      var subtotal = redondear(precio * linea.cantidad);
      var nombre = nombreCompleto(producto);
      var clave = claveLinea(linea);
      var entrando = clave === claveEntrada ? ' item-venta--entrando' : '';

      return '<article class="item-venta' + entrando + '" data-indice="' + indice + '" data-linea="' + UI.esc(clave) + '">' +
        '<div class="item-venta__principal">' +
          '<div class="item-venta__info">' +
            '<strong class="item-venta__nombre">' + UI.esc(nombre) + '</strong>' +
            (producto.requiereReceta ? '<span class="badge badge--receta">Requiere receta</span>' : '') +
            '<span class="celda-sub">' + UI.esc(unidades + ' ' + Store.plural(producto.unidadMinima, unidades) + ' · ' + UI.bs(precio) + ' c/u') + '</span>' +
          '</div>' +
          '<strong class="item-venta__importe">' + UI.bs(subtotal) + '</strong>' +
        '</div>' +
        '<div class="item-venta__pie">' +
          '<div class="cantidad-control" role="group" aria-label="Cantidad de ' + UI.esc(nombre) + '">' +
            '<button type="button" class="cantidad-control__btn" data-menos data-indice="' + indice + '" aria-label="Quitar una">−</button>' +
            '<span class="cantidad-control__valor">' + linea.cantidad + ' ' + UI.esc(pluralPresentacion(linea.presentacion, linea.cantidad)) + '</span>' +
            '<button type="button" class="cantidad-control__btn" data-mas data-indice="' + indice + '" aria-label="Agregar una">+</button>' +
          '</div>' +
          '<button type="button" class="btn btn--fantasma btn--chico item-venta__quitar" data-quitar data-indice="' + indice + '">Quitar</button>' +
        '</div>' +
      '</article>';
    }).join('');

    claveEntrada = '';
  }

  function actualizarResumen() {
    var totalEl = document.getElementById('vd-total');
    var cambioEl = document.getElementById('vd-cambio');
    var errorEl = document.getElementById('vd-error');
    var confirmar = document.getElementById('vd-confirmar');
    var bloqueReceta = document.getElementById('vd-receta');
    var recetaCheck = document.getElementById('vd-receta-check');
    var recetaRef = document.getElementById('vd-receta-ref');
    if (!totalEl || !cambioEl || !errorEl || !confirmar) return;

    var prep = carrito.length
      ? Store.prepararVenta(datosVenta())
      : { ok: false, error: '', items: [], requiereReceta: false, subtotal: 0, descuento: 0, total: 0 };

    var total = prep.total || 0;
    totalEl.textContent = UI.bs(total);

    var monto = Number(formVenta.montoRecibido);
    var cambio = 0;
    if (formVenta.metodoPago === 'efectivo' && formVenta.montoRecibido !== '' && isFinite(monto)) {
      cambio = Math.max(0, redondear(monto - total));
    }
    cambioEl.textContent = UI.bs(cambio);

    var requiereReceta = !!prep.requiereReceta;
    if (bloqueReceta) bloqueReceta.hidden = !requiereReceta;
    if (!requiereReceta) {
      formVenta.recetaVerificada = false;
      formVenta.recetaRef = '';
      if (recetaCheck) recetaCheck.checked = false;
      if (recetaRef) recetaRef.value = '';
    }

    if (carrito.length && !prep.ok) {
      errorEl.textContent = prep.error;
      errorEl.hidden = false;
    } else {
      errorEl.hidden = true;
      errorEl.textContent = '';
    }

    confirmar.disabled = !prep.ok;
  }

  function cambiarCantidad(indice, delta) {
    var linea = carrito[indice];
    if (!linea) return;
    var nueva = linea.cantidad + delta;
    if (nueva <= 0) {
      quitarLinea(indice);
      return;
    }

    var candidato = carrito.map(function (actual, i) {
      if (i !== indice) {
        return { productoId: actual.productoId, presentacion: actual.presentacion, cantidad: actual.cantidad };
      }
      return { productoId: actual.productoId, presentacion: actual.presentacion, cantidad: nueva };
    });
    var check = validarLineas(candidato);
    if (!check.ok) {
      UI.toast(check.error, 'error');
      return;
    }

    carrito = candidato;
    pintarItems();
    actualizarResumen();
  }

  function quitarLinea(indice) {
    if (!carrito[indice]) return;

    var caja = document.getElementById('vd-items');
    var item = caja ? caja.querySelector('.item-venta[data-indice="' + indice + '"]') : null;
    if (item && item.classList.contains('item-venta--saliendo')) return;

    function quitar() {
      if (!carrito[indice]) return;
      carrito.splice(indice, 1);
      pintarItems();
      actualizarResumen();
    }

    if (!item || sinMovimiento()) {
      quitar();
      return;
    }

    item.classList.add('item-venta--saliendo');
    setTimeout(quitar, 120);
  }

  /* Agrega 1 unidad de la presentación elegida en la fila del catálogo.
     La cantidad se ajusta después con los botones − / + del detalle. */
  function agregarAlCarrito(boton) {
    var productoId = boton.getAttribute('data-agregar');
    var producto = Store.getProducto(productoId);
    if (!producto || !producto.activo || Store.stockUnidades(productoId) <= 0) {
      UI.toast('Ese medicamento ya no tiene stock disponible.', 'error');
      pintarCatalogo();
      return;
    }

    var presentaciones = Store.presentaciones(producto);
    if (!presentaciones.length) {
      UI.toast('El medicamento no tiene presentaciones con precio configurado.', 'error');
      return;
    }

    var fila = boton.closest ? boton.closest('.prod-venta') : null;
    var selector = fila ? fila.querySelector('[data-presentacion]') : null;
    var clave = selector ? selector.value : presentaciones[0].clave;
    var elegida = presentaciones[0];
    for (var i = 0; i < presentaciones.length; i++) {
      if (presentaciones[i].clave === clave) {
        elegida = presentaciones[i];
        break;
      }
    }

    var candidato = fusionarLinea(carrito, {
      productoId: producto.id,
      presentacion: elegida.clave,
      cantidad: 1
    });
    var check = validarLineas(candidato);
    if (!check.ok) {
      UI.toast(check.error, 'error');
      return;
    }

    carrito = candidato;
    claveEntrada = claveLinea({
      productoId: producto.id,
      presentacion: elegida.clave
    });
    pintarItems();
    actualizarResumen();
  }

  function confirmarVenta() {
    if (!carrito.length) return;

    var resultado = Store.registrarVenta(datosVenta());
    if (!resultado.ok) {
      var errorEl = document.getElementById('vd-error');
      if (errorEl) {
        errorEl.textContent = resultado.error;
        errorEl.hidden = false;
      }
      actualizarResumen();
      UI.toast(resultado.error, 'error');
      return;
    }

    var venta = resultado.venta;
    carrito = carritoInicial();
    formVenta = formInicial();
    filtrosCatalogo = filtrosCatalogoIniciales();
    claveEntrada = '';

    UI.toast('Venta registrada: ' + venta.numeroNota, 'exito');
    Router.render();
    abrirNota(venta.id, { nueva: true });
  }

  /* ------------------------------------------------------------------------
     Nota de compra
     ------------------------------------------------------------------------ */

  function filaNota(item) {
    var producto = Store.getProducto(item.productoId);
    var unidad = producto ? producto.unidadMinima : 'unidad';
    var detalle = item.cantidad + ' ' + pluralPresentacion(item.presentacion, item.cantidad) +
      ' · ' + item.unidadesTotales + ' ' + Store.plural(unidad, item.unidadesTotales) +
      ' · ' + UI.bs(item.precioUnitario) + ' c/u';

    return '<tr>' +
      '<td>' +
        '<strong>' + UI.esc(item.nombre) + '</strong>' +
        '<span class="celda-sub">' + UI.esc(detalle) + '</span>' +
      '</td>' +
      '<td class="num">' + UI.bs(item.subtotal) + '</td>' +
    '</tr>';
  }

  /* La nota se imprime en un rollo de 80 mm. El alto de página se calcula con
     el contenido real medido a 70 mm de ancho útil, para no desperdiciar papel
     ni cortar una nota larga en dos hojas. */
  function prepararTamanoImpresion(nota) {
    if (!nota) return;
    var estilo = document.getElementById('nota-print-size');
    if (!estilo) {
      estilo = document.createElement('style');
      estilo.id = 'nota-print-size';
      document.head.appendChild(estilo);
    }

    var clon = nota.cloneNode(true);
    var caja = document.createElement('div');
    caja.setAttribute('aria-hidden', 'true');
    caja.style.cssText = 'position:absolute;left:-9999px;top:0;width:70mm;visibility:hidden;pointer-events:none;';
    caja.appendChild(clon);
    document.body.appendChild(caja);
    var altoPx = clon.getBoundingClientRect().height;
    document.body.removeChild(caja);

    var altoMm = Math.ceil((altoPx * 1.06) * 25.4 / 96) + 12;
    estilo.textContent = '@page { size: 80mm ' + Math.max(100, altoMm) + 'mm; margin: 5mm; }';
  }

  function abrirNota(ventaId, opciones) {
    opciones = opciones || {};
    var venta = Store.getVenta(ventaId);
    if (!venta) {
      UI.toast('No se encontró la venta.', 'error');
      return;
    }

    var subtotal = subtotalVenta(venta);
    var descuento = Number(venta.descuento || 0);
    var esEfectivo = venta.metodoPago === 'efectivo';

    var contenido =
      '<div class="nota">' +
        '<header class="nota__cab">' +
          '<p class="nota__farmacia">' + UI.esc(CONFIG.farmaciaNombre) + '</p>' +
          '<h3 class="nota__titulo">Nota de compra</h3>' +
          '<p class="nota__numero">' + UI.esc(venta.numeroNota) + '</p>' +
        '</header>' +

        (venta.estado === 'anulada'
          ? '<p class="nota__anulada">ANULADA · ' + UI.esc(UI.fechaHora(venta.anuladaEn)) + ' · ' + UI.esc(venta.anuladaPor || '') + '</p>'
          : '') +

        '<div class="nota__meta">' +
          '<div class="nota__meta-fila"><span>Fecha y hora</span><span>' + UI.esc(UI.fechaHora(venta.fecha)) + '</span></div>' +
          '<div class="nota__meta-fila"><span>Cliente</span><span>' + UI.esc(venta.cliente || '—') + '</span></div>' +
          '<div class="nota__meta-fila"><span>Vendedor</span><span>' + UI.esc(venta.usuario) + '</span></div>' +
        '</div>' +

        '<table class="nota__tabla">' +
          '<thead><tr><th>Producto</th><th class="num">Importe</th></tr></thead>' +
          '<tbody>' + (venta.items || []).map(filaNota).join('') + '</tbody>' +
        '</table>' +

        '<div class="nota__totales">' +
          '<div class="nota__linea"><span>Subtotal</span><span>' + UI.bs(subtotal) + '</span></div>' +
          (descuento > 0 ? '<div class="nota__linea"><span>Descuento</span><span>− ' + UI.bs(descuento) + '</span></div>' : '') +
          '<div class="nota__linea nota__linea--total"><span>Total</span><span>' + UI.bs(venta.total) + '</span></div>' +
          '<div class="nota__linea"><span>Pago</span><span>' + UI.esc(etiquetaPago(venta.metodoPago)) + '</span></div>' +
          (esEfectivo
            ? '<div class="nota__linea"><span>Recibido</span><span>' + UI.bs(venta.montoRecibido) + '</span></div>' +
              '<div class="nota__linea"><span>Cambio</span><span>' + UI.bs(venta.cambio) + '</span></div>'
            : '') +
        '</div>' +

        (venta.receta && venta.receta.verificada
          ? '<p class="nota__receta">Receta verificada' +
            (venta.receta.referencia ? ' · Ref. ' + UI.esc(venta.receta.referencia) : '') + '</p>'
          : '') +

        '<p class="nota__leyenda">Documento sin valor fiscal</p>' +
      '</div>';

    /* Tras confirmar una venta, "Nueva venta" cierra la nota y deja lista la
       siguiente; desde el historial la nota solo se puede cerrar o imprimir. */
    var pie = opciones.nueva
      ? '<button type="button" class="btn btn--secundario" data-imprimir>' + SVG.imprimir + 'Imprimir</button>' +
        '<button type="button" class="btn" data-nueva-venta>Nueva venta</button>'
      : '<button type="button" class="btn btn--secundario" data-modal-cerrar>Cerrar</button>' +
        '<button type="button" class="btn btn--secundario" data-imprimir>' + SVG.imprimir + 'Imprimir</button>';

    var modal = UI.modal({
      titulo: 'Nota ' + venta.numeroNota,
      descripcion: 'Documento sin valor fiscal',
      clase: 'modal--nota',
      contenido: contenido,
      pie: pie
    });

    var imprimir = modal.elemento.querySelector('[data-imprimir]');
    if (imprimir) {
      imprimir.addEventListener('click', function () {
        prepararTamanoImpresion(modal.elemento.querySelector('.nota'));
        window.print();
      });
    }

    var nueva = modal.elemento.querySelector('[data-nueva-venta]');
    if (nueva) {
      nueva.addEventListener('click', function () {
        modal.cerrar();
        Router.ir('ventas');
      });
    }
  }

  /* ------------------------------------------------------------------------
     Historial de ventas
     ------------------------------------------------------------------------ */

  function montarHistorial(panel) {
    panel.innerHTML =
      '<div class="filtros filtros--hist">' +
        '<div class="campo filtros__buscar">' +
          '<label class="campo__etiqueta" for="vh-texto">Buscar</label>' +
          '<div class="buscador">' + SVG.buscar +
            '<input class="input" id="vh-texto" type="search" placeholder="Número de nota" autocomplete="off" value="' + UI.esc(filtrosHistorial.texto) + '">' +
          '</div>' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="vh-desde">Desde</label>' +
          '<input class="input" id="vh-desde" type="date" value="' + UI.esc(filtrosHistorial.desde) + '">' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="vh-hasta">Hasta</label>' +
          '<input class="input" id="vh-hasta" type="date" value="' + UI.esc(filtrosHistorial.hasta) + '">' +
        '</div>' +
        '<div class="filtros__acciones">' +
          '<button type="button" class="btn btn--secundario" data-limpiar-hist>Limpiar</button>' +
        '</div>' +
      '</div>' +
      '<p class="resultado-conteo" id="vh-conteo" aria-live="polite"></p>' +
      '<div class="tabla-envoltura">' +
        '<table class="tabla tabla--ventas">' +
          '<thead><tr>' +
            '<th>Nota</th>' +
            '<th>Fecha y hora</th>' +
            '<th>Cliente</th>' +
            '<th>Vendedor</th>' +
            '<th class="num">Total</th>' +
            '<th>Estado</th>' +
            '<th><span class="sr-only">Acciones</span></th>' +
          '</tr></thead>' +
          '<tbody id="vh-tbody"></tbody>' +
        '</table>' +
      '</div>';

    var texto = panel.querySelector('#vh-texto');
    var desde = panel.querySelector('#vh-desde');
    var hasta = panel.querySelector('#vh-hasta');

    texto.addEventListener('input', function () {
      filtrosHistorial.texto = texto.value;
      pintarHistorial();
    });
    desde.addEventListener('change', function () {
      filtrosHistorial.desde = desde.value;
      pintarHistorial();
    });
    hasta.addEventListener('change', function () {
      filtrosHistorial.hasta = hasta.value;
      pintarHistorial();
    });

    pintarHistorial();
  }

  function limpiarHistorial() {
    filtrosHistorial = filtrosHistorialIniciales();
    var texto = document.getElementById('vh-texto');
    var desde = document.getElementById('vh-desde');
    var hasta = document.getElementById('vh-hasta');
    if (texto) texto.value = '';
    if (desde) desde.value = '';
    if (hasta) hasta.value = '';
    pintarHistorial();
  }

  function pintarHistorial() {
    var tbody = document.getElementById('vh-tbody');
    var conteo = document.getElementById('vh-conteo');
    if (!tbody || !conteo) return;

    var lista = Store.getVentas({
      texto: filtrosHistorial.texto,
      desde: filtrosHistorial.desde,
      hasta: filtrosHistorial.hasta
    });
    var total = Store.getVentas({}).length;

    conteo.textContent = 'Mostrando ' + lista.length + ' de ' + total + ' ' + (total === 1 ? 'venta' : 'ventas');

    if (!lista.length) {
      tbody.innerHTML =
        '<tr><td colspan="7">' +
          '<div class="tabla-vacia">' +
            '<span class="tabla-vacia__icono" aria-hidden="true">' + SVG.recibo + '</span>' +
            '<strong>No hay ventas que mostrar</strong>' +
            '<p>Prueba con otro número de nota o amplía el rango de fechas.</p>' +
          '</div>' +
        '</td></tr>';
      return;
    }

    tbody.innerHTML = lista.map(function (venta) {
      var items = venta.items || [];
      var estado = venta.estado === 'anulada'
        ? '<span class="badge badge--peligro"><span class="badge__punto"></span>Anulada</span>'
        : '<span class="badge badge--acento"><span class="badge__punto"></span>Completada</span>';

      var acciones =
        '<button type="button" class="btn btn--secundario btn--chico" data-ver-nota="' + UI.esc(venta.id) + '">Ver nota</button>';
      if (Auth.puede('ventas.anular') && venta.estado === 'completada') {
        acciones += '<button type="button" class="btn btn--peligro btn--chico" data-anular="' + UI.esc(venta.id) + '">Anular</button>';
      }

      return '<tr>' +
        '<td>' +
          '<div class="celda-nombre">' +
            '<strong>' + UI.esc(venta.numeroNota) + '</strong>' +
            '<span class="celda-sub">' + items.length + ' ' + (items.length === 1 ? 'artículo' : 'artículos') + '</span>' +
          '</div>' +
        '</td>' +
        '<td class="mov-fecha">' + UI.esc(UI.fechaHora(venta.fecha)) + '</td>' +
        '<td>' + (venta.cliente ? UI.esc(venta.cliente) : '<span class="sin-dato">—</span>') + '</td>' +
        '<td>' + UI.esc(venta.usuario) + '</td>' +
        '<td class="num">' + UI.bs(venta.total) + '</td>' +
        '<td>' + estado + '</td>' +
        '<td><div class="celda-acciones">' + acciones + '</div></td>' +
      '</tr>';
    }).join('');
  }

  function confirmarAnular(ventaId) {
    if (!Auth.puede('ventas.anular')) return;
    var venta = Store.getVenta(ventaId);
    if (!venta) {
      UI.toast('No se encontró la venta.', 'error');
      return;
    }
    if (venta.estado !== 'completada') {
      UI.toast('Esta venta ya fue anulada.', 'aviso');
      return;
    }

    var modal = UI.modal({
      titulo: 'Anular venta',
      descripcion: 'Nota ' + venta.numeroNota,
      contenido:
        '<p class="modal__texto">La venta dejará de contar en los reportes y las unidades volverán a los mismos lotes de donde salieron.</p>' +
        '<dl class="datos-grid">' +
          '<div class="dato"><dt>Fecha</dt><dd>' + UI.esc(UI.fechaHora(venta.fecha)) + '</dd></div>' +
          '<div class="dato"><dt>Vendedor</dt><dd>' + UI.esc(venta.usuario) + '</dd></div>' +
          '<div class="dato"><dt>Artículos</dt><dd>' + (venta.items || []).length + '</dd></div>' +
          '<div class="dato"><dt>Total</dt><dd>' + UI.bs(venta.total) + '</dd></div>' +
        '</dl>' +
        '<p class="aviso-linea">' + SVG.alerta + '<span>Esta acción no se puede deshacer.</span></p>',
      pie:
        '<button type="button" class="btn btn--secundario" data-modal-cerrar>Cancelar</button>' +
        '<button type="button" class="btn btn--peligro" data-confirmar-anular>Anular venta</button>'
    });

    modal.elemento.querySelector('[data-confirmar-anular]').addEventListener('click', function () {
      var resultado = Store.anularVenta(venta.id, usuarioActual());
      if (!resultado.ok) {
        UI.toast(resultado.error, 'error');
        return;
      }
      modal.cerrar();
      UI.toast('Venta ' + venta.numeroNota + ' anulada. El stock volvió a sus lotes.', 'exito');
      Router.render();
    });
  }

  /* La demo restablecida borra también el borrador de venta en memoria. */
  document.addEventListener('demo:reiniciada', function () {
    carrito = carritoInicial();
    formVenta = formInicial();
    filtrosCatalogo = filtrosCatalogoIniciales();
    filtrosHistorial = filtrosHistorialIniciales();
    claveEntrada = '';
  });
})();
