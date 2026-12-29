import { useLanguage, type Copy } from "../../ui/language.tsx";
import figures from "../../data/figures.json";
import { pct } from "../../model/scores.ts";
import { CONTEXT } from "../../model/attention.ts";
import { Pairs, Plot } from "../../ui/charts.tsx";
import { Code, Part } from "../../ui/bits.tsx";
import { contact } from "../../site.ts";
import type { Project } from "../types.ts";

const { model, history, attention } = figures, last = attention.strengths[3].top[0], first = attention.strengths[0].top[0], github = `${contact.github}/souhail-elfahi.github.io`;
const two = attention.rows.filter(r => r.word === "it" || r.word === "ridge" || r.word === "not");

const Row = () => { const { t } = useLanguage(); return <figure><Pairs label={t("Probability of the next word, before and after the push", "Probabilité du prochain mot avant et après le biais d’attention")} before={t("no push", "sans biais")} after={t("attention pushed toward “model”", "attention orientée vers « model »")} rows={two} />
  <figcaption>{t("Next word after ", "Mot suivant dans l’exemple anglais ")}<span lang="en">… ridge doesn’t select at all .</span></figcaption></figure>; };
const peak = Math.max(...attention.looked.before, ...attention.looked.after);
const Figure = () => { const { language, t } = useLanguage(); return <figure className="looked"><p className="key" aria-hidden="true"><span><i className="was" />{t("no push", "sans biais")}</span><span><i className="now" />{t("pushed toward “model”", "biais vers « model »")}</span></p>
  <ol aria-label={t("Share of attention the last position gives each word, without and with the push", "Part de l’attention accordée à chaque mot par la dernière position, avec et sans biais")}>{CONTEXT.map((w, i) => <li key={i} className={i === 8 ? "chosen" : ""}>
    <span className="l"><i style={{ width: `${attention.looked.before[i] / peak * 100}%` }} /></span><b lang="en">{w}</b><span className="r"><i style={{ width: `${attention.looked.after[i] / peak * 100}%` }} /></span>
    <span className="sr">{pct(attention.looked.before[i], language)}{t(", then ", ", puis ")}{pct(attention.looked.after[i], language)}</span></li>)}</ol>
  <figcaption>{t("Where the model looks before it predicts, averaged over ", "Répartition de l’attention avant la prédiction, en moyenne sur ")}{model.heads}{t(" heads and ", " têtes et ")}{model.layers}{t(" layers. Computed from the exported weights when the site is built.", " couches. Le calcul est réalisé à la compilation du site à partir des poids exportés.")}</figcaption></figure>; };
const steps = history.map((_, i) => i * 25);
const Demo = () => { const { language, t } = useLanguage(); return <><p className="open"><a className="btn solid" href="/lab/">{t("Run the attention experiment", "Lancer l’expérience sur l’attention")}</a><span>{t("Same model, live, in your browser.", "Le même modèle s’exécute en direct dans votre navigateur.")}</span></p>
  <figure><Plot xs={steps} lines={[{ name: t("loss on one training batch", "perte sur un lot d’entraînement"), v: history }]} max={6} height={260} x={t("training step", "étape d’entraînement")} y={t("cross-entropy loss, nats", "perte d’entropie croisée, en nats")} ticks={[0, 500, 1000, 1500, 2000, 2500]} yTicks={[0, 2, 4, 6]} marks={[{ x: model.steps, y: model.loss, text: t(`${model.loss} on the whole text`, `${model.loss} sur l’ensemble du texte`) }]}
    label={t(`Training loss by step. The logged batch loss falls from ${history[0]} at step 0 to ${history.at(-1)} at step ${steps.at(-1)}. Measured separately on the whole text after step ${model.steps}, it is ${model.loss}.`, `Perte d’entraînement par étape. Sur les lots enregistrés, elle passe de ${history[0]} à l’étape 0 à ${history.at(-1)} à l’étape ${steps.at(-1)}. Mesurée séparément sur tout le texte après l’étape ${model.steps}, elle vaut ${model.loss}.`)} />
    <figcaption>{history.length}{t(" batch losses, logged every 25 steps from 0 to ", " mesures de perte par lot, relevées toutes les 25 étapes de 0 à ")}{steps.at(-1)!.toLocaleString(language)}{t(". The last one is ", ". La dernière vaut ")}{history.at(-1)!.toFixed(3)}{t(". The marked point is a separate measurement: the final weights on the whole training text, ", ". Le point mis en évidence correspond à une autre mesure, réalisée sur tout le texte d’entraînement avec les poids finaux : ")}{model.loss}.</figcaption></figure></>; };

