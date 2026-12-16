/* ==========================================================================
   Vista · Login
   Usuario y contraseña, mensaje de error y acceso rápido por rol.
   ========================================================================== */

window.Router.registrar('login', function (contenedor) {
  'use strict';

  var credencialesDemo = CONFIG.usuarios.map(function (u) {
    return '<strong>' + UI.esc(u.usuario) + '</strong> / ' + UI.esc(u.clave);
  }).join(' · ');

  contenedor.innerHTML =
    '<div class="login">' +
      '<section class="card login__panel" aria-labelledby="login-titulo">' +
        '<div class="login__marca">' +
          '<span class="marca__icono" aria-hidden="true">' +
            '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5.5v13M5.5 12h13"/></svg>' +
          '</span>' +
          '<span class="marca__texto">' +
            '<span class="marca__nombre">' + UI.esc(CONFIG.farmaciaNombre) + '</span>' +
            '<span class="marca__sub">Sistema de gestión</span>' +
          '</span>' +
        '</div>' +

        '<h1 id="login-titulo">Ingresar</h1>' +
        '<p class="login__bajada">Registra ventas y consulta el inventario de la farmacia.</p>' +

        '<form class="login__form" id="form-login" novalidate>' +
          '<div class="campo">' +
            '<label class="campo__etiqueta" for="login-usuario">Usuario</label>' +
            '<input class="input" id="login-usuario" name="usuario" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" aria-describedby="login-error" required>' +
          '</div>' +
          '<div class="campo">' +
            '<label class="campo__etiqueta" for="login-clave">Contraseña</label>' +
            '<input class="input" id="login-clave" name="clave" type="password" autocomplete="current-password" aria-describedby="login-error" required>' +
          '</div>' +
          '<p class="login__error" id="login-error" role="alert" hidden></p>' +
          '<button class="btn login__entrar" type="submit">Ingresar</button>' +
        '</form>' +

        '<div class="login__rapido">' +
          '<p class="login__separador"><span>Acceso rápido</span></p>' +
          '<div class="login__botones">' +
            '<button type="button" class="btn btn--secundario" data-acceso="administrador">Entrar como Administrador</button>' +
            '<button type="button" class="btn btn--secundario" data-acceso="vendedor">Entrar como Vendedor</button>' +
          '</div>' +
        '</div>' +

        '<p class="login__ayuda">Usuarios de prueba: ' + credencialesDemo + '</p>' +
      '</section>' +
    '</div>';

  var form = contenedor.querySelector('#form-login');
  var inputUsuario = contenedor.querySelector('#login-usuario');
  var inputClave = contenedor.querySelector('#login-clave');
  var cajaError = contenedor.querySelector('#login-error');

  function mostrarError(mensaje) {
    cajaError.textContent = mensaje;
    cajaError.hidden = false;
    inputUsuario.setAttribute('aria-invalid', 'true');
    inputClave.setAttribute('aria-invalid', 'true');
  }

  function limpiarError() {
    if (cajaError.hidden) return;
    cajaError.hidden = true;
    cajaError.textContent = '';
    inputUsuario.removeAttribute('aria-invalid');
    inputClave.removeAttribute('aria-invalid');
  }

  inputUsuario.addEventListener('input', limpiarError);
  inputClave.addEventListener('input', limpiarError);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var resultado = Auth.iniciarSesion(inputUsuario.value, inputClave.value);
    if (!resultado.ok) {
      mostrarError(resultado.error);
      if (!inputUsuario.value.trim()) inputUsuario.focus();
      else inputClave.focus();
      return;
    }
    Router.irInicio();
  });

  contenedor.querySelectorAll('[data-acceso]').forEach(function (boton) {
    boton.addEventListener('click', function () {
      var resultado = Auth.accesoRapido(boton.getAttribute('data-acceso'));
      if (!resultado.ok) {
        mostrarError(resultado.error);
        return;
      }
      Router.irInicio();
    });
  });

  inputUsuario.focus();
});
