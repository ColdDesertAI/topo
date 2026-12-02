/* Zuivere leerkern (BL-061a): kaartenstapel, fouten en migratie. Random komt van de aanroeper.
   Vereist src/rewards/rewards.js eerder in de laadvolgorde. Registreert zich op globalThis.TopoCore.learning. */
(function (root) {
    'use strict';
    const PIZZAS_PER_TRIP = root.TopoCore.rewards.PIZZAS_PER_TRIP;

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

    // Muteert `state`, net als de referentie. `mistakes` en `random` zijn verplicht.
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

    // stap 3: naar src/storage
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

    const core = root.TopoCore || (root.TopoCore = {});
    core.learning = { shuffle, session, draw, migrate, matchesCode };
})(globalThis);
