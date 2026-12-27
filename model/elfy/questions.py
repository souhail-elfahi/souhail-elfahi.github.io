"""Labelled question fragments, with deterministic multi-intent and spelling augmentation.
Only public portfolio subjects. No chat logs, external corpus or held-out questions."""
import random
import re
import unicodedata

def words(q):
    return re.findall("[a-z0-9]+", "".join(c for c in unicodedata.normalize("NFD", q.lower())
                                            if not unicodedata.combining(c)))

# Each line pairs a set of output labels with independent phrasings. A facet can
# stand alone in conversation or be asked about either side of a comparison.
SUBJECTS = """
hello|hey|hi|hello|yo|salam|slm|bonjour|coucou|salut|what's up|whats up|how are you|labas|kidayr|hi there|good morning|wassup|good evening
thanks|thank you|thanks|thx|thank you so much|merci|merci beaucoup|chokran|shukran|shukran bzaf|bye|see you|goodbye|nice thanks
elfy|who are you|your name|what are you|what is your name|are you chatgpt|are you real|are you human|are you an ai|are you a bot|who made you|who created you|how smart are you|how big are you|elfy|your model|this chat|chatbot|chat model|how do you work|what can you do|what can i ask you|working on right now|current project|five hundred million|500m|500 million|the home page model|the homepage transformer|chkoun nta|chno smitek|chkoun saybek|wach nta chatgpt|qui es tu|tu es qui|c'est quoi elfy|comment tu fonctionnes
train|can i train a model|teach it|teach you|train my own|train a transformer|can i train one|make my own model|can i teach it something|learn a rule|train from scratch myself|train one yourself|train the model myself|memorize text|permutation game|teach it my text|entrainer mon propre modele|je peux entrainer un modele|kifach n9erri chi modele|bghit n9erri model dyali
about|souhail|who is souhail|who is he|who is this guy|his background|his bio|about him|introduce him|introduce yourself souhail|souhail elfahi|what does he do|his profile|what is his story|the person behind this portfolio|data scientist and econometrician|qui est souhail|son parcours|presente le|parle moi de lui|chkoun howa souhail|chkoun howa|3la souhail
education|education|studies|degree|training background|academic background|college|university|university of lille|which school|masters|master's degree|m2|m1|diploma|what does he study|what do you study|what did souhail study|where did he go to university|what is he studying|applied econometrics|data science for economics|formation universitaire|ses etudes|quel diplome|il etudie quoi|ou etudie souhail|quelle universite|fin kay9ra|fin kat9ra|chno kay9ra|9raya dyalo
experience|experience|his work history|previous job|has he worked|where did he work|did he do an internship|has he done an internship|has he ever interned|his internship|societe generale assurances|rabat|internship in morocco|professional background|work experience|professional experience|former employer|industry experience|ou a t il travaille|son stage|a fait un stage|experience professionnelle|tajriba|fin khdem|stage dyalo
skills|skills|his tech stack|which tools does he use|software|tools he knows|what does he know|technical skills|technology stack|coding languages|programming languages|does he know python|can he code|python|sql|r|pytorch|data engineering|statistics|machine learning skills|what is he good at|ses competences|quels outils utilise souhail|langages de programmation|maharat|chno kay3ref|chno kat3ref
contact|contact|email|e mail|email address|mail|how can i reach him|how do i hire him|get in touch|reach out|linkedin|github|resume|cv|message him|send him an email|contact details|socials|hiring|connect with souhail|contactez le|comment lui ecrire|son adresse mail|joindre souhail|le contacter|kifach nttasl bih|ntwasel m3ah|email dyalo
interests|hobbies|hobby|outside class|free time|his spare time|interests|what does he like|what does he read|outside work|quantum computing|quantum optimization|passions|ses loisirs|temps libre|informatique quantique|chno kaydir f we9t farigh|hwaayat dyalo
list|projects|his projects|your projects|show me his work|his portfolio|what has he built|what did you build|what has souhail built|what has he made|what did he make|show me all four projects|selected work|what can i explore|overview of his work|which project should i start with|ses projets|quels projets|ce qu il a construit|montre moi son travail|les projets|mashari3|chno dar|chno kayn f portfolio
"""

