/* BL-061a: zuivere leerkern; random komt van de aanroeper. BL-063a: migrate woont nu in src/storage; registratie is additief. */
(function (root) {
    'use strict';
    // Uppercase worksheet letters refer to waters/rivers; lowercase to land/features.
    // This comparison must remain case-sensitive: a and A are different answers.
    function matchesCode(answer, expected) {
        return typeof answer === 'string' && answer.trim() === expected;
    }

    function shuffle(values, random) {
        const result = [...values];
        for (let i = result.length - 1; i > 0; i--) {
            const j = Math.floor(random() * (i + 1));
            [result[i], result[j]] = [result[j], result[i]];
        }
        return result;
    }

    function session(items, random) {
        return { deck: shuffle(items.map(item => item.id), random), lastId: null, turns: 0 };
    }

    function draw(state, items, mistakes, random) {
        if (!items.length) return null;
        const available = new Map(items.map(item => [item.id, item]));
        state.deck = state.deck.filter(id => available.has(id));
        if (!state.deck.length) state.deck = shuffle([...available.keys()], random);

        // A due mistake is reviewed between fresh cards, never twice in a row.
        const due = state.turns > 0 && state.turns % 5 === 0
            ? mistakes.filter(id => available.has(id) && id !== state.lastId)
            : [];
        let id;
        if (due.length) {
            id = due[Math.floor(random() * due.length)];
        } else {
            let index = state.deck.findIndex(candidate => candidate !== state.lastId);
            if (index === -1) index = 0; // a one-item group is allowed to repeat
            [id] = state.deck.splice(index, 1);
        }
        state.lastId = id;
        state.turns++;
        return available.get(id);
    }

    // Additief (BL-065): grading.js mag eerder of later laden zonder dat een van beide de ander wist.
    const core = root.TopoCore || (root.TopoCore = {});
    Object.assign(core.learning || (core.learning = {}), { shuffle, session, draw, matchesCode });
})(globalThis);
