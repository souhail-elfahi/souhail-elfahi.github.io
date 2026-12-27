import figures from "../../data/figures.json";
import { LassoDemo } from "../../ui/demos.tsx";
import { Kept, Strip } from "../../ui/charts.tsx";
import { Part, Table } from "../../ui/bits.tsx";
import { contact } from "../../site.ts";
import type { Project } from "../types.ts";

const github = `${contact.github}/lasso-ridge-monte-carlo`;
/** results/main_grid.csv, exact_recovery, in file order. tests/site.test.mjs checks the range the text quotes. */
export const recovery = [.045, .0775, .0725, .0575, .03, .0625, .03, .0325, .0925, .0525, .07, .075, .0825, .08];
const truth = 15, bits = figures.lasso.chosen, exact = bits.filter(b => b === truth).length;
const Row = () => <figure><Kept bits={bits} label={`${bits.length} simulated datasets, one per column. LASSO keeps the 4 relevant variables nearly every time, and some of the 5 irrelevant ones in most columns. ${exact} columns are exactly right.`} />
  <p className="key"><span><i className="on" />relevant, kept</span><span><i className="noise" />irrelevant, kept</span></p><figcaption>{bits.length} simulated datasets, one per column. A mark under a column means exactly right: {exact} here.</figcaption></figure>;
const Figure = () => <figure><p className="big-label">How often LASSO found exactly the right variables</p><Strip values={recovery} label="14 configurations. LASSO found exactly the right variables in 3% to 9.25% of samples in every one." /><figcaption>One dot per configuration of the thesis, 14 in all, 400 samples each.</figcaption></figure>;

export const project: Project = {
  id: "001", slug: "lasso-ridge", order: 3, title: "Why cross-validated LASSO misses the true model", shortTitle: "LASSO and Ridge", category: "Econometrics",
  description: "LASSO is often used to pick the right variables automatically. In my simulations, tuned by cross-validation, it found exactly the right ones in only 3% to 9% of samples.",
  question: "Can LASSO and Ridge find the variables that matter when the candidates are correlated with each other?",
  metric: "5,600 simulated samples",
  result: "Tuned by cross-validation, LASSO found exactly the right variables in only 3% to 9% of samples.",
  assumption: { label: "Key assumption", text: "The data is simulated, so the true model is known: 4 relevant variables, all with a coefficient of 1, among 9 candidates." },
  dataset: "Simulated, 50 or 500 observations per sample", provenance: { label: "Results of the 14 configurations", url: `${github}/blob/main/results/main_grid.csv` },
  method: "Monte Carlo: 14 configurations, 400 samples each.", baselines: "OLS on all candidates, and an oracle that already knows the right variables.", evaluation: "Exact recovery, irrelevant variables kept, and mean squared error.",
  limitations: ["All true coefficients equal 1. Weaker effects would probably be harder to find, but I didn't test that.", "These are simulations of specific configurations, not a mathematical proof. The best penalty depends on the design, so there is no multiplier to copy."],
  stack: ["R", "glmnet", "Monte Carlo"], github, links: [],
  reproduce: { text: "In R 4.3 or later with glmnet. It takes about 10 minutes, and a fixed seed gives the same numbers.", code: "Rscript scripts/01_run_simulation.R\nRscript scripts/02_make_figures.R" }, share: "/img/share-lasso-ridge.png",
  Row, Figure, Demo: LassoDemo,
  Body: () => <>
    <Part h="The question"><p>With real data you can't check whether LASSO picked the right variables, because you never know the true model. So I simulated data where I do.</p><p>This project comes from my M1 thesis in Applied Econometrics at Université de Lille.</p></Part>
    <Part h="Method"><ul><li>Hid 4 relevant variables among 9 candidates.</li><li>Tested 14 configurations: three correlation structures, several correlation levels, and samples of 50 or 500. Each one ran 400 times.</li><li>Compared LASSO and Ridge, both tuned by 5-fold cross-validation, with plain OLS and with an “oracle” that already knows the right variables.</li></ul></Part>
    <Part h="Findings">
      <p><strong>LASSO keeps too much.</strong> It nearly always keeps the 4 relevant variables, but it also keeps about 2 to 3 of the 5 irrelevant ones. Going from 50 to 500 observations doesn't fix it.</p>
      <p><strong>The cause is the penalty, not the correlation.</strong> With 200 observations and a correlation of 0.6, a penalty roughly 20 to 40 times stronger would select almost perfectly. Cross-validation doesn't choose it, because it looks for the best prediction rather than the true model. You can check this with the slider above.</p>
      <p><strong>Ridge doesn't select at all.</strong> It keeps all 9 candidates every time, as its penalty implies.</p>
      <p><strong>Correlation costs precision.</strong> The table is for 50 observations, with each relevant variable correlated with an irrelevant one.</p>
      <Table caption="Mean squared error on the 4 relevant coefficients" head={["Correlation", "LASSO", "Ridge", "OLS", "Oracle"]} rows={[["0.3", "0.145", "0.134", "0.118", "0.097"], ["0.6", "0.169", "0.184", "0.154", "0.088"], ["0.9", "0.414", "0.474", "0.562", "0.092"]]} /></Part>
    <Part h="The live figure"><p>The figure above isn't the thesis grid. It reruns a separate design in JavaScript: 200 observations, a correlation of 0.6 between all variables and 5-fold cross-validation. I checked it against results computed in R with glmnet, and the rates agree within simulation error.</p></Part>
  </>,
};