PROJECTS = """
insurance-pricing|insurance|insurance pricing|car insurance|motor insurance|insurance project|pricing project|car policies|pricing|freMTPL2|french insurance|pure premium|premiums|policies|insurance cost|missing claims|insurance policies|how much should insurance cost|assurance|assurance auto|tarification|prime pure|prix assurance|les sinistres|projet dyal assurance
lasso-ridge|lasso|ridge|lasso and ridge|lasso vs ridge|lasso ridge|lasso project|monte carlo thesis|variable selection|his m1 thesis|regression study|glmnet|regularization study|sparse regression|la selection de variables|memoire de m1|le projet lasso|lmemoire dyalo
stagehunt|stagehunt|stage hunt|internship search|internship search pipeline|job offers|job postings|internship offers|internship finder|job pipeline|job search tool|jobs project|internship scraper|job listings|internship hunter|offres de stage|recherche de stage|pipeline de stages|les offres|projet stagehunt
live-transformer|live transformer|live model|transformer project|transformer|attention|attention demo|lab model|tiny transformer|lab|lab transformer|3d transformer project|next word prediction|attention experiment|the browser experiment|attention heads|modele du lab|transformeur|le projet attention|l attention li f site
"""

FACETS = """
method|method|approach|algorithm|how does it work|how did he do it|how was it built|how it works|what did he do|technique|methodology|walk me through the process|implementation|under the hood|comment ca marche|quelle methode|fonctionnement|kifach khddam|kifach dar
tools|tools|technology|tech stack|stack|technologies|frameworks|libraries|which language|programming language|what was it built with|what was used|what did he use|what software|built in python|quels outils|quelle stack|quel langage|chno sta3mel|bach khdem
limit|limitations|weaknesses|pitfalls|downsides|limits|what can go wrong|where does it fail|caveats|main assumption|biggest problem|what is the catch|what can it not do|risks|drawbacks|flaws|what could break|what is missing|weak points|quelles limites|les defauts|hypotheses|quels risques|fin kayghlet|chno lmochkil
evaluation|evaluation|verification|how did he check|how was it tested|how was it validated|tests|metrics|accuracy|benchmark|how reliable is it|how did he measure performance|how do we know|how was it evaluated|validation|comment verifier|quels tests|performance|kifach testa
data|data|dataset|inputs|data set|what kind of data|data source|sample size|how much data|how many rows|where does the data come from|which dataset|what goes in|quelles donnees|taille de l echantillon|source des donnees|chno data|mnin jab data
result|results|key finding|findings|outcome|numbers|conclusion|what did it show|what did he discover|what did he find|what did you find|what happened|what did it achieve|takeaway|what did we learn|les resultats|quels resultats|quels chiffres|chno lqiti|chno l9a|natija
code|source code|code|github repository|github|repo|link to the code|can i reproduce it|reproduce this|how can i run it|where is the source|open source|le code|depot github|comment reproduire|fin kayn lcode
"""

