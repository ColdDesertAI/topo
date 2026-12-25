/* BL-079: Franse hoofdstukken, groepen en labelankers (puur data). Vult TopoCore.lands.fr aan. Bron: route.json en geo/geo.json (lx, ly). */
(function (root) {
    'use strict';
    const CHAPTERS = [
        { id: 'city1', title: 'Steden 1–5', itemIds: ['city-bordeaux', 'city-calais', 'city-le-havre', 'city-lille', 'city-lyon'] },
        { id: 'city2', title: 'Steden 6–10', itemIds: ['city-marseille', 'city-metz', 'city-montpellier', 'city-nancy', 'city-nantes'] },
        { id: 'city3', title: 'Steden 11–14', itemIds: ['city-nice', 'city-parijs', 'city-straatsburg', 'city-toulouse'] },
        { id: 'islands', title: 'Eiland en gebergten', itemIds: ['area-corsica', 'area-alpen', 'area-pyreneeen', 'area-vogezen'] },
        { id: 'regions', title: 'Streken', itemIds: ['area-bretagne', 'area-dordogne', 'area-elzas', 'area-normandie', 'area-provence'] },
        { id: 'countries', title: 'Buurlanden a–e', itemIds: ['area-andorra', 'area-belgie', 'area-duitsland', 'area-groot-brittannie', 'area-italie'] },
        { id: 'city4', title: 'Buurlanden f–i', itemIds: ['area-luxemburg', 'area-monaco', 'area-spanje', 'area-zwitserland'] },
        { id: 'seas', title: 'Zeeën A–C', itemIds: ['water-noordzee', 'water-atlantische-oceaan', 'water-middellandse-zee'] },
        { id: 'volcanoes', title: 'Zeeën D–F', itemIds: ['water-het-kanaal', 'water-nauw-van-calais', 'water-golf-van-biskaje'] },
        { id: 'rivers', title: 'Rivieren G–I', itemIds: ['water-garonne', 'water-loire', 'water-maas'] },
        { id: 'mountains', title: 'Rivieren J–L', itemIds: ['water-rhone', 'water-rijn', 'water-seine'] }
    ];
    const GROUPS = Object.fromEntries(CHAPTERS.filter(h => !h.itemIds[0].startsWith('city')).map(h => [h.id, h.itemIds]));
    const NAME_ANCHORS = {
        'area-corsica': [786.2, 701], 'area-alpen': [694.8, 450.7], 'area-pyreneeen': [393.7, 663.9], 'area-vogezen': [696.7, 247.1],
        'area-bretagne': [232, 290.7], 'area-dordogne': [388.8, 498.2], 'area-elzas': [708.5, 285.2], 'area-normandie': [359.4, 225],
        'area-provence': [625.8, 587.1], 'area-andorra': [432.2, 677.2], 'area-belgie': [586.9, 130.6], 'area-duitsland': [802.6, 176],
        'area-groot-brittannie': [292.1, 84], 'area-italie': [879.7, 566.6], 'area-luxemburg': [644.6, 178], 'area-monaco': [707.7, 594.4],
        'area-spanje': [256.8, 695.4], 'area-zwitserland': [756, 383.6], 'water-noordzee': [472.2, 50], 'water-atlantische-oceaan': [64, 284.2],
        'water-middellandse-zee': [639.5, 672.1], 'water-het-kanaal': [235.4, 180.4], 'water-nauw-van-calais': [428.1, 91.9], 'water-golf-van-biskaje': [185.7, 464.2],
        'water-garonne': [414.9, 582.7], 'water-loire': [411.4, 338.8], 'water-maas': [628.6, 101.9], 'water-rhone': [583, 478],
        'water-rijn': [747.3, 162.9], 'water-seine': [466.8, 242.8]
    };
    const lands = (root.TopoCore || (root.TopoCore = {})).lands = root.TopoCore.lands || {};
    Object.assign(lands.fr = lands.fr || {}, { CHAPTERS, GROUPS, NAME_ANCHORS });
})(globalThis);
