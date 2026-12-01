# Her art

Drop five PNGs in this folder and they replace the placeholder drawing:

| File | When she wears it |
| --- | --- |
| `idle.png` | Default. Pottering, lounging, nothing in particular |
| `concentrating.png` | Reading, sketching, thinking hard |
| `bored.png` | Lying about, sighing, doot da doo |
| `happy.png` | A small discovery, pleased with something |
| `curious.png` | When she asks how it is going, or to see it |

Rules:

- **`idle.png` is the switch.** The app probes for that one file. If it is not
  there, nothing is probed and you get the placeholder drawing. Once it is
  there, all five are used, so add them together.
- Roughly **square, around 400 by 400**, transparent background. It renders at
  104px wide on desktop and 84px on a phone, so detail below that is wasted.
- Keep her in the same position and scale across all five, or she will jump
  when the pose changes.
- PNG only, and keep each one well under a megabyte. They are served on every
  session, including over mobile data.

Her room, which the drawings should feel like they belong in, is described in
`companions/hearth.json` under `life.room`. Change that text and her noises
change with it, since the companion reads it when it invents what she is doing.
