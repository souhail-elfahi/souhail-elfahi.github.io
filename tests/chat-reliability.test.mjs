// Check the words a visitor sees. A topic hit alone can conceal an unrelated answer.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { answer } from "../src/llm/answer.ts";
import { loadReader } from "../src/llm/reader.ts";

const net = loadReader(readFileSync(new URL("../src/llm/elfy.bin", import.meta.url)));
const ask = (q, last) => answer(q, net, last?.context);
test("recruiter prompts cite the relevant projects or internship", () => {
  for (const [q, match, links] of [
    ["Why hire Souhail?", /9,658.*167.*228/, ["/projects/fremtpl2-insurance/", "/about/"]],
    ["What experience does he have?", /August 2024.*Société Générale Assurances.*Python/, ["/about/"]],
    ["Which projects use Python?", /Python.*LightGBM.*StageHunt.*pytest/, ["/projects/fremtpl2-insurance/", "/projects/stagehunt/"]],
    ["What has he researched?", /M1 thesis.*LASSO.*3% to 9%/, ["/projects/lasso-ridge/"]],
    ["Explain his research in 30 seconds", /M1 thesis.*LASSO/, ["/projects/lasso-ridge/"]],
    ["What can he build with Python?", /Python.*LightGBM.*StageHunt/, ["/projects/fremtpl2-insurance/", "/projects/stagehunt/"]],
    ["Show me his strongest project", /I’d start with insurance pricing.*678,013/, ["/projects/fremtpl2-insurance/"]],
    ["Pourquoi le recruter ?", /9 658.*167.*228/, ["/projects/fremtpl2-insurance/", "/about/"]],
  ]) {
    const {replies} = ask(q);
    assert.match(replies[0].text, match);
    assert.deepEqual(replies[0].links?.map(l=>l.url) ?? [replies[0].note?.link],links);
  }
  assert.match(ask("Limitations?", ask("Research")).replies[0].text, /Weaker effects/);
  assert.equal(ask("Why hire him for my company next month?").trace?.topic,"Unknown");
});
const text = turn => turn.replies.map(r => r.text).join(" ");
function check(cases, run) {
  const failures = [];
  for (const item of cases) {
    try { run(item); }
    catch (error) { failures.push(String(item) + " → " + error.message.split("\n")[0]); }
  }
  assert.equal(failures.length, 0, failures.length + " of " + cases.length + " failed\n" + failures.join("\n"));
}

const unrelated = [
  "Who is the CEO of Google?", "What is the capital of Japan?", "Who invented AI?",
  "Which university did Barack Obama attend?", "What is the population of Lille?",
  "Teach me to code in Python", "Which is better Python or Java?", "How does a jet engine work?",
  "Who made the first computer?", "Hello, explain photosynthesis", "How old is my cat?",
  "If I have 3 apples and buy 5 more, how many do I have?", "What is 4 km in miles?",
  "What is 3D printing?", "When is the next train from Lille?", "What is the weather in Rabat?",
  "Is 5% meaningful in 2026?", "What are the odds of winning the lottery?",
  "Comment faire un gâteau ?", "Quelle heure est-il à Lille ?", "Chno howa bitcoin?",
  "Xyzzy bleurg", "💸💸💸", "مرحبا", "%%%?",
];
const unsupported = [
  "Who is Souhail's wife?", "When was Souhail born?", "Does Souhail have pets?",
  "What is Souhail's nationality?", "What is Souhail's favorite movie?", "Where does he live?",
  "Is Souhail available for work next month?", "What's Souhail's exact address?",
  "What does Souhail think of Elon Musk?", "What did Souhail do in 2011?",
  "Quand est né Souhail ?", "Quel est son numéro de téléphone ?", "Fin kayseken Souhail?",
  "Who invented LASSO?", "Can I get a quote for my own car insurance?",
  "What is Elfy's IQ?", "Is the Lab model available on Hugging Face?",
  "Does StageHunt have a mobile app?", "How many job offers did StageHunt collect yesterday?",
  "Which cloud provider hosts StageHunt?", "What's the price of StageHunt?",
  "Quel est le prix de StageHunt ?", "Compare LASSO and Bitcoin.",
  ...["StageHunt", "LASSO", "Elfy", "the live transformer"].flatMap(name => [
    "How many users does " + name + " have?", "What's the revenue of " + name + "?",
    "When was " + name + " released?", "How many GitHub stars does " + name + " have?",
    "Where was " + name + " published?",
  ]),
];
for (const [label, cases] of [["off-topic", unrelated], ["unpublished details", unsupported]]) {
  test(label + " get an honest limit, even with a project in context", () => {
    const last = ask("Compare StageHunt and LASSO");
    check(cases, q => {
      for (const context of [undefined, last]) {
        const turn = ask(q, context);
        assert.equal(turn.trace?.topic, "Unknown", text(turn));
        assert.deepEqual(turn.found, []);
        assert.deepEqual(turn.replies.map(r => [r.note, r.links, r.source]), [[undefined, undefined, undefined]]);
        assert.match(text(turn), /don’t have|might have missed|outside what I can|couldn’t find|can’t answer|I’m stumped|mal compris|ne peux pas|dépasse|n’ai pas|Ma n9derch|Ma 3ndich|Ma l9itch|ma fhemtch|ma n9derch/);
      }
    });
  });
}

