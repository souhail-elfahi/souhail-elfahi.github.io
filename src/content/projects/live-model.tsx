import { useLanguage, type Copy } from "../../ui/language.tsx";
import results from "../../data/incontext-results.json";
import { Plot } from "../../ui/charts.tsx";
import { Code, Part } from "../../ui/bits.tsx";
import { contact } from "../../site.ts";
import type { Project } from "../types.ts";

const github = `${contact.github}/souhail-elfahi.github.io`, all = results.all, sizes = ["2", "4", "8", "15"] as const;
const three = (v: number, language: string) => v.toLocaleString(language, { minimumFractionDigits: 3, maximumFractionDigits: 3 });

const BySize = () => { const { language, t } = useLanguage(); const of = (k: "transformer" | "best" | "ridge") => sizes.map((n) => results.bySize[n].rmse[k]);
  return <figure><Plot xs={sizes.map(Number)} lines={[{ name: t("transformer", "transformer"), v: of("transformer") }, { name: t("best possible", "meilleur possible"), v: of("best") }, { name: t("ridge regression", "régression ridge"), v: of("ridge") }]} max={0.6} height={240} x={t("points shown to the model", "points montrés au modèle")} y={t("typical miss, lower is better", "erreur typique, plus bas est meilleur")} ticks={[2, 4, 8, 15]} yTicks={[0, 0.2, 0.4, 0.6]}
    label={t(`Typical miss by number of points. With 2 points the transformer scores ${three(of("transformer")[0], "en")}, with 15 points ${three(of("transformer")[3], "en")}.`, `Erreur typique selon le nombre de points : ${three(of("transformer")[0], "fr")} avec 2 points, ${three(of("transformer")[3], "fr")} avec 15.`)} />
    <figcaption>{t(`Root mean squared error on ${all.tasks.toLocaleString(language)} new tasks, 500 for each number of points.`, `Racine de l’erreur quadratique moyenne sur ${all.tasks.toLocaleString(language)} nouvelles tâches, 500 pour chaque nombre de points.`)}</figcaption></figure>; };
const Heads = () => { const { language, t } = useLanguage(); return <figure><div className="scroll" tabIndex={0} role="region" aria-label={t("Cost of each attention head", "Coût de chaque tête d’attention")}><table><caption>{t("Extra loss when one attention head is switched off", "Perte ajoutée quand une tête d’attention est désactivée")}</caption><thead><tr><th scope="col">{t("Layer", "Couche")}</th>{[1, 2, 3, 4].map((h) => <th key={h} scope="col">{t("Head ", "Tête ")}{h}</th>)}</tr></thead>
  <tbody>{[1, 2, 3].map((l) => <tr key={l}><th scope="row">{l}</th>{results.heads.filter((c) => c.layer === l).map((c) => <td key={c.head}>{three(c.cost, language)}</td>)}</tr>)}</tbody></table></div>
  <figcaption>{t("Measured on 500 of the test tasks. The first layer, where points first look at each other, matters most.", "Mesuré sur 500 des tâches de test. La première couche, où les points se regardent pour la première fois, compte le plus.")}</figcaption></figure>; };
const Demo = () => { const { t } = useLanguage(); return <><p className="open"><a className="btn solid" href="/lab/">{t("Try it with your own points", "Essayez avec vos propres points")}</a><span>{t("The same model, running in your browser.", "Le même modèle, exécuté dans votre navigateur.")}</span></p><BySize /></>; };

