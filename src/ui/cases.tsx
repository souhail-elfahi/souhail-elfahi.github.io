import type { ReactNode } from "react";
import { history, loss } from "../data/model.json";
import type { Slug } from "../content";
import { DedupDemo, InsuranceDemo, LassoDemo, LineFigure } from "./demos";

const Shot = ({ src, alt, caption, w, h }: { src: string; alt: string; caption: string; w: number; h: number }) => <figure className="shot"><img src={src} alt={alt} width={w} height={h} loading="lazy" /><figcaption>{caption}</figcaption></figure>;
const Table = ({ head, rows }: { head: string[]; rows: string[][] }) => <div className="scroll" tabIndex={0} role="region" aria-label={head.join(", ")}><table><thead><tr>{head.map(h => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{rows.map(r => <tr key={r[0]}>{r.map((c, i) => i ? <td key={i}>{c}</td> : <th key={i} scope="row">{c}</th>)}</tr>)}</tbody></table></div>;
const S = ({ h, children }: { h: string; children: ReactNode }) => <section className="part"><h2>{h}</h2><div>{children}</div></section>;

export const cases: Record<Slug, { demo: ReactNode; body: ReactNode }> = {
  "lasso-ridge": {
    demo: <LassoDemo />,
    body: <>
      <S h="The question"><p>Can LASSO and Ridge find the variables that matter when the candidates are correlated with each other? With real data you can't check, because you never know the true model. So I simulated data where I do.</p><p>This project comes from my M1 thesis in Applied Econometrics at Université de Lille.</p></S>
      <S h="Method"><ul><li>Hid 4 relevant variables among 9 candidates.</li><li>Tested 14 configurations: three correlation structures, several correlation levels, and samples of 50 or 500. Each one ran 400 times.</li><li>Compared LASSO and Ridge, both tuned by 5-fold cross-validation, with plain OLS and with an “oracle” that already knows the right variables.</li></ul></S>
      <S h="Findings">
        <p><strong>LASSO keeps too much.</strong> It nearly always keeps the 4 relevant variables, but it also keeps about 2 to 3 of the 5 irrelevant ones. Going from 50 to 500 observations doesn't fix it.</p>
        <p><strong>The cause is the penalty, not the correlation.</strong> A penalty roughly 20 to 40 times stronger would select almost perfectly. Cross-validation doesn't choose it, because it looks for the best prediction rather than the true model. You can check this with the slider above.</p>
        <p><strong>Ridge doesn't select at all.</strong> It keeps all 9 candidates every time, as its penalty implies.</p>
        <p><strong>Correlation costs precision.</strong> The table shows the mean squared error on the 4 relevant coefficients, with 50 observations and each relevant variable correlated with an irrelevant one.</p>
        <Table head={["Correlation", "LASSO", "Ridge", "OLS", "Oracle"]} rows={[["0.3", "0.145", "0.134", "0.118", "0.097"], ["0.6", "0.169", "0.184", "0.154", "0.088"], ["0.9", "0.414", "0.474", "0.562", "0.092"]]} /></S>
      <S h="The live figure"><p>The figure above reruns one of these designs in JavaScript: 200 observations and a correlation of 0.6 between all variables. I checked the port against the thesis results, which were computed in R with glmnet, and the rates agree within simulation error.</p></S>
      <S h="Limitations"><ul><li>All true coefficients equal 1. Weaker effects would probably be harder to find, but I didn't test that.</li><li>These are simulations of specific configurations, not a mathematical proof.</li></ul></S>
    </>,
  },
  stagehunt: {
    demo: <DedupDemo />,
    body: <>
      <S h="The problem"><p>I built this for my own internship search. Offers were spread over LinkedIn and Indeed, the same one often showed up on both, and most didn't fit. Tracking them by hand was slow, and follow-ups got forgotten. So I made a tool to do the searching, sorting and reminding.</p></S>
      <S h="How it works"><ol><li><strong>Collect.</strong> Every three hours from 8:00 to 20:00, it searches for new offers.</li><li><strong>Clean.</strong> It keeps internships with a data-related title and merges duplicates, even when the title or company name differs slightly between sites.</li><li><strong>Score.</strong> Each offer gets a score from 0 to 100 based on skills, type of job, place, pay and freshness.</li><li><strong>Sync.</strong> New offers go into a Google Sheet, which is backed up before every write. The tool fills its own columns and leaves my notes alone.</li><li><strong>Notify.</strong> New offers arrive on Telegram, with my priority area first.</li></ol>
        <Shot src="/img/stagehunt-cockpit.png" w={1416} h={629} alt="Dashboard in Google Sheets with daily and weekly goals, counts by application status, priority offers and an application funnel" caption="The dashboard tab, in French, with placeholder company names." /></S>
      <S h="Built to fail safely"><ul><li>If Google Sheets can't be reached, offers wait on disk and are added on the next run.</li><li>If LinkedIn says there are too many requests, the tool backs off for longer each time, then tries again with a single request.</li><li>The CV generator only uses facts I approved line by line. If a paragraph can't be traced back to them, the build stops.</li><li>It can pre-fill an application form, but it never sends one. I click Send.</li><li>11 test files run offline, with no API key and no real data.</li></ul></S>
      <S h="Limitations"><ul><li>It runs on Windows only and is built for the French market.</li><li>Scraping LinkedIn and Indeed is against their terms of use. I keep it to personal use at low volume.</li><li>It depends on unofficial endpoints, so a change on a job site can break a search.</li></ul><p>I built it with Claude Code, and it uses the open-source library <a href="https://github.com/speedyapply/JobSpy">JobSpy</a> for scraping.</p></S>
    </>,
  },
  "fremtpl2-insurance": {
    demo: <InsuranceDemo />,
    body: <>
      <S h="The question"><p>The pure premium is what a policy costs the insurer over a year, before fees and margin. To estimate it you need to know what claims cost. In this dataset, 9,658 of the 36,102 claims (26.8%) have no amount. The file says they happened, but not what they cost. So what should the insurance cost?</p></S>
      <S h="Data"><p>freMTPL2 is a public dataset of 678,013 French motor policies, loaded from OpenML. Amounts are in the source's own unit, which it doesn't specify.</p></S>
      <S h="Method"><ul><li>Loaded the data into DuckDB and transformed it with dbt, with 14 data tests.</li><li>Priced policies with two GLMs: Poisson for how often claims happen, Gamma for how much they cost.</li><li>Compared the GLMs with LightGBM on the same test set.</li><li>Refitted the GLMs on 20 different train/test splits to see how stable the results are.</li><li>Published the results as a Power BI report and an interactive 3D site.</li></ul></S>
      <S h="Findings"><Table head={["Assumption about claims with no amount", "Pure premium"]} rows={[["They cost nothing", "167"], ["They cost the same as the others", "228"]]} />
        <p>Nothing in the data settles which one is right, so I show both.</p>
        <p><strong>The doubt is largest for new vehicles.</strong> Their premium is 173 under one assumption and 761 under the other, because 77% of their claims have no amount.</p>
        <p><strong>Young drivers claim more.</strong> Drivers aged 18 to 25 have 1.7 times the average claim frequency.</p>
        <p><strong>LightGBM ranks risk better, but I kept the GLM for the price.</strong> The Gini score is 0.323 for LightGBM and 0.260 for the GLM. With the GLM you can read the weight of each factor and explain it to a customer, so LightGBM serves as a check.</p>
        <Shot src="/img/fremtpl2-report.png" w={1161} h={653} alt="Power BI report showing the two pure premiums, 167 and 228, claim frequency by driver age, and the gap between assumptions by vehicle age" caption="The summary page of the Power BI report, in French." /></S>
      <S h="Limitations"><ul><li>Neither assumption about the missing amounts can be proven from this data.</li><li>The GLM's Gini score moves a lot with the split: from 0.180 to 0.430 over 20 splits.</li></ul></S>
    </>,
  },
  "pay-gap": {
    demo: <LineFigure xs={["4", "6", "8", "10", "15", "20", "30", "50"]} max={.8} unit={v => `${Math.round(v * 100)}%`} xLabel="people in the team"
      label="Chance of observing a gap of 5% or more by team size. With no real gap it falls from 34% at 4 people to 5% at 50. With a true 7% gap it rises from 58% to 76%."
      lines={[{ name: "true gap of 7%", v: [.584, .604, .611, .626, .654, .671, .705, .756] }, { name: "no real gap", v: [.338, .283, .271, .233, .178, .148, .101, .049], accent: true }]}
      caption="How often a team shows a gap of 5% or more. 200,000 simulated teams per point." />,
    body: <>
      <S h="The question"><p>Directive (EU) 2023/970 requires companies with 250 or more employees to publish gender pay gap indicators. A gap of at least 5% in a category of workers, not justified by objective criteria and not corrected within six months, triggers a joint pay assessment.</p><p>In a category of 4 to 10 people, is an observed 5% gap a signal or noise?</p></S>
      <S h="Method"><ul><li>Simulated teams of 4 to 50 people with and without a true gap, at three levels of pay dispersion.</li><li>Built a fictional company of 250 people with a planted gap, so the true answer is known.</li><li>Replaced the rule “5% or more means alert” with three states: robust, too few people to conclude, below 5%.</li><li>Decomposed the gap with Oaxaca-Blinder, in Python and in R.</li><li>Shipped the rule as a Google Sheets tool.</li></ul></S>
      <S h="Findings">
        <p><strong>Chance alone crosses the line.</strong> With no real gap, 28% of simulated 6-person teams show a gap of 5% or more. At 30 people, 10% still do.</p>
        <p><strong>Small gaps on paper don't prove equal pay.</strong> With a true 7% gap, 30% of 30-person categories still show less than 5%.</p>
        <p><strong>The three-state rule trades alarms for misses.</strong> Averages per company, across 1,000 synthetic companies:</p>
        <Table head={["Rule", "False alarms", "Real gaps flagged"]} rows={[["Every gap of 5% or more", "6.6", "2.9"], ["Robust results only", "1.2", "1.0"]]} /></S>
      <S h="Limitations"><ul><li>All company data is synthetic.</li><li>Keeping only robust results also flags fewer real gaps, and 53% of its alerts are still false.</li><li>The tool helps prioritise the analysis. It does not replace the legal obligation, which applies to the published gap.</li></ul></S>
    </>,
  },
  "live-model": {
    demo: <LineFigure xs={["0", "", "", "", "1,250", "", "", "", "2,500"]} max={6} unit={v => v.toFixed(0)} xLabel="training step" label={`Training loss falls from ${history[0]} to ${loss} over 2,500 steps.`}
      lines={[{ name: "training loss", v: history, accent: true }]} caption={`Loss on batches of the training text. The final value on the whole text is ${loss}.`} />,
    body: <>
      <S h="The question"><p>Attention diagrams usually show a cartoon. I wanted to see the real thing: which words a model looks at while it predicts the next one, and what happens when you push it.</p></S>
      <S h="Method"><ul><li>A decoder-only transformer with 3 layers, 4 heads, 32 dimensions and a context of 16 words: 35,264 parameters.</li><li>Trained in PyTorch for 2,500 steps on 604 words, the text of this site.</li><li>Exported at half precision and rewritten in plain JavaScript. A test checks the two versions give the same output, to within 0.0001.</li></ul></S>
      <S h="What you are looking at"><ul><li>Each disc is a layer. Each spoke is a word, and each block on it is one of its 32 activations.</li><li>Each thread is an attention weight. The bright path starts at the predicted word and follows the strongest link back through every layer.</li><li>Your cursor adds a bias to the attention scores of the words it faces, before the softmax. That is why the predictions change.</li><li>The ground is the model's own training loss, measured on a 32 × 32 grid around the trained weights, along two random directions (<a href="https://arxiv.org/abs/1712.09913">Li et al., 2018</a>).</li></ul></S>
      <S h="Limitations"><ul><li>It has memorised its text. There is no held-out set, and it can't write anything new worth reading.</li><li>The ripples under the cursor are decoration. The shape of the ground is not.</li><li>In the other views, the vision filters are fixed and the diffusion noise is applied to real data. Neither is a trained network.</li></ul><p>This site and its model were built with Claude Code.</p></S>
    </>,
  },
};
