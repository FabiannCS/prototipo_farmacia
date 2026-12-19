/* ==========================================================================
   Vista · Inventario
   - Medicamentos: tabla con búsqueda y filtros, detalle con lotes y FEFO
   - Gestión (administrador): registro/edición, ingresos, egresos, vitrinas
     y movimientos. Las reglas viven en Store; aquí solo se pinta y se pide.
   ========================================================================== */

(function () {
  'use strict';

  /* Filtros de la tabla de medicamentos (se conservan al cambiar de pestaña) */
  function filtrosIniciales() {
    return { texto: '', vitrina: '', categoria: '', estado: 'todos', receta: 'todas' };
  }
  function filtrosMovIniciales() {
    return { tipo: '', productoId: '', loteId: '', usuario: '', desde: '', hasta: '' };
  }
  var filtros = filtrosIniciales();
  var filtrosMov = filtrosMovIniciales();
  /* Producto cuya fila se resalta brevemente tras un movimiento de stock. */
  var resaltarId = '';

  var FORMAS = ['tableta', 'cápsula', 'jarabe', 'crema', 'ampolla', 'otro'];
  var UNIDADES_MINIMAS = ['tableta', 'cápsula', 'frasco', 'sobre', 'inhalador', 'ampolla', 'unidad'];
  var UNIDAD_SUGERIDA = {
    tableta: 'tableta', 'cápsula': 'cápsula', jarabe: 'frasco', crema: 'frasco', ampolla: 'ampolla', otro: 'unidad'
  };
  var ESTADOS = {
    ok: { etiqueta: 'Disponible', clase: 'badge--acento' },
    bajo: { etiqueta: 'Stock bajo', clase: 'badge--aviso' },
    agotado: { etiqueta: 'Agotado', clase: 'badge--peligro' },
    inactivo: { etiqueta: 'Inactivo', clase: '' }
  };
  var MOTIVOS = {
    compra: 'Compra', venta: 'Venta', vencido: 'Vencido', 'dañado': 'Dañado',
    ajuste: 'Ajuste', 'devolución': 'Devolución', 'anulación': 'Anulación'
  };
  var MOTIVOS_EGRESO = [
    { valor: 'vencido', etiqueta: 'Vencido' },
    { valor: 'dañado', etiqueta: 'Dañado' },
    { valor: 'ajuste', etiqueta: 'Ajuste de inventario' }
  ];
  var SVG = {
    mas: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    ingreso: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m8 11 4 4 4-4"/><path d="M4.5 19.5h15"/></svg>',
    egreso: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V4"/><path d="m8 8 4-4 4 4"/><path d="M4.5 19.5h15"/></svg>',
    buscar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>',
    vitrina: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 8.5h17v10a1.5 1.5 0 0 1-1.5 1.5H5a1.5 1.5 0 0 1-1.5-1.5z"/><path d="M3 3.5h18v5H3z"/><path d="M10 12.5h4"/></svg>',
    caja: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7.5 12 4l8 3.5v9L12 20l-8-3.5z"/><path d="M4 7.5 12 11l8-3.5M12 11v9"/></svg>',
    alerta: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 3 20h18z"/><path d="M12 10v4M12 17h.01"/></svg>'
  };

  /* ------------------------------------------------------------------------
     Utilidades de presentación
     ------------------------------------------------------------------------ */

  function etiquetaForma(valor) {
    var mapa = { tableta: 'Tableta', 'cápsula': 'Cápsula', jarabe: 'Jarabe', crema: 'Crema', ampolla: 'Ampolla', otro: 'Otro' };
    return mapa[valor] || valor;
  }

  function etiquetaUnidad(valor) {
    return valor ? valor.charAt(0).toUpperCase() + valor.slice(1) : '';
  }

  function nombreCompleto(p) {
    return p.nombre + (p.concentracion ? ' ' + p.concentracion : '');
  }

  function claveEstado(p) {
    return p.activo ? Store.estadoStock(p.id) : 'inactivo';
  }

  function badgeEstado(p) {
    var def = ESTADOS[claveEstado(p)] || ESTADOS.inactivo;
    return '<span class="badge ' + def.clase + '"><span class="badge__punto"></span>' + def.etiqueta + '</span>';
  }

  function badgeReceta(p) {
    return p.requiereReceta
      ? '<span class="badge badge--receta">Requiere receta</span>'
      : '<span class="sin-dato" aria-label="No requiere receta">—</span>';
  }

  function celdaStock(p) {
    var d = Store.desgloseStock(p.id);
    var partes = [];
    if (d.cajas > 0) partes.push(d.cajas + (d.cajas === 1 ? ' caja' : ' cajas'));
    if (d.blisters > 0) partes.push(d.blisters + (d.blisters === 1 ? ' blíster' : ' blísters'));
    if (d.sueltas > 0) partes.push(d.sueltas + (d.sueltas === 1 ? ' suelta' : ' sueltas'));
    return '<span class="celda-stock__total">' + d.unidades + ' ' + UI.esc(Store.plural(p.unidadMinima, d.unidades)) + '</span>' +
      (partes.length ? '<span class="celda-sub">' + UI.esc(partes.join(', ')) + '</span>' : '');
  }

  function diasVencimiento(fecha) {
    var dias = Store.diasHasta(fecha);
    if (dias === 0) return 'Vence hoy';
    if (dias > 0) return 'En ' + dias + (dias === 1 ? ' día' : ' días');
    var abs = Math.abs(dias);
    return 'Vencido hace ' + abs + (abs === 1 ? ' día' : ' días');
  }

  function opciones(lista, valorSeleccionado) {
    return lista.map(function (o) {
      var v = typeof o === 'string' ? o : o.valor;
      var t = typeof o === 'string' ? o : o.etiqueta;
      return '<option value="' + UI.esc(v) + '"' + (String(valorSeleccionado) === String(v) ? ' selected' : '') + '>' +
        UI.esc(t) + '</option>';
    }).join('');
  }

  function valorNumerico(v) {
    if (v === null || v === undefined) return '';
    return String(v);
  }

  /* ------------------------------------------------------------------------
     Render principal y pestañas (los enlaces de pestaña son rutas hash)
     ------------------------------------------------------------------------ */

  window.Router.registrar('inventario', function (contenedor, params, clave) {
    var esAdmin = Auth.puede('inventario.editar');
    var esValores = Auth.puede('inventario.valores');
    var pestana = 'medicamentos';
    if (clave === 'inventario/vitrinas') pestana = 'vitrinas';
    else if (clave === 'inventario/movimientos') pestana = 'movimientos';
    if (!esAdmin) pestana = 'medicamentos';

    var tabs = esAdmin
      ? '<nav class="tabs" aria-label="Secciones de inventario">' +
          '<a class="tab" href="#/inventario"' + (pestana === 'medicamentos' ? ' aria-current="page"' : '') + '>Medicamentos</a>' +
          '<a class="tab" href="#/inventario/vitrinas"' + (pestana === 'vitrinas' ? ' aria-current="page"' : '') + '>Vitrinas</a>' +
          '<a class="tab" href="#/inventario/movimientos"' + (pestana === 'movimientos' ? ' aria-current="page"' : '') + '>Movimientos</a>' +
        '</nav>'
      : '';

    var acciones = '';
    if (pestana === 'medicamentos' && esAdmin) {
      acciones =
        '<div class="page-head__acciones">' +
          '<button type="button" class="btn btn--secundario" data-nuevo-ingreso>' + SVG.ingreso + 'Registrar ingreso</button>' +
          '<button type="button" class="btn btn--secundario" data-nuevo-egreso>' + SVG.egreso + 'Registrar egreso</button>' +
          '<button type="button" class="btn" data-nuevo-medicamento>' + SVG.mas + 'Registrar medicamento</button>' +
        '</div>';
    } else if (pestana === 'vitrinas' && esAdmin) {
      acciones =
        '<div class="page-head__acciones">' +
          '<button type="button" class="btn" data-nueva-vitrina>' + SVG.mas + 'Nueva vitrina</button>' +
        '</div>';
    }

    var descripcion = esAdmin
      ? 'Medicamentos, lotes, stock, ingresos, egresos, vitrinas y movimientos.'
      : 'Consulta de medicamentos, lotes y stock disponible.';

    contenedor.innerHTML =
      '<div class="vista">' +
        '<header class="page-head">' +
          '<div>' +
            '<h1>Inventario</h1>' +
            '<p class="page-head__desc">' + descripcion + '</p>' +
          '</div>' +
          acciones +
        '</header>' +
        tabs +
        '<div class="tab-panel" id="tab-inventario"></div>' +
      '</div>';

    var raiz = contenedor.querySelector('.vista');
    var panel = raiz.querySelector('#tab-inventario');

    if (pestana === 'vitrinas') {
      montarVitrinas(panel, esValores);
    } else if (pestana === 'movimientos') {
      montarMovimientos(panel);
    } else {
      montarMedicamentos(panel, esAdmin);
    }

    /* Delegación de clics: encabezado, filtros, filas y tarjetas */
    raiz.addEventListener('click', function (e) {
      var boton = e.target.closest ? e.target.closest('button') : null;
      if (!boton) return;

      if (boton.hasAttribute('data-nuevo-medicamento')) { abrirFormularioProducto(null); return; }
      if (boton.hasAttribute('data-nuevo-ingreso')) { abrirIngreso(null); return; }
      if (boton.hasAttribute('data-nuevo-egreso')) { abrirEgreso(null); return; }
      if (boton.hasAttribute('data-nueva-vitrina')) { abrirFormularioVitrina(null); return; }
      if (boton.hasAttribute('data-ver')) { abrirDetalle(boton.getAttribute('data-ver')); return; }
      if (boton.hasAttribute('data-editar')) {
        if (!Auth.puede('inventario.editar')) return;
        abrirFormularioProducto(Store.getProducto(boton.getAttribute('data-editar')));
        return;
      }
      if (boton.hasAttribute('data-reactivar')) {
        if (!Auth.puede('inventario.editar')) return;
        reactivarProducto(boton.getAttribute('data-reactivar'));
        return;
      }
      if (boton.hasAttribute('data-vitrina-ver')) {
        filtros = filtrosIniciales();
        filtros.vitrina = boton.getAttribute('data-vitrina-ver');
        Router.ir('inventario');
        return;
      }
      if (boton.hasAttribute('data-vitrina-editar')) {
        if (!Auth.puede('vitrinas.gestionar')) return;
        abrirFormularioVitrina(Store.getAlmacen(boton.getAttribute('data-vitrina-editar')));
        return;
      }
      if (boton.hasAttribute('data-limpiar-med')) { limpiarFiltrosMedicamentos(); return; }
      if (boton.hasAttribute('data-limpiar-mov')) { limpiarFiltrosMovimientos(); return; }
    });
  });

  /* ------------------------------------------------------------------------
     Pestaña Medicamentos
     ------------------------------------------------------------------------ */

  function filtrarProductos() {
    var texto = filtros.texto.trim().toLowerCase();
    return Store.getProductos({ incluirInactivos: true }).filter(function (p) {
      if (filtros.vitrina && p.almacenId !== filtros.vitrina) return false;
      if (filtros.categoria && p.categoria !== filtros.categoria) return false;
      if (filtros.estado !== 'todos' && claveEstado(p) !== filtros.estado) return false;
      if (filtros.receta === 'con' && !p.requiereReceta) return false;
      if (filtros.receta === 'sin' && p.requiereReceta) return false;
      if (texto) {
        var campo = [p.nombre, p.codigo, p.concentracion, p.laboratorio].join(' ').toLowerCase();
        if (campo.indexOf(texto) < 0) return false;
      }
      return true;
    }).sort(function (a, b) {
      return a.nombre.localeCompare(b.nombre, 'es');
    });
  }

  function limpiarFiltrosMedicamentos() {
    filtros = filtrosIniciales();
    var panel = document.getElementById('tab-inventario');
    if (!panel) return;
    var controles = {
      'fm-texto': '', 'fm-vitrina': '', 'fm-categoria': '', 'fm-estado': 'todos', 'fm-receta': 'todas'
    };
    Object.keys(controles).forEach(function (id) {
      var el = panel.querySelector('#' + id);
      if (el) el.value = controles[id];
    });
    pintarMedicamentos(panel, Auth.puede('inventario.editar'));
  }

  function filaMedicamento(p, esAdmin) {
    var acciones = '<button type="button" class="btn btn--secundario btn--chico" data-ver="' + UI.esc(p.id) +
      '" aria-label="Ver detalle de ' + UI.esc(nombreCompleto(p)) + '">Ver</button>';
    if (esAdmin && p.activo) {
      acciones += '<button type="button" class="btn btn--fantasma btn--chico" data-editar="' + UI.esc(p.id) +
        '" aria-label="Editar ' + UI.esc(nombreCompleto(p)) + '">Editar</button>';
    } else if (esAdmin && !p.activo) {
      acciones += '<button type="button" class="btn btn--secundario btn--chico" data-reactivar="' + UI.esc(p.id) +
        '" aria-label="Reactivar ' + UI.esc(nombreCompleto(p)) + '">Reactivar</button>';
    }
    var almacen = Store.getAlmacen(p.almacenId);
    var clases = [];
    if (!p.activo) clases.push('fila-inactiva');
    if (p.id === resaltarId) clases.push('fila-cambiada');
    return '<tr' + (clases.length ? ' class="' + clases.join(' ') + '"' : '') +
      ' data-producto="' + UI.esc(p.id) + '">' +
      '<td>' +
        '<div class="celda-nombre">' +
          '<span class="celda-nombre__principal"><strong>' + UI.esc(p.nombre) + '</strong>' +
            (p.concentracion ? ' <span class="celda-nombre__conc">' + UI.esc(p.concentracion) + '</span>' : '') +
          '</span>' +
          '<span class="celda-sub">' + UI.esc(p.codigo) + ' · ' + UI.esc(p.categoria) + '</span>' +
        '</div>' +
      '</td>' +
      '<td>' + UI.esc(almacen ? almacen.nombre : '—') + '</td>' +
      '<td class="num">' + celdaStock(p) + '</td>' +
      '<td>' + badgeEstado(p) + '</td>' +
      '<td>' + badgeReceta(p) + '</td>' +
      '<td><div class="celda-acciones">' + acciones + '</div></td>' +
    '</tr>';
  }

  function pintarMedicamentos(panel, esAdmin) {
    var lista = filtrarProductos();
    var total = Store.getProductos({ incluirInactivos: true }).length;
    var conteo = panel.querySelector('#med-conteo');
    if (conteo) conteo.textContent = 'Mostrando ' + lista.length + ' de ' + total + ' medicamentos';

    var tbody = panel.querySelector('#med-tbody');
    if (!tbody) return;
    if (!lista.length) {
      resaltarId = '';
      tbody.innerHTML =
        '<tr><td colspan="6">' +
          '<div class="tabla-vacia">' +
            '<span class="tabla-vacia__icono" aria-hidden="true">' + SVG.buscar + '</span>' +
            '<strong>Sin resultados</strong>' +
            '<p>No hay medicamentos que coincidan con los filtros aplicados.</p>' +
            '<button type="button" class="btn btn--secundario btn--chico" data-limpiar-med>Limpiar filtros</button>' +
          '</div>' +
        '</td></tr>';
      return;
    }
    tbody.innerHTML = lista.map(function (p) { return filaMedicamento(p, esAdmin); }).join('');
    resaltarId = '';
  }

  function montarMedicamentos(panel, esAdmin) {
    var vitrinas = Store.getAlmacenes().map(function (a) { return { valor: a.id, etiqueta: a.nombre }; });
    var categorias = Store.getCategorias().map(function (c) { return { valor: c, etiqueta: c }; });

    panel.innerHTML =
      '<div class="filtros" role="search" aria-label="Filtros de medicamentos">' +
        '<div class="campo filtros__buscar">' +
          '<label class="campo__etiqueta" for="fm-texto">Buscar</label>' +
          '<div class="buscador">' + SVG.buscar +
            '<input class="input" id="fm-texto" type="search" placeholder="Nombre, código, concentración o laboratorio" autocomplete="off" value="' + UI.esc(filtros.texto) + '">' +
          '</div>' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="fm-vitrina">Vitrina</label>' +
          '<select class="select" id="fm-vitrina">' + opciones([{ valor: '', etiqueta: 'Todas' }].concat(vitrinas), filtros.vitrina) + '</select>' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="fm-categoria">Categoría</label>' +
          '<select class="select" id="fm-categoria">' + opciones([{ valor: '', etiqueta: 'Todas' }].concat(categorias), filtros.categoria) + '</select>' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="fm-estado">Estado</label>' +
          '<select class="select" id="fm-estado">' +
            opciones([
              { valor: 'todos', etiqueta: 'Todos' },
              { valor: 'ok', etiqueta: 'Disponible' },
              { valor: 'bajo', etiqueta: 'Stock bajo' },
              { valor: 'agotado', etiqueta: 'Agotado' },
              { valor: 'inactivo', etiqueta: 'Inactivo' }
            ], filtros.estado) +
          '</select>' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="fm-receta">Receta</label>' +
          '<select class="select" id="fm-receta">' +
            opciones([
              { valor: 'todas', etiqueta: 'Todas' },
              { valor: 'con', etiqueta: 'Con receta' },
              { valor: 'sin', etiqueta: 'Sin receta' }
            ], filtros.receta) +
          '</select>' +
        '</div>' +
        '<div class="filtros__acciones">' +
          '<button type="button" class="btn btn--fantasma btn--chico" data-limpiar-med>Limpiar filtros</button>' +
        '</div>' +
      '</div>' +

      '<p class="resultado-conteo" id="med-conteo" role="status"></p>' +

      '<div class="tabla-envoltura">' +
        '<table class="tabla tabla--medicamentos">' +
          '<thead>' +
            '<tr>' +
              '<th scope="col">Medicamento</th>' +
              '<th scope="col">Vitrina</th>' +
              '<th scope="col" class="num">Stock disponible</th>' +
              '<th scope="col">Estado</th>' +
              '<th scope="col">Receta</th>' +
              '<th scope="col"><span class="sr-only">Acciones</span></th>' +
            '</tr>' +
          '</thead>' +
          '<tbody id="med-tbody"></tbody>' +
        '</table>' +
      '</div>';

    var texto = panel.querySelector('#fm-texto');
    texto.addEventListener('input', function () {
      filtros.texto = texto.value;
      pintarMedicamentos(panel, esAdmin);
    });
    ['fm-vitrina', 'fm-categoria', 'fm-estado', 'fm-receta'].forEach(function (id) {
      var el = panel.querySelector('#' + id);
      el.addEventListener('change', function () {
        filtros.vitrina = panel.querySelector('#fm-vitrina').value;
        filtros.categoria = panel.querySelector('#fm-categoria').value;
        filtros.estado = panel.querySelector('#fm-estado').value;
        filtros.receta = panel.querySelector('#fm-receta').value;
        pintarMedicamentos(panel, esAdmin);
      });
    });

    pintarMedicamentos(panel, esAdmin);
  }

  /* ------------------------------------------------------------------------
     Detalle del medicamento (datos, presentaciones y lotes en orden FEFO)
     ------------------------------------------------------------------------ */

  function usuarioActual() {
    var s = Auth.sesion();
    return s ? s.nombre : 'Sistema';
  }

  function enfocar(selector) {
    var el = document.querySelector('#vista ' + selector);
    if (el && typeof el.focus === 'function') {
      el.focus();
      if (typeof el.scrollIntoView === 'function') el.scrollIntoView({ block: 'nearest' });
    }
  }

  function datoDetalle(etiqueta, valorHtml) {
    return '<div class="dato"><dt>' + UI.esc(etiqueta) + '</dt><dd>' + valorHtml + '</dd></div>';
  }

  function abrirDetalle(productoId) {
    var p = Store.getProducto(productoId);
    if (!p) {
      UI.toast('El medicamento ya no está disponible.', 'error');
      Router.render();
      return;
    }

    var esAdmin = Auth.puede('inventario.editar');
    var verValores = Auth.puede('inventario.valores');
    var almacen = Store.getAlmacen(p.almacenId);
    var lotes = Store.getLotes(p.id);
    var disponibles = Store.getLotesDisponibles(p.id);
    var primeroId = disponibles.length ? disponibles[0].id : null;
    var valorStock = 0;
    lotes.forEach(function (l) {
      if (!Store.esVencido(l)) valorStock += l.cantidadActual * l.precioCompraUnitario;
    });

    var presentaciones = Store.presentaciones(p).map(function (pres) {
      var detalle = pres.clave === 'unidad' ? '' :
        ' <span class="celda-sub">(' + pres.unidades + ' ' + UI.esc(Store.plural(p.unidadMinima, pres.unidades)) + ')</span>';
      return '<li><span>' + UI.esc(pres.etiqueta) + detalle + '</span><strong class="num">' + UI.bs(pres.precio) + '</strong></li>';
    }).join('');

    var filasLotes = lotes.map(function (l) {
      var estado = Store.estadoLote(l);
      var badges = '';
      if (l.id === primeroId) badges += '<span class="badge badge--acento">Sale primero</span>';
      if (estado === 'vencido') badges += '<span class="badge badge--peligro">Vencido</span>';
      else if (estado === 'por-vencer') badges += '<span class="badge badge--aviso">Por vencer</span>';
      else if (estado === 'agotado') badges += '<span class="badge">Agotado</span>';

      var celdas =
        '<td><div class="celda-nombre"><strong>' + UI.esc(l.numeroLote) + '</strong>' +
          (badges ? '<span class="celda-badges">' + badges + '</span>' : '') +
        '</div></td>' +
        '<td><span class="num">' + UI.fechaCorta(l.fechaVencimiento) + '</span>' +
          '<span class="celda-sub">' + UI.esc(diasVencimiento(l.fechaVencimiento)) + '</span></td>' +
        '<td class="num"><span class="celda-stock__total">' + l.cantidadActual + ' ' + UI.esc(Store.plural(p.unidadMinima, l.cantidadActual)) + '</span>' +
          '<span class="celda-sub">de ' + l.cantidadInicial + ' iniciales</span></td>';

      if (verValores) {
        celdas += '<td class="num">' + UI.bs(l.precioCompraUnitario) + '</td>';
      }
      if (esAdmin) {
        celdas += '<td><div class="celda-acciones">' +
          (p.activo && l.cantidadActual > 0
            ? '<button type="button" class="btn btn--secundario btn--chico" data-egresar-lote="' + UI.esc(l.id) +
              '" aria-label="Registrar egreso del lote ' + UI.esc(l.numeroLote) + '">Egresar</button>'
            : '<span class="sin-dato">—</span>') +
        '</div></td>';
      }
      return '<tr' + (l.id === primeroId ? ' class="fila-primero"' : '') + '>' + celdas + '</tr>';
    }).join('');

    var tablaLotes = lotes.length
      ? '<div class="tabla-envoltura">' +
          '<table class="tabla tabla--lotes">' +
            '<thead><tr>' +
              '<th scope="col">Lote</th>' +
              '<th scope="col">Vencimiento</th>' +
              '<th scope="col" class="num">Stock actual</th>' +
              (verValores ? '<th scope="col" class="num">Precio compra</th>' : '') +
              (esAdmin ? '<th scope="col"><span class="sr-only">Acciones</span></th>' : '') +
            '</tr></thead>' +
            '<tbody>' + filasLotes + '</tbody>' +
          '</table>' +
        '</div>'
      : '<div class="empty empty--compacta">' +
          '<span class="empty__icono" aria-hidden="true">' + SVG.caja + '</span>' +
          '<h3>Sin lotes registrados</h3>' +
          '<p>Cuando registres un ingreso aparecerá aquí con su vencimiento y stock.</p>' +
        '</div>';

    var contenido =
      '<dl class="datos-grid">' +
        datoDetalle('Código', '<span class="num">' + UI.esc(p.codigo) + '</span>') +
        datoDetalle('Categoría', UI.esc(p.categoria)) +
        datoDetalle('Forma', UI.esc(etiquetaForma(p.forma))) +
        datoDetalle('Concentración', UI.esc(p.concentracion || '—')) +
        datoDetalle('Laboratorio', UI.esc(p.laboratorio || '—')) +
        datoDetalle('Vitrina', UI.esc(almacen ? almacen.nombre : '—')) +
        datoDetalle('Estado', badgeEstado(p)) +
        datoDetalle('Receta', badgeReceta(p)) +
      '</dl>' +
      (p.descripcion ? '<p class="detalle__desc">' + UI.esc(p.descripcion) + '</p>' : '') +
      '<section class="detalle__bloque">' +
        '<h3>Presentaciones y precios de venta</h3>' +
        '<ul class="precios">' + presentaciones + '</ul>' +
        (verValores
          ? '<p class="detalle__valor"><span>Valor del stock disponible a precio de compra</span><strong class="num">' + UI.bs(valorStock) + '</strong></p>'
          : '') +
      '</section>' +
      '<section class="detalle__bloque">' +
        '<h3>Lotes y vencimientos <span class="conteo">(' + lotes.length + ')</span></h3>' +
        (lotes.length ? '<p class="detalle__ayuda">Ordenados por fecha de vencimiento. El lote marcado como «Sale primero» se descuenta antes en cada venta (FEFO).</p>' : '') +
        tablaLotes +
      '</section>';

    var pie = '';
    if (esAdmin) {
      pie += p.activo
        ? '<button type="button" class="btn btn--peligro empuja-derecha" data-detalle-desactivar>Desactivar</button>'
        : '<button type="button" class="btn empuja-derecha" data-detalle-reactivar>Reactivar</button>';
      pie += '<button type="button" class="btn btn--secundario" data-detalle-editar>Editar</button>';
    }
    pie += '<button type="button" class="btn btn--secundario" data-modal-cerrar>Cerrar</button>';
    if (esAdmin && p.activo) {
      pie += '<button type="button" class="btn" data-detalle-ingreso>' + SVG.ingreso + 'Registrar ingreso</button>';
    }

    var modal = UI.modal({
      titulo: nombreCompleto(p),
      descripcion: p.codigo + ' · ' + (almacen ? almacen.nombre : 'Sin vitrina'),
      clase: 'modal--ancho',
      contenido: contenido,
      pie: pie
    });

    modal.elemento.querySelectorAll('[data-egresar-lote]').forEach(function (boton) {
      boton.addEventListener('click', function () {
        var loteId = boton.getAttribute('data-egresar-lote');
        modal.cerrar();
        abrirEgreso({ productoId: p.id, loteId: loteId });
      });
    });

    var bEditar = modal.elemento.querySelector('[data-detalle-editar]');
    if (bEditar) {
      bEditar.addEventListener('click', function () {
        modal.cerrar();
        abrirFormularioProducto(p);
      });
    }
    var bDesactivar = modal.elemento.querySelector('[data-detalle-desactivar]');
    if (bDesactivar) {
      bDesactivar.addEventListener('click', function () {
        modal.cerrar();
        confirmarDesactivar(p.id);
      });
    }
    var bReactivar = modal.elemento.querySelector('[data-detalle-reactivar]');
    if (bReactivar) {
      bReactivar.addEventListener('click', function () {
        modal.cerrar();
        reactivarProducto(p.id);
      });
    }
    var bIngreso = modal.elemento.querySelector('[data-detalle-ingreso]');
    if (bIngreso) {
      bIngreso.addEventListener('click', function () {
        modal.cerrar();
        abrirIngreso({ productoId: p.id });
      });
    }
  }

  function reactivarProducto(id) {
    if (!Auth.puede('inventario.editar')) return;
    var r = Store.cambiarActivoProducto(id, true);
    if (!r.ok) { UI.toast(r.error, 'error'); return; }
    UI.toast('Medicamento reactivado: ' + nombreCompleto(r.producto) + '.', 'exito');
    Router.render();
    enfocar('[data-ver="' + id + '"]');
  }

  function confirmarDesactivar(productoId) {
    if (!Auth.puede('inventario.editar')) return;
    var p = Store.getProducto(productoId);
    if (!p) return;
    var modal = UI.modal({
      titulo: 'Desactivar medicamento',
      descripcion: nombreCompleto(p),
      contenido: '<p class="modal__texto">Dejará de estar disponible para nuevas ventas y en los avisos de inventario. ' +
        'Sus lotes y su stock se conservan, y puedes reactivarlo cuando quieras.</p>',
      pie: '<button type="button" class="btn btn--secundario" data-modal-cerrar>Cancelar</button>' +
        '<button type="button" class="btn btn--peligro" data-confirmar-desactivar>Desactivar</button>'
    });
    modal.elemento.querySelector('[data-confirmar-desactivar]').addEventListener('click', function () {
      var r = Store.cambiarActivoProducto(productoId, false);
      if (!r.ok) { UI.toast(r.error, 'error'); return; }
      modal.cerrar();
      UI.toast('Medicamento desactivado: ' + nombreCompleto(r.producto) + '.', 'exito');
      Router.render();
      enfocar('[data-ver="' + productoId + '"]');
    });
  }

  /* ------------------------------------------------------------------------
     Formulario de registro / edición de medicamento
     ------------------------------------------------------------------------ */

  function abrirFormularioProducto(producto) {
    if (!Auth.puede('inventario.editar')) return;
    var esNuevo = !producto;
    if (!esNuevo && !Store.getProducto(producto.id)) {
      UI.toast('El medicamento ya no está disponible.', 'error');
      Router.render();
      return;
    }

    var p = producto || null;
    var precios = p && p.precios ? p.precios : {};
    var categorias = Store.getCategorias();
    var almacenes = Store.getAlmacenes().map(function (a) { return { valor: a.id, etiqueta: a.nombre }; });
    var categoriaActual = p ? p.categoria : '';
    var almacenActual = p ? p.almacenId : (almacenes[0] ? almacenes[0].valor : '');
    var formaActual = p ? p.forma : 'tableta';
    var unidadActual = p ? p.unidadMinima : 'tableta';
    var hoy = Store.hoyISO();

    var html =
      '<form class="formulario" id="form-producto" novalidate>' +

        '<fieldset class="bloque-form">' +
          '<legend>Datos generales</legend>' +
          '<div class="form-grid">' +
            '<div class="campo form-grid__ancho">' +
              '<label class="campo__etiqueta" for="fp-nombre">Nombre <span class="req" aria-hidden="true">*</span></label>' +
              '<input class="input" id="fp-nombre" type="text" maxlength="80" autocomplete="off" required value="' + UI.esc(p ? p.nombre : '') + '" placeholder="Ej.: Paracetamol">' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-categoria">Categoría <span class="req" aria-hidden="true">*</span></label>' +
              '<select class="select" id="fp-categoria" required>' +
                '<option value="">Selecciona una categoría</option>' +
                opciones(categorias, categoriaActual) +
              '</select>' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-forma">Forma farmacéutica <span class="req" aria-hidden="true">*</span></label>' +
              '<select class="select" id="fp-forma" required>' +
                opciones(FORMAS.map(function (f) { return { valor: f, etiqueta: etiquetaForma(f) }; }), formaActual) +
              '</select>' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-vitrina">Vitrina <span class="req" aria-hidden="true">*</span></label>' +
              '<select class="select" id="fp-vitrina" required>' +
                (esNuevo ? '<option value="">Selecciona una vitrina</option>' : '') +
                opciones(almacenes, almacenActual) +
              '</select>' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-codigo">Código' + (esNuevo ? ' <span class="opcional">(opcional)</span>' : ' <span class="req" aria-hidden="true">*</span>') + '</label>' +
              '<input class="input" id="fp-codigo" type="text" maxlength="24" autocomplete="off"' + (esNuevo ? '' : ' required') + ' value="' + UI.esc(p ? p.codigo : '') + '" placeholder="' + (esNuevo ? 'Se genera automáticamente' : '') + '">' +
              (esNuevo ? '<span class="campo__pista">Si lo dejas vacío se asigna uno solo.</span>' : '') +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-concentracion">Concentración <span class="opcional">(opcional)</span></label>' +
              '<input class="input" id="fp-concentracion" type="text" maxlength="60" autocomplete="off" value="' + UI.esc(p ? p.concentracion : '') + '" placeholder="Ej.: 500 mg">' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-laboratorio">Laboratorio <span class="opcional">(opcional)</span></label>' +
              '<input class="input" id="fp-laboratorio" type="text" maxlength="60" autocomplete="off" value="' + UI.esc(p ? p.laboratorio : '') + '" placeholder="Ej.: Genérico">' +
            '</div>' +
            '<div class="campo form-grid__ancho">' +
              '<label class="campo__etiqueta" for="fp-descripcion">Descripción <span class="opcional">(opcional)</span></label>' +
              '<textarea class="textarea" id="fp-descripcion" rows="2" maxlength="240" placeholder="Uso o indicación breve">' + UI.esc(p ? p.descripcion : '') + '</textarea>' +
            '</div>' +
          '</div>' +
        '</fieldset>' +

        '<fieldset class="bloque-form">' +
          '<legend>Presentación y precios</legend>' +
          '<div class="form-grid">' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-unidad">Unidad mínima <span class="req" aria-hidden="true">*</span></label>' +
              '<select class="select" id="fp-unidad" required>' +
                opciones(UNIDADES_MINIMAS.map(function (u) { return { valor: u, etiqueta: etiquetaUnidad(u) }; }), unidadActual) +
              '</select>' +
              '<span class="campo__pista">Unidad en la que se descuenta el stock.</span>' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-precio-unidad">Precio por unidad (Bs) <span class="req" aria-hidden="true">*</span></label>' +
              '<input class="input num" id="fp-precio-unidad" type="number" inputmode="decimal" step="0.01" min="0.01" required value="' + UI.esc(valorNumerico(precios.unidad)) + '" placeholder="0.00">' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-upb">Unidades por blíster <span class="opcional">(opcional)</span></label>' +
              '<input class="input num" id="fp-upb" type="number" inputmode="numeric" step="1" min="2" value="' + UI.esc(valorNumerico(p ? p.unidadesPorBlister : null)) + '" placeholder="Ej.: 10">' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-precio-blister">Precio por blíster (Bs) <span class="opcional">(opcional)</span></label>' +
              '<input class="input num" id="fp-precio-blister" type="number" inputmode="decimal" step="0.01" min="0.01" value="' + UI.esc(valorNumerico(precios.blister)) + '" placeholder="0.00">' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-upc">Unidades por caja <span class="opcional">(opcional)</span></label>' +
              '<input class="input num" id="fp-upc" type="number" inputmode="numeric" step="1" min="2" value="' + UI.esc(valorNumerico(p ? p.unidadesPorCaja : null)) + '" placeholder="Ej.: 100">' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-precio-caja">Precio por caja (Bs) <span class="opcional">(opcional)</span></label>' +
              '<input class="input num" id="fp-precio-caja" type="number" inputmode="decimal" step="0.01" min="0.01" value="' + UI.esc(valorNumerico(precios.caja)) + '" placeholder="0.00">' +
            '</div>' +
            '<p class="campo__pista form-grid__ancho">Para vender por blíster o por caja, completa las unidades y el precio de esa presentación; si no, déjalos vacíos.</p>' +
          '</div>' +
        '</fieldset>' +

        '<fieldset class="bloque-form">' +
          '<legend>Control de stock</legend>' +
          '<div class="form-grid">' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fp-stock-minimo">Stock mínimo <span class="req" aria-hidden="true">*</span></label>' +
              '<input class="input num" id="fp-stock-minimo" type="number" inputmode="numeric" step="1" min="0" required value="' + UI.esc(p ? String(p.stockMinimo) : '') + '" placeholder="Ej.: 30">' +
              '<span class="campo__pista" id="fp-pista-unidad"></span>' +
            '</div>' +
            '<div class="campo">' +
              '<label class="check" for="fp-receta">' +
                '<input type="checkbox" id="fp-receta"' + (p && p.requiereReceta ? ' checked' : '') + '>' +
                '<span>Requiere receta médica</span>' +
              '</label>' +
              '<span class="campo__pista">Muestra la etiqueta en inventario y pide verificar la receta al vender.</span>' +
            '</div>' +
          '</div>' +
        '</fieldset>' +

        (esNuevo
          ? '<fieldset class="bloque-form">' +
              '<legend>Primer lote <span class="opcional">(opcional)</span></legend>' +
              '<p class="bloque-form__ayuda">Si empiezas a llenar esta sección, la cantidad y la fecha de vencimiento pasan a ser obligatorias. ' +
                'Si no indicas número de lote, se genera automáticamente.</p>' +
              '<div class="form-grid">' +
                '<div class="campo">' +
                  '<label class="campo__etiqueta" for="fp-lote-numero">Número de lote <span class="opcional">(opcional)</span></label>' +
                  '<input class="input" id="fp-lote-numero" type="text" maxlength="30" autocomplete="off" placeholder="Se genera automáticamente">' +
                '</div>' +
                '<div class="campo">' +
                  '<label class="campo__etiqueta" for="fp-lote-cantidad">Cantidad (en <span data-unidad-texto>tabletas</span>)</label>' +
                  '<input class="input num" id="fp-lote-cantidad" type="number" inputmode="numeric" step="1" min="1" placeholder="Ej.: 100">' +
                '</div>' +
                '<div class="campo">' +
                  '<label class="campo__etiqueta" for="fp-lote-vencimiento">Fecha de vencimiento</label>' +
                  '<input class="input" id="fp-lote-vencimiento" type="date" min="' + hoy + '">' +
                '</div>' +
                '<div class="campo">' +
                  '<label class="campo__etiqueta" for="fp-lote-precio">Precio de compra por unidad (Bs) <span class="opcional">(opcional)</span></label>' +
                  '<input class="input num" id="fp-lote-precio" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0.00">' +
                '</div>' +
              '</div>' +
            '</fieldset>'
          : '') +

        '<p class="form-error" id="fp-error" role="alert" hidden></p>' +
      '</form>';

    var modal = UI.modal({
      titulo: esNuevo ? 'Registrar medicamento' : 'Editar medicamento',
      descripcion: esNuevo
        ? 'Los campos con * son obligatorios. El código y el primer lote son opcionales.'
        : 'Actualiza los datos del medicamento. Los lotes y el stock no se modifican desde aquí.',
      clase: 'modal--ancho',
      contenido: html,
      pie: '<button type="button" class="btn btn--secundario" data-modal-cerrar>Cancelar</button>' +
        '<button type="submit" form="form-producto" class="btn">' + (esNuevo ? 'Registrar medicamento' : 'Guardar cambios') + '</button>'
    });

    var form = modal.elemento.querySelector('#form-producto');
    var error = modal.elemento.querySelector('#fp-error');

    function val(id) {
      var el = modal.elemento.querySelector('#' + id);
      return el ? el.value : '';
    }

    function mostrarError(mensaje) {
      error.textContent = mensaje;
      error.hidden = false;
      if (typeof error.scrollIntoView === 'function') error.scrollIntoView({ block: 'nearest' });
    }

    var unidadSel = modal.elemento.querySelector('#fp-unidad');
    var formaSel = modal.elemento.querySelector('#fp-forma');
    var pistaUnidad = modal.elemento.querySelector('#fp-pista-unidad');
    var unidadTocada = !esNuevo;

    function actualizarPistasUnidad() {
      var u = unidadSel.value;
      var plural = Store.plural(u, 2);
      pistaUnidad.textContent = 'En ' + plural + '. Avisa cuando el stock esté entre 1 y este valor.';
      modal.elemento.querySelectorAll('[data-unidad-texto]').forEach(function (nodo) {
        nodo.textContent = plural;
      });
    }

    unidadSel.addEventListener('change', function () {
      unidadTocada = true;
      actualizarPistasUnidad();
    });
    if (esNuevo) {
      formaSel.addEventListener('change', function () {
        if (!unidadTocada) unidadSel.value = UNIDAD_SUGERIDA[formaSel.value] || 'tableta';
        actualizarPistasUnidad();
      });
    }
    actualizarPistasUnidad();

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var datos = {
        nombre: val('fp-nombre'),
        codigo: val('fp-codigo'),
        categoria: val('fp-categoria'),
        forma: val('fp-forma'),
        concentracion: val('fp-concentracion'),
        laboratorio: val('fp-laboratorio'),
        descripcion: val('fp-descripcion'),
        almacenId: val('fp-vitrina'),
        unidadMinima: val('fp-unidad'),
        precios: {
          unidad: val('fp-precio-unidad'),
          blister: val('fp-precio-blister'),
          caja: val('fp-precio-caja')
        },
        unidadesPorBlister: val('fp-upb'),
        unidadesPorCaja: val('fp-upc'),
        stockMinimo: val('fp-stock-minimo'),
        requiereReceta: modal.elemento.querySelector('#fp-receta').checked
      };
      if (esNuevo) {
        datos.primerLote = {
          numeroLote: val('fp-lote-numero'),
          cantidad: val('fp-lote-cantidad'),
          fechaVencimiento: val('fp-lote-vencimiento'),
          precioCompraUnitario: val('fp-lote-precio')
        };
      }

      var r = esNuevo
        ? Store.crearProducto(datos, usuarioActual())
        : Store.editarProducto(p.id, datos);

      if (!r.ok) {
        mostrarError(r.error);
        return;
      }

      modal.cerrar();
      if (esNuevo) {
        filtros = filtrosIniciales();
        resaltarId = r.producto.id;
        UI.toast('Medicamento registrado: ' + nombreCompleto(r.producto) +
          (r.lote ? ' con su primer lote.' : ' (sin lotes por ahora).'), 'exito');
      } else {
        UI.toast('Medicamento actualizado: ' + nombreCompleto(r.producto) + '.', 'exito');
      }
      Router.render();
      enfocar('[data-ver="' + r.producto.id + '"]');
    });
  }

  /* ------------------------------------------------------------------------
     Registrar ingreso (lote nuevo o existente)
     ------------------------------------------------------------------------ */

  function productosSeleccionables() {
    return Store.getProductos().slice().sort(function (a, b) {
      return nombreCompleto(a).localeCompare(nombreCompleto(b), 'es');
    });
  }

  function abrirIngreso(prefill) {
    if (!Auth.puede('inventario.ingresos')) return;
    prefill = prefill || {};
    var productos = productosSeleccionables();
    var prodInicial = '';
    if (prefill.productoId) {
      var candidato = Store.getProducto(prefill.productoId);
      if (candidato && candidato.activo) prodInicial = candidato.id;
    }
    var hoy = Store.hoyISO();

    var html =
      '<form class="formulario" id="form-ingreso" novalidate>' +
        '<fieldset class="bloque-form">' +
          '<legend>Medicamento y cantidad</legend>' +
          '<div class="form-grid">' +
            '<div class="campo form-grid__ancho">' +
              '<label class="campo__etiqueta" for="fi-producto">Medicamento <span class="req" aria-hidden="true">*</span></label>' +
              '<select class="select" id="fi-producto" required>' +
                '<option value="">Selecciona un medicamento</option>' +
                opciones(productos.map(function (p) {
                  return { valor: p.id, etiqueta: nombreCompleto(p) + ' (' + p.codigo + ')' };
                }), prodInicial) +
              '</select>' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fi-presentacion">Presentación <span class="req" aria-hidden="true">*</span></label>' +
              '<select class="select" id="fi-presentacion" required disabled></select>' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fi-cantidad">Cantidad <span class="req" aria-hidden="true">*</span></label>' +
              '<input class="input num" id="fi-cantidad" type="number" inputmode="numeric" step="1" min="1" required placeholder="Ej.: 2">' +
              '<span class="campo__pista" id="fi-equivalencia">Elige un medicamento para ver su equivalencia en unidades mínimas.</span>' +
            '</div>' +
          '</div>' +
        '</fieldset>' +

        '<fieldset class="bloque-form">' +
          '<legend>Lote y compra</legend>' +
          '<div class="opciones-radio" role="radiogroup" aria-label="Tipo de lote">' +
            '<label class="check"><input type="radio" name="fi-modo" value="nuevo" checked><span>Lote nuevo</span></label>' +
            '<label class="check" id="fi-modo-existente"><input type="radio" name="fi-modo" value="existente" disabled><span>Agregar a un lote existente</span></label>' +
          '</div>' +
          '<div class="form-grid" id="fi-bloque-nuevo">' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fi-lote-numero">Número de lote <span class="opcional">(opcional)</span></label>' +
              '<input class="input" id="fi-lote-numero" type="text" maxlength="30" autocomplete="off" placeholder="Se genera automáticamente">' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fi-vencimiento">Fecha de vencimiento <span class="req" aria-hidden="true">*</span></label>' +
              '<input class="input" id="fi-vencimiento" type="date" min="' + hoy + '" required>' +
            '</div>' +
          '</div>' +
          '<div class="form-grid" id="fi-bloque-existente" hidden>' +
            '<div class="campo form-grid__ancho">' +
              '<label class="campo__etiqueta" for="fi-lote">Lote existente <span class="req" aria-hidden="true">*</span></label>' +
              '<select class="select" id="fi-lote"></select>' +
              '<span class="campo__pista" id="fi-lote-info"></span>' +
            '</div>' +
          '</div>' +
          '<div class="form-grid">' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fi-precio">Precio de compra por unidad (Bs) <span class="opcional">(opcional)</span></label>' +
              '<input class="input num" id="fi-precio" type="number" inputmode="decimal" step="0.01" min="0" placeholder="0.00">' +
              '<span class="campo__pista">En un lote nuevo, vacío equivale a 0. En uno existente, vacío mantiene su precio actual.</span>' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fi-referencia">Referencia <span class="opcional">(opcional)</span></label>' +
              '<input class="input" id="fi-referencia" type="text" maxlength="40" autocomplete="off" placeholder="Ej.: FAC-1024">' +
            '</div>' +
          '</div>' +
        '</fieldset>' +

        '<p class="form-error" id="fi-error" role="alert" hidden></p>' +
      '</form>';

    var modal = UI.modal({
      titulo: 'Registrar ingreso',
      descripcion: 'Suma stock a un lote nuevo o existente. Los campos con * son obligatorios.',
      clase: 'modal--ancho',
      contenido: html,
      pie: '<button type="button" class="btn btn--secundario" data-modal-cerrar>Cancelar</button>' +
        '<button type="submit" form="form-ingreso" class="btn">Registrar ingreso</button>'
    });

    var form = modal.elemento.querySelector('#form-ingreso');
    var error = modal.elemento.querySelector('#fi-error');
    var selProducto = modal.elemento.querySelector('#fi-producto');
    var selPresentacion = modal.elemento.querySelector('#fi-presentacion');
    var inCantidad = modal.elemento.querySelector('#fi-cantidad');
    var equivalencia = modal.elemento.querySelector('#fi-equivalencia');
    var opcionExistente = modal.elemento.querySelector('#fi-modo-existente');
    var radioExistente = opcionExistente.querySelector('input');
    var radioNuevo = modal.elemento.querySelector('input[name="fi-modo"][value="nuevo"]');
    var bloqueNuevo = modal.elemento.querySelector('#fi-bloque-nuevo');
    var bloqueExistente = modal.elemento.querySelector('#fi-bloque-existente');
    var selLote = modal.elemento.querySelector('#fi-lote');
    var loteInfo = modal.elemento.querySelector('#fi-lote-info');
    var inVencimiento = modal.elemento.querySelector('#fi-vencimiento');
    var producto = null;

    function val(id) {
      var el = modal.elemento.querySelector('#' + id);
      return el ? el.value : '';
    }

    function mostrarError(mensaje) {
      error.textContent = mensaje;
      error.hidden = false;
      if (typeof error.scrollIntoView === 'function') error.scrollIntoView({ block: 'nearest' });
    }

    function modo() {
      return radioExistente.checked && !radioExistente.disabled ? 'existente' : 'nuevo';
    }

    function actualizarEquivalencia() {
      if (!producto) {
        equivalencia.textContent = 'Elige un medicamento para ver su equivalencia en unidades mínimas.';
        return;
      }
      var pres = selPresentacion.value || 'unidad';
      var unidades = Store.aUnidades(producto, pres, inCantidad.value);
      if (unidades !== null) {
        equivalencia.textContent = 'Equivale a ' + unidades + ' ' + Store.plural(producto.unidadMinima, unidades) + '.';
      } else {
        var nombrePres = { unidad: 'unidades', blister: 'blísters', caja: 'cajas' }[pres] || 'unidades';
        equivalencia.textContent = 'Cantidad en ' + nombrePres + '; el stock se guarda en ' + Store.plural(producto.unidadMinima, 2) + '.';
      }
    }

    function actualizarInfoLote() {
      if (modo() !== 'existente') { loteInfo.textContent = ''; return; }
      var l = selLote.value ? Store.getLote(selLote.value) : null;
      if (!l || !producto) {
        loteInfo.textContent = 'Selecciona el lote al que quieres sumar stock.';
        return;
      }
      loteInfo.textContent = 'Vence el ' + UI.fechaCorta(l.fechaVencimiento) + ' · Stock actual: ' +
        l.cantidadActual + ' ' + Store.plural(producto.unidadMinima, l.cantidadActual) + '.';
    }

    function actualizarModo() {
      var m = modo();
      bloqueNuevo.hidden = m !== 'nuevo';
      bloqueExistente.hidden = m !== 'existente';
      inVencimiento.required = m === 'nuevo';
      selLote.required = m === 'existente';
      actualizarInfoLote();
    }

    function cargarProducto() {
      producto = selProducto.value ? Store.getProducto(selProducto.value) : null;
      radioNuevo.checked = true;
      if (!producto) {
        selPresentacion.innerHTML = '<option value="">—</option>';
        selPresentacion.disabled = true;
        opcionExistente.hidden = true;
        radioExistente.disabled = true;
        selLote.innerHTML = '';
        actualizarModo();
        actualizarEquivalencia();
        return;
      }

      selPresentacion.disabled = false;
      selPresentacion.innerHTML = Store.presentaciones(producto).map(function (pr) {
        var etiqueta = pr.etiqueta + (pr.clave === 'unidad' ? '' :
          ' (' + pr.unidades + ' ' + Store.plural(producto.unidadMinima, pr.unidades) + ')');
        return '<option value="' + UI.esc(pr.clave) + '">' + UI.esc(etiqueta) + '</option>';
      }).join('');

      var lotes = Store.getLotes(producto.id).filter(function (l) { return !Store.esVencido(l); });
      if (lotes.length) {
        opcionExistente.hidden = false;
        radioExistente.disabled = false;
        selLote.innerHTML = lotes.map(function (l) {
          return '<option value="' + UI.esc(l.id) + '">' + UI.esc(l.numeroLote) + ' — vence ' +
            UI.fechaCorta(l.fechaVencimiento) + ' (' + l.cantidadActual + ' ' +
            UI.esc(Store.plural(producto.unidadMinima, l.cantidadActual)) + ')</option>';
        }).join('');
        selLote.value = lotes[0].id;
      } else {
        opcionExistente.hidden = true;
        radioExistente.disabled = true;
        selLote.innerHTML = '';
      }
      actualizarModo();
      actualizarEquivalencia();
    }

    selProducto.addEventListener('change', cargarProducto);
    selPresentacion.addEventListener('change', actualizarEquivalencia);
    inCantidad.addEventListener('input', actualizarEquivalencia);
    radioNuevo.addEventListener('change', actualizarModo);
    radioExistente.addEventListener('change', actualizarModo);
    selLote.addEventListener('change', actualizarInfoLote);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var datos = {
        productoId: selProducto.value,
        presentacion: selPresentacion.value,
        cantidad: val('fi-cantidad'),
        precioCompraUnitario: val('fi-precio'),
        referencia: val('fi-referencia'),
        usuario: usuarioActual()
      };
      if (modo() === 'existente') {
        datos.loteId = selLote.value;
      } else {
        datos.numeroLote = val('fi-lote-numero');
        datos.fechaVencimiento = val('fi-vencimiento');
      }

      var r = Store.registrarIngreso(datos);
      if (!r.ok) { mostrarError(r.error); return; }

      modal.cerrar();
      resaltarId = r.producto.id;
      UI.toast('Ingreso registrado: +' + r.unidades + ' ' +
        Store.plural(r.producto.unidadMinima, r.unidades) + ' de ' + nombreCompleto(r.producto) +
        ' (lote ' + r.lote.numeroLote + ').', 'exito');
      Router.render();
      enfocar('[data-ver="' + r.producto.id + '"]');
    });

    cargarProducto();
  }

  /* ------------------------------------------------------------------------
     Registrar egreso (siempre desde un lote concreto)
     ------------------------------------------------------------------------ */

  function abrirEgreso(prefill) {
    if (!Auth.puede('inventario.ingresos')) return;
    prefill = prefill || {};
    var productos = productosSeleccionables();
    var prodInicial = '';
    if (prefill.productoId) {
      var candidato = Store.getProducto(prefill.productoId);
      if (candidato && candidato.activo) prodInicial = candidato.id;
    }

    var html =
      '<form class="formulario" id="form-egreso" novalidate>' +
        '<fieldset class="bloque-form">' +
          '<legend>Medicamento y lote</legend>' +
          '<div class="form-grid">' +
            '<div class="campo form-grid__ancho">' +
              '<label class="campo__etiqueta" for="fe-producto">Medicamento <span class="req" aria-hidden="true">*</span></label>' +
              '<select class="select" id="fe-producto" required>' +
                '<option value="">Selecciona un medicamento</option>' +
                opciones(productos.map(function (p) {
                  return { valor: p.id, etiqueta: nombreCompleto(p) + ' (' + p.codigo + ')' };
                }), prodInicial) +
              '</select>' +
            '</div>' +
            '<div class="campo form-grid__ancho">' +
              '<label class="campo__etiqueta" for="fe-lote">Lote <span class="req" aria-hidden="true">*</span></label>' +
              '<select class="select" id="fe-lote" required disabled></select>' +
              '<span class="campo__pista" id="fe-lote-info">Elige un medicamento para ver sus lotes con stock.</span>' +
            '</div>' +
          '</div>' +
        '</fieldset>' +

        '<fieldset class="bloque-form">' +
          '<legend>Cantidad y motivo</legend>' +
          '<div class="form-grid">' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fe-cantidad">Cantidad (en <span id="fe-unidad-texto">unidades mínimas</span>) <span class="req" aria-hidden="true">*</span></label>' +
              '<input class="input num" id="fe-cantidad" type="number" inputmode="numeric" step="1" min="1" required>' +
              '<span class="campo__pista" id="fe-max">Máximo según el lote seleccionado.</span>' +
            '</div>' +
            '<div class="campo">' +
              '<label class="campo__etiqueta" for="fe-motivo">Motivo <span class="req" aria-hidden="true">*</span></label>' +
              '<select class="select" id="fe-motivo" required>' +
                '<option value="">Selecciona un motivo</option>' +
                opciones(MOTIVOS_EGRESO, '') +
              '</select>' +
            '</div>' +
            '<div class="campo form-grid__ancho">' +
              '<label class="campo__etiqueta" for="fe-observacion">Observación <span class="opcional">(opcional)</span></label>' +
              '<textarea class="textarea" id="fe-observacion" rows="2" maxlength="240" placeholder="Detalle del egreso"></textarea>' +
            '</div>' +
          '</div>' +
        '</fieldset>' +

        '<p class="form-error" id="fe-error" role="alert" hidden></p>' +
      '</form>';

    var modal = UI.modal({
      titulo: 'Registrar egreso',
      descripcion: 'Descuenta stock de un lote concreto (vencido, dañado o ajuste).',
      clase: 'modal--ancho',
      contenido: html,
      pie: '<button type="button" class="btn btn--secundario" data-modal-cerrar>Cancelar</button>' +
        '<button type="submit" form="form-egreso" class="btn">Registrar egreso</button>'
    });

    var form = modal.elemento.querySelector('#form-egreso');
    var error = modal.elemento.querySelector('#fe-error');
    var selProducto = modal.elemento.querySelector('#fe-producto');
    var selLote = modal.elemento.querySelector('#fe-lote');
    var loteInfo = modal.elemento.querySelector('#fe-lote-info');
    var inCantidad = modal.elemento.querySelector('#fe-cantidad');
    var maxPista = modal.elemento.querySelector('#fe-max');
    var unidadTexto = modal.elemento.querySelector('#fe-unidad-texto');
    var selMotivo = modal.elemento.querySelector('#fe-motivo');
    var producto = null;
    var lote = null;

    function mostrarError(mensaje) {
      error.textContent = mensaje;
      error.hidden = false;
      if (typeof error.scrollIntoView === 'function') error.scrollIntoView({ block: 'nearest' });
    }

    function actualizarInfo() {
      lote = selLote.value ? Store.getLote(selLote.value) : null;
      if (!producto) {
        loteInfo.textContent = 'Elige un medicamento para ver sus lotes con stock.';
        maxPista.textContent = 'Máximo según el lote seleccionado.';
        inCantidad.removeAttribute('max');
        return;
      }
      if (!lote) {
        loteInfo.textContent = 'Este medicamento no tiene stock en sus lotes. Registra un ingreso primero.';
        maxPista.textContent = 'Sin stock disponible para egresar.';
        inCantidad.removeAttribute('max');
        return;
      }
      var unidades = Store.plural(producto.unidadMinima, lote.cantidadActual);
      loteInfo.textContent = 'Vence el ' + UI.fechaCorta(lote.fechaVencimiento) +
        (Store.esVencido(lote) ? ' (vencido)' : '') + ' · Stock actual: ' + lote.cantidadActual + ' ' + unidades + '.';
      maxPista.textContent = 'Máximo: ' + lote.cantidadActual + ' ' + unidades + ' en este lote.';
      inCantidad.max = String(lote.cantidadActual);
      if (Store.esVencido(lote) && selMotivo.value === '') selMotivo.value = 'vencido';
      if (!Store.esVencido(lote) && selMotivo.value === 'vencido') selMotivo.value = '';
    }

    function cargarLotes(preferido) {
      producto = selProducto.value ? Store.getProducto(selProducto.value) : null;
      if (!producto) {
        selLote.innerHTML = '<option value="">—</option>';
        selLote.disabled = true;
        unidadTexto.textContent = 'unidades mínimas';
        actualizarInfo();
        return;
      }

      unidadTexto.textContent = Store.plural(producto.unidadMinima, 2);
      var lotes = Store.getLotes(producto.id).filter(function (l) { return l.cantidadActual > 0; });
      if (!lotes.length) {
        selLote.innerHTML = '<option value="">Sin lotes con stock</option>';
        selLote.disabled = true;
        actualizarInfo();
        return;
      }

      selLote.disabled = false;
      selLote.innerHTML = lotes.map(function (l) {
        return '<option value="' + UI.esc(l.id) + '">' + UI.esc(l.numeroLote) + ' — vence ' +
          UI.fechaCorta(l.fechaVencimiento) + ' · ' + l.cantidadActual + ' ' +
          UI.esc(Store.plural(producto.unidadMinima, l.cantidadActual)) +
          (Store.esVencido(l) ? ' · Vencido' : '') + '</option>';
      }).join('');
      if (preferido && lotes.some(function (l) { return l.id === preferido; })) selLote.value = preferido;
      actualizarInfo();
    }

    selProducto.addEventListener('change', function () { cargarLotes(null); });
    selLote.addEventListener('change', actualizarInfo);

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var datos = {
        productoId: selProducto.value,
        loteId: selLote.value,
        cantidad: inCantidad.value,
        motivo: selMotivo.value,
        observacion: modal.elemento.querySelector('#fe-observacion').value,
        usuario: usuarioActual()
      };
      var r = Store.registrarEgreso(datos);
      if (!r.ok) { mostrarError(r.error); return; }

      modal.cerrar();
      resaltarId = r.producto.id;
      UI.toast('Egreso registrado: −' + r.unidades + ' ' +
        Store.plural(r.producto.unidadMinima, r.unidades) + ' de ' + nombreCompleto(r.producto) +
        ' (lote ' + r.lote.numeroLote + ').', 'exito');
      Router.render();
      enfocar('[data-ver="' + r.producto.id + '"]');
    });

    cargarLotes(prefill.loteId || null);
  }

  /* ------------------------------------------------------------------------
     Vitrinas: crear, editar y ver qué medicamentos contiene cada una
     ------------------------------------------------------------------------ */

  function abrirFormularioVitrina(almacen) {
    if (!Auth.puede('vitrinas.gestionar')) return;
    var esNuevo = !almacen;
    var a = almacen || { nombre: '', descripcion: '' };

    var html =
      '<form class="formulario" id="form-vitrina" novalidate>' +
        '<fieldset class="bloque-form">' +
          '<legend>Datos de la vitrina</legend>' +
          '<div class="form-grid">' +
            '<div class="campo form-grid__ancho">' +
              '<label class="campo__etiqueta" for="fv-nombre">Nombre <span class="req" aria-hidden="true">*</span></label>' +
              '<input class="input" id="fv-nombre" type="text" maxlength="40" autocomplete="off" required value="' + UI.esc(a.nombre) + '" placeholder="Ej.: Vitrina 5">' +
            '</div>' +
            '<div class="campo form-grid__ancho">' +
              '<label class="campo__etiqueta" for="fv-descripcion">Descripción <span class="opcional">(opcional)</span></label>' +
              '<textarea class="textarea" id="fv-descripcion" rows="2" maxlength="120" placeholder="Ej.: Analgésicos y antigripales">' + UI.esc(a.descripcion) + '</textarea>' +
            '</div>' +
          '</div>' +
        '</fieldset>' +
        '<p class="form-error" id="fv-error" role="alert" hidden></p>' +
      '</form>';

    var modal = UI.modal({
      titulo: esNuevo ? 'Nueva vitrina' : 'Editar vitrina',
      descripcion: esNuevo
        ? 'Las vitrinas organizan los medicamentos por ubicación o uso.'
        : 'Cambia el nombre o la descripción de la vitrina.',
      contenido: html,
      pie: '<button type="button" class="btn btn--secundario" data-modal-cerrar>Cancelar</button>' +
        '<button type="submit" form="form-vitrina" class="btn">' + (esNuevo ? 'Crear vitrina' : 'Guardar cambios') + '</button>'
    });

    var form = modal.elemento.querySelector('#form-vitrina');
    var error = modal.elemento.querySelector('#fv-error');

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var datos = {
        nombre: modal.elemento.querySelector('#fv-nombre').value,
        descripcion: modal.elemento.querySelector('#fv-descripcion').value
      };
      var r = esNuevo ? Store.crearAlmacen(datos) : Store.editarAlmacen(a.id, datos);
      if (!r.ok) {
        error.textContent = r.error;
        error.hidden = false;
        return;
      }
      modal.cerrar();
      UI.toast((esNuevo ? 'Vitrina creada: ' : 'Vitrina actualizada: ') + r.almacen.nombre + '.', 'exito');
      Router.render();
      enfocar('[data-vitrina-editar="' + r.almacen.id + '"]');
    });
  }

  function montarVitrinas(panel, esValores) {
    var resumen = Store.resumenInventario();
    var todos = Store.getProductos({ incluirInactivos: true });

    var tarjetas = resumen.map(function (r) {
      var delAlmacen = todos.filter(function (p) { return p.almacenId === r.almacen.id; });
      var inactivos = delAlmacen.filter(function (p) { return !p.activo; }).length;

      var stats =
        '<div class="vitrina-card__dato"><dt>Medicamentos activos</dt><dd class="num">' + r.productos + '</dd></div>' +
        (inactivos
          ? '<div class="vitrina-card__dato"><dt>Medicamentos inactivos</dt><dd class="num">' + inactivos + '</dd></div>'
          : '') +
        '<div class="vitrina-card__dato"><dt>Unidades disponibles</dt><dd class="num">' + r.unidades + '</dd></div>' +
        (esValores
          ? '<div class="vitrina-card__dato"><dt>Valor del inventario</dt><dd class="num">' + UI.bs(r.valor) + '</dd></div>'
          : '');

      return '<article class="vitrina-card card">' +
        '<div class="vitrina-card__cab">' +
          '<span class="vitrina-card__icono" aria-hidden="true">' + SVG.vitrina + '</span>' +
          '<div class="vitrina-card__titulo">' +
            '<h3>' + UI.esc(r.almacen.nombre) + '</h3>' +
            '<p>' + UI.esc(r.almacen.descripcion || 'Sin descripción') + '</p>' +
          '</div>' +
        '</div>' +
        '<dl class="vitrina-card__datos">' + stats + '</dl>' +
        '<div class="vitrina-card__acciones">' +
          '<button type="button" class="btn btn--secundario btn--chico" data-vitrina-ver="' + UI.esc(r.almacen.id) + '">Ver medicamentos</button>' +
          '<button type="button" class="btn btn--fantasma btn--chico" data-vitrina-editar="' + UI.esc(r.almacen.id) + '">Editar</button>' +
        '</div>' +
      '</article>';
    }).join('');

    panel.innerHTML =
      '<h2 class="sr-only">Vitrinas</h2>' +
      '<p class="resultado-conteo">' + resumen.length + (resumen.length === 1 ? ' vitrina' : ' vitrinas') + ' registradas</p>' +
      (resumen.length
        ? '<div class="vitrinas">' + tarjetas + '</div>'
        : '<div class="empty"><strong>Aún no hay vitrinas</strong><p>Crea una vitrina para organizar los medicamentos.</p></div>');
  }

  /* ------------------------------------------------------------------------
     Movimientos: historial con filtros por tipo, medicamento, lote, usuario y fecha
     ------------------------------------------------------------------------ */

  function usuariosConMovimientos() {
    var nombres = {};
    CONFIG.usuarios.forEach(function (u) { nombres[u.nombre] = true; });
    Store.getMovimientos({}).forEach(function (m) {
      if (m.usuario) nombres[m.usuario] = true;
    });
    return Object.keys(nombres).sort(function (a, b) { return a.localeCompare(b, 'es'); });
  }

  function pintarLotesFiltro(panel) {
    var selProducto = panel.querySelector('#mv-producto');
    var selLote = panel.querySelector('#mv-lote');
    var productoId = selProducto.value;
    if (!productoId) {
      selLote.innerHTML = '<option value="">Elige un medicamento</option>';
      selLote.disabled = true;
      filtrosMov.loteId = '';
      return;
    }
    var lotes = Store.getLotes(productoId);
    selLote.disabled = false;
    selLote.innerHTML = '<option value="">Todos los lotes</option>' + lotes.map(function (l) {
      return '<option value="' + UI.esc(l.id) + '">' + UI.esc(l.numeroLote) + '</option>';
    }).join('');
    if (filtrosMov.loteId && lotes.some(function (l) { return l.id === filtrosMov.loteId; })) {
      selLote.value = filtrosMov.loteId;
    } else {
      filtrosMov.loteId = '';
      selLote.value = '';
    }
  }

  function filaMovimiento(m) {
    var p = Store.getProducto(m.productoId);
    var l = Store.getLote(m.loteId);
    var esIngreso = m.tipo === 'ingreso';
    var unidad = p ? Store.plural(p.unidadMinima, m.cantidad) : 'unidades';
    var detalle = [];
    if (m.referencia) detalle.push('<span class="mov-ref">' + UI.esc(m.referencia) + '</span>');
    if (m.observacion) detalle.push('<span class="celda-sub">' + UI.esc(m.observacion) + '</span>');

    return '<tr>' +
      '<td class="num mov-fecha">' + UI.fechaHora(m.fecha) + '</td>' +
      '<td><span class="badge' + (esIngreso ? ' badge--acento' : '') + '">' + (esIngreso ? 'Ingreso' : 'Egreso') + '</span></td>' +
      '<td>' + UI.esc(MOTIVOS[m.motivo] || m.motivo) + '</td>' +
      '<td>' + UI.esc(p ? nombreCompleto(p) : 'Medicamento no disponible') + '</td>' +
      '<td class="num">' + UI.esc(l ? l.numeroLote : '—') + '</td>' +
      '<td class="num mov-cantidad">' + (esIngreso ? '+' : '−') + m.cantidad + ' ' + UI.esc(unidad) + '</td>' +
      '<td>' + UI.esc(m.usuario) + '</td>' +
      '<td>' + (detalle.length ? detalle.join(' ') : '<span class="sin-dato">—</span>') + '</td>' +
    '</tr>';
  }

  function pintarMovimientos(panel) {
    var selTipo = panel.querySelector('#mv-tipo');
    var selProducto = panel.querySelector('#mv-producto');
    var selLote = panel.querySelector('#mv-lote');
    var selUsuario = panel.querySelector('#mv-usuario');
    var inDesde = panel.querySelector('#mv-desde');
    var inHasta = panel.querySelector('#mv-hasta');
    if (!selTipo) return;

    filtrosMov.tipo = selTipo.value;
    filtrosMov.productoId = selProducto.value;
    filtrosMov.loteId = selLote.disabled ? '' : selLote.value;
    filtrosMov.usuario = selUsuario.value;
    filtrosMov.desde = inDesde.value;
    filtrosMov.hasta = inHasta.value;

    var movimientos = Store.getMovimientos({
      tipo: filtrosMov.tipo,
      productoId: filtrosMov.productoId,
      loteId: filtrosMov.loteId,
      usuario: filtrosMov.usuario,
      desde: filtrosMov.desde,
      hasta: filtrosMov.hasta
    });

    var conteo = panel.querySelector('#mov-conteo');
    if (conteo) {
      conteo.textContent = 'Mostrando ' + movimientos.length + (movimientos.length === 1 ? ' movimiento' : ' movimientos');
    }

    var tbody = panel.querySelector('#mov-tbody');
    if (!tbody) return;
    if (!movimientos.length) {
      tbody.innerHTML =
        '<tr><td colspan="8">' +
          '<div class="tabla-vacia">' +
            '<span class="tabla-vacia__icono" aria-hidden="true">' + SVG.buscar + '</span>' +
            '<strong>Sin movimientos</strong>' +
            '<p>No hay movimientos que coincidan con los filtros seleccionados.</p>' +
            '<button type="button" class="btn btn--secundario btn--chico" data-limpiar-mov>Limpiar filtros</button>' +
          '</div>' +
        '</td></tr>';
      return;
    }
    tbody.innerHTML = movimientos.map(filaMovimiento).join('');
  }

  function limpiarFiltrosMovimientos() {
    filtrosMov = filtrosMovIniciales();
    var panel = document.getElementById('tab-inventario');
    if (!panel) return;
    ['mv-tipo', 'mv-producto', 'mv-usuario'].forEach(function (id) {
      var el = panel.querySelector('#' + id);
      if (el) el.value = '';
    });
    ['mv-desde', 'mv-hasta'].forEach(function (id) {
      var el = panel.querySelector('#' + id);
      if (el) el.value = '';
    });
    pintarLotesFiltro(panel);
    pintarMovimientos(panel);
  }

  function montarMovimientos(panel) {
    var productos = Store.getProductos({ incluirInactivos: true }).slice().sort(function (a, b) {
      return nombreCompleto(a).localeCompare(nombreCompleto(b), 'es');
    });
    var usuarios = usuariosConMovimientos();

    panel.innerHTML =
      '<h2 class="sr-only">Movimientos de inventario</h2>' +
      '<div class="filtros filtros--mov" role="search" aria-label="Filtros de movimientos">' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="mv-tipo">Tipo</label>' +
          '<select class="select" id="mv-tipo">' +
            opciones([
              { valor: '', etiqueta: 'Todos' },
              { valor: 'ingreso', etiqueta: 'Ingresos' },
              { valor: 'egreso', etiqueta: 'Egresos' }
            ], filtrosMov.tipo) +
          '</select>' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="mv-producto">Medicamento</label>' +
          '<select class="select" id="mv-producto">' +
            opciones([{ valor: '', etiqueta: 'Todos' }].concat(productos.map(function (p) {
              return { valor: p.id, etiqueta: nombreCompleto(p) + (p.activo ? '' : ' (inactivo)') };
            })), filtrosMov.productoId) +
          '</select>' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="mv-lote">Lote</label>' +
          '<select class="select" id="mv-lote" disabled><option value="">Elige un medicamento</option></select>' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="mv-usuario">Usuario</label>' +
          '<select class="select" id="mv-usuario">' +
            opciones([{ valor: '', etiqueta: 'Todos' }].concat(usuarios.map(function (u) {
              return { valor: u, etiqueta: u };
            })), filtrosMov.usuario) +
          '</select>' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="mv-desde">Desde</label>' +
          '<input class="input" id="mv-desde" type="date" value="' + UI.esc(filtrosMov.desde) + '">' +
        '</div>' +
        '<div class="campo">' +
          '<label class="campo__etiqueta" for="mv-hasta">Hasta</label>' +
          '<input class="input" id="mv-hasta" type="date" value="' + UI.esc(filtrosMov.hasta) + '">' +
        '</div>' +
        '<div class="filtros__acciones">' +
          '<button type="button" class="btn btn--fantasma btn--chico" data-limpiar-mov>Limpiar filtros</button>' +
        '</div>' +
      '</div>' +

      '<p class="resultado-conteo" id="mov-conteo" role="status"></p>' +

      '<div class="tabla-envoltura">' +
        '<table class="tabla tabla--movimientos">' +
          '<thead>' +
            '<tr>' +
              '<th scope="col">Fecha y hora</th>' +
              '<th scope="col">Tipo</th>' +
              '<th scope="col">Motivo</th>' +
              '<th scope="col">Medicamento</th>' +
              '<th scope="col">Lote</th>' +
              '<th scope="col" class="num">Cantidad</th>' +
              '<th scope="col">Usuario</th>' +
              '<th scope="col">Referencia / observación</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody id="mov-tbody"></tbody>' +
        '</table>' +
      '</div>';

    panel.querySelector('#mv-producto').addEventListener('change', function () {
      pintarLotesFiltro(panel);
      pintarMovimientos(panel);
    });
    ['mv-tipo', 'mv-usuario', 'mv-desde', 'mv-hasta'].forEach(function (id) {
      panel.querySelector('#' + id).addEventListener('change', function () { pintarMovimientos(panel); });
    });
    panel.querySelector('#mv-lote').addEventListener('change', function () { pintarMovimientos(panel); });

    pintarLotesFiltro(panel);
    pintarMovimientos(panel);
  }

  /* La demo restablecida limpia filtros y resaltados en memoria. */
  document.addEventListener('demo:reiniciada', function () {
    filtros = filtrosIniciales();
    filtrosMov = filtrosMovIniciales();
    resaltarId = '';
  });
})();
