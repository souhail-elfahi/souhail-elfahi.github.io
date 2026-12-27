import { say, type Lang, type Passage } from "./facts.ts";

type Concept = { aliases: string[]; explanation: Passage; example: Passage; simple?: Passage; process?: Passage };

export const concepts = {
  "machine-learning": {
    aliases: ["machine learning", "machin learning", "ml", "apprentissage automatique"],
    explanation: say(
      "Machine learning is a way to build software that learns patterns from data and uses them on new examples. A spam filter, for instance, can learn from emails marked as spam or safe, then use those patterns to sort an email it has never seen.",
      "Machine learning howa tari9a bach programme yt3ellem les patterns mn data w ysta3melhom m3a amtila jdod. B7al filtre spam li kayt3ellem mn emails m3ellmin spam wla la, bach ysennf email jdid.",
      "L’apprentissage automatique (machine learning) permet à un programme d’apprendre des régularités à partir de données et de les appliquer à de nouveaux exemples. Un filtre antispam apprend à partir de mails déjà classés pour trier un mail qu’il n’a jamais vu."),
    simple: say(
      "Imagine showing a computer lots of pictures and telling it which ones show a cat. It tries to spot what the cat pictures have in common. When you show it a new picture, it uses what it learned to guess whether there’s a cat.",
      "Tkhayel katweri l ordinateur tsawer bzaf w katgoul lih fin kayn lmech. Kay7awel yl9a chno kaytchabho fih tsawer dyal lmchach. Mlli katwerih tswira jdida, kaysta3mel dakchi li t3ellem bach ykhmmen wach fiha mech.",
      "Imagine que tu montres plein de photos à un ordinateur et que tu lui indiques celles où il y a un chat. Il cherche ce que les photos de chats ont en commun. Devant une nouvelle photo, il se sert de ce qu’il a appris pour deviner si elle montre un chat."),
    process: say(
      "Think of a spam filter that learns from emails people have already sorted. It predicts which messages are spam, checks its predictions against those labels and adjusts to make fewer mistakes. Then you test it on emails it hasn’t seen. If it performs well, it can score incoming mail.",
      "Khod filtre spam li kayt3ellem mn emails li nass deja ssennfo. Kaytwe9e3 achmen email spam, kay9aren m3a ljawab li 3taw nass w kaybeddel l7sab bach yn9es lghalat. Mn be3d, katjerrbo 3la emails li mazal ma chafhomch. Ila khdem mzyan, y9der y9im les emails li ghadi ywsslo.",
      "Prenons un filtre antispam qui apprend à partir de mails déjà classés. Il prédit lesquels sont des spams, compare ses réponses au classement connu et s’ajuste pour faire moins d’erreurs. On l’évalue ensuite sur des mails qu’il n’a jamais vus. S’il fonctionne bien, on peut l’utiliser sur les nouveaux messages."),
    example: say(
      "Say you have records of apartments with their size, area and monthly rent. A model can learn how size and location relate to rent, then estimate the rent of an apartment outside those records.",
      "Tkhayel 3ndek data dyal dyor fiha superficie, 7ay w taman lkra. Modèle y9der yt3ellem l3ala9a binhom w y9edder lkra dyal dar jdida ma kantch f data.",
      "Imaginez des annonces avec la surface, le quartier et le loyer de chaque appartement. Un modèle apprend la relation entre ces données, puis estime le loyer d’un appartement absent des annonces d’origine."),
  },
  ai: {
    aliases: ["ai", "a i", "artificial intelligence", "ia", "i a", "intelligence artificielle"],
    explanation: say(
      "Artificial intelligence (AI) is the field of building systems that carry out tasks such as planning, recognizing speech or choosing a move in a game. Machine learning is one approach within AI. Search and hand-written rules are others.",
      "L’intelligence artificielle katjme3 toro9 bach programme ydir khdmat b7al planning, yta3ref 3la lhedra wla ykhtar 7araka f chi lo3ba. Machine learning wa7ed mn had toro9. Kaynin 7ta recherche w règles ktebhom bnadem.",
      "L’intelligence artificielle (IA) regroupe les méthodes qui permettent à des programmes de planifier, de reconnaître la parole ou de choisir un coup dans un jeu. L’apprentissage automatique en fait partie, au même titre que les méthodes de recherche et les règles écrites à la main."),
    example: say(
      "A chess program can look ahead at possible moves and pick one that leads to a stronger position. Searching those moves is one way to build an AI system.",
      "Programme dyal chtranj y9der ychouf l7arakat lmomkina mn daba w ykhtar wa7da li katwsslo l position 7sen. Had la recherche tari9a bach tsawb système dyal IA.",
      "Un programme d’échecs peut explorer plusieurs suites de coups et choisir celle qui mène à une meilleure position. Cette recherche est une façon de construire un système d’IA."),
  },
  "ai-and-ml": {
    aliases: [],
    explanation: say(
      "Artificial intelligence (AI) is the broader field. Machine learning (ML) is an approach within AI that learns patterns from data. A chess program can count as AI by searching possible moves, and a spam filter uses ML when it learns from labeled emails.",
      "IA hiya domaine lwas3. Machine learning tari9a mnno li kat3ellem les patterns mn data. Programme dyal chtranj li kay9elleb 3la l7arakat momkina kayn f IA, w filtre spam li t3ellem mn emails m3ellmin kaysta3mel ML.",
      "L’intelligence artificielle (IA) est le domaine général. L’apprentissage automatique (machine learning) en est une approche qui apprend à partir de données. Un programme d’échecs peut utiliser la recherche de coups, tandis qu’un filtre antispam utilise l’apprentissage automatique s’il apprend sur des mails étiquetés."),
    example: say(
      "A program can find a route by searching a map with a set of fixed rules. A system that learns from old journeys how long each road usually takes adds a machine learning component.",
      "Programme y9der yl9a tri9 f carte b règles tabtin. Ila système zed t3ellem mn r7lat 9dam ch7al katakhed kol tri9, dik l’étape katkoun machine learning.",
      "Un programme peut trouver un itinéraire en explorant une carte selon des règles fixes. S’il apprend à prédire la durée des trajets à partir de trajets passés, il ajoute une composante d’apprentissage automatique."),
  },
  training: {
    aliases: ["training", "model training", "training a model", "neural network training", "entrainement", "entrainement d un modele", "entrainement d une ia", "entrainement de modele"],
    explanation: say(
      "Training is the process of fitting a model to data. In supervised training, the model makes predictions, measures how far they are from the known answers and adjusts its parameters to reduce that error.",
      "Training howa l’étape li fiha modèle kayt3ellem mn data. F entraînement supervisé, kaytwe9e3 résultat, kay9is lfar9 m3a ljawab s7i7, w kaybeddel les paramètres bach yn9es lghalat.",
      "L’entraînement consiste à ajuster un modèle à partir de données. En entraînement supervisé, le modèle fait des prédictions, mesure leur écart avec les réponses connues et ajuste ses paramètres pour réduire cette erreur."),
    example: say(
      "For a model that estimates rent, training can compare each prediction with a known rent. If the estimate is usually too low for larger flats, the model can adjust how much floor area affects its estimate.",
      "Modèle dyal lkra kay9aren taman li twe9e3 m3a taman l7a9i9i. Ila dayman kayn9es f taman dyal dyor kbar, y9der ykebber l’effet dyal superficie f calcul.",
      "Un modèle de loyer compare ses prévisions aux loyers connus. S’il sous-estime souvent les grands appartements, l’entraînement peut augmenter l’influence de la surface sur l’estimation."),
  },
  "neural-network": {
    aliases: ["neural network", "neural networks", "artificial neural network", "artificial neural networks", "reseau neuronal", "reseaux neuronaux", "reseau de neurones", "reseaux de neurones"],
    explanation: say(
      "A neural network is a model made of layers of simple calculations. Each layer transforms the numbers from the previous one. Training adjusts the weights in those calculations so the layers work together on a task.",
      "Réseau de neurones howa modèle fih couches dyal 7sabat bsatin. Kol couche katbeddel l’ar9am li khdat mn li 9bel menha. Training kay3eddel les poids bach l-couches ykhdmo m3a b3diyathom.",
      "Un réseau de neurones est un modèle composé de couches de calculs simples. Chaque couche transforme les nombres produits par la précédente. L’entraînement ajuste les poids de ces calculs pour accomplir une tâche."),
    example: say(
      "To recognize a handwritten 8, a network might combine pixel values into edges, edges into loops and the loops into evidence for the digit 8.",
      "Bach yta3ref 3la 8 mektouba b lyed, réseau y9der yjme3 pixels bach yl9a l7doud, mnha ychouf jouj dwayr w ytwe9e3 ra9m 8.",
      "Pour reconnaître un 8 manuscrit, un réseau peut repérer des contours dans les pixels, combiner les contours en boucles, puis utiliser leur disposition pour prédire le chiffre 8."),
  },
  "deep-learning": {
    aliases: ["deep learning", "apprentissage profond"],
    explanation: say(
      "Deep learning is machine learning with neural networks that have many layers. The layers learn successive transformations of the input, such as combining simple visual patterns into shapes useful for recognizing objects.",
      "Deep learning howa machine learning b réseaux de neurones fihom couches bzzaf. Kol couche kat3ellem t7awwel lma3loumat li jayha, b7al tjme3 formes bsatin bach tferr9 bin les objets.",
      "L’apprentissage profond est une forme d’apprentissage automatique qui utilise des réseaux de neurones à nombreuses couches. Ces couches apprennent des transformations successives, par exemple pour combiner des motifs simples en formes utiles à la reconnaissance d’objets."),
    example: say(
      "In a speech recognition model, earlier layers can pick up short sound patterns. Later layers can use those patterns to help distinguish syllables and words.",
      "F modèle dyal transcription, couches lawlin y9dro ychddo patterns sghar dyal ssout. Couches li mn be3d kaysta3mlohom bach yferr9o bin syllabes w klmat.",
      "Dans un modèle de reconnaissance vocale, les premières couches peuvent repérer de courts motifs sonores. Les couches suivantes peuvent les utiliser pour distinguer des syllabes et des mots."),
  },
  parameters: {
    aliases: ["parameter", "parameters", "model parameter", "model parameters", "weights", "model weights", "neural network weights", "parameters and weights", "parametre", "parametres", "parametres d un modele", "poids d un modele", "poids d un reseau neuronal"],
    explanation: say(
      "Parameters are numbers a model adjusts during training. Weights are parameters that scale contributions within a calculation. A model can also have biases, which shift the result by a learned amount.",
      "Les paramètres homa ar9am li modèle kay3eddel f training. Les poids homa paramètres li kaybeddlo ch7al kol entrée kat2etter f l7sab. Bias howa ra9m appris li kaytzad f résultat.",
      "Les paramètres sont les nombres qu’un modèle ajuste pendant l’entraînement. Les poids sont des paramètres qui règlent la contribution de chaque entrée à un calcul. Un biais décale le résultat d’une quantité apprise."),
    example: say(
      "For a model that predicts rent as €500 plus €10 per square meter, €10 per square meter is the weight on floor area and €500 is the bias. Both can be learned from rent records.",
      "Ila modèle kaytwe9e3 lkra b 500 € zayd 10 € 3la kol mètre carré, 10 € 3la kol mètre carré howa poids dyal superficie w 500 € howa bias. Bjouj y9der yt3ellemhom mn data dyal lkra.",
      "Si un modèle estime le loyer à 500 € plus 10 € par mètre carré, les 10 € par mètre carré sont le poids de la surface et les 500 € sont le biais. On peut apprendre les deux à partir de loyers observés."),
  },
  transformer: {
    aliases: ["transformer", "transformers", "transformer model", "transformer architecture", "transformer models", "transformeur", "transformeurs", "modele transformer", "modele transformeur"],
    explanation: say(
      "A Transformer is a neural network that uses attention to exchange information between parts of its input, such as words in a sentence. Its layers reuse that context to do tasks such as classifying text or predicting the next token.",
      "Transformer howa réseau de neurones li kaysta3mel attention bach les parties dyal l’entrée, b7al lklmat f jomla, ytbadlo lma3loumat. B had contexte y9der ysennf texte wla ytwe9e3 token jaya.",
      "Un Transformer est un réseau de neurones qui utilise l’attention pour faire circuler l’information entre des éléments de son entrée, comme les mots d’une phrase. Ses couches exploitent ce contexte pour classer un texte ou prédire le prochain token."),
    example: say(
      "In ‘I deposited cash at the bank,’ a Transformer can use ‘deposited’ and ‘cash’ to represent ‘bank’ as a financial institution. In ‘the river flooded its bank,’ the surrounding words point to a different meaning.",
      "F ‘I deposited cash at the bank’, lklmat ‘deposited’ w ‘cash’ kay3awno modèle yfhem ‘bank’ b ma3na banka. F ‘the river flooded its bank’, lklmat 7daha kaychiro l ma3na akhor.",
      "Dans « la souris a rongé le câble », les mots voisins indiquent qu’il s’agit probablement de l’animal. Dans « cliquez avec la souris », le contexte indique le périphérique."),
  },
  attention: {
    aliases: ["attention", "self attention", "attention mechanism", "attention mechanisms", "mecanisme d attention", "auto attention", "attention dans un transformer", "attention in a transformer"],
    explanation: say(
      "Attention lets a model combine information from different input positions, giving each position a weight. In self-attention, those positions are in the same input sequence, such as the tokens of one sentence.",
      "Attention katkhelli modèle yjme3 lma3loumat mn positions mokhtalfa w y3ti poids l kol position. F self-attention, had lpositions kaynin f nafs séquence, b7al tokens dyal nafs jomla.",
      "L’attention permet à un modèle de combiner les informations de différentes positions en donnant un poids à chacune. Dans l’auto-attention, ces positions appartiennent à la même séquence, comme les tokens d’une phrase."),
    example: say(
      "In ‘Mira put on her coat,’ a token representing ‘her’ might give ‘Mira’ more weight than ‘on’ when gathering context.",
      "F ‘Mira put on her coat’, token dyal ‘her’ y9der y3ti poids kter l ‘Mira’ mn ‘on’ bach yjme3 contexte.",
      "Dans « Mira met son manteau », le token « son » peut donner plus de poids à « Mira » qu’à « met » quand il rassemble le contexte."),
  },
  overfitting: {
    aliases: ["overfitting", "over fitting", "overfit", "surapprentissage", "sur apprentissage"],
    explanation: say(
      "Overfitting happens when a model picks up quirks of its training data that don’t hold for new data. One clue is a model that does very well on training examples and noticeably worse on a representative test set it has never seen.",
      "Overfitting kayw9e3 mlli modèle kayt3ellem détails khasin ghir b data dyal training. Kaykhdem mzyan bzaf f les exemples li chaf, w kayghlet kter f test jdid kaychbeh l wa9e3.",
      "Le surapprentissage survient quand un modèle apprend des particularités des données d’entraînement qui se retrouvent mal dans de nouvelles données. Un indice est un très bon score à l’entraînement et un score nettement plus faible sur un jeu de test représentatif tenu à l’écart."),
    example: say(
      "Suppose most cat photos in training were taken indoors. A model might learn to associate sofas with cats and then miss cats photographed outside.",
      "Ila aktar tsawer dyal mchach f training ttswro f dar, modèle y9der yrbet kanaba b lmech w mayt3errefch 3la mchach f zen9a.",
      "Si la plupart des chats des photos d’entraînement ont été photographiés à l’intérieur, le modèle peut associer les canapés aux chats et manquer un chat photographié dehors."),
  },
  inference: {
    aliases: ["inference", "model inference", "inference in machine learning", "inference d un modele", "inference en apprentissage automatique"],
    explanation: say(
      "In machine learning, inference means using a trained model on an input to produce an output. A prediction during inference leaves the model’s learned parameters as they were.",
      "F machine learning, inference hiya mlli kansta3mlo modèle li deja tdrreb bach y3tina résultat 3la entrée jdida. Dik prediction katkhlli les paramètres kif ma kano.",
      "En apprentissage automatique, l’inférence consiste à appliquer un modèle entraîné à une entrée pour produire un résultat. Une prédiction en inférence laisse les paramètres appris tels quels."),
    example: say(
      "After a spam filter has been trained, applying it to the next email and getting a spam score is inference.",
      "Mlli filtre spam ykoun deja tdrreb, kat3tih email jdid w kayrje3 lik score dyal spam. Dik hiya inference.",
      "Une fois le filtre antispam entraîné, lui donner un nouveau mail et obtenir un score de spam est un exemple d’inférence."),
  },
  supervised: {
    aliases: ["supervised learning", "supervised machine learning", "apprentissage supervise"],
    explanation: say(
      "In supervised learning, each training example comes with a known target, such as a category or a number. The model learns to predict that target from the inputs so it can do the same for new examples.",
      "F apprentissage supervisé, kol exemple f training 3ndo jawab ma3rouf, b7al catégorie wla ra9m. Modèle kayt3ellem ytwe9e3 dak ljawab mn dakchi li 3tina lih bach ydir nafs l7aja m3a amtila jdod.",
      "En apprentissage supervisé, chaque exemple d’entraînement a une cible connue, comme une catégorie ou un nombre. Le modèle apprend à prédire cette cible à partir des entrées pour pouvoir traiter de nouveaux exemples."),
    example: say(
      "To read house numbers from photos, you could train on images paired with the number on each door. Those numbers are the labels.",
      "Bach modèle y9ra ar9am dyal biban mn tsawer, t9der tdrrebo b tswira m3a ra9m s7i7 dyal kol bab. Hadik l’ar9am homa les labels.",
      "Pour lire des numéros de maison sur des photos, on peut entraîner un modèle avec des images accompagnées du numéro de chaque porte. Les numéros connus sont les étiquettes."),
  },
  "cross-validation": {
    aliases: ["cross validation", "k fold cross validation", "validation croisee"],
    explanation: say(
      "Cross-validation measures how a model performs on data held out of training. You split the available examples into groups, hold out a different group on each run, fit on the rest and combine the scores from the held-out groups.",
      "Validation croisée kat9is kifach modèle kaykhdem 3la data li ma tdrrebch 3liha. Kat9ssem data l groupes, katkhlli groupe f test kol merra, katdrreb 3la lb9iya w katjme3 scores.",
      "La validation croisée mesure les performances sur des données écartées de l’entraînement. On divise les exemples en groupes, on réserve un groupe différent à chaque passage, on entraîne sur les autres, puis on combine les scores obtenus."),
    example: say(
      "With five folds, a model is fitted five times. Each fit uses four of the five groups and predicts the group it left out. Each example is held out once.",
      "M3a 5 groupes, katdrreb modèle 5 mrrat. Kol merra kayt3ellem mn 4 groupes w kaydir prediction l groupe li b9a. Kol exemple kaydkhol f test merra wa7da.",
      "Avec cinq plis, on entraîne cinq modèles sur quatre groupes à la fois, puis on évalue chacun sur le groupe laissé de côté. Chaque exemple sert une fois à cette évaluation."),
  },
  regularization: {
    aliases: ["regularization", "regularisation", "model regularization", "model regularisation"],
    explanation: say(
      "Regularization adds a constraint or penalty during training to discourage overly complex fits. This can improve predictions on new data. LASSO and Ridge both penalize large regression coefficients, and LASSO can set some coefficients exactly to zero.",
      "Régularisation katzid contrainte wla pénalité f training bach modèle ma ywallish m3e99ed kter mn l9yas. T9der t7ssen predictions 3la data jdida. LASSO w Ridge kay3a9bo coefficients kbar, w LASSO y9der yredd chi coefficients zéro.",
      "La régularisation ajoute une contrainte ou une pénalité à l’entraînement pour limiter la complexité du modèle. Elle peut améliorer les prédictions sur de nouvelles données. LASSO et Ridge pénalisent les grands coefficients, et LASSO peut en ramener certains exactement à zéro."),
    example: say(
      "Imagine predicting rent using a long list of apartment features. A penalty can shrink the estimated effect of a feature like wall color when the data give little reason to rely on it.",
      "Tkhayel katwe9e3 lkra b liste twila dyal caractéristiques. Pénalité t9der tn9es l’effet dyal lon l7it ila data ma kat3tich dalil belli mohim.",
      "Pour estimer un loyer à partir de nombreuses caractéristiques, une pénalité peut réduire l’effet estimé de la couleur des murs si les données apportent peu d’éléments en sa faveur."),
  },
  regression: {
    aliases: ["regression", "linear regression", "regression lineaire"],
    explanation: say(
      "Regression models how an outcome varies with one or more inputs. In linear regression, the prediction is a starting value plus a weighted sum of the inputs.",
      "Régression katweri kifach résultat kaytbeddel 3la 7sab wa7ed wla kter dyal variables. F régression linéaire, prediction hiya valeur dyal lbidaya m3a majmou3 les variables mdrobin f coefficients dyalhom.",
      "Une régression décrit la variation d’un résultat en fonction d’une ou de plusieurs variables. Dans une régression linéaire, la prédiction est une valeur de départ à laquelle on ajoute une somme pondérée des variables."),
    example: say(
      "A linear model for rent might start at €500 and add €10 per square meter. Its estimate for a 40-square-meter flat would be €900.",
      "Modèle linéaire dyal lkra y9der ybda b 500 € w yzid 10 € 3la kol mètre carré. Lkra li ghadi ytwe9e3 l 40 mètres carrés howa 900 €.",
      "Un modèle linéaire du loyer pourrait partir de 500 € et ajouter 10 € par mètre carré. Pour un appartement de 40 m², il estimerait un loyer de 900 €."),
  },
} satisfies Record<string, Concept>;

