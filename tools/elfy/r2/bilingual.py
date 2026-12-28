"""Aligned, authored definitions. Use terms as quoted labels to avoid agreement bugs."""

GLOSSARY = """
training set|jeu d’entraînement|The training set contains examples used to fit a model.|Le jeu d’entraînement contient les exemples utilisés pour ajuster un modèle.
validation set|jeu de validation|A validation set helps compare model choices before the final test.|Un jeu de validation aide à comparer les modèles avant le test final.
test set|jeu de test|The test set is held back to estimate performance on unseen examples after model selection.|Le jeu de test est réservé à l’estimation des performances sur des exemples inédits après la sélection du modèle.
cross-validation|validation croisée|Cross-validation repeats training and evaluation with different parts of the data held out in turn.|La validation croisée répète l’entraînement et l’évaluation en réservant à tour de rôle différentes parties des données.
data leakage|fuite de données|Leakage occurs when information unavailable at prediction time influences training or evaluation.|Il y a fuite de données quand une information indisponible au moment de prédire influence l’entraînement ou l’évaluation.
overfitting|surapprentissage|An overfitted model learns incidental details of its training examples and generalizes poorly.|En surapprentissage, le modèle apprend des détails accidentels des exemples d’entraînement et généralise mal.
underfitting|sous-apprentissage|An underfitted model misses important patterns even in its training examples.|En sous-apprentissage, le modèle manque des tendances importantes même dans ses exemples d’entraînement.
regularization|régularisation|Regularization discourages overly complex solutions, for example by penalizing large weights.|La régularisation décourage les solutions trop complexes, par exemple en pénalisant les poids élevés.
generalization|généralisation|Generalization is the ability to perform well on new examples.|La généralisation est la capacité à obtenir de bons résultats sur de nouveaux exemples.
baseline|modèle de référence|A baseline gives a reference score for judging whether another approach improves performance.|Un modèle de référence fournit un score pour juger si une autre approche améliore les performances.
feature|variable explicative|A feature is an input used to make a prediction, such as the size of a home.|Une variable explicative est une entrée utilisée pour prédire, par exemple la surface d’un logement.
target|variable cible|The target is the quantity or category we want to predict.|La variable cible est la quantité ou la catégorie à prédire.
classification|classification|Classification assigns a category to an example, such as spam or legitimate mail.|La classification attribue une catégorie à un exemple, comme courrier indésirable ou légitime.
regression|régression|A regression model predicts a numerical value such as a travel time.|Un modèle de régression prédit une valeur numérique comme une durée de trajet.
clustering|regroupement|Clustering groups similar observations without requiring a known class for each one.|Le regroupement rassemble des observations similaires sans exiger une classe connue pour chacune.
supervised learning|apprentissage supervisé|Supervised learning uses examples paired with their expected outputs.|L’apprentissage supervisé utilise des exemples associés aux sorties attendues.
unsupervised learning|apprentissage non supervisé|Unsupervised learning looks for structure in data without supplied target labels.|L’apprentissage non supervisé cherche une structure dans les données sans étiquettes cibles fournies.
decision tree|arbre de décision|A decision tree follows a sequence of tests on input features to reach a prediction.|Un arbre de décision suit une série de tests sur les variables d’entrée pour aboutir à une prédiction.
random forest|forêt aléatoire|A random forest combines predictions from many trees trained with random variation.|Une forêt aléatoire combine les prédictions de nombreux arbres entraînés avec une part de hasard.
boosting|boosting|Boosting builds a sequence of models, each trying to correct errors of the current ensemble.|Le boosting construit une suite de modèles dont chacun cherche à corriger les erreurs de l’ensemble actuel.
precision|précision|Precision is the fraction of predicted positives that are truly positive.|La précision est la part des prédictions positives qui sont réellement positives.
recall|rappel|Recall is the fraction of actual positives that the model detects.|Le rappel est la proportion des cas réellement positifs que le modèle détecte.
false positive|faux positif|A false positive is a negative case incorrectly classified as positive.|Un faux positif est un cas négatif classé à tort comme positif.
false negative|faux négatif|A false negative is a positive case incorrectly classified as negative.|Un faux négatif est un cas positif classé à tort comme négatif.
confusion matrix|matrice de confusion|A confusion matrix counts examples for each combination of actual and predicted class.|Une matrice de confusion compte les exemples pour chaque combinaison de classe réelle et de classe prédite.
mean absolute error|erreur absolue moyenne|Mean absolute error averages the absolute differences between predictions and observed values.|L’erreur absolue moyenne est la moyenne des écarts absolus entre prédictions et valeurs observées.
mean squared error|erreur quadratique moyenne|Mean squared error averages squared prediction errors, giving large errors more weight.|L’erreur quadratique moyenne est la moyenne des carrés des erreurs de prédiction, ce qui donne plus de poids aux grandes erreurs.
residual|résidu|A residual is an observed value minus its fitted value.|Un résidu est la différence entre une valeur observée et sa valeur ajustée.
loss function|fonction de perte|A loss function measures how costly a prediction error is during training.|Une fonction de perte mesure le coût d’une erreur de prédiction pendant l’entraînement.
gradient descent|descente de gradient|Gradient descent updates parameters in the direction opposite to the gradient to reduce loss.|La descente de gradient ajuste les paramètres dans la direction opposée au gradient pour réduire la perte.
learning rate|taux d’apprentissage|The learning rate scales the size of an optimization step.|Le taux d’apprentissage règle l’amplitude d’un pas d’optimisation.
epoch|époque|An epoch is one complete pass through the training data.|Une époque correspond à un passage complet sur les données d’entraînement.
mini-batch|mini-lot|A mini-batch is a small group of examples processed together during training.|Un mini-lot est un petit groupe d’exemples traités ensemble pendant l’entraînement.
early stopping|arrêt anticipé|Early stopping can end training when validation performance stops improving.|L’arrêt anticipé peut interrompre l’entraînement lorsque les performances en validation cessent de progresser.
backpropagation|rétropropagation|Backpropagation applies the chain rule backwards through a network to compute gradients.|La rétropropagation applique la règle de dérivation en chaîne en remontant le réseau pour calculer les gradients.
activation function|fonction d’activation|An activation function transforms a neuron’s input, often introducing nonlinearity.|Une fonction d’activation transforme l’entrée d’un neurone et introduit souvent une non-linéarité.
embedding|plongement vectoriel|An embedding represents an object such as a word by a vector of numbers.|Un plongement vectoriel représente un objet comme un mot par un vecteur de nombres.
attention|attention|Attention combines information from different positions using weights that depend on the input.|L’attention combine les informations de différentes positions avec des poids qui dépendent de l’entrée.
tokenization|segmentation en unités|Tokenization splits text into units such as words or word fragments for a model to process.|La segmentation en unités découpe le texte en mots ou fragments de mots que le modèle peut traiter.
fine-tuning|ajustement fin|Fine-tuning continues training a pretrained model on data selected for a particular purpose.|L’ajustement fin poursuit l’entraînement d’un modèle préentraîné sur des données choisies pour un objectif précis.
mean|moyenne|The arithmetic mean is the sum of the values divided by their count.|La moyenne arithmétique est la somme des valeurs divisée par leur nombre.
median|médiane|The median splits ordered data in half, with at least half the values on each side including ties.|La médiane partage les données ordonnées en deux, avec au moins la moitié des valeurs de chaque côté en comptant les égalités.
variance|variance|Population variance is the mean squared deviation from the population mean.|La variance d’une population est la moyenne des carrés des écarts à la moyenne de cette population.
standard deviation|écart type|The standard deviation is the square root of the variance and uses the same units as the data.|L’écart type est la racine carrée de la variance et s’exprime dans la même unité que les données.
correlation|corrélation|Pearson correlation measures the strength and direction of a linear association between two variables.|La corrélation de Pearson mesure la force et le sens d’une relation linéaire entre deux variables.
outlier|valeur atypique|An outlier is an observation unusually far from the bulk of the data.|Une valeur atypique est une observation particulièrement éloignée de la majorité des données.
imputation|imputation|Imputation replaces missing values with estimates, such as the median of observed values.|L’imputation remplace les valeurs manquantes par des estimations comme la médiane des valeurs observées.
standardization|centrage-réduction|Standardization commonly subtracts the mean and divides by the standard deviation when it is positive.|Le centrage-réduction consiste à soustraire la moyenne puis à diviser par l’écart type quand il est positif.
bootstrap|bootstrap|The bootstrap estimates uncertainty by repeatedly resampling observations with replacement.|Le bootstrap estime l’incertitude par des tirages répétés avec remise parmi les observations.
time series|série temporelle|A time series records observations in time order, such as daily temperatures.|Une série temporelle rassemble des observations dans l’ordre chronologique, comme les températures quotidiennes.
"""
TERMS = [row.split("|") for row in GLOSSARY.strip().splitlines()]

