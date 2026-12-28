# Homepage pictures

These files in `public/home` are temporary. Replace a file with one of the same name and the homepage uses it.
Everything else on the homepage (artwork, collections, banners, studio photographs) comes from the dashboard.

| File | Used for | Best size |
| --- | --- | --- |
| `hero-easel.webp` | The scene at the top | 2400 × 1600 |
| `easel-default.webp` | The painting on the easel when the store has no artwork yet | 1200 × 1030 |
| `studio.webp` | "Our Studio & Process", and the artist section until a photograph is added in the dashboard | 1800 × 900 |
| `brush.webp` | The brush beside "A Painting, Your Way" | 900 × 1200, see-through background |
| `stroke-gold.webp`, `stroke-green.webp` | Paint strokes behind the sections | 1000 × 300, see-through background |
| `canvas.webp` | The canvas grain behind the page | 256 × 256, repeats |

The easel in the hero has a **blank white canvas**. The website lays real paintings over it. If the new scene
has its canvas in another place, change the four corners in `.hm-easel` and the box in `.hm-slide` in
`src/components/site/store.css`.

The hero, studio and brush pictures are original renders made with CC0 models from Poly Haven and CC0 paintings from
the Cleveland Museum of Art. The strokes and the grain were drawn for this site.
The headings use Source Serif 4 and the handwriting is Allison, both under the SIL Open Font License 1.1.