function projectFor(t: Copy): Project { const language = t("en", "fr"), n = (v: number) => three(v, language); return {
  id: "005", slug: "live-model", order: 1, title: t("A transformer that does statistics", "Un transformer qui fait des statistiques"), shortTitle: t("Live transformer", "Transformer en direct"), category: t("Deep learning", "Apprentissage profond"),
  description: t(`Click a few points and a ${results.parameters.toLocaleString("en")}-parameter transformer predicts the curve in your browser, without training on them.`, `Placez quelques points : un transformer de ${results.parameters.toLocaleString("fr")} paramètres prédit la courbe dans votre navigateur, sans s’entraîner sur eux.`),
  question: t("Can a small transformer learn to do statistics from examples alone, and how close does it get to the best possible answer?", "Un petit transformer peut-il apprendre à faire des statistiques à partir d’exemples, et à quelle distance de la meilleure réponse arrive-t-il ?"),
  metric: t(`${results.parameters.toLocaleString("en")} parameters`, `${results.parameters.toLocaleString("fr")} paramètres`),
  result: t(`Close. On ${all.tasks.toLocaleString("en")} new tasks its typical miss is ${n(all.rmse.transformer)}, against ${n(all.rmse.best)} for the best possible answer and ${n(all.rmse.ridge)} for ridge regression.`, `Proche. Sur ${all.tasks.toLocaleString("fr")} nouvelles tâches, son erreur typique est de ${n(all.rmse.transformer)}, contre ${n(all.rmse.best)} pour la meilleure réponse possible et ${n(all.rmse.ridge)} pour la régression ridge.`),
  assumption: { label: "Main limit", text: t("It was trained and mainly tested on invented curves. This says nothing yet about real data.", "Il a été entraîné et surtout testé sur des courbes inventées. Cela ne dit encore rien des données réelles.") },
  dataset: t("Curves generated during training: straight lines, gentle curves, wiggly curves, waves and jumps, with three noise levels", "Courbes générées pendant l’entraînement : droites, courbes douces, courbes agitées, ondes et sauts, avec trois niveaux de bruit"), provenance: { label: t("Task generator", "Générateur de tâches"), url: `${github}/blob/main/model/incontext/prior.py` },
  method: t("Three transformer layers trained in PyTorch, stored with 8-bit weights and run in TypeScript.", "Trois couches de transformer entraînées avec PyTorch, poids stockés sur 8 bits et exécutées en TypeScript."), evaluation: t("New tasks, compared with the exact Bayesian prediction, ridge, lasso and a straight line.", "Nouvelles tâches, comparées à la prédiction bayésienne exacte, à ridge, au lasso et à une droite."),
  limitations: [
    t("The comparison with ridge and lasso is not a fair fight: they were never told which kinds of curve to expect, and the transformer practised on them.", "La comparaison avec ridge et lasso n’est pas équitable : ils ignorent quels genres de courbes attendre, alors que le transformer s’y est entraîné."),
    t(`Waves are its weak spot: ${n(results.byFamily.wave.rmse.transformer)} against ${n(results.byFamily.wave.rmse.best)} for the best possible answer.`, `Les ondes sont son point faible : ${n(results.byFamily.wave.rmse.transformer)} contre ${n(results.byFamily.wave.rmse.best)} pour la meilleure réponse possible.`),
    t("On three shapes it never saw it did no worse than the Bayesian calculation. Three shapes are not a guarantee.", "Sur trois formes jamais vues, il n’a pas fait pire que le calcul bayésien. Trois formes ne sont pas une garantie."),
    t("Attention shows where the model looked, not why it answered. Switching heads off tests that more directly, one head at a time.", "L’attention montre où le modèle regarde, pas pourquoi il répond. Désactiver les têtes le teste plus directement, une à une."),
    t("One input variable, at most 15 points on the page, and one training run.", "Une seule variable d’entrée, 15 points au plus sur la page et un seul entraînement."),
  ],
  stack: ["PyTorch", "TypeScript", "Three.js"], github,
  links: [{ label: t("Try it", "Essayer"), url: "/lab/" }],
  references: [{ label: "Müller et al., 2022, Transformers Can Do Bayesian Inference", url: "https://arxiv.org/abs/2112.10510" }, { label: "Garg et al., 2022, What Can Transformers Learn In-Context?", url: "https://arxiv.org/abs/2208.01066" }],
  reproduce: { text: t("Train, export, then score on fresh tasks.", "Entraîner, exporter, puis évaluer sur de nouvelles tâches."), code: "python model/incontext/train.py\npython model/incontext/export.py\npython model/incontext/tasks.py\nnode tools/incontext-evaluate.mjs" },
  share: "/img/share-live-model.png",
  Row: BySize, Figure: Heads, Demo,
  Body: () => { const { language, t } = useLanguage(); return <>
    <Part h={t("Why I built it", "Pourquoi ce projet")}><p>{t("Most models are trained on the data they are asked about. This one is trained once, then reads new data and answers. I wanted to measure how well that works, in a world where the best possible answer can be calculated exactly.", "La plupart des modèles sont entraînés sur les données sur lesquelles on les interroge. Celui-ci est entraîné une fois, puis lit de nouvelles données et répond. Je voulais mesurer à quel point cela fonctionne, dans un monde où la meilleure réponse se calcule exactement.")}</p></Part>
    <Part h={t("The model", "Le modèle")}><ul>
      <li>{t("Three layers, four attention heads, 128 dimensions: ", "Trois couches, quatre têtes d’attention, 128 dimensions : ")}{results.parameters.toLocaleString(language)}{t(" parameters.", " paramètres.")}</li>
      <li>{t("Each point is one token. There are no positions, so the order of the points cannot matter. A question looks at the points, never at other questions.", "Chaque point est un jeton. Il n’y a pas de positions, l’ordre des points ne compte donc pas. Une question regarde les points, jamais les autres questions.")}</li>
      <li>{t("It answers with a probability for each of 96 ranges of y, not a single number.", "Il répond par une probabilité pour chacun de 96 intervalles de y, et non par un seul nombre.")}</li>
      <li>{t("Trained for ", "Entraîné pendant ")}{results.steps.toLocaleString(language)}{t(" steps of 128 new tasks each, on a PC processor.", " étapes de 128 nouvelles tâches chacune, sur le processeur d’un PC.")}</li></ul></Part>
    <Part h={t("The best possible answer", "La meilleure réponse possible")}><p>{t("Every kind of curve in this world is Gaussian once its shape is fixed, so Bayes’ rule gives the exact prediction: a weighted mix over 45 cases.", "Chaque genre de courbe de ce monde est gaussien une fois sa forme fixée. La règle de Bayes donne donc la prédiction exacte : un mélange pondéré de 45 cas.")}</p>
      <Code label={t("Formula", "Formule")}>{"p(y | x, points) = sum over cases h of  p(h | points) * Normal(y; mean_h(x), var_h(x))"}</Code></Part>
  </>; },
}; }

export const project = projectFor(english => english);
export const frenchProject = projectFor((_, french) => french);