DEFINE = [
    ("Explain {} in plain English.", "Explique simplement le terme « {} »."),
    ("What does “{}” mean in data science?", "Que veut dire « {} » en science des données ?"),
    ("Give me a short definition of {}.", "Donne une définition courte du terme « {} »."),
    ("I’m learning ML. Can you clarify “{}”?", "J’apprends le ML. Peux-tu clarifier « {} » ?"),
    ("Study card: define {}.", "Fiche de révision : définis « {} »."),
    ("In statistics or ML, what is meant by {}?", "En statistiques ou en ML, que signifie « {} » ?"),
    ("How would you explain {} to a student?", "Comment expliquer « {} » à un étudiant ?"),
    ("I saw the term “{}” in a paper. What’s the idea?", "J’ai lu « {} » dans un article. De quoi s’agit-il ?"),
    ("Summarize the idea of {} briefly.", "Résume la notion suivante : {}."),
    ("Define this data science term in one sentence: {}.", "Définis ce terme en une phrase : {}."),
]
TRANSLATE = [
    ("Translate into French: {}", "Traduis en anglais : {}"),
    ("En français, s’il te plaît : {}", "How would you say this in English? {}"),
    ("Give just the French translation: {}", "Donne seulement la traduction anglaise : {}"),
    ("Traduis ce texte en français : {}", "Please translate this text into English: {}"),
]
SENTENCES = [
    ("We discussed {} before studying {}.", "Nous avons parlé de {} avant d’étudier {}."),
    ("The glossary covers {} and {}.", "Le glossaire traite de {} et de {}."),
    ("Can you define {} and then {}?", "Peux-tu définir {} puis {} ?"),
    ("I added an example for {} and another for {}.", "J’ai ajouté un exemple pour {} et un autre pour {}."),
    ("Look up {} before you read about {}.", "Cherche {} avant de lire la partie sur {}."),
]


