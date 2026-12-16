/* ==========================================================================
   UI · formato, toasts y modales compartidos por las vistas
   ========================================================================== */

window.UI = (function () {
  'use strict';

  var ICONOS = {
    exito: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/></svg>',
    error: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5h.01"/></svg>',
    aviso: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4 3 20h18z"/><path d="M12 10v4M12 17h.01"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/></svg>'
  };

  /* Escapa texto para insertarlo como HTML */
  function esc(valor) {
    return String(valor === null || valor === undefined ? '' : valor)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* Monto con moneda configurable y dos decimales */
  function bs(n) {
    var numero = Number(n);
    if (!isFinite(numero)) numero = 0;
    return CONFIG.moneda + ' ' + numero.toFixed(CONFIG.decimales);
  }

  function dos(n) {
    return n < 10 ? '0' + n : '' + n;
  }

  function partes(iso) {
    var texto = String(iso || '');
    var f = texto.slice(0, 10).split('-');
    var h = texto.indexOf('T') >= 0 ? texto.split('T')[1].slice(0, 5) : '';
    return { d: f[2] || '', m: f[1] || '', a: f[0] || '', hm: h };
  }

  /* "16/12/2026" */
  function fechaCorta(iso) {
    var p = partes(iso);
    return p.d && p.m && p.a ? p.d + '/' + p.m + '/' + p.a : '';
  }

  /* "16/12/2026 09:45" */
  function fechaHora(iso) {
    var p = partes(iso);
    var fecha = p.d && p.m && p.a ? p.d + '/' + p.m + '/' + p.a : '';
    return p.hm ? fecha + ' ' + p.hm : fecha;
  }

  function plural(unidad, cantidad) {
    return cantidad === 1 ? unidad : unidad + 's';
  }

  /* ------------------------------------------------------------------------
     Toasts
     ------------------------------------------------------------------------ */

  function contenedorToasts() {
    var caja = document.querySelector('.toasts');
    if (!caja) {
      caja = document.createElement('div');
      caja.className = 'toasts';
      caja.setAttribute('role', 'status');
      caja.setAttribute('aria-live', 'polite');
      document.body.appendChild(caja);
    }
    return caja;
  }

  function toast(mensaje, tipo) {
    var clase = ICONOS[tipo] ? tipo : 'info';
    var caja = contenedorToasts();

    while (caja.children.length >= 4) {
      caja.removeChild(caja.firstElementChild);
    }

    var elemento = document.createElement('div');
    elemento.className = 'toast toast--' + clase;
    elemento.innerHTML = ICONOS[clase] + '<span>' + esc(mensaje) + '</span>';
    caja.appendChild(elemento);

    var salida = null;
    function cerrar() {
      if (salida) return;
      salida = setTimeout(function () {
        elemento.classList.add('toast--saliendo');
        elemento.addEventListener('animationend', function () {
          if (elemento.parentNode) elemento.parentNode.removeChild(elemento);
        }, { once: true });
        setTimeout(function () {
          if (elemento.parentNode) elemento.parentNode.removeChild(elemento);
        }, 400);
      }, 3200);
    }
    cerrar();
    return elemento;
  }

  /* ------------------------------------------------------------------------
     Modal
     opciones = { titulo, descripcion, contenido (HTML), pie (HTML), alCerrar }
     Devuelve { elemento, cuerpo, pie, cerrar }
     ------------------------------------------------------------------------ */

  function modal(opciones) {
    opciones = opciones || {};
    var anterior = document.activeElement;

    var fondo = document.createElement('div');
    fondo.className = 'modal-fondo';
    fondo.innerHTML =
      '<section class="modal' + (opciones.clase ? ' ' + esc(opciones.clase) : '') + '" role="dialog" aria-modal="true" aria-labelledby="modal-titulo">' +
        '<header class="modal__head">' +
          '<div>' +
            '<h2 id="modal-titulo">' + esc(opciones.titulo || '') + '</h2>' +
            (opciones.descripcion ? '<p>' + esc(opciones.descripcion) + '</p>' : '') +
          '</div>' +
          '<button type="button" class="modal__cerrar" data-modal-cerrar aria-label="Cerrar">' +
            '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>' +
          '</button>' +
        '</header>' +
        '<div class="modal__cuerpo">' + (opciones.contenido || '') + '</div>' +
        (opciones.pie ? '<footer class="modal__pie">' + opciones.pie + '</footer>' : '') +
      '</section>';

    var abierto = true;

    function cerrar() {
      if (!abierto) return;
      abierto = false;
      document.removeEventListener('keydown', alPresionarTecla);
      if (fondo.parentNode) fondo.parentNode.removeChild(fondo);
      if (anterior && typeof anterior.focus === 'function') anterior.focus();
      if (typeof opciones.alCerrar === 'function') opciones.alCerrar();
    }

    function alPresionarTecla(e) {
      if (e.key === 'Escape') {
        cerrar();
        return;
      }
      if (e.key !== 'Tab') return;
      var enfocables = fondo.querySelectorAll(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (!enfocables.length) return;
      var primero = enfocables[0];
      var ultimo = enfocables[enfocables.length - 1];
      if (e.shiftKey && document.activeElement === primero) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && document.activeElement === ultimo) {
        e.preventDefault();
        primero.focus();
      }
    }

    fondo.addEventListener('mousedown', function (e) {
      if (e.target === fondo) cerrar();
    });

    fondo.querySelectorAll('[data-modal-cerrar]').forEach(function (boton) {
      boton.addEventListener('click', cerrar);
    });

    document.addEventListener('keydown', alPresionarTecla);
    document.body.appendChild(fondo);

    var enfocable = fondo.querySelector('.modal__cuerpo input, .modal__cuerpo select, .modal__cuerpo textarea, .modal__pie .btn, .modal__cerrar');
    if (enfocable) enfocable.focus();

    return {
      elemento: fondo.querySelector('.modal'),
      cuerpo: fondo.querySelector('.modal__cuerpo'),
      pie: fondo.querySelector('.modal__pie'),
      cerrar: cerrar
    };
  }

  return {
    esc: esc,
    bs: bs,
    fechaCorta: fechaCorta,
    fechaHora: fechaHora,
    plural: plural,
    toast: toast,
    modal: modal
  };
})();
