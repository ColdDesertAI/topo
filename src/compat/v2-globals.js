/* BL-061a/b: dunne adapter naar de V2-globals; enige plek met Date.now/Math.random-defaults en de catalogusadapter.
   BL-063a: ook de enige plek in src/ (buiten src/lands/fr) met de browseropslag: bindt per aanroep (lui) de store en de landsleutels. Verdwijnt in stap 5. */
(function (root) {
    'use strict';
    const { rewards: w, learning: l, route: r, lands } = root.TopoCore;
    const sync = root.TopoCore.storage.landsSync;
    // BL-080: een artefact bevat precies één land; het land is de enige sleutel in TopoCore.lands (geen vaste 'it').
    const ids = Object.keys(lands);
    if (ids.length !== 1) throw new Error('TopoCore.lands moet precies één land bevatten, gevonden: ' + (ids.join(', ') || 'geen'));
    const LAND = ids[0], cat = lands[LAND], STOPS = cat.STOPS;
    const g = l.grading, st = root.TopoCore.storage;
    // Lui: de opslag wordt pas bij gebruik opgevraagd (ook een weigerende opslag valt dan binnen de try van de aanroeper).
    const store = {
        getItem: k => root.localStorage.getItem(k),
        setItem: (k, v) => root.localStorage.setItem(k, v),
        removeItem: k => root.localStorage.removeItem(k)
    };
    const keys = () => cat.STORAGE;
    // BL-072: reconcile bij opstart, mirror na elke schrijfactie.
    const chapters = () => cat.CHAPTERS.map(h => ({ id: h.id, title: h.title, itemIds: [...h.itemIds] }));
    const mirrored = ok => { if (ok) sync.mirror(store, LAND, keys()); return ok; };
    const load = ctx => {
        const list = chapters(), s = ctx && sync.reconcile(store, LAND, keys(), { ...ctx, chapters: list, chapterIds: list.map(h => h.id), now: Date.now() });
        const loaded = st.load(store, keys());
        return s && s.progress ? { v3: s.progress, v2: loaded.v2 } : loaded;
    };
    root.TopoCore.v2 = {
        storage: {
            load,
            persist: state => mirrored(st.persist(store, keys(), state)),
            snapshot: state => st.snapshot(state),
            envelope: (savedAt, progress, profile) => st.envelope(keys().backup, savedAt, progress, profile),
            parseBackup: (data, ctx) => st.parseBackup(data, { ...ctx, keys: keys(), now: ctx.now === undefined ? Date.now() : ctx.now }),
            commit: (progress, profile) => { st.commit(store, keys(), progress, profile); mirrored(true); },
            restoreDaily: (raw, today) => st.restoreDaily(raw, today),
            exams: {
                valid: (d, ctx) => st.exams.valid(d, ctx),
                load: ctx => st.exams.load(store, keys().exams, ctx),
                save: results => mirrored(st.exams.save(store, keys().exams, results))
            }
        },
        norm: g.norm, matches: g.matches,
        groups: () => JSON.parse(JSON.stringify(cat.GROUPS)),
        anchors: () => JSON.parse(JSON.stringify(cat.NAME_ANCHORS)),
        titles: () => Object.fromEntries(cat.CHAPTERS.map(h => [h.id, h.title])),
        chapters
    };
    root.TopoLearning = {
        shuffle: (v, rnd = Math.random) => l.shuffle(v, rnd),
        session: (i, rnd = Math.random) => l.session(i, rnd),
        draw: (s, i, m = [], rnd = Math.random) => l.draw(s, i, m, rnd),
        migrate: st.migrate,
        award: p => w.award(p, STOPS),
        journey: n => w.journey(STOPS, n),
        matchesCode: l.matchesCode,
        SLICES_PER_PIZZA: w.SLICES_PER_PIZZA, PIZZAS_PER_TRIP: w.PIZZAS_PER_TRIP, STOPS
    };
    root.TopoRoute = {
        resolveChapter: r.resolveChapter, skill: r.skill,
        track: (d, i, m, ok, now = Date.now()) => r.track(d, i, m, ok, now),
        smartDeck: (d, c, now = Date.now()) => r.smartDeck(d, c, now),
        DAY: r.DAY, STAGES: r.STAGES, fresh: r.fresh, validBackup: r.validBackup,
        restore: (raw, c, now = Date.now()) => r.restore(raw, c, now),
        record: r.record, unlocked: r.unlocked,
        start: (d, c, id, kind, now = Date.now(), rnd = Math.random) => r.start(d, c, id, kind, now, rnd),
        current: r.current,
        answer: (d, c, ok, now = Date.now(), rnd = Math.random) => r.answer(d, c, ok, now, rnd),
        advance: (d, c, now = Date.now()) => r.advance(d, c, now),
        due: (d, c, now = Date.now()) => r.due(d, c, now)
    };
})(globalThis);
