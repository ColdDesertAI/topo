/* BL-079: opslagsleutels van Frankrijk (puur data). Vult TopoCore.lands.fr aan. De oefenkaart gebruikt topo-frankrijk-v1; dat blijft daar. */
(function (root) {
    'use strict';
    const STORAGE = {
        progress: 'topo-fr-v3',
        legacy: 'topo-fr-v2',
        exams: 'topo-fr-toetsen-v1',
        backup: { app: 'topo-frankrijk', version: 1 }
    };
    const lands = (root.TopoCore || (root.TopoCore = {})).lands = root.TopoCore.lands || {};
    Object.assign(lands.fr = lands.fr || {}, { STORAGE });
})(globalThis);
