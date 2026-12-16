/* ==========================================================================
   Auth · sesión simulada, inicio/cierre y permisos por rol
   Roles: administrador | vendedor
   Los permisos reflejan la tabla de roles de la sección 5 del plan.
   La sesión vive en sessionStorage: sobrevive a recargas de la pestaña y se
   pierde al cerrar sesión o la pestaña.
   ========================================================================== */

window.Auth = (function () {
  'use strict';

  var CLAVE_SESION = 'farmacia.sesion.v1';

  /* Acciones que cada rol puede realizar. Las vistas y el router consultan
     Auth.puede(accion) / Auth.puedeVer(roles) en lugar de comparar roles. */
  var PERMISOS = {
    administrador: [
      'ventas.registrar',
      'ventas.nota',
      'ventas.historial',
      'ventas.anular',
      'inventario.consultar',
      'inventario.avisos',
      'inventario.editar',
      'inventario.ingresos',
      'inventario.movimientos',
      'vitrinas.gestionar',
      'inventario.valores',
      'dashboard.completo',
      'demo.restablecer'
    ],
    vendedor: [
      'ventas.registrar',
      'ventas.nota',
      'ventas.historial',
      'inventario.consultar',
      'inventario.avisos'
    ]
  };

  var ETIQUETAS_ROL = {
    administrador: 'Administrador',
    vendedor: 'Vendedor'
  };

  var sesionActual = null;
  var cargada = false;

  function usuarioPublico(u) {
    return { id: u.id, usuario: u.usuario, nombre: u.nombre, rol: u.rol };
  }

  function buscarUsuario(login) {
    var buscado = String(login || '').trim().toLowerCase();
    if (!buscado) return null;
    for (var i = 0; i < CONFIG.usuarios.length; i++) {
      if (CONFIG.usuarios[i].usuario.toLowerCase() === buscado) return CONFIG.usuarios[i];
    }
    return null;
  }

  function buscarPorId(id) {
    for (var i = 0; i < CONFIG.usuarios.length; i++) {
      if (CONFIG.usuarios[i].id === id) return CONFIG.usuarios[i];
    }
    return null;
  }

  function abrirSesion(usuario) {
    sesionActual = usuarioPublico(usuario);
    cargada = true;
    try {
      sessionStorage.setItem(CLAVE_SESION, JSON.stringify(sesionActual));
    } catch (e) {
      /* Sin almacenamiento de sesión: la sesión sigue en memoria. */
    }
    return sesionActual;
  }

  function cargar() {
    if (cargada) return;
    cargada = true;
    try {
      var crudo = sessionStorage.getItem(CLAVE_SESION);
      if (!crudo) return;
      var datos = JSON.parse(crudo);
      var usuario = datos && datos.id ? buscarPorId(datos.id) : null;
      /* Se revalida contra los usuarios configurados: aunque alguien edite
         sessionStorage, el rol canónico es el que manda. */
      if (usuario) sesionActual = usuarioPublico(usuario);
      else sessionStorage.removeItem(CLAVE_SESION);
    } catch (e) {
      sesionActual = null;
    }
  }

  function iniciarSesion(usuario, clave) {
    cargar();
    var login = String(usuario || '').trim();
    var password = String(clave || '');

    if (!login || !password) {
      return { ok: false, error: 'Ingresa tu usuario y contraseña.' };
    }

    var encontrado = buscarUsuario(login);
    if (!encontrado || encontrado.clave !== password) {
      return { ok: false, error: 'Usuario o contraseña incorrectos. Verifica los datos e intenta nuevamente.' };
    }

    return { ok: true, sesion: abrirSesion(encontrado) };
  }

  /* Acceso rápido para demos: abre sesión directa con el usuario de prueba
     del rol indicado, sin pasar por el formulario. */
  function accesoRapido(rol) {
    cargar();
    for (var i = 0; i < CONFIG.usuarios.length; i++) {
      if (CONFIG.usuarios[i].rol === rol) {
        return { ok: true, sesion: abrirSesion(CONFIG.usuarios[i]) };
      }
    }
    return { ok: false, error: 'No hay un usuario de prueba configurado para ese rol.' };
  }

  function cerrarSesion() {
    sesionActual = null;
    cargada = true;
    try {
      sessionStorage.removeItem(CLAVE_SESION);
    } catch (e) {
      /* nada que limpiar */
    }
  }

  function sesion() {
    cargar();
    return sesionActual;
  }

  function rol() {
    var s = sesion();
    return s ? s.rol : null;
  }

  function esAdministrador() {
    return rol() === 'administrador';
  }

  function esVendedor() {
    return rol() === 'vendedor';
  }

  function etiquetaRol(valor) {
    return ETIQUETAS_ROL[valor] || valor || '';
  }

  /* ¿La sesión actual tiene uno de los roles permitidos para la vista? */
  function puedeVer(roles) {
    var s = sesion();
    if (!s) return false;
    if (!roles || !roles.length) return true;
    return roles.indexOf(s.rol) >= 0;
  }

  /* ¿La sesión actual tiene la acción concreta? */
  function puede(accion) {
    var s = sesion();
    if (!s) return false;
    var lista = PERMISOS[s.rol] || [];
    return lista.indexOf(accion) >= 0;
  }

  function permisos() {
    var s = sesion();
    return s && PERMISOS[s.rol] ? PERMISOS[s.rol].slice() : [];
  }

  return {
    iniciarSesion: iniciarSesion,
    accesoRapido: accesoRapido,
    cerrarSesion: cerrarSesion,
    sesion: sesion,
    rol: rol,
    esAdministrador: esAdministrador,
    esVendedor: esVendedor,
    etiquetaRol: etiquetaRol,
    puedeVer: puedeVer,
    puede: puede,
    permisos: permisos
  };
})();