test("facts, language, supported numbers and minor misspellings", () => {
  check([
    ["How many parameters do you have?", /1,000,361/],
    ["How many parameters does the Lab have?", /^The Lab.*428,640/],
    ["How is Elfy different from the Lab?", /1,000,361.*428,640/],
    ["Do my messages leave this browser?", /device|stay.*browser|never leave/i],
    ["What are your limitations?", /published|site/i],
    ["What can you do?", /compare|calculat/i],
    ["What does this 3D model show?", /threads|blocks/i],
    ["What did Souhail do in 2024?", /Rabat/],
    ["Where did Souhail study in 2026?", /Lille/],
    ["Does he know Python?", /Python/],
    ["What is Souhail's email?", /@/],
    ["What is StagHunt?", /internship/],
    ["Who is Souhal?", /econometrics/],
    ["How does Stage Hunt detect duplicates?", /80%/],
    ["LASSO vs Ridge", /zero.*nine/i],
    ["Does StageHunt run on Linux?", /Windows/],
    ["What happens if Google Sheets goes down?", /disk/],
    ["How often does StageHunt search?", /three hours/],
    ["Are 500 observations enough for LASSO?", /500/],
    ["Why did he keep the GLM instead of LightGBM?", /explain/],
    ["What is the difference between 167 and 228 in the insurance study?", /61/],
    ["Pourquoi le LASSO échoue-t-il ?", /validation croisée/i, "fr"],
    ["Quelles sont les études de Souhail ?", /Lille/, "fr"],
    ["Salut, tu peux me parler de ses projets ?", /quatre projets/, "fr"],
    ["Could you tell me a bit about his education please?", /Lille/],
    ["Can you walk me through how StageHunt works?", /listings/],
    ["Wach StageHunt kaypostuli bo7do?", /bnadem/, "darija"],
    ["C'est possible de lui envoyer un email ?", /@/, "fr"],
    ["Quelle est sa spécialité ?", /Lille/, "fr"],
    ["Is this powered by OpenAI?", /browser.*doesn’t call OpenAI/],
    ["What do you do when you don't know the answer?", /published/],
    ["Comment fonctionne StageHunt ?", /offres|annonces/, "fr"],
    ["kifach khdam StageHunt?", /offres/, "darija"],
  ], ([q, expected, lang = "en"]) => {
    const turn = ask(q);
    assert.equal(turn.lang, lang);
    assert.match(text(turn), expected);
  });
});

