// BL-083: neutrale beelden voor een land zonder eigen beelden. Zuivere functies die een SVG als data-URI maken uit landdata
// (nummer, titel, plaatsnaam). Geen landnamen in de code, geen willekeur, geen klok, geen externe verwijzing. Kleuren komen alleen uit
// de V3-stijlbladen (tokens.css en de rest van scripts/v3). Tekst staat in het systeemlettertype van de pagina met `textLength` als
// vaste breedte, zodat de tekst op elk apparaat even breed is en nooit buiten de ring valt.

// Palet: alleen waarden die al in scripts/v3/*.css staan (de test tests/core/neutraal.test.mjs controleert dat).
export const KLEUR = Object.freeze({
  ink: '#1d2523', diep: '#254c46', papier: '#f3ecdc', canvas: '#f4f1ea', oppervlak: '#fffdf9', zand: '#f1e3c0', lijn: '#e9e4da',
  lucht: '#dcedf4', zee: '#7bc5e7', munt: '#e6f4ec', groen1: '#c5d6a2', groen2: '#b9d39d', groen3: '#9fd0a8', groen4: '#7fbf8c',
  goud: '#b8860b', goudLicht: '#d2a53c', goudAchter: '#fff4cf'
});
const FONT = '-apple-system,BlinkMacSystemFont,\'SF Pro Text\',\'Segoe UI\',system-ui,sans-serif';
const K = KLEUR;
const NS = 'xmlns="http://www.w3.org/2000/svg"';
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const uri = svg => 'data:image/svg+xml;base64,' + Buffer.from(svg, 'utf8').toString('base64');
const svg = (w, h, body, extra = '') => `<svg ${NS} viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"${extra}>${body}</svg>`;
const r1 = n => Math.round(n * 10) / 10;

// Geschatte breedte van vette tekst in het systeemlettertype: 0,58 em per teken. De tekst krijgt altijd deze breedte (of de ruimte,
// als die kleiner is), dus het beeld ziet er op elk apparaat hetzelfde uit.
export const tekstBreedte = (tekst, grootte) => [...String(tekst)].length * grootte * 0.58;
function tekst(t, {x, y, grootte, gewicht = 700, vul = K.ink, max, ankers = 'middle', extra = '', vast = true}) {
  const geschat = tekstBreedte(t, grootte);
  // Cijfers houden hun eigen breedte; alleen te lange tekst wordt samengedrukt.
  const breed = vast ? Math.min(geschat, max) : geschat > max ? max : 0;
  if (!breed) return `<text x="${r1(x)}" y="${r1(y)}" font-family="${FONT}" font-size="${grootte}" font-weight="${gewicht}" fill="${vul}" text-anchor="${ankers}"${extra}>${esc(t)}</text>`;
  return `<text x="${r1(x)}" y="${r1(y)}" font-family="${FONT}" font-size="${grootte}" font-weight="${gewicht}" fill="${vul}" text-anchor="${ankers}" textLength="${r1(breed)}" lengthAdjust="spacingAndGlyphs"${extra}>${esc(t)}</text>`;
}
// Een titel in maximaal 2 regels: breek op de spatie die het dichtst bij het midden ligt.
export function regels(titel) {
  const t = String(titel).trim().replace(/\s+/g, ' ');
  if ([...t].length <= 11 || !t.includes(' ')) return [t];
  const mid = t.length / 2; let best = -1;
  for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return [t.slice(0, best), t.slice(best + 1)];
}

// Hoofdstuknummer en -naam in een cirkel van straal R (middelpunt c, c); u = R / 168 schaalt het ontwerp van het stempel.
// Gedeeld door stempel en plaat. Bij twee regels is het nummer kleiner, zodat nummer en naam elkaar niet raken.
function nummerEnNaam(nummer, titel, c, R, {vul = K.ink}) {
  const u = R / 168, lijnen = regels(titel), twee = lijnen.length === 2;
  const nGrootte = (twee ? 112 : 150) * u, nBasis = c + (twee ? -14 : 8) * u, naam = 44 * u;
  const ys = twee ? [c + 52 * u, c + 100 * u] : [c + 96 * u];
  // Breedte van de koorde op de onderkant van de regel (binnen de binnenste ring), met een marge.
  const koorde = y => 2 * Math.sqrt(Math.max(0, R * R - (y - c) ** 2)) * 0.9;
  return tekst(String(nummer), {x: c, y: nBasis, grootte: nGrootte, gewicht: 800, vul, max: R * 1.2, vast: false}) +
    lijnen.map((l, i) => tekst(l, {x: c, y: ys[i], grootte: naam, gewicht: 700, vul, max: koorde(ys[i] + naam * 0.12)})).join('');
}