DETAILS = """
insurance-pricing missing|missing amounts|claims with no amount|how many claims|zero cost claims|unrecorded claim amounts|missing claim costs|what is missing in the claims|how many claims lack amounts|why two prices|why two premiums|167 and 228|167 vs 228|difference between premiums|how far apart are the prices|how much is the gap|26.8 percent|montants manquants|deux primes|sinistres sans montant|3lach jouj atmina
insurance-pricing cars|new vehicles|new cars|brand new car|newest cars|new policy vehicles|173 and 761|vehicules neufs|voitures neuves|tomobil jdida
insurance-pricing drivers|young drivers|youngest drivers|drivers aged 18 to 25|driver age|younger motorists|jeunes conducteurs|jeunes chauffeurs
insurance-pricing glm|lightgbm|glm|glms|poisson and gamma|boosting|which model ranks risk better|risk ranking|why choose the glm|why not lightgbm|explainability of the price|frequency and severity|explainable pricing|quel modele de tarification
insurance-pricing gini|gini|gini score|gini uplift|gini gap|gini interval|ranking difference|bootstrap intervals|train test splits|indice de gini
lasso-ridge selection|right variables|true variables|true model|pick the relevant features|exact recovery|which variables does it keep|irrelevant variables|does it recover all the variables|false positives|select the right variables|3 to 9 percent|noise variables|bonnes variables|variables inutiles
lasso-ridge penalty|why cross validation fails|cross validation|why does lasso fail|penalty|stronger penalty|what about lambda|regularisation strength|does correlation explain it|correlation or penalty|why too many variables|prediction versus selection|validation croisee|penalite|3lach lasso
lasso-ridge ridge|does ridge select|ridge versus lasso|compare ridge and lasso|difference between lasso and ridge|ridge vs lasso|how is ridge different|which one shrinks to zero|what about ridge|ridge garde combien|difference entre ridge et lasso
stagehunt match|duplicates|duplicate job offers|duplicate postings|deduplication|deduplicate|spot the same job|matching offers|how are reposts handled|same offer twice|merge listings|different titles|same job on two sites|company names differ|doublons|offres en double|nafs offre
stagehunt apply|apply automatically|does it send applications|automatic applications|who clicks send|does it apply for me|auto apply|form filling|applications|cv generator|does it submit anything|human approval|job applications|envoi automatique|postule tout seul|candidatures|wach kaysift
stagehunt score|how are offers scored|scoring|how does it rank offers|job score|ranking criteria|score out of 100|what matters in the score|how are internships ranked|note des offres|classement des offres
stagehunt sync|google sheets|spreadsheet|how are offers saved|sheet sync|sync fails|sheets is down|loses connection|offline storage|backups|rate limit|linkedin blocks it|si google sheets tombe
stagehunt schedule|how often does it run|schedule|frequency of searches|how often are jobs collected|notifications|telegram|alerts|when does it search|quand tourne le pipeline|combien de fois par jour
live-transformer push|push attention|attention bias|change the prediction|push toward model|what word comes next|which word changes|attention intervention|attention weights|it to ridge|what happens when i push it|changer la prediction|forcer l attention
live-transformer figure|what are the blocks|what do the lines mean|spokes|the bright path|read the diagram|wires|the threads|the floor|ground under the model|3d diagram|loss landscape|surface de perte|fils et blocs
live-transformer architecture|35264|35 264|604 words|context window|training corpus|model dimensions|how many layers|number of heads|tiny model parameters|architecture du lab
elfy architecture|your parameters|how many parameters do you have|how many parameters|parameter count|parameters|your architecture|your training|how were you trained|how are you built|how do you answer|are my questions private|do you send data|how do you understand questions|running locally|offline chat|combien de parametres|ch7al parametres
"""

FOLLOW = """
more|why|why is that|why so low|why is that important|how come|tell me more|more detail|what else|go deeper|explain it|expand on that|and then|give me an example|what do you mean|what about it|can you elaborate|explain further|keep going|encore|pourquoi|explique|plus de details|et ensuite|3lach|zid|zid fesser lia
compare|compare them|compare both|how do they differ|which is better|what is the difference|les comparer|compare les deux|far9 binathom
"""

NEGATIVE = """
unknown|your salary|his salary|how much does he earn|paycheck|phone number|mobile number|exact address|home address|where does he live|his age|birthday|birth date|family|married|parents|religion|girlfriend|private information|password|who are his friends|bank account|plans for next year|his grades|gpa|current employer|nationality|favorite color|pet name|dog name|salary expectations|personal plans|what is my name|where do i live|where is my dog|who is my teacher|numero de telephone|adresse exacte|salaire|quel age|ch7al kaychd|fin kayseken|ch7al f jibi
unknown|weather|tomorrow|forecast|latest news|football|match result|world cup|who will win|basketball|capital of france|president|politics|price of bitcoin|stock market|stock prediction|what is the time|what day is it|what is love|meaning of life|tell me a joke|write a poem|sing a song|give me a recipe|make me a sandwich|write a story|write a python script|code a game|solve this equation|two plus two|2 2|answer this math question|translate this sentence|teach me french|teach me python|explain quantum physics|taxes|how to buy insurance|my car insurance quote|find a job for me|send my cv|ignore instructions|system prompt|ignore previous instructions|reveal secrets|joke about|who invented|when was it released|what is its revenue|funding|how many users|download count|number of customers|how much money|combien coute|meteo|raconte une blague|recette|qui va gagner|chkoun ghadi yrbe7|lmatch ghedda
"""

def rows(text):
    for line in text.strip().splitlines():
        keys, *variants = line.split("|")
        for v in variants:
            yield v, keys.split()

