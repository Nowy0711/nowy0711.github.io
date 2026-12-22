/* Terrario virtual de EcoCristal: simulador 3D del ciclo del agua. Sin librerias externas. https://ecocristal.es */
(function () {
'use strict';
var root = document.getElementById('tv'); if (!root) return;
var EN = root.getAttribute('data-lang') === 'en', EMBED = root.hasAttribute('data-embed');
var BASE = EMBED ? 'https://ecocristal.es/' : '', SITE = EN ? 'https://ecocristal.es/virtual-terrarium.html' : 'https://ecocristal.es/terrario-virtual.html';
function L(es, en) { return EN ? en : es; }

/* ───────── Textos ───────── */
var JARS = [['tarro', L('Tarro', 'Jar')], ['bola', L('Pecera', 'Bowl')], ['botella', L('Botella', 'Bottle')]];
var SP = {
  f: { n: L('Fittonia blanca', 'White fittonia'), smin: 90, smax: 300, rh: .55, tmax: 32, low: .002 },
  r: { n: L('Fittonia rosa', 'Pink fittonia'), smin: 90, smax: 300, rh: .55, tmax: 32, low: .002 },
  h: { n: L('Helecho', 'Fern'), smin: 100, smax: 300, rh: .55, tmax: 32, low: .001 },
  p: { n: L('Ficus pumila', 'Creeping fig'), smin: 70, smax: 300, rh: .4, tmax: 34, low: .004 },
  m: { n: L('Musgo', 'Moss'), smin: 90, smax: 320, rh: .6, tmax: 30, low: 0 },
  s: { n: L('Suculenta', 'Succulent'), smin: 8, smax: 150, rh: 0, rhmax: .8, tmax: 42, low: .03 }
};
var KEYS = ['f', 'r', 'h', 'p', 'm', 's'], MAXP = 8;

/* ───────── Estado y simulacion ───────── */
var cfg = { jar: 0, lid: 1, light: 1, temp: 22, pl: { f: 2, r: 1, h: 1, p: 1, m: 2, s: 0 }, iso: 3, spr: 1 };
(function parse() {
  var m = /[#&]t=([0-9.\-]+)/.exec(location.hash); if (!m) return;
  var a = m[1].split('.').map(Number); if (a.length < 12 || a.some(isNaN)) return;
  function c(v, lo, hi) { return Math.max(lo, Math.min(hi, Math.round(v))); }
  cfg.jar = c(a[0], 0, 2); cfg.lid = c(a[1], 0, 1); cfg.light = c(a[2], 0, 2); cfg.temp = c(a[3], 12, 34);
  var left = MAXP; KEYS.forEach(function (k, i) { var v = Math.min(left, c(a[4 + i], 0, MAXP)); cfg.pl[k] = v; left -= v; });
  cfg.iso = c(a[10], 0, 8); cfg.spr = c(a[11], 0, 1);
})();
function code() { return [cfg.jar, cfg.lid, cfg.light, cfg.temp].concat(KEYS.map(function (k) { return cfg.pl[k]; }), [cfg.iso, cfg.spr]).join('.'); }
function shareUrl() { return SITE + '#t=' + code(); }

var W, plants = [], speed = 1, over = false;
function reset() {
  W = { h: 9, S: 215, A: 6, G: 3, D: 0, lost: 0, added: 224, mold: 0, T: 22, rh: .6, ev: 0, co: 0, tr: 0, dr: 0 };
  over = false; plants = []; syncPlants();
}
function syncPlants() {
  KEYS.forEach(function (k) {
    var cur = plants.filter(function (p) { return p.k === k; });
    while (cur.length > cfg.pl[k]) { var q = cur.pop(); plants.splice(plants.indexOf(q), 1); }
    while (cur.length < cfg.pl[k]) {
      var used = plants.map(function (p) { return p.slot; }), s = 0; while (used.indexOf(s) >= 0) s++;
      var n = { k: k, slot: s, h: 1, g: .8, yaw: s * 2.4, seed: s % 3 }; plants.push(n); cur.push(n);
    }
  });
}
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function cap(T) { return 10 * Math.pow(1.062, T - 22); }
function dayLight(h) { return Math.max(0, Math.sin((h % 24 - 7) / 13 * Math.PI)) * ((h % 24) > 7 && (h % 24) < 20 ? 1 : 0); }
function step(dt) { /* dt en horas. Modelo didactico simplificado: el agua solo cambia de sitio */
  var d = dayLight(W.h), li = [.3, .75, 1.25][cfg.light] * d, open = !cfg.lid;
  var amb = cfg.temp + (d - .5) * 4, T = amb + li * (open ? 2 : 0) + (open ? 0 : [1, 4, 19][cfg.light] * d);
  W.T += (T - W.T) * Math.min(1, dt * .6);
  var C = cap(W.T), CG = cap(amb - 1.5), dry = Math.max(0, 1 - W.A / C), leaf = 0;
  plants.forEach(function (p) { leaf += p.h * p.g * (p.k === 's' ? .15 : p.k === 'm' ? .3 : 1); });
  var ev = Math.min(W.S, 3.2 * (.2 + li) * clamp(W.S / 120, 0, 1) * dry * dt);
  var tr = Math.min(W.S - ev, .55 * leaf * (.05 + li) * clamp(W.S / 60, 0, 1) * dry * dt);
  W.S -= ev + tr; W.A += ev + tr;
  var co = clamp((W.A - CG * .9) * .7 * dt, 0, W.A); W.A -= co; W.G += co;
  var re = Math.min(W.G, .9 * W.G / (W.G + 6) * (.2 + li) * Math.max(0, 1 - W.A / C) * 3 * dt); W.G -= re; W.A += re;
  var dr = Math.min(W.G, (Math.max(0, W.G - 9) * .16 + W.G * .012) * dt); W.G -= dr; W.S += dr;
  if (W.S > 310) { var q = (W.S - 310) * .25 * dt; W.S -= q; W.D += q; }
  if (W.S < 160 && W.D > 0) { var u = Math.min(W.D, .6 * dt); W.D -= u; W.S += u; }
  var lo = open ? Math.max(0, W.A - .45 * cap(amb)) * .55 * dt : W.A * .0004 * dt; lo = Math.min(lo, W.A); W.A -= lo; W.lost += lo;
  W.rh = clamp(W.A / C, 0, 1); var k = Math.min(1, dt * .5);
  W.ev += (ev / dt - W.ev) * k; W.tr += (tr / dt - W.tr) * k; W.co += (co / dt - W.co) * k; W.dr += (dr / dt - W.dr) * k;
  var dd = dt / 24, wet = W.S > 270 || W.D > 40;
  W.mold = clamp(W.mold + dd * ((wet && !open ? .05 : -.02) - (cfg.spr && W.S > 60 ? .035 : 0) - (open ? .05 : 0)), 0, 1);
  plants.forEach(function (p) {
    var s = SP[p.k], bad = 0;
    if (W.S < s.smin) bad += .1 * (1 - W.S / s.smin) + .03;
    if (W.S > s.smax) bad += .04; if (W.D > 110) bad += .04;
    if (s.rh && W.rh < s.rh) bad += .035 * (1 - W.rh / s.rh) * 2;
    if (s.rhmax && W.rh > s.rhmax) bad += .035;
    if (W.T > s.tmax) bad += .03 * (W.T - s.tmax);
    if (cfg.light === 0) bad += s.low; bad += W.mold * .02; if (cfg.iso > 4) bad += .004 * (cfg.iso - 4);
    p.h = clamp(p.h + dd * (bad > .003 ? -bad : .05), 0, 1);
    if (p.h > .6) p.g = Math.min(1.12, p.g + dd * .0025 * (.5 + cfg.light * .5));
  });
  W.h += dt;
  if (plants.length && !over && plants.every(function (p) { return p.h < .06; })) { over = true; showEnd(); }
}
function advance(days) { for (var i = 0; i < days * 24 && !over; i++) step(1); }

/* ───────── Diagnostico ───────── */
function diag() {
  function a(t, u, l) { return [t, u, l]; }
  if (!plants.length) return a(L('Añade alguna planta para empezar.', 'Add a plant to get started.'));
  if (W.T > 34) return a(L('Demasiado calor dentro: ', 'Too hot inside: ') + Math.round(W.T) + ' °C. ' + L('Con sol directo el cristal hace de horno.', 'Direct sun turns the glass into an oven.'), 'cuidados-terrario-cerrado.html', 'dónde colocarlo');
  if (W.D > 110) return a(L('Hay agua encharcada en el drenaje. Quita la tapa unos días.', 'Water is pooling in the drainage layer. Take the lid off for a few days.'), 'cuidados-terrario-cerrado.html', 'qué hacer si riegas de más');
  if (W.mold > .25) return a(L('Está saliendo moho: demasiada humedad y poca ventilación.', 'Mould is growing: too much moisture, too little air.'), 'moho-en-terrario.html', 'cómo quitar el moho');
  if (cfg.pl.s && W.rh > .8) return a(L('La suculenta sufre con tanta humedad: va mejor en un terrario abierto.', 'The succulent hates this humidity: it belongs in an open terrarium.'), 'terrario-con-suculentas.html', 'terrario con suculentas');
  if (W.S < 90) return a(L('La tierra se está secando. ', 'The soil is drying out. ') + (cfg.lid ? L('Pulveriza un poco de agua.', 'Mist it a little.') : L('Sin tapa, el agua se escapa.', 'With no lid, the water escapes.')), cfg.lid ? 'cuidados-terrario-cerrado.html' : 'terrario-abierto.html', 'cuándo regar');
  if (cfg.iso > 4) return a(L('Son muchos bichos bola para este tarro: pueden comerse los brotes.', 'That is a lot of pill bugs for this jar: they may eat new shoots.'), 'escuadron-limpieza.html', 'cuántos poner');
  if (!cfg.lid) return a(L('Terrario abierto: el vapor se escapa y tendrás que regar.', 'Open terrarium: vapour escapes, so you will have to water it.'), 'terrario-abierto.html', 'cuidar un terrario abierto');
  if (W.G > 9) return a(L('El cristal está empañado: es el agua condensándose. Es normal.', 'The glass is foggy: that is water condensing. Perfectly normal.'), 'terrario-empanado.html', 'por qué se empaña');
  return a(L('En equilibrio: el agua da vueltas y no hace falta regar.', 'In balance: the water keeps cycling and needs no top-up.'), 'cuidados-terrario-cerrado.html', 'cuidados del terrario cerrado');
}

/* ───────── Interfaz ───────── */
function seg(name, label, opts) {
  return '<fieldset class="tv-f"><legend>' + label + '</legend><div class="tv-seg">' + opts.map(function (o, i) {
    return '<label><input type="radio" name="tv-' + name + '" value="' + i + '"' + (cfg[name] === i ? ' checked' : '') + '><span>' + o + '</span></label>'; }).join('') + '</div></fieldset>';
}
root.innerHTML =
'<div class="tv-stage"><canvas class="tv-c" tabindex="0" role="img" aria-label="' + L('Terrario en 3D. Arrastra o usa las flechas para girarlo.', '3D terrarium. Drag or use the arrow keys to rotate it.') + '"></canvas>' +
'<div class="tv-labels" hidden></div>' +
'<div class="tv-top"><div class="tv-day"><b data-o="day">0</b> <span data-o="dayw"></span><small data-o="clock"></small></div>' +
'<div class="tv-speed" role="group" aria-label="' + L('Velocidad', 'Speed') + '"><button data-s="0" aria-label="' + L('Pausa', 'Pause') + '">❚❚</button><button data-s="1" class="on">×1</button><button data-s="8">×8</button></div></div>' +
'<div class="tv-end" hidden></div>' +
'<div class="tv-act"><button data-a="spray">' + L('Pulverizar', 'Mist') + '</button><button data-a="pour">' + L('Echar un vaso', 'Pour a glass') + '</button><button data-a="labels" aria-pressed="false">' + L('Ver el ciclo del agua', 'Show the water cycle') + '</button></div></div>' +
'<div class="tv-panel"><p class="tv-diag" aria-live="polite"></p>' +
'<div class="tv-bar" role="img" aria-label="' + L('Reparto del agua', 'Where the water is') + '"><i class="b1"></i><i class="b2"></i><i class="b3"></i><i class="b4"></i><i class="b5"></i></div>' +
'<ul class="tv-key"><li class="b1">' + L('Tierra', 'Soil') + ' <b data-o="S"></b></li><li class="b2">' + L('Aire', 'Air') + ' <b data-o="A"></b></li><li class="b3">' + L('Cristal', 'Glass') + ' <b data-o="G"></b></li><li class="b4">' + L('Drenaje', 'Drainage') + ' <b data-o="D"></b></li><li class="b5">' + L('Perdida', 'Lost') + ' <b data-o="lost"></b></li></ul>' +
'<div class="tv-nums"><span>' + L('Humedad del aire', 'Humidity') + ' <b data-o="rh"></b></span><span>' + L('Dentro', 'Inside') + ' <b data-o="T"></b></span><span>' + L('Salud', 'Health') + ' <b data-o="hp"></b></span></div>' +
seg('jar', L('Recipiente', 'Container'), JARS.map(function (j) { return j[1]; })) +
seg('lid', L('Tapa', 'Lid'), [L('Abierto', 'Open'), L('Cerrado', 'Closed')]) +
seg('light', L('Luz', 'Light'), [L('Sombra', 'Shade'), L('Sin sol directo', 'Bright, indirect'), L('Sol directo', 'Direct sun')]) +
'<label class="tv-range"><span>' + L('Temperatura de la habitación', 'Room temperature') + ' <b data-o="temp"></b></span><input type="range" min="12" max="34" step="1" value="' + cfg.temp + '"></label>' +
'<fieldset class="tv-f"><legend>' + L('Plantas', 'Plants') + ' <small data-o="np"></small></legend><div class="tv-pl">' + KEYS.map(function (k) { return stepper(k, SP[k].n); }).join('') + '</div></fieldset>' +
'<fieldset class="tv-f"><legend>' + L('Equipo de limpieza', 'Clean-up crew') + '</legend><div class="tv-pl">' + stepper('iso', L('Bichos bola', 'Pill bugs')) +
'<label class="tv-chk"><input type="checkbox" data-c="spr"' + (cfg.spr ? ' checked' : '') + '> ' + L('Colémbolos', 'Springtails') + '</label></div></fieldset>' +
'<div class="tv-btns"><button data-a="skip" class="tv-p">' + L('Avanzar 30 días', 'Skip 30 days') + '</button><button data-a="photo">' + L('Guardar foto', 'Save picture') + '</button><button data-a="share">' + L('Compartir', 'Share') + '</button><button data-a="reset">' + L('Empezar de nuevo', 'Start over') + '</button></div>' +
(EMBED ? '<p class="tv-credit"><a href="' + SITE + '" target="_blank" rel="noopener">EcoCristal.es</a></p>' : '') + '<p class="tv-msg" role="status"></p></div>';
function stepper(k, n) { return '<div class="tv-st"><span>' + n + '</span><button data-m="' + k + '" aria-label="' + L('Quitar ', 'Remove ') + n + '">−</button><b data-o="n-' + k + '"></b><button data-p="' + k + '" aria-label="' + L('Añadir ', 'Add ') + n + '">+</button></div>'; }
function $(s) { return root.querySelector(s); }
var O = {}; root.querySelectorAll('[data-o]').forEach(function (e) { O[e.getAttribute('data-o')] = e; });
var bars = root.querySelectorAll('.tv-bar i'), msgT;
function set(k, v) { if (O[k] && O[k].textContent !== v) O[k].textContent = v; }
function say(t) { $('.tv-msg').textContent = t; clearTimeout(msgT); msgT = setTimeout(function () { $('.tv-msg').textContent = ''; }, 5000); }
function track(n) { try { if (window.gtag) window.gtag('event', n, { event_category: 'terrario_virtual' }); } catch (e) {} }
function hp() { var s = 0; plants.forEach(function (p) { s += p.h; }); return plants.length ? s / plants.length : 0; }
var lastD = '';
function ui() {
  var dd = Math.floor(W.h / 24), hh = Math.floor(W.h % 24), tot = W.S + W.A + W.G + W.D + W.lost;
  set('day', String(dd)); set('dayw', EN ? (dd === 1 ? 'day' : 'days') : (dd === 1 ? 'día' : 'días')); set('clock', (hh < 10 ? '0' : '') + hh + ':00');
  [W.S, W.A, W.G, W.D, W.lost].forEach(function (v, i) { bars[i].style.width = (v / tot * 100).toFixed(1) + '%'; });
  ['S', 'A', 'G', 'D', 'lost'].forEach(function (k) { set(k, Math.round(W[k] / tot * 100) + '%'); });
  set('rh', Math.round(W.rh * 100) + '%'); set('T', Math.round(W.T) + ' °C'); set('hp', Math.round(hp() * 100) + '%'); set('temp', cfg.temp + ' °C');
  KEYS.forEach(function (k) { set('n-' + k, String(cfg.pl[k])); }); set('n-iso', String(cfg.iso)); set('np', plants.length + '/' + MAXP);
  var g = diag(), key = g.join('|'); if (key !== lastD) {
    lastD = key; var el = $('.tv-diag'); el.textContent = g[0];
    if (g[1] && !EN) { var a = document.createElement('a'); a.href = BASE + g[1]; a.textContent = 'Guía: ' + g[2]; if (EMBED) { a.target = '_blank'; a.rel = 'noopener'; } el.appendChild(document.createTextNode(' ')); el.appendChild(a); }
  }
}
function why() {
  if (W.T > 33 || (cfg.light === 2 && cfg.lid)) return L('Se ha cocido: sol directo sobre un cristal cerrado.', 'It cooked: direct sun on closed glass.');
  if (W.S < 60) return cfg.lid ? L('Se ha secado del todo.', 'It dried out completely.') : L('Se ha secado: sin tapa, el agua se fue al aire de la habitación.', 'It dried out: with no lid, the water left into the room.');
  if (W.D > 60 || W.S > 290) return L('Se ha ahogado: demasiada agua y sin sitio por donde salir.', 'It drowned: too much water with nowhere to go.');
  return L('Las plantas no encajaban en este ambiente.', 'These plants did not suit this environment.');
}
function showEnd() {
  var e = $('.tv-end'), d = Math.floor(W.h / 24); e.hidden = false;
  e.innerHTML = '<div><p class="tv-big">' + d + ' ' + L('días', 'days') + '</p><p>' + why() + '</p><button data-a="reset" class="tv-p">' + L('Intentarlo otra vez', 'Try again') + '</button> <button data-a="share">' + L('Retar a alguien', 'Challenge a friend') + '</button></div>'; track('tv_fin');
}
root.addEventListener('change', function (e) {
  var t = e.target, n = t.name && t.name.slice(3);
  if (n === 'jar' || n === 'lid' || n === 'light') { cfg[n] = +t.value; if (n === 'jar') buildJar(); track('tv_' + n); }
  if (t.getAttribute('data-c') === 'spr') cfg.spr = t.checked ? 1 : 0; ui(); kick();
});
root.addEventListener('input', function (e) { if (e.target.type === 'range') { cfg.temp = +e.target.value; ui(); } });
root.addEventListener('click', function (e) {
  var b = e.target.closest('button'); if (!b) return;
  var p = b.getAttribute('data-p'), m = b.getAttribute('data-m'), s = b.getAttribute('data-s'), a = b.getAttribute('data-a');
  if (p || m) {
    var k = p || m, dl = p ? 1 : -1;
    if (k === 'iso') cfg.iso = clamp(cfg.iso + dl, 0, 8);
    else if (p && plants.length >= MAXP) say(L('No caben más plantas en este tarro.', 'No more plants fit in this jar.'));
    else { cfg.pl[k] = Math.max(0, cfg.pl[k] + dl); syncPlants(); }
  }
  if (s !== null) { speed = +s; root.querySelectorAll('[data-s]').forEach(function (x) { x.classList.toggle('on', x === b); }); }
  if (a === 'spray') { W.S += 15; W.G += 3; W.added += 18; burst = 1; }
  if (a === 'pour') { W.S += 200; W.added += 200; burst = 1.6; }
  if (a === 'labels') { labels = !labels; b.setAttribute('aria-pressed', labels); $('.tv-labels').hidden = !labels; track('tv_ciclo'); }
  if (a === 'skip') { advance(30); track('tv_30dias'); if (!over) say(L('Han pasado 30 días. Mira cómo ha cambiado el agua.', '30 days have passed. See where the water went.')); }
  if (a === 'reset') { $('.tv-end').hidden = true; reset(); }
  if (a === 'photo') photo();
  if (a === 'share') share();
  ui(); kick();
});
function share() {
  var d = Math.floor(W.h / 24), u = shareUrl(), t = over ? L('Mi terrario virtual ha aguantado ' + d + ' días. ¿Lo superas?', 'My virtual terrarium lasted ' + d + ' days. Can you beat it?') : L('Mira el terrario virtual que he montado. Ya lleva ' + d + ' días.', 'Look at the virtual terrarium I built. ' + d + ' days and counting.');
  track('tv_compartir');
  function copy() { if (navigator.clipboard) navigator.clipboard.writeText(t + ' ' + u).then(function () { say(L('Enlace copiado.', 'Link copied.')); }, function () { say(u); }); else say(u); }
  if (navigator.share) navigator.share({ title: L('Terrario virtual', 'Virtual terrarium'), text: t, url: u }).catch(function (e) { if (e.name !== 'AbortError') copy(); }); else copy();
}
function photo() {
  if (!gl) return; draw(0); var c = document.createElement('canvas'), w = c.width = cv.width, h = c.height = cv.height, x = c.getContext('2d'), f = Math.round(Math.min(w, h) * .042);
  x.drawImage(cv, 0, 0); x.fillStyle = 'rgba(30,58,47,.85)'; x.fillRect(0, h - f * 2.4, w, f * 2.4); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = '500 ' + f + 'px "DM Sans",sans-serif';
  var d = Math.floor(W.h / 24); x.fillText(L('Mi terrario: ' + d + ' días', 'My terrarium: ' + d + ' days'), f, h - f * 1.2); x.textAlign = 'right'; x.fillText('ecocristal.es', w - f, h - f * 1.2);
  c.toBlob(function (b) { var a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = L('mi-terrario.png', 'my-terrarium.png'); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000); }); track('tv_foto');
}

/* ───────── WebGL ───────── */
var cv = $('.tv-c'), gl = cv.getContext('webgl2', { antialias: true, alpha: false });
var labels = false, burst = 0, raf = 0, visible = true, last = 0, time = 0;
if (!gl) { $('.tv-stage').classList.add('tv-nogl'); $('.tv-stage').insertAdjacentHTML('beforeend', '<p class="tv-no">' + L('Tu navegador no puede mostrar el 3D, pero la simulación funciona: mira los datos.', 'Your browser cannot show the 3D view, but the simulation still works: watch the numbers.') + '</p>'); }

function rnd(s) { var x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
function n2(x, y) { var i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); function h(p, q) { return rnd(p * 1.7 + q * 57.3); } return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; }
function ss(a, b, x) { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
var HGT = [2.5, 2.2, 3.05], PROF = [
  function (t) { return (.9 + .12 * Math.sqrt(clamp(t / .05, 0, 1))) - .3 * ss(.76, .9, t); },
  function (t) { return 1.28 * Math.sqrt(Math.max(0, 1 - Math.pow((t - .47) / .6, 2))); },
  function (t) { return (.94 + .14 * Math.sqrt(clamp(t / .05, 0, 1))) - .72 * ss(.5, .8, t); }];
function R(y) { return PROF[cfg.jar](clamp(y / HGT[cfg.jar], 0, 1)); }
var Y1 = .3, Y2 = .37, Y3 = .82;
function soilY(x, z) { return Y3 + .1 * (n2(x * 1.6 + 5, z * 1.6 + 9) - .5) + .1 * Math.exp(-(x * x + z * z) * 1.4) + .03 * n2(x * 7, z * 7); }

var ST = 14; /* pos3 nor3 col3 uv2 kind sway pad */
function M() { this.v = []; }
M.prototype.p = function (p, n, c, u, k, s) { this.v.push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], u[0], u[1], k, s || 0, 0); };
M.prototype.grid = function (nu, nv, f, c, k, sw) { /* f(u,v)->[p,uv,(col),(sway)] ; normales por diferencias */
  var g = [], i, j, me = this; for (j = 0; j <= nv; j++) { g[j] = []; for (i = 0; i <= nu; i++) g[j][i] = f(i / nu, j / nv); }
  function nor(i, j) { var a = g[j][Math.max(0, i - 1)][0], b = g[j][Math.min(nu, i + 1)][0], d = g[Math.max(0, j - 1)][i][0], e = g[Math.min(nv, j + 1)][i][0]; return norm(cross(sub(b, a), sub(e, d))); }
  function em(i, j) { var q = g[j][i]; if (!q.n) q.n = nor(i, j); me.p(q[0], q.n, q[2] || c, q[1], k, q[3] !== undefined ? q[3] : sw || 0); }
  for (j = 0; j < nv; j++) for (i = 0; i < nu; i++) { em(i, j); em(i + 1, j); em(i + 1, j + 1); em(i, j); em(i + 1, j + 1); em(i, j + 1); }
};
function sub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; } function add(a, b, s) { return [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s]; }
function cross(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }
function norm(a) { var l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
function buf(m) { var b = { vao: gl.createVertexArray(), vb: gl.createBuffer(), n: 0 }; gl.bindVertexArray(b.vao); gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); [[0, 3, 0], [1, 3, 3], [2, 3, 6], [3, 2, 9], [4, 2, 11]].forEach(function (a) { gl.enableVertexAttribArray(a[0]); gl.vertexAttribPointer(a[0], a[1], gl.FLOAT, false, ST * 4, a[2] * 4); }); gl.bindVertexArray(null); fill(b, m); return b; }
function fill(b, m) { gl.bindBuffer(gl.ARRAY_BUFFER, b.vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(m.v), gl.STATIC_DRAW); b.n = m.v.length / ST; }

