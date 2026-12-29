import type { Input } from "../model/inputs.ts";
import type { View } from "../lab/state.ts";

export const frenchViews: Record<View, string> = {
  transformer: "Inférence du transformer",
  train: "Entraîner un modèle",
  convolution: "Filtres de convolution",
  diffusion: "Diffusion directe",
  regression: "Régression pondérée",
};

export const frenchLab: Record<View, { h: string; p: string; alt: string }> = {
  transformer: {
    h: "Modifier l’attention et observer la prédiction",
    p: "Un petit transformer entraîné sur un corpus anglais lit 16 mots et prédit le suivant. Orientez son attention vers un de ces mots pour comparer les prédictions.",
    alt: "Vue 3D du transformer. Les embeddings d’entrée sont en bas, sous les sorties des trois blocs. Chaque branche représente un mot et les fils matérialisent l’attention.",
  },
  train: {
    h: "Peut-il apprendre la règle ?",
    p: "Saisissez quatre lettres ou choisissez-les à l’écran. Entraînez un petit transformer à partir d’exemples, puis essayez de le piéger.",
    alt: "Vue 3D de votre transformer. Chaque branche représente un symbole dans la prédiction en cours.",
  },
  convolution: {
    h: "Appliquer des filtres fixes à une image",
    p: "Les données d’un projet forment une image de 32 × 32 pixels. Trois couches y appliquent des filtres de contours, de flou et de contraste. Éclairez une zone pour voir à quel projet l’image ressemble encore.",
    alt: "Une image d’entrée et trois couches 3D d’images filtrées de plus en plus petites, jusqu’aux 128 sorties.",
  },
  diffusion: {
    h: "Ajouter du bruit, étape par étape",
    p: "On ajoute du bruit à 256 points tirés des données d’un projet. La règle de Bayes permet ensuite d’estimer de quel projet ils proviennent.",
    alt: "Les mêmes 256 points en 3D à huit niveaux de bruit, des données d’origine à gauche au bruit pur à droite.",
  },
  regression: {
    h: "Pondérer une observation",
    p: "Un plan est ajusté aux résultats d’un projet par les moindres carrés. Ajoutez un point artificiel et augmentez son poids pour voir comment le plan s’incline.",
    alt: "Points de données en 3D et plan ajusté. Les fils verticaux représentent les résidus.",
  },
};

export const frenchInputs: Record<Input, string> = {
  pricing: "Fréquence des sinistres",
  lasso: "Sélection par le LASSO",
  stagehunt: "Similarité des intitulés d’offres",
  model: "Surface de perte du transformer",
};

export const frenchRefused: Partial<Record<Input, string>> = {
  pricing: "la moitié des cellules sont exclues et le filtre nécessite une image complète.",
  lasso: "les lignes correspondent à des jeux de données simulés distincts et ne forment pas une échelle.",
  stagehunt: "l’ordre des intitulés n’a aucune signification numérique.",
};

export const frenchFields = {
  pricing: { x: { name: "bonus-malus", unit: "points" }, y: { name: "âge du conducteur", unit: "ans" },
    value: { name: "fréquence des sinistres", unit: "sinistres par année-contrat" },
    note: "Les exclusions de l’étude tarifaire sont conservées : moins de 300 années-contrats ou moins de 15 sinistres avec un montant." },
  model: { x: { name: "direction aléatoire 1", unit: "normes des poids" }, y: { name: "direction aléatoire 2", unit: "normes des poids" },
    value: { name: "perte d’entraînement", unit: "nats" },
    note: "La perte est mesurée sur une fenêtre d’entraînement sur quatre." },
};
