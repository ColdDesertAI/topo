/* BL-071: migratie met een geïnjecteerde store. BL-072: onderdeel van de kandidaatkern (candidateFiles), samen met lands-sync.js.
   Geen nieuwere browserfuncties (A1): een ontbrekende functie zou hier stil `failed` geven. */
(function (root) {
    'use strict';
    const core = root.TopoCore;
    const LANDS_KEY = 'topo-lands-v1';
    const SCHEMA = 1;
    const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
    function read(store) {
        try {
            const raw = store.getItem(LANDS_KEY);
            const value = raw === null ? {schema: SCHEMA, lands: {}} : JSON.parse(raw);
            return object(value) && value.schema === SCHEMA && object(value.lands)
                ? {ok: true, value} : {ok: false, reason: 'shape'};
        } catch { return {ok: false, reason: 'corrupt'}; }
    }
    function legacyEntry(store, keys, ctx) {
        const raw = [store.getItem(keys.progress), store.getItem(keys.exams)];
        if (raw.every(value => value === null)) return {ok: false, reason: 'empty'};
        const values = [];
        for (const value of raw) {
            if (value === null) { values.push(null); continue; }
            let parsed;
            try { parsed = JSON.parse(value); } catch { return {ok: false, reason: 'corrupt'}; }
            if (JSON.stringify(parsed) !== value) return {ok: false, reason: 'niet-canoniek'};
            values.push(parsed);
        }
        const [progress, exams] = values;
        if (raw[0] !== null && !core.storage.parseBackup({app: keys.backup.app, version: keys.backup.version, progress, profile: null}, {...ctx, keys, validProfile: () => true}).ok)
            return {ok: false, reason: 'progress'};
        if (raw[1] !== null && !core.storage.exams.valid(exams, ctx)) return {ok: false, reason: 'exams'};
        return {ok: true, entry: {progress, exams}};
    }
    function migrateLand(store, id, keys, ctx) {
        try {
            const previous = store.getItem(LANDS_KEY);
            const current = read(store);
            if (!current.ok) return {status: 'conflict', reason: current.reason};
            const legacy = legacyEntry(store, keys, ctx);
            if (!legacy.ok) return {status: legacy.reason === 'empty' ? 'empty' : 'invalid', reason: legacy.reason};
            const entry = legacy.entry;
            if (Object.prototype.hasOwnProperty.call(current.value.lands, id)) return {status: JSON.stringify(current.value.lands[id]) === JSON.stringify(entry) ? 'already' : 'conflict'};
            const next = JSON.stringify({...current.value, lands: {...current.value.lands, [id]: entry}});
            try {
                store.setItem(LANDS_KEY, next);
                if (store.getItem(LANDS_KEY) === next) return {status: 'migrated'};
            } catch {}
            try { if (previous === null) store.removeItem(LANDS_KEY); else store.setItem(LANDS_KEY, previous); } catch {}
            return {status: 'failed'};
        } catch { return {status: 'failed'}; }
    }
    function toLegacy(value, id, keys) {
        const entry = value.lands[id];
        return {[keys.progress]: entry.progress === null ? null : JSON.stringify(entry.progress),
            [keys.exams]: entry.exams === null ? null : JSON.stringify(entry.exams)};
    }
    core.storage.lands = {LANDS_KEY, SCHEMA, read, legacyEntry, migrateLand, toLegacy};
})(globalThis);