function projectFor(t: Copy): Project { return {
  id: "005", slug: "live-model", order: 1, title: t("Inside a transformer running in your browser", "Dans les coulisses d’un transformer qui tourne dans votre navigateur"), shortTitle: t("Live transformer", "Transformer en direct"), category: t("Deep learning", "Apprentissage profond"),
  description: t(`A ${model.params.toLocaleString("en")}-parameter transformer running in your browser. Push its attention toward one word and the predicted next word changes from “${first.label}” to “${last.label}”.`, `Un transformer de ${model.params.toLocaleString("fr")} paramètres s’exécute dans votre navigateur. Si vous orientez son attention vers un mot, la prédiction du mot suivant passe de « ${first.label} » à « ${last.label} ».`),
  question: t("If you push a model's attention toward one word, does its prediction change?", "Si on oriente l’attention d’un modèle vers un mot, sa prédiction change-t-elle ?"),
  metric: t(`${model.params.toLocaleString("en")} parameters`, `${model.params.toLocaleString("fr")} paramètres`),
  result: t(`Yes. On one fixed sentence, the predicted next word goes from “${first.label}” at ${pct(first.value)} to “${last.label}” at ${pct(last.value)}.`, `Oui. Pour une même phrase, le prochain mot prédit passe de « ${first.label} » (${pct(first.value, "fr")}) à « ${last.label} » (${pct(last.value, "fr")}).`),
  assumption: { label: "Main limit", text: t(`The model has memorised its ${model.words} training words. There is no held-out test, so this shows how attention works, not how well the model writes.`, `Le modèle a mémorisé les ${model.words} mots de son corpus d’entraînement. Sans jeu de test indépendant, l’expérience permet d’observer le mécanisme d’attention.`) },
  dataset: t(`${model.words} words and punctuation marks, the text of an earlier version of this site`, `${model.words} mots et signes de ponctuation, issus d’une ancienne version du site`), provenance: { label: t("Training text", "Texte d’entraînement"), url: `${github}/blob/main/model/corpus.txt` },
  method: t("A decoder-only transformer trained in PyTorch, exported at half precision and run in plain JavaScript.", "Transformer à décodeur seul, entraîné avec PyTorch, exporté en demi-précision et exécuté en JavaScript natif."), evaluation: t("63 cases compared with PyTorch, across 7 contexts, 3 temperatures and several biases.", "63 cas comparés à PyTorch sur 7 contextes, 3 températures et plusieurs biais."),
  limitations: [
    t("It has memorised its text. There is no held-out set, and it can't write anything new worth reading.", "Le modèle a mémorisé son texte. Aucun jeu de test n’a été mis de côté et les nouvelles phrases qu’il génère sont peu convaincantes."),
    t("A strong bias pushes the model into states it never saw in training. The change is real, but it isn't how the model behaves on its own.", "Un biais fort pousse le modèle vers des états qu’il n’a jamais rencontrés à l’entraînement. Le changement de prédiction est réel et lié à cette intervention."),
    t("A highlighted attention link shows where the model looked. It doesn't prove that word caused the prediction.", "Un lien d’attention surligné montre où le modèle regarde. Il ne suffit pas à établir que ce mot a causé la prédiction."),
    t("The loss surface under the machine was measured on one training window in four, along two random directions.", "La surface de perte sous la machine a été calculée sur une fenêtre d’entraînement sur quatre, le long de deux directions aléatoires."),
    t("In the lab's other views, the convolution filters are fixed and the diffusion only adds noise to data. Neither is a trained network.", "Dans les autres vues du labo, les filtres de convolution sont fixes et la diffusion se limite à ajouter du bruit aux données. Ces deux démonstrations utilisent des opérations sans réseau entraîné."),
  ],
  stack: ["PyTorch", "JavaScript", "TypeScript", "Three.js"], github,
  links: [{ label: t("Attention experiment", "Expérience sur l’attention"), url: "/lab/" }],
  references: [{ label: "Vaswani et al., 2017, Attention Is All You Need", url: "https://arxiv.org/abs/1706.03762" }, { label: "Li et al., 2018, Visualizing the Loss Landscape of Neural Nets", url: "https://arxiv.org/abs/1712.09913" }],
  reproduce: { text: t("The first two commands train the model and rebuild the PyTorch references. The third compares the browser version with them.", "Les deux premières commandes entraînent le modèle et régénèrent les références PyTorch. La troisième compare les sorties du navigateur à ces références."), code: "python model/train.py\npython model/references.py\nnpm test" },
  share: "/img/share-live-model.png",
  Row, Figure, Demo,
  Body: () => { const { language, t } = useLanguage(); return <>
    <Part h={t("Why I built it", "Pourquoi ce projet")}><p>{t("Attention diagrams usually show a cartoon. I wanted to see the real thing: which words a model looks at while it predicts the next one, and what happens when you push it.", "Les schémas de l’attention sont souvent simplifiés. Je voulais voir quels mots un modèle utilise pour prédire le suivant, et ce qui se passe lorsqu’on modifie son attention.")}</p></Part>
    <Part h={t("The model", "Le modèle")}><ul>
      <li>{model.layers}{t(" layers, ", " couches, ")}{model.heads}{t(" attention heads, ", " têtes d’attention, ")}{model.dims}{t(" dimensions and a context of ", " dimensions et un contexte de ")}{model.context}{t(" words: ", " mots, soit ")}{model.params.toLocaleString("en")}{t(" parameters.", " paramètres.")}</li>
      <li>{t("Trained for ", "Entraîné pendant ")}{model.steps.toLocaleString(language)}{t(" steps on ", " étapes sur ")}{model.words}{t(" words, punctuation included.", " mots, signes de ponctuation compris.")}</li>
      <li>{t("Exported at half precision, then rewritten in plain JavaScript. An automatic test compares its output scores with PyTorch on 63 cases and fails if any score differs by 0.0001 or more.", "Exporté en demi-précision, puis réimplémenté en JavaScript natif. Un test automatique compare ses scores de sortie à ceux de PyTorch sur 63 cas. Il échoue si un seul score diffère de 0,0001 ou plus.")}</li></ul></Part>
    <Part h={t("The push", "Le biais d’attention")}><p>{t("Before the softmax, I add a bias to the attention scores of the chosen word and, less strongly, of its neighbours. It applies to every head in every layer:", "Avant le softmax, j’ajoute un biais aux scores d’attention du mot choisi et, de façon atténuée, à ceux de ses voisins. L’ajustement s’applique à toutes les têtes de toutes les couches.")}</p>
      <Code label={t("Formula", "Formule")}>{"bias[j] = strength * exp(-((j - selected) ** 2) / 3)"}</Code>
      <p>{t("The table compares the same sentence at four strengths. The prediction holds for a while, then gives way.", "Le tableau compare quatre intensités de biais sur une même phrase. La prédiction reste stable jusqu’à un certain seuil, puis change.")}</p>
      <div className="scroll" tabIndex={0} role="region" aria-label={t("Predictions by strength", "Prédictions selon l’intensité")}><table><caption>{t("Two most likely next words, by strength of the push toward “model”", "Deux prochains mots les plus probables selon l’intensité du biais vers « model »")}</caption><thead><tr><th scope="col">{t("Strength", "Intensité")}</th><th scope="col">{t("First", "Premier")}</th><th scope="col">{t("Second", "Deuxième")}</th></tr></thead>
        <tbody>{attention.strengths.map(s => <tr key={s.strength}><th scope="row">{s.strength}</th>{s.top.slice(0, 2).map(t => <td key={t.id}><span lang="en">{t.label}</span>, {pct(t.value, language)}</td>)}</tr>)}</tbody></table></div></Part>
    <Part h={t("Reading the machine", "Lire la machine")}><ul>
      <li>{t("The four levels are the input embeddings and the outputs of the three transformer blocks.", "Les quatre niveaux représentent les embeddings d’entrée et les sorties des trois blocs du transformer.")}</li>
      <li>{t("Each spoke is a word. Each block on it is one of the word's ", "Chaque branche représente un mot. Les blocs représentent ")}{model.dims}{t(" activations: height is its size, ivory is positive, gray is negative.", " de ses activations : la hauteur en indique l’amplitude, l’ivoire les valeurs positives et le gris les valeurs négatives.")}</li>
      <li>{t("Threads are attention weights. The bright path starts at the prediction and follows the strongest link back through every layer.", "Les fils figurent les poids d’attention. Le chemin lumineux part de la prédiction et remonte chaque couche par le lien le plus fort.")}</li>
      <li>{t("The ground is the training loss around the trained weights, on a log scale. The light and the camera are the only decoration.", "Le sol représente, sur une échelle logarithmique, la perte d’entraînement au voisinage des poids appris. L’éclairage et la caméra servent à la mise en scène.")}</li></ul></Part>
  </>; },
}; }

export const project = projectFor(english => english);
export const frenchProject = projectFor((_, french) => french);
