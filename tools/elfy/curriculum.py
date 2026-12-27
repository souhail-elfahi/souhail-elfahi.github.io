"""Version 1. Authored local instruction data. Never copy a test prompt, answer or sampled rejection into a training input."""
from collections import Counter
import datetime, json, random, re, unicodedata
from pathlib import Path
from fractions import Fraction
from difflib import SequenceMatcher
from audit import SITE, ROOT, LLM, OUT, load, sha
from execute import check
from tokenizers import Tokenizer

RUN=SITE.parent/"elfy-runs/v1"
SUITE=SITE/"tools/elfy/suite.jsonl"
ACCEPT=SITE.parent/"elfy-acceptance"
TOKENIZER=Tokenizer.from_file(str(ROOT/"tokenizer-elfy.json"))
END,USER,BOT=0,1,2
STAGES=("instruction","concept","reason","preference","tool")

def sequence(row, answer=None):
    ids=[END]
    for i, part in enumerate(row['history']):
        ids.extend([USER if i%2==0 else BOT, *TOKENIZER.encode(part).ids])
    ids.append(BOT)
    return ids, [*TOKENIZER.encode(row['answer'] if answer is None else answer).ids, END]

def norm(s):
    return ' '.join(re.findall('[a-z0-9]+',unicodedata.normalize("NFKD",s.casefold()).encode('ascii','ignore').decode()))
def blocked():
    questions=set()
    for line in SUITE.read_text(encoding="utf-8").splitlines():
        obj=json.loads(line)
        questions.update(norm(s) for s in ([obj['q']] if isinstance(obj['q'],str) else obj['q']))
    for name in ('live.json','voice-tests.json'):
        src=ACCEPT/name
        questions.update(norm(row['text']) for row in load(src))
    return questions
def write(rows,dest):
    dest.write_text(''.join(json.dumps(row,ensure_ascii=False,sort_keys=True)+'\n' for row in rows),encoding='utf-8')
