import { InsuranceDemo } from "../../ui/demos.tsx";
import { Ranges } from "../../ui/charts.tsx";
import { French, Part, Shot, Table } from "../../ui/bits.tsx";
import { contact, site } from "../../site.ts";
import type { Project } from "../types.ts";

const github = `${contact.github}/fremtpl2-insurance`, doc = (p: string) => `${github}/blob/main/${p}`;
export const premiums = [{ name: "Average policy", lo: 167, hi: 228 }, { name: "New vehicle", lo: 173, hi: 761 }];
const Claims = () => <svg className="claims" viewBox="0 0 38 19" role="img" aria-label="361 squares, one per 100 claims. 97 of them, 26.8%, have no recorded amount.">
  {Array.from({ length: 361 }, (_, i) => { const no = i * 140 % 361 < 97, c = i % 38, r = Math.floor(i / 38) * 1.9; return <rect key={i} x={c + .14} y={r + .14} width={.72} height={1.4} className={no ? "no" : "yes"} />; })}</svg>;
const Row = () => <figure><Ranges rows={premiums} max={800} ticks={[0, 200, 400, 600, 800]} unit="annual pure premium, in the dataset's unspecified unit" /><figcaption>Left: missing claims cost nothing. Right: they cost as much as the others.</figcaption></figure>;
const Figure = () => <figure><Claims /><p className="key"><span><i className="yes" />amount recorded</span><span><i className="no" />no amount</span></p>
  <figcaption>Each mark is 100 claims, 36,102 in all. 9,658 of them have no recorded amount. The missing ones are spread out for display.</figcaption></figure>;

export const project: Project = {
  id: "003", slug: "fremtpl2-insurance", order: 2, title: "Pricing 678,013 car insurance policies", shortTitle: "Insurance pricing", category: "Insurance pricing and data engineering",
  description: "26.8% of claims have no recorded amount. Two plausible assumptions produce annual pure premiums of 167 and 228 in the dataset's unspecified monetary units.",
  question: "More than one claim in four has no recorded amount. So what should the insurance cost?",
  metric: "9,658 claims without amounts",
  result: "26.8% of claims have no recorded amount. Two plausible assumptions produce annual pure premiums of 167 and 228 in the dataset's unspecified monetary units.",
  assumption: { label: "Key assumption", text: "Whether a claim with no amount cost nothing, or as much as the others. This data can't settle it, so I report both." },
  dataset: "freMTPL2, 678,013 French motor policies covering 358,360 policy-years", provenance: { label: "freMTPL2 on OpenML", url: "https://www.openml.org/d/41214" },
  method: "SQL and dbt pipeline with 14 data tests, then Poisson and Gamma GLMs.", baselines: "LightGBM on the same test set.", evaluation: "Gini score with bootstrap intervals, and 20 more train/test splits.",
  limitations: [
    "Neither assumption about the missing amounts can be proven from this data. The gap between 167 and 228 is uncertainty about the data, and no confidence interval covers it.",
    "The GLM's Gini score moves a lot with the split: from 0.180 to 0.430 over 20 splits, with a median of 0.296.",
    "On the reference test set the GLM predicts 14.4% more than was observed. Over the 20 splits that ratio runs from 0.72 to 1.35, so the bias isn't established.",
    "A pure premium leaves out fees, margin and taxes.",
  ],
  stack: ["SQL", "dbt", "DuckDB", "Python", "LightGBM", "Power BI"], github,
  links: [{ label: "Interactive site", url: `${site.companions}/fremtpl2-insurance/`, language: "French" }, { label: "Pricing note", url: doc("reports/note_tarifaire.md"), language: "French" }, { label: "Evaluation", url: doc("reports/evaluate.md"), language: "French" }, { label: "GLM or LightGBM", url: doc("reports/lgbm.md"), language: "French" }],
  reproduce: { text: "The repository's README lists the commands, from the OpenML download to the exported site." }, share: "/img/share-fremtpl2-insurance.png",
  Row, Figure, Demo: InsuranceDemo,
  Body: () => <>
    <Part h="The question"><p>The pure premium is what a policy costs the insurer over a year, before fees and margin. To estimate it you need to know what claims cost. Here, 9,658 of the 36,102 claims have no amount. The file says they happened, but not what they cost.</p></Part>
    <Part h="Method"><ul>
      <li>Loaded the data into DuckDB and transformed it with dbt, with 14 data tests.</li>
      <li>Priced policies with two GLMs: Poisson for how often claims happen, Gamma for how much they cost.</li>
      <li>Capped large claims at the 99th percentile and shared the excess equally between claims with an amount.</li>
      <li>Compared the GLMs with LightGBM on the same test set, then refitted the GLMs on 20 other splits.</li>
      <li>Published the results as a Power BI report and an interactive 3D site<French />.</li></ul></Part>
    <Part h="Findings">
      <p><strong>The doubt is largest for new vehicles.</strong> Their premium is 173 under one assumption and 761 under the other, because 77.3% of their claims have no amount.</p>
      <p><strong>Young drivers claim more.</strong> Drivers aged 18 to 25 have 1.7 times the average claim frequency.</p>
      <p><strong>LightGBM ranks risk better, but I kept the GLM for the price.</strong> With the GLM you can read the weight of each factor and explain it to a customer, so LightGBM serves as a check.</p>
      <Table caption="How well each model ranks risk, on the same test set" head={["Model", "Gini score", "95% interval"]} rows={[["GLM, used for the price", "0.260", "0.177 to 0.334"], ["LightGBM, used as a check", "0.323", "0.246 to 0.393"]]} />
      <p>The two intervals overlap, but they come from the same policies. Measured directly, the difference is 0.063, with an interval of 0.012 to 0.118.</p>
      <Shot src="/img/fremtpl2-report.png" w={1161} h={653} alt="Power BI report showing the two pure premiums, 167 and 228, claim frequency by driver age, and the gap between assumptions by vehicle age" caption="The summary page of the Power BI report, in French." /></Part>
  </>,
};
