/* Runs inside warcalc.html, in a sealed frame (no storage, no access to the
   page around it), and answers the battle player's questions with warcalc's
   own functions, so a battle plays out exactly as CurioCalc's Battle tab
   fights it. The player sends {bp: "run", id, text} and gets back
   {bp: "result", id, ok, battle | error}. */
(function () {
  /* a battle from what was pasted or loaded: a battle code, a preset string,
     or a CurioCalc battle export (.json) */
  function battleFrom(text) {
    var t = String(text || "").trim();
    if (!t) throw new Error("Paste a battle code first.");
    if (t[0] === "{") {
      var j = JSON.parse(t), all = j && j.battlePresets;
      var first = all && Object.keys(all)[0];
      if (!first) throw new Error("That file has no battle in it.");
      return all[first];
    }
    if (t[0] === "@") {
      var p = parsePresetString(t);
      if (!p || p.error) throw new Error(p && p.error || "That preset string can't be read.");
      var n = Object.keys(p.battles)[0];
      if (!n) throw new Error("That preset string has armies but no battle.");
      return p.battles[n];
    }
    var b = decodeBattle(t.replace(/\s+/g, ""));
    if (!b) throw new Error("That isn't a battle code warcalc can read (it starts with +).");
    return b;
  }
  function unitOut(u) {
    return {side: u.attack_mission ? "attacker" : "defender", fid: u.fid || "", nick: u.nick || "",
      type: u.origType, weapon: u.weapon, armor: u.armor, weaponName: label(u.weapon), armorName: label(u.armor),
      weaponImg: gearImgSrc(u.weapon, true), armorImg: gearImgSrc(u.armor, true),
      pic: spritePath(u.origType, u.weapon, u.armor),   // warcalc's own picture of the stack
      size: u.size, lost: u.lost || 0, remaining: u.remaining};
  }
  /* what a side lost over the whole battle, deathCosts summed tick by tick */
  function lossesOf(results, isAtk) {
    var items = {}, out = {troops: 0, hire: 0, gear: 0, res: {}};
    results.forEach(function (r) {
      var d = deathCosts(r.units, isAtk);
      out.troops += d.troops; out.hire += d.hire; out.gear += d.gear; addRes(out.res, d.res);
      d.items.forEach(function (it) {
        // a named stack keeps its own line (and its name)
        var k = [it.u.type, it.u.weapon, it.u.armor, it.u.nick || ""].join("|");
        var row = items[k] || (items[k] = {type: it.u.type, weapon: it.u.weapon, armor: it.u.armor, nick: it.u.nick || "",
          weaponName: label(it.u.weapon), armorName: label(it.u.armor),
          weaponImg: gearImgSrc(it.u.weapon, true), armorImg: gearImgSrc(it.u.armor, true), n: 0});
        row.n += it.n;
      });
    });
    var raw = toRaw(out.res);
    out.rawRes = raw.res; out.craftBits = raw.craftBits;
    out.bits = out.hire + out.gear + out.craftBits;   // "Total burned", as the Battle tab adds it
    out.items = Object.keys(items).map(function (k) { return items[k]; }).sort(function (a, b) { return b.n - a.n; });
    return out;
  }
  /* each side's whole force as it entered the battle (every stack at its
     starting size, reinforcements included), priced as if all of it were lost */
  function forceOf(results, isAtk) {
    var seen = {}, units = {};
    results.forEach(function (r) {
      Object.keys(r.units).forEach(function (id) {
        var u = r.units[id], k = u.fid || id;
        if (seen[k]) return;
        seen[k] = 1; units[k] = Object.assign({}, u, {lost: u.size});
      });
    });
    return lossesOf([{units: units}], isAtk);
  }
  function run(text) {
    var b = battleFrom(text);
    var prog = progOf(b), orders = ordAny(prog);
    var atkAll = withFids(b.attacker || [], "attacker"), defAll = withFids(b.defender || [], "defender");
    if (!atkAll.some(function (u) { return !waitOf(u); }) || !defAll.some(function (u) { return !waitOf(u); }))
      throw new Error("Both sides need units on the field at the start.");
    var ob = ordBattle(atkAll, defAll, b.bonus || "Yes", orders ? prog : null, null);
    var results = [ob.r1].concat(ob.run.ticks.map(function (k) { return k.res; }));
    return {
      bonus: b.bonus || "Yes", stop: ob.run.stop, error: ob.run.error || "",
      ticks: results.map(function (r, i) {
        var units = {};
        Object.keys(r.units).forEach(function (id) { units[id] = unitOut(r.units[id]); });
        return {tick: i + 1, units: units, log: r.log};
      }),
      losses: {attacker: lossesOf(results, true), defender: lossesOf(results, false)},
      forces: {attacker: forceOf(results, true), defender: forceOf(results, false)},
      resources: RES_ORDER.map(function (k) { return {key: k, name: RESOURCES[k].name, img: RESOURCES[k].icon}; })
    };
  }
  window.addEventListener("message", function (e) {
    var m = e.data;
    if (!m || m.bp !== "run") return;
    var reply;
    try { reply = {ok: true, battle: run(m.text)}; }
    catch (err) { reply = {ok: false, error: String(err && err.message || err)}; }
    parent.postMessage(Object.assign({bp: "result", id: m.id}, reply), "*");
  });
  parent.postMessage({bp: "ready"}, "*");
})();