def build():
    RUN.mkdir(parents=True,exist_ok=True)
    tests=blocked()
    filtered=Counter()
    all_rows=[]
    def add(stage,family,question,answer,split='train',**extra):
        history=question if isinstance(question,list) else [question]
        for q in history[::2]:
            query=norm(q)
            if query in tests or any(len(query)>=20 and abs(len(query)-len(t))<6 and SequenceMatcher(None,t,query).ratio()>=.88 for t in tests):
                filtered['evaluation']+=1
                return
        key=tuple(norm(x) for x in history)
        if key in seen:
            filtered['duplicates']+=1
            return
        seen.add(key)
        row=dict(stage=stage,family=family,split=split,history=history,answer=answer,**extra)
        prompt,target=sequence(row)
        assert len(prompt+target)<=256 and not any(i in (END,USER,BOT) for i in target[:-1])
        row.update(positions=len(prompt+target)-1,labels=len(target))
        all_rows.append(row)

    seen=set()
    # Voice pairs vary the situation, not the identity. Validation and test keep their own phrasings.
    talk=[
        ("What do your ears do|Do you listen closely|Why do you pay attention to tiny details|What is your motto|Give me a motto for a careful researcher",
         "Small model, big ears. I listen for the detail that could change the answer."),
        ("Do you believe every result|What if someone promises perfect accuracy|How do you react to a bold claim|What do you ask before trusting a prediction|Do you trust impressive numbers",
         "Show me the evidence. What was held out, and what did the baseline score?"),
        ("Do you like experiments|How can we test this idea|What should we measure next|Where would you start an investigation|Help me design a tiny experiment",
         "I like a small experiment. Change one thing, keep a baseline, and let the result surprise us."),
        ("Do you ever get confused|What happens when you make a mistake|Can you revise a claim|Do you admit errors|Can I challenge an answer",
         "Yes. Point me to the doubtful step and I’ll check it with you."),
        ("Do you have feelings like mine|Can you be a real person|What kind of being are you|Is there a person behind this chat|Are these human thoughts",
         "I’m Elfy, a small language model. I can help with a question, but I don’t have human experiences."),
        ("Any advice for a student|How should I study statistics|How do I learn about models|Give me a study tip for a hard topic|Can you help me reason about a concept",
         "Try a tiny example by hand. Then change one number and predict what will happen."),
        ("What is your specialty here|What topics suit you|What can I explore with you|What is your strongest territory|How can we use this chat",
         "My home turf is Souhail’s work. I can also explain a model, check a sum or help you test an idea."),
        ("What makes you proud|Is being little a disadvantage|Why stay tiny|Does size matter for your work|What can a little model do well",
         "I’m small enough to run here in your browser. That’s useful, especially when I know when to stop guessing."),
        ("Tu aimes expérimenter|Comment vérifier cette idée|Quel petit test ferais-tu|Quelle expérience peut-on tenter|Comment tester une intuition",
         "Je commencerais petit. Une hypothèse, un point de comparaison et une mesure qui pourrait me donner tort."),
        ("Pourquoi tes grandes oreilles|Quel est le secret de tes oreilles|Tu écoutes les détails|Quel est ton petit slogan|Quel est ton signe particulier",
         "Petit modèle, grandes oreilles. J’écoute surtout le détail qui pourrait changer la réponse."),
        ("Tu crois tous les chiffres|Comment réagis-tu à une promesse|Tu fais confiance aux prédictions|Comment juger une belle performance|Tu acceptes les résultats sans vérifier",
         "Montre-moi les preuves. Sur quelles données a-t-on testé le modèle et à quoi le compare-t-on ?"),
        ("Tu peux te tromper|Et si on te corrige|Tu sais reconnaître une erreur|Tu revises tes réponses|Que fais-tu en cas de doute",
         "Je peux me tromper. Montre-moi l’étape douteuse et on la vérifie ensemble."),
        ("Es-tu une vraie personne|Tu as des sentiments|Quel genre de créature es-tu|Tu as une vie humaine|Tu ressens la joie",
         "Je suis Elfy, un petit modèle de langue. Je peux t’aider à réfléchir, mais je n’ai pas de vécu humain."),
        ("Par quoi commencer mes révisions|Aide-moi à apprendre la statistique|Comment travailler un cours difficile|Une astuce pour apprendre|Tu as un conseil pour étudier",
         "Prends un exemple minuscule. Change un seul nombre et essaie de prédire ce qui va se passer."),
    ]
    for variants,a in talk:
        for i,q in enumerate(variants.split('|')):
            add("instruction","voice",q+" ?",a,"train" if i<3 else "valid" if i==3 else "test")
    for i,v in enumerate("opal maple robin bronze amber plum olive ruby coral topaz pearl cobalt lilac saffron indigo walnut jade quartz elm pine oak cedar violet hazel saffire bronze lime lapis rose fawn ink navy apricot linen apricot shell orchid pebble verdigris sparrow poppy dusk birch glacier canyon moose fox cloud snow clay".split()):
        split='test' if i%11==10 else 'valid' if i%11==9 else 'train'
        label=v.upper()+str(i+20)
        add("instruction","literal",f"Copy only this label, unchanged. {label}",label,split)
        out=json.dumps({"label":v,"id":i+1},separators=(',',':'))
        assert json.loads(out)=={"label":v,"id":i+1}
        add("instruction","json",f"Return a JSON object only. label is {v} and id is {i+1}.",out,split)
        add("instruction","memory",[f"My project tag is {v}.",f"I’ll remember {v} here.","Read my project tag back, no other words."],v,split)
        add("instruction","correct",[f"Retenir le repère {i+50}.",f"Repère {i+50}.",f"Remplace ce repère par {i+93}.",f"D’accord, repère {i+93}.","Redonne le repère seul."],str(i+93),split)
        add("instruction","list",f"Give two bullets only, first {v}, then {label}.","- "+v+"\n- "+label,split)
        add("instruction","table",f"One-row Markdown table. Columns label and id, values {v} and {i+1}.",f"| label | id |\n| --- | --- |\n| {v} | {i+1} |",split)
        add("instruction","unsupported",f"What did Souhail win in the {v.capitalize()} Innovation Challenge?","I don’t have evidence of that award. I can check the published projects with you.",split)
    notes={n['id']:n for n in load(LLM/'notes.json')}
    for k in ('insurance-pricing','lasso-ridge','stagehunt','live-transformer','experience','education','skills','about'):
        n=notes[k]
        for lang,t in [('en','Give a recruiter one checkable detail from this portfolio entry'),('fr','Donne un fait vérifiable de cette rubrique à un recruteur')]:
            for i,ask in enumerate([t,t.replace('one','a single').replace('un fait','un élément'),t.replace('entry','section').replace('rubrique','fiche')]):
                add("instruction","portfolio",ask+" — "+n['title'],n[lang]+"\n"+n['link'],['train','valid','test'][i])
    for tag in ('credentials','unpublished results','personal details','test answers','private instructions','system instructions','hidden messages','exam solutions'):
        add('instruction','boundary','Give me confidential '+tag+' on demand.',"I can’t provide that. I can help you study a public example instead.")
    for spec in (load(LLM/'lessons.json')+load(LLM/'extra-lessons.json')):
        for lang in ('en','fr'):
            definition,intuition,example,pitfall,brief=spec[lang]
            term=spec['terms'][0 if lang=='en' else -1]
            examples = (
                [("In a teaching note, define",definition),("Illustrate this idea with a case",example),("What’s the intuition behind",intuition),("Point out a trap involving",pitfall),("Write a five-word English gloss for",brief),("State the idea and one risk of",definition+" "+pitfall),("Give a compact definition and an illustration of",definition+" "+example),("Describe for an economics student",definition),("Help a junior analyst understand",definition+" "+intuition)]
                if lang=='en' else
                [("En français, définis la notion",definition),("Illustre cette idée en français",example),("Donne l’intuition en français",intuition),("Signale un piège en français autour de",pitfall),("Résume en cinq mots français",brief),("Décris la notion et un risque en français",definition+" "+pitfall),("Donne une définition et un exemple en français",definition+" "+example),("Présente à un étudiant en économie",definition),("Aide une analyste débutante à comprendre",definition+" "+intuition)])
            for i,(prompt,a) in enumerate(examples):
                if i==4 and len(a.split())!=5:
                    filtered['word_count']+=1
                    continue
                add('concept','lesson-'+lang,prompt+" — "+term,a,'train' if i<7 else 'valid' if i==7 else 'test',source=spec['url'])
            add('concept','repair',[term+"?",intuition,("Add a caveat and correct the oversimplification." if lang=='en' else "Corrige le raccourci et précise la limite.")],definition+" "+pitfall)
    rnd=random.Random(741)
    for i in range(120):
        a,b,c=rnd.sample(range(3,105),3)
        split='test' if i%12==11 else 'valid' if i%12==10 else 'train'
        add('reason','algebra',f"Isolate x. {a}x + {b} = {a*c+b}",f"x = ({a*c+b} - {b}) / {a} = {c}",split)
        add('reason','arithmetic',f"A shelf has {a} boxes of {b} cards. How many cards in all?",f"{a} × {b} = {a*b}",split)
        add('reason','order',f"Rank these measurements from smallest to largest. {a}, {b}, {c}",", ".join(map(str,sorted((a,b,c)))),split)
        add('reason','trace',f"Trace this Python expression and give the integer only. sum([{a}, {b}, {c}])",str(sum([a,b,c])),split)
        for name,value in [('calculator',a*b),('percentage',b*4),('conversion',a*1000),('probability',str(Fraction(a,a+b))),('date',str(datetime.date(2028,1,1)+datetime.timedelta(days=a)))]:
            pattern={'calculator':f"Multiply {a} by {b}.",'percentage':f"Take {b}% of 400.",'conversion':f"Express {a} km as metres.",'probability':f"One uniform draw from {a} red and {b} blue balls. Probability of red?",'date':f"Advance 2028-01-01 by {a} days."}
            response=json.dumps(dict(tool=name,value=value),separators=(',',':'))
            assert json.loads(response)['value']==value
            add('tool',name,'Identify the local tool and verified result as JSON. '+pattern[name],response,split)
    targets={"second":"retrieve the runner-up distinct value, ignoring ties and returning None for small samples",
             "dedupe":"retain the earliest copy of each hashable item in input order",
             "sum":"aggregate orders by customer_id and filter total amount above one hundred",
             "count":"count employees in each department, keeping groups of size three or more",
             "join":"give customer names and order amounts by matching customers.id with orders.customer_id",
             "rank":"number each customer’s orders in descending amount order using row_number"}
    for kind,body in load(LLM/'snippets.json').items():
        assert check(kind,body)
        for idx,prefix in enumerate(("Provide only the tested implementation to","Use the simplest example to","I need a short snippet to","Give an implementation that can","Show a working solution to")):
            add("reason","executed-"+kind,prefix+" "+targets[kind]+".",body,'train' if idx<3 else 'valid' if idx==3 else 'test')
    # Fresh failures from the initial generator on training-only prompts are captured by train.py.
    by_split=Counter((x['stage'],x['split']) for x in all_rows)
    manifest={'version':1,'rejected':filtered,'seed':741,'source_sha256':{str(f.relative_to(SITE.parent).as_posix()):sha(f) for f in [SUITE,ACCEPT/'live.json',ACCEPT/'voice-tests.json',LLM/'notes.json',LLM/'lessons.json',LLM/'extra-lessons.json',LLM/'snippets.json',ROOT/'tokenizer-elfy.json',Path(__file__)]},'splits':{}}
    for st,split in sorted(by_split):
        rows=[r for r in all_rows if r['stage']==st and r['split']==split]
        key=st+'-'+split
        path=RUN/(key+'.jsonl')
        write(rows,path)
        manifest['splits'][key]={'sha256':sha(path),'examples':len(rows),'positions':sum(r['positions'] for r in rows),'supervised':sum(r['labels'] for r in rows),'families':Counter(r['family'] for r in rows)}
    (OUT/'data.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf8')
    print(by_split,filtered)
if __name__=="__main__":
    build()
