/* BL-061a/b: dunne adapter naar de V2-globals; enige plek met Date.now/Math.random-defaults en de catalogusadapter. Verdwijnt in stap 5. */
(function (root) {
    'use strict';
    const { rewards: w, learning: l, route: r, lands } = root.TopoCore;
    const STOPS = lands.it.STOPS;
    const cat = lands.it, g = l.grading;
    root.TopoCore.v2 = {
        norm: g.norm, matches: g.matches,
        groups: () => JSON.parse(JSON.stringify(cat.GROUPS)),
        anchors: () => JSON.parse(JSON.stringify(cat.NAME_ANCHORS)),
        titles: () => Object.fromEntries(cat.CHAPTERS.map(h => [h.id, h.title])),
        chapters: () => cat.CHAPTERS.map(h => ({ id: h.id, title: h.title, itemIds: [...h.itemIds] }))
    };
    root.TopoLearning = {
        shuffle: (v, rnd = Math.random) => l.shuffle(v, rnd),
        session: (i, rnd = Math.random) => l.session(i, rnd),
        draw: (s, i, m = [], rnd = Math.random) => l.draw(s, i, m, rnd),
        migrate: l.migrate,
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
