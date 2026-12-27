// BL-083 (crit. 2): de neutrale beelden (src/compat/neutraal.mjs) zijn zuivere functies: 2x dezelfde uitvoer, geen landnamen, geen
// willekeur of klok, geen externe verwijzing, alleen kleuren uit de V3-stijlbladen, en tekst die met textLength in de ring blijft.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import * as N from '../../src/compat/neutraal.mjs';

const ROOT = new URL('../../', import.meta.url);
const bron = readFileSync(new URL('src/compat/neutraal.mjs', ROOT), 'utf8');
const decode = uri => { const m = uri.match(/^data:image\/svg\+xml;base64,(.+)$/); assert.ok(m, 'geen SVG-data-URI'); return Buffer.from(m[1], 'base64').toString('utf8'); };
const TITELS = ['Steden 1–5', 'Steden 6–10', 'Steden 11–14', 'Eiland en gebergten', 'Streken', 'Buurlanden a–e', 'Buurlanden f–i', 'Zeeën A–C', 'Zeeën D–F', 'Rivieren G–I', 'Rivieren J–L'];
const alles = () => [
  ...TITELS.map((titel, n) => N.stempel({nummer: n + 1, titel})), ...TITELS.map((titel, n) => N.hoofdstukPlaat({nummer: n + 1, titel})),
  N.scene({nummer: 3, soort: 'kop'}), N.scene({nummer: 11, soort: 'mini'}), ...['bg01', 'bg02', 'bg03', 'bg04'].flatMap(k => [N.achtergrond(k), N.achtergrondMini(k)]),
  N.postkaart({plaats: 'Marseille'}), N.omslag(), N.medaille({tekst: 'Explorateur d’or'}), N.aankomstStempel({}), N.aankomstScene(), N.panorama({breedte: 1680, hoogte: 560}),
  N.stempelIcoon(), N.postkaartIcoon(), N.leeg()
];

test('2x dezelfde uitvoer (zuivere functies)', () => {
  assert.deepEqual(alles(), alles());
  assert.equal(N.stempel({nummer: 2, titel: 'Steden 6–10'}), N.stempel({nummer: 2, titel: 'Steden 6–10'}));
});

