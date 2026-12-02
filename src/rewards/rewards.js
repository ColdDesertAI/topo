/* BL-061a: zuivere beloningskern; de stoplijst komt van de aanroeper. */
(function (root) {
    'use strict';
    const SLICES_PER_PIZZA = 8;
    const PIZZAS_PER_TRIP = 3;

    function journey(stops, tripNumber) {
        return { from: stops[(tripNumber - 1) % stops.length], to: stops[tripNumber % stops.length] };
    }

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

    (root.TopoCore || (root.TopoCore = {})).rewards = { award, journey, SLICES_PER_PIZZA, PIZZAS_PER_TRIP };
})(globalThis);
