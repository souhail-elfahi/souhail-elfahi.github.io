import type { Arch, Mode } from "../content";
const i = (s: string) => `<mi>${s}</mi>`, o = (s: string) => `<mo>${s}</mo>`, n = (s: string | number) => `<mn>${s}</mn>`, r = (...s: string[]) => `<mrow>${s.join("")}</mrow>`;
const sub = (a: string, b: string) => `<msub>${a}${b}</msub>`, sup = (a: string, b: string) => `<msup>${a}${b}</msup>`, frac = (a: string, b: string) => `<mfrac>${a}${b}</mfrac>`, root = (a: string) => `<msqrt>${a}</msqrt>`;
const hat = (a: string) => `<mover>${a}<mo>^</mo></mover>`, bar = (a: string) => `<mover>${a}<mo>‾</mo></mover>`, t = (s: string) => `<mtext>${s}</mtext>`;
const paren = (...s: string[]) => r(o("("), ...s, o(")"));
const math = (...s: string[]) => `<math display="block">${r(...s)}</math>`;
const abar = sub(bar(i("α")), i("t"));

export const archEq = (a: Arch, tau: number): { html: string; say: string } => ({
  transformer: { say: "Attention is the softmax of Q K transpose over root d, plus the cursor bias b, over the temperature, times V.", html: math(t("softmax"), paren(frac(n(1), n(tau)), paren(frac(r(i("Q"), sup(i("K"), o("⊤"))), root(i("d"))), o("+"), i("b"))), i("V")) },
  vision: { say: "Each output is the absolute value of a filter summed over a patch of the image.", html: math(sub(i("y"), r(i("i"), i("j"))), o("="), o("|"), `<munder><mo>∑</mo>${r(i("m"), i("n"))}</munder>`, sub(i("k"), r(i("m"), i("n"))), sub(i("x"), r(n(2), i("i"), o("+"), i("m"), o(","), n(2), i("j"), o("+"), i("n"))), o("|")) },
  diffusion: { say: "The noisy sample is the data scaled down plus Gaussian noise scaled up.", html: math(sub(i("x"), i("t")), o("="), root(abar), sub(i("x"), n(0)), o("+"), root(r(n(1), o("−"), abar)), i("ε")) },
  econometrics: { say: "Weighted least squares.", html: math(hat(i("β")), o("="), sup(paren(sup(i("X"), o("⊤")), i("W"), i("X")), r(o("−"), n(1))), sup(i("X"), o("⊤")), i("W"), i("y")) },
}[a]);

export const modeEq: Record<Mode, string> = {
  theory: math(`<munder>${t("min")}${i("β")}</munder>`, sup(r(o("‖"), i("y"), o("−"), i("X"), i("β"), o("‖")), n(2)), o("+"), i("λ"), sub(r(o("‖"), i("β"), o("‖")), n(1))),
  deep: math(i("ℒ"), o("="), o("−"), frac(n(1), i("N")), `<munder><mo>∑</mo>${i("t")}</munder>`, t("log "), i("p"), paren(sub(i("w"), r(i("t"), o("+"), n(1))), o("|"), sub(i("w"), r(o("≤"), i("t"))))),
  experimental: math(t("premium"), o("="), i("E"), o("["), i("N"), o("]"), o("×"), i("E"), o("["), i("C"), o("]"), o(","), i("N"), o("∼"), t("Poisson"), o(","), i("C"), o("∼"), t("Gamma")),
  academic: math(i("Δ"), o("="), paren(sub(bar(i("X")), i("m")), o("−"), sub(bar(i("X")), i("f"))), sub(hat(i("β")), i("m")), o("+"), sub(bar(i("X")), i("f")), paren(sub(hat(i("β")), i("m")), o("−"), sub(hat(i("β")), i("f")))),
};
