export type Score = { id: string; label: string; value: number };
/** Highest first. The winner is always at the top, whatever the order of the inputs. */
export const ranked = (s: Score[]): Score[] => [...s].sort((a, b) => b.value - a.value);
/** Keeps the digits that carry the difference: 99.945% and 99.660% must not both read 100%. */
export const pct = (v: number, language: "en" | "fr" = "en"): string => {
  const p = v * 100;
  // Softmax shares never reach 0 or 100. When they round there, say so instead of printing a false certainty.
  const formatted = p < .001 ? "<0.001" : p > 99.999 ? ">99.999" : p.toFixed(p > 99 || p < 1 ? 3 : 1);
  return language === "fr" ? formatted.replace(".", ",") + " %" : formatted + "%";
};
