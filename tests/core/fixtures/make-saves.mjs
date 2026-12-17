// BL-071 bundel 1: behoud de exacte referentie-store; stop bij een niet-canonieke bootwaarde.
// De overige fixtures volgen alleen als deze verplichte contractgate slaagt.
import assert from 'node:assert/strict';
import {mkdirSync, writeFileSync} from 'node:fs';

// Dwing referentiemodus af vóór support.mjs zijn moduleconstanten vastlegt.
process.env.TOPO_ENGINE = 'reference';
const {boot, startExam, finishExam, NOW} = await import('../../characterization/support.mjs');
const directory = new URL('./saves/', import.meta.url);
const a = await boot(null, {now: NOW, seed: 0x70f0});
try {
    await startExam(a, {form: 'write'});
    await finishExam(a);
    assert.deepEqual(a.errors, []);
    const fixture = {
        name: 'F1',
        bron: 'boot:tests/characterization/support.mjs:93; startExam(form=write), finishExam; NOW, seed=0x70f0; reference',
        verwacht: 'migrated',
        store: a.storage()
    };
    mkdirSync(directory, {recursive: true});
    writeFileSync(new URL('F1.json', directory), JSON.stringify(fixture, null, 2) + '\n');
    for (const [key, value] of Object.entries(fixture.store)) {
        let canonical = false;
        try { canonical = JSON.stringify(JSON.parse(value)) === value; } catch {}
        assert.ok(canonical, `BL-071 STOPREGEL 1 / criterium 1b: F1 ${key} is niet canoniek; exacte opgeslagen string: ${JSON.stringify(value)}`);
    }
} finally {
    a.close();
}
