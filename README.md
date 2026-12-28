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
| `js/site.js` | Scroll-drawn ECG line in the header, results table, robot views, project filter, résumé printer, Find (Ctrl K), contact note |
| `js/marathi-model.js` | Runs the Marathi classifier in the browser, using `assets/model/` (derived from L3Cube-MahaSent, a research dataset) |
| `js/body.js` | The 3D body, whose heart beats at a tapped pulse. Model from BodyParts3D, CC BY 4.0: keep the credit line under it |
| `js/levora.js` | The Levora study-room preview. Uses the same 3D body |
| `assets/` | Images and the Anek typeface (Ek Type, SIL Open Font License) |

## Common edits

- **Add a project:** copy an `<li>` in `#wall`, with a screenshot or a drawing, give it a new `id`, and set `data-tags` to any of `health`, `ml`, `web`. The filter and Find pick it up.
- **Page colour:** the header, hero and contact section use `--tint` in `styles.css`. Blue is the default, and each paper colour sets its own page, tile and drawing colours.
- **Share image:** `assets/share.jpg` (1200 × 630) is what shows when the link is posted. Remake it if the hero changes.
- **Updated date:** also change `lastmod` in `sitemap.xml`.
- **IIT Bombay photos:** originals live in `assets/IITB/`, which git and Vercel ignore. The site uses the smaller `assets/work/iitb-*.webp` copies.
- **Certificates:** put the image in `assets/certificates/` and copy an `<li>` in `#hand`. The fan spaces itself for any number of cards. Keep images landscape, about 1100 × 845.
- **Brain scans:** the demo shows the answers saved in the GitHub notebook. It does not run the model.
- **Your photo:** `assets/harsh.webp` is a cutout with a transparent background, 1000 × 942.
- **Résumé:** replace `assets/Harsh_Resume-1.pdf`, keeping the name. Then remake the picture the recorder prints: `pdftoppm -r 130 -png -singlefile assets/Harsh_Resume-1.pdf resume`, and save `resume.png` as `assets/resume.webp`.
- **Real robot photos:** replace the `assets/vasuki-*.webp` files, then update the caption in `index.html` and the descriptions in `js/site.js`. The current images are AI-generated concept renders and are labelled that way.

## Deploy

Upload this folder to Vercel, Netlify or GitHub Pages. There is no build command.
# Harsh-Pawar-Portfolio