export type ConceptId = keyof typeof concepts;
export type ConceptContext = { id: ConceptId; detail: Exclude<keyof Concept, "aliases"> };

export function conceptText({ id, detail }: ConceptContext, lang: Lang) {
  const entry: Concept = concepts[id];
  return (entry[detail] ?? entry.explanation)[lang];
}
const aliases = new Map<string, ConceptId>();
for (const id of Object.keys(concepts) as ConceptId[]) {
  for (const alias of concepts[id].aliases) aliases.set(alias, id);
}

const intro = /^(?:(?:can|could|would) you |(?:could|can|may) i (?:get|have) |please |(?:est ce que )?(?:tu peux|peux tu|pouvez vous) |(?:wach )?(?:t9der|momkin) )+/;
const courtesy = /^(?:(?:hi|hello|hey|bonjour|salut|salam|slm) )+|(?: please| for me| s il te plait| s il vous plait| stp| svp| 3afak)+$/g;
const exampleRequest = /^(?:(?:and )?(?:give|show|tell) me |(?:and )?show |and |(?:et )?(?:donne(?:z)?|montre(?:z)?)(?: moi)? |et |(?:w )?(?:3tini|3tina|werini|wrini) )?(?:(?:an?|another|one|un autre|un|une|autre|chi|wa7ed) )?(?:(?:simple|concrete|real world|real) )?(?:examples?|exemples?|mital|mitalat|mithal|methel)(?: (?:simple|concret|bsit))?(?=$| )/;
const processRequest = /^(?:how (?:does|do|is)|(?:explain|describe) how|comment (?:fonctionne|marche)|kifach(?: kaykhdem| khddam)?) /;
const explanationRequest = /^(?:what do you mean by|what is meant by|what (?:is|are|does|do)|what s|whats|(?:explain|define|describe)(?: to me)?|tell me about|help me understand|c est quoi|qu est ce que|que signifie|quel est le sens de|definition de|explique(?:z| moi| nous|r)?|m expliquer|definis|chno(?:u)?(?: howa| hiya| hya| kay3ni)?|chnahiya|chnahowa|bghit nfhem|fesser lia|chre7 lia|3lach) /;
const simpleSuffix = / (?:in (?:simple|plain) (?:words|terms)|like i (?:m|am) (?:5|five)|for a beginner|simply|simplement|avec des mots simples|comme si j avais (?:5|cinq) ans|b tari9a bsita)$/;
const courtesySuffix = /(?: (?:briefly|with an example|avec un exemple|to me))+$/;
const processFollowup = /^(?:how (?:does|do) (?:it|they|that) work|how does (?:it|that) learn|comment (?:ca|il) (?:marche|fonctionne)|kifach kaykhdem)$/;
const beginnerFollowup = /^(?:explain (?:it|that|this)|explain|explique(?: moi)?(?: ca)?|fesser lia) (?:like i (?:m|am) (?:5|five)|simply|more simply|in (?:simple|plain) (?:terms|words)|simplement|avec des mots simples|comme si j avais (?:5|cinq) ans|b tari9a bsita)$/;
const simpleFollowup = /^(?:why|how|how so|what does (?:it|that) mean|explain(?: (?:it|that))? again|in (?:simple|simpler|plain) (?:terms|words)|tell me more|pourquoi|comment|plus simplement|plus de details|3lach|kifach|zid fesser lia)$/;
const article = /^(?:a|an|the|un|une|le|la|les|l|du|des) /;
const comparison = /^(?:(?:what (?:is|s)|whats) (?:the )?difference between|difference between|compare|quelle est la difference entre|c est quoi la difference entre|difference entre|compare(?:z)?|chno l(?:far9|fer9) bin|9aren) /;
const pair = / (?:and|vs|versus|et|w) /;