// ── stempels en hoofdstukplaten ─────────────────────────────────────────────────────────────────────────────────────
export function stempel({nummer, titel}) {
  const body = `<circle cx="200" cy="200" r="188" fill="none" stroke="${K.ink}" stroke-width="8"/><circle cx="200" cy="200" r="168" fill="none" stroke="${K.ink}" stroke-width="3"/>` +
    nummerEnNaam(nummer, titel, 200, 168, {});
  return uri(svg(400, 400, body, ' role="img"'));
}
export function hoofdstukPlaat({nummer, titel}) {
  const body = `<circle cx="256" cy="256" r="244" fill="${K.munt}" stroke="${K.oppervlak}" stroke-width="12"/><circle cx="256" cy="256" r="214" fill="none" stroke="${K.diep}" stroke-width="3"/>` +
    nummerEnNaam(nummer, titel, 256, 214, {vul: K.diep});
  return uri(svg(512, 512, body));
}

// ── scènes en achtergronden ─────────────────────────────────────────────────────────────────────────────────────────
// Hoogtelijnen: vloeiende lijnen die per hoofdstuk iets anders lopen (vaste fase uit het nummer, geen willekeur).
function lijnen(w, h, nummer, aantal) {
  let d = '';
  for (let i = 0; i < aantal; i++) {
    const y = h * (0.2 + 0.7 * i / aantal), fase = ((nummer * 37 + i * 53) % 100) / 100, a = 40 + (i % 3) * 18;
    const y1 = y - a * (0.5 + fase), y2 = y + a * (1.5 - fase);
    d += `<path d="M0 ${r1(y)}C${r1(w * 0.25)} ${r1(y1)} ${r1(w * 0.45)} ${r1(y2)} ${r1(w * 0.62)} ${r1(y)}S${r1(w * 0.9)} ${r1(y1)} ${w} ${r1(y + a * 0.3)}" fill="none" stroke="${i % 2 ? K.groen4 : K.groen3}" stroke-width="${i % 2 ? 3 : 4}" stroke-opacity=".7"/>`;
  }
  return d;
}
export function scene({nummer, soort = 'kop'}) {
  const W = 1600, H = 900, n = soort === 'mini' ? 5 : 8;
  const body = `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${K.lucht}"/><stop offset="1" stop-color="${K.munt}"/></linearGradient></defs>` +
    `<rect width="${W}" height="${H}" fill="url(#s)"/>` + lijnen(W, H, nummer, n) +
    `<path d="M0 ${H} L0 ${H * 0.82}C${W * 0.3} ${H * 0.7} ${W * 0.55} ${H * 0.9} ${W} ${H * 0.76} L${W} ${H}Z" fill="${K.groen2}" fill-opacity=".8"/>` +
    tekst(String(nummer), {x: W * 0.8, y: H * 0.7, grootte: 420, gewicht: 800, vul: K.diep, max: 520, vast: false, extra: ' fill-opacity=".85"'});
  return uri(svg(W, H, body));
}
const HEUVELS = (w, h, y, kleur, amp, fase) => `<path d="M0 ${h} L0 ${y}C${w * 0.18} ${y - amp * fase} ${w * 0.34} ${y + amp} ${w * 0.5} ${y - amp * 0.4}S${w * 0.82} ${y - amp * (1.4 - fase)} ${w} ${y}L${w} ${h}Z" fill="${kleur}"/>`;
const STREPEN = (w, y0, y1, kleur, n) => Array.from({length: n}, (_, i) => `<rect x="${r1(w * (0.08 + 0.31 * ((i * 7) % 3)))}" y="${r1(y0 + (y1 - y0) * (i + 0.5) / n)}" width="${r1(w * 0.22)}" height="6" rx="3" fill="${kleur}" fill-opacity=".55"/>`).join('');
// bg01 heuvels, bg02 meer, bg03 zee, bg04 kust: gelaagde vlakken zonder gebouwen, bomen of planten.
export function achtergrond(sleutel, {W = 1920, H = 1080} = {}) {
  const lucht = `<defs><linearGradient id="a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${K.lucht}"/><stop offset="1" stop-color="${K.canvas}"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#a)"/>`;
  let lagen;
  if (sleutel === 'bg01') lagen = HEUVELS(W, H, H * 0.55, K.groen1, 90, 1) + HEUVELS(W, H, H * 0.68, K.groen2, 110, 0.6) + HEUVELS(W, H, H * 0.82, K.groen4, 70, 1.2);
  else if (sleutel === 'bg02') lagen = HEUVELS(W, H, H * 0.5, K.groen2, 80, 0.8) + `<rect y="${H * 0.58}" width="${W}" height="${H * 0.3}" fill="${K.zee}"/>` + STREPEN(W, H * 0.6, H * 0.86, K.lucht, 6) + HEUVELS(W, H, H * 0.9, K.groen4, 50, 1);
  else if (sleutel === 'bg03') lagen = `<rect y="${H * 0.5}" width="${W}" height="${H * 0.5}" fill="${K.zee}"/>` + STREPEN(W, H * 0.54, H * 0.96, K.lucht, 9) + `<rect y="${H * 0.5}" width="${W}" height="4" fill="${K.lucht}"/>`;
  else if (sleutel === 'bg04') lagen = `<rect y="${H * 0.42}" width="${W}" height="${H * 0.58}" fill="${K.zee}"/>` + STREPEN(W, H * 0.46, H * 0.7, K.lucht, 5) +
    `<path d="M0 ${H} L0 ${H * 0.72}C${W * 0.25} ${H * 0.66} ${W * 0.5} ${H * 0.82} ${W} ${H * 0.7} L${W} ${H}Z" fill="${K.zand}"/>` + HEUVELS(W, H, H * 0.86, K.groen4, 60, 1).replace('fill="' + K.groen4 + '"', `fill="${K.groen4}" fill-opacity=".9"`);
  else throw new Error('onbekende achtergrond: ' + sleutel);
  return uri(svg(W, H, lucht + lagen));
}
export const achtergrondMini = sleutel => achtergrond(sleutel, {W: 320, H: 180});

