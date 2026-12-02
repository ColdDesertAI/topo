/* BL-061b: Italiaanse hoofdstukken, groepen en labelankers (puur data). Vult TopoCore.lands.it aan. */
(function (root) {
    'use strict';
    const c = n => Array.from({ length: n[1] - n[0] + 1 }, (_, i) => 'city-' + (n[0] + i));
    const CHAPTERS = [
        { id: 'city1', title: 'Steden 1–6', itemIds: c([1, 6]) },
        { id: 'city2', title: 'Steden 7–12', itemIds: c([7, 12]) },
        { id: 'city3', title: 'Extra steden 13–18', itemIds: c([13, 18]) },
        { id: 'city4', title: 'Extra steden 19–23', itemIds: c([19, 23]) },
        { id: 'islands', title: 'Eilanden', itemIds: ['area-a', 'area-b'] },
        { id: 'mountains', title: 'Bergen', itemIds: ['area-c', 'area-d'] },
        { id: 'volcanoes', title: 'Vulkanen', itemIds: ['area-e', 'area-f'] },
        { id: 'regions', title: 'Streken', itemIds: ['area-g', 'area-h'] },
        { id: 'countries', title: 'Landen', itemIds: ['area-i', 'area-j', 'area-k', 'area-l', 'area-m', 'area-n', 'area-o'] },
        { id: 'seas', title: 'Zeeën', itemIds: ['water-A', 'water-B', 'water-C', 'water-D', 'water-E'] },
        { id: 'rivers', title: 'Rivieren', itemIds: ['water-F', 'water-G'] }
    ];
    const GROUPS = Object.fromEntries(CHAPTERS.filter(h => !h.id.startsWith('city')).map(h => [h.id, h.itemIds]));
    const NAME_ANCHORS = {
        'area-a': [530, 940], 'area-b': [260, 738], 'area-c': [505, 519], 'area-d': [443, 263],
        'area-e': [572, 683], 'area-f': [582, 905], 'area-g': [344, 338], 'area-h': [395, 494],
        'area-i': [117, 323], 'area-j': [264, 203], 'area-k': [560, 180], 'area-l': [574, 282],
        'area-m': [749, 323], 'area-n': [426, 449], 'area-o': [438, 582],
        'water-A': [110, 895], 'water-B': [679, 510], 'water-C': [185, 519],
        'water-D': [395, 741], 'water-E': [780, 930], 'water-F': [495, 528], 'water-G': [314, 344]
    };
    const lands = (root.TopoCore || (root.TopoCore = {})).lands = root.TopoCore.lands || {};
    Object.assign(lands.it = lands.it || {}, { CHAPTERS, GROUPS, NAME_ANCHORS });
})(globalThis);
