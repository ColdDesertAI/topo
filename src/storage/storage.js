/* BL-063a: opslag achter één grens. Landloos en zuiver: I/O alleen via een geïnjecteerde `store`
   (getItem/setItem/removeItem, telkens als methode aangeroepen), sleutels via `keys`, tijd als argument.
   Na rewards.js en route.js laden; registreert TopoCore.storage. Sleutels en vormen zijn gelijk aan V2/V3. */
(function (root) {
    'use strict';
    const core = root.TopoCore || (root.TopoCore = {});
    const PIZZAS_PER_TRIP = core.rewards.PIZZAS_PER_TRIP;
    // Landloze sleutels (het profiel en de introstatus horen bij het kind, niet bij een land).
    const PROFILE_KEY = 'topo-nino-profile-v1';
    const INTRO_KEY = 'topo-nino-intro-v1';
    const MAX_EXAMS = 10;

    function migrate(previousV3, previousV2) {
        if (previousV3?.schema === 3) {
            return {
                schema: 3,
                good: safeInt(previousV3.good),
                pizzas: safeInt(previousV3.pizzas),
                slices: Math.min(7, safeInt(previousV3.slices)),
                trips: safeInt(previousV3.trips),
                mistakes: validMistakes(previousV3.mistakes)
            };
        }
        const old = previousV2 || {};
        const pizzas = safeInt(old.pizzas);
        // Preserve already earned pizzas; scale a partial five-answer meter to eight slices.
        const slices = Math.min(7, Math.floor((safeInt(old.pizzaSteps) % 5) * 8 / 5));
        return { schema: 3, good: safeInt(old.good), pizzas, slices,
            trips: Math.floor(pizzas / PIZZAS_PER_TRIP), mistakes: validMistakes(old.mistakes) };
    }

    function safeInt(value) {
        return Number.isSafeInteger(value) && value > 0 ? value : 0;
    }

    function validMistakes(values) {
        return Array.isArray(values) ? [...new Set(values.filter(value => typeof value === 'string'))] : [];
    }

    // Eén try: eerst v3, dan v2. Een parsefout laat staan wat al geparsed was.
    function load(store, keys) {
        let v3 = {}, v2 = {};
        try {
            v3 = JSON.parse(store.getItem(keys.progress) || '{}');
            v2 = JSON.parse(store.getItem(keys.legacy) || '{}');
        } catch {}
        return { v3, v2 };
    }

    // Twee sleutelvolgordes, allebei behouden: de opgeslagen string (record) en de reservekopie (snapshot).
    function record(state) {
        return { schema: 3, mistakes: state.mistakes, good: state.good, pizzas: state.pizzas, slices: state.slices, trips: state.trips, route: state.route, daily: state.daily };
    }

    function snapshot(state) {
        return { schema: 3, good: state.good, pizzas: state.pizzas, slices: state.slices, trips: state.trips, mistakes: state.mistakes, route: state.route, daily: state.daily };
    }

    function persist(store, keys, state) {
        try { store.setItem(keys.progress, JSON.stringify(record(state))); return true; } catch { return false; }
    }

    function restoreDaily(raw, today) {
        return { date: typeof raw?.date === 'string' ? raw.date : today, correct: Number.isSafeInteger(raw?.correct) && raw.correct >= 0 ? raw.correct : 0 };
    }

    function envelope(backup, savedAt, progress, profile) {
        return { app: backup.app, version: backup.version, savedAt, progress, profile };
    }

    // ctx: { keys, validProfile, byId, chapters, today, now }. Dezelfde controles in dezelfde volgorde als de V2-import.
    function parseBackup(data, ctx) {
        const keys = ctx.keys;
        if (data === null || data === undefined) return { ok: false };
        const raw = data.progress;
        if (!ctx.validProfile(data.profile === undefined ? null : data.profile)) return { ok: false };
        if (data.app !== keys.backup.app || data.version !== keys.backup.version || !raw || raw.schema !== 3
            || !['good', 'pizzas', 'slices', 'trips'].every(k => Number.isSafeInteger(raw[k]) && raw[k] >= 0)
            || raw.slices > 7 || raw.trips !== Math.floor(raw.pizzas / 3) || !Array.isArray(raw.mistakes)
            || !core.route.validBackup(raw.route, ctx.chapters)) return { ok: false };
        const restored = migrate(raw, {});
        restored.mistakes = restored.mistakes.filter(id => ctx.byId[id]);
        restored.route = core.route.restore(raw.route, ctx.chapters, ctx.now);
        restored.daily = restoreDaily(raw.daily, ctx.today);
        return { ok: true, restored };
    }

    // Atomair: eerst het profiel, dan de voortgang. Faalt de voortgang, dan gaat het oude profiel terug.
    function commit(store, keys, progress, profile) {
        const old = store.getItem(PROFILE_KEY);
        if (profile === null) store.removeItem(PROFILE_KEY); else store.setItem(PROFILE_KEY, JSON.stringify(profile));
        try { store.setItem(keys.progress, progress); } catch (error) {
            try { if (old === null) store.removeItem(PROFILE_KEY); else store.setItem(PROFILE_KEY, old); } catch {}
            throw error;
        }
    }

    // Toetsuitslagen (schema 1): { schema: 1, results: [nieuwste eerst, max. 10] }. ctx: { byId, chapterIds }.
    function validItem(x, ctx) {
        return x && ctx.byId[x.id] && ['point', 'write'].includes(x.mode) && typeof x.ok === 'boolean' && (x.given == null || typeof x.given === 'string' && x.given.length <= 80);
    }
    function validResult(r, ctx) {
        return r && typeof r.at === 'string' && !isNaN(Date.parse(r.at)) && Array.isArray(r.chapters) && r.chapters.length > 0 && r.chapters.every(id => ctx.chapterIds.includes(id))
            && ['point', 'write', 'both'].includes(r.form) && [0, 10, 20].includes(r.length) && Number.isSafeInteger(r.total) && r.total > 0 && Number.isSafeInteger(r.correct) && r.correct >= 0 && r.correct <= r.total
            && Array.isArray(r.items) && r.items.length === r.total && r.items.every(x => validItem(x, ctx)) && r.items.filter(x => x.ok).length === r.correct;
    }
    const exams = {
        valid(d, ctx) { return d && d.schema === 1 && Array.isArray(d.results) && d.results.length <= MAX_EXAMS && d.results.every(r => validResult(r, ctx)); },
        load(store, key, ctx) {
            try { const d = JSON.parse(store.getItem(key) || 'null'); return exams.valid(d, ctx) ? d.results : []; } catch { return []; }
        },
        save(store, key, results) {
            try { store.setItem(key, JSON.stringify({ schema: 1, results: results.slice(0, MAX_EXAMS) })); return true; } catch { return false; }
        }
    };

    core.storage = { PROFILE_KEY, INTRO_KEY, migrate, load, record, snapshot, persist, restoreDaily, envelope, parseBackup, commit, exams };
})(globalThis);
