import figures from "../../data/figures.json";
import { PayGapDemo } from "../../ui/demos.tsx";
import { Plot } from "../../ui/charts.tsx";
import { Part, Table } from "../../ui/bits.tsx";
import { contact, site } from "../../site.ts";
import type { Project } from "../types.ts";

const { sizes, curves } = figures.paygap, github = `${contact.github}/pay-gap-signal-or-noise`, p0 = (v: number) => `${Math.round(v * 100)}%`;
const six = (["0|0.08", "0|0.1", "0|0.12"] as const).map(k => p0(curves[k][1]));
const Row = () => <figure><Plot dots xs={sizes} max={.4} yTicks={[0, .2, .4]} height={190} unit={p0} x="people in the team" y="chance of a gap of 5% or more" ticks={[4, 10, 20, 30, 50]}
  lines={[{ name: "no real gap, pay dispersion 10%", v: curves["0|0.1"] }]} label={`With no real gap, the chance falls from ${p0(curves["0|0.1"][0])} at 4 people to ${p0(curves["0|0.1"][7])} at 50.`} /><figcaption>Synthetic teams, 200,000 per point.</figcaption></figure>;
const Figure = () => <figure><Plot xs={sizes} max={.4} yTicks={[0, .2, .4]} height={250} unit={p0} x="people in the team" y="chance of a gap of 5% or more, with no real gap" ticks={[4, 10, 15, 20, 30, 50]}
  lines={[{ name: "dispersion 12%", v: curves["0|0.12"], style: "dash" }, { name: "10%, the default", v: curves["0|0.1"] }, { name: "8%", v: curves["0|0.08"], style: "dot" }]}
  label={`False signals by team size at three levels of pay dispersion. At 6 people: ${six[0]} at a dispersion of 8%, ${six[1]} at 10% and ${six[2]} at 12%.`} />
  <figcaption>The more pay varies inside a team, the more often chance alone crosses 5%. At 6 people: {six[0]}, {six[1]} and {six[2]} for a dispersion of 8%, 10% and 12%.</figcaption></figure>;

export const project: Project = {
  id: "004", slug: "pay-gap", order: 4, title: "Pay gap: signal or noise?", shortTitle: "Pay gap", category: "Statistics",
  description: "With no real gap, 28% of simulated 6-person teams still show a gender pay gap of 5% or more. A Monte Carlo study of small categories, on synthetic data.",
  question: "In a category of 4 to 10 people, is an observed 5% gender pay gap a signal or noise?",
  result: "Often noise. With no real gap, 28% of simulated 6-person teams still show a gap of 5% or more. At 30 people, 10% do.",
  assumption: { label: "Key assumption", text: "All data is synthetic. Pay varies by 10% around its expected level unless stated otherwise." },
  dataset: "Synthetic teams, and a fictional company of 250 people with a planted gap", provenance: { label: "Simulation results", url: `${github}/blob/main/results/simulation.csv` },
  method: "Monte Carlo with 200,000 teams per point, a three-state rule and an Oaxaca-Blinder decomposition.", baselines: "The plain rule: 5% or more means alert.", evaluation: "False alarms and real gaps flagged across 1,000 synthetic companies.",
  limitations: ["All company data is synthetic.", "Keeping only robust results also flags fewer real gaps, and 53% of its alerts are still false.", "The tool helps prioritise the analysis. It does not replace the legal obligation, which applies to the published gap."],
  stack: ["Python", "R", "Monte Carlo", "Apps Script"], github,
  links: [{ label: "Draw your own teams", url: `${site.companions}/pay-gap-signal-or-noise/` }], references: [{ label: "Directive (EU) 2023/970 on pay transparency", url: "https://eur-lex.europa.eu/eli/dir/2023/970/oj" }],
  reproduce: { text: "From the repository root, with Python 3.13. The R check needs the oaxaca package.", code: "python -m pip install -r requirements.txt\npython run_all.py" }, share: "/img/share-pay-gap.png",
  Row, Figure, Demo: PayGapDemo,
  Body: () => <>
    <Part h="The question"><p>Directive (EU) 2023/970 requires companies with 250 or more employees to publish gender pay gap indicators. A gap of at least 5% in a category of workers, not justified by objective criteria and not corrected within six months, triggers a joint pay assessment.</p><p>Many categories are small. I wanted to know how often chance alone crosses that line.</p></Part>
    <Part h="Method"><ul><li>Simulated teams of 4 to 50 people with and without a true gap, at three levels of pay dispersion.</li><li>Built a fictional company of 250 people with a planted gap, so the true answer is known.</li><li>Replaced the rule “5% or more means alert” with three states: robust, too few people to conclude, below 5%.</li><li>Decomposed the gap with Oaxaca-Blinder, in Python and in R.</li><li>Shipped the rule as a Google Sheets tool.</li></ul></Part>
    <Part h="Findings">
      <p><strong>Chance alone crosses the line.</strong> With no real gap, 28% of simulated 6-person teams show a gap of 5% or more. At 30 people, 10% still do.</p>
      <p><strong>Small gaps on paper don't prove equal pay.</strong> With a true 7% gap, 30% of 30-person categories still show less than 5%.</p>
      <p><strong>The three-state rule trades alarms for misses.</strong></p>
      <Table caption="Average per company, across 1,000 synthetic companies" head={["Rule", "False alarms", "Real gaps flagged"]} rows={[["Every gap of 5% or more", "6.6", "2.9"], ["Robust results only", "1.2", "1.0"]]} /></Part>
  </>,
};