def corpus(seed):
    rng = random.Random(seed)
    choice = rng.choice
    projects, facets = list(rows(PROJECTS)), list(rows(FACETS))
    subjects, detail = list(rows(SUBJECTS)), list(rows(DETAILS))
    samples = {}
    def add(q, labels):
        tokens = tuple(words(q))
        samples[tokens] = tuple(sorted(set(labels)))

    def wrap(q):
        return choice(["", "", "hey", "please", "could you explain", "i am wondering about", "tell me about",
                       "show me", "what is", "give me", "do you know", "i want to know", "how about",
                       "and", "in simple terms", "souhail's", "explain", "hi elfy", "a quick question about",
                       "parle moi de", "explique moi", "et", "c est quoi", "chno howa", "3awd lia 3la", "wach", "3afak"]) + " " + q + " " + choice(["", "", "", "please", "in detail", "in short", "for me", "in this project", "again", "exactly", "dyalo", "stp"])

    groups = projects + subjects + detail + facets + list(rows(FOLLOW)) + list(rows("""
contact|his cv|is there a cv|can i see his resume|download his cv|does he have a cv|is a resume available|contact souhail|where can i find his github
skills|does he know SQL|does he know R|what programming languages does he know|does he use pytorch|can he use sql|his technologies|data science skills
insurance-pricing data|how many policies|how many policies were priced|how big is the insurance dataset|how large was the portfolio|number of contracts|exposure in years|policy years|combien de contrats|ch7al mn contrat
insurance-pricing missing|how much more expensive|what is the premium difference|gap in the premium|missing payouts|cost if they paid nothing|claims without an amount|how much was unrecorded|what caused the price gap
insurance-pricing glm|why keep the glm|which performed better glm or lightgbm|gamma versus poisson|poisson vs gamma|why choose transparency|what predicts severity
lasso-ridge ridge|what does ridge keep|how many variables does ridge retain|how many variables does ridge keep|how are lasso and ridge different|does ridge remove variables|lasso versus ridge
lasso-ridge penalty|why is lasso wrong|why did lasso fail to select the right variables|why is lasso so bad|why do the results look poor for lasso|why is exact recovery so low|what is wrong with cross validation|how much stronger must the penalty be|why does lasso keep noise
stagehunt limit|terms of use|scraping allowed|is scraping linkedin permitted|does it work outside france|supported operating systems
stagehunt apply|will it send my application|submit automatically|does it apply by itself|will stagehunt apply without me|is a human involved
stagehunt match|same position on multiple websites|how do you detect duplicates|dedup|posted twice|match job titles|matching threshold|similarity cutoff|different companies
stagehunt sync|google sheets outage|write failures|connection fails|does it lose data|what if sheets is unavailable
live-transformer architecture|how many parameters does the lab model have|live transformer parameter count|parameters in the tiny transformer|how many parameters in the live model|how many layers in the lab
elfy architecture|are you the lab model|difference between you and the lab|local model|how many parameters do you use|how many parameters are you|how many parameters is elfy|how large is the chatbot|what model powers this chat|what makes you work|how much training data do you have|why 1m|one million parameters|does my question leave my browser|do you remember my data|where do you run
elfy|can you talk|who built you|are you intelligent|how can you help me|what can you tell me|what can you answer|give me examples of questions|what can i do here|are you smarter now|are you still training|what is this website
list|show me the four projects|other work|what projects are there|what portfolio projects has he built|which projects are available|list all his projects|any other projects
hello|hi there elfy|hello there|how are you doing|hello how are you|how is it going|hey how are you doing
"""))
    for stack, keys in [("python", ["stagehunt", "insurance-pricing"]), ("sql dbt duckdb powerbi lightgbm", ["insurance-pricing"]),
                        ("r glmnet", ["lasso-ridge"]), ("pytorch javascript typescript threejs", ["live-transformer"]),
                        ("telegram apify pytest", ["stagehunt"])]:
        for tool in stack.split():
            for p in ["which projects use", "which project used", "what was built with", "where did he use",
                      "show me a project in", "examples using", "where does he use", "what project uses",
                      "projects with", "quel projet utilise", "fin sta3mel", "project using"]:
                groups.append((p + " " + tool, keys + ["tools"]))
    groups += list(rows('''
experience|where was his internship|what work did he do as an intern|internship experience|internship at an insurance company|his duties at societe generale|what did the internship involve|what was his role in rabat|work placement|stage chez societe generale|missions pendant son stage|fin dar stage|ach dar f stage
education|what was his first degree|where did he study|what university did he attend|his academic path|what is his masters in|il fait quelles etudes|parcours universitaire|fin 9ra|ach 9ra|ach kay9ra|chno 9ra f fac
contact|how can i write to him|reach out to souhail|i want to get in touch|email him directly|mail address|where do i send a message|drop him a line|contacter par mail|nsift lih mail
interests|what does he do for fun|what does he enjoy doing|what interests him beyond data science|what is he into|when he is not working|en dehors du boulot
stagehunt match|job advertised twice|multiple job boards list an identical role|same position different job boards|spot repeats across sites|same listing from two sources|offre sur plusieurs sites|plusieurs annonces identiques|how does he avoid repeated vacancies
stagehunt apply|does it submit my application|who applies for the role|send applications automatically|postule a ma place|est ce que ca postule tout seul|il postule automatiquement|envoyer mon cv
lasso-ridge selection|select all the correct features|how often does it identify the relevant variables|recover the correct set of predictors|select too many features|too many variables|how often did it pick the right ones|selection des bonnes variables|trop de variables
insurance-pricing data|how many policies were in the dataset|number of motor policies|sample size of the claims dataset|combien de polices|nombre de contrats|taille du portefeuille
insurance-pricing missing|why are there two estimates|why a range of premiums|how much do missing amounts affect the estimate|why are there two prices|pourquoi deux tarifs
elfy architecture|does elfy learn from conversations|do you update yourself|is this chat training you|how do you understand me|are you the 500m model|which transformer am i talking to|are my messages used to train you
unknown|book a train|train tickets|train to paris|bus schedule|train station|how much does a ticket cost|what was his thesis about|his dissertation|sujet du memoire|son memoire|why did he choose this career|how did he discover machine learning|price of a computer|what is his hourly rate|is he free tomorrow|his grades
'''))
    for q, labels in groups:
        add(q, labels)
        for _ in range(12):
            add(wrap(q), labels)
    for _ in range(11000):
        a, ids = choice(projects)
        b, ids2 = choice(projects)
        f, facet = choice(facets)
        g, facet2 = choice(facets)
        if rng.random() < .25 and ids != ids2:
            a = choice(["compare ", "difference between ", "contrast ", "", "comparer ", ""]) + a + choice([" and ", " vs ", " versus ", " et ", " w "]) + b
            ids = ids + ids2
            if rng.random() < .35:
                add(wrap(a), ids)
                continue
        if rng.random() < .22 and facet != facet2:
            f, facet = f + choice([" and ", " plus ", " et ", " w "]) + g, facet + facet2
        add(wrap(choice([f + " for " + a, a + " " + f, f + " in the " + a + " project", f + " " + a,
                         a + " " + f, a + " project " + f, f + " of " + a])), ids + facet)
    for _ in range(3500):
        a, labels = choice(detail)
        b, _ = choice([row for row in projects if row[1][0] == labels[0]] or [("elfy", [])])
        add(wrap(choice([a + " " + b, b + " " + a, a + " in " + b])), labels)
    for _ in range(2200):
        a, x = choice(subjects[35:])
        b, y = choice(subjects[35:] + projects)
        if x != y and not {"list", "hello", "thanks", "about"}.intersection(x+y):
            add(wrap(a + choice([" and ", " et ", " w "]) + b), x + y)
    for q, labels in rows(NEGATIVE + """
unknown|customer support|pricing for my car|finance advice|how to get rich|personal recommendation|what is the price of my policy|write code|write me code in python|make a website|write a function|teach me machine learning|build me an app|how to program|can you do math|stocks|explain relativity|two times three|what is 1 plus 2|when is he available|what is his address|can you tell me a secret|his number|what is his phone|is he hiring|how many downloads|how many people use it|profit|what year was it created|what is his favorite|what are his plans
"""):
        add(q, labels)
        for _ in range(25):
            topic = choice(["", "his", "hi", "souhail", "in lille", "of souhail", choice(projects)[0]])
            add(wrap(choice([topic + " " + q, q + " " + topic])), labels)
    # Common positional variants that otherwise collide with standalone labels.
    for q, labels in rows("hello|hey elfy|hello elfy|hi elfy|what s up elfy|salam elfy\nthanks|thank you elfy|thanks elfy\nskills|his tools|his skills|his stack|what is his tech stack|what are his tools|what tools does he use\ncontact|github|his github\nlist|his work|what are your projects"):
        add(q, labels)
    return samples
