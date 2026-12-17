// Checks the catalog before a release tag is pushed. Run: node scripts/validate.mjs
// n8n's quran_catalog workflow runs the same checks on the files it fetches.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'));
const errors = [];
const fail = (msg) => errors.push(msg);

const surahs = read('surahs.json');
const reciters = read('reciters.json');
const channels = read('channels.json');

if (surahs.length !== 114) fail(`surahs.json has ${surahs.length} entries, expected 114`);
surahs.forEach((s, i) => {
  if (s.n !== i + 1) fail(`surah at index ${i} has n=${s.n}`);
  for (const k of ['name', 'name_ar', 'ayahs', 'revelation', 'juz', 'juz_start', 'publish_rank']) if (s[k] === undefined || s[k] === '') fail(`surah ${s.n}: missing ${k}`);
  if (!['meccan', 'medinan'].includes(s.revelation)) fail(`surah ${s.n}: revelation must be meccan or medinan`);
});
const ranks = new Set(surahs.map((s) => s.publish_rank));
if (ranks.size !== 114) fail('publish_rank values must be 1..114 without duplicates');

const keys = new Set();
for (const r of reciters) {
  for (const k of ['key', 'pattern', 'latin_full', 'latin_short', 'arabic']) if (!r[k]) fail(`reciter ${r.key || '?'}: missing ${k}`);
  if (keys.has(r.key)) fail(`reciter key ${r.key} is used twice`);
  keys.add(r.key);
  try { new RegExp(r.pattern, r.flags || ''); } catch (e) { fail(`reciter ${r.key}: pattern does not compile: ${e.message}`); }
}

const PLACEHOLDERS = new Set(['n', 'name', 'name_ar', 'meaning', 'ayahs', 'revelation', 'juz', 'reciter', 'reciter_short', 'hash_surah', 'hash_reciter', 'juz_label']);
const checkText = (where, t) => {
  for (const m of String(t).matchAll(/\{(\w+)\}/g)) if (!PLACEHOLDERS.has(m[1])) fail(`${where}: unknown placeholder {${m[1]}}`);
};

for (const c of channels) {
  for (const k of ['key', 'handle', 'lang', 'default_reciter', 'publish_hour', 'first_publish_day', 'max_release_writes_per_run', 'playlist_writes_per_night']) if (c[k] === undefined) fail(`channel ${c.key || '?'}: missing ${k}`);
  if (!keys.has(c.default_reciter)) fail(`channel ${c.key}: default_reciter ${c.default_reciter} is not in reciters.json`);
  const file = `locales/${c.lang}.json`;
  if (!existsSync(join(root, file))) { fail(`channel ${c.key}: ${file} is missing`); continue; }
  const loc = read(file);
  if (loc.status === 'todo') { console.log(`note: ${file} has no template yet, channel ${c.key} will skip videos`); continue; }
  for (const k of ['title', 'description', 'tags', 'revelation', 'playlists']) if (!loc[k]) fail(`${file}: missing ${k}`);
  if (!['arabic', 'latin'].includes(loc.reciter_name)) fail(`${file}: reciter_name must be arabic or latin`);
  [...(loc.title || []), ...(loc.description || []), ...(loc.tags || [])].forEach((t) => checkText(file, t));
  for (const p of ['all', 'juz']) {
    const pl = loc.playlists?.[p];
    if (!pl?.title || !pl?.description) fail(`${file}: playlists.${p} needs title and description`);
    else { checkText(file, pl.title); checkText(file, pl.description); }
  }
  for (const s of surahs) if (!s.meaning?.[c.lang]) fail(`surah ${s.n}: no meaning for ${c.lang}`);
}

// Reciter patterns against sample titles (normalised the same way as in n8n).
const norm = (t) => t.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/['ʿ’`]/g, '');
const match = (title) => {
  const h = norm(title);
  for (const r of reciters) if (new RegExp(r.pattern, r.flags || '').test(h) || title.includes(r.arabic)) return r.key;
  return null;
};
const samples = [
  ['007-al-araf - Hani ar-Rifai - en', 'rifai'],
  ['001 Al-Fatihah Abdul Basit Mujawwad', 'abdul-basit-mujawwad'],
  ['002 Al-Baqarah Abdul Basit', 'abdul-basit'],
  ['Husary Muallim 112', 'husary-muallim'],
  ['سورة الفاتحة (1) | هاني الرفاعي | القرآن الكريم', 'rifai'],
  ['سورة الإخلاص (112) | مشاري راشد العفاسي', 'afasy'],
  ['Sure Al-Mulk (67) – Die Herrschaft | Mishari al-Afasy | Quran Deutsch', 'afasy'],
];
for (const [title, want] of samples) {
  const got = match(title);
  if (got !== want) fail(`sample "${title}": matched ${got}, expected ${want}`);
}

if (errors.length) {
  console.error(errors.map((e) => `error: ${e}`).join('\n'));
  process.exit(1);
}
console.log(`ok: ${surahs.length} surahs, ${reciters.length} reciters, ${channels.length} channels`);