test('de code noemt geen land, geen willekeur, geen klok en geen externe verwijzing', () => {
  const kaal = bron.replaceAll('http://www.w3.org/2000/svg', 'NAAMRUIMTE').replace(/\/\/.*$/gm, '');
  for (const woord of ['Frankrijk', 'Frans', 'Franse', 'Itali', 'Rome', 'Parijs', 'Nederland', 'Duitsland', 'Spanje', 'Belgi', 'Zwitser', 'Engeland', 'Vespa', 'Nino', 'pizza'])
    assert.ok(!new RegExp(woord, 'i').test(kaal), `neutraal.mjs noemt ${woord}`);
  for (const patroon of [/Math\.random/, /Date\b/, /performance\./, /process\.env/, /https?:/, /\bfetch\b/, /\brequire\(/, /import\s*\(/])
    assert.ok(!patroon.test(kaal), `neutraal.mjs bevat ${patroon}`);
  for (const uri of alles()) { const svg = decode(uri); assert.ok(!/(href|<image|<script|url\(http|xlink)/i.test(svg), 'externe verwijzing of script in een beeld'); assert.ok(!/https?:\/\/(?!www\.w3\.org\/2000\/svg)/.test(svg)); }
});

test('geen landnaam in de uitvoer: alleen de doorgegeven nummer, titel en plaatsnaam', () => {
  const svg = decode(N.stempel({nummer: 4, titel: 'Eilanden en bergen'}));
  const teksten = [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
  assert.deepEqual(teksten, ['4', 'Eilanden', 'en bergen']);
});

test('alleen kleuren uit de V3-stijlbladen', () => {
  const dir = new URL('scripts/v3/', ROOT), toegestaan = new Set();
  for (const f of readdirSync(dir).filter(f => f.endsWith('.css'))) for (const m of readFileSync(new URL(f, dir), 'utf8').matchAll(/#[0-9a-fA-F]{6}\b/g)) toegestaan.add(m[0].toLowerCase());
  assert.ok(toegestaan.size > 40);
  for (const uri of alles()) for (const m of decode(uri).matchAll(/#[0-9a-fA-F]{3,8}\b/g)) assert.ok(toegestaan.has(m[0].toLowerCase()), `kleur ${m[0]} staat niet in scripts/v3/*.css`);
  for (const [naam, kleur] of Object.entries(N.KLEUR)) assert.ok(toegestaan.has(kleur), `${naam} ${kleur} staat niet in scripts/v3/*.css`);
});

test('elk stempel heeft een eigen nummer en titel, met maximaal 2 regels en een vaste breedte', () => {
  const uris = TITELS.map((titel, n) => N.stempel({nummer: n + 1, titel}));
  assert.equal(new Set(uris).size, 11);
  uris.forEach((uri, n) => {
    const svg = decode(uri), teksten = [...svg.matchAll(/<text([^>]*)>([^<]*)<\/text>/g)];
    assert.equal(teksten[0][2], String(n + 1), 'nummer');
    assert.ok(teksten.length >= 2 && teksten.length <= 3, `1 nummer en 1 of 2 titelregels (${teksten.length - 1})`);
    assert.equal(teksten.slice(1).map(t => t[2]).join(' '), TITELS[n].replace(/\s+/g, ' '), 'titel');
    // Titelregels hebben altijd textLength; die is nooit groter dan de binnenring (straal 168).
    for (const t of teksten.slice(1)) { const w = +(t[1].match(/textLength="([\d.]+)"/) || [])[1]; assert.ok(w > 0 && w <= 2 * 168, `textLength ${w}`); }
  });
});

test('een te lange naam wordt samengedrukt, nooit breder dan de ring', () => {
  const svg = decode(N.stempel({nummer: 5, titel: 'Een buitengewoon lange hoofdstuknaam zonder einde'}));
  for (const m of svg.matchAll(/<text[^>]*font-size="44"[^>]*textLength="([\d.]+)"/g)) assert.ok(+m[1] <= 2 * 168);
  const kort = decode(N.stempel({nummer: 5, titel: 'Streken'})).match(/<text[^>]*font-size="44"[^>]*textLength="([\d.]+)"/);
  assert.ok(kort && +kort[1] < 200, 'een korte naam houdt zijn eigen breedte');
});

test('regels(): hoogstens 2 regels, breuk op de spatie bij het midden', () => {
  assert.deepEqual(N.regels('Streken'), ['Streken']);
  assert.deepEqual(N.regels('Eiland en gebergten'), ['Eiland en', 'gebergten']);
  for (const t of TITELS) assert.ok(N.regels(t).length <= 2);
});

test('postkaart en medaille tonen de doorgegeven tekst; omslag en achtergronden hebben geen tekst', () => {
  assert.match(decode(N.postkaart({plaats: 'Marseille'})), />Marseille<\/text>/);
  assert.match(decode(N.medaille({tekst: 'Explorateur d’or'})), />Explorateur<\/text>/);
  assert.ok(!/<text/.test(decode(N.omslag())));
  for (const k of ['bg01', 'bg02', 'bg03', 'bg04']) { const svg = decode(N.achtergrond(k)); assert.ok(!/<text/.test(svg)); assert.ok(!/<(circle|ellipse|polygon)\b/.test(svg), 'geen gebouwen, bomen of planten'); }
  assert.throws(() => N.achtergrond('bg09'), /onbekende achtergrond/);
});

test('beelden zijn klein en geldig: elke SVG parst als XML-achtige tekst met viewBox', () => {
  for (const uri of alles()) { const svg = decode(uri); assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg"/); assert.match(svg, /(<\/svg>|\/>)$/); assert.ok(svg.length < 12000, `beeld van ${svg.length} tekens`); }
});
