// Panel de leads del diagnóstico (solo administradores).
// Lee las tablas diagnosticos y eventos; Supabase solo lo permite si el perfil tiene rol admin.

const BANCO_URL = 'https://elegible.github.io/elegible/index.html';
const PASOS = [
  ['visita', 'Entraron a la página'], ['inicio', 'Empezaron el diagnóstico'],
  ['checkpoint', 'Terminaron las 12 preguntas'], ['wa_rapido', 'Pidieron el puntaje rápido por WhatsApp'],
  ['datos', 'Siguieron con las 36 restantes'], ['avance24', 'Llegaron a la pregunta 24'],
  ['fin_preguntas', 'Terminaron las 48'], ['contacto', 'Dejaron su WhatsApp']
];

export function iniciarLeads(sb, $, esc) {
  let BANCO = [], CACHE = [], PAGADOS = new Set(), listo = false;

  const json = v => { if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return {}; } } return v || {}; };
  const fmtF = f => { if (!f) return ''; const d = new Date(f); return d.toLocaleDateString('es-CO', { day: '2-digit', month: 'short' }) + ' ' + d.toLocaleTimeString('es-CO', { hour: '2-digit', minute: '2-digit' }); };
  const mins = s => s == null ? '' : Math.floor(s / 60) + ' min ' + String(s % 60).padStart(2, '0') + ' s';
  const masBaja = ej => { const ks = Object.keys(ej); return ks.length ? ks.reduce((a, b) => ej[b] < ej[a] ? b : a) : ''; };
  const errorLectura = '<p class="err">No se pudieron leer los datos. Ejecuta el SQL del panel en Supabase (lectura para administradores).</p>';

  // Banco de preguntas: se lee del diagnóstico publicado para mostrar la respuesta correcta y su nota.
  async function cargarBanco() {
    try {
      const h = await (await fetch(BANCO_URL, { cache: 'no-store' })).text();
      const s = h.indexOf('const Q=['), e = h.indexOf('];', s);
      if (s < 0 || e < 0) return;
      BANCO = (new Function('return ' + h.slice(s + 8, e + 1)))();
    } catch (e) { BANCO = []; }
  }
  const correcta = p => { const q = BANCO.find(q => String(q[1]).slice(0, 140) === p); return q ? { txt: q[2][q[3]], nota: q[4] } : null; };

  // Clientes que ya pagaron (según el bot): no deben recibir recordatorios de venta.
  async function clientesPagados() {
    try {
      const { data, error } = await sb.from('clientes_whatsapp').select('whatsapp, estado, pago_aprobado_en');
      if (error) { console.warn(error); return; }
      PAGADOS = new Set((data || []).filter(c => c.pago_aprobado_en || c.estado === 'pagado' || c.estado === 'plan_enviado')
        .map(c => waNum(String(c.whatsapp || '').replace(/\D/g, ''))));
    } catch (e) { console.warn(e); }
  }

  async function recientes() {
    $('l-recientes').innerHTML = '<p class="muted">Cargando…</p>';
    const { data, error } = await sb.from('diagnosticos').select('*').order('creado', { ascending: false }).limit(300);
    if (error) { console.warn(error); $('l-recientes').innerHTML = errorLectura; return; }
    CACHE = data || [];
    await clientesPagados();
    seguimiento();
    if (!CACHE.length) { $('l-recientes').innerHTML = '<p class="muted">Todavía no hay diagnósticos guardados.</p>'; return; }
    $('l-recientes').innerHTML = '<div class="tabla"><table><thead><tr><th>Fecha</th><th>Nombre</th><th>WhatsApp</th><th>Diagnóstico</th><th>Puntaje</th><th>Área más baja</th><th>Seguimiento</th></tr></thead><tbody>' +
      CACHE.slice(0, 40).map((r, k) => {
        const x = json(r.respuestas), detalle = r.convocatoria_id === 'icfes-saber11' ? 'Saber 11 · cal. ' + (x.calendario || '') : (x.cargo || '').split(' · ')[0];
        return `<tr class="click" data-k="${k}"><td>${esc(fmtF(r.creado))}</td><td>${esc(r.nombre)}</td><td>${esc(r.whatsapp)}</td><td>${esc(detalle)}</td><td><b>${esc(Math.round(r.puntaje_total))}</b></td><td>${esc(masBaja(json(r.puntaje_por_eje)))}</td><td>${r.contactado_en ? '<span class="hecho">Contactado</span>' : '<span class="espera">Pendiente</span>'}</td></tr>`;
      }).join('') + '</tbody></table></div>';
    $('l-recientes').querySelectorAll('tr.click').forEach(tr => tr.addEventListener('click', () => mostrar([CACHE[+tr.dataset.k]])));
  }

  // ---------- Seguimiento: a quién escribirle hoy ----------
  const masAlta = ej => { const ks = Object.keys(ej); return ks.length ? ks.reduce((a, b) => ej[b] > ej[a] ? b : a) : ''; };
  const nombreDe = r => String(r.nombre || '').trim().split(/\s+/)[0] || '';
  const digitos = r => String(r.whatsapp || '').replace(/\D/g, '');
  const waNum = d => d.length === 10 ? '57' + d : d;   // celulares de Colombia sin indicativo
  const hace = f => {
    const h = Math.floor((Date.now() - new Date(f)) / 36e5);
    return h < 1 ? 'hace menos de 1 hora' : h < 24 ? 'hace ' + h + (h === 1 ? ' hora' : ' horas') : 'hace ' + Math.floor(h / 24) + (h < 48 ? ' día' : ' días');
  };

  function mensaje(r) {
    const ej = json(r.puntaje_por_eje), icfes = r.convocatoria_id === 'icfes-saber11';
    const nombre = nombreDe(r);
    const alta = masAlta(ej), baja = masBaja(ej);
    let t = `Hola ${nombre} 👋 Te escribo de Elegible con el resultado de tu diagnóstico${icfes ? ' Saber 11' : ' para el concurso de la Procuraduría'}.\n\n`;
    t += `Obtuviste ${Math.round(r.puntaje_total)} de ${icfes ? 500 : 100}.`;
    if (alta && baja && alta !== baja) t += ` Tu área más fuerte es ${alta} y la que más debes reforzar es ${baja}.`;
    t += icfes ? '\n\n' : '\n\nRecuerda que la prueba de conocimientos es eliminatoria, así que vale la pena enfocar el estudio en lo que más te cuesta.\n\n';
    t += '¿Quieres que te muestre en 5 minutos cómo sería tu plan de estudio con Elegible?';
    return t;
  }

  // ---------- Mensajes de cierre (después de enviar el resultado y el plan) ----------
  const PRECIO = 'COP 99.000', PRECIO_NORMAL = 'COP 149.000';
  const linkPago = () => { try { return (localStorage.getItem('elegible-link-pago') || '').trim(); } catch (e) { return ''; } };
  const lineaPago = () => linkPago() ? `Aquí está tu enlace de pago: ${linkPago()}` : '¿Te reenvío el enlace de pago?';
  const SEGUIR = [
    ['amable', 'Recordatorio amable', r => {
      const baja = masBaja(json(r.puntaje_por_eje));
      return `Hola ${nombreDe(r)} 👋 ¿Cómo vas con el plan de la semana 1 que te envié?\n\n` +
        (baja ? `Te lo armé pensando en tu resultado: tu área para reforzar es ${baja}, y ahí es donde más puntos puedes ganar antes de la prueba eliminatoria.\n\n` : '') +
        'Si tienes alguna duda sobre cómo funciona Elegible o sobre el pago, escríbeme y te la resuelvo por aquí. 🙌';
    }],
    ['valor', 'Mostrar el valor', r =>
      `Hola ${nombreDe(r)}, te escribo para no dejar pasar tu preparación 💪\n\nCon Elegible tienes:\n✅ Simulacros tipo concurso\n✅ Tutor IA que te explica cada error\n✅ Plan de estudio semanal según tu resultado (${Math.round(r.puntaje_total)}/${r.convocatoria_id === 'icfes-saber11' ? 500 : 100})\n\n` +
      `El precio fundador es ${PRECIO} (después será ${PRECIO_NORMAL}) y la plataforma abre el 25 de enero. Si te inscribes ahora, llegas con todo listo para empezar ese día.\n\n${lineaPago()}\n¿Te ayudo con algo para que puedas inscribirte hoy?`],
    ['ultimo', 'Último llamado', r =>
      `Hola ${nombreDe(r)} 🙂 Último recordatorio de mi parte sobre la preventa de Elegible.\n\nEl precio fundador de ${PRECIO} es solo para las primeras 100 personas; después pasa a ${PRECIO_NORMAL}.\n\n` +
      `Si este no es el momento, no hay problema: me dices y no te escribo más.${linkPago() ? ' Y si quieres asegurar tu cupo, este es el enlace: ' + linkPago() : ' Y si quieres asegurar tu cupo, respóndeme y te envío el enlace de pago.'}\n\n¡Mucho éxito en el concurso! 🍀`]
  ];
  // Registro de qué recordatorio se envió y cuándo (se guarda en este dispositivo).
  const enviados = () => { try { return JSON.parse(localStorage.getItem('elegible-seguimiento') || '{}'); } catch (e) { return {}; } };
  const anotar = (id, k) => { try { const e = enviados(); (e[id] = e[id] || {})[k] = new Date().toISOString(); localStorage.setItem('elegible-seguimiento', JSON.stringify(e)); } catch (e) {} };

  // Agrupa por número de WhatsApp: una persona puede tener varios diagnósticos.
  function grupos() {
    const g = new Map();
    CACHE.forEach(r => { const k = digitos(r) || r.id; if (!g.has(k)) g.set(k, []); g.get(k).push(r); });
    return [...g.values()];   // cada grupo viene del más reciente al más antiguo
  }
  const esCliente = rs => PAGADOS.has(waNum(digitos(rs[0])));

  function seguimiento() {
    const caja = $('l-seguimiento');
    const todosConClientes = grupos();
    const todos = todosConClientes.filter(rs => !esCliente(rs));
    const nClientes = todosConClientes.length - todos.length;
    const pend = todos.filter(rs => rs.some(r => !r.contactado_en))
      .sort((a, b) => new Date(a[0].creado) - new Date(b[0].creado));
    const hechos = todos.filter(rs => rs.every(r => r.contactado_en))
      .sort((a, b) => new Date(b[0].contactado_en) - new Date(a[0].contactado_en));
    $('l-pend-n').textContent = pend.length ? pend.length + ' pendiente' + (pend.length === 1 ? '' : 's') : 'al día';

    let h = pend.length ? '' : '<p class="muted">No tienes a nadie esperando respuesta. 🎉</p>';
    h += pend.map((rs, k) => {
      const r = rs[0], d = digitos(r), ej = json(r.puntaje_por_eje);
      const wa = d ? `https://api.whatsapp.com/send?phone=${esc(waNum(d))}&text=${encodeURIComponent(mensaje(r))}` : '';
      return `<div class="seg"><div class="quien"><b>${esc(r.nombre)}</b> · ${esc(Math.round(r.puntaje_total))} puntos${masBaja(ej) ? ' · reforzar ' + esc(masBaja(ej)) : ''}
          <div class="muted small">${esc(r.whatsapp || 'sin WhatsApp')} · <span class="espera">${esc(hace(r.creado))}</span>${rs.length > 1 ? ' · ' + rs.length + ' diagnósticos' : ''}</div></div>
        <div class="acciones">${wa ? `<a class="btn" target="_blank" rel="noopener" href="${wa}" data-p="${k}">Escribir por WhatsApp</a>` : ''}
          <button class="btn ghost" type="button" data-hecho="${k}">Marcar contactado</button>
          <button class="btn ghost" type="button" data-ver="${k}">Ver errores</button></div></div>`;
    }).join('');
    if (hechos.length) {
      const env = enviados();
      h += `<h3 style="margin:22px 0 4px">En seguimiento<span class="dot">.</span> <span class="chip">${hechos.length}</span></h3>
        <p class="muted small" style="margin:0">Ya recibieron su resultado. Envía los recordatorios en orden: amable hoy, valor a los 2 días y último llamado a los 4.${nClientes ? ' No aparecen aquí ' + nClientes + (nClientes === 1 ? ' cliente que ya pagó' : ' clientes que ya pagaron') + '.' : ''}</p>
        <form id="f-pago" class="fila" style="margin:10px 0" novalidate><label style="flex:1">Enlace de pago (se incluye en los mensajes)<input id="l-pago" placeholder="https://checkout.wompi.co/l/..." value="${esc(linkPago())}"></label><button class="btn ghost" type="submit">Guardar</button></form>` +
        hechos.slice(0, 40).map((rs, k) => {
          const r = rs[0], d = digitos(r), log = env[r.id] || {};
          const botones = SEGUIR.map(([clave, titulo, fn]) => {
            const f = log[clave];
            return d ? `<a class="btn${f ? ' ghost' : ''}" target="_blank" rel="noopener" data-s="${k}" data-c="${clave}" href="https://api.whatsapp.com/send?phone=${esc(waNum(d))}&text=${encodeURIComponent(fn(r))}">${f ? '✓ ' : ''}${titulo}</a>` : '';
          }).join('');
          const ult = SEGUIR.map(([c, t]) => log[c] ? t.toLowerCase() + ' ' + fmtF(log[c]) : '').filter(Boolean).pop();
          return `<div class="seg"><div class="quien"><b>${esc(r.nombre)}</b> · ${esc(Math.round(r.puntaje_total))} puntos
              <div class="muted small">contactado ${esc(hace(r.contactado_en))}${ult ? ' · último: ' + esc(ult) : ''}</div></div>
            <div class="acciones">${botones}<button class="btn ghost" type="button" data-deshacer="${k}">Deshacer</button></div></div>`;
        }).join('');
    }
    h += '<p class="err hidden" id="e-seg" role="alert"></p>';
    caja.innerHTML = h;

    const marcar = async (rs, si, btn) => {
      btn.disabled = true;
      const ids = rs.filter(r => si ? !r.contactado_en : r.contactado_en).map(r => r.id);
      for (const id of ids) {
        const { data, error } = await sb.rpc('admin_marcar_contactado', { p_id: id, p_contactado: si });
        if (error) {
          console.warn(error); btn.disabled = false;
          const e = $('e-seg');
          e.textContent = /function|admin_marcar_contactado|schema cache/i.test(error.message || '')
            ? 'Falta ejecutar en Supabase el SQL del paso 5d (seguimiento).' : 'No se pudo guardar. Revisa la conexión e intenta de nuevo.';
          e.classList.remove('hidden'); return;
        }
        const r = CACHE.find(x => x.id === id); if (r) r.contactado_en = data;
      }
      recientes();
    };
    caja.querySelectorAll('[data-hecho]').forEach(b => b.addEventListener('click', () => marcar(pend[+b.dataset.hecho], true, b)));
    caja.querySelectorAll('a[data-s]').forEach(a => a.addEventListener('click', () => {
      anotar(hechos[+a.dataset.s][0].id, a.dataset.c); setTimeout(seguimiento, 300);
    }));
    const fp = $('f-pago');
    if (fp) fp.addEventListener('submit', e => {
      e.preventDefault();
      try { localStorage.setItem('elegible-link-pago', $('l-pago').value.trim()); } catch (er) {}
      seguimiento();
    });
    caja.querySelectorAll('[data-deshacer]').forEach(b => b.addEventListener('click', () => marcar(hechos[+b.dataset.deshacer], false, b)));
    caja.querySelectorAll('[data-ver]').forEach(b => b.addEventListener('click', () => mostrar(pend[+b.dataset.ver])));
    // Al abrir WhatsApp, el botón de marcar queda resaltado para no olvidarlo.
    caja.querySelectorAll('a[data-p]').forEach(a => a.addEventListener('click', () => {
      const b = caja.querySelector(`[data-hecho="${a.dataset.p}"]`); if (b) { b.classList.remove('ghost'); b.textContent = '¿Ya le escribiste? Marcar contactado'; }
    }));
  }

  function textoErrores(r, errs) {
    const x = json(r.respuestas);
    return 'Lead: ' + r.nombre + ' · ' + (x.cargo || '') + ' · ' + Math.round(r.puntaje_total) + (r.convocatoria_id === 'icfes-saber11' ? '/500' : '/100') + ' · ' + mins(x.tiempo_segundos) +
      '\nErrores (' + errs.length + '):\n' + errs.map((i, n) => { const c = correcta(i.pregunta); return (n + 1) + '. [' + i.area + '] ' + i.pregunta + '\n   Eligió: ' + (i.elegida || '(sin respuesta)') + (c ? '\n   Correcta: ' + c.txt + '\n   Nota: ' + c.nota : ''); }).join('\n');
  }

  function mostrar(rows) {
    const r = rows[0], x = json(r.respuestas), ej = json(r.puntaje_por_eje), items = x.items || [];
    const errs = items.filter(i => i.ok === false || i.ok === 'false'), low = masBaja(ej), icfes = r.convocatoria_id === 'icfes-saber11';
    let h = `<div class="cab"><div><h2 style="margin:0">${esc(r.nombre)}</h2><div class="muted small">${esc(r.whatsapp)} · ${esc(icfes ? 'Saber 11, calendario ' + (x.calendario || '') : (x.cargo || ''))}${x.numero_convocatoria ? ' · convocatoria ' + esc(x.numero_convocatoria) : ''} · ${esc(fmtF(r.creado))}</div></div>
      <div style="text-align:right"><div class="big">${esc(Math.round(r.puntaje_total))}</div><div class="muted small">de ${icfes ? 500 : 100}${x.tiempo_segundos != null ? ' · ' + esc(mins(x.tiempo_segundos)) : ''}</div></div></div>`;
    h += '<div class="chips">' + Object.keys(ej).map(k => `<span class="chip${k === low ? ' low' : ''}">${esc(k)} ${esc(ej[k])}${icfes ? '' : '%'}</span>`).join('') + '</div>';
    if (rows.length > 1) h += `<p class="muted small">Tiene ${rows.length} diagnósticos; se muestra el más reciente.</p>`;
    const wa = String(r.whatsapp || '').replace(/\D/g, '');
    h += `<div class="acciones"><button class="btn" type="button" id="l-copiar">Copiar errores</button>${wa ? `<a class="btn ghost" target="_blank" rel="noopener" href="https://wa.me/${esc(wa)}">Abrir WhatsApp</a>` : ''}</div><p class="muted small" id="l-copiado"></p>`;
    h += `<p class="muted small">${errs.length} errores de ${items.length} preguntas${BANCO.length || icfes ? '' : ' · no se pudo cargar el banco, por eso no aparece la respuesta correcta'}</p>`;
    h += errs.map(i => { const c = icfes ? null : correcta(i.pregunta); return `<div class="e"><div class="a">${esc(i.area)}</div><div class="q">${esc(i.pregunta)}</div><div class="mal">Eligió: ${esc(i.elegida || '(sin respuesta)')}</div>${c ? `<div class="bien">Correcta: ${esc(c.txt)}</div><div class="muted small">${esc(c.nota)}</div>` : ''}</div>`; }).join('');
    $('l-detalle').innerHTML = h; $('l-detalle').classList.remove('hidden');
    $('l-copiar').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(textoErrores(r, errs)); $('l-copiado').textContent = 'Copiado. Pégalo en el chat para armar su semana 1.'; }
      catch (e) { $('l-copiado').textContent = 'No se pudo copiar automáticamente.'; }
    });
    $('l-detalle').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function embudo() {
    $('l-embudo').innerHTML = '<p class="muted">Cargando…</p>';
    const desde = new Date(Date.now() - 7 * 864e5).toISOString();
    const { data, error } = await sb.from('eventos').select('tipo,sesion,pregunta,src,cargo,puntaje,creado').gte('creado', desde).limit(50000);
    if (error) { console.warn(error); $('l-embudo').innerHTML = errorLectura; return; }
    rapidos((data || []).filter(e => e.tipo === 'wa_rapido'));
    const fs = $('l-fsrc').value, set = {}, src = {};
    (data || []).filter(e => !fs || (e.src || 'directo') === fs).forEach(e => {
      const k = e.tipo === 'avance' ? 'avance' + e.pregunta : e.tipo;
      (set[k] = set[k] || new Set()).add(e.sesion);
      if (e.tipo === 'visita') { const s = e.src || 'directo'; (src[s] = src[s] || new Set()).add(e.sesion); }
    });
    const base = set.visita ? set.visita.size : 0;
    if (!base) { $('l-embudo').innerHTML = '<p class="muted">Sin visitas registradas en los últimos 7 días' + (fs ? ' para esta fuente' : '') + '.</p>'; return; }
    $('l-embudo').innerHTML = '<div class="tabla"><table class="funnel"><thead><tr><th>Paso</th><th>Personas</th><th>% visitas</th><th style="width:30%"></th></tr></thead><tbody>' +
      PASOS.map(([k, t]) => { const n = set[k] ? set[k].size : 0, p = Math.round(n / base * 100); return `<tr><td>${t}</td><td><b>${n}</b></td><td>${p}%</td><td><div class="bar" style="width:${Math.max(p, 1)}%"></div></td></tr>`; }).join('') +
      '</tbody></table></div><p class="muted small" style="margin-top:10px">Origen de las visitas: ' +
      Object.keys(src).sort((a, b) => src[b].size - src[a].size).map(s => esc(s) + ' ' + src[s].size).join(' · ') + '</p>';
  }

  $('f-buscar').addEventListener('submit', async e => {
    e.preventDefault();
    const t = $('l-buscar').value.trim(), dig = t.replace(/\D/g, ''), err = $('e-buscar');
    err.classList.add('hidden');
    if (!t) { err.textContent = 'Escribe un WhatsApp o un nombre.'; err.classList.remove('hidden'); return; }
    const q = dig.length >= 7 ? sb.from('diagnosticos').select('*').ilike('whatsapp', '%' + dig.slice(-10) + '%') : sb.from('diagnosticos').select('*').ilike('nombre', '%' + t + '%');
    const { data, error } = await q.order('creado', { ascending: false });
    if (error) { err.textContent = 'No se pudo buscar. Revisa la sesión o el SQL del panel.'; err.classList.remove('hidden'); return; }
    if (!data.length) { err.textContent = 'No encontré diagnósticos con ese dato.'; err.classList.remove('hidden'); $('l-detalle').classList.add('hidden'); return; }
    mostrar(data);
  });
  // Quienes pidieron el puntaje rápido por WhatsApp: no dejan fila en diagnosticos, solo el evento.
  function rapidos(rows) {
    rows.sort((a, b) => String(b.creado).localeCompare(String(a.creado)));
    const vistos = new Set(), u = rows.filter(e => !vistos.has(e.sesion) && vistos.add(e.sesion));
    if (!u.length) { $('l-rapidos').innerHTML = '<p class="muted">Nadie en los últimos 7 días.</p>'; return; }
    $('l-rapidos').innerHTML = '<div class="tabla"><table><thead><tr><th>Fecha</th><th>Fuente</th><th>Puntaje (12 preg.)</th><th>Cargo</th></tr></thead><tbody>' +
      u.map(e => `<tr><td>${esc(fmtF(e.creado))}</td><td>${esc(e.src || 'directo')}</td><td>${e.puntaje == null ? '<span class="muted">—</span>' : '<b>' + e.puntaje + '</b>'}</td><td>${esc(e.cargo || '')}</td></tr>`).join('') +
      '</tbody></table></div>';
  }
  $('l-fsrc').addEventListener('change', embudo);
  $('l-actualizar').addEventListener('click', () => { recientes(); embudo(); });

  return async function abrir() {
    if (!listo) { listo = true; await cargarBanco(); }
    recientes(); embudo();
  };
}
