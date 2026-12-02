/* Dunne adapter (BL-061a): bouwt de V2-globals TopoLearning en TopoRoute met dezelfde sleutels,
   constanten, signaturen en resultaatvormen uit de zuivere kern en src/lands/it/reis.js.
   Alleen hier staan de standaardwaarden voor klok en random. Deze adapter verdwijnt in stap 5. */
(function (root) {
    'use strict';
    const core = root.TopoCore;
    const { rewards, learning, route } = core;
    const STOPS = core.lands.it.STOPS;

    root.TopoLearning = {
        shuffle: (values, random = Math.random) => learning.shuffle(values, random),
        session: (items, random = Math.random) => learning.session(items, random),
        draw: (state, items, mistakes = [], random = Math.random) => learning.draw(state, items, mistakes, random),
        migrate: learning.migrate,
        award: progress => rewards.award(progress, STOPS),
        journey: tripNumber => rewards.journey(STOPS, tripNumber),
        matchesCode: learning.matchesCode,
        SLICES_PER_PIZZA: rewards.SLICES_PER_PIZZA,
        PIZZAS_PER_TRIP: rewards.PIZZAS_PER_TRIP,
        STOPS
    };

    root.TopoRoute = {
        resolveChapter: route.resolveChapter,
        skill: route.skill,
        track: (data, id, mode, ok, now = Date.now()) => route.track(data, id, mode, ok, now),
        smartDeck: (data, chapters, now = Date.now()) => route.smartDeck(data, chapters, now),
        DAY: route.DAY,
        STAGES: route.STAGES,
        fresh: route.fresh,
        validBackup: route.validBackup,
        restore: (raw, chapters, now = Date.now()) => route.restore(raw, chapters, now),
        record: route.record,
        unlocked: route.unlocked,
        start: (data, chapters, chapterId, kind, now = Date.now(), random = Math.random) => route.start(data, chapters, chapterId, kind, now, random),
        current: route.current,
        answer: (data, chapters, ok, now = Date.now(), random = Math.random) => route.answer(data, chapters, ok, now, random),
        advance: (data, chapters, now = Date.now()) => route.advance(data, chapters, now),
        due: (data, chapters, now = Date.now()) => route.due(data, chapters, now)
    };
})(globalThis);
