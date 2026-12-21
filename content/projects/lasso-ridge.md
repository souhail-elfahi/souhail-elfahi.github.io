---
title: Why cross-validated LASSO misses the true model
summary: LASSO is often used to pick the right variables automatically. In my simulations, it found exactly the right ones in only 3% to 9% of samples.
categories: [Statistics, Machine Learning]
stack: [R, glmnet, Monte Carlo]
weight: 30
brief:
  problem: "LASSO is used to pick variables, but with real data nobody can check whether it picked the right ones."
  did: "Simulated data where the answer is known: 14 configurations, 400 runs each, in R."
  result: "Tuned by cross-validation, LASSO found exactly the right variables in only 3% to 9% of samples."
demo: lasso
links:
  - {name: Code, url: "https://github.com/souhail-elfahi/lasso-ridge-monte-carlo"}
---
This project comes from my M1 thesis in Applied Econometrics at Université de Lille.

## The question

Can LASSO and Ridge find the variables that matter when the candidates are correlated with each other? With real data you can't check, because you never know the true model. So I simulated data where I do.

## Method

- Hid 4 relevant variables among 9 candidates.
- Tested 14 configurations: three correlation structures, several correlation levels, and samples of 50 or 500. Each one ran 400 times.
- Compared LASSO and Ridge, both tuned by 5-fold cross-validation, with plain OLS and with an "oracle" that already knows the right variables.

## Findings

**LASSO keeps too much.** It nearly always keeps the 4 relevant variables, but it also keeps about 2 to 3 of the 5 irrelevant ones. Going from 50 to 500 observations doesn't fix it.

**The cause is the penalty, not the correlation.** A penalty roughly 20 to 40 times stronger would select almost perfectly. Cross-validation doesn't choose it, because it looks for the best prediction rather than the true model. You can check this with the slider above.

**Ridge doesn't select at all.** It keeps all 9 candidates every time, as its penalty implies.

**Correlation costs precision.** The table shows the mean squared error on the 4 relevant coefficients, with 50 observations and each relevant variable correlated with an irrelevant one.

| Correlation | LASSO | Ridge | OLS | Oracle |
|---|---|---|---|---|
| 0.3 | 0.145 | 0.134 | 0.118 | 0.097 |
| 0.6 | 0.169 | 0.184 | 0.154 | 0.088 |
| 0.9 | 0.414 | 0.474 | 0.562 | 0.092 |

## The live figure

The figure at the top reruns one of these designs in JavaScript: 200 observations and a correlation of 0.6 between all variables. I checked the port against the thesis results, which were computed in R with glmnet, and the rates agree within simulation error.

## Limitations

- All true coefficients equal 1. Weaker effects would probably be harder to find, but I didn't test that.
- These are simulations of specific configurations, not a mathematical proof.
