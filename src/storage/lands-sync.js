/* BL-072: de oude sleutels en `topo-lands-v1` gelijk houden. Landloos en zuiver: I/O alleen via een geïnjecteerde `store`
   (getItem/setItem/removeItem), sleutels via `keys`, controles via `ctx`. Na lands.js laden; registreert TopoCore.storage.landsSync.
   Regel: de oude sleutel wint bij verschil (de release schrijft alleen die), `topo-lands-v1` volgt. Schrijfvolgorde in de app:
   eerst de oude sleutel, dan de spiegel. Wat vervangen of onleesbaar is gaat eerst naar PREVIOUS_KEY. Geen enkele functie gooit. */
(function (root) {
    'use strict';
    const lands = root.TopoCore.storage.lands;
    const PREVIOUS_KEY = 'topo-lands-v1-vorige';
    const has = (value, key) => Object.prototype.hasOwnProperty.call(value, key);
    const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    const parse = raw => { try { return JSON.parse(raw); } catch { return undefined; } };
    const view = (keys, progress, exams) => ({getItem: key => key === keys.progress ? progress : key === keys.exams ? exams : null});
    const valid = (keys, ctx, progress, exams) => lands.legacyEntry(view(keys, progress, exams), keys, ctx).ok;
    const LEEG = {state: 'leeg', raw: null}, FOUT = {state: 'ongeldig', raw: null};

    // Toestand van de oude voortgang: afwezig, geldig, leesbaar (de release laadt hem ook) of onleesbaar.
    function oldProgress(keys, ctx, raw) {
        if (raw === null) return 'afwezig';
        if (valid(keys, ctx, raw, null)) return 'geldig';
        const value = parse(raw);
        return object(value) && value.schema === 3 ? 'leesbaar' : 'onleesbaar';
    }
    function oldExams(keys, ctx, raw) {
        return raw === null ? 'afwezig' : valid(keys, ctx, null, raw) ? 'geldig' : 'onleesbaar';
    }
    // Een deel van het land-entry: leeg (null of ontbreekt), geldig of ongeldig, met de canonieke string.
    function landsPart(keys, ctx, name, value) {
        if (value === undefined || value === null) return LEEG;
        const raw = JSON.stringify(value);
        return {state: (name === 'progress' ? valid(keys, ctx, raw, null) : valid(keys, ctx, null, raw)) ? 'geldig' : 'ongeldig', raw};
    }

    // Schrijver met teruglees-controle en terugdraaien. `keep`: de bewaarsleutel blijft staan als een latere stap faalt.
    function writer(store) {
        const done = [];
        return {
            put(key, value, keep) {
                const before = store.getItem(key);
                if (before === value) return;
                try {
                    if (value === null) store.removeItem(key); else store.setItem(key, value);
                    if (store.getItem(key) !== value) throw new Error('readback');
                } catch (error) {
                    try { if (before === null) store.removeItem(key); else store.setItem(key, before); } catch {}
                    throw error;
                }
                if (!keep) done.push([key, before]);
            },
            undo() {
                for (let n = done.length - 1; n >= 0; n--) {
                    try { if (done[n][1] === null) store.removeItem(done[n][0]); else store.setItem(done[n][0], done[n][1]); } catch {}
                }
            }
        };
    }

    // Bewaarsleutel: {schema:1, overstap:<string|null>, corrupt:{<oude sleutel>:<eerste onleesbare string>}}.
    function keepPrevious(store, put, overstap, corrupt) {
        const raw = store.getItem(PREVIOUS_KEY), value = raw === null ? undefined : parse(raw);
        const base = object(value) && value.schema === 1 && object(value.corrupt) && (value.overstap === null || typeof value.overstap === 'string')
            ? value : {schema: 1, overstap: null, corrupt: {}};
        const next = {schema: 1, overstap: base.overstap, corrupt: {...base.corrupt}};
        let changed = false;
        if (overstap !== null && next.overstap !== overstap) { next.overstap = overstap; changed = true; }
        for (const key of Object.keys(corrupt)) if (!has(next.corrupt, key)) { next.corrupt[key] = corrupt[key]; changed = true; }
        if (changed) put(PREVIOUS_KEY, JSON.stringify(next), true);
    }

    // Leest de oude sleutels en `lands.<id>`, beslist volgens de situatietabel en voert uit. Levert {status, progress}.
    function reconcile(store, id, keys, ctx) {
        const w = writer(store);
        let winner = null;
        try {
            const rawP = store.getItem(keys.progress), rawE = store.getItem(keys.exams);
            const p = oldProgress(keys, ctx, rawP), e = oldExams(keys, ctx, rawE);
            if (p === 'geldig') winner = parse(rawP);
            const current = lands.read(store);
            if (!current.ok) return {status: 'lands-onleesbaar', progress: null};
            if (p === 'leesbaar') return {status: 'leesbaar', progress: null};
            const entry = has(current.value.lands, id) ? current.value.lands[id] : undefined;
            const lp = entry === undefined ? LEEG : object(entry) ? landsPart(keys, ctx, 'progress', entry.progress) : FOUT;
            const le = entry === undefined ? LEEG : object(entry) ? landsPart(keys, ctx, 'exams', entry.exams) : FOUT;
            const oldHas = p === 'geldig' || e === 'geldig', oldBad = p === 'onleesbaar' || e === 'onleesbaar';
            const landsBad = lp.state === 'ongeldig' || le.state === 'ongeldig';
            const same = !landsBad && lp.raw === rawP && le.raw === rawE;
            const herstel = () => ({status: 'hersteld', pt: p === 'geldig' ? rawP : lp.state === 'geldig' ? lp.raw : null,
                et: e === 'geldig' ? rawE : le.state === 'geldig' ? le.raw : null});
            let plan;
            if (!oldBad && !oldHas) {
                if (entry === undefined || (lp.state === 'leeg' && le.state === 'leeg')) plan = {status: 'empty'};
                else if (lp.state === 'geldig' || le.state === 'geldig') plan = herstel();
                else plan = {status: 'onleesbaar'};
            } else if (!oldBad) {
                if (entry === undefined) plan = {status: 'migrated'};
                else if (p === 'afwezig' && lp.state === 'geldig') plan = herstel();
                else if (same) plan = {status: 'already'};
                else plan = {status: 'overstap', pt: p === 'geldig' ? rawP : null, et: e === 'geldig' ? rawE : null};
            } else if ((p === 'afwezig' || p === 'onleesbaar') && lp.state === 'geldig') plan = herstel();
            else if (p !== 'onleesbaar' && e === 'onleesbaar' && le.state === 'geldig') plan = herstel();
            else plan = {status: 'onleesbaar'};

            if (plan.status === 'empty') return {status: 'empty', progress: null};
            if (plan.status === 'migrated') {
                const rawLands = store.getItem(lands.LANDS_KEY);
                if (rawLands !== null) keepPrevious(store, w.put, rawLands, {});
                if (lands.migrateLand(store, id, keys, ctx).status !== 'migrated') return {status: 'failed', progress: winner};
            } else if (plan.status === 'onleesbaar' || plan.status === 'hersteld' || plan.status === 'overstap') {
                if (plan.status !== 'onleesbaar') winner = plan.pt === null ? null : parse(plan.pt);
                const corrupt = {};
                if (p === 'onleesbaar') corrupt[keys.progress] = rawP;
                if (e === 'onleesbaar') corrupt[keys.exams] = rawE;
                let overstap = null, next = null;
                if (plan.status === 'onleesbaar') {
                    if (landsBad) overstap = store.getItem(lands.LANDS_KEY);
                } else {
                    const record = {...(object(entry) ? entry : {}), progress: plan.pt === null ? null : parse(plan.pt), exams: plan.et === null ? null : parse(plan.et)};
                    next = JSON.stringify({...current.value, lands: {...current.value.lands, [id]: record}});
                    const rawLands = store.getItem(lands.LANDS_KEY);
                    if (next === rawLands) next = null; else overstap = rawLands;
                }
                keepPrevious(store, w.put, overstap, corrupt);
                if (plan.status === 'hersteld') { w.put(keys.progress, plan.pt); w.put(keys.exams, plan.et); }
                if (next !== null) w.put(lands.LANDS_KEY, next);
                if (plan.status === 'onleesbaar') return {status: 'onleesbaar', progress: null};
            }
            const back = lands.read(store);
            if (!back.ok) throw new Error('readback');
            const saved = has(back.value.lands, id) && object(back.value.lands[id]) ? back.value.lands[id].progress : null;
            return {status: plan.status, progress: saved === undefined ? null : saved};
        } catch {
            w.undo();
            return {status: 'failed', progress: winner};
        }
    }

    // Zet de oude sleutels na een geslaagde schrijfactie in `lands.<id>`. Niets bij een onleesbare `topo-lands-v1` of een voortgang zonder schema 3.
    function mirror(store, id, keys) {
        try {
            const current = lands.read(store);
            if (!current.ok) return false;
            const rawP = store.getItem(keys.progress), rawE = store.getItem(keys.exams);
            const progress = rawP === null ? undefined : parse(rawP);
            if (!object(progress) || progress.schema !== 3) return false;
            const entry = has(current.value.lands, id) && object(current.value.lands[id]) ? current.value.lands[id] : {};
            let exams = null;
            if (rawE !== null) { const value = parse(rawE); exams = value === undefined ? (has(entry, 'exams') ? entry.exams : null) : value; }
            const next = JSON.stringify({...current.value, lands: {...current.value.lands, [id]: {...entry, progress, exams}}});
            const before = store.getItem(lands.LANDS_KEY);
            if (next === before) return true;
            try {
                store.setItem(lands.LANDS_KEY, next);
                if (store.getItem(lands.LANDS_KEY) === next) return true;
            } catch {}
            try { if (before === null) store.removeItem(lands.LANDS_KEY); else store.setItem(lands.LANDS_KEY, before); } catch {}
            return false;
        } catch { return false; }
    }

    root.TopoCore.storage.landsSync = {PREVIOUS_KEY, reconcile, mirror};
})(globalThis);
