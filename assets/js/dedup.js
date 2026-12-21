// StageHunt's rule for "is this the same offer?", ported from dedup.py (classify).
const MAX_DAYS = 2, MIN_SIMILARITY = 0.8, MIN_TWIN_WORDS = 3;
const TAGS = new Set("stage stagiaire intern internship trainee h f x m".split(" "));
const STOP = new Set(("groupe group france sa sas sasu sarl se en de du des la le les et the and of ile paris lille " +
  "europe international holding consulting conseil solutions services service partners technologies technology tech " +
  "digital data financial finance informatiques informatique bank banque assurance assurances insurance capital " +
  "management systems").split(" "));
const ALIASES = { mobilize: "renault", boursorama: "societe generale" };

const words = t => String(t ?? "").normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase()
  .replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
export const normTitle = t => words(t).filter(w => !TAGS.has(w)).join(" ");
const normCity = l => words(String(l ?? "").split(",")[0]).join(" ");

function tokens(company) {
  const w = words(company), name = w.join(" ");
  const out = new Set(w.filter(x => !STOP.has(x) && x.length > 2));
  for (const [marker, group] of Object.entries(ALIASES))
    if (name.includes(marker) || name.includes(group)) out.add("@" + group);
  return out;
}

// Python's difflib.SequenceMatcher.ratio()
export function similarity(a, b) {
  const match = (alo, ahi, blo, bhi) => {
    let bi = alo, bj = blo, size = 0, prev = new Map();
    for (let i = alo; i < ahi; i++) {
      const row = new Map();
      for (let j = blo; j < bhi; j++) {
        if (a[i] !== b[j]) continue;
        const k = (prev.get(j - 1) || 0) + 1;
        row.set(j, k);
        if (k > size) { bi = i - k + 1; bj = j - k + 1; size = k; }
      }
      prev = row;
    }
    return size ? size + match(alo, bi, blo, bj) + match(bi + size, ahi, bj + size, bhi) : 0;
  };
  return a.length + b.length ? 2 * match(0, a.length, 0, b.length) / (a.length + b.length) : 1;
}

// Offers: { title, company, city, site }, plus the days between their two publication dates.
export function classify(a, b, days) {
  if (!normCity(a.city) || normCity(a.city) !== normCity(b.city)) return { verdict: null, why: "city" };
  const ta = normTitle(a.title), tb = normTitle(b.title);
  const ca = tokens(a.company), cb = tokens(b.company);
  const shared = [...ca].some(t => cb.has(t));
  if (ta && ta === tb && days <= MAX_DAYS) {
    if (shared) return { verdict: "merge", why: "title" };
    return ta.split(" ").length >= MIN_TWIN_WORDS ? { verdict: "twin", why: "company" } : { verdict: null, why: "generic" };
  }
  const same = ca.size > 0 && ca.size === cb.size && [...ca].every(t => cb.has(t));
  const score = similarity(ta, tb);
  if (days === 0 && a.site !== b.site && same && score >= MIN_SIMILARITY) return { verdict: "merge", why: "similar", score };
  if (ta && ta === tb) return { verdict: null, why: "days" };
  if (!same) return { verdict: null, why: "unrelated", score };
  return { verdict: null, why: score < MIN_SIMILARITY ? "different" : days ? "similar-days" : "site", score };
}