// ── postkaarten, omslag, medaille, aankomst ────────────────────────────────────────────────────────────────────────
export function postkaart({plaats}) {
  const W = 1536, H = 1024;
  const body = `<rect width="${W}" height="${H}" rx="40" fill="${K.oppervlak}"/><rect x="56" y="56" width="${W - 112}" height="${H - 112}" rx="12" fill="${K.munt}" stroke="${K.diep}" stroke-width="8" stroke-dasharray="26 14"/>` +
    `<rect x="${W - 330}" y="100" width="210" height="250" rx="8" fill="${K.goudAchter}" stroke="${K.goud}" stroke-width="6" stroke-dasharray="12 8"/>` +
    tekst(plaats, {x: W / 2, y: H / 2 + 60, grootte: 200, gewicht: 800, vul: K.diep, max: W - 360});
  return uri(svg(W, H, body));
}
function windroos(cx, cy, R) {
  const punt = (a, r) => `${r1(cx + r * Math.sin(a))} ${r1(cy - r * Math.cos(a))}`;
  let ster = '';
  for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, lang = i % 2 === 0 ? R : R * 0.62; ster += `<path d="M${punt(a - Math.PI / 8, R * 0.16)} L${punt(a, lang)} L${punt(a + Math.PI / 8, R * 0.16)}Z" fill="${i % 2 === 0 ? K.goudLicht : K.goud}" stroke="${K.goud}" stroke-width="4" stroke-linejoin="round"/>`; }
  return `<circle cx="${cx}" cy="${cy}" r="${R * 1.12}" fill="none" stroke="${K.goudLicht}" stroke-width="10"/><circle cx="${cx}" cy="${cy}" r="${R * 1.2}" fill="none" stroke="${K.goudLicht}" stroke-width="4"/>` + ster + `<circle cx="${cx}" cy="${cy}" r="${R * 0.12}" fill="${K.goudAchter}" stroke="${K.goud}" stroke-width="4"/>`;
}
export function omslag() {
  const body = `<rect x="210" y="110" width="834" height="1034" rx="44" fill="${K.diep}"/><rect x="210" y="110" width="90" height="1034" rx="44" fill="${K.ink}"/><rect x="250" y="150" width="754" height="954" rx="28" fill="none" stroke="${K.goudLicht}" stroke-width="8"/>` + windroos(650, 627, 260);
  return uri(svg(1254, 1254, body));
}
export function medaille({tekst: t}) {
  const lijnen2 = regels(t), c = 240;
  const body = `<circle cx="${c}" cy="${c}" r="232" fill="${K.goudLicht}" stroke="${K.goud}" stroke-width="10"/><circle cx="${c}" cy="${c}" r="196" fill="${K.goudAchter}" stroke="${K.goud}" stroke-width="5"/>` + windroos(c, 170, 58) +
    lijnen2.map((l, i) => tekst(l, {x: c, y: (lijnen2.length === 2 ? 322 + i * 60 : 352), grootte: 54, gewicht: 800, max: 300})).join('');
  return uri(svg(480, 480, body));
}
export function aankomstStempel({tekst: t = 'Aangekomen'}) {
  const body = `<ellipse cx="768" cy="768" rx="700" ry="380" fill="none" stroke="${K.ink}" stroke-width="22"/><ellipse cx="768" cy="768" rx="640" ry="326" fill="none" stroke="${K.ink}" stroke-width="8"/>` +
    tekst(t, {x: 768, y: 818, grootte: 190, gewicht: 800, max: 980});
  return uri(svg(1536, 1536, body));
}
export const aankomstScene = () => achtergrond('bg04', {W: 1600, H: 900});
export const panorama = ({breedte = 2400, hoogte = 1000} = {}) => achtergrond('bg01', {W: breedte, H: hoogte});

