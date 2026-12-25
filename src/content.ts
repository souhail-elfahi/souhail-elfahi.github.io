export type Arch = "transformer" | "vision" | "diffusion" | "econometrics";
export type Mode = "theory" | "deep" | "experimental" | "academic";
export type Slug = "live-model" | "lasso-ridge" | "stagehunt" | "fremtpl2-insurance" | "pay-gap";

export const LINKEDIN = "https://www.linkedin.com/in/souhail-elfahi";
export const GITHUB = "https://github.com/souhail-elfahi";

export type Project = {
  slug: Slug; no: string; title: string; field: "model" | "lasso" | "stagehunt" | "pricing" | "paygap";
  question: string; method: string; dataset: string; result: string; stack: string[]; github: string; site?: { label: string; url: string };
  axes: [string, string, string]; prompt: string; description: string;
};

export const projects: Project[] = [
  {
    slug: "lasso-ridge", no: "001", field: "lasso",
    title: "Why cross-validated LASSO misses the true model",
    question: "Can LASSO and Ridge find the variables that matter when the candidates are correlated with each other?",
    method: "Monte Carlo. 4 relevant variables hidden among 9, in 14 configurations of 400 runs each, against OLS and an oracle.",
    dataset: "Simulated, so the true model is known. 50 or 500 observations.",
    result: "Tuned by cross-validation, LASSO found exactly the right variables in only 3% to 9% of samples.",
    stack: ["R", "glmnet", "Monte Carlo"],
    github: `${GITHUB}/lasso-ridge-monte-carlo`,
    axes: ["penalty, 1× to 60×", "simulated dataset", "variables kept"],
    prompt: "looks for the best prediction rather than the true model . ridge doesn't select at all .",
    description: "LASSO is often used to pick the right variables automatically. In my simulations, it found exactly the right ones in only 3% to 9% of samples.",
  },
  {
    slug: "stagehunt", no: "002", field: "stagehunt",
    title: "StageHunt, a pipeline that finds internships",
    question: "Offers were spread over several sites, often posted twice, and most didn't fit. Can a pipeline do the searching and sorting?",
    method: "Collect, clean, merge duplicates, score from 0 to 100, sync to Google Sheets, notify on Telegram.",
    dataset: "Internship offers from LinkedIn and Indeed, France.",
    result: "It runs five times a day and sends only the new offers, best score first within each area.",
    stack: ["Python", "Google Sheets API", "Apify", "Telegram", "pytest"],
    github: `${GITHUB}/stagehunt`,
    axes: ["offer title", "offer title", "similarity"],
    prompt: "duplicates across job sites , scores each one against my profile and sends me the new",
    description: "Finds data internships in France five times a day, merges duplicates across job sites, scores each one against my profile and sends me the new ones on Telegram.",
  },
  {
    slug: "fremtpl2-insurance", no: "003", field: "pricing",
    title: "Pricing 678,013 car insurance policies",
    question: "26.8% of the claims have no recorded cost. So what should the insurance cost?",
    method: "SQL and dbt pipeline with 14 data tests, Poisson and Gamma GLMs, checked against LightGBM and refitted on 20 splits.",
    dataset: "freMTPL2, 678,013 French motor policies, from OpenML.",
    result: "The average policy costs 167 or 228 a year to cover, depending on one assumption. I show both.",
    stack: ["SQL", "dbt", "DuckDB", "Python", "LightGBM", "Power BI"],
    github: `${GITHUB}/fremtpl2-insurance`,
    site: { label: "Interactive site (French)", url: "https://souhail-elfahi.github.io/fremtpl2-insurance/" },
    axes: ["bonus-malus", "driver age", "claim frequency"],
    prompt: "assume about those claims , the average policy costs 167 or 228 a year to cover",
    description: "More than one claim in four has no recorded cost. Depending on what you assume about those claims, the average policy costs 167 or 228 a year to cover.",
  },
  {
    slug: "pay-gap", no: "004", field: "paygap",
    title: "Pay gap: signal or noise?",
    question: "In a category of 4 to 10 people, is an observed 5% gender pay gap a signal or noise?",
    method: "Monte Carlo on teams of 4 to 50 people, a three-state decision rule and an Oaxaca-Blinder decomposition.",
    dataset: "Synthetic: a fictional company of 250 people with a planted gap, so the true answer is known.",
    result: "With no real gap, 28% of simulated 6-person teams still show a gap of 5% or more. At 30 people, 10% do.",
    stack: ["Python", "R", "Monte Carlo", "Apps Script"],
    github: `${GITHUB}/pay-gap-signal-or-noise`,
    site: { label: "Draw your own teams", url: "https://souhail-elfahi.github.io/pay-gap-signal-or-noise/" },
    axes: ["team size", "true gap with pay dispersion", "chance of a 5% gap"],
    prompt: "no real gap , 28% of simulated 6-person teams show a gap of 5% or more .",
    description: "With no real gap, 28% of simulated 6-person teams still show a gender pay gap of 5% or more. A Monte Carlo study of small categories.",
  },
  {
    slug: "live-model", no: "005", field: "model",
    title: "The transformer on this page",
    question: "What does attention do, word by word, while a model predicts?",
    method: "A 3-layer, 4-head transformer trained in PyTorch, then run in plain JavaScript in your browser. The cursor adds a bias to its attention scores.",
    dataset: "604 words, the text of this site.",
    result: "35,264 parameters and a training loss of 0.085. It has memorised its text, which makes every push from the cursor easy to see.",
    stack: ["PyTorch", "JavaScript", "Three.js", "GLSL"],
    github: `${GITHUB}/souhail-elfahi.github.io`,
    axes: ["random direction 1", "random direction 2", "training loss"],
    prompt: "deep learning , in pytorch , which i'm teaching myself alongside a data science master's in lille",
    description: "A small transformer, trained on the text of this site and running in your browser. Move the cursor to steer its attention.",
  },
];
export const bySlug = Object.fromEntries(projects.map(p => [p.slug, p])) as Record<Slug, Project>;