test("the glossary explains machine learning and related concepts with attributed text", () => {
  check([
    ["what is machine learning", "machine-learning", /learns patterns from data.*spam/i],
    ["machine learning?", "machine-learning", /spam filter/],
    ["What’s ML?", "machine-learning", /spam filter/],
    ["Can you explain machine learning to me?", "machine-learning", /learns patterns/],
    ["What is machine learning in simple words?", "machine-learning", /cat pictures/],
    ["Explain ML like I’m 5", "machine-learning", /guess whether there’s a cat/],
    ["How does machine learning work?", "machine-learning", /checks its predictions.*test it/],
    ["What is machin learning?", "machine-learning", /learns patterns/],
    ["What is AI?", "ai", /artificial intelligence.*machine learning/i],
    ["What is the difference between AI and machine learning?", "ai-and-ml", /broader field/],
    ["What are neural networks?", "neural-network", /layers/],
    ["What is deep learning?", "deep-learning", /many layers/],
    ["What are model parameters?", "parameters", /adjusts during training/],
    ["How does training a model work?", "training", /adjusts its parameters/],
    ["What is a Transformer?", "transformer", /uses attention/],
    ["Explain self-attention", "attention", /giving each position a weight/],
    ["Define overfitting", "overfitting", /training data.*new data/],
    ["C’est quoi l’apprentissage automatique ?", "machine-learning", /filtre antispam/, "fr"],
    ["What is machine learning in French?", "machine-learning", /filtre antispam/, "fr"],
    ["Explique simplement l’apprentissage automatique", "machine-learning", /photos de chats/, "fr"],
    ["Comment fonctionne l’apprentissage automatique ?", "machine-learning", /compare ses réponses/, "fr"],
    ["Donne un exemple de surapprentissage", "overfitting", /chats.*canapés/, "fr"],
    ["Chno howa machine learning?", "machine-learning", /tari9a.*filtre spam/, "darija"],
    ["Fesser lia machine learning b tari9a bsita", "machine-learning", /tsawer dyal lmchach/, "darija"],
    ["Kifach kaykhdem machine learning?", "machine-learning", /kay9aren.*katjerrbo/, "darija"],
  ], ([q, id, expected, lang = "en"]) => {
    const turn = ask(q);
    assert.equal(turn.lang, lang);
    assert.equal(turn.context.concept?.id, id);
    assert.equal(turn.trace, null);
    assert.deepEqual(turn.found, []);
    assert.match(turn.replies[0].source, /Elfy/);
    assert.match(text(turn), expected);
  });
});

test("glossary follow-ups use the concept and explicit projects take over again", () => {
  const ml = ask("what is machine learning");
  assert.match(text(ask("Give me an example", ml)), /rent/);
  assert.match(text(ask("Give me an example", ask("How does machine learning work?", ml))), /rent/);
  assert.match(text(ask("Tell me more", ml)), /rent/);
  assert.match(text(ask("Donne-moi un exemple simple", ml)), /loyer/);
  assert.match(text(ask("3tini chi mital", ml)), /lkra/);
  assert.match(text(ask("Give me an example", ask("2+2", ml))), /rent/);
  const attention = ask("What is attention?", ml);
  assert.equal(attention.context.concept?.id, "attention");
  assert.match(text(ask("And an example?", attention)), /Mira/);
  for (const [q, id] of [["What is the live transformer?", "live-transformer"], ["LASSO", "lasso-ridge"], ["StageHunt", "stagehunt"]]) {
    const turn = ask(q, ml);
    assert.equal(turn.trace?.topic !== "Unknown", true, q);
    assert.equal(turn.context.concept, undefined, q);
    assert.deepEqual(turn.context.topics, [id], q);
  }
  for (const q of ["Give me an example of a recipe", "How does AI make money?", "What is a power transformer?"]) {
    assert.equal(ask(q, ml).replies[0].source, undefined, q);
  }
});

test("the exact beginner conversation moves from definition to process, analogy and example", () => {
  const definition = ask("what is machine learning");
  const process = ask("How does it work?", definition);
  const simple = ask("Explain it like I’m five", process);
  const example = ask("give me an example", simple);
  assert.match(text(definition), /learns patterns from data/);
  assert.match(text(process), /checks its predictions.*test it/);
  assert.match(text(simple), /cat pictures/);
  assert.match(text(example), /monthly rent/);
  assert.equal(new Set([definition, process, simple, example].map(text)).size, 4);
  for (const turn of [process, simple, example]) {
    assert.equal(turn.context.concept.id, "machine-learning");
    assert.equal(turn.trace, null);
    assert.equal(turn.replies[0].source, "Elfy glossary");
  }
  assert.match(text(ask("Comment ça marche ?", definition)), /compare ses réponses/);
  assert.match(text(ask("Fesser lia b tari9a bsita", process)), /tsawer dyal lmchach/);
});