/* hoja: tira curvada con pliegue central */
function leaf(m, o, dir, len, wid, bend, col, kind, s0, s1, thick) {
  var d = norm(dir), side = norm(cross(d, [0, 1, 0.001])), up = cross(side, d);
  m.grid(4, 6, function (u, v) {
    var x = u * 2 - 1, w = Math.pow(Math.sin(Math.PI * Math.min(1, .06 + v * .94)), .75) * wid * (1 - .25 * v), a = v * len;
    var p = add(o, d, a * (1 - .15 * Math.abs(bend) * v)); p = add(p, side, x * w); p = add(p, up, Math.abs(x) * w * .28 - bend * v * v * len + (thick || 0) * (1 - x * x) * Math.sin(Math.PI * v));
    return [p, [x, v], null, s0 + (s1 - s0) * v];
  }, col, kind);
}
function stem(m, a, b, r, col, s0, s1) { var d = norm(sub(b, a)), sx = norm(cross(d, [.01, .2, 1])), sy = cross(d, sx); m.grid(5, 1, function (u, v) { var t = u * 6.283, c = Math.cos(t) * r * (1 - .3 * v), s = Math.sin(t) * r * (1 - .3 * v), p = add(a, sub(b, a), v); return [add(add(p, sx, c), sy, s), [0, 0], null, s0 + (s1 - s0) * v]; }, col, 0); }
function blob(m, o, r, col, kind, sq, nu, nv, bump) { m.grid(nu || 14, nv || 9, function (u, v) { var t = -u * 6.283, f = v * Math.PI, k = r * (1 + (bump || 0) * (n2(Math.cos(t) * Math.sin(f) * 2.5 + o[0] * 9 + 20, Math.cos(f) * 2.5 + Math.sin(t) * Math.sin(f) * 2.5 + 20) - .5)); return [[o[0] + Math.cos(t) * Math.sin(f) * k, o[1] + Math.cos(f) * k * sq, o[2] + Math.sin(t) * Math.sin(f) * k], [u * 4, v * 2]]; }, col, kind); }

