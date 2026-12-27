import { say, type Lang } from "./facts.ts";

const prompt = /^(?:(?:can|could|would) you\s+)?(?:please\s+)?(?:what(?:['’]?s| is)(?: the (?:answer to|result of|value of))?|how much is|calculate|compute|evaluate|solve|calcul(?:e|ez|er)|combien(?: ça fait| fait| font)?|ch7al(?: kay3ti)?|7seb)\s*[:=]?\s*(?=[(.\d+−-])/iu;
const invalid = say(
  "Calculator · I can’t evaluate that expression. Try numbers, parentheses and +, −, × or ÷.",
  "Calculatrice · Ma 9dertch n7seb had l’expression. Jerrab ar9am, parenthèses w +, −, × wla ÷.",
  "Calculatrice · Ce calcul n’est pas valide. Essayez avec des nombres, des parenthèses et +, −, × ou ÷."
);

function evaluate(expression: string) {
  if (expression.length > 300) return NaN;
  const tokens = expression.match(/\d+(?:\.\d*)?|\.\d+|[^\s]/gu) ?? [];
  let at = 0;

  function atom(): number {
    const token = tokens[at++];
    if (token === "+") return atom();
    if (token === "-") return -atom();
    if (token === "(") {
      const value = sum();
      return tokens[at++] === ")" ? value : NaN;
    }
    const value = Number(token);
    return value <= Number.MAX_SAFE_INTEGER ? value : NaN;
  }

  function product() {
    let value = atom();
    while (tokens[at] === "*" || tokens[at] === "/") {
      const op = tokens[at++], right = atom();
      value = op === "*" ? value * right : right === 0 ? NaN : value / right;
      if (Math.abs(value) > Number.MAX_SAFE_INTEGER) return NaN;
    }
    return value;
  }

  function sum() {
    let value = product();
    while (tokens[at] === "+" || tokens[at] === "-") {
      const op = tokens[at++], right = product();
      const next = op === "+" ? value + right : value - right;
      // Suppress round-off only on near cancellation, relative to these
      // operands. Small nonzero inputs keep their scale.
      value = Math.abs(next) < Number.EPSILON * Math.max(Math.abs(value), Math.abs(right)) ? 0 : next;
      if (Math.abs(value) > Number.MAX_SAFE_INTEGER) return NaN;
    }
    return value;
  }

  const value = sum();
  return at === tokens.length && Math.abs(value) <= Number.MAX_SAFE_INTEGER ? value : NaN;
}

export function calculate(question: string, lang: Lang) {
  const input = question.trim().replace(prompt, "").replace(/\s*\?+$/u, "")
    .replace(/,?\s+(?:please|stp|svp|3afak)$/iu, "").replace(/\s*=\s*$/u, "").trim();
  if (/^\d+(?:[.,]\d+)*$/.test(input)) return;
  const expression = input.replace(/\bplus\b/gi, "+").replace(/\b(?:minus|moins)\b/gi, "-")
    .replace(/\b(?:times|multiplied by|fois)\b/gi, "*").replace(/\b(?:divided by|divisé par)\b/giu, "/")
    .replaceAll("×", "*").replaceAll("÷", "/").replaceAll("−", "-")
    .replace(/^([+-]?[\d.,]+)\s*(?:%|percent|pour cent)\s*(?:of|de|dyal)\s*([+-]?[\d.,]+)$/iu, "$1 / 100 * $2");
  const numeric = /^(?=.*\d)[\d\s.,()+*/^%!−-]+$/u.test(expression);
  const operation = /^[\d\s.,()+-]*(?:\d|\))\s*(?:[+*/^=!-]|x(?=\s*[\d(]))/iu.test(expression);
  const unsupportedFunction = /^(?:sqrt|sin|cos|tan|log|abs)\s*\(/i.test(expression);
  if (!numeric && !operation && !unsupportedFunction) return;

  const decimals = lang === "fr" ? expression.replaceAll(",", ".") :
    expression.replace(/(?<![\d.,])\d{1,3}(?:,\d{3})+(?![\d,])/g, n => n.replaceAll(",", ""));
  const value = evaluate(decimals.replace(/x/gi, "*"));
  if (Number.isNaN(value)) return invalid[lang];
  const rounded = Number.isInteger(value) ? value : Number(value.toPrecision(15));
  const result = lang === "fr" ? String(rounded).replace(".", ",") : String(rounded);
  const label = lang === "en" ? "Calculator" : "Calculatrice";
  return `${label} · ${input} = ${result}`;
}
