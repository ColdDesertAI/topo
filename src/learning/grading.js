/* BL-061b: zuivere naamcontrole, landloos. Na learning.js laden (die zet TopoCore.learning). */
(function (root) {
    'use strict';
    function norm(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, '').trim().replace(/\s+/g, ' '); }
    function matches(item, input) { return [item.name, ...item.aliases].some(x => norm(x) === norm(input)); }
    const core = root.TopoCore || (root.TopoCore = {});
    core.learning = core.learning || {};
    core.learning.grading = { norm, matches };
})(globalThis);
