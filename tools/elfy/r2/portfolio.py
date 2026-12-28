"""Match handwritten questions to exact site passages, without running site code."""
import json
import re
from itertools import permutations

NOTES = "src/llm/notes.json"
FACTS = "src/llm/facts.ts"

# Three ways to identify each subject in a question.
SUBJECTS = {
    "bio": ("Souhail|Souhail’s profile|Souhail’s background", "Souhail|Profil de Souhail|Parcours de Souhail"),
    "insurance-pricing": ("Souhail’s insurance study|Motor insurance pricing|The freMTPL2 project",
                          "Assurance auto de Souhail|Tarification automobile|Étude freMTPL2"),
    "lasso-ridge": ("Souhail’s M1 thesis|The LASSO and Ridge study|Variable selection simulations",
                    "Mémoire de M1 de Souhail|Étude LASSO et Ridge|Simulation de sélection de variables"),
    "stagehunt": ("StageHunt|Souhail’s internship search tool|The StageHunt pipeline",
                  "StageHunt|Outil de recherche de stage de Souhail|Pipeline StageHunt"),
    "live-transformer": ("The transformer Lab|Souhail’s attention demo|The tiny Lab transformer",
                         "Transformer du Lab|Démo d’attention de Souhail|Petit modèle du Lab"),
    "elfy": ("Elfy|Souhail’s chat assistant|Elfy chat", "Elfy|Assistant de Souhail|Chat Elfy"),
}

