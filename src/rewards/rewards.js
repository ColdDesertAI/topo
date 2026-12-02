/* Zuivere beloningskern (BL-061a): pizzapunten en ritten. De kern kent geen stopnamen:
   de stoplijst komt van de aanroeper. Registreert zich op globalThis.TopoCore.rewards. */
(function (root) {
    'use strict';
    const SLICES_PER_PIZZA = 8;
    const PIZZAS_PER_TRIP = 3;

    function journey(stops, tripNumber) {
        const from = stops[(tripNumber - 1) % stops.length];
        const to = stops[tripNumber % stops.length];
        return { from, to };
    }

    // Muteert `progress`, net als de referentie.
    function award(progress, stops) {
        progress.good++;
        progress.slices++;
        let pizza = false;
        let trip = false;
        if (progress.slices === SLICES_PER_PIZZA) {
            progress.slices = 0;
            progress.pizzas++;
            pizza = true;
            if (progress.pizzas % PIZZAS_PER_TRIP === 0) {
                progress.trips++;
                trip = true;
            }
        }
        return { pizza, trip, ...journey(stops, trip ? progress.trips : progress.trips + 1) };
    }

    const core = root.TopoCore || (root.TopoCore = {});
    core.rewards = { award, journey, SLICES_PER_PIZZA, PIZZAS_PER_TRIP };
})(globalThis);
