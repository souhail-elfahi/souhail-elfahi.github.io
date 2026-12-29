"""The world the transformer learns from, and the best answer anyone could give in it.

A task is one unknown curve on [-1, 1] plus noise. Every kind of curve here is Gaussian once its
shape is fixed, so the exact Bayesian prediction is a finite mixture of Gaussians. That makes the
transformer's distance from the best possible predictor measurable, not guessed.
"""
import math

import torch

NOISE = [0.05, 0.1, 0.2]
EDGES = torch.linspace(-3.0, 3.0, 97, dtype=torch.float64)  # 96 bins; the outer two also hold the tails
FAMILIES = ["line", "smooth", "wiggly", "wave", "step"]
WAVES = [math.pi, 2 * math.pi, 3 * math.pi]
STEPS = [round(-0.6 + 0.15 * i, 2) for i in range(9)]
JITTER = 1e-6


def hypotheses():
    """(family, shape parameter, prior weight). Families are equally likely; shapes split their family's share."""
    out = [("line", None, 1.0), ("smooth", 0.5, 1.0), ("wiggly", 0.15, 1.0)]
    out += [("wave", w, 1 / len(WAVES)) for w in WAVES]
    out += [("step", c, 1 / len(STEPS)) for c in STEPS]
    return [(f, p, w / len(FAMILIES)) for f, p, w in out]


def kernel(family, p, a, b):
    """Prior covariance of the curve between points a [B, n] and b [B, m]."""
    u, v = a[:, :, None], b[:, None, :]
    if family == "line":
        return 0.25 + 0.25 * u * v
    if family in ("smooth", "wiggly"):
        return 0.36 * torch.exp(-((u - v) ** 2) / (2 * p * p))
    if family == "wave":
        return 0.36 * torch.cos(p * (u - v))
    return 0.25 + 0.64 * ((u > p) & (v > p)).to(a.dtype)


def sample(batch, points, generator):
    """x, y of shape [batch, points], and which family each task came from."""
    hs = hypotheses()
    weights = torch.tensor([w for _, _, w in hs], dtype=torch.float64)
    which = torch.multinomial(weights, batch, replacement=True, generator=generator)
    x = torch.rand(batch, points, dtype=torch.float64, generator=generator) * 2 - 1
    f = torch.zeros(batch, points, dtype=torch.float64)
    eye = torch.eye(points, dtype=torch.float64)
    for i, (family, p, _) in enumerate(hs):
        at = (which == i).nonzero().squeeze(1)
        if len(at) == 0:
            continue
        K = kernel(family, p, x[at], x[at])
        values, vectors = torch.linalg.eigh(K + JITTER * eye)
        z = torch.randn(len(at), points, 1, dtype=torch.float64, generator=generator)
        f[at] = (vectors @ (values.clamp_min(0).sqrt()[:, :, None] * z)).squeeze(2)
    noise = torch.tensor(NOISE, dtype=torch.float64)[torch.randint(len(NOISE), (batch,), generator=generator)]
    y = f + noise[:, None] * torch.randn(batch, points, dtype=torch.float64, generator=generator)
    family = torch.tensor([FAMILIES.index(hs[i][0]) for i in which.tolist()])
    return x, y, family


def bayes(xc, yc, mask, xq):
    """Exact posterior predictive over the bins.

    xc, yc, mask: [B, n] observed points (mask 1 = real). xq: [B, m].
    Returns bin probabilities [B, m, 96] and the probability of each family [B, len(FAMILIES)].
    """
    m = mask.to(torch.float64)
    yc = yc * m
    B, n = xc.shape
    both = m[:, :, None] * m[:, None, :]
    logw, means, sds, fam = [], [], [], []
    for family, p, weight in hypotheses():
        K = kernel(family, p, xc, xc) * both
        cross = kernel(family, p, xc, xq) * m[:, :, None]  # [B, n, m]
        prior_var = torch.diagonal(kernel(family, p, xq, xq), dim1=1, dim2=2)
        for s in NOISE:
            # padded points become independent unit noise with value 0: they change nothing
            A = K + torch.diag_embed(m * (s * s + JITTER) + (1 - m))
            L = torch.linalg.cholesky(A)
            alpha = torch.cholesky_solve(yc[:, :, None], L)
            v = torch.linalg.solve_triangular(L, cross, upper=False)
            means.append((cross * alpha).sum(1))
            sds.append((prior_var - (v * v).sum(1) + s * s).clamp_min(s * s).sqrt())
            evidence = (-0.5 * (yc * alpha.squeeze(2)).sum(1) - torch.diagonal(L, dim1=1, dim2=2).log().sum(1)
                        - 0.5 * m.sum(1) * math.log(2 * math.pi))
            logw.append(evidence + math.log(weight / len(NOISE)))
            fam.append(FAMILIES.index(family))
    w = torch.softmax(torch.stack(logw, 1), 1)  # [B, H]
    mean, sd = torch.stack(means, 1), torch.stack(sds, 1)  # [B, H, m]
    cdf = torch.special.ndtr((EDGES[1:-1] - mean[..., None]) / sd[..., None])
    cdf = torch.cat([torch.zeros_like(cdf[..., :1]), cdf, torch.ones_like(cdf[..., :1])], -1)
    probs = (w[:, :, None, None] * cdf.diff(dim=-1)).sum(1)
    family = torch.stack([w[:, [i for i, f in enumerate(fam) if f == k]].sum(1) for k in range(len(FAMILIES))], 1)
    return probs, family


def bins(y):
    return torch.bucketize(y.contiguous(), EDGES[1:-1])


def nll(probs, y):
    """Negative log probability of the bin each value fell in, per point."""
    return -probs.gather(-1, bins(y)[..., None]).squeeze(-1).clamp_min(1e-12).log()
