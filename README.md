# Harsh Pawar, portfolio

Plain HTML, CSS and JavaScript. No build step, no dependencies, fonts included.

## Run it

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>. Opening `index.html` directly works too, except for the Marathi model.

## Where things are

| File | What it holds |
| --- | --- |
| `index.html` | All the words: projects, skills, background, contact |
| `styles.css` | All styling. Colours are at the top, in `:root` |
| `js/ecg.js` | The ECG strip, "Tap your pulse" and the paper colours |
| `js/site.js` | Results table, robot views, project filter, Find (Ctrl K), contact note |
| `js/marathi-model.js` | Runs the Marathi classifier in the browser, using `assets/model/` (derived from L3Cube-MahaSent, a research dataset) |
| `js/body.js` | The 3D body. Model from BodyParts3D, CC BY 4.0: keep the credit line under it |
| `assets/` | Images and the Anek typeface (Ek Type, SIL Open Font License) |

## Common edits

- **Add a project:** copy an `<li>` in `#projectList`, give it a new `id`, and set `data-tags` to any of `health`, `ml`, `web`. The filter and Find pick it up.
- **Your photo:** `assets/harsh.webp` is a cutout with a transparent background, 1000 × 942.
- **Résumé:** replace `assets/Harsh_Resume-1.pdf`, keeping the name.
- **Real robot photos:** replace the `assets/vasuki-*.webp` files, then update the caption in `index.html` and the descriptions in `js/site.js`. The current images are AI-generated concept renders and are labelled that way.

## Deploy

Upload this folder to Vercel, Netlify or GitHub Pages. There is no build command.
# Harsh-Pawar-Portfolio
