// BL-061a: de enige plek met de laadvolgorde van de kandidaatkern. Verdwijnt/verhuist in stap 5.
import {readFileSync} from 'node:fs';

export const CANDIDATE_FILES = [
  'src/rewards/rewards.js',
  'src/learning/learning.js',
  'src/learning/route.js',
  'src/lands/it/reis.js',
  'src/compat/v2-globals.js'
];
const ROOT = new URL('../../', import.meta.url);

export function candidateEngines(files = CANDIDATE_FILES) {
  return files.map(file => readFileSync(new URL(file, ROOT), 'utf8')).join('\n');
}
