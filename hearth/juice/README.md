# Juice Studio on Hearth

Elara, running at a plain URL with Claude closed.

`index.html` and `ignite-data.js` are Jason's Juice Studio, essentially
unchanged: **21 lines differ** from `../vendor/juice/`, and all of them are in
the block that used to call `claude.use`. Her voice, her life system, the
commission loop, the timer, the verdict, the gallery, the heatmap, the skills
ledger and the bond are all exactly as he wrote them.

`hearth-adapters.js` replaces the Claude artifact runtime:

| She calls | Now backed by |
| --- | --- |
| `sample(prompt)`, `sample.json(prompt, {images})` | `/api/hearth` op `elara`: Compass facts, standing rules and the style filter wrapped around her own persona |
| `db.collection(x).onSnapshot`, `db.doc(x).set/update` | Hearth sync on the passphrase, merged per document in `functions/sync.js` |
| `assets.upload(blob)` | **not yet.** `S.assets` is null, which disables the sprite upload UI she already guards |

## Still to do

- **Assets.** Sprite frames and gallery photos. Her 12 existing images live in
  the artifact's asset store and need migrating, and new uploads need
  somewhere to go. Firebase Storage is the answer; nothing here depends on it
  working first.
- **The sync phrase.** Set it in Hearth's settings and this app picks it up:
  both read `hearth.synckey.v1`. Without it she talks but forgets, and says so
  in the banner.

## Things worth knowing before changing this

- **Do not emit snapshots on every push.** Each push echoes its merged result
  back. Emitting unconditionally fires her snapshot handlers, re-renders, and
  any render that writes starts the cycle again. `adopt()` compares before
  emitting, and that is load-bearing.
- **The first emit is asynchronous**, like the real database. Emitting
  synchronously runs the callback before the caller holds the unsubscribe
  handle.
- **`commission` is her word for the assigned artwork**, not paid work. It is
  declared as reclaimed vocabulary in `companions/elara.json`, otherwise the
  style filter rejects her best lines as monetization talk.
- The backup export uses a plain download link, which works in a browser tab
  and did not inside the artifact.