// Een blanco bladzijde van het reisboek (links of rechts): effen perkament met een zachte schaduw bij de rug en een dunne rand. Geen kaart, kust of vlag.
export function folio({kant}) {
  const links = kant === 'links', W = 1086, H = 1448;
  const rug = links ? [1, 0] : [0, 0];
  const body = `<defs><linearGradient id="r" x1="${rug[0]}" y1="0" x2="${1 - rug[0]}" y2="0"><stop offset="0" stop-color="${K.zand}"/><stop offset=".18" stop-color="${K.papier}"/><stop offset="1" stop-color="${K.papier}"/></linearGradient></defs>` +
    `<rect x="6" y="6" width="${W - 12}" height="${H - 12}" rx="36" fill="url(#r)" stroke="${K.lijn}" stroke-width="12"/><rect x="60" y="60" width="${W - 120}" height="${H - 120}" rx="22" fill="none" stroke="${K.zand}" stroke-width="4"/>`;
  return uri(svg(W, H, body));
}

// ── iconen en het lege beeld ───────────────────────────────────────────────────────────────────────────────────────
export const stempelIcoon = () => uri(svg(128, 128, `<circle cx="64" cy="64" r="58" fill="none" stroke="${K.ink}" stroke-width="6"/><circle cx="64" cy="64" r="46" fill="none" stroke="${K.ink}" stroke-width="3"/><path d="M42 70L58 84L88 46" fill="none" stroke="${K.ink}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>`));
export const postkaartIcoon = () => uri(svg(128, 128, `<rect x="10" y="22" width="108" height="84" rx="8" fill="${K.oppervlak}" stroke="${K.diep}" stroke-width="5" stroke-dasharray="10 6"/><rect x="80" y="32" width="28" height="34" rx="3" fill="${K.goudAchter}" stroke="${K.goud}" stroke-width="3"/><path d="M24 86H70M24 74H62" stroke="${K.diep}" stroke-width="5" stroke-linecap="round"/>`));
export const leeg = () => uri(`<svg ${NS} width="1" height="1" viewBox="0 0 1 1"/>`);
