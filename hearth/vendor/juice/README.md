# Juice Studio, vendored

Pulled from the Claude artifact `XCtTYEE8RFGBJ5HjJx2KBQ`, version
`1795143687-541d`, on 2026-12-11. Jason's own app. Unmodified.

`index.html` is the whole app: Elara, her life system, the commission loop, the
timer, photo verdict, gallery, heatmap, skills ledger and bond.
`ignite-data.js` is Ignite's data, already folded in there: 238 tasks, 135
words, 20 constraints, 16 traditional and 14 digital tools, the category
groups, the three emphasis presets and the palette generator.

It is here as the source for the merge, not as something to run. It cannot run
outside Claude: it reaches the Claude artifact runtime in about 29 places and
without it nothing is stored. The plan is three adapters presenting the same
shapes, so this code runs unchanged:

| It calls | Adapter |
| --- | --- |
| `sample(prompt)` / `sample.json(prompt)` | `/api/hearth`, with the Compass, hard rules and style filter around her persona |
| `db.collection(x).onSnapshot`, `db.doc(x).set/update` | Hearth's sync, Firestore behind the function |
| `assets.upload(blob)` | Firebase, for her sprite frames |

Collections it uses: `sessions`, `checkins`, `drops`, `life`, `meta`.

Keep this copy pristine. Adapter work goes elsewhere, so the diff against the
original stays readable.
