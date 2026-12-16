"""Build page pointers and co-citation edges. Run after build_survey.py and build_papers.py.
Usage: python tools/build_map.py path/to/revised_arxiv_preprint/arxiv_source
Only PyMuPDF is required. Positions are computed here, never simulated in the browser.
"""
from collections import Counter, defaultdict
from itertools import combinations
from math import sin, cos, sqrt, pi
from pathlib import Path
import json
import re
import sys
import pymupdf

root = Path(__file__).resolve().parents[1]
def load(name):
    return json.loads((root / "data" / (name+".json")).read_text(encoding="utf8"))

papers = load("papers")
timeline = {item["reference"]:item for item in load("timeline")}
key_num = {p["id"]: p["number"] for p in papers}
tex = (Path(sys.argv[1])/"main.tex").read_text(encoding="utf8")
tex = re.sub(r"(?<!\\)%.*","",tex)
pdf = pymupdf.open(root/"assets"/"ai4math.pdf")

# Bibliography numbers not individually linked by natbib in a compressed range
# are resolved from the printed text of the same page.
pages = defaultdict(set)
for page in pdf:
    if page.number > 42:
        break
    linked = {key_num[link["nameddest"][5:]] for link in page.get_links()
              if link.get("nameddest","").startswith("cite.")}
    for lo,hi in re.findall(r"(\d{1,3})[–-]\s*(\d{1,3})",page.get_text()):
        a,b=int(lo),int(hi)
        if a in linked and b in linked and 1 < b-a <= 20:
            linked.update(range(a,b+1))
    for n in linked:
        pages[n].add(page.number+1)

citation = re.compile(r"\\cite[pt]\*?(?:\[[^]]*\])*\{([^}]+)\}")
def numbers(group):
    return sorted(set(key_num[k.strip()] for k in group.split(',')))

# Each edge is a pair of references sharing a citation command in the paper.
edges = Counter()
occurrences = Counter()
sections = defaultdict(Counter)
snippets = defaultdict(list)
for section, part in enumerate(re.split(r"^\\section\{",tex,flags=re.M)):
    for group in citation.findall(part):
        ns = numbers(group)
        edges.update(combinations(ns,2))
        occurrences.update(ns)
        for n in ns:
            sections[n][section]+=1
    # Keep intact prose from the survey, omitting mathematical typesetting,
    # table material, headings, and unfinished clauses.
    for line in part.splitlines():
        if not citation.search(line) or '&' in line or line.startswith((' ',r'\caption')):
            continue
        line = re.sub(r"\\(?:textsc|textbf|emph|textit|texttt)\{([^{}]+)\}",r"\1",line)
        line = line.replace(r"Erd\H{o}s","Erdős").replace(r"\%","%").replace(r"\#","#")
        line = line.replace("~"," ").replace("---","—").replace("--","–").replace("{,}",",").replace("''","”").replace(chr(96)*2,"“")
        for sentence in re.split(r"(?<=\.)\s+(?=[A-Z\\])",line):
            keys = citation.findall(sentence)
            if not keys:
                continue
            sample = citation.sub(lambda g:"["+", ".join(map(str,numbers(g[1])))+"]",sentence)
            if not 55<len(sample)<365 or re.search(r"[$\\{}^_#]",sample) or not sample.endswith('.') or not sample[0].isupper():
                continue
            for group in keys:
                for n in numbers(group):
                    snippets[n].append((len(keys)*3 + len(numbers(group)) + len(sample)/320,sample,section))

