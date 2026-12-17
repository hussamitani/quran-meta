# quran-meta

Reference data for the Quran YouTube channels. The n8n workflows read these files to title, describe, schedule and sort the videos into playlists. Nothing here is secret.

## Files

| File | What it holds |
|---|---|
| `surahs.json` | The 114 surahs: Latin and Arabic name, verse count, revelation, Juz, publishing rank, and the meaning per language |
| `reciters.json` | The reciters, in match order: key, title pattern, Latin full and short name, Arabic name |
| `channels.json` | The six channels: handle, language, default reciter, publish hour, first publish day, and how many YouTube writes each run may use (`max_release_writes_per_run`, `playlist_writes_per_night`), to stay inside the shared API quota |
| `locales/<lang>.json` | Per language: video title candidates, description lines, tags, revelation words, playlist titles. `status` is `ready`, `draft` or `todo` |

### Reciters

The first entry whose `pattern` matches the lower-cased title, or whose `arabic` name appears in the title, wins. Keep specific variants (Mujawwad, Muallim) above the plain names.

### Templates

Placeholders in titles, descriptions, tags and playlist texts:

`{n}` `{name}` `{name_ar}` `{meaning}` `{ayahs}` `{revelation}` `{juz}` `{reciter}` `{reciter_short}` `{hash_surah}` `{hash_reciter}` and, in playlist texts, `{juz_label}`.

`reciter_name` decides whether `{reciter}` is the Arabic or the Latin name. The first title candidate that fits YouTube's 100-character limit is used.

## Releasing

n8n fetches the files from a tag, never from `main`. To release a change:

1. Run `node scripts/validate.mjs` (GitHub runs it on every push).
2. Push a new tag, for example `v2`.
3. Change the tag in the `Catalog version` node of the n8n workflow `Quran – catalog`.

If GitHub can't be reached, or the fetched data fails the same checks, n8n uses the last good copy it stored.
