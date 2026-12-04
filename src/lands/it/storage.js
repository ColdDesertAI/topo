/* BL-063a: opslagsleutels van Italië (puur data). Vult TopoCore.lands.it aan; sleutels en vormen zijn ongewijzigd. */
(function (root) {
    'use strict';
    const STORAGE = {
        progress: 'topo-italie-v3',
        legacy: 'topo-italie-v2',
        exams: 'topo-v3-toetsen-v1',
        backup: { app: 'topo-italie', version: 1 }
    };
    const lands = (root.TopoCore || (root.TopoCore = {})).lands = root.TopoCore.lands || {};
    Object.assign(lands.it = lands.it || {}, { STORAGE });
})(globalThis);