export function conceptQuestion(q: string, previous?: ConceptContext): ConceptContext | undefined {
  const prompt = q.replace(courtesy, "").replace(intro, "");
  if (previous) {
    const entry: Concept = concepts[previous.id];
    if (processFollowup.test(prompt)) return { id: previous.id, detail: entry.process ? "process" : "explanation" };
    if (beginnerFollowup.test(prompt)) return { id: previous.id, detail: entry.simple ? "simple" : "example" };
    if (simpleFollowup.test(prompt)) return { id: previous.id, detail: previous.detail === "example" ? "explanation" : "example" };
  }
  const requestPair = prompt.replace(comparison, "");
  if (requestPair !== prompt || / (?:vs|versus) /.test(prompt)) {
    const terms = requestPair.split(pair).map(term => aliases.get(term.replace(article, "")));
    if (terms.length === 2 && terms.includes("ai") && terms.includes("machine-learning")) return { id: "ai-and-ml", detail: "explanation" };
  }
  const example = prompt.match(exampleRequest);
  if (example) {
    const target = prompt.slice(example[0].length).trim().replace(/^(?:of|for|de|d|du|dyal) /, "");
    const id = /^(?:|it|that|this|ca)$/.test(target) ? previous?.id : aliases.get(target.replace(article, ""));
    if (id) return { id, detail: "example" };
  }
  const process = prompt.match(processRequest);
  const request = process ?? prompt.match(explanationRequest);
  const phrasing = (request ? prompt.slice(request[0].length) : prompt).replace(courtesySuffix, "");
  const simple = phrasing.startsWith("simplement ") || simpleSuffix.test(phrasing);
  const target = phrasing.replace(/^simplement /, "").replace(simpleSuffix, "")
    .replace(/ (?:means?|works?|used)$/, "").replace(article, "");
  const id = aliases.get(target);
  if (id) {
    const entry: Concept = concepts[id];
    const detail = entry.simple && simple ? "simple" : entry.process && process ? "process" : "explanation";
    return { id, detail };
  }
}
