import figures from "../../data/figures.json";
import { pct } from "../../model/scores.ts";
import { CONTEXT } from "../../model/attention.ts";
import { Pairs, Plot } from "../../ui/charts.tsx";
import { Code, Part } from "../../ui/bits.tsx";
import { contact } from "../../site.ts";
import type { Project } from "../types.ts";

const { model, history, attention } = figures, last = attention.strengths[3].top[0], first = attention.strengths[0].top[0], github = `${contact.github}/souhail-elfahi.github.io`;
const two = attention.rows.filter(r => r.word === "it" || r.word === "ridge" || r.word === "not");

const Row = () => <figure><Pairs label="Probability of the next word, before and after the push" before="no push" after="attention pushed toward “model”" rows={two} />
  <figcaption>Next word after “… ridge doesn't select at all .”</figcaption></figure>;
const peak = Math.max(...attention.looked.before, ...attention.looked.after);
const Figure = () => <figure className="looked"><p className="key" aria-hidden="true"><span><i className="was" />no push</span><span><i className="now" />pushed toward “model”</span></p>
  <ol aria-label="Share of attention the last position gives each word, without and with the push">{CONTEXT.map((w, i) => <li key={i} className={i === 8 ? "chosen" : ""}>
    <span className="l"><i style={{ width: `${attention.looked.before[i] / peak * 100}%` }} /></span><b>{w}</b><span className="r"><i style={{ width: `${attention.looked.after[i] / peak * 100}%` }} /></span>
    <span className="sr">{pct(attention.looked.before[i])}, then {pct(attention.looked.after[i])}</span></li>)}</ol>
  <figcaption>Where the model looks before it predicts, averaged over {model.heads} heads and {model.layers} layers. Computed from the exported weights when the site is built.</figcaption></figure>;
const steps = history.map((_, i) => i * 25);
const Demo = () => <><p className="open"><a className="btn solid" href="/lab/">Run the attention experiment</a><span>Same model, live, in your browser.</span></p>
  <figure><Plot xs={steps} lines={[{ name: "loss on one training batch", v: history }]} max={6} height={260} x="training step" y="cross-entropy loss, nats" ticks={[0, 500, 1000, 1500, 2000, 2500]} yTicks={[0, 2, 4, 6]} marks={[{ x: model.steps, y: model.loss, text: `${model.loss} on the whole text` }]}
    label={`Training loss by step. The logged batch loss falls from ${history[0]} at step 0 to ${history.at(-1)} at step ${steps.at(-1)}. Measured separately on the whole text after step ${model.steps}, it is ${model.loss}.`} />
    <figcaption>{history.length} batch losses, logged every 25 steps from 0 to {steps.at(-1)!.toLocaleString("en")}. The last one is {history.at(-1)!.toFixed(3)}. The marked point is a separate measurement: the final weights on the whole training text, {model.loss}.</figcaption></figure></>;

export const project: Project = {
  id: "005", slug: "live-model", order: 1, title: "Inside a transformer running in your browser", shortTitle: "Live transformer", category: "Deep learning",
  description: `A ${model.params.toLocaleString("en")}-parameter transformer running in your browser. Push its attention toward one word and the predicted next word changes from “${first.label}” to “${last.label}”.`,
  question: "If you push a model's attention toward one word, does its prediction change?",
  metric: `${model.params.toLocaleString("en")} parameters`,
  result: `Yes. On one fixed sentence, the predicted next word goes from “${first.label}” at ${pct(first.value)} to “${last.label}” at ${pct(last.value)}.`,
  assumption: { label: "Main limit", text: `The model has memorised its ${model.words} training words. There is no held-out test, so this shows how attention works, not how well the model writes.` },
  dataset: `${model.words} words and punctuation marks, the text of an earlier version of this site`, provenance: { label: "Training text", url: `${github}/blob/main/model/corpus.txt` },
  method: "A decoder-only transformer trained in PyTorch, exported at half precision and run in plain JavaScript.", evaluation: "63 cases compared with PyTorch, across 7 contexts, 3 temperatures and several biases.",
  limitations: [
    "It has memorised its text. There is no held-out set, and it can't write anything new worth reading.",
    "A strong bias pushes the model into states it never saw in training. The change is real, but it isn't how the model behaves on its own.",
    "A highlighted attention link shows where the model looked. It doesn't prove that word caused the prediction.",
    "The loss surface under the machine was measured on one training window in four, along two random directions.",
    "In the lab's other views, the convolution filters are fixed and the diffusion only adds noise to data. Neither is a trained network.",
  ],
  stack: ["PyTorch", "JavaScript", "TypeScript", "Three.js"], github,
  links: [{ label: "Attention experiment", url: "/lab/" }],
  references: [{ label: "Vaswani et al., 2017, Attention Is All You Need", url: "https://arxiv.org/abs/1706.03762" }, { label: "Li et al., 2018, Visualizing the Loss Landscape of Neural Nets", url: "https://arxiv.org/abs/1712.09913" }],
  reproduce: { text: "The first two commands train the model and rebuild the PyTorch references. The third compares the browser version with them.", code: "python model/train.py\npython model/references.py\nnpm test" },
  disclosure: "This site and its model were built with Claude Code.", share: "/img/share-live-model.png",
  Row, Figure, Demo,
  Body: () => <>
    <Part h="Why I built it"><p>Attention diagrams usually show a cartoon. I wanted to see the real thing: which words a model looks at while it predicts the next one, and what happens when you push it.</p></Part>
    <Part h="The model"><ul>
      <li>{model.layers} layers, {model.heads} attention heads, {model.dims} dimensions and a context of {model.context} words: {model.params.toLocaleString("en")} parameters.</li>
      <li>Trained for {model.steps.toLocaleString("en")} steps on {model.words} words, punctuation included.</li>
      <li>Exported at half precision, then rewritten in plain JavaScript. An automatic test compares its output scores with PyTorch on 63 cases and fails if any score differs by 0.0001 or more.</li></ul></Part>
    <Part h="The push"><p>Before the softmax, I add a bias to the attention scores of the chosen word and, less strongly, of its neighbours. It applies to every head in every layer:</p>
      <Code label="Formula">{"bias[j] = strength * exp(-((j - selected) ** 2) / 3)"}</Code>
      <p>The table compares the same sentence at four strengths. The prediction holds for a while, then gives way.</p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Predictions by strength"><table><caption>Two most likely next words, by strength of the push toward “model”</caption><thead><tr><th scope="col">Strength</th><th scope="col">First</th><th scope="col">Second</th></tr></thead>
        <tbody>{attention.strengths.map(s => <tr key={s.strength}><th scope="row">{s.strength}</th>{s.top.slice(0, 2).map(t => <td key={t.id}>{t.label}, {pct(t.value)}</td>)}</tr>)}</tbody></table></div></Part>
    <Part h="Reading the machine"><ul>
      <li>The four levels are the input embeddings and the outputs of the three transformer blocks.</li>
      <li>Each spoke is a word. Each block on it is one of the word's {model.dims} activations: height is its size, ivory is positive, gray is negative.</li>
      <li>Threads are attention weights. The bright path starts at the prediction and follows the strongest link back through every layer.</li>
      <li>The ground is the training loss around the trained weights, on a log scale. The light and the camera are the only decoration.</li></ul></Part>
  </>,
};