export const archs: { id: Arch; label: string; note: string; hint: string }[] = [
  { id: "transformer", label: "Transformer", note: "3 layers, 4 heads, 16 words. Each spoke is a word, each block one of its 32 activations.", hint: "Move across to push attention toward a word." },
  { id: "vision", label: "Vision", note: "Fixed edge filters, not trained. The input image is the selected experiment's data.", hint: "Move to shine a light on the input." },
  { id: "diffusion", label: "Diffusion", note: "The selected experiment's data, drowned in noise step by step.", hint: "Move across to choose the noise level." },
  { id: "econometrics", label: "Econometrics", note: "Least squares through the selected experiment's data. Threads are residuals.", hint: "Your cursor is one heavy observation. Drag the plane." },
];

export type ModeSpec = {
  id: Mode; label: string; colour: string; accent: string; weight: number; tau: number; collection: Slug[]; line: string;
};
export const modes: ModeSpec[] = [
  { id: "theory", label: "Theory", colour: "White", accent: "#f1ede2", weight: 300, tau: .5, collection: ["live-model", "lasso-ridge", "pay-gap"], line: "Experiments where the true answer is known in advance." },
  { id: "deep", label: "Deep learning", colour: "Blue", accent: "#4d86ff", weight: 420, tau: 1, collection: ["live-model"], line: "Neural networks." },
  { id: "experimental", label: "Experimental", colour: "Red", accent: "#ff3b2a", weight: 720, tau: 2, collection: ["fremtpl2-insurance", "stagehunt", "live-model"], line: "Real data, running systems." },
  { id: "academic", label: "Academic", colour: "Gray", accent: "#a5a49f", weight: 200, tau: 1.4, collection: ["lasso-ridge", "fremtpl2-insurance", "pay-gap"], line: "Statistics and econometrics." },
];
export const modeById = Object.fromEntries(modes.map(m => [m.id, m])) as Record<Mode, ModeSpec>;
