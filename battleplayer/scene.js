// the battle cut-in, from CLOP internal/clop/scenejs.go (tools/battleplayer/export.py)

window.ClopScene = function (o) {
  // Art can change while the server runs (stand-ins re-exported, your own
  // PNGs dropped in), so it is fetched fresh on every page load: a cached old
  // PNG with a new JSON draws frames that aren't there.
  var V = '?v=' + Date.now();
  var KIND = {cavalry: 'small', unicorns: 'small', tanks: 'armour', naval: 'ships', pegasi: 'flyers', alicorns: 'flyers'};
  var FIREDEF = {cavalry: 'muzzle', tanks: 'cannon', pegasi: 'muzzle_small', unicorns: 'spell', naval: 'cannon_big', alicorns: 'spell'};
  var VEHICLES = {tanks: 1, naval: 1};
  var TIMING = {slideMs: 320, holdMs: 500, travelMs: 120, flingMs: 800, flashMs: 560, shakeMs: 240};
  var TERRAIN = {'.': 'plains', '=': 'road', 'H': 'road', 'f': 'forest', 'h': 'hills', '^': 'mountain', '~': 'river', 's': 'beach', 'w': 'sea', 'x': 'plains',
    'B': 'city', // B: a building whose kind isn't known; tileAt() can name it instead
    'S': 'sky'};  // S: only for previews; a real fight is in the sky when both sides fly
  // each ground's picture in images/scene/ (see the top: Name, Name_B, 2_Name, 2_Name_B)
  var SCENE = {plains: 'Plains', road: 'Roads', forest: 'Forest', hills: 'Mountains', mountain: 'Mountains', river: 'River', beach: 'Coast', sea: 'Full_Water', sky: 'Full_Sky',
    city: 'City', capital: 'Capital_City', base: 'Base', port: 'Docks', airfield: 'Airport', plains_city: 'Plains_Outside_City', road_city: 'Roads_Outside_City'};
  var VARIANT_CHANCE = 0.25;
  var TYPES = ['cavalry', 'tanks', 'pegasi', 'unicorns', 'naval', 'alicorns'];
  var FXNAMES = ['muzzle', 'muzzle_small', 'cannon', 'cannon_big', 'spell', 'hit', 'hit_boom', 'hit_shell', 'sparks', 'flash_debris', 'flash_large', 'boom_a', 'boom_b', 'boom_debris', 'dust'];
  var speed = function () { return o.speed ? o.speed() : 1; };
  var log = function (s) { if (o.log) o.log(s); };
  var sleep = o.sleep || function (ms) { return new Promise(function (r) { setTimeout(r, ms / speed()); }); };
  var UNITS = {}, FX = {}, ART = {};

  function leadTicks(meta) { // how long a strip shows nothing at its start
    var c = document.createElement('canvas'); c.width = meta.w; c.height = meta.h;
    var g = c.getContext('2d'), n = 0;
    for (var i = 0; i < meta.ticks.length; i++) {
      g.clearRect(0, 0, meta.w, meta.h); g.drawImage(meta.img, i * meta.w, 0, meta.w, meta.h, 0, 0, meta.w, meta.h);
      var d = g.getImageData(0, 0, meta.w, meta.h).data, any = false;
      for (var k = 3; k < d.length; k += 4) if (d[k]) { any = true; break; }
      if (any) break;
      n += meta.ticks[i];
    }
    return n;
  }
  function loadStrip(name, dirs, into) {
    function tryDir(dir) {
      return fetch('images/' + dir + '/' + name + '.json' + V).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (meta) {
        return new Promise(function (ok, bad) {
          var img = new Image(); img.onload = function () {
            // a JSON listing more frames than its PNG has would draw blanks
            var have = Math.floor(img.width / meta.w);
            if (have >= 1 && have < meta.ticks.length) { console.warn(name + ': JSON lists ' + meta.ticks.length + ' frames, PNG has ' + have); meta.ticks = meta.ticks.slice(0, have); }
            meta.img = img; meta.dir = dir; meta.lead = leadTicks(meta); ok(meta);
          }; img.onerror = bad;
          img.src = 'images/' + dir + '/' + name + '.png' + V;
        });
      });
    }
    return tryDir(dirs[0]).catch(function () { return tryDir(dirs[1]); }).then(function (m) { into[name] = m; }).catch(function () {});
  }
  function loadArt(n) {
    // scene art comes only from images/scene/ (no stand-ins)
    function tryDir(dirs, ok) {
      if (!dirs.length) return ok();
      var im = new Image(); im.onload = function () { im.dir = dirs[0]; ART[n] = im; ok(); }; im.onerror = function () { tryDir(dirs.slice(1), ok); };
      im.src = 'images/' + dirs[0] + '/' + n + '.png' + V;
    }
    return new Promise(function (ok) { tryDir(['scene'], ok); });
  }
  var ready = Promise.all([].concat(
    [].concat.apply([], TYPES.map(function (t) { return ['atk_idle', 'atk_attack', 'atk_move', 'def_idle', 'def_attack', 'def_move'].map(function (k) { return loadStrip(t + '_' + k, ['units', 'units-dev'], UNITS); }); })),
    FXNAMES.map(function (n) { return loadStrip(n, ['fx', 'fx-dev'], FX); }),
    ['frame', 'hpbar', 'hpfill', 'hpempty', 'digits', 'shadow'].concat(sceneFiles()).map(loadArt)));
  // every picture a ground could use, that's there (all of them tried if the page didn't list the folder)
  function sceneFiles() {
    var have = o.scenes ? o.scenes() : null, out = [], seen = {};
    Object.keys(SCENE).forEach(function (g) {
      var n = SCENE[g];
      [n, n + '_B', '2_' + n, '2_' + n + '_B'].forEach(function (f) { if (!seen[f] && (!have || have.indexOf(f) >= 0)) { seen[f] = 1; out.push(f); } });
    });
    return out;
  }
  // the picture a side shows on its ground: the variant if rolled and drawn,
  // the right side's own _B if there is one; plains if nothing's drawn
  function sceneArt(ground, right, variant) {
    var n = SCENE[ground] || SCENE.plains, c = variant ? ['2_' + n, n] : [n];
    if (ground !== 'plains') c.push(SCENE.plains);
    for (var i = 0; i < c.length; i++) {
      if (right && ART[c[i] + '_B']) return c[i] + '_B';
      if (ART[c[i]]) return c[i];
    }
    return null;
  }
  // One side's background on g (the 240x160 stage), shifted by off (sliding
  // open); scroll: px per second it streams away from the middle (flying).
  function drawBg(g, name, left, elapsedMs, scroll, off) {
    var img = ART[name], full = img && img.width >= 240;
    g.save(); g.translate(off || 0, 0);
    if (!img) { g.fillStyle = '#78b8f0'; g.fillRect(left ? 0 : 120, 0, 120, 160); g.restore(); return; }
    var sh = scroll ? elapsedMs * scroll / 1000 : 0;
    if (full) { // one picture over both halves, as it is; each side shows its own half
      g.beginPath(); g.rect(left ? 0 : 120, 0, 120, 160); g.clip();
      var w = img.width, x = Math.round((240 - w) / 2);
      if (sh) {
        x += Math.round(left ? -sh : sh);
        x = ((x % w) + w) % w - w;
        for (; x < 240; x += w) g.drawImage(img, x, 0);
      } else g.drawImage(img, x, 0);
    } else { // pasted at the outer edge (the right side's mirrored), each kept to its own half
      g.beginPath(); g.rect(left ? 0 : 120, 0, 120, 160); g.clip();
      if (!left) { g.translate(240, 0); g.scale(-1, 1); }
      var w2 = img.width;
      if (sh) { // streaming: the picture and its mirror image, alternating, so it tiles without a seam
        var p0 = Math.round(((-sh % (2 * w2)) + 2 * w2) % (2 * w2)) - 2 * w2;
        for (var xx = p0; xx < w2; xx += 2 * w2) {
          g.drawImage(img, xx, 0);
          g.save(); g.translate(xx + 2 * w2, 0); g.scale(-1, 1); g.drawImage(img, 0, 0); g.restore();
        }
      } else g.drawImage(img, 0, 0);
    }
    g.restore();
  }
  // Effects named in a layout but not in the usual list load on first use.
  var FXP = {};
  function fxFor(name) { if (!(name in FX)) { FX[name] = null; FXP[name] = loadStrip(name, ['fx', 'fx-dev'], FX); } return FX[name]; }
  // Every effect a unit's layers use, loaded (so a new one shows the first time too).
  function preloadFx(types) {
    var names = {};
    types.forEach(function (t) { var c = ucfg(t); ['fireLayers', 'hitLayers', 'deathLayers', 'moveLayers'].forEach(function (k) { (c[k] || []).forEach(function (l) { if (l.effect) names[l.effect] = 1; }); }); });
    return Promise.all(Object.keys(names).map(function (n) { fxFor(n); return FXP[n] || Promise.resolve(); }));
  }

  // ---- layout helpers ----
  var L = null;
  function sum(t) { return t.reduce(function (a, b) { return a + b; }, 0); }
  function ticksBefore(t, k) { var s = 0; for (var i = 0; i < k && i < t.length; i++) s += t[i]; return s; }
  function ucfg(type) {
    var u = L.units || {};
    if (String(type).indexOf('/') < 0) return u[type] || {};
    // a weapon + armour combo: its own settings, else its unit type's, but
    // not the type's feet or shot layers: those were placed on other art
    // (and its armour's, "tanks/Trundle": settings shared by every weapon on it, like figs)
    var p = type.split('/'), m = Object.assign({}, u[p[0]] || {}); delete m.foot; delete m.rig; delete m.fireLayers; delete m.fire;
    if (p.length > 2) Object.assign(m, u[p[0] + '/' + p[1]] || {});
    return Object.assign(m, u[type] || {});
  }
  function layoutOf(type) { return L.layouts[KIND[type] || 'small']; }
  // how many figures stand for full HP: the unit's (or its armour's) "figs", else its kind's
  function figsOf(type) { return ucfg(type).figs || layoutOf(type).figs; }
  function figCount(hp, lay) { return Math.min(lay.figs, Math.max(0, Math.ceil(Math.max(0, hp) * lay.figs / 10 - 1e-9))); }
  function longestFrame(a) { var f = 0; a.ticks.forEach(function (t, i) { if (t > a.ticks[f]) f = i; }); return f; }
  function fireLayers(side) {
    var a = UNITS[side.key + '_attack'], c = ucfg(side.type), layers = c.fireLayers;
    var R = !layers || !layers.length ? comboMuzzle(side.type) : null;
    if (R) layers = [{effect: FIREDEF[side.type] || 'muzzle', frame: 0, x: R[0], y: R[1], flip: false}];
    if (!layers || !layers.length) {
      var f = {}, af = (a && a.fire) || {}, cf = c.fire || {};
      ['effect', 'frame', 'x', 'y', 'flip'].forEach(function (k) { f[k] = cf[k] !== undefined ? cf[k] : af[k]; });
      layers = [{effect: f.effect || FIREDEF[side.type] || 'muzzle', frame: f.frame, x: f.x || 0, y: f.y || 0, flip: !!f.flip}];
    }
    return layers.map(function (l) {
      var fr = l.frame !== undefined ? l.frame : (a ? longestFrame(a) : 0);
      // a copy keeping every setting (under, stay, sound...), plus when it starts
      return Object.assign({}, l, {frame: fr, x: l.x || 0, y: l.y || 0, flip: !!l.flip, ms: a ? ticksBefore(a.ticks, fr) * 1000 / (a.fps || 60) : 0});
    });
  }
  // What a unit's shots look like where they land (on whatever they hit):
  // bullets spark, shells burst.
  var HITDEF = {muzzle: 'sparks', muzzle_small: 'sparks'};
  function hitLayers(type) {
    var c = ucfg(type);
    if (c.hitLayers && c.hitLayers.length) return c.hitLayers;
    var shot = ((c.fireLayers || [])[0] || {}).effect || (c.fire || {}).effect || FIREDEF[type];
    return [{effect: c.hit || c.hitFlip ? 'hit' : (HITDEF[shot] || 'hit_boom'), delay: 0, x: (c.hit || [0, 0])[0], y: (c.hit || [0, 0])[1], flip: !!c.hitFlip}];
  }
  // Being destroyed, t ticks after it starts (the moment the killing hit
  // lands). flash: it flashes white for 20 ticks, then is gone as its death
  // layers go off. fling: it's thrown in an arc, spinning and fading, over
  // 48 ticks; its layers go off 2 ticks in. left: it's on the left side.
  var DEATH = {flashTicks: 20, blink: 3, flingTicks: 48, flingLayers: 2};
  function deathAt(style, t, left) {
    if (style === 'flash') {
      return {show: t < DEATH.flashTicks, white: t < DEATH.flashTicks && Math.floor(t / DEATH.blink) % 2 === 0, dx: 0, dy: 0, rot: 0, alpha: 1, layersAt: DEATH.flashTicks, end: DEATH.flashTicks};
    }
    var a = Math.max(0, t / DEATH.flingTicks), dir = left ? -1 : 1;
    return {show: a < 1, white: false, dx: Math.round(dir * 80 * a), dy: Math.round(-70 * a + 110 * a * a), rot: dir * a * 7, alpha: Math.max(0, 1 - Math.max(0, a - 0.6) * 2.5), layersAt: DEATH.flingLayers, end: DEATH.flingTicks};
  }
  // What a unit is when it's hit: "meat" or "metal" ("material"; cavalry and
  // unicorns are meat unless set, the rest metal).
  var MEAT = {cavalry: 1, unicorns: 1};
  function materialOf(type) { return ucfg(type).material || (MEAT[String(type).split('/')[0]] ? 'meat' : 'metal'); }
  function deathStyle(type) { return ucfg(type).death || (VEHICLES[type] ? 'flash' : 'fling'); }
  function deathLayers(type) {
    var c = ucfg(type);
    if (c.deathLayers) return c.deathLayers;
    if (deathStyle(type) !== 'flash') return [];
    var h = hitLayers(type)[0] || {x: 0, y: 0, flip: false};
    return [{effect: 'flash_large', delay: 0, x: h.x, y: h.y, flip: h.flip}, {effect: 'boom_debris', delay: 0, x: h.x, y: h.y, flip: h.flip}];
  }
  function enterOf(type) { // where it drives in from, or null
    var e = ucfg(type).enter || layoutOf(type).enter;
    if (!e) return null;
    var dx = e.dx !== undefined ? e.dx : (e.dist || 0), dy = e.dy || 0;
    return dx || dy ? {dx: dx, dy: dy, ms: e.ms || 600, ease: !!e.ease, rock: e.rock || 0} : null;
  }
  // Driving in, t ms after setting off: how far along it is (0..1), the
  // strip time for its treads (they turn with the distance covered, so they
  // slow as it does), and the lurch when it stops.
  function driveAt(e, t) {
    var a = Math.min(1, Math.max(0, t / e.ms)), p = e.ease ? 1 - (1 - a) * (1 - a) : a;
    var after = (t - e.ms) / TICK, rock = after >= 0 && after < 3 ? e.rock : after >= 3 && after < 9 && e.rock > 1 ? Math.round(e.rock / 2) : 0;
    return {p: p, stripMs: p * e.ms, moving: a < 1, rock: rock, done: after >= 9};
  }
  function moveLayers(type) { return ucfg(type).moveLayers || []; }
  // A shot layer with "steps" is nudged per firing frame of the figure that
  // fired it (the frames in "weapon & frames", firing): while it fires, its
  // firing frame; after, standing or moving on frames of the same body strip,
  // the firing frame showing that body frame; otherwise its last firing frame.
  function unitStep(side, fig) {
    var s = fig && fig.shown; if (!s) return 0;
    if (s.anim === 'attack') return s.i;
    if (side.rigR === undefined) side.rigR = String(side.type).indexOf('/') >= 0 ? rigFrames(side.type) : null;
    var R = side.rigR, n = R ? R.attack.length : 1;
    if (R && !R.at) {
      var b = s.anim === 'move' || R.idleLoop ? s.i : R.move[0].body;
      for (var k = 0; k < n; k++) if (R.attack[k].body === b) return k;
    }
    return n - 1;
  }
  function finishesMove(side) { var r = ucfg(side.type).rig; return !!(r && r.finishMove); }
  // ms (of game time) until a looping strip at strip time t finishes its cycle
  function cycleLeft(m, t) {
    var total = sum(m.ticks) * 1000 / (m.fps || 60), r = total > 0 ? t % total : 0;
    return r < 1 || total - r < 1 ? 0 : total - r;
  }
  function unitOrg(m) { return m.ox !== undefined ? [-m.ox, -m.oy] : [-Math.floor(m.w / 2), -m.h]; }
  // An effect's origin (where its x, y are measured to). The ripped stand-ins'
  // origins sit far outside their frames (Advance Wars places them relative
  // to its own unit sprites); on a weapon + armour combo, whose art is ours,
  // those count from the effect's middle instead.
  function fxOrg(m, key) {
    var mid = [-Math.floor(m.w / 2), -Math.floor(m.h / 2)];
    if (m.ox === undefined) return mid;
    if (key && String(key).indexOf('/') > 0 && (m.ox < 0 || m.oy < 0 || m.ox > m.w || m.oy > m.h)) return mid;
    return [-m.ox, -m.oy];
  }
  function footOf(side) {
    var m = UNITS[side.key + '_idle'] || UNITS[side.key + '_attack'], n = ucfg(side.type).foot || [0, 0];
    if (!m) return [-n[0], -n[1]];
    var org = unitOrg(m);
    var base = m.foot ? [org[0] + m.foot[0], org[1] + m.foot[1]] : [org[0] + Math.floor(m.w / 2), org[1] + m.h];
    return [base[0] - n[0], base[1] - n[1]];
  }
  function mirrored(side) { return side.left !== !!(o.unitFlip && o.unitFlip()); }
  function ease(t) { t = Math.min(1, Math.max(0, t)); return 1 - Math.pow(1 - t, 3); }

  // ---- weapon + armour combos ---------------------------------------------
  // A combo key is "type/Armour/Weapon" (e.g. "tanks/Trundle/K9P", names as
  // the game has them). Its art is the armour's body strips in
  // images/units/<type>/ ("<Armour>_Move.png", and "<Armour>_Attack.png" if it
  // has one) with the weapon ("<Armour>_<Weapon>.png", or "<Weapon>.png" for a
  // weapon that suits any armour) laid over it, placed frame by frame by the
  // combo's "rig" (an armour with only an Attack strip uses it for moving
  // and standing too; missing art is drawn as a plain stand-in block, so a
  // combo can be set up before its art exists):
  //   weapon: {x, y, behind}  where the weapon's top-left sits, from the
  //                           body's feet (the bottom middle of its frame)
  //   move:   [{x, y, f}]     per moving frame: nudge from there, weapon frame
  //   attack: [{body, ticks, x, y, f, bx, by}]  the firing motion, frame by
  //                           frame (bx, by: the whole unit shifted, e.g. recoil)
  //                           (body: which frame of the Attack strip, or of
  //                           the Move strip if there is none)
  //   spentF                  the weapon frame it keeps once it has fired,
  //                           for the rest of the fight (a launcher left
  //                           empty); unset, it goes back to how it stands
  //   finishMove              its moving animation plays to the end of its
  //                           cycle before it fires (after driving in, or
  //                           while it loops standing), so its frames line up
  //   moveTicks               how long each moving frame shows (default 6)
  //   idleLoop                the moving frames loop even standing still
  //                           (wings, rotors); otherwise it stands on frame 1
  //   attackMode: "none"      no firing motion: it stands (or keeps looping)
  //                           while it fires, for fireTicks (default 36);
  //                           the default when there's no Attack strip.
  //               "frames"    a firing motion built frame by frame (the
  //                           default when there is an Attack strip)
  // A whole-picture file "<type>/w-<armour id>-<weapon id>.png" (0 for
  // Scrounged) is the body and weapon in one, with no weapon laid over it
  // (naval). Underscores may stand for spaces in file names.
  // Besides the rig, a unit's settings may have "bgScroll": px per second its
  // half of the background scrolls past (flying).
  // A strip's frame count is guessed from the clear gaps between its
  // drawings, or set in "strips" (layout.strips["tanks/Trundle_K9P.png"]).
  // Each combo is baked into ordinary idle / move / attack strips (idle is
  // the first moving frame), so the rest of the scene treats it as any unit.
  var RIG = {}, RIGP = {}, COMBOP = {};
  function rigImg(path) {
    if (!RIGP[path]) RIGP[path] = new Promise(function (ok) {
      (function tryDir(dirs) {
        if (!dirs.length) { RIG[path] = null; ok(null); return; }
        var im = new Image();
        im.onload = function () { RIG[path] = {img: im, dir: dirs[0], path: path}; ok(RIG[path]); };
        im.onerror = function () { tryDir(dirs.slice(1)); };
        im.src = 'images/' + dirs[0] + '/' + path.split('/').map(encodeURIComponent).join('/') + V;
      })(['units', 'units-dev']);
    });
    return RIGP[path];
  }
  function guessFrames(img) { // drawings with clear columns between them, evenly spaced
    var c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    var g = c.getContext('2d'); g.drawImage(img, 0, 0);
    var d = g.getImageData(0, 0, img.width, img.height).data, runs = [], start = -1;
    for (var x = 0; x <= img.width; x++) {
      var any = false;
      if (x < img.width) for (var y = 0; y < img.height; y++) if (d[(y * img.width + x) * 4 + 3]) { any = true; break; }
      if (any && start < 0) start = x;
      if (!any && start >= 0) { runs.push([start, x]); start = -1; }
    }
    var n = runs.length, ok = n >= 2 && !(img.width % n);
    for (var i = 0; ok && i < n; i++) if (runs[i][0] < i * (img.width / n) || runs[i][1] > (i + 1) * (img.width / n)) ok = false;
    if (ok) return n;
    // Frames drawn touching: the most even split whose neighbouring frames
    // look alike (animation frames mostly overlap; one wide picture doesn't).
    var W = img.width, H = img.height, best = 1;
    for (var k = 2; k <= 16; k++) {
      var fw = W / k;
      if (W % k || fw < Math.max(12, H / 2)) continue;
      var alike = true;
      for (var f = 0; alike && f + 1 < k; f++) {
        var both = 0, same = 0;
        for (var y = 0; y < H; y++) for (var x = 0; x < fw; x++) {
          var p = (y * W + f * fw + x) * 4, q = p + fw * 4, a1 = d[p + 3] > 0, a2 = d[q + 3] > 0;
          if (!a1 && !a2) continue;
          both++;
          if (a1 && a2 && Math.abs(d[p] - d[q]) + Math.abs(d[p + 1] - d[q + 1]) + Math.abs(d[p + 2] - d[q + 2]) < 60) same++;
        }
        if (!both || same / both < 0.6) alike = false;
      }
      if (alike) best = k;
    }
    return best;
  }
  function stripInfo(part) {
    if (!part) return null;
    var s = (L.strips || {})[part.path] || {}, img = part.img;
    if (img.guess === undefined) img.guess = guessFrames(img);
    var n = Math.max(1, Math.min(img.width, Math.round(s.frames || img.guess)));
    return {n: n, w: Math.floor(img.width / n), h: img.height, guess: img.guess, path: part.path};
  }
  function comboParts(key) { var p = key.split('/'); return {type: p[0], armor: p[1], weapon: p[2]}; }
  function comboFiles(key) {
    var c = comboParts(key), d = c.type + '/', ids = (o.equipIds && o.equipIds()) || {};
    var both = function (list) { // each name as written, then with underscores for spaces
      var out = [];
      list.forEach(function (n) { out.push(d + n); var u = n.replace(/ /g, '_'); if (u !== n) out.push(d + u); });
      return out;
    };
    var aid = (ids.armor || {})[c.armor], wid = (ids.weapon || {})[c.weapon];
    return {move: both([c.armor + '_Move.png', c.armor + '_Attack.png']), attack: both([c.armor + '_Attack.png']),
      weapon: both([c.armor + '_' + c.weapon + '.png', c.armor.replace(/ /g, '_') + '_' + c.weapon + '.png', c.weapon + '.png']),
      whole: aid !== undefined && wid !== undefined ? [d + 'w-' + aid + '-' + wid + '.png'] : []};
  }
  function firstOf(list) { return list.reduce(function (p, path) { return p.then(function (got) { return got || rigImg(path); }); }, Promise.resolve(null)); }
  function loadParts(key) {
    if (!COMBOP[key]) {
      var f = comboFiles(key);
      COMBOP[key] = Promise.all([firstOf(f.move), firstOf(f.attack), firstOf(f.weapon), firstOf(f.whole)]).then(function (r) { return wholeOr({move: r[0], attack: r[1], weapon: r[2]}, r[3]); });
    }
    return COMBOP[key];
  }
  function partsNow(key) { // the parts already loaded (null where missing or not loaded yet)
    var f = comboFiles(key), pick = function (list) { for (var i = 0; i < list.length; i++) if (RIG[list[i]]) return RIG[list[i]]; return null; };
    return wholeOr({move: pick(f.move), attack: pick(f.attack), weapon: pick(f.weapon)}, pick(f.whole));
  }
  // with no body of its own, a whole picture (body and weapon in one) does
  function wholeOr(p, whole) { if (!p.move && whole) { p.move = whole; p.whole = true; } return p; }
  // Stand-ins for missing art: a grey block the size of that kind of unit
  // (darker along the bottom, where it stands), and an orange bar for a
  // weapon (its dark end is the muzzle).
  var DUMMY = {};
  function dummyPart(what, type) {
    var k = what + ':' + (KIND[type] || ''); if (DUMMY[k]) return DUMMY[k];
    var sz = what === 'weapon' ? [18, 6] : ({armour: [44, 26], small: [26, 24], flyers: [34, 20], ships: [64, 30]}[KIND[type]] || [30, 24]);
    var c = document.createElement('canvas'); c.width = sz[0]; c.height = sz[1];
    var g = c.getContext('2d');
    g.fillStyle = '#1b1e24'; g.fillRect(0, 0, sz[0], sz[1]);
    g.fillStyle = what === 'weapon' ? '#e0a040' : '#9aa3b5'; g.fillRect(1, 1, sz[0] - 2, sz[1] - 2);
    g.fillStyle = what === 'weapon' ? '#1b1e24' : '#6c7486';
    if (what === 'weapon') g.fillRect(0, 0, 3, sz[1]); else g.fillRect(1, sz[1] - 6, sz[0] - 2, 5);
    if (what !== 'weapon') { g.fillStyle = '#1b1e24'; g.font = 'bold 10px monospace'; g.textAlign = 'center'; g.fillText('?', sz[0] / 2, sz[1] / 2 + 1); }
    c.guess = 1; // one frame (its plain halves would look like two)
    return (DUMMY[k] = {img: c, dir: 'dummy', path: 'stand-in ' + what, dummy: true});
  }
  // The combo's frames as they stand: its rig, with defaults filled in.
  function rigFrames(key) {
    var found = partsNow(key), rig = ((L.units || {})[key] || {}).rig || {}, type = comboParts(key).type;
    var parts = {move: found.move || dummyPart('body', type), attack: found.attack, weapon: found.weapon || (found.whole ? null : dummyPart('weapon', type)), found: found};
    var mv = stripInfo(parts.move), at = stripInfo(parts.attack), wp = stripInfo(parts.weapon);
    if (!mv) return null;
    var W = rig.weapon || {};
    W = {x: W.x !== undefined ? W.x : (wp ? -Math.floor(wp.w / 2) : 0), y: W.y !== undefined ? W.y : (wp ? -Math.floor(mv.h / 2) - Math.floor(wp.h / 2) : 0), behind: !!W.behind};
    var move = [];
    for (var i = 0; i < mv.n; i++) { var r = (rig.move || [])[i] || {}; move.push({body: i, ticks: Math.max(1, rig.moveTicks || 6), x: r.x || 0, y: r.y || 0, f: r.f || 0}); }
    var src = at || mv, keys = rig.attack && rig.attack.length ? rig.attack : null;
    if (!keys) { keys = []; for (var k = 0; k < src.n; k++) keys.push({body: k, ticks: 6}); }
    var attack = keys.map(function (k) { return {body: Math.max(0, Math.min(src.n - 1, k.body || 0)), ticks: Math.max(1, k.ticks || 6), x: k.x || 0, y: k.y || 0, f: k.f || 0, bx: k.bx || 0, by: k.by || 0}; });
    var still = rig.attackMode === 'none' || (rig.attackMode !== 'frames' && !at), fireTicks = Math.max(1, rig.fireTicks || 36);
    if (still) { // firing is just standing (or the moving loop) for fireTicks
      attack = []; src = mv;
      for (var t = 0, j = 0; t < fireTicks; j++) {
        var m0 = move[rig.idleLoop ? j % move.length : 0], len = rig.idleLoop ? Math.min(m0.ticks, fireTicks - t) : fireTicks;
        attack.push({body: m0.body, ticks: len, x: m0.x, y: m0.y, f: m0.f, from: rig.idleLoop ? j % move.length : 0});
        t += len;
      }
    }
    return {parts: parts, mv: mv, at: still ? null : at, wp: wp, weapon: W, move: move, attack: attack, moveTicks: Math.max(1, rig.moveTicks || 6),
      idleLoop: !!rig.idleLoop, still: still, fireTicks: fireTicks,
      spentF: wp && rig.spentF !== undefined && rig.spentF !== null ? Math.max(0, Math.min(wp.n - 1, rig.spentF)) : null};
  }
  function bakeCombo(key) {
    var R = rigFrames(key); if (!R) return false;
    var c = comboParts(key);
    function bake(frames, part, info) {
      var x0 = 0, x1 = 0, y0 = 0, y1 = 0; // bounds round the body's feet (0, 0)
      frames.forEach(function (fr) {
        var bx = fr.bx || 0, by = fr.by || 0;
        x0 = Math.min(x0, bx - Math.floor(info.w / 2)); x1 = Math.max(x1, bx + info.w - Math.floor(info.w / 2)); y0 = Math.min(y0, by - info.h); y1 = Math.max(y1, by);
        if (R.wp) { var wx = R.weapon.x + fr.x + bx, wy = R.weapon.y + fr.y + by; x0 = Math.min(x0, wx); x1 = Math.max(x1, wx + R.wp.w); y0 = Math.min(y0, wy); y1 = Math.max(y1, wy + R.wp.h); }
      });
      var w = x1 - x0, h = y1 - y0, cv = document.createElement('canvas');
      cv.width = Math.max(1, w * frames.length); cv.height = Math.max(1, h);
      var g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
      frames.forEach(function (fr, k) {
        var ox = k * w - x0, oy = -y0;
        ox += fr.bx || 0; oy += fr.by || 0; // the whole unit shifted on this frame
        var body = function () { g.drawImage(part.img, fr.body * info.w, 0, info.w, info.h, ox - Math.floor(info.w / 2), oy - info.h, info.w, info.h); };
        var weapon = function () {
          if (!R.wp) return;
          var wf = Math.max(0, Math.min(R.wp.n - 1, fr.f));
          g.drawImage(R.parts.weapon.img, wf * R.wp.w, 0, R.wp.w, R.wp.h, ox + R.weapon.x + fr.x, oy + R.weapon.y + fr.y, R.wp.w, R.wp.h);
        };
        if (R.weapon.behind) { weapon(); body(); } else { body(); weapon(); }
      });
      return {img: cv, w: w, h: h, ox: -x0, oy: -y0, foot: [-x0, -y0], fps: 60, ticks: frames.map(function (fr) { return fr.ticks; }), dir: part.dir, lead: 0, combo: key};
    }
    var m = bake(R.move, R.parts.move, R.mv), a = bake(R.attack, R.at ? R.parts.attack : R.parts.move, R.at || R.mv), idle = R.idleLoop ? m : bake([R.move[0]], R.parts.move, R.mv);
    // firing lasts as long as its longest part (the last frame held)
    var pl = 0; partKeys(key).forEach(function (pk) { var P = rigFrames(pk); if (P && P.wp) pl = Math.max(pl, sum(P.attack.map(function (x) { return x.ticks; }))); });
    if (pl > sum(a.ticks)) a.ticks[a.ticks.length - 1] += pl - sum(a.ticks);
    // once it has fired: how it stands, holding the spent weapon frame
    var spent = R.spentF === null ? null : bake((R.idleLoop ? R.move : [R.move[0]]).map(function (fr) { return Object.assign({}, fr, {f: R.spentF}); }), R.parts.move, R.mv);
    ['atk', 'def'].forEach(function (s) { UNITS[key + '_' + s + '_idle'] = idle; UNITS[key + '_' + s + '_move'] = m; UNITS[key + '_' + s + '_attack'] = a; if (spent) UNITS[key + '_' + s + '_spent'] = spent; else delete UNITS[key + '_' + s + '_spent']; });
    KIND[key] = KIND[c.type]; FIREDEF[key] = FIREDEF[c.type]; if (VEHICLES[c.type]) VEHICLES[key] = 1;
    return true;
  }
  // Where a combo's shot starts by default: the weapon's muzzle end (art
  // faces left), from the body's feet; null if it isn't a combo with a weapon.
  function comboMuzzle(key) {
    if (String(key).indexOf('/') < 0) return null;
    var R = rigFrames(key);
    return R && R.wp ? [R.weapon.x, R.weapon.y + Math.floor(R.wp.h / 2)] : null;
  }
  // Load a combo's art and bake it; resolves to its parts (move null: no body art).
  function combo(key) {
    L = o.layout(); var ks = [key].concat(partKeys(key));
    return Promise.all(ks.map(loadParts)).then(function (r) { L = o.layout(); ks.slice(1).forEach(bakeCombo); bakeCombo(key); return r[0]; });
  }
  // ---- more weapons on one unit ("parts") ----
  // A combo's "parts" are more weapons on the same unit, firing together with
  // it, each with its own art, frames, shot layers, sound and hits. Each is a
  // combo key: another weapon as it is set up ("pegasi/Dragon/Scrounged
  // Weapons", with its own parts: the tier below), or a part of its own
  // ("pegasi/Dragon/Steam Bucket (2)": art "Dragon_Steam Bucket (2).png").
  // The body is the main weapon's; a part brings only its weapon: its spot,
  // its firing frames (weapon frame, ticks, nudge), its moving frames' weapon
  // frame and nudge, and spentF. Its firing frames run from the start of the
  // main firing, on their own timing.
  function partKeys(key) {
    var out = [], seen = {}; seen[key] = 1;
    (function walk(k) { (((L.units || {})[k] || {}).parts || []).forEach(function (p) { if (seen[p]) return; seen[p] = 1; out.push(p); walk(p); }); })(key);
    return out;
  }
  // The parts' weapons on the unit's frame (anim, frame i of it), from its
  // feet: [{img, sx, w, h, x, y, behind}]. partEl(part key): ms into that
  // part's firing, or -1 if it isn't firing (each part fires on its own
  // clock, as many times as its own "fireTimes"). fired: it has fired (a
  // part with spentF holds that weapon frame after).
  function partDraws(key, anim, i, partEl, fired) {
    var ks = String(key).indexOf('/') > 0 ? partKeys(key) : []; if (!ks.length) return [];
    var R0 = rigFrames(key), b = anim === 'attack' && R0 && R0.attack[i] || {bx: 0, by: 0}, out = [];
    ks.forEach(function (pk) {
      var P = rigFrames(pk); if (!P || !P.wp) return;
      var fr = null, pe = partEl(pk), el = pe * 60 / 1000, done = fired;
      if (pe >= 0) {
        for (var k = 0, acc = 0; k < P.attack.length; k++) { if (el < acc + P.attack[k].ticks) { fr = P.attack[k]; break; } acc += P.attack[k].ticks; }
        if (!fr) done = true;
      }
      if (!fr) { var mf = P.move[anim === 'attack' ? 0 : i % P.move.length] || P.move[0]; fr = done && P.spentF !== null ? Object.assign({}, mf, {f: P.spentF}) : mf; }
      var wf = Math.max(0, Math.min(P.wp.n - 1, fr.f || 0));
      out.push({img: P.parts.weapon.img, sx: wf * P.wp.w, w: P.wp.w, h: P.wp.h, x: P.weapon.x + (fr.x || 0) + (b.bx || 0), y: P.weapon.y + (fr.y || 0) + (b.by || 0), behind: P.weapon.behind});
    });
    return out;
  }
  function drawParts(g, list, behind) { list.forEach(function (d) { if (!!d.behind === behind) g.drawImage(d.img, d.sx, 0, d.w, d.h, d.x, d.y, d.w, d.h); }); }
  // a part fires as a side of its own would (its shot layers, sound, hits)
  function partSides(from) { var art = from.key.slice(from.type.length + 1); return partKeys(from.type).filter(function (pk) { return UNITS[pk + '_' + art + '_attack']; }).map(function (pk) { return {type: pk, key: pk + '_' + art}; }); }

  // ---- scene state ----
  var scene = null, sceneFx = [], sceneProj = [];
  var stage = document.createElement('canvas'); stage.width = 240; stage.height = 160;
  var sx = stage.getContext('2d'); sx.imageSmoothingEnabled = false;
  var cv = o.canvas, cx = cv.getContext('2d');

  function sideOf(u, left, hpf) {
    var type = L.oneSprite || (u.type || 'cavalry').toLowerCase();
    if (u.combo && UNITS[u.combo + '_def_idle']) type = u.combo; // weapon + armour art
    var lay = Object.assign({}, layoutOf(type), {figs: figsOf(type), slots: ucfg(type).slots || layoutOf(type).slots}), hp = Math.ceil(hpf - 1e-9), figs = [];
    for (var i = 0; i < figCount(hp, lay); i++) figs.push({slot: lay.slots[i] || lay.slots[lay.slots.length - 1], anim: 'idle', t0: performance.now() - i * 137, bob: i * 1.7});
    var tile = o.tileAt ? o.tileAt(u) : (u.tile || '.'), terrain = SCENE[tile] ? tile : TERRAIN[tile] || 'plains';
    if (KIND[type] === 'ships') terrain = 'sea';
    var art = (L.oneSprite || L.sameArt) ? 'def' : (u.team === 1 ? 'atk' : 'def');
    // u.num: what the HP digits say instead of the figures (counting down to u.numAfter as it's hit)
    return {u: u, type: type, lay: lay, left: left, key: type + '_' + art, figs: figs, hp: hp, terrain: terrain,
      num: u.num === undefined ? undefined : Math.max(0, Math.round(u.num))};
  }
  function figPos(side, f, now) {
    var x = side.left ? 120 - f.slot[0] : 120 + f.slot[0], y = f.slot[1];
    if (f.enter) { // driving in from behind, then the lurch on stopping
      var d = driveAt(f.enter, (now - f.enter.t0) * speed()), back = side.left ? -1 : 1;
      x += Math.round((1 - d.p) * f.enter.dx * back) - d.rock * back; y += Math.round((1 - d.p) * f.enter.dy);
    }
    if (side.lay.hover) y += Math.round(Math.sin(now / 260 + f.bob) * 2);
    else if (KIND[side.type] === 'ships') y += Math.round(Math.sin(now / 300 + f.bob));
    return {x: x, y: y};
  }
  function stripFrame(meta, elapsedMs, loop) {
    var el = Math.max(0, elapsedMs) * speed() * (meta.fps || 60) / 1000, total = sum(meta.ticks);
    if (loop) el = el % total;
    var i = 0, acc = 0;
    while (i < meta.ticks.length - 1 && acc + meta.ticks[i] <= el) { acc += meta.ticks[i]; i++; }
    return {i: i, done: el >= total};
  }
  function drawHalf(side, now, off) {
    var x0 = side.left ? 0 : 120;
    sx.save(); sx.beginPath(); sx.rect(x0 + off, 0, 120, 160); sx.clip(); sx.translate(off, 0);
    side.figs.forEach(function (f) { // shadows
      if (f.gone || f.dying || KIND[side.type] === 'ships' || side.terrain === 'sky' || !ART.shadow) return;
      var p = figPos(side, f, now), gy = side.lay.hover ? L.shadowY : f.slot[1];
      sx.drawImage(ART.shadow, Math.round(p.x - ART.shadow.width / 2), Math.round(gy - ART.shadow.height / 2));
    });
    // Figures further back are drawn first; each figure's effects are drawn
    // with it (just under it when the layer says "under"), so a figure in
    // front covers the dust and bangs of the one behind it.
    function drawFx(f, under) {
      sceneFx.forEach(function (a) {
        if (a.side !== side || a.fig !== f || a.i < 0 || a.under !== under) return;
        var fx = a.f, p = a.fixed || figPos(a.side, a.fig, now), ft = footOf(a.side), org = fxOrg(fx, a.owner || a.side.type);
        if (a.stay && !a.fixed) a.fixed = p;
        sx.save(); sx.translate(p.x, p.y); if (mirrored(a.side) !== a.flip) sx.scale(-1, 1); sx.translate(-ft[0], -ft[1]);
        var st = a.steps && a.steps[unitStep(a.side, a.fig)] || [0, 0]; // "steps": a nudge per firing frame of its unit (optional)
        sx.drawImage(fx.img, a.i * fx.w, 0, fx.w, fx.h, org[0] + a.x + (st[0] || 0), org[1] + a.y + (st[1] || 0), fx.w, fx.h);
        sx.restore();
      });
    }
    side.figs.slice().sort(function (p, q) { return p.slot[1] - q.slot[1]; }).forEach(function (f) {
      drawFx(f, true); drawFigure(f); drawFx(f, false);
    });
    drawProjectiles(now, side);
    function drawFigure(f) {
      if (f.gone) return;
      var meta = UNITS[side.key + '_' + f.anim] || UNITS[side.key + '_idle'];
      var p = figPos(side, f, now), el = now - f.t0, rot = 0, alpha = 1, white = false;
      if (f.anim === 'move' && f.enter) el = driveAt(f.enter, (now - f.enter.t0) * speed()).stripMs / speed();
      if (f.anim === 'move' && f.cycle) el = f.cycle.from / speed() + (now - f.cycle.t0); // stopped, finishing its cycle
      if (f.dying) {
        var dt = (now - f.dying.t0) * speed() / TICK;
        if (dt >= 0) {
          var d = deathAt(f.dying.style, dt, side.left);
          if (!d.show) { f.gone = true; return; }
          p = {x: p.x + d.dx, y: p.y + d.dy}; rot = d.rot; alpha = d.alpha; white = d.white;
        }
      }
      sx.save(); sx.globalAlpha = alpha; sx.translate(p.x, p.y); if (rot) sx.rotate(rot);
      if (mirrored(side)) sx.scale(-1, 1);
      if (meta) {
        var fr = stripFrame(meta, el, f.anim !== 'attack');
        if (f.anim === 'attack' && fr.done) { f.anim = UNITS[side.key + '_spent'] ? 'spent' : 'idle'; f.t0 = now; meta = UNITS[side.key + '_' + f.anim] || meta; fr = stripFrame(meta, 0, true); }
        f.shown = {anim: f.anim, i: fr.i}; // for layers placed by its firing frame
        var ft = footOf(side), org = unitOrg(meta), pd = partDraws(side.type, f.anim, fr.i, function (pk) { var t = f.partT0 && f.partT0[pk]; return t !== undefined && now >= t ? (now - t) * speed() : -1; }, f.fired);
        sx.translate(-ft[0], -ft[1]);
        drawParts(sx, pd, true);
        sx.drawImage(meta.img, fr.i * meta.w, 0, meta.w, meta.h, org[0], org[1], meta.w, meta.h);
        drawParts(sx, pd, false);
        if (white || (f.hit && now - f.hit < 100 / speed() && now >= f.hit)) {
          sx.globalCompositeOperation = 'lighter'; sx.globalAlpha = white ? 0.85 : 0.6;
          for (var wi = white ? 2 : 1; wi > 0; wi--) { drawParts(sx, pd, true); sx.drawImage(meta.img, fr.i * meta.w, 0, meta.w, meta.h, org[0], org[1], meta.w, meta.h); drawParts(sx, pd, false); }
        }
      } else { sx.fillStyle = side.u.team === 1 ? '#c62828' : '#2a5bd7'; sx.fillRect(-6, -14, 12, 14); }
      sx.restore();
      if (o.anchors && o.anchors()) { sx.fillStyle = '#0ff'; sx.fillRect(p.x, p.y, 1, 1); }
    }
    drawHp(side);
    if (ART.frame) sx.drawImage(ART.frame, x0, 0, 120, 160, x0, 0, 120, 160);
    sx.restore();
  }
  function drawHp(side) {
    var hb = L.hpbar, pos = side.left ? hb.left : hb.right, seg = hb.seg, bar = ART.hpbar;
    if (!bar) return;
    var lit = Math.max(0, Math.min(seg.count, side.hp));
    if (ART.hpempty) sx.drawImage(ART.hpempty, pos[0], pos[1]);
    if (ART.hpfill) { var w = seg.x0 + lit * (seg.w + seg.gap); sx.drawImage(ART.hpfill, 0, 0, w, ART.hpfill.height, pos[0], pos[1], w, ART.hpfill.height); }
    sx.drawImage(bar, pos[0], pos[1]);
    if (ART.digits) drawNumber(sx, ART.digits, side.num !== undefined ? side.num : side.hp, pos[0] + hb.digit[0], pos[1] + hb.digit[1], hb.digitGap);
  }
  // HP digits: digits.png is ten equal cells, 0-9. Each digit is drawn only
  // as wide as its own pixels and the next follows gap (default 1) pixels
  // after it, so a narrow 1 doesn't leave a hole. The first digit stays where
  // it sits in its cell.
  function digitBounds(img) {
    if (img.glyphs) return img.glyphs;
    var dw = Math.floor(img.width / 10), c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    var g = c.getContext('2d'); g.drawImage(img, 0, 0);
    var px = g.getImageData(0, 0, img.width, img.height).data, out = [];
    for (var k = 0; k < 10; k++) {
      var a = dw, b = -1;
      for (var x = 0; x < dw; x++) for (var y = 0; y < img.height; y++) if (px[(y * img.width + k * dw + x) * 4 + 3]) { a = Math.min(a, x); b = x; break; }
      out.push(b < 0 ? [0, dw - 1] : [a, b]);
    }
    return (img.glyphs = out);
  }
  function drawNumber(ctx, img, n, x, y, gap) {
    var s = String(n), dw = Math.floor(img.width / 10), g = digitBounds(img), cx = x + g[+s[0]][0];
    gap = gap === undefined ? 1 : gap;
    for (var i = 0; i < s.length; i++) {
      var b = g[+s[i]], w = b[1] - b[0] + 1;
      ctx.drawImage(img, +s[i] * dw + b[0], 0, w, img.height, cx, y, w, img.height);
      cx += w + gap;
    }
  }
  function draw(now) {
    var fit = o.fit ? o.fit(cv) : {x: Math.round((cv.width - 240 * Math.max(1, Math.floor(Math.min(cv.width / 240, cv.height / 160)))) / 2), y: 0, k: Math.max(1, Math.floor(Math.min(cv.width / 240, cv.height / 160)))};
    cx.clearRect(0, 0, cv.width, cv.height);
    if (!scene) return;
    var slideOf = function (s) {
      var c = s.closing || scene.closing, v = ease((now - (s.t0 || scene.t0)) * speed() / TIMING.slideMs);
      return c ? Math.min(v, 1 - ease((now - c) * speed() / TIMING.slideMs)) : v;
    };
    var slideL = slideOf(scene.L), slideR = slideOf(scene.R), slide = Math.max(slideL, slideR);
    var shake = 0;
    if (scene.shake) {
      var sa = (now - scene.shake.t0) * speed() / TIMING.shakeMs;
      if (sa >= 0 && sa < 1) shake = Math.round((Math.random() - 0.5) * 2 * scene.shake.amp * (1 - sa));
    }
    if (o.dim !== false) { cx.fillStyle = 'rgba(0,0,0,' + (0.6 * slide) + ')'; cx.fillRect(0, 0, cv.width, cv.height); }
    sx.clearRect(0, 0, 240, 160);
    var offL = Math.round((1 - slideL) * 150), offR = Math.round((1 - slideR) * 150);
    sceneFx = sceneFx.filter(function (a) { // which frame each effect is on (-1: not yet)
      var f = a.f, el = (now - a.t0) * speed() * (f.fps || 60) / 1000;
      a.i = -1;
      if (el < 0) return true;
      var i = 0, acc = 0;
      while (i < f.ticks.length && acc + f.ticks[i] <= el) { acc += f.ticks[i]; i++; }
      if (i >= f.ticks.length) return false;
      if (!a.seen) { a.seen = 1; log('scene effect ' + a.name + ' starts'); }
      a.i = i;
      return true;
    });
    sx.save(); sx.translate(shake, 0);
    // both backgrounds first, then each side's figures
    [scene.L, scene.R].forEach(function (side) { drawBg(sx, side.bg, side.left, (now - scene.t0) * speed(), +(ucfg(side.type).bgScroll || 0), side.left ? -offL : offR); });
    drawHalf(scene.L, now, -offL);
    drawHalf(scene.R, now, offR);
    sx.restore();
    cx.imageSmoothingEnabled = false;
    cx.drawImage(stage, 0, 0, 240, 160, fit.x, fit.y, 240 * fit.k, 160 * fit.k);
  }
  (function loop(now) { draw(now); requestAnimationFrame(loop); })(performance.now());
  // One figure of u (as play() takes it) on g, outside any fight: on its
  // feet at x (in art pixels; the ground line is its layout's), moving,
  // facing right, with its shadow. For a victory parade and the like.
  // vol > 0: its moving sound too, that much quieter ("frames": a step on
  // each of its frames; otherwise its loop, until paradeQuiet(u)).
  // opt: {still: standing, not moving (and silent); dy: that much lower
  // (up, if less than 0), its shadow staying on the ground}
  function paradeSide(u) { if (!u._side || u._L !== L) { u._side = sideOf(u, true, 10); u._L = L; } return u._side; }
  // how fast u drives, in art px per ms: its own driving in (its layout's
  // "enter"), or a walking pace if it doesn't drive in
  // (0: it doesn't drive in, so it stands)
  function paradeSpeed(u) { L = o.layout(); var e = enterOf(paradeSide(u).type); return e && e.dx ? Math.abs(e.dx) / e.ms : 0; }
  function paradeQuiet(u) { if (u._loop) { u._loop.stop(0, 300); u._loop = null; } }
  function paradeFigure(g, u, x, now, t0, vol, opt) {
    opt = opt || {};
    L = o.layout();
    var side = paradeSide(u), lay = side.lay, slot = lay.slots[0] || [0, 120], y = slot[1] + (opt.dy || 0), bob = u.bob || 0;
    if (lay.hover) y += Math.round(Math.sin(now / 260 + bob) * 2);
    else if (KIND[side.type] === 'ships') y += Math.round(Math.sin(now / 300 + bob));
    if (KIND[side.type] !== 'ships' && ART.shadow) g.drawImage(ART.shadow, Math.round(x - ART.shadow.width / 2), Math.round((lay.hover ? L.shadowY : slot[1]) - ART.shadow.height / 2));
    var anim = opt.still ? 'idle' : 'move', meta = UNITS[side.key + '_' + anim] || UNITS[side.key + '_idle'];
    if (opt.still) vol = 0;
    g.save(); g.translate(Math.round(x), y); if (mirrored(side)) g.scale(-1, 1);
    if (meta) {
      var fr = stripFrame(meta, now - t0, true), ft = footOf(side), org = unitOrg(meta), pd = partDraws(side.type, anim, fr.i, function () { return -1; });
      var c = vol > 0 && ucfg(side.type).moveSound;
      if (c && c.file) {
        var v = (c.volume === undefined ? 1 : +c.volume) * vol;
        if (c.mode === 'frames') { if (fr.i !== u._fr && (!c.frames || !c.frames.length || c.frames.indexOf(fr.i) >= 0)) playSound(c.file, 0, v); }
        else if (!u._loop) u._loop = holdLoop(c.file, v, (u.bob || 0) % 1);
      }
      u._fr = fr.i;
      g.translate(-ft[0], -ft[1]);
      drawParts(g, pd, true);
      g.drawImage(meta.img, fr.i * meta.w, 0, meta.w, meta.h, org[0], org[1], meta.w, meta.h);
      drawParts(g, pd, false);
    } else { g.fillStyle = u.team === 1 ? '#c62828' : '#2a5bd7'; g.fillRect(-6, -14, 12, 14); }
    g.restore();
  }

  // ---- sounds: clop/images/sounds/<file>, played when a layer with "sound" starts.
  // Browsers only let a page make sound after it's been clicked or typed in.
  var SND = {}, actx = null, lastPlay = {}, LIVE = [];
  // every sound playing or waiting to, so they can all be cut short
  function live(src) { LIVE.push(src); src.onended = function () { var i = LIVE.indexOf(src); if (i >= 0) LIVE.splice(i, 1); }; return src; }
  function stopSounds() { LIVE.splice(0).forEach(function (s) { try { s.stop(); } catch (e) {} }); lastPlay = {}; }
  function audio() {
    if (!actx) { var A = window.AudioContext || window.webkitAudioContext; if (!A) return null; actx = new A(); }
    if (actx.state === 'suspended') actx.resume();
    return actx;
  }
  ['pointerdown', 'keydown'].forEach(function (ev) { window.addEventListener(ev, function () { audio(); }, true); });
  // Every sound goes out through one bus: a gentle compressor that glues the
  // mix (a volley pushes the loops back a little, so shots stay on top) and
  // a limiter so a big pile-up never clips.
  var BUS = null;
  function bus(ctx) {
    if (BUS && BUS.ctx === ctx) return BUS.in;
    var g = ctx.createGain(), c = ctx.createDynamicsCompressor(), lim = ctx.createDynamicsCompressor();
    g.gain.value = 0.9;
    c.threshold.value = -18; c.knee.value = 8; c.ratio.value = 3; c.attack.value = 0.005; c.release.value = 0.2;
    lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.08;
    g.connect(c); c.connect(lim); lim.connect(ctx.destination);
    BUS = {ctx: ctx, in: g};
    return g;
  }
  // A sound named "whiz/" is the folder images/sounds/whiz/: each time it
  // plays, one of its files at random.
  function soundDirs() { return (o.soundDirs && o.soundDirs()) || {}; }
  function pickSound(name) {
    if (!name || name.slice(-1) !== '/') return name;
    var l = soundDirs()[name] || [];
    return l.length ? name + l[Math.floor(Math.random() * l.length)] : '';
  }
  function loadSound(name) {
    if (!name) return Promise.resolve();
    if (name.slice(-1) === '/') return Promise.all((soundDirs()[name] || []).map(function (f) { return loadSound(name + f); }));
    if (SND[name]) return SND[name].p;
    var ctx = audio(); if (!ctx) return Promise.resolve();
    var e = SND[name] = {buf: null};
    e.p = fetch('images/sounds/' + name.split('/').map(encodeURIComponent).join('/') + V).then(function (r) { if (!r.ok) throw 0; return r.arrayBuffer(); })
      .then(function (b) { return new Promise(function (ok, bad) { ctx.decodeAudioData(b, ok, bad); }); })
      .then(function (buf) { e.buf = buf; }).catch(function () { log('no sound ' + name); });
    return e.p;
  }
  function layerSounds(type) {
    var c = ucfg(type), out = [];
    ['fireLayers', 'hitLayers', 'deathLayers', 'moveLayers'].forEach(function (k) { (c[k] || []).forEach(function (l) { [l.sound, l.meatSound, l.metalSound].forEach(function (s) { if (s) out.push(s); }); }); });
    if (c.moveSound && c.moveSound.file) out.push(c.moveSound.file);
    if (c.fireSound && c.fireSound.file) out.push(c.fireSound.file);
    if (c.deathSound && c.deathSound.file) out.push(c.deathSound.file);
    return out;
  }
  // A sound looping for durMs (fading out over its last moments with fade).
  // fade: true fades over its last moments (up to 0.4s), a number over that
  // many ms; pitch as for playSound, picked once for the whole loop
  function playLoop(name, delayMs, durMs, vol, fade, pitch) {
    if (!name || (o.sound && !o.sound())) return;
    name = pickSound(name); if (!name) return;
    var ctx = audio(), e = SND[name];
    if (!ctx || !e || !e.buf) { loadSound(name); return; }
    var t0 = ctx.currentTime + Math.max(0, delayMs || 0) / speed() / 1000, t1 = t0 + Math.max(0, durMs) / speed() / 1000, v = vol === undefined ? 1 : Math.max(0, +vol);
    var src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = e.buf; src.loop = true;
    g.gain.setValueAtTime(v, t0);
    if (fade) { var fl = Math.min(fade === true ? 0.4 : fade / speed() / 1000, (t1 - t0) / 2); g.gain.setValueAtTime(v, t1 - fl); g.gain.linearRampToValueAtTime(0, t1); }
    if (pitch > 0) src.playbackRate.value = Math.max(0.1, 1 + (Math.random() * 2 - 1) * pitch);
    src.connect(g); g.connect(bus(ctx)); live(src).start(t0); src.stop(t1);
  }
  // A sound looping until told to stop (then fading out over fadeMs).
  function holdLoop(name, vol, offset) {
    var h = {src: null, g: null, stop: function (inMs, fadeMs) {
      if (!h.src) { h.stopAt = performance.now() + Math.max(0, inMs || 0) / speed(); h.fade = fadeMs; return; } // not started yet
      var ctx = audio(), t1 = ctx.currentTime + Math.max(0, inMs || 0) / speed() / 1000, fl = Math.max(0.01, (fadeMs === undefined ? 300 : fadeMs) / speed() / 1000);
      h.g.gain.cancelScheduledValues(t1); h.g.gain.setValueAtTime(h.g.gain.value, t1); h.g.gain.linearRampToValueAtTime(0, t1 + fl);
      try { h.src.stop(t1 + fl); } catch (e) {} h.src = null; // (it may have been cut off already)
    }};
    if (!name || (o.sound && !o.sound())) return h;
    loadSound(name).then(function () {
      var pick = pickSound(name), ctx = audio(), e = SND[pick];
      if (!ctx || !e || !e.buf || h.stopAt !== undefined && performance.now() >= h.stopAt) return;
      var src = ctx.createBufferSource(), g = ctx.createGain();
      src.buffer = e.buf; src.loop = true; g.gain.value = vol === undefined ? 1 : Math.max(0, +vol);
      // from the start (it may be timed to the animation), or offset seconds in
      src.connect(g); g.connect(bus(ctx)); live(src).start(0, (offset || 0) % e.buf.duration); h.src = src; h.g = g;
      if (h.stopAt !== undefined) h.stop((h.stopAt - performance.now()) * speed(), h.fade);
    });
    return h;
  }
  // The whole-fight loop ("moveSound" mode "always": wings, rotors), from
  // the scene opening until it closes or the last of the side is destroyed.
  function sideLoop(side) {
    var c = ucfg(side.type).moveSound;
    if (!c || !c.file || c.mode !== 'always') return;
    // both sides on the same sound: the second starts 0.5s in, so the two
    // don't stack in step (which plays as one sound twice as loud)
    var other = side === scene.L ? scene.R : scene.L, twin = other.loop && other.loopFile === c.file;
    side.loop = holdLoop(c.file, c.volume, twin ? 0.5 : 0); side.loopFile = c.file; side.loopFade = c.fadeMs;
  }
  // at the scene closing: over fadeMs, or the side's own "fadeMs" (it may
  // ring on after the scene has gone)
  function stopLoops(fadeMs) { if (scene) [scene.L, scene.R].forEach(function (s) { if (s.loop) s.loop.stop(0, s.loopFade > 0 ? s.loopFade : fadeMs); }); }
  // Driving in with "moveSound" {file, volume, mode: "loop" | "frames" |
  // "always", fade, frames}: in "frames" mode it plays each time the moving strip switches
  // frame (only on the listed frames, if any), which follows the drive's
  // easing; these are those moments, in ms from setting off.
  function moveSoundTimes(key, e, c) {
    var m = UNITS[key + '_move']; if (!m) return [];
    var out = [], last = -1, total = sum(m.ticks), pick = c.frames && c.frames.length ? c.frames : null;
    for (var t = 0; t <= e.ms; t += TICK) {
      var el = (driveAt(e, t).stripMs * (m.fps || 60) / 1000) % total, i = 0, acc = 0;
      while (i < m.ticks.length - 1 && acc + m.ticks[i] <= el) { acc += m.ticks[i]; i++; }
      if (i !== last) { if (!pick || pick.indexOf(i) >= 0) out.push(t); last = i; }
    }
    return out;
  }
  function driveSound(side, e) {
    var c = ucfg(side.type).moveSound;
    if (!c || !c.file || c.mode === 'always') return; // "always" plays the whole fight (sideLoop)
    if (c.mode === 'frames') moveSoundTimes(side.key, e, c).forEach(function (t) { playSound(c.file, t, c.volume); });
    else playLoop(c.file, 0, e.ms, c.volume, c.fade);
  }
  // Firing with "fireSound" {file, volume, all, frames}: on every firing frame,
  // or on the listed ones (frame 1 if none), for each figure as it fires.
  // A looping firing sound ("loop"): from its first picked frame (frame 1 if
  // none) for "loopFrames" firing frames (default: to the end of firing),
  // then it stops dead, or fades out over the last of them ("fade"). Frames
  // past the end of the firing strip count as long as its last one.
  // Returns {at, ms, fade} in ms from the attack starting.
  function fireLoopSpan(c, a) {
    var n = a ? a.ticks.length : 1, k0 = c.all ? 0 : (c.frames && c.frames.length ? c.frames[0] : 0), N = Math.max(1, c.loopFrames || (n - k0)), fps = a ? a.fps || 60 : 60;
    var tk = function (k) { return a ? a.ticks[Math.min(k, n - 1)] : 36; }, at = 0, d = 0;
    for (var k = 0; k < k0; k++) at += tk(k);
    for (k = k0; k < k0 + N; k++) d += tk(k);
    return {at: at * 1000 / fps, ms: d * 1000 / fps, fade: c.fade ? Math.max(60, tk(k0 + N - 1) * 1000 / fps) : 0};
  }
  // "repeat" (with "loop"): instead of one looping sound, the sound played
  // afresh at the start of each of those frames, as if picked frame by frame.
  // With "fade" each one is a little quieter, the last at 1/N volume.
  // Returns [{ms, vol}] in ms from the attack starting.
  function fireRepeats(c, a) {
    var n = a ? a.ticks.length : 1, k0 = c.frames && c.frames.length ? c.frames[0] : 0, N = Math.max(1, c.loopFrames || (n - k0)), fps = a ? a.fps || 60 : 60;
    var tk = function (k) { return a ? a.ticks[Math.min(k, n - 1)] : 36; }, at = 0, out = [], v = c.volume === undefined ? 1 : +c.volume;
    for (var k = 0; k < k0; k++) at += tk(k);
    for (var j = 0; j < N; j++) { out.push({ms: at * 1000 / fps, vol: c.fade ? v * (N - j) / N : v}); at += tk(k0 + j); }
    return out;
  }
  // gain: for a squad firing together (see squadGain)
  function fireSound(side, startMs, nth, gain) {
    var c = ucfg(side.type).fireSound, a = UNITS[side.key + '_attack'];
    if (!c || !c.file) return;
    var g = gain === undefined ? 1 : gain, vol = (c.volume === undefined ? 1 : +c.volume) * g;
    if (c.loop && c.repeat) { fireRepeats(c, a).forEach(function (r) { playSound(c.file, startMs + r.ms, r.vol * g, c.pitch); }); return; }
    if (c.loop) { // once a side (its figures fire together), not a loop per figure
      if (nth) return;
      var sp = fireLoopSpan(c, a);
      return playLoop(c.file, startMs + sp.at, sp.ms, c.volume, sp.fade, c.pitch);
    }
    var n = a ? a.ticks.length : 1, pick = c.all ? null : (c.frames && c.frames.length ? c.frames : [0]);
    for (var k = 0; k < n; k++) if (!pick || pick.indexOf(k) >= 0) playSound(c.file, startMs + (a ? ticksBefore(a.ticks, k) * 1000 / (a.fps || 60) : 0), vol, c.pitch);
  }
  // n figures each making the same sound: each a little quieter, so a full
  // squad sounds bigger than one figure but not n times as loud
  function squadGain(n) { return Math.pow(Math.max(1, n), -0.35); }
  function quieter(l, g) { return l && (l.sound || l.meatSound || l.metalSound) && g !== 1 ? Object.assign({}, l, {volume: (l.volume === undefined ? 1 : +l.volume) * g}) : l; }
  function preloadSounds(types) { return Promise.all([].concat.apply([], types.map(layerSounds)).map(loadSound)); }
  // pitch: how far the pitch may wander either way (0.1 = up to 10% higher
  // or lower), picked afresh each time it plays
  function playSound(name, delayMs, vol, pitch) {
    if (!name || (o.sound && !o.sound())) return;
    name = pickSound(name); if (!name) return;
    var ctx = audio(), e = SND[name];
    if (!ctx || !e || !e.buf) { loadSound(name); return; }
    var when = ctx.currentTime + Math.max(0, delayMs || 0) / speed() / 1000;
    // a volley from several figures: the same sound at most once per 40ms
    if (lastPlay[name] !== undefined && Math.abs(lastPlay[name] - when) < 0.04) return;
    lastPlay[name] = when;
    var src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = e.buf; g.gain.value = vol === undefined ? 1 : Math.max(0, +vol);
    if (pitch > 0) src.playbackRate.value = Math.max(0.1, 1 + (Math.random() * 2 - 1) * pitch);
    src.connect(g); g.connect(bus(ctx)); live(src).start(when);
  }
  // A layer's sound: when it starts, or on each of its "soundFrames" (frames
  // of its effect), so it can repeat through the effect.
  function layerSound(layer, f, delayMs) {
    if (!layer.sound) return;
    var fr = layer.soundFrames && layer.soundFrames.length && f ? layer.soundFrames : null;
    if (!fr) { playSound(layer.sound, delayMs, layer.volume, layer.pitch); return; }
    fr.forEach(function (k) { if (k < f.ticks.length) playSound(layer.sound, (delayMs || 0) + ticksBefore(f.ticks, k) * 1000 / (f.fps || 60), layer.volume, layer.pitch); });
  }
  function spawn(name, side, fig, delayMs, layer) {
    var f = fxFor(name);
    layerSound(layer, f, delayMs);
    if (!f) return delayMs || 0;
    sceneFx.push({f: f, name: name, side: side, fig: fig, x: layer.x || 0, y: layer.y || 0, flip: !!layer.flip, stay: !!layer.stay, under: !!layer.under, owner: layer.owner, steps: layer.steps || null, t0: performance.now() + (delayMs || 0) / speed()});
    return (delayMs || 0) + sum(f.ticks) * 1000 / (f.fps || 60);
  }
  // A shot layer with "fly" (ticks) is a projectile: after its lead-in it
  // travels from where it starts on the shooter to where the hits land on its
  // target, and the hits wait for it.
  function spawnProjectile(l, from, fig, to, tgt, delayMs) {
    var f = fxFor(l.effect), lead = f ? (f.lead || 0) * 1000 / (f.fps || 60) : 0, fly = Math.max(1, l.fly) * TICK;
    layerSound(l, f, delayMs);
    if (f) sceneProj.push({f: f, l: l, from: from, fig: fig, to: to, tgt: tgt, t0: performance.now() + delayMs / speed(), lead: lead, fly: fly});
    return delayMs + lead + fly;
  }
  // Where a layer's (x, y) sits on the stage for one figure (mirrored with it).
  function layerPoint(side, fig, x, y, flip, now) {
    var p = figPos(side, fig, now), ft = footOf(side), s = mirrored(side) !== !!flip ? -1 : 1;
    return {x: p.x + s * (x - ft[0]), y: p.y + (y - ft[1]), s: s};
  }
  // A projectile's path from p0 to p1, k (0..1) of the way through its
  // flight: {x, y, ang}. Its layer may set
  //   arc     px it bows up by halfway (negative: down), a lob
  //   wave    px it weaves either side of its line, "waves" times (default 2)
  //   speed   "in": it speeds up, "out": it slows down (default: steady)
  //   ownHalf it vanishes as it crosses the middle into the target's half
  //   turn    it turns to face where it's heading (ang; the art faces the
  //           way it flies, as on a straight shot)
  function projPath(l, p0, p1, k) {
    var e = l.speed === 'in' ? function (q) { return q * q; } : l.speed === 'out' ? function (q) { return 1 - (1 - q) * (1 - q); } : function (q) { return q; };
    var dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / len, ny = dx / len;
    if (ny > 0) { nx = -nx; ny = -ny; } // the wave starts upward
    var at = function (q) {
      var u = e(Math.max(0, Math.min(1, q))), w = (l.wave || 0) * Math.sin(2 * Math.PI * (l.waves || 2) * u);
      return {x: p0.x + dx * u + nx * w, y: p0.y + dy * u - (l.arc || 0) * 4 * u * (1 - u) + ny * w};
    };
    var p = at(k), ang = 0;
    if (l.turn) { var a = at(k - 0.01), b = at(k + 0.01), tx = b.x - a.x, ty = b.y - a.y; ang = dx >= 0 ? Math.atan2(ty, tx) : Math.atan2(-ty, -tx); }
    return {x: p.x, y: p.y, ang: ang};
  }
  // (each half draws them inside itself; "ownHalf": only the shooter's
  // half does, so it vanishes as it crosses the middle)
  function drawProjectiles(now, half) {
    sceneProj.forEach(function (a) {
      if (a.l.ownHalf && half && a.from !== half) return;
      var el = (now - a.t0) * speed() - a.lead;
      if (el < 0 || el > a.fly || a.fig.gone) return;
      var h = hitLayers(a.from.type)[0] || {x: 0, y: 0, flip: false};
      var p0 = layerPoint(a.from, a.fig, a.l.x || 0, a.l.y || 0, a.l.flip, now), p1 = layerPoint(a.to, a.tgt, h.x || 0, h.y || 0, h.flip, now), k = el / a.fly;
      var fx = a.f, lt = Math.round(a.lead / TICK), loop = Math.max(1, sum(fx.ticks) - lt), tt = lt + (el / TICK) % loop, i = 0, acc = 0;
      while (i < fx.ticks.length - 1 && acc + fx.ticks[i] <= tt) { acc += fx.ticks[i]; i++; }
      var org = fxOrg(fx, a.from.type);
      var pp = projPath(a.l, p0, p1, k);
      sx.save(); sx.translate(Math.round(pp.x), Math.round(pp.y)); if (pp.ang) sx.rotate(pp.ang); if (p0.s < 0) sx.scale(-1, 1);
      sx.drawImage(fx.img, i * fx.w, 0, fx.w, fx.h, org[0], org[1], fx.w, fx.h);
      sx.restore();
    });
  }
  function later(ms, fn) { setTimeout(fn, ms / speed()); }
  var TICK = 1000 / 60;

  async function shoot(from, to, hpAfter) {
    var live = from.figs.filter(function (f) { return !f.gone && !f.dying; });
    var targets = to.figs.filter(function (f) { return !f.gone && !f.dying; });
    if (!live.length || !targets.length) return;
    // standing on a loop (wings, rotors): it fires once the loop comes round
    var f0 = live[0], m0 = UNITS[from.key + '_' + f0.anim];
    if (finishesMove(from) && m0 && m0.ticks.length > 1 && f0.anim !== 'attack' && f0.anim !== 'move') {
      var wait = cycleLeft(m0, (performance.now() - f0.t0) * speed());
      if (wait) await sleep(wait);
    }
    var sq = squadGain(live.length), layers = fireLayers(from).map(function (l) { return quieter(l, sq); }), shot = layers[0], shotFx = fxFor(shot.effect);
    var seenMs = shot.ms + (shotFx ? (shotFx.lead || 0) * 1000 / (shotFx.fps || 60) : 0), end = 0, firstHit = Infinity;
    var proj = layers.filter(function (l) { return l.fly > 0; })[0];
    // Which figures it visibly hits: every one it destroys (the last ones
    // standing go last), and at least one per attacking figure, topped up
    // from the survivors.
    var keep = figCount(hpAfter, to.lay), struck = targets.filter(function (f, j) { return j >= keep; });
    // "fireTimes" (rig): the whole shot (firing frames, its shot layers and
    // sound, its hits) goes again, back to back; it is destroyed by the last
    // (each part as many times as its own)
    var repsOf = function (type) { return Math.max(1, Math.min(20, Math.round((ucfg(type).rig || {}).fireTimes || 1))); };
    var periodOf = function (a) { return a ? sum(a.ticks) * 1000 / (a.fps || 60) : 600; };
    var reps = repsOf(from.type), period = periodOf(UNITS[from.key + '_attack']), lastRep = (reps - 1) * period;
    // its other weapons ("parts") fire with it: their layers and sound, and
    // their own hit layers (if set) as their own shot would land
    var parts = partSides(from).map(function (ps) {
      var pl = fireLayers(ps).map(function (l) { return quieter(l.steps ? Object.assign({}, l, {steps: null}) : l, sq); }), l0 = pl[0], f0 = l0 && fxFor(l0.effect);
      var hl = ucfg(ps.type).hitLayers, seen = l0 ? l0.ms + (f0 ? (f0.lead || 0) * 1000 / (f0.fps || 60) : 0) : 0;
      var pt = {side: ps, layers: pl, hits: hl && hl.length ? hl : [], after: seen - seenMs, reps: repsOf(ps.type), period: periodOf(UNITS[ps.key + '_attack'])};
      return pt;
    });
    // it is destroyed by the last of all its shots
    var lastLand = lastRep; parts.forEach(function (pt) { lastLand = Math.max(lastLand, (pt.reps - 1) * pt.period + pt.after); });
    for (var sv = 0; struck.length < Math.min(live.length, targets.length) && sv < keep; sv++) struck.unshift(targets[sv]);
    live.forEach(function (f, i) {
      var tgt = struck[i % struck.length], arrive = Infinity;
      for (var r = 0; r < reps; r++) (function (start) {
        later(start, function () { f.anim = 'attack'; f.t0 = performance.now(); f.fired = true; });
        fireSound(from, start, i, sq);
        layers.forEach(function (l) {
          if (l.fly > 0) { var t = spawnProjectile(l, from, f, to, tgt, start + l.ms); end = Math.max(end, t); if (l === proj && r === 0) arrive = t; }
          else end = Math.max(end, spawn(l.effect, from, f, start + l.ms, l));
        });
      })(i * 80 + r * period);
      parts.forEach(function (pt) {
        for (var r = 0; r < pt.reps; r++) (function (start) {
          later(start, function () { (f.partT0 || (f.partT0 = {}))[pt.side.type] = performance.now(); });
          fireSound(pt.side, start, i, sq);
          pt.layers.forEach(function (l) {
            if (l.fly > 0) end = Math.max(end, spawnProjectile(l, from, f, to, tgt, start + l.ms));
            else end = Math.max(end, spawn(l.effect, from, f, start + l.ms, l));
          });
        })(i * 80 + r * pt.period);
      });
      firstHit = Math.min(firstHit, proj ? arrive : i * 80 + seenMs + TIMING.travelMs);
    });
    log('planned: ' + from.u.type + ' attack starts +0ms, shot first seen +' + Math.round(seenMs) + 'ms, first hit lands +' + Math.round(firstHit) + 'ms');
    var hq = squadGain(struck.length), dq = squadGain(Math.max(0, targets.length - keep));
    var hits = hitLayers(from.type).map(function (l) { return quieter(l, hq); }), deaths = deathLayers(to.type).map(function (l) { return quieter(l, dq); }), style = deathStyle(to.type), lastBoom = -1;
    struck.forEach(function (f, n) {
      var at = firstHit + n * 60, j = targets.indexOf(f);
      // hit layers are the shooter's: placed by its rules (see fxOrg), drawn on the target
      // a hit layer may sound different on meat and on metal ("meatSound", "metalSound")
      var mat = materialOf(to.type);
      for (var r = 0; r < reps; r++) (function (hAt) {
        hits.forEach(function (l) { var l2 = Object.assign({}, l, {owner: from.type}); if (l[mat + 'Sound']) l2.sound = l[mat + 'Sound']; end = Math.max(end, spawn(l.effect, to, f, hAt + (l.delay || 0) * TICK, l2)); });
        later(hAt, function () { f.hit = performance.now(); if (scene) scene.shake = {t0: performance.now(), amp: 2}; });
      })(at + r * period);
      parts.forEach(function (pt) {
        for (var r = 0; r < pt.reps; r++) (function (hAt) {
          pt.hits.forEach(function (l) { var l2 = Object.assign({}, quieter(l, hq), {owner: pt.side.type}); if (l[mat + 'Sound']) l2.sound = l[mat + 'Sound']; end = Math.max(end, spawn(l.effect, to, f, hAt + (l.delay || 0) * TICK, l2)); });
          if (pt.hits.length) later(hAt, function () { f.hit = performance.now(); });
        })(Math.max(0, at + pt.after + r * pt.period));
      });
      at += lastLand; // destroyed by the last shot
      if (j >= keep) {
        var d0 = deathAt(style, 0, to.left), boomAt = at + d0.layersAt * TICK;
        lastBoom = Math.max(lastBoom, boomAt);
        later(at, function () { f.dying = {t0: performance.now(), style: style}; });
        deaths.forEach(function (l) { end = Math.max(end, spawn(l.effect, to, f, boomAt + (l.delay || 0) * TICK, l)); });
        var ds = ucfg(to.type).deathSound; // "deathSound" {file, volume, pitch}: as it blows up / is flung
        if (ds && ds.file) playSound(ds.file, boomAt, (ds.volume === undefined ? 1 : +ds.volume) * dq, ds.pitch);
        end = Math.max(end, at + d0.end * TICK);
        if (style === 'flash') later(boomAt, function () { if (scene) scene.shake = {t0: performance.now(), amp: 4}; });
      }
    });
    // none left standing: its whole-fight loop goes quiet as the last one goes
    if (to.loop && keep === 0 && lastBoom >= 0) to.loop.stop(lastBoom, 250);
    await sleep(firstHit + lastLand);
    var start0 = to.hp, steps = start0 - Math.max(0, hpAfter), num0 = to.num, numTo = to.u.numAfter;
    var countNum = function (q) { if (num0 !== undefined && numTo !== undefined) to.num = Math.max(0, Math.round(num0 + (numTo - num0) * q)); };
    for (var k = 1; k <= steps; k++) { await sleep(80); to.hp = start0 - k; countNum(k / steps); }
    if (!steps) countNum(1);
    // the rest of it plays out (up to 1.5s more) from the last shot landing
    var landed = firstHit + lastLand;
    await sleep(Math.max(250, Math.min(end, landed + 1500) - landed - 80 * steps));
  }
  async function driveIn(sides) {
    var longest = 0, now = performance.now();
    sides = sides || [scene.L, scene.R];
    sides.forEach(function (side) {
      var e = enterOf(side.type), mv = UNITS[side.key + '_move'];
      if (!e) return;
      longest = Math.max(longest, e.ms);
      if (finishesMove(side) && mv) { // stopped, its moving frames play out to the end of their cycle
        var left = cycleLeft(mv, e.ms);
        longest = Math.max(longest, e.ms + left);
        later(e.ms, function () { side.figs.forEach(function (f) { if (f.anim === 'move') f.cycle = {t0: performance.now(), from: e.ms}; }); });
        later(e.ms + left, function () { side.figs.forEach(function (f) { if (f.anim === 'move') { f.anim = 'idle'; f.t0 = performance.now(); } f.cycle = null; }); });
      }
      var ticks = e.ms / TICK;
      driveSound(side, e); // once a side: its figures drive in step
      side.figs.forEach(function (f) {
        f.enter = {t0: now, ms: e.ms, dx: e.dx, dy: e.dy, ease: e.ease, rock: e.rock};
        if (UNITS[side.key + '_move']) { f.anim = 'move'; f.t0 = now; }
        moveLayers(side.type).forEach(function (l) {
          var d = l.delay || 0, every = Math.max(0, l.every || 0);
          do { spawn(l.effect, side, f, d * TICK, l); d += every; } while (every && d < ticks);
        });
      });
    });
    if (!longest) return;
    await sleep(longest);
    sides.forEach(function (side) { side.figs.forEach(function (f) { if (f.anim === 'move') { f.anim = 'idle'; f.t0 = performance.now(); } f.cycle = null; }); });
    await sleep(9 * TICK); // the lurch on stopping
    sides.forEach(function (side) { side.figs.forEach(function (f) { f.enter = null; }); });
  }
  async function play(a, d, dmg, counter, opts) {
    opts = opts || {};
    await ready;
    L = o.layout(); var pre = [a.combo || (a.type || '').toLowerCase(), d.combo || (d.type || '').toLowerCase()];
    await preloadFx(pre.concat(a.combo ? partKeys(a.combo) : [], d.combo ? partKeys(d.combo) : []));
    if (a.combo) await combo(a.combo);
    if (d.combo) await combo(d.combo);
    L = o.layout();
    var aHp = a.hpf !== undefined ? a.hpf : a.hp, dHp = d.hpf !== undefined ? d.hpf : d.hp;
    // every sound the two sides may make, loaded before the scene opens: a
    // sound still loading when it's due is skipped (the drive in, the first
    // time a unit shows up). At most 2s, so a slow file can't hold it up.
    var soundsOf = function (u) { var t = (u.type || '').toLowerCase(); return [t].concat(partKeys(t), u.combo ? [u.combo].concat(partKeys(u.combo)) : []); };
    await Promise.race([preloadSounds(soundsOf(a).concat(soundsOf(d))), new Promise(function (ok) { setTimeout(ok, 2000); })]);
    var held = scene && scene.held, t0 = performance.now(), R = sideOf(d, false, dHp);
    R.t0 = t0;
    if (held) { scene.R = R; scene.held = false; scene.closing = 0; scene.shake = null; }
    else { scene = {L: sideOf(a, true, aHp), R: R, t0: t0, closing: 0, shake: null}; scene.L.t0 = t0; }
    var fresh = held ? [scene.R] : [scene.L, scene.R];
    // Each side shows the ground under its own unit (a unicorn firing from
    // range keeps its own tile); two flyers fight in the sky.
    // (by the real unit types: with one sprite for every unit the art says nothing)
    var flies = function (u) { return KIND[(u.type || '').toLowerCase()] === 'flyers'; };
    if (flies(a) && flies(d)) { if (!held) scene.L.terrain = 'sky'; if (scene.L.terrain === 'sky') scene.R.terrain = 'sky'; }
    // the pictures: a 2_ variant now and then (both sides together on the same ground)
    var force = o.sceneVariant ? o.sceneVariant() : null, roll = function () { return force === true || force === false ? force : Math.random() < VARIANT_CHANCE; };
    if (!held) { scene.L.variant = roll(); scene.L.bg = sceneArt(scene.L.terrain, false, scene.L.variant); }
    var vR = scene.L.terrain === scene.R.terrain ? scene.L.variant : roll();
    scene.R.bg = sceneArt(scene.R.terrain, true, vR);
    log('scene: ' + scene.L.bg + ' | ' + scene.R.bg);
    // Units that drive in wait where their drive starts while the scene
    // slides open (an enter that hasn't begun: t0 in the future).
    fresh.forEach(function (side) {
      var e = enterOf(side.type);
      if (e) side.figs.forEach(function (f) { f.enter = {t0: Infinity, ms: e.ms, dx: e.dx, dy: e.dy, ease: e.ease, rock: e.rock}; });
    });
    sceneFx = []; sceneProj = [];
    preloadSounds([scene.L.type, scene.R.type].concat(partKeys(scene.L.type), partKeys(scene.R.type)));
    fresh.forEach(sideLoop);
    log('scene opens: ' + a.type + ' vs ' + d.type);
    // Driving in starts as the scene opens; with no drive-in, the first shot
    // waits only for the scene to finish sliding open.
    var opened = sleep(TIMING.slideMs);
    await driveIn(fresh);
    await opened;
    if (!scene) return;
    log('scene in place');
    d.hpf = Math.max(0, dHp - dmg);
    if (counter && opts.together) {
      // {together: true}: both sides fire at once (and may both go down)
      a.hpf = Math.max(0, aHp - counter.damage);
      await Promise.all([shoot(scene.L, scene.R, Math.ceil(d.hpf - 1e-9)), shoot(scene.R, scene.L, Math.ceil(a.hpf - 1e-9))]);
      counter = null;
    } else await shoot(scene.L, scene.R, Math.ceil(d.hpf - 1e-9));
    if (counter) {
      a.hpf = Math.max(0, aHp - counter.damage);
      if (scene.R.figs.some(function (f) { return !f.gone && !f.dying; })) {
        await sleep(200);
        await shoot(scene.R, scene.L, Math.ceil(a.hpf - 1e-9));
      }
    }
    await sleep(TIMING.holdMs);
    if (!scene) return;
    if (opts.hold && scene.L.figs.some(function (f) { return !f.gone && !f.dying; })) {
      // only the right side goes; the left waits for the next play
      var gone = scene.R;
      gone.closing = performance.now();
      if (gone.loop) gone.loop.stop(0, gone.loopFade > 0 ? gone.loopFade : TIMING.slideMs);
      await sleep(TIMING.slideMs);
      if (scene) { scene.held = true; sceneFx = []; sceneProj = []; }
      return;
    }
    scene.closing = performance.now();
    stopLoops(TIMING.slideMs);
    log('scene closes');
    await sleep(TIMING.slideMs);
    scene = null; sceneFx = []; sceneProj = [];
  }
  return {
    ready: ready, play: play, drawNumber: drawNumber,
    combo: combo, rebake: function (key) { L = o.layout(); return bakeCombo(key); }, comboFiles: comboFiles, comboParts: comboParts,
    rigFrames: function (key) { L = o.layout(); return rigFrames(key); }, partsNow: partsNow,
    partKeys: function (key) { L = o.layout(); return partKeys(key); },
    // draws the parts (behind: those behind the body) on g, translated to the unit's feet
    drawParts: function (g, key, anim, i, elMs, behind, fired) { L = o.layout(); drawParts(g, partDraws(key, anim, i, function () { return anim === 'attack' ? Math.max(0, elMs || 0) : -1; }, fired), behind); },
    playSound: playSound, loadSound: loadSound, playLoop: playLoop, stopSounds: stopSounds, holdLoop: holdLoop, fireLoopSpan: fireLoopSpan, fireRepeats: fireRepeats,
    materialOf: function (type) { L = o.layout(); return materialOf(type); },
    moveSoundTimes: function (type) { L = o.layout(); var e = enterOf(type), c = ucfg(type).moveSound; return e && c ? moveSoundTimes(type + '_def', e, c) : []; },
    preloadSounds: function (types) { L = o.layout(); return preloadSounds(types); },
    busy: function () { return !!scene; },
    stop: function () { if (scene) [scene.L, scene.R].forEach(function (s) { if (s.loop) s.loop.stop(0, 100); }); scene = null; sceneFx = []; sceneProj = []; },
    figsOf: function (type) { L = o.layout(); return figsOf(type); },
    setting: function (type, k) { L = o.layout(); return ucfg(type)[k]; },
    UNITS: UNITS, FX: FX, KIND: KIND, FIREDEF: FIREDEF, TYPES: TYPES, FXNAMES: FXNAMES,
    fireLayers: function (type, side) { L = o.layout(); return fireLayers({type: type, key: type + '_' + (side || 'def')}); },
    driveAt: driveAt, deathAt: deathAt, projPath: projPath,
    hitLayers: function (type) { L = o.layout(); return hitLayers(type); },
    deathLayers: function (type) { L = o.layout(); return deathLayers(type); },
    deathStyle: function (type) { L = o.layout(); return deathStyle(type); },
    moveLayers: function (type) { L = o.layout(); return moveLayers(type); },
    enterOf: function (type) { L = o.layout(); return enterOf(type); },
    SCENE: SCENE, ART: ART, sceneArt: sceneArt, drawBg: drawBg, paradeFigure: paradeFigure, paradeSpeed: paradeSpeed, paradeQuiet: paradeQuiet,
    loadSounds: function (u) { L = o.layout(); var c = ucfg(paradeSide(u).type).moveSound; return c && c.file ? loadSound(c.file) : Promise.resolve(); }
  };
};
