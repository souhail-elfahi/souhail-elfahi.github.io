"""Checks that the exact answer and the network obey what the page will claim.  python model/incontext/check.py"""
import torch

import prior
import train

g = torch.Generator().manual_seed(7)
xc, yc, mask, xq, yq, family = train.batch(g, 4000)
probs, fam = prior.bayes(xc, yc, mask, xq)

assert torch.allclose(probs.sum(-1), torch.ones_like(yq), atol=1e-9) and probs.min() > -1e-12
print("bins sum to 1")

# calibration: the truth should fall below the predictive q-quantile a fraction q of the time
cdf = probs.cumsum(-1)
at = prior.bins(yq)[..., None]
below = (cdf.gather(-1, at) - probs.gather(-1, at) * torch.rand(at.shape, dtype=torch.float64, generator=g)).squeeze(-1)
for q in (0.05, 0.25, 0.5, 0.75, 0.95):
    share = (below < q).double().mean().item()
    print(f"  quantile {q:.2f}: observed {share:.3f}")
    assert abs(share - q) < 0.01

# the family posterior must be calibrated too: average stated probability = how often it is true
for k, name in enumerate(prior.FAMILIES):
    assert abs(fam[:, k].mean().item() - (family == k).double().mean().item()) < 0.02, name
print("family probabilities match how often each family occurs")

# padding and order must not matter
few = mask.sum(1) <= 6
a, _ = prior.bayes(xc[few][:, :6], yc[few][:, :6], mask[few][:, :6], xq[few])
assert torch.allclose(a, probs[few], atol=1e-8)
perm = torch.randperm(6, generator=g)
b, _ = prior.bayes(xc[few][:, perm], yc[few][:, perm], mask[few][:, perm], xq[few])
assert torch.allclose(a, b, atol=1e-8)
print("exact answer ignores padding and order")

torch.manual_seed(0)
net = train.Net().eval()
x, y, m, q = xc[:64].float(), (yc * mask)[:64].float(), mask[:64], xq[:64].float()
with torch.no_grad():
    out = net(x, y, m, q)
    p = torch.randperm(train.MAX_POINTS)
    assert torch.allclose(out, net(x[:, p], y[:, p], m[:, p], q), atol=1e-4)
    assert torch.allclose(out, net(x, torch.where(m, y, 9.0), m, q), atol=1e-4)
    assert torch.allclose(out[:, :3], net(x, y, m, q[:, :3]), atol=1e-4)
print("network ignores order, padding, and the other questions")