def bilingual(rng):
    for i, entry in enumerate(TERMS):
        for lang in (0, 1):
            term, definition = entry[lang], entry[lang+2]
            for frames in DEFINE:
                yield frames[lang].format(term), definition, "glossary/definition"
            for frames in TRANSLATE:
                yield frames[lang].format(definition), entry[3-lang], "glossary/translation"
            for j in range(10):
                other = TERMS[(i + 1 + j) % len(TERMS)]
                pair = (f'“{term}” and “{other[0]}”' if not lang else f'« {term} » et « {other[1]} »')
                q = rng.choice(("Explain both terms: {}.", "Define {} in order.", "Give a definition for each: {}.")
                               if not lang else ("Explique ces termes : {}.", "Définis {} dans cet ordre.", "Donne deux définitions : {}."))
                yield q.format(pair), definition + " " + other[lang+2], "glossary/pair"

            for j, other in enumerate(rng.sample([t for t in TERMS if t != entry], 15)):
                en, fr = SENTENCES[j % len(SENTENCES)]
                sentences = (en.format(f'“{entry[0]}”', f'“{other[0]}”'),
                             fr.format(f'« {entry[1]} »', f'« {other[1]} »'))
                yield rng.choice(TRANSLATE)[lang].format(sentences[lang]), sentences[1-lang], "glossary/translation"
            for offset in range(1, 16):
                other = TERMS[(i + offset) % len(TERMS)]
                text = definition + " " + other[lang+2]
                translation = entry[3-lang] + " " + other[3-lang]
                yield rng.choice(TRANSLATE)[lang].format(text), translation, "glossary/passage"
