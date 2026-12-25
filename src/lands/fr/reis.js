/* BL-079: Franse reisstops (namen zoals in ITEMS). */
(function (root) {
    'use strict';
    const lands = (root.TopoCore || (root.TopoCore = {})).lands = root.TopoCore.lands || {};
    Object.assign(lands.fr = lands.fr || {}, { STOPS: ['Nice', 'Lyon', 'Straatsburg', 'Parijs', 'Nantes', 'Bordeaux', 'Marseille'] });
})(globalThis);