# id | two English questions | two French questions
QUESTIONS = """
bio.about|How did he get into ML|What interests him about models|Comment a-t-il découvert le machine learning|Qu’est-ce qui l’intéresse dans les modèles
bio.education|What degrees has he pursued|Where is he studying and what was his previous program|Quelles études a-t-il suivies|Où étudie-t-il et quel était son master précédent
bio.experience|What did he do during his internship in Rabat|What practical experience does he have with insurance data|Que faisait-il pendant son stage à Rabat|Quelle expérience a-t-il des données d’assurance
bio.skills|Which programming languages and tools does he use|What does his data science toolkit include|Quels langages et outils utilise-t-il|Avec quoi travaille-t-il en science des données
bio.interests|What does he read about outside class|Which applications of quantum computing interest him|Que lit-il en dehors des cours|Quelles applications du calcul quantique l’intéressent
insurance-pricing.summary|What drives the two different annual premium estimates|How much do missing claim costs matter|Pourquoi obtient-on deux primes annuelles différentes|Quel est l’impact des montants manquants
insurance-pricing.data|How large is the dataset|What do we know about the policies and claims|Quelle est la taille du jeu de données|Que sait-on des contrats et des sinistres
insurance-pricing.method|How is the pure premium calculated|What roles do Poisson and Gamma play|Comment la prime pure est-elle calculée|À quoi servent les modèles de Poisson et Gamma
insurance-pricing.tools|Which tools are listed|What is the technical stack|Quels outils sont mentionnés|Quelles technologies sont utilisées
insurance-pricing.limit|What remains uncertain about the estimates|What can’t we infer from the records|Quelle incertitude subsiste sur les estimations|Que ne peut-on pas déduire des données
insurance-pricing.evaluation|How were the models checked|How did Souhail assess stability across splits|Comment les modèles ont-ils été évalués|Comment Souhail a-t-il vérifié la stabilité selon le découpage
insurance-pricing.missing|What happens if unrecorded claims are treated as free|How far apart are the two cost scenarios|Que se passe-t-il si un sinistre sans montant vaut zéro|Quel écart sépare les deux scénarios de coût
insurance-pricing.cars|How sensitive is pricing for new vehicles|What happens when we focus on new cars|Quelle est la sensibilité du tarif pour les voitures neuves|Quels résultats obtient-on pour les véhicules neufs
insurance-pricing.drivers|How often do young drivers file claims relative to average|What does the study say about drivers aged 18 to 25|Quelle est la fréquence relative des sinistres chez les jeunes|Qu’apprend-on sur les conducteurs de 18 à 25 ans
insurance-pricing.glm|Why keep GLMs if LightGBM ranks better|How did explainability influence model choice|Pourquoi garder les GLM malgré le classement de LightGBM|Quel rôle joue l’explicabilité dans le choix du modèle
insurance-pricing.gini|How large was the Gini advantage|What was the interval for the difference in Gini scores|Quel était le gain de Gini|Quel intervalle a été obtenu pour la différence de Gini
lasso-ridge.summary|What was the key finding about LASSO|How reliable was selection with cross-validation|Quel est le résultat principal sur le LASSO|La sélection par validation croisée était-elle fiable
lasso-ridge.data|What did the simulated samples look like|How were the real effects set up|À quoi ressemblaient les échantillons simulés|Comment les vrais effets ont-ils été définis
lasso-ridge.method|How was the Monte Carlo experiment organized|Which methods did he compare and how|Comment l’expérience de Monte Carlo était-elle organisée|Quelles méthodes a-t-il comparées et comment
lasso-ridge.tools|Which tools and techniques did he use|What was in the simulation toolkit|Quels outils et techniques a-t-il utilisés|Avec quoi les simulations ont-elles été réalisées
lasso-ridge.limit|What limits the scope of the findings|Do the conclusions extend to weaker effects|Quelles sont les limites des résultats|Les conclusions valent-elles pour des effets plus faibles
lasso-ridge.evaluation|What did Souhail measure|Which metrics and checks were used|Qu’a mesuré Souhail|Quels critères et contrôles a-t-il utilisés
lasso-ridge.selection|How often were exactly the right predictors kept|Did a larger sample solve the selection issue|À quelle fréquence les bonnes variables seules sont-elles retenues|Un échantillon plus grand a-t-il résolu le problème de sélection
lasso-ridge.penalty|Why can prediction and selection disagree|What happened with a much stronger penalty in the demo|Pourquoi prédire et sélectionner donnent-ils des résultats différents|Quel effet a une pénalité bien plus forte dans la démo
lasso-ridge.ridge|How does Ridge differ in variable retention|Which method can eliminate predictors|Comment Ridge se distingue-t-il dans le choix des variables|Quelle méthode peut éliminer des variables
stagehunt.summary|What does this project do for applicants|What is the main idea behind this tool|À quoi sert ce projet pour les candidats|Quelle est l’idée principale de cet outil
stagehunt.data|Where do the listings come from|Which offers are collected|D’où viennent les annonces|Quelles offres sont collectées
stagehunt.method|How does the pipeline work from collection to alerts|What happens after an offer is found|Comment fonctionne le traitement de la collecte aux alertes|Que devient une annonce une fois trouvée
stagehunt.tools|What tools make this work|Which technologies are listed for the pipeline|Quels outils font fonctionner ce projet|Quelles technologies sont indiquées pour ce pipeline
stagehunt.limit|What constraints affect usage|Why is deployment beyond personal use tricky|Quelles sont les contraintes d’utilisation|Pourquoi est-il délicat de dépasser un usage personnel
stagehunt.evaluation|How can the system be tested offline|What tests are available without real job offers|Comment tester le système hors ligne|Quels tests peut-on faire sans annonces réelles
stagehunt.match|When are two offers merged|What rules detect duplicate job posts|Quand deux offres sont-elles fusionnées|Quelles règles détectent les doublons
stagehunt.apply|Who actually submits an application|How far does application automation go|Qui envoie réellement la candidature|Jusqu’où va l’automatisation des candidatures
stagehunt.score|What affects an offer’s score|How are internships ranked|Qu’est-ce qui influence la note d’une offre|Comment les stages sont-ils classés
stagehunt.sync|What happens during a Sheets outage|How does it handle failed syncs and rate limits|Que se passe-t-il si Sheets est indisponible|Comment sont gérées les pannes de synchronisation et les limites de requêtes
stagehunt.schedule|When does it search for new listings|How frequently are searches scheduled|Quand les nouvelles offres sont-elles recherchées|À quelle fréquence les recherches sont-elles programmées
live-transformer.summary|What does the attention demo illustrate|What can you do with this model|Qu’illustre la démo d’attention|Que peut-on faire avec ce modèle
live-transformer.data|What material did it train on|How much text and training did it get|Sur quel texte a-t-il appris|Quelle quantité de texte et combien d’étapes ont servi à l’entraînement
live-transformer.method|How is attention steered|What changes before softmax|Comment oriente-t-on l’attention|Qu’est-ce qui change avant le softmax
live-transformer.tools|What is the implementation stack|Which technologies power the demo|Quelles technologies servent à l’implémentation|Quels outils font tourner la démo
live-transformer.limit|What are the limits of interpreting the bright links|What can this experiment actually demonstrate|Quelles sont les limites de l’interprétation des fils lumineux|Que peut réellement montrer cette expérience
live-transformer.evaluation|How is the browser implementation verified|What tolerance is used against PyTorch|Comment vérifie-t-on le calcul dans le navigateur|Quelle tolérance est utilisée face à PyTorch
live-transformer.architecture|How big is the network|How many layers and attention heads does it have|Quelle est la taille du réseau|Combien de couches et de têtes d’attention comporte-t-il
live-transformer.push|How can the winning word change|What happens with a push of three toward “model”|Comment le mot gagnant peut-il changer|Que produit un biais de trois vers « model »
live-transformer.figure|What do the threads and levels represent|How should I read the visualization|Que représentent les fils et les niveaux|Comment lire la visualisation
elfy.privacy|Where are messages processed|What happens to the conversation and model weights|Où sont traités les messages|Que deviennent la conversation et les poids du modèle
elfy.limit|What can you help with and where are your limits|Which tasks can you handle and what might go wrong|Que sais-tu faire et quelles sont tes limites|Quelles tâches peux-tu traiter et où peux-tu te tromper
"""