var GEO = {};
function geo(k, seed) {
  var id = k + seed; if (GEO[id]) return GEO[id]; var m = new M(), q = seed * 31 + 7, i, j, a, r = function () { return rnd(q += 1.37); };
  if (k === 'f' || k === 'r') {
    for (i = 0; i < 7; i++) {
      a = i * 2.4 + r() * .5; var rad = i ? .09 + r() * .1 : 0, hh = .2 + (i ? r() * .16 : .24), top = [Math.cos(a) * rad * 1.7, hh, Math.sin(a) * rad * 1.7];
      stem(m, [Math.cos(a) * rad * .5, -.03, Math.sin(a) * rad * .5], top, .012, [.42, .5, .3], 0, hh);
      for (var l = 0; l < 3; l++) { var y = top[1] * (1 - l * .3), ba = a + l * 1.57, sz = .15 + l * .035 + r() * .03, o = [top[0] * (1 - l * .22), y, top[2] * (1 - l * .22)]; for (j = 0; j < 2; j++) { var b = ba + j * Math.PI; leaf(m, o, [Math.cos(b), .42 - l * .16, Math.sin(b)], sz * 1.25, sz * .5, .3, k === 'f' ? [.16, .36, .17] : [.24, .3, .17], k === 'f' ? 5 : 6, y, y + .05); } }
    }
  } else if (k === 'h') {
    for (i = 0; i < 13; i++) {
      a = i * 2.4; var ln = .48 + r() * .22, el = 1.25 - i * .055, pr = [0, 0, 0], di = [Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)], sd = [-Math.sin(a), 0, Math.cos(a)];
      for (j = 1; j <= 13; j++) {
        var t = j / 13, nx = add(pr, di, ln / 13); stem(m, pr, nx, .007 * (1.2 - t), [.3, .36, .16], pr[1], nx[1]);
        var pl = .13 * Math.sin(Math.PI * Math.min(1, .15 + t * .87)); if (j > 1 && pl > .012) for (l = -1; l < 2; l += 2) leaf(m, nx, [sd[0] * l + di[0] * .45, di[1] * .3 + .05, sd[2] * l + di[2] * .45], pl, .022, .25, [.27, .5 + r() * .06, .17], 7, nx[1], nx[1]);
        pr = nx; di = norm([di[0], di[1] - .115, di[2]]);
      }
    }
  } else if (k === 'p') {
    for (i = 0; i < 8; i++) { a = i * .785 + r() * .4; var P = [0, .02, 0], h = a; for (j = 0; j < 9; j++) { h += (r() - .5) * .7; var N = [P[0] + Math.cos(h) * .062, .03 + .05 * Math.sin(j * .5) + r() * .025, P[2] + Math.sin(h) * .062]; stem(m, P, N, .006, [.35, .27, .16], P[1], N[1]); leaf(m, N, [Math.cos(h + (j % 2 ? 1.3 : -1.3)), .5, Math.sin(h + (j % 2 ? 1.3 : -1.3))], .075 + r() * .025, .036, .2, [.25, .47 + r() * .08, .18], 7, N[1], N[1]); P = N; } }
  } else if (k === 'm') {
    for (i = 0; i < 5; i++) { a = i * 2.4; rad = i ? .17 : 0; blob(m, [Math.cos(a) * rad, .005, Math.sin(a) * rad], .13 + r() * .06, [.3, .45, .14], 4, .62, 18, 10, .35); }
    for (i = 0; i < 260; i++) { a = r() * 6.283; rad = Math.sqrt(r()) * .27; var yy = .085 * (1 - rad * rad * 9) + .015, x0 = Math.cos(a) * rad, z0 = Math.sin(a) * rad; leaf1(m, [x0, yy, z0], [Math.cos(a) * rad * 2 + (r() - .5) * .8, 1, Math.sin(a) * rad * 2 + (r() - .5) * .8], .035 + r() * .025, [.36, .53 + r() * .12, .17]); }
  } else {
    for (i = 0; i < 26; i++) { a = i * 2.39996; var e = 1.25 - i * .043, ln2 = .09 + i * .0068; leaf(m, [Math.cos(a) * .015, .05, Math.sin(a) * .015], [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)], ln2 * 1.15, ln2 * .36, -.12, [.5, .64, .55], 8, .02, .06, .03); }
  }
  return GEO[id] = buf(m);
}
function leaf1(m, o, d, len, c) { d = norm(d); var s = norm(cross(d, [.3, .1, 1])), a = add(o, s, .005), b = add(o, s, -.005), t = add(o, d, len), n = norm([d[0], .8, d[2]]); m.p(a, n, c, [0, 0], 0, .05); m.p(b, n, c, [0, 0], 0, .05); m.p(t, n, c, [0, 1], 0, .06); }