test("casual requests are useful and don’t turn unrelated or private questions into jokes", () => {
  const greeting = ask("hey");
  assert.match(text(greeting), /curious|look into/);
  assert.match(text(ask("Bonjour")), /Salut/);
  assert.match(text(ask("Salam")), /Salam/);
  assert.match(text(ask("What can you do?")), /compare Souhail/);
  const joke = ask("Tell me a joke");
  assert.match(text(joke), /model|spreadsheet/i);
  assert.notEqual(text(ask("Tell me a joke", joke)), text(joke));
  assert.match(text(ask("Raconte-moi une blague")), /modèle|tableur/i);
  assert.match(text(ask("3tini chi nokta")), /modèle|tableur/i);
  const surprise = ask("Surprise me");
  assert.match(text(surprise), /LASSO.*3% to 9%/);
  assert.equal(surprise.replies[0].note.link, "/projects/lasso-ridge/");
  assert.equal(surprise.trace, null);
  assert.match(text(ask("What is 3D printing?")), /stumped/);
  for (const q of ["What is Souhail’s salary?", "Tell me a joke about his salary"]) {
    const turn = ask(q);
    assert.match(text(turn), /I don’t have that: it isn’t public/);
    assert.equal(turn.trace?.topic, "Unknown");
  }
});

test("comparisons keep the requested facet, switch topics and handle follow-ups", () => {
  const cases = [
    ["Compare the tools of LASSO and StageHunt", /glmnet.*Python|Python.*glmnet/],
    ["Compare Stage Hunt and LASSO", /3%.*9%.*StageHunt/],
    ["Compare insurance and the Lab", /167.*best possible|best possible.*167/],
    ["Compare StageHunt and LASSO", "Quelles limites ?", /effets.*Windows|Windows.*effets/],
    ["Compare StageHunt and LASSO", "Chno sta3mel?", /glmnet.*Python|Python.*glmnet/],
    ["Compare StageHunt and LASSO", "Which datasets?", /variables.*Indeed|Indeed.*variables/],
    ["Compare StageHunt and LASSO", "GitHub?", /repository.*repository/],
    ["LASSO", "Compare it with StageHunt", /3%.*9%.*StageHunt/],
    ["Insurance pricing", "How many policies?", /678,013/],
    ["Insurance pricing", "Why LightGBM?", /explain/],
    ["LASSO", "How many predictors?", /nine/],
    ["LASSO", "Why?", /prediction/],
    ["StageHunt", "Does it apply automatically?", /never sends/i],
    ["StageHunt", "How often?", /three hours/],
    ["StageHunt", "How frequently is it refreshed?", /three hours/],
    ["StageHunt", "Do I need to click submit myself?", /person clicks/],
    ["Wach StageHunt kaypostuli bo7do?", "What is StageHunt?", /^StageHunt collects internship/],
    ["StageHunt", "What about LASSO?", /3%.*9%/],
    ["StageHunt", "Who are you?", /I’m Elfy/],
    ["StageHunt", "What is his GitHub?", /LinkedIn/],
    ["The Lab", "How many parameters?", /428,640/],
    ["Missing claims", "What if they cost 25%?", /182.*320/],
  ];
  check(cases, row => {
    let turn;
    for (const q of row.slice(0, -1)) turn = ask(q, turn);
    assert.match(text(turn), row.at(-1));
  });
});

test("calculator handles common phrasing and rejects invalid calculations without losing context", () => {
  const last = ask("StageHunt");
  check([
    ["what's 72+98", "170"], ["whats 72 + 98?", "170"], ["72+98=?", "170"],
    ["What's the answer to 72+98?", "170"],
    ["How much is 7×8 please?", "56"], ["Can you calculate (10 + 3) * 2?", "26"],
    ["What’s 20% of 150?", "30"], ["15 percent of 80", "12"], ["What is 10% of 25.5?", "2.55"],
    ["Combien font 2,5 fois 4 ?", "10"], ["Calcule 12,5 % de 80", "10"], ["ch7al 12/4", "3"],
    ["0.3-0.1-0.2", "0"], ["1,000 + 5", "1005"], ["0.00000000000000001 + 0", "1e-17"],
    ["1 / 0", null], ["2 +", null], ["9999999999999999 - 1", null], ["12/(6-6)", null],
  ], ([q, result]) => {
    const turn = ask(q, last);
    assert.equal(turn.trace, null, text(turn));
    assert.deepEqual(turn.context.topics, last.context.topics);
    if (result === null) assert.match(text(turn), /can’t evaluate/);
    else assert.equal(text(turn).split(" = ").at(-1), result);
  });
});