FRAMES = [
    ("{s}: {q}?", "{s} : {q} ?"),
    ("I’m reading about “{s}”. {q}?", "Je découvre ce sujet ({s}). {q} ?"),
    ("{q}? I mean {s}.", "{q} ? Je parle de cette rubrique : {s}."),
    ("Topic: {s}.\n{q}?", "Sujet : {s}.\n{q} ?"),
    ("{q}? Please use the portfolio entry on {s}.", "{q} ? Appuie-toi sur la fiche « {s} »."),
    ("Help me understand “{s}”. {q}?", "Je voudrais comprendre la partie « {s} ». {q} ?"),
]

UNKNOWN = [
    ("What was the total budget", "Quel était le budget total"),
    ("How many hours did Souhail spend on it", "Combien d’heures Souhail y a-t-il consacrées"),
    ("How many visitors saw it last week", "Combien de personnes ont visité la page la semaine dernière"),
    ("Which editor did Souhail use to write the first draft", "Quel éditeur Souhail a-t-il utilisé pour la première version"),
    ("How many people bookmarked it yesterday", "Combien de personnes ont ajouté la page à leurs favoris hier"),
    ("What was the exact date of the first prototype", "Quelle est la date exacte du premier prototype"),
    ("Which laptop did Souhail use for the first version", "Quel ordinateur portable Souhail a-t-il utilisé pour la première version"),
    ("What will the next release be called", "Comment s’appellera la prochaine version"),
]


FACETS = {
    "data": ("input data", "les données"),
    "method": ("method", "la méthode"),
    "tools": ("tools", "les outils"),
    "limit": ("limitations", "les limites"),
    "evaluation": ("evaluation", "l’évaluation"),
}


def comparisons(cards):
    projects = [key for key in SUBJECTS if key not in ("bio", "elfy")]
    for lang in (0, 1):
        for left, right in permutations(projects, 2):
            for facet, labels in FACETS.items():
                for i in range(3):
                    x = SUBJECTS[left][lang].split("|")[i]
                    y = SUBJECTS[right][lang].split("|")[(i+1) % 3]
                    topic = labels[lang]
                    q = (f"Compare the {topic} of these projects: {x} and {y}.",
                         f"Compare {topic} de ces deux projets : {x} et {y}.")[lang]
                    a = f"{x} — {cards[left, facet][lang]}\n{y} — {cards[right, facet][lang]}"
                    yield q, a, f"elfy-release/{FACTS}#{left}.{facet}+{right}.{facet}"
        for project in projects:
            for one, two in permutations(FACETS, 2):
                for i, subject in enumerate(SUBJECTS[project][lang].split("|")):
                    first, second = FACETS[one][lang], FACETS[two][lang]
                    q = (f"{subject}: cover the {first} and then the {second}.",
                         f"{subject} : présente d’abord {first}, puis {second}.")[lang]
                    a = f"{first.capitalize()} — {cards[project, one][lang]}\n{second.capitalize()} — {cards[project, two][lang]}"
                    yield q, a, f"elfy-release/{FACTS}#{project}.{one}+{project}.{two}"


def portfolio(site):
    notes = {n["id"]: n for n in json.loads((site / NOTES).read_bytes())}
    cards = {}
    project = None
    for line in (site / FACTS).read_text("utf8").splitlines():
        if m := re.fullmatch(r'  "?([\w-]+)"?: \{', line):
            project = m[1]
        elif m := re.fullmatch(r'    (\w+): stack\("([^"]+)"\),', line):
            cards[project, m[1]] = (m[2], m[2])
        elif m := re.fullmatch(r'    (\w+): say\("([^"]+)",', line):
            key, en = m[1], m[2]
        elif m := re.fullmatch(r'      "([^"]+)"\),', line):
            cards[project, key] = (en, m[1])

    for row in QUESTIONS.strip().splitlines():
        label, *questions = row.split("|")
        subject, facet = label.split(".")
        for lang, code in enumerate(("en", "fr")):
            if subject == "bio" or facet == "summary":
                a, file = notes[facet if subject == "bio" else subject][code], NOTES
            else:
                a, file = cards[subject, facet][lang], FACTS
            if "{" in a:
                raise ValueError(f"Unresolved site variable in {label}")
            for name in SUBJECTS[subject][lang].split("|"):
                for q in questions[2*lang:2*lang+2]:
                    for frame in FRAMES:
                        yield frame[lang].format(s=name, q=q), a, f"elfy-release/{file}#{label}"

    yield from comparisons(cards)
    for subject in SUBJECTS:
        if subject == "bio":
            continue
        for lang, names in enumerate(SUBJECTS[subject]):
            for i, pair in enumerate(UNKNOWN):
                for name in names.split("|"):
                    for frame in FRAMES[i % 2::2]:
                        answer = ("I don't know. The published project notes don’t give that detail.",
                                  "Je ne sais pas. La fiche du projet ne donne pas cette précision.")[lang]
                        yield frame[lang].format(s=name, q=pair[lang]), answer, f"elfy-release/{FACTS}#{subject}.unknown"