/* Shaders */
var CM = 'precision highp float;float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}\n';
var VS = '#version 300 es\n' + CM + 'layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 aC;layout(location=3)in vec2 aU;layout(location=4)in vec2 aK;uniform mat4 uVP,uSV;uniform vec4 uO;uniform vec2 uRo;uniform float uT,uHp,uIn,uH,uLid;uniform float uPr[32];out vec3 vP,vN,vC;out vec2 vU;out float vK;out vec4 vS;\n' +
'float prof(float y){float t=clamp(y/uH,0.,1.)*31.;int i=int(min(t,30.));return mix(uPr[i],uPr[i+1],t-float(i));}\n' +
'void main(){vec3 p=aP;float dr=(1.-smoothstep(0.,.65,uHp))*step(.001,aK.y);p.y*=1.-.62*dr;p.xz*=1.+.25*dr;p*=uO.w;float w=aK.y*uO.w;p.x+=sin(uT*1.1+uO.x*5.+aP.z*4.)*.025*w;p.z+=cos(uT*.9+uO.z*5.)*.02*w;\n' +
'p.xz=mat2(uRo.x,uRo.y,-uRo.y,uRo.x)*p.xz;vec3 n=aN;n.xz=mat2(uRo.x,uRo.y,-uRo.y,uRo.x)*n.xz;p+=uO.xyz;if(uIn>.5){p.y=min(p.y,uLid>.5?uH-.07:99.);float l=length(p.xz),r=prof(p.y)-.05;if(l>r)p.xz*=r/l;}vP=p;vN=n;vC=aC;vU=aU;vK=aK.x;vS=uSV*vec4(p,1.);gl_Position=uVP*vec4(p,1.);}';
var FS = '#version 300 es\n' + CM + 'precision highp sampler2DShadow;in vec3 vP,vN,vC;in vec2 vU;in float vK;in vec4 vS;uniform sampler2DShadow uSh;uniform vec3 uL,uSun,uSky,uGr,uEye,uBg;uniform float uHp,uMo,uWet,uDr;out vec4 o;\n' +
'vec3 vor(vec2 p){vec2 i=floor(p),f=fract(p);float a=9.,b=9.;float id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=g+.5+.38*(vec2(h1(i+g),h1(i+g+7.))-.5)*2.-f;float d=dot(c,c);if(d<a){b=a;a=d;id=h1(i+g+3.);}else b=min(b,d);}return vec3(sqrt(a),sqrt(b),id);}\n' +
'float sh(){vec3 s=vS.xyz/vS.w*.5+.5;if(s.z>1.||any(lessThan(s.xy,vec2(0)))||any(greaterThan(s.xy,vec2(1))))return 1.;float r=0.;for(int i=0;i<4;i++)r+=texture(uSh,vec3(s.xy+(vec2(i&1,i>>1)-.5)*.0022,s.z-.0035));return r*.25;}\n' +
'void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.)N=-N;vec3 c=vC;float k=vK,sp=0.,tr=0.,ao=1.,al=1.;\n' +
'if(k<.5){}else if(k<1.5){float n=ns(vU*26.)*.55+ns(vU*70.)*.45;c*=.62+.75*n;{vec2 q=vU*30.,i=floor(q),f=fract(q)-.5;float a=h1(i);c=mix(c,vec3(.78,.74,.66),step(.9,a)*smoothstep(.3,.18,length(f-(vec2(h1(i+3.),h1(i+8.))-.5)*.4))*.75);};c*=mix(1.18,.62,uWet);sp=.25*uWet*n;}\n' +
'else if(k<2.5){vec3 v=vor(vU*9.);c=mix(vec3(.93,.91,.87),vec3(.72,.69,.64),v.z);float e=smoothstep(.0,.22,v.y-v.x);e=smoothstep(.02,.34,v.y-v.x);c*=.22+.78*e;c*=1.12-.55*v.x*v.x*2.;sp=.3;if(vU.y<uDr){c=mix(c,vec3(.32,.52,.56),.55);sp=.8;}}\n' +
'else if(k<3.5){vec3 v=vor(vU*22.);c=mix(vec3(.97),vec3(.86,.85,.82),v.z)*(.5+.5*smoothstep(0.,.25,v.y-v.x));}\n' +
'else if(k<4.5){float n=ns(vP.xz*42.)*.5+ns(vP.zy*60.+vP.x*30.)*.5;c*=.5+n*.95;tr=.15;}\n' +
'else if(k<6.5){float x=abs(vU.x),y=vU.y;float w=1.-smoothstep(.03,.09,x);float s=fract((y-x*.32)*6.5);w=max(w,(1.-smoothstep(.07,.2,min(s,1.-s)))*(1.-x*.5));float s2=fract((y+x*.6)*13.);w=max(w,.45*(1.-smoothstep(.05,.2,min(s2,1.-s2))));c=mix(c,k<5.5?vec3(.9,.94,.84):vec3(.93,.36,.5),w*.85);tr=.35;sp=.12;}\n' +
'else if(k<7.5){c*=1.-.25*(1.-smoothstep(.0,.12,abs(vU.x)))+.25*vU.y;tr=.4;sp=.1;}\n' +
'else if(k<8.5){c=mix(c,vec3(.86,.52,.52),smoothstep(.8,1.,vU.y)*.7);c*=.75+.35*vU.y;tr=.15;sp=.15;}\n' +
'else if(k<9.5){float d=length(vP.xz);float g=ns(vec2(vP.x*1.1+3.,vP.z*16.))*.6+ns(vec2(vP.x*4.,vP.z*60.))*.4;c*=.8+.35*g;c*=1.-.5*smoothstep(.06,.0,abs(fract(vP.z*.62+.3)-.5))*.6;c*=mix(.5,1.,smoothstep(.85,1.7,d));al=1.-smoothstep(2.6,5.6,d);}\n' +
'else if(k<10.5){float n=ns(vU*vec2(40.,14.))*.6+ns(vU*90.)*.4;c*=.72+.5*n;}\n' +
'else if(k<11.5){c*=.75+.45*ns(vP.xz*24.+vP.y*30.);}\n' +
'if((k>4.5&&k<8.6)||k>3.5&&k<4.5){vec3 dd=mix(vec3(.3,.2,.1),vec3(.62,.52,.2),smoothstep(.05,.5,uHp));c=mix(dd*(.6+.5*dot(c,vec3(.6))),c,smoothstep(.15,.8,uHp));tr*=uHp;}\n' +
'if(k>.5&&k<1.5||k>3.5&&k<4.5||k>10.5){float m=smoothstep(1.-uMo*.75,1.1-uMo*.6,ns(vP.xz*5.+9.)*.65+ns(vP.xz*38.)*.4);c=mix(c,vec3(.9,.92,.9),m*.85);}\n' +
'c=pow(c,vec3(2.2));float s=sh(),nl=dot(N,uL);vec3 lit=uSun*max(nl,0.)*s+mix(uGr,uSky,N.y*.5+.5)*ao;lit+=uSun*tr*max(-nl,0.)*.9*s+uSun*tr*.18*s;vec3 r=c*lit;vec3 H=normalize(uL+V);r+=uSun*sp*pow(max(dot(N,H),0.),40.)*s*.5;\n' +
'r=r/(1.+r*.22);r=pow(r,vec3(1./2.2));o=vec4(r,al);}';
var GF = '#version 300 es\n' + CM + 'in vec3 vP,vN,vC;in vec2 vU;in float vK;in vec4 vS;uniform vec3 uL,uSun,uSky,uEye;uniform float uT,uFog,uSoil,uH,uBk;out vec4 o;\n' +
'vec4 lay(vec2 p,float dn){vec2 i=floor(p),f=fract(p)-.5;float a=h1(i),b=h1(i+11.);vec2 c=(vec2(b,h1(i+5.))-.5)*.5;float r=(.1+.24*a)*smoothstep(a*.85,a*.85+.25,dn);if(r<.02)return vec4(0);vec2 q=(f-c)/r;float d=length(q);return vec4(q,smoothstep(1.,.75,d),1.);}\n' +
'void main(){vec3 N=normalize(vN),V=normalize(uEye-vP);float f=abs(dot(N,V));if(dot(N,V)<0.)N=-N;float fr=pow(1.-f,3.);vec3 R=reflect(-V,N);float sp=pow(max(dot(R,uL),0.),180.)*1.2+pow(max(dot(R,uL),0.),18.)*.1;\n' +
'float win=smoothstep(.3,.34,R.x)*smoothstep(.62,.58,R.x)*smoothstep(-.05,0.,R.y)*smoothstep(.62,.57,R.y)*step(0.,R.z+.4);win*=1.-.8*smoothstep(.02,.0,abs(R.x-.46))-.8*smoothstep(.02,.0,abs(R.y-.28));\n' +
'vec3 sk=uSky*1.6+uSun*.35;vec3 c=sk*(.25+.75*fr);float a=.035+.5*fr;c=mix(c,vec3(1.),win*.6);a+=win*.12*(1.-uBk);a+=sp;c+=uSun*sp;\n' +
'float in1=smoothstep(uSoil,uSoil+.12,vU.y)*smoothstep(uH,uH-.12,vU.y);float fg=uFog*in1*(.55+.45*smoothstep(uSoil,uH*.8,vU.y));\n' +
'if(fg>.01){vec2 u=vU;float col=floor(u.x*5.5),cr=h1(vec2(col,3.)),xx=fract(u.x*5.5)-.5+.18*sin(u.y*9.+cr*6.);float sd=.02+.05*cr,ph=fract(uT*sd+cr);float yy=uH-(uH-uSoil)*ph*1.15;float on=step(cr,fg*1.25-.12);float dy=u.y-yy;float dd=length(vec2(xx*.18*1.0,min(dy,0.)*1.+max(dy,0.)*.55));float run=on*smoothstep(.03,.022,dd);float trl=on*smoothstep(.13,.05,abs(xx))*smoothstep(0.,.05,dy)*smoothstep(1.1,.1,dy);\n' +
'vec4 d1=lay(u*9.,fg*1.1),d2=lay(u*20.+4.,fg*1.35);float m=max(d1.z,d2.z*.8)*(1.-trl);vec2 q=d1.z>.1?d1.xy:d2.xy;if(run>.1){m=run;q=vec2(xx*6.,dy*30.);}\n' +
'float film=fg*(.3+.16*ns(u*6.))*(1.-trl*.8);float hi=smoothstep(.45,.1,length(q-vec2(-.35,.4))),lo=smoothstep(.4,1.,length(q-vec2(-.2,.3))*.8);float lu=dot(uSky+uSun*.5,vec3(.33));\n' +
'vec3 dc=mix(vec3(.75,.85,.82)*lu*1.3,vec3(.1,.17,.14)*lu,lo*.85)+hi*lu*1.3;float da=m*(.34+.5*hi+.42*lo);c=mix(c,vec3(.88,.95,.93)*lu*1.5,film/(film+a+.001));a=max(a,film);c=mix(c,dc,clamp(da*1.4,0.,1.));a=max(a,da);}\n' +
'c=c/(1.+c*.22);o=vec4(pow(c,vec3(1./2.2)),clamp(a,0.,.92)*(uBk>.5?.65:1.));}';
var PV = '#version 300 es\nprecision highp float;layout(location=0)in vec4 aP;layout(location=1)in vec4 aC;uniform mat4 uVP;uniform float uPx;out vec4 vC;void main(){gl_Position=uVP*vec4(aP.xyz,1.);gl_PointSize=aP.w*uPx/gl_Position.w;vC=aC;}';
var PF = '#version 300 es\nprecision highp float;in vec4 vC;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*2.;o=vec4(vC.rgb,vC.a*smoothstep(1.,.15,d));}';
var BV = '#version 300 es\nprecision highp float;out vec2 u;void main(){u=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(u*2.-1.,.9999,1.);}';
var BF = '#version 300 es\n' + CM + 'in vec2 u;uniform vec3 uA,uB,uSun;uniform float uAs,uDay;out vec4 o;void main(){vec2 p=(u-.5)*vec2(uAs,1.);vec3 c=mix(uA,uB,smoothstep(.0,.85,u.y));c+=uSun*.07*exp(-5.*dot(p-vec2(.38,.3),p-vec2(.38,.3)));for(int i=0;i<9;i++){float f=float(i);vec2 q=vec2(h1(vec2(f,1.))-.5,h1(vec2(f,2.))-.15)*vec2(1.6,.9);float r=.05+.07*h1(vec2(f,3.));c+=(uB*.05+uSun*.008)*smoothstep(r,r-.05,length(p-q));}c+=(h1(u*917.)-.5)*.012;o=vec4(c,1.);}';
var DF = '#version 300 es\nprecision highp float;void main(){}';
function prog(v, f) {
  var p = gl.createProgram(); [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]].forEach(function (s) { var o = gl.createShader(s[0]); gl.shaderSource(o, s[1]); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); });
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  var u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (var i = 0; i < n; i++) { var a = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[a] = gl.getUniformLocation(p, a); } return { p: p, u: u };
}
var P0, PG, PP, PB, PD, bStatic, bGlass, bLid, bIso, bTable, pv, pvb, shT, shF, prA = new Float32Array(32), slots = [];
function init() {
  P0 = prog(VS, FS); PG = prog(VS, GF); PP = prog(PV, PF); PB = prog(BV, BF); PD = prog(VS, DF);
  shT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, shT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1024, 1024, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]].forEach(function (a) { gl.texParameteri(gl.TEXTURE_2D, a[0], a[1]); });
  shF = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, shT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  pv = gl.createVertexArray(); pvb = gl.createBuffer(); gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pvb); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16); gl.bindVertexArray(null);
  var t = new M(); t.grid(48, 6, function (u, v) { var a = -u * 6.283, r = v * 5.6; return [[Math.cos(a) * r, -.035, Math.sin(a) * r], [u, v]]; }, [.66, .5, .35], 9); bTable = buf(t);
  var i = new M(); i.grid(10, 14, function (u, v) { var a = -u * 6.283, f = v * Math.PI, s = Math.sin(f), rr = 1 + .1 * Math.sin(v * 44); return [[-Math.cos(f) * .062, Math.max(-.005, Math.sin(a) * s * .03 * rr) + .008, Math.cos(a) * s * .034 * rr], [u, v], [.3 + .06 * Math.sin(v * 44), .31, .34]]; }, [.3, .3, .33], 0);
  for (var q = -1; q < 2; q += 2) stem(i, [.055, .012, q * .01], [.1, .022, q * .035], .003, [.25, .25, .27], 0, 0); bIso = buf(i);
  buildJar();
}
function buildJar() {
  if (!gl || !P0) return; var H = HGT[cfg.jar], i; for (i = 0; i < 32; i++) prA[i] = R(H * i / 31);
  var m = new M(), g = new M(), l = new M();
  function wall(a, b, k, c) { m.grid(72, 8, function (u, v) { var t = -u * 6.2832, y = a + (b - a) * v; if (k === 1 && v === 1) y = 0; var r = R(Math.max(y, a)) - .035, x = Math.cos(t) * r, z = Math.sin(t) * r; if (k === 1 && v === 1) y = soilY(x, z); return [[x, y, z], [u * 6.2832 * 1.02, y]]; }, c, k); }
  wall(.03, Y1, 2, [.9, .88, .84]); wall(Y1, Y2, 3, [.95, .95, .93]); wall(Y2, Y3, 1, [.33, .23, .15]);
  m.grid(64, 18, function (u, v) { var t = -u * 6.2832, r = v * (R(Y3) - .035), x = Math.cos(t) * r, z = Math.sin(t) * r; return [[x, soilY(x, z), z], [x, z]]; }, [.35, .245, .16], 1);
  var s = R(Y3);
  /* piedras y corteza */
  [[.62, .42, .13], [.72, .22, .08], [-.18, .78, .1], [-.3, .72, .055], [.5, -.62, .09]].forEach(function (p, j) { var x = p[0] * s * .92, z = p[1] * s * .92; blob(m, [x, soilY(x, z) + p[2] * .3, z], p[2], j % 2 ? [.55, .53, .5] : [.46, .46, .45], 11, .72, 14, 9, .5); });
  m.grid(9, 12, function (u, v) { var t = u * 6.283, r = .055 * (1 + .35 * n2(v * 6, u * 5)) * (1 - .3 * v) * Math.sqrt(Math.sin(Math.PI * clamp(v, .02, .98))) * 1.1, x = -.62 * s + v * .62 * s, z = .32 * s + v * .28 * s; return [[x + Math.sin(t) * r * .4, soilY(x, z) + .035 + .1 * Math.sin(v * 2.6) + Math.cos(t) * r, z + Math.sin(t) * r], [u, v]]; }, [.4, .28, .18], 10);
  g.grid(80, 60, function (u, v) { var t = -u * 6.2832, y = H * v, r = R(y); return [[Math.cos(t) * r, y, Math.sin(t) * r], [u * 6.2832, y]]; }, [1, 1, 1], 0);
  g.grid(80, 6, function (u, v) { var t = -u * 6.2832, a = v * 6.2832, r = R(H) + Math.cos(a) * .035; return [[Math.cos(t) * r, H + Math.sin(a) * .03, Math.sin(t) * r], [u * 6.2832, 0]]; }, [1, 1, 1], 0);
  var rn = R(H) - .02; l.grid(48, 14, function (u, v) { var t = -u * 6.2832, y, r; if (v < .25) { r = rn * v / .25 * .97; y = H - .16; } else if (v < .5) { r = rn * .97; y = H - .16 + (v - .25) * .72; } else if (v < .55) { r = rn * 1.12; y = H + .035; } else if (v < .78) { r = rn * 1.12; y = H + .035 + (v - .55) * .55; } else { r = rn * 1.12 * (1 - (v - .78) / .22); y = H + .165; } return [[Math.cos(t) * r, y, Math.sin(t) * r], [u * 6.28 * r, y + r]]; }, [.72, .55, .37], 10);
  if (bStatic) { fill(bStatic, m); fill(bGlass, g); fill(bLid, l); } else { bStatic = buf(m); bGlass = buf(g); bLid = buf(l); }
  slots = [[-.22, -.22], [.38, -.12], [.06, .4], [-.55, -.3], [.22, -.58], [-.3, .3], [.5, .3], [-.05, .05]].map(function (p) { var x = p[0] * s, z = p[1] * s; return [x, soilY(x, z) - .02, z]; });
}

