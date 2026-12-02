/* Italiaanse reisstops (BL-061a). Alleen de lijst, in de volgorde van de referentie. */
(function (root) {
    'use strict';
    const core = root.TopoCore || (root.TopoCore = {});
    const lands = core.lands || (core.lands = {});
    lands.it = Object.assign(lands.it || {}, {
        STOPS: ['Rome', 'Florence', 'Bologna', 'Venetië', 'Milaan', 'Genua', 'Napels']
    });
})(globalThis);
