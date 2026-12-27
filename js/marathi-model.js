/* The Marathi sentiment classifier, running in the browser.
   Same model as the Python version: TF-IDF (word 1-2 grams + character 3-5 grams)
   into logistic regression, trained on L3Cube-MahaSent. Loaded only when asked for. */
const META = {"counts": [30000, 30000], "idfScale": 0.00014196364300881232, "coefScale": 0.00010910226791055993, "intercept": [-1.3133773650436673, 1.8270866590539128, -0.5137092940087866]};

const clean = s => s.replace(/https?:\/\/\S+|www\.\S+/g, " ").replace(/@[\p{L}\p{N}_]+/gu, " ").replace(/#/g, " ").replace(/\s+/g, " ").trim();

// These two mirror scikit-learn's "word" and "char_wb" analyzers
const words = s => {
  const w = s.match(/[\p{L}\p{N}_]{2,}/gu) || [];
  return [...w, ...w.slice(1).map((x, i) => w[i] + " " + x)];
};
const chars = s => {
  const out = [];
  for (const word of s.split(/\s+/).filter(Boolean)) {
    const c = [" ", ...word, " "];
    for (let n = 3; n <= 5; n++) {
      out.push(c.slice(0, n).join(""));
      for (let i = 1; i + n <= c.length; i++) out.push(c.slice(i, i + n).join(""));
      if (c.length <= n) break;
    }
  }
  return out;
};

export function build(termText, buffer) {
  const terms = termText.split("\n"), N = terms.length, split = META.counts[0];
  const idf = new Uint16Array(buffer, 0, N), coef = new Int16Array(buffer, N * 2, N * 3);
  const index = [new Map(), new Map()];
  terms.forEach((t, i) => index[i < split ? 0 : 1].set(t, i));

  return text => {
    const s = clean(text).toLowerCase(), z = [...META.intercept];
    let known = 0;
    [words(s), chars(s)].forEach((grams, part) => {
      const tf = new Map();
      for (const g of grams) { const i = index[part].get(g); if (i !== undefined) tf.set(i, (tf.get(i) || 0) + 1); }
      let norm = 0;
      const vals = [...tf].map(([i, n]) => { const v = (1 + Math.log(n)) * idf[i] * META.idfScale; norm += v * v; return [i, v]; });
      norm = Math.sqrt(norm) || 1; known += vals.length;
      for (const [i, v] of vals) for (let k = 0; k < 3; k++) z[k] += v / norm * coef[k * N + i] * META.coefScale;
    });
    const top = Math.max(...z), e = z.map(v => Math.exp(v - top)), sum = e[0] + e[1] + e[2];
    return { known, p: e.map(v => v / sum) }; // negative, neutral, positive
  };
}

export async function load() {
  const at = f => fetch(new URL("../assets/model/" + f, import.meta.url)).then(r => { if (!r.ok) throw new Error(r.status); return r; });
  const [t, b] = await Promise.all([at("marathi-terms.txt").then(r => r.text()), at("marathi-weights.bin").then(r => r.arrayBuffer())]);
  return build(t, b);
}