# Editorial display families for the full bibliography, separate from the
# screening codes. The first seven use Figure 6's lanes.
families = {
    "sym": [2,43,44,45,46,*range(108,114),*range(116,121),122,123,124,126,127,158],
    "neu": [*range(47,52),125,128,132,135,*range(137,142),144,145,147,149,150,*range(152,158),*range(159,162)],
    "llm": [34,35,36,52,53,54,*range(59,66),69,70,71,72,163,164,*range(166,171),*range(180,186),191,192,228,294],
    "rea": [23,*range(55,59),66,67,68,73,74,*range(171,174),*range(175,180),*range(186,191),*range(193,198),199,*range(201,207),*range(208,214),301],
    "formal": [6,9,10,16,40,*range(92,105),106,235,236,237,238,239,240,241,242,243,244,245],
    "geo": [5,37,38,39,41,*range(75,92),*range(214,228),*range(229,235),298],
    "disc": [7,8,11,12,13,42,105,107,174,246,247,248],
    "bench": [14,15,198,207,*range(249,294),295,296,297,299,300,*range(302,306)],
}
assigned = {n:k for k,v in families.items() for n in v}
assert len(assigned)==sum(map(len,families.values()))
families['context']=[p['number'] for p in papers if p['number'] not in assigned]
# Cluster centers and radii in the map's intrinsic 1160 x 570 coordinates.
positions = {
    'sym':(126,128,102,80), 'neu':(369,124,107,78), 'llm':(643,128,132,81),
    'rea':(964,148,141,102), 'formal':(731,431,122,99), 'geo':(148,402,124,111),
    'disc':(992,415,97,84), 'bench':(432,436,153,105), 'context':(525,262,214,55)
}
aliases = {
    6:'Lean 4',9:'Autoformalization',10:'Draft, Sketch, Prove',14:'SVAMP',23:'o1',34:'PAL',
    35:'PoT',43:'WordPro',45:'Templates',47:'Math23K',51:'Generate & Rank',52:'CoT',
    53:'Least-to-Most',55:'Debate',59:'Self-Consistency',60:'Tree of Thoughts',61:'Graph of Thoughts',
    64:'Qwen2.5-Math',69:'GSM8K',70:'PRM800K',74:'Kimi k1.5',75:'Wu’s method',
    77:'AlphaGeometry',78:'AlphaGeometry2',79:'TongGeometry',80:'GEOS',92:'GPT-f',96:'DS-Prover-V2',
    101:'mathlib',104:'HTPS',107:'Erdős #728',131:'Transformer',134:'LSTM',142:'BERT',
    146:'GraphSAGE',163:'GPT-3',173:'MoA',174:'AI Co-Mathematician',195:'o3 / o4-mini',
    196:'Gemini Deep Think',200:'PPO',205:'DPO',212:'GPT-5.2',228:'GPT-4',240:'DS-Prover-V1.5',
    246:'Aletheia',251:'ASDiv',254:'ParaMAWPS',256:'MATH',259:'MGSM',264:'PatiGonit',
    269:'MMLU',272:'HLE',282:'BIG-bench',287:'ScienceQA',305:'MathCheck'
}
code = {
    5:'lupantech/InterGPS',6:'leanprover/lean4',7:'google-deepmind/funsearch',
    16:'lean-dojo/LeanDojo',34:'reasoning-machines/pal',36:'microsoft/ToRA',
    39:'lupantech/MathVista',60:'princeton-nlp/tree-of-thought-llm',63:'deepseek-ai/DeepSeek-Math',
    64:'QwenLM/Qwen2.5-Math',69:'openai/grade-school-math',70:'openai/prm800k',
    73:'deepseek-ai/DeepSeek-R1',77:'google-deepmind/alphageometry',
    96:'deepseek-ai/DeepSeek-Prover-V2',101:'leanprover-community/mathlib4',
    142:'google-research/bert',187:'simplescaling/s1',241:'openai/miniF2F',
    256:'hendrycks/math',268:'trishullab/PutnamBench'
}
nodes = {}
for family,members in families.items():
    cx,cy,rx,ry=positions[family]
    members.sort(key=lambda n:-occurrences[n])
    for i,n in enumerate(members):
        p=papers[n-1]
        key=p['id']
        t=timeline.get(key,{})
        # Place prominent works by the perimeter, allowing labels to extend
        # out of the cluster. Keep points at least a marker's width apart.
        slot=len(members)-1-i
        angle=slot*pi*(3-sqrt(5))
        r=sqrt((slot+0.25)/len(members))
        prefix=p['title'].partition(':')[0]
        author=p['authors'].partition(',')[0].split()[-1]
        fallback=prefix if len(prefix)<21 else f"{author} ’{str(p['year'])[-2:]}"
        item={
            "family": family,
            "label": aliases.get(n,t.get('name',fallback)),
            "x": round(cx+rx*r*cos(angle),1),"y":round(cy+ry*r*sin(angle),1),
            "count": occurrences[n],"pages": sorted(pages[n]),
            "sections": [s for s,c in sections[n].most_common() if s],
        }
        if n in code:
            item["code"]="https://github.com/"+code[n]
        if snippets[n]:
            _,item["excerpt"],item["excerptSection"]=min(snippets[n])
        nodes[key]=item

assert set(nodes)==set(key_num)
assert all(n['pages'] for n in nodes.values()), [key for key,n in nodes.items() if not n['pages']]
data={"centers":positions, "nodes":nodes, "edges":[[a,b,w] for (a,b),w in edges.items()]}
(root/"data"/"map.json").write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
print(len(nodes),"references,",len(edges),"co-cited pairs,",sum(bool(s)for s in snippets.values()),"excerpts")
print({k:len(v) for k,v in families.items()})
