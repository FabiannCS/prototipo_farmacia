/* ==========================================================================
   Router · navegación por hash, sesión y protección de vistas por rol
   Rutas: #/dashboard, #/ventas, #/ventas/historial, #/inventario,
   #/inventario/vitrinas, #/inventario/movimientos, #/login
   ========================================================================== */

window.Router = (function () {
  'use strict';

  var RUTAS = {
    'dashboard': { titulo: 'Dashboard', roles: ['administrador', 'vendedor'] },
    'ventas': { titulo: 'Ventas', roles: ['administrador', 'vendedor'] },
    'ventas/historial': { titulo: 'Historial de ventas', roles: ['administrador', 'vendedor'], vista: 'ventas', activo: 'ventas' },
    'inventario': { titulo: 'Inventario', roles: ['administrador', 'vendedor'] },
    'inventario/vitrinas': { titulo: 'Vitrinas', roles: ['administrador'], vista: 'inventario', activo: 'inventario' },
    'inventario/movimientos': { titulo: 'Movimientos', roles: ['administrador'], vista: 'inventario', activo: 'inventario' },
    'login': { titulo: 'Ingresar', publica: true }
  };

  var vistas = {};
  var actual = null;
  var pendiente = null;

  function registrar(nombre, render) {
    vistas[nombre] = render;
  }

  function parsear() {
    var hash = (window.location.hash || '').replace(/^#\/?/, '');
    var partes = hash.split('/').filter(Boolean);
    var nombre = (partes[0] || 'dashboard').toLowerCase();
    return {
      nombre: nombre,
      params: partes.slice(1),
      clave: partes.length > 1 ? nombre + '/' + partes.slice(1).join('/') : nombre
    };
  }

  function autorizado(ruta) {
    if (!ruta) return false;
    if (ruta.publica) return true;
    return !!(window.Auth && typeof Auth.puedeVer === 'function' && Auth.puedeVer(ruta.roles));
  }

  function marcarActivo(nombre) {
    var enlaces = document.querySelectorAll('.nav__enlace[data-ruta]');
    for (var i = 0; i < enlaces.length; i++) {
      var esActivo = enlaces[i].getAttribute('data-ruta') === nombre;
      if (esActivo) enlaces[i].setAttribute('aria-current', 'page');
      else enlaces[i].removeAttribute('aria-current');
    }
  }

  function iniciales(nombre) {
    var partes = String(nombre || '').trim().split(/\s+/);
    var a = partes[0] ? partes[0].charAt(0) : '';
    var b = partes[1] ? partes[1].charAt(0) : '';
    return (a + b).toUpperCase();
  }

  function actualizarSesionUI() {
    var panel = document.getElementById('sesion-panel');
    if (!panel) return;
    var s = Auth.sesion();
    if (!s) {
      panel.hidden = true;
      return;
    }
    panel.hidden = false;
    var nombre = document.getElementById('sesion-nombre');
    var rol = document.getElementById('sesion-rol');
    var ini = document.getElementById('sesion-iniciales');
    if (nombre) nombre.textContent = s.nombre;
    if (rol) rol.textContent = Auth.etiquetaRol(s.rol);
    if (ini) ini.textContent = iniciales(s.nombre);
  }

  /* Cambia el hash sin dejar la ruta intermedia en el historial */
  function redirigir(clave) {
    var destino = '#/' + clave;
    if (window.location.hash === destino) {
      render();
      return;
    }
    try {
      window.location.replace(destino);
    } catch (e) {
      window.location.hash = clave;
    }
  }

  function vistaNoEncontrada(contenedor, clave) {
    contenedor.innerHTML =
      '<div class="vista">' +
        '<header class="page-head"><div>' +
          '<h1>Sección no encontrada</h1>' +
          '<p class="page-head__desc">La dirección <strong>#/' + UI.esc(clave) + '</strong> no existe en el prototipo.</p>' +
        '</div></header>' +
        '<div class="empty">' +
          '<span class="empty__icono" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/><path d="M11 8v3.5M11 13.5h.01"/></svg>' +
          '</span>' +
          '<h2>Vuelve al dashboard</h2>' +
          '<p>Desde allí puedes entrar a los módulos disponibles del sistema.</p>' +
          '<a class="btn" href="#/dashboard">Ir al dashboard</a>' +
        '</div>' +
      '</div>';
  }

  function vistaSinPermiso(contenedor) {
    contenedor.innerHTML =
      '<div class="vista">' +
        '<header class="page-head"><div>' +
          '<h1>Acceso restringido</h1>' +
          '<p class="page-head__desc">Tu rol no tiene permiso para abrir esta sección.</p>' +
        '</div></header>' +
        '<div class="empty">' +
          '<span class="empty__icono" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="10.5" width="14" height="9.5" rx="2"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/></svg>' +
          '</span>' +
          '<h2>Se requiere otro rol</h2>' +
          '<p>Vuelve a una sección permitida o cierra sesión desde el menú para ingresar con otra cuenta.</p>' +
          '<a class="btn" href="#/dashboard">Volver al dashboard</a>' +
        '</div>' +
      '</div>';
  }

  function render() {
    var contenedor = document.getElementById('vista');
    if (!contenedor) return;
    var app = document.getElementById('app');

    var r = parsear();
    var ruta = RUTAS[r.clave];

    /* Ruta de ingreso: si ya hay sesión, al dashboard */
    if (r.clave === 'login') {
      if (Auth.sesion()) {
        redirigir('dashboard');
        return;
      }
      app.classList.add('app-shell--login');
      actualizarSesionUI();
      contenedor.innerHTML = '';
      if (vistas.login) vistas.login(contenedor, r.params);
      actual = 'login';
      marcarActivo('');
      document.title = ruta.titulo + ' · ' + CONFIG.farmaciaNombre;
      window.scrollTo(0, 0);
      return;
    }

    /* Sin sesión: recordar el destino pedido y exigir ingreso */
    if (!Auth.sesion()) {
      if (ruta && !ruta.publica) pendiente = r.clave;
      redirigir('login');
      return;
    }

    app.classList.remove('app-shell--login');
    actualizarSesionUI();

    if (!ruta) {
      vistaNoEncontrada(contenedor, r.clave);
      marcarActivo('');
      actual = null;
      document.title = 'Sección no encontrada · ' + CONFIG.farmaciaNombre;
      return;
    }

    if (!autorizado(ruta)) {
      vistaSinPermiso(contenedor);
      marcarActivo('');
      actual = null;
      document.title = 'Acceso restringido · ' + CONFIG.farmaciaNombre;
      return;
    }

    contenedor.innerHTML = '';
    var nombreVista = ruta.vista || r.clave;
    if (vistas[nombreVista]) vistas[nombreVista](contenedor, r.params, r.clave);
    else vistaNoEncontrada(contenedor, r.clave);

    actual = r.clave;
    marcarActivo(ruta.activo || r.nombre);
    document.title = ruta.titulo + ' · ' + CONFIG.farmaciaNombre;
    window.scrollTo(0, 0);
  }

  function ir(nombre, params) {
    var destino = '#/' + nombre + (params && params.length ? '/' + params.join('/') : '');
    if (window.location.hash === destino) render();
    else window.location.hash = destino;
  }

  /* Tras iniciar sesión: retoma la ruta pedida si el rol puede verla;
     si no, va al dashboard. */
  function irInicio() {
    var destino = pendiente;
    pendiente = null;
    var ruta = destino ? RUTAS[destino] : null;
    if (ruta && !ruta.publica && autorizado(ruta)) ir(destino);
    else ir('dashboard');
  }

  function rutaActual() {
    return actual;
  }

  function iniciar() {
    var marca = document.getElementById('marca-nombre');
    if (marca) marca.textContent = CONFIG.farmaciaNombre;

    var salir = document.getElementById('btn-cerrar-sesion');
    if (salir) {
      salir.addEventListener('click', function () {
        Auth.cerrarSesion();
        pendiente = null;
        ir('login');
      });
    }

    if (!window.location.hash) {
      try {
        window.history.replaceState(null, '', '#/dashboard');
      } catch (e) {
        window.location.hash = '#/dashboard';
      }
    }

    window.addEventListener('hashchange', render);
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciar);
  } else {
    iniciar();
  }

  return {
    registrar: registrar,
    ir: ir,
    irInicio: irInicio,
    render: render,
    rutaActual: rutaActual,
    rutas: RUTAS
  };
})();
