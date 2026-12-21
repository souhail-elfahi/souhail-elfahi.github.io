---
title: Pricing 678,013 car insurance policies
summary: More than one claim in four has no recorded cost. Depending on what you assume about those claims, the average policy costs 167 or 228 a year to cover.
categories: [Data Science, Machine Learning, Data Engineering]
stack: [SQL, dbt, DuckDB, Python, LightGBM, Power BI]
weight: 10
brief:
  problem: "26.8% of the claims in the data have no recorded cost, so the price of a policy is uncertain."
  did: "Built the pipeline in SQL and dbt, priced the risk with GLMs, checked them against LightGBM and published a Power BI report."
  result: "The average policy costs 167 or 228 a year to cover, depending on one assumption. I show both, and where the gap is widest."
demo: insurance
links:
  - {name: Interactive site (French), url: "https://souhail-elfahi.github.io/fremtpl2-insurance/"}
  - {name: Code, url: "https://github.com/souhail-elfahi/fremtpl2-insurance"}
---
## The question

The pure premium is what a policy costs the insurer over a year, before fees and margin. To estimate it you need to know what claims cost. In this dataset, 9,658 of the 36,102 claims (26.8%) have no amount. The file says they happened, but not what they cost. So what should the insurance cost?

## Data

freMTPL2 is a public dataset of 678,013 French motor policies, loaded from OpenML. Amounts are in the source's own unit, which it doesn't specify.

## Method

- Loaded the data into DuckDB and transformed it with dbt, with 14 data tests.
- Priced policies with two GLMs: Poisson for how often claims happen, Gamma for how much they cost.
- Compared the GLMs with LightGBM on the same test set.
- Refitted the GLMs on 20 different train/test splits to see how stable the results are.
- Published the results as a Power BI report and an interactive 3D site.

## Findings

| Assumption about claims with no amount | Pure premium |
|---|---|
| They cost nothing | 167 |
| They cost the same as the others | 228 |

Nothing in the data settles which one is right, so I show both.

- **The doubt is largest for new vehicles.** Their premium is 173 under one assumption and 761 under the other, because 77% of their claims have no amount.
- **Young drivers claim more.** Drivers aged 18 to 25 have 1.7 times the average claim frequency.
- **LightGBM ranks risk better, but I kept the GLM for the price.** The Gini score is 0.323 for LightGBM and 0.260 for the GLM. With the GLM you can read the weight of each factor and explain it to a customer, so LightGBM serves as a check.

![Power BI report showing the two pure premiums, 167 and 228, claim frequency by driver age, and the gap between assumptions by vehicle age](/img/fremtpl2-report.png "The summary page of the Power BI report, in French.")

## Limitations

- Neither assumption about the missing amounts can be proven from this data.
- The GLM's Gini score moves a lot with the split: from 0.180 to 0.430 over 20 splits.
