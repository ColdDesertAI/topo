/* BL-079: landteksten van Frankrijk. Gegenereerd door scripts/land/fr-pack.mjs uit boek.json; niet met de hand wijzigen. */
(function (root) {
    'use strict';
    const TEKST = {
        "naam": "Frankrijk",
        "titel": "NINO · La Grande Avventura · Topografie Frankrijk",
        "kaart": "Interactieve kaart van Frankrijk en omringende landen",
        "kaartTitel": "De kaart van Frankrijk",
        "helekaart": "Heel Frankrijk",
        "begroeting": "Bonjour! Ik ben Nino. Zin in Frankrijk?",
        "eersteRit": "Je eerste rit gaat van Nice naar Lyon. Drie verdiende pizza's brengen je daar.",
        "ontdekken": {
            "islands": "Eén eiland en drie gebergten. Kijk goed waar ze liggen.",
            "volcanoes": null
        },
        "boekTitel": "Mijn reis door Frankrijk",
        "ritPagina": "Met de Vespa door Frankrijk",
        "postTitel": "Post uit Frankrijk",
        "postkaarten": [
            {
                "sleutel": "sicilia",
                "plaats": "Corsica",
                "label": "Corsica, na Eiland en gebergten",
                "bericht": "Bonjour uit Corsica!\nDit eiland ligt in de Middellandse Zee.\nGroetjes, Nino"
            },
            {
                "sleutel": "sardegna",
                "plaats": "Alpen",
                "label": "De Alpen, na Eiland en gebergten",
                "bericht": "Bonjour uit de Alpen!\nHier ligt de Mont Blanc, een van de hoogste bergen van Europa.\nGroetjes, Nino"
            },
            {
                "sleutel": "venezia",
                "plaats": "Parijs",
                "label": "Parijs, je derde Vespa-rit",
                "bericht": "Bonjour uit Parijs!\nDe Seine stroomt dwars door de stad.\nGroetjes, Nino"
            },
            {
                "sleutel": "napoli",
                "plaats": "Marseille",
                "label": "Marseille, je zesde Vespa-rit",
                "bericht": "Bonjour uit Marseille!\nDeze stad ligt aan de Middellandse Zee.\nGroetjes, Nino"
            }
        ],
        "kaartdata": {
            "punten": [
                "area-andorra",
                "area-monaco"
            ],
            "landlaag": [
                "area-andorra",
                "area-belgie",
                "area-duitsland",
                "area-groot-brittannie",
                "area-italie",
                "area-luxemburg",
                "area-monaco",
                "area-spanje",
                "area-zwitserland"
            ],
            "eilanden": [
                "area-corsica"
            ],
            "omgeving": [
                "countries",
                "city4",
                "seas",
                "volcanoes"
            ],
            "iconen": {
                "city1": "city",
                "city2": "city",
                "city3": "city",
                "islands": "mountains",
                "regions": "regions",
                "countries": "countries",
                "city4": "countries",
                "seas": "seas",
                "volcanoes": "seas",
                "rivers": "rivers",
                "mountains": "rivers"
            }
        }
    };
    const lands = (root.TopoCore || (root.TopoCore = {})).lands = root.TopoCore.lands || {};
    Object.assign(lands.fr = lands.fr || {}, { TEKST });
})(globalThis);