/* camara */
var yaw = .5, pit = .2, vy = .12, drag = null, VP = new Float32Array(16), eye = [0, 0, 0], idle = 0;
function mul(a, b) { var o = new Float32Array(16); for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) { var s = 0; for (var k = 0; k < 4; k++) s += a[k * 4 + j] * b[i * 4 + k]; o[i * 4 + j] = s; } return o; }
function look(e, t) { var z = norm(sub(e, t)), x = norm(cross([0, 1, 0], z)), y = cross(z, x); function d(a) { return -(a[0] * e[0] + a[1] * e[1] + a[2] * e[2]); } return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]); }
function persp(f, a, n, r) { var t = 1 / Math.tan(f / 2); return new Float32Array([t / a, 0, 0, 0, 0, t, 0, 0, 0, 0, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); }
cv.addEventListener('pointerdown', function (e) { drag = [e.clientX, e.clientY]; vy = 0; cv.setPointerCapture(e.pointerId); });
cv.addEventListener('pointermove', function (e) { if (!drag) return; var dx = e.clientX - drag[0]; yaw -= dx * .008; vy = -dx * .25; pit = clamp(pit + (e.clientY - drag[1]) * .005, .03, 1.15); drag = [e.clientX, e.clientY]; });
['pointerup', 'pointercancel'].forEach(function (n) { cv.addEventListener(n, function () { drag = null; idle = 0; }); });
cv.addEventListener('keydown', function (e) { var k = { ArrowLeft: [-.12, 0], ArrowRight: [.12, 0], ArrowUp: [0, .08], ArrowDown: [0, -.08] }[e.key]; if (k) { yaw += k[0]; pit = clamp(pit + k[1], .03, 1.15); vy = 0; idle = 0; e.preventDefault(); } });

/* bichos y particulas */
var isos = [], sprs = [], parts = [];
for (var ii = 0; ii < 8; ii++) isos.push({ x: (rnd(ii) - .5) * .9, z: (rnd(ii + 50) - .5) * .9, a: rnd(ii + 9) * 6.28, s: 0 });
for (ii = 0; ii < 16; ii++) sprs.push({ x: (rnd(ii + 70) - .5) * 1.2, z: (rnd(ii + 90) - .5) * 1.2, t: rnd(ii) * 5, y: 0, vx: 0, vz: 0 });
function emit(x, y, z, vx, vy, vz, life, sz, c, a, g) { if (parts.length < 420) parts.push({ x: x, y: y, z: z, vx: vx, vy: vy, vz: vz, l: life, L: life, s: sz, c: c, a: a, g: g || 0 }); }
function life(dt) {
  var rs = R(Y3) - .12, alive = W.S > 60, H = HGT[cfg.jar];
  isos.forEach(function (b, i) { if (i >= cfg.iso || !alive) return; b.s += dt; var go = Math.sin(b.s * .4 + i * 2) > -.3; if (!go) return; b.a += (Math.sin(b.s * .9 + i) * .8) * dt; var nx = b.x + Math.cos(b.a) * .05 * dt, nz = b.z + Math.sin(b.a) * .05 * dt; if (Math.hypot(nx, nz) > rs) b.a += 2.2 * dt; else { b.x = nx; b.z = nz; } });
  sprs.forEach(function (b) { b.t -= dt; if (b.t < 0) { b.t = 1.5 + Math.random() * 5; b.y = .001; b.v = .5 + Math.random() * .4; var a = Math.random() * 6.28; b.vx = Math.cos(a) * .35; b.vz = Math.sin(a) * .35; } if (b.y > 0) { b.y += b.v * dt; b.v -= 2.6 * dt; b.x += b.vx * dt; b.z += b.vz * dt; if (Math.hypot(b.x, b.z) > rs) { b.x *= .95; b.z *= .95; } if (b.y <= 0) b.y = 0; } });
  if (speed && Math.random() < (W.ev + W.tr) * 6 * dt * 3) { var a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * rs * .9; emit(Math.cos(a) * r, Y3 + .1, Math.sin(a) * r, 0, .16 + Math.random() * .1, 0, 4.5, .26, [1, 1, 1], .1); }
  if (speed && Math.random() < W.dr * 5 * dt) { a = Math.random() * 6.28; r = Math.random() * (R(H * .92) - .1); emit(Math.cos(a) * r, H * .92, Math.sin(a) * r, 0, 0, 0, 3, .035, [.86, .95, 1], .95, 1); }
  if (burst > 0) { for (var i = 0; i < 7; i++) { a = Math.random() * 6.28; var q = Math.random() * .5; emit(Math.cos(a) * .12, H - .1, Math.sin(a) * .12, Math.cos(a) * q, -.4, Math.sin(a) * q, 2, .03, [.85, .95, 1], .8, .7); } burst -= dt; }
  parts = parts.filter(function (p) { p.l -= dt; p.vy -= p.g * 2.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; var rr = R(p.y) - .06, d = Math.hypot(p.x, p.z); if (d > rr && d) { p.x *= rr / d; p.z *= rr / d; } if (p.g && p.y < soilY(p.x, p.z)) return false; if (!p.g && p.y > H * .97 && cfg.lid) return false; return p.l > 0; });
}
function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
function draw(dt) {
  var w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, w < 600 ? 2 : 1.6), pw = Math.round(w * dpr), ph = Math.round(h * dpr); if (!pw || !ph) return;
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  var H = HGT[cfg.jar], as = w / h, d = Math.max(7.4, 5.2 / as) * [1, 1.12, 1.1][cfg.jar], tg = [0, H * .47, 0];
  eye = [Math.sin(yaw) * Math.cos(pit) * d, tg[1] + Math.sin(pit) * d, Math.cos(yaw) * Math.cos(pit) * d]; VP = mul(persp(.5, as, 1, 40), look(eye, tg));
  var hr = speed > 1 ? 12 : W.h % 24, day = Math.pow(dayLight(hr), .6), sa = clamp((hr - 7) / 13, 0, 1), low = 1 - Math.sin(sa * Math.PI);
  var Lx = norm([Math.cos(.5 + sa * 1.6) * 1, .75 + .55 * Math.sin(sa * Math.PI), Math.sin(.5 + sa * 1.6)]), si = [.9, 1.7, 3][cfg.light] * day;
  var sun = mix3([1, .97, .88], [1, .72, .45], low * .8).map(function (v) { return v * si; }); if (day < .25) sun = mix3([.16, .2, .34], sun, day / .25);
  var sky = mix3([.1, .13, .21], [.62, .68, .66], day), gr = mix3([.05, .06, .08], [.3, .27, .2], day);
  var SV = mul(new Float32Array([1 / 2.3, 0, 0, 0, 0, 1 / 2.3, 0, 0, 0, 0, -1 / 5, 0, 0, 0, 0, 1]), look([Lx[0] * 5, Lx[1] * 5 + 1, Lx[2] * 5], [0, 1, 0]));
  function common(P) { gl.useProgram(P.p); gl.uniformMatrix4fv(P.u.uSV, false, SV); gl.uniform1fv(P.u.uPr, prA); gl.uniform1f(P.u.uH, H); gl.uniform1f(P.u.uLid, cfg.lid); gl.uniform1f(P.u.uT, time); }
  function obj(P, b, o, s, ya, hpv, ins) { gl.uniform4f(P.u.uO, o[0], o[1], o[2], s); gl.uniform2f(P.u.uRo, Math.cos(ya), Math.sin(ya)); gl.uniform1f(P.u.uHp, hpv); gl.uniform1f(P.u.uIn, ins); gl.bindVertexArray(b.vao); gl.drawArrays(gl.TRIANGLES, 0, b.n); }
  var Z = [0, 0, 0];
  function solids(P) {
    obj(P, bStatic, Z, 1, 0, 1, 0); if (cfg.lid) obj(P, bLid, Z, 1, 0, 1, 0);
    plants.forEach(function (p) { var s = slots[p.slot] || slots[0]; obj(P, geo(p.k, p.seed), s, p.g * ({ m: 1.15, h: 1.75, f: 1.75, r: 1.65, p: 1.35, s: 1.7 })[p.k], p.yaw, p.h, 1); });
    for (var i = 0; i < cfg.iso; i++) { var b = isos[i], al = W.S > 60; obj(P, bIso, [b.x, soilY(b.x, b.z) + .004, b.z], al ? 1 : .8, b.a, 1, 0); }
  }
  gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.disable(gl.CULL_FACE);
  gl.bindFramebuffer(gl.FRAMEBUFFER, shF); gl.viewport(0, 0, 1024, 1024); gl.clear(gl.DEPTH_BUFFER_BIT); common(PD); gl.uniformMatrix4fv(PD.u.uVP, false, SV); solids(PD);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, pw, ph); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  var A = mix3([.07, .1, .13], [.55, .58, .5], day), B = mix3([.11, .16, .21], [.68, .74, .68], day); if (low > .5 && day > 0) B = mix3(B, [.95, .8, .64], (low - .5) * day);
  gl.useProgram(PB.p); gl.depthMask(false); gl.uniform3fv(PB.u.uA, A); gl.uniform3fv(PB.u.uB, B); gl.uniform3fv(PB.u.uSun, sun); gl.uniform1f(PB.u.uAs, as); gl.bindVertexArray(pv); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.depthMask(true);
  common(P0); gl.uniformMatrix4fv(P0.u.uVP, false, VP); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, shT); gl.uniform1i(P0.u.uSh, 0);
  gl.uniform3fv(P0.u.uL, Lx); gl.uniform3fv(P0.u.uSun, sun); gl.uniform3fv(P0.u.uSky, sky); gl.uniform3fv(P0.u.uGr, gr); gl.uniform3fv(P0.u.uEye, eye);
  gl.uniform1f(P0.u.uMo, W.mold); gl.uniform1f(P0.u.uWet, clamp((W.S - 30) / 260, 0, 1)); gl.uniform1f(P0.u.uDr, .03 + clamp(W.D / 220, 0, 1) * (Y1 - .03));
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); obj(P0, bTable, Z, 1, 0, 1, 0); solids(P0);
  gl.depthMask(false);
  common(PG); gl.uniformMatrix4fv(PG.u.uVP, false, VP); gl.uniform3fv(PG.u.uL, Lx); gl.uniform3fv(PG.u.uSun, sun); gl.uniform3fv(PG.u.uSky, sky); gl.uniform3fv(PG.u.uEye, eye); gl.uniform1f(PG.u.uFog, clamp(W.G / 16, 0, 1)); gl.uniform1f(PG.u.uSoil, Y3 + .02);
  gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.uniform1f(PG.u.uBk, 1); obj(PG, bGlass, Z, 1, 0, 1, 0);
  var a = [], dm = .25 + .75 * day; parts.forEach(function (p) { var f = Math.min(1, p.l / p.L * 3) * Math.min(1, (p.L - p.l) * 2 + (p.g ? 1 : 0)); a.push(p.x, p.y, p.z, p.s, p.c[0] * dm, p.c[1] * dm, p.c[2] * dm, p.a * f); });
  if (cfg.spr && W.S > 60) sprs.forEach(function (b) { a.push(b.x, soilY(b.x, b.z) + .012 + b.y, b.z, .026, .97 * dm, .96 * dm, .9 * dm, 1); });
  if (a.length) { gl.useProgram(PP.p); gl.uniformMatrix4fv(PP.u.uVP, false, VP); gl.uniform1f(PP.u.uPx, ph / Math.tan(.25) / 2); gl.bindVertexArray(pv); gl.bindBuffer(gl.ARRAY_BUFFER, pvb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(a), gl.DYNAMIC_DRAW); gl.drawArrays(gl.POINTS, 0, a.length / 8); }
  gl.useProgram(PG.p); gl.cullFace(gl.BACK); gl.uniform1f(PG.u.uBk, 0); obj(PG, bGlass, Z, 1, 0, 1, 0); gl.depthMask(true); gl.disable(gl.CULL_FACE); gl.bindVertexArray(null);
  if (labels) place(w, h, H);
}
var LB = [[L('Evaporación', 'Evaporation'), L('El agua de la tierra pasa al aire', 'Water leaves the soil as vapour')], [L('Transpiración', 'Transpiration'), L('Las hojas sueltan vapor', 'Leaves release vapour')], [L('Condensación', 'Condensation'), L('El vapor se vuelve gotas en el cristal', 'Vapour turns to drops on the glass')], [L('Precipitación', 'Precipitation'), L('Las gotas resbalan y caen', 'Drops run down and fall')], [L('Infiltración', 'Infiltration'), L('La tierra vuelve a absorberla', 'The soil soaks it up again')]];
$('.tv-labels').innerHTML = LB.map(function (l, i) { return '<div><b>' + (i + 1) + '. ' + l[0] + '</b><span>' + l[1] + '</span></div>'; }).join('');
function place(w, h, H) {
  var sd = [1, -1, -1, 1, 1], ys = [Y3 + .2, Y3 + .55, H * .8, H * .72, .55], e = $('.tv-labels').children, rx = [Math.cos(yaw), 0, -Math.sin(yaw)];
  for (var i = 0; i < 5; i++) { var r = R(ys[i]) * .95 * sd[i], p = [rx[0] * r, ys[i], rx[2] * r], q = [0, 0, 0, 0]; for (var k = 0; k < 4; k++) q[k] = VP[k] * p[0] + VP[4 + k] * p[1] + VP[8 + k] * p[2] + VP[12 + k]; var x = (q[0] / q[3] * .5 + .5) * w, y = (.5 - q[1] / q[3] * .5) * h; e[i].className = sd[i] > 0 ? 'r' : 'l'; e[i].style.top = y.toFixed(0) + 'px'; if (sd[i] > 0) { e[i].style.left = Math.min(x + 6, w - e[i].offsetWidth - 6).toFixed(0) + 'px'; } else e[i].style.left = Math.max(6, x - 6 - e[i].offsetWidth).toFixed(0) + 'px'; }
}
var still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches, uiT = 0;
function frame(t) {
  raf = 0; var dt = Math.min(.05, (t - last) / 1000 || 0); last = t; time += still ? 0 : dt;
  if (speed && !over) { var hrs = dt * 2.6 * speed; for (var n = Math.ceil(hrs / .5), i = 0; i < n; i++) step(hrs / n); }
  if (!drag) { idle += dt; if (Math.abs(vy) > .01) yaw += vy * dt; vy *= Math.pow(.2, dt); if (!still && idle > 1.5) yaw += .1 * dt; }
  if (gl) { life(dt); draw(dt); } uiT -= dt; if (uiT <= 0) { ui(); uiT = .2; } kick();
}
function kick() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame); }
reset(); ui();
if (gl) {
  try { init(); } catch (e) { gl = null; if (window.console) console.error(e); }
  cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); gl = null; });
}
if (window.IntersectionObserver) new IntersectionObserver(function (e) { visible = e[0].isIntersecting; last = performance.now(); kick(); }, { rootMargin: '80px' }).observe($('.tv-stage'));
document.addEventListener('visibilitychange', function () { last = performance.now(); kick(); });
root.tv = { W: W, cfg: cfg, get state() { return W; }, get plants() { return plants; }, advance: advance, reset: reset, view: function (y, p) { yaw = y; pit = p; vy = 0; idle = -1e9; }, setHour: function (h) { W.h = Math.floor(W.h / 24) * 24 + h; } };
kick();
})();
