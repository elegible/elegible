/* Selector de inscripción: código del cargo y número de convocatoria (296 oficiales, Procuraduría 2026).
   Lo usan el diagnóstico y la app. Datos en convocatorias.json: [número, código, denominación, vacantes, dependencia, temas] */
(function () {
  const BASE = (document.currentScript && document.currentScript.src || 'https://elegible.github.io/elegible/').replace(/[^/]*$/, '');
  const NIVEL = { 1: 'Asesor', 2: 'Ejecutivo', 3: 'Profesional', 4: 'Técnico', 5: 'Administrativo', 6: 'Operativo' };
  const plano = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let carga = null;
  const datos = () => carga || (carga = fetch(BASE + 'convocatorias.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(e => { carga = null; throw e; }));
  const grado = c => c.split('-')[1];
  const cargo = f => f[1] + ' · ' + f[2] + (/^\d+$/.test(grado(f[1])) ? ' grado ' + (+grado(f[1])) : '');
  const num = f => String(f[0]).padStart(3, '0') + '-2026';
  const vac = n => n + (n === 1 ? ' vacante' : ' vacantes');

  function estilo() {
    if (document.getElementById('insc-css')) return;
    const s = document.createElement('style'); s.id = 'insc-css';
    s.textContent = `.insc{display:grid;gap:14px}.insc label{font-weight:600;display:grid;gap:6px}.insc select,.insc input{width:100%;box-sizing:border-box;font-size:16px;min-height:48px}
.insc .lista{display:grid;gap:8px;max-height:340px;overflow:auto;padding:2px;margin:0}.insc .op{display:block;width:100%;box-sizing:border-box;text-align:left;font:inherit;font-size:15px;line-height:1.4;color:inherit;background:transparent;border:1.5px solid var(--line);border-radius:12px;padding:11px 13px;cursor:pointer}
.insc .op:hover,.insc .op:focus-visible{border-color:var(--pen,currentColor)}.insc .op b{display:block}.insc .op span{display:block;font-size:13.5px;opacity:.8}
.insc .hecha{border:1.5px solid var(--pen,currentColor);border-radius:12px;padding:13px 15px}.insc .hecha b{display:block}.insc .hecha span{display:block;font-size:14px;opacity:.85}
.insc .cambia{background:none;border:0;padding:8px 0 0;font:inherit;font-size:14px;color:var(--pen,inherit);text-decoration:underline;cursor:pointer}.insc .nota{font-size:14px;margin:0;opacity:.85}.insc .oculto{display:none}`;
    document.head.appendChild(s);
  }

  /* op: {cod, conv, elegida(datos|null), noInscrito(bool)} */
  async function montar(caja, op) {
    estilo(); op = op || {};
    caja.innerHTML = '<div class="insc"><p class="nota">Cargando las convocatorias…</p></div>';
    let D;
    try { D = await datos(); } catch (e) {
      caja.innerHTML = '<div class="insc"><p class="nota">No pudimos cargar las convocatorias. Revisa tu conexión.</p><button type="button" class="btn ghost">Intentar de nuevo</button></div>';
      caja.querySelector('button').addEventListener('click', () => montar(caja, op)); return;
    }
    const cods = [...new Map(D.map(f => [f[1], f])).values()].sort((a, b) => a[1] < b[1] ? -1 : 1);
    const grupos = {}; cods.forEach(f => (grupos[NIVEL[f[1][0]]] = grupos[NIVEL[f[1][0]]] || []).push(f));
    caja.innerHTML = `<div class="insc"><label>Código y cargo al que te inscribiste<select class="i-cod"><option value="">Elige tu cargo</option>${Object.keys(grupos).map(g => `<optgroup label="${g}">${grupos[g].map(f => `<option value="${f[1]}">${esc(cargo(f))}</option>`).join('')}</optgroup>`).join('')}<option value="no">No estoy inscrito</option></select></label>
<div class="i-conv oculto"><label><span class="i-tit"></span><input class="i-busca" type="search" autocomplete="off" placeholder="Número o palabra, ej. 148 o jurídica"></label><p class="nota i-ayuda" style="margin:8px 0" aria-live="polite"></p><div class="lista"></div></div>
<div class="i-hecha oculto hecha" aria-live="polite"></div></div>`;
    const q = s => caja.querySelector(s), sel = q('.i-cod'), busca = q('.i-busca');
    const ver = (el, si) => el.classList.toggle('oculto', !si);
    const fin = f => {
      ver(q('.i-conv'), false); ver(q('.i-hecha'), !!f); ver(sel.parentElement, !f);
      if (f) {
        q('.i-hecha').innerHTML = `<b>Convocatoria ${num(f)}</b><span>${esc(cargo(f))} · ${vac(f[3])}</span>${f[4] ? `<span>${esc(f[4])}</span>` : ''}<button type="button" class="cambia">No es la mía, cambiar</button>`;
        q('.cambia').addEventListener('click', () => { fin(null); op.elegida && op.elegida(null); sel.value = f[1]; abrir(true); sel.focus(); });
        op.elegida && op.elegida({ numero: String(f[0]), codigo: f[1], cargo: cargo(f), texto: num(f) });
      }
    };
    const pinta = () => {
      const t = plano(busca.value).trim(), propias = D.filter(f => f[1] === sel.value);
      const n = (t.match(/^0*(\d{1,3})(?:\D|$)/) || [])[1];
      let L = !t ? propias : n ? propias.filter(f => String(f[0]).startsWith(n)) : propias.filter(f => t.split(/\s+/).every(p => plano(f[4] + ' ' + f[5]).includes(p)));
      let ayuda = '';
      const otra = n && !L.length && D.find(f => f[0] === +n);
      if (otra) { L = [otra]; ayuda = `La ${num(otra)} es de otro cargo: ${cargo(otra)}. Si es la tuya, tócala.`; }
      else if (!L.length) ayuda = 'No encontramos esa convocatoria. Revisa el número o prueba con otra palabra.';
      else if (!t && L.length > 8) ayuda = `Hay ${L.length}. Escribe tu número o una palabra de la dependencia o de los temas.`;
      q('.i-ayuda').textContent = ayuda;
      q('.lista').innerHTML = L.map(f => `<button type="button" class="op" data-n="${f[0]}"><b>${num(f)} · ${vac(f[3])}</b>${f[4] ? `<span>${esc(f[4])}</span>` : ''}${f[5] ? `<span>Temas: ${esc(f[5])}</span>` : ''}</button>`).join('');
      caja.querySelectorAll('.op').forEach(b => b.addEventListener('click', () => fin(D.find(f => f[0] === +b.dataset.n))));
    };
    const abrir = quieto => {
      const no = sel.value === 'no'; op.noInscrito && op.noInscrito(no);
      ver(q('.i-conv'), !!sel.value && !no); if (!sel.value || no) return;
      const L = D.filter(f => f[1] === sel.value);
      if (L.length === 1 && !quieto) return fin(L[0]);
      busca.value = ''; q('.i-tit').textContent = `Tu convocatoria para ${sel.value}`; pinta();
    };
    sel.addEventListener('change', () => abrir(false)); busca.addEventListener('input', pinta);
    busca.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); const o = caja.querySelectorAll('.op'); if (o.length === 1) o[0].click(); } });
    const ini = op.conv && D.find(f => f[0] === +String(op.conv).replace(/\D.*$/, ''));
    if (ini) { sel.value = ini[1]; fin(ini); }
    else if (op.cod) { const c = String(op.cod).toUpperCase(); if (cods.some(f => f[1] === c)) { sel.value = c; abrir(false); } }
  }
  window.Inscripcion = { montar: montar, datos: datos };
})();
