/* BL-072: oude sleutels en topo-lands-v1 gelijk houden; de oude sleutel wint, lands.it volgt. Landloos; gooit nooit. */
(function (root) {
  'use strict';
  const L = root.TopoCore.storage.lands, PREVIOUS_KEY = 'topo-lands-v1-vorige';
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  const obj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const parse = r => { try { return JSON.parse(r); } catch {} };
  const ok = (keys, ctx, p, e) => L.legacyEntry({getItem: k => k === keys.progress ? p : k === keys.exams ? e : null}, keys, ctx).ok;
  // Oud: A afwezig, G geldig, R leesbaar, X onleesbaar. Deel van lands.it: N leeg, G geldig, X ongeldig.
  const oldP = (keys, ctx, raw) => raw === null ? 'A' : ok(keys, ctx, raw, null) ? 'G' : obj(parse(raw)) && parse(raw).schema === 3 ? 'R' : 'X';
  const oldE = (keys, ctx, raw) => raw === null ? 'A' : ok(keys, ctx, null, raw) ? 'G' : 'X';
  const merge = (cur, id, entry) => JSON.stringify({...cur.value, lands: {...cur.value.lands, [id]: entry}});
  const NONE = {s: 'N', raw: null}, BAD = {s: 'X', raw: null};
  const part = (keys, ctx, e, v) => {
    if (v === undefined || v === null) return NONE;
    const raw = JSON.stringify(v);
    return {s: (e ? ok(keys, ctx, null, raw) : ok(keys, ctx, raw, null)) ? 'G' : 'X', raw};
  };
  // Schrijft met teruglees-controle (fout: oude waarde terug). Levert [oude waarde] of null.
  function write(store, key, value) {
    const before = store.getItem(key), set = v => v === null ? store.removeItem(key) : store.setItem(key, v);
    if (before === value) return null;
    try { set(value); if (store.getItem(key) !== value) throw new Error('readback'); } catch (error) { try { set(before); } catch {} throw error; }
    return [before];
  }
  function keepPrevious(store, put, overstap, corrupt) {
    if (overstap === null && !Object.keys(corrupt).length) return;
    const raw = store.getItem(PREVIOUS_KEY), v = parse(raw);
    const base = obj(v) && v.schema === 1 && obj(v.corrupt) && (v.overstap === null || typeof v.overstap === 'string') ? v : {overstap: null, corrupt: {}};
    const text = JSON.stringify({schema: 1, overstap: overstap === null ? base.overstap : overstap, corrupt: {...corrupt, ...base.corrupt}});
    if (text !== raw) put(PREVIOUS_KEY, text, true);
  }

  function reconcile(store, id, keys, ctx) {
    const done = [];
    let winner = null;
    const put = (key, value, keep) => { const r = write(store, key, value); if (r && !keep) done.push([key, r[0]]); };
    try {
      const rawP = store.getItem(keys.progress), p = oldP(keys, ctx, rawP);
      if (p === 'G') winner = parse(rawP);
      const rawE = store.getItem(keys.exams), e = oldE(keys, ctx, rawE);
      const cur = L.read(store);
      if (!cur.ok) return {status: 'lands-onleesbaar', progress: null};
      if (p === 'R') return {status: 'leesbaar', progress: null};
      const entry = has(cur.value.lands, id) ? cur.value.lands[id] : undefined, o = obj(entry);
      const lp = entry === undefined ? NONE : o ? part(keys, ctx, 0, entry.progress) : BAD, le = entry === undefined ? NONE : o ? part(keys, ctx, 1, entry.exams) : BAD;
      const lbad = lp.s === 'X' || le.s === 'X', bad = p === 'X' || e === 'X';
      let st;
      if (bad) st = (p !== 'G' && lp.s === 'G') || ((p !== 'X' && e === 'X' || p === 'X' && e === 'A') && le.s === 'G') ? 'hersteld' : 'onleesbaar';
      else if (p === 'A' && e === 'A') st = entry === undefined || (lp.s === 'N' && le.s === 'N') ? 'empty' : lp.s === 'G' || le.s === 'G' ? 'hersteld' : 'onleesbaar';
      else if (entry === undefined) st = 'migrated';
      else if (p === 'A' && lp.s === 'G') st = 'hersteld';
      else st = !lbad && lp.raw === rawP && le.raw === rawE ? 'already' : 'overstap';
      const pt = p === 'G' ? rawP : st === 'hersteld' && lp.s === 'G' ? lp.raw : null, et = e === 'G' ? rawE : st === 'hersteld' && le.s === 'G' ? le.raw : null;
      if (st === 'empty') return {status: st, progress: null};
      if (st === 'migrated') {
        const raw = store.getItem(L.LANDS_KEY);
        if (raw !== null) keepPrevious(store, put, raw, {});
        if (L.migrateLand(store, id, keys, ctx).status !== 'migrated') return {status: 'failed', progress: winner};
      } else if (st !== 'already') {
        if (st !== 'onleesbaar') winner = pt === null ? null : parse(pt);
        const corrupt = {}, raw = store.getItem(L.LANDS_KEY);
        if (p === 'X') corrupt[keys.progress] = rawP;
        if (e === 'X') corrupt[keys.exams] = rawE;
        let next = null;
        if (st !== 'onleesbaar') {
          next = merge(cur, id, {...(o ? entry : {}), progress: pt === null ? null : parse(pt), exams: et === null ? null : parse(et)});
          if (next === raw) next = null;
        }
        keepPrevious(store, put, next !== null || (st === 'onleesbaar' && lbad) ? raw : null, corrupt);
        if (st === 'hersteld') { put(keys.progress, pt); put(keys.exams, et); }
        if (next !== null) put(L.LANDS_KEY, next);
        if (st === 'onleesbaar') return {status: st, progress: null};
      }
      const back = L.read(store);
      if (!back.ok) throw new Error('readback');
      const saved = has(back.value.lands, id) && obj(back.value.lands[id]) ? back.value.lands[id].progress : null;
      return {status: st, progress: saved === undefined ? null : saved};
    } catch {
      for (let n = done.length - 1; n >= 0; n--) { try { done[n][1] === null ? store.removeItem(done[n][0]) : store.setItem(done[n][0], done[n][1]); } catch {} }
      return {status: 'failed', progress: winner};
    }
  }

  function mirror(store, id, keys) {
    try {
      const cur = L.read(store), progress = parse(store.getItem(keys.progress)), rawE = store.getItem(keys.exams);
      if (!cur.ok || !obj(progress) || progress.schema !== 3) return false;
      const entry = has(cur.value.lands, id) && obj(cur.value.lands[id]) ? cur.value.lands[id] : {}, exams = rawE === null ? null : parse(rawE);
      write(store, L.LANDS_KEY, merge(cur, id, {...entry, progress, exams: exams === undefined ? (has(entry, 'exams') ? entry.exams : null) : exams}));
      return true;
    } catch { return false; }
  }

  root.TopoCore.storage.landsSync = {PREVIOUS_KEY, reconcile, mirror};
})(globalThis);
