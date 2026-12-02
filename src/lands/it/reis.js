/* BL-061a: Italiaanse reisstops. */
(function (root) {
    'use strict';
    const lands = (root.TopoCore || (root.TopoCore = {})).lands = root.TopoCore.lands || {};
    lands.it = { STOPS: ['Rome', 'Florence', 'Bologna', 'Venetië', 'Milaan', 'Genua', 'Napels'] };
})(globalThis);
