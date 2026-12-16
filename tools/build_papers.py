"""Build the site's bibliography from the preprint's arxiv_source directory.

    python -m pip install bibtexparser==1.4.4
    python tools/build_papers.py path/to/arxiv_source

The BBL determines inclusion and order. The topics are browsing aids based on
where a reference is cited, not the survey's mutually exclusive screening codes.
"""

import argparse
from collections import defaultdict
import json
from pathlib import Path
import re

import bibtexparser
from bibtexparser.latexenc import latex_to_unicode


OUTPUT = Path(__file__).resolve().parents[1] / "data" / "papers.json"

# Match the cited title or explicit version when later preprints were renamed.
CITED_VERSIONS = {
    "white2022erd": "https://doi.org/10.4064/aa220728-7-6",
    "zhang2024mavis": "https://arxiv.org/abs/2407.08739v1",
    "sothanaphan2026resolution": "https://arxiv.org/abs/2601.07421v5",
    "han2024incmath": "https://arxiv.org/abs/2409.19381v3",
    "poiroux2024typechecking": "https://arxiv.org/abs/2406.07222v1",
    "he2026livemathbench": "https://arxiv.org/abs/2604.01754v1",
}

# Source links for entries with no URL, DOI or arXiv number in references.bib.
# Based on github.com/Starscream-11813/awesome-AI4Math and publication records.
# Keys are stable when references are reordered. Prefer abstract/landing pages.
SOURCE_LINKS = {
    "feigenbaum1963computers": "https://archive.org/details/computersthought00feig",
    "bobrow1964natural": "https://dspace.mit.edu/handle/1721.1/5922",
    "jbpetersoniq": "https://idrjournal.com/e01014/",
    "sheripsychology": "https://doi.org/10.1080/2331186X.2015.1135770",
    "demoura2021lean4": "https://doi.org/10.1007/978-3-030-79876-5_37",
    "romera2024funsearch": "https://doi.org/10.1038/s41586-023-06924-6",
    "wu2022autoformalization": "https://arxiv.org/abs/2205.12615",
    "jiang2023draft": "https://arxiv.org/abs/2210.12283",
    "yang2023leandojo": "https://arxiv.org/abs/2306.15626",
    "mukherjee2008review": "https://doi.org/10.1007/s10462-009-9110-0",
    "lu2023survey": "https://aclanthology.org/2023.acl-long.817/",
    "ahn2024large": "https://aclanthology.org/2024.eacl-srw.17/",
    "li2024dl4tp": "https://arxiv.org/abs/2404.09939",
    "kitchenham2007guidelines": "https://www.cin.ufpe.br/~in1037/leitura/kitchenham2007guidelines.pdf",
    "gao2023pal": "https://arxiv.org/abs/2211.10435",
    "chen2022program": "https://arxiv.org/abs/2211.12588",
    "gou2024tora": "https://arxiv.org/abs/2309.17452",
    "lu2024mathvista": "https://arxiv.org/abs/2310.02255",
    "zhang2024mathverse": "https://arxiv.org/abs/2403.14624",
    "fletcher1985understanding": "https://doi.org/10.3758/BF03207654",
    "hosseini2014learning": "https://aclanthology.org/D14-1058/",
    "kushman2014learning": "https://aclanthology.org/P14-1026/",
    "wang2017deep": "https://aclanthology.org/D17-1088/",
    "xie2019goal": "https://www.ijcai.org/proceedings/2019/0736.pdf",
    "zhang2020graph": "https://aclanthology.org/2020.acl-main.362/",
    "shen2020solving": "https://aclanthology.org/2020.coling-main.262/",
    "wei2022chain": "https://arxiv.org/abs/2201.11903",
    "zhou2023leasttomost": "https://arxiv.org/abs/2205.10625",
    "chen2024reconcile": "https://arxiv.org/abs/2309.13007",
    "chen2025magicore": "https://arxiv.org/abs/2409.12147",
    "yun2026goa": "https://arxiv.org/abs/2604.17148",
    "wang2023selfconsistency": "https://arxiv.org/abs/2203.11171",
    "yao2023tree": "https://arxiv.org/abs/2305.10601",
    "besta2024graph": "https://arxiv.org/abs/2308.09687",
    "lewkowycz2022solving": "https://arxiv.org/abs/2206.14858",
    "zelikman2022star": "https://arxiv.org/abs/2203.14465",
    "guan2025rstarmath": "https://arxiv.org/abs/2501.04519",
    "chen2024magdi": "https://arxiv.org/abs/2402.01620",
    "lightman2023verify": "https://arxiv.org/abs/2305.20050",
    "wang2024mathshepherd": "https://aclanthology.org/2024.acl-long.510/",
    "wu1978mechanical": "https://doi.org/10.1142/9789812791085_0008",
    "trinh2024alphageometry": "https://doi.org/10.1038/s41586-023-06747-5",
    "seo2015solving": "https://aclanthology.org/D15-1171/",
    "ping2025autogps": "https://arxiv.org/abs/2505.23381",
    "zhao2025pigps": "https://arxiv.org/abs/2503.05543",
    "wang2025mvmath": "https://arxiv.org/abs/2502.20808",
    "shi2024mathllava": "https://arxiv.org/abs/2406.17294",
    "hu2024sketchpad": "https://arxiv.org/abs/2406.09403",
    "ospanov2026apollo": "https://arxiv.org/abs/2505.05758",
    "ying2024leanworkbook": "https://arxiv.org/abs/2406.03847",
    "lin2025leanstar": "https://arxiv.org/abs/2407.10040",
    "lample2022hypertree": "https://arxiv.org/abs/2205.11491",
    "yuhui2010frame": "https://ieeexplore.ieee.org/document/5458590/",
    "mitra2016learning": "https://aclanthology.org/P16-1202/",
    "liang2016tag": "https://aclanthology.org/N16-3014/",
    "liang-etal-2016-meaning": "https://aclanthology.org/C16-2032/",
    "shi2015automatically": "https://aclanthology.org/D15-1135/",
    "chomsky1956three": "https://doi.org/10.1109/TIT.1956.1056813",
    "gildea2002automatic": "https://aclanthology.org/J02-3001/",
    "zhou2015learn": "https://aclanthology.org/D15-1096/",
    "roy2015reasoning": "https://aclanthology.org/Q15-1001/",
    "upadhyay2016learning": "https://aclanthology.org/D16-1029/",
    "collins2002discriminative": "https://aclanthology.org/W02-1001/",
    "huang2017learning": "https://aclanthology.org/D17-1084/",
    "huang2016well": "https://aclanthology.org/P16-1084/",
    "roy2017unit": "https://arxiv.org/abs/1612.00969",
    "wang2018mathdqn": "https://cdn.aaai.org/ojs/11981/11981-13-15509-1-2-20201228.pdf",
    "koncel2015parsing": "https://aclanthology.org/Q15-1042/",
    "roy2016illinois": "https://aclanthology.org/N16-3011/",
    "gehring2017convolutional": "https://arxiv.org/abs/1705.03122",
    "vaswani2017attention": "https://arxiv.org/abs/1706.03762",
    "hochreiter1997long": "https://doi.org/10.1162/neco.1997.9.8.1735",
    "mishra2018equgener": "https://aclanthology.org/Y18-1053/",
    "pennington2014glove": "https://aclanthology.org/D14-1162/",
    "huang2018neural": "https://aclanthology.org/C18-1018/",
    "li2019modeling": "https://aclanthology.org/P19-1619/",
    "wang2019template": "https://ojs.aaai.org/index.php/AAAI/article/view/4697",
    "liu2019tree": "https://aclanthology.org/D19-1241/",
    "jdevlin2018bert": "https://aclanthology.org/N19-1423/",
    "yun2019graph": "https://arxiv.org/abs/1911.06455",
    "cai2020graph": "https://arxiv.org/abs/1911.07470",
    "hamilton2017inductive": "https://arxiv.org/abs/1706.02216",
    "kim2020point": "https://aclanthology.org/2020.emnlp-main.308/",
    "wu2020knowledge": "https://aclanthology.org/2020.emnlp-main.579/",
    "zhang2020teacher": "https://www.ijcai.org/proceedings/2020/0555.pdf",
    "yu2021improving": "https://aclanthology.org/2021.emnlp-main.272/",
    "lin2021hms": "https://base.ustc.edu.cn/pdf/2021/XinLin-HMS-2021.pdf",
    "jie2022deductive": "https://aclanthology.org/2022.acl-long.410/",
    "hong2021smart": "https://arxiv.org/abs/2012.14011",
    "kintsch1985understanding": "https://doi.org/10.1037/0033-295X.92.1.109",
    "hong2021learning": "https://arxiv.org/abs/2012.10582",
    "brown2020language": "https://arxiv.org/abs/2005.14165",
    "kojima2022large": "https://arxiv.org/abs/2205.11916",
    "wang2024mathcoder": "https://arxiv.org/abs/2310.03731",
    "li2024chainofcode": "https://arxiv.org/abs/2312.04474",
    "liang2024mad": "https://arxiv.org/abs/2305.19118",
    "liu2024dylan": "https://arxiv.org/abs/2310.02170",
    "motwani2025malt": "https://arxiv.org/abs/2412.01928",
    "levi2025inference": "https://proceedings.mlr.press/v267/levi25a.html",
    "azerbayev2024llemma": "https://arxiv.org/abs/2310.10631",
    "yu2024metamath": "https://arxiv.org/abs/2309.12284",
    "yue2024mammoth": "https://arxiv.org/abs/2309.05653",
    "lu2025mathcoder2": "https://arxiv.org/abs/2410.08196",
    "liu2025dmad": "https://proceedings.iclr.cc/paper_files/paper/2025/hash/3de667dab3b3d812583abc0a786139a0-Abstract-Conference.html",
    "hosseini2024vstar": "https://arxiv.org/abs/2402.06457",
    "yu2025dapo": "https://arxiv.org/abs/2503.14476",
    "rafailov2023dpo": "https://arxiv.org/abs/2305.18290",
    "lin1985efficient": "https://doi.org/10.1016/0734-189X(85)90020-9",
    "ferguson2000georep": "https://cdn.aaai.org/AAAI/2000/AAAI00-078.pdf",
    "bulko1988understanding": "https://doi.org/10.1145/55674.55704",
    "novak1990understanding": "https://cdn.aaai.org/AAAI/1990/AAAI90-070.pdf",
    "seo2014diagram": "https://grail.cs.washington.edu/wp-content/uploads/2016/03/seo2014dui.pdf",
    "hopkins2019semeval": "https://aclanthology.org/S19-2153/",
    "sachan2020discourse": "https://aclanthology.org/J19-4002/",
    "sachan2017textbooks": "https://aclanthology.org/D17-1081/",
    "alvin2017synthesis": "https://cdn.aaai.org/ocs/15416/15416-68619-1-PB.pdf",
    "sachan-xing-2017-learning": "https://aclanthology.org/S17-1029/",
    "wang2024mathvision": "https://arxiv.org/abs/2402.14804",
    "moura2015lean": "https://www.contrib.andrew.cmu.edu/~avigad/Papers/lean_system.pdf",
    "xin2025deepseekproverv15": "https://arxiv.org/abs/2408.08152",
    "varambally2026hilbert": "https://arxiv.org/abs/2509.22819",
    "koncel2016mawps": "https://aclanthology.org/N16-1136/",
    "raiyan2023variational": "https://github.com/Starscream-11813/Variational-Mathematical-Reasoning#readme",
    "hendrycks2021math": "https://arxiv.org/abs/2103.03874",
    "he2024olympiadbench": "https://arxiv.org/abs/2402.14008",
    "sharma2022hawp": "https://aclanthology.org/2022.lrec-1.373/",
    "alghamdi2022armath": "https://aclanthology.org/2022.lrec-1.37/",
    "wang2025polymath": "https://arxiv.org/abs/2504.18428",
    "tsoukalas2024putnambench": "https://arxiv.org/abs/2407.11214",
    "hendrycks2021mmlu": "https://arxiv.org/abs/2009.03300",
    "white2025livebench": "https://arxiv.org/abs/2406.19314",
    "upadhyay2015draw": "https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/tech_rep.pdf",
    "lai2024mcot": "https://aclanthology.org/2024.acl-long.649/",
    "sobhani2026mathmist": "https://aclanthology.org/2026.findings-eacl.131/",
    "wang2024mmlupro": "https://arxiv.org/abs/2406.01574",
    "suzgun2023bbh": "https://aclanthology.org/2023.findings-acl.824/",
    "srivastava2023bigbench": "https://arxiv.org/abs/2206.04615",
    "wang2024scibench": "https://arxiv.org/abs/2307.10635",
    "sun2024scieval": "https://arxiv.org/abs/2308.13149",
    "lu2022scienceqa": "https://arxiv.org/abs/2209.09513",
    "lu2023dynamic": "https://arxiv.org/abs/2209.14610",
    "chen2021finqa": "https://arxiv.org/abs/2109.00122",
    "zhu2021tat": "https://arxiv.org/abs/2105.07624",
    "zhao2022multihiertt": "https://aclanthology.org/2022.acl-long.454/",
    "lu2024chameleon": "https://arxiv.org/abs/2304.09842",
    "pal2023multitabqa": "https://aclanthology.org/2023.acl-long.348/",
    "gulati2025putnamaxiom": "https://arxiv.org/abs/2508.08292",
    "zhang2025realmath": "https://arxiv.org/abs/2505.12575",
    "zhou2025mathcheck": "https://arxiv.org/abs/2407.08733",
}

SECTIONS = {
    "sec:mwp": "word",
    "sec:llm": "language",
    "sec:multimodal": "visual",
    "sec:formal": "proof",
    "sec:discovery": "discovery",
    "sec:datasets": "evaluation",
}

# Add problem settings to benchmark-only references, and classify references
# that appear only in the introduction, critique or future directions.
EXTRA_TOPICS = {
    "word": """sheripsychology koncel2016mawps miao2020diverse ling2017program
       zhao2020ape210k raiyan2023paramawps raiyan2023variational shi2022mgsm
       sharma2022hawp alghamdi2022armath era2025patigonit mondal2025bmwp
       upadhyay2015draw amini2019mathqa gedik2023turkishmwp ki2020kotab
       lu2023dynamic uesato2022solving zhong2024dup""",
    "language": """ahn2024large guo2024multiagentsurvey brown2020language
       vaswani2017attention jdevlin2018bert lewis2019bart lan2019albert
       chen2023mathoctopus lai2024mcot xu2025tinyv huang2025verifierpitfalls""",
    "visual": """yan2025multimodalsurvey lu2022scienceqa he2024olympiadbench
       torrescamps2026m3kang qiao2024wemath 10.1007/978-3-032-09368-4_21""",
    "proof": "mathlib2020 tsoukalas2024putnambench sothanaphan2026resolution",
    "discovery": """white2022erd yuksekgonul2026discover he2026livemathbench
       zhang2025realmath liu2025researchbench""",
    "evaluation": """he2026livemathbench zhang2025realmath xu2025tinyv
       huang2025verifierpitfalls arcprize2025leaderboard liu2025researchbench
       zhou2025mathcheck""",
    "foundations": """feigenbaum1963computers bobrow1964natural jbpetersoniq
       sheripsychology mukherjee2008review lu2023survey ahn2024large
       zhang2020gap sundaram2022nlp guo2024multiagentsurvey liu2025mathematicallm
       wang2025survey yan2025multimodalsurvey li2024dl4tp yang2024formal
       tao2026methods drosser2024copilot nicholson2026primetime kitchenham2007guidelines
       chomsky1956three gildea2002automatic collins2002discriminative
       wu2016google gehring2017convolutional vaswani2017attention chung2014empirical
       hochreiter1997long pennington2014glove jdevlin2018bert yun2019graph
       hamilton2017inductive hinton2015distilling kintsch1985understanding
       brown2020language schulman2017ppo tao2024machineassisted""",
}


def citation_topics(tex):
    topics = defaultdict(set)
    tex = re.sub(r"(?<!\\)%.*", "", tex)
    for section in re.split(r"\\section\{", tex):
        heading = section.split("\n", 1)[0]
        topic = next((name for key, name in SECTIONS.items() if key in heading), None)
        for group in re.findall(r"\\cite[pt]\*?(?:\[[^]]*\])*\{([^}]+)\}", section):
            for key in group.split(","):
                topics[key.strip()].add(topic)
    for topic, keys in EXTRA_TOPICS.items():
        for key in set(keys.split()).intersection(topics):
            topics[key].add(topic)
    return {key: [name for name in EXTRA_TOPICS if name in tags] or ["foundations"]
            for key, tags in topics.items()}


def plain(value):
    text = latex_to_unicode(value)
    return (text.replace("$>$", ">").replace(r"\$", "$")
            .replace("``", "“").replace("''", "”").replace(" -- ", " – "))


def author_list(value):
    names = []
    for name in value.split(" and "):
        family, _, given = name.partition(", ")
        names.append("et al." if name == "others" else plain(f"{given} {family}".strip()))
    return ", ".join(names)


def source_url(entry):
    key = entry["ID"]
    if key in CITED_VERSIONS:
        return CITED_VERSIONS[key]
    if "url" in entry:
        return entry["url"].replace("http://jmlr.org/", "https://www.jmlr.org/")
    if "doi" in entry or key.startswith("10."):
        return "https://doi.org/" + entry.get("doi", key)
    for field in ("journal", "howpublished", "note"):
        raw = entry.get(field, "")
        link = re.search(r"\\url\{([^}]+)\}", raw)
        if link:
            return link[1].replace(r"\%", "%")
        arxiv = re.search(r"arXiv(?: preprint)?(?: arXiv)?[: ](\d{4}\.\d{4,5}|math/\d+)", raw)
        if arxiv:
            return "https://arxiv.org/abs/" + arxiv[1]
    return SOURCE_LINKS.get(key, "")


# Compact display labels only. Retain full proceedings information in BibTeX.
VENUES = {
    "arXiv preprint": "arXiv",
    "Advances in Neural Information Processing Systems": "NeurIPS",
    "NeurIPS Datasets and Benchmarks": "NeurIPS Datasets & Benchmarks",
    "International Conference on Learning Representations": "ICLR",
    "International Conference on Machine Learning": "ICML",
    "Conference on Language Modeling": "COLM",
    "International Joint Conference on Artificial Intelligence": "IJCAI",
    "International Conference on Computer Vision": "ICCV",
    "Conference on Computer Vision and Pattern Recognition": "CVPR",
    "Conference on Empirical Methods in Natural Language Processing": "EMNLP",
    "Student Research Workshop)": "ACL Student Research Workshop",
    "Annual Meeting of the Association for Computational Linguistics": "ACL",
    "AAAI conference on artificial intelligence": "AAAI",
    "Language Resources and Evaluation Conference": "LREC",
    "International Joint Conference on Natural Language Processing": "IJCNLP–AACL",
    "Conference on Certified Programs and Proofs": "CPP",
    "ACM Joint European Software Engineering Conference": "ESEC/FSE",
    "Islamic University of Technology": "Islamic University of Technology",
}


def venue(entry):
    for field in ("journal", "booktitle", "institution", "school", "publisher", "howpublished"):
        name = entry.get(field, "").split(r"\url{")[0].rstrip(", ")
        if not name:
            continue
        name = name.replace("Findings of the Association for Computational Linguistics: ", "Findings of ")
        return next((label for pattern, label in VENUES.items() if pattern in name), plain(name))
    if "arXiv" in entry.get("doi", "") or entry.get("archiveprefix") == "arXiv":
        return "arXiv"
    return {
        "chen2025r1v": "GitHub",
        "bloom2024erdos": "Erdős Problems",
        "tao2024machineassisted": "NSF Public Access Repository",
        "deepmind2025geminideepthink": "Google DeepMind",
        "arcprize2025leaderboard": "ARC Prize",
    }.get(entry["ID"], "")


def bibtex(entry):
    # Keep TeX syntax and all citation fields. Omit abstracts and indexing terms.
    fields = {k: v for k, v in entry.items() if k not in ("ENTRYTYPE", "ID", "abstract", "keywords")}
    order = ("title", "author", "journal", "booktitle", "year", "volume", "number", "pages")
    keys = [k for k in order if k in fields] + sorted(fields.keys() - set(order))
    content = ",\n".join(f"  {field} = {{{fields[field]}}}" for field in keys)
    return f"@{entry['ENTRYTYPE']}{{{entry['ID']},\n{content}\n}}"


def build(source):
    topics = citation_topics((source / "main.tex").read_text(encoding="utf-8"))
    bbl = (source / "main.bbl").read_text(encoding="utf-8")
    keys = re.findall(r"\\bibitem\[.*?\]\{([^}]+)\}", bbl, re.DOTALL)
    if not keys or len(set(keys)) != len(keys) or set(keys) != topics.keys():
        raise ValueError(f"Check main.tex against main.bbl: {set(keys) ^ topics.keys()}")
    entries = bibtexparser.loads((source / "references.bib").read_text(encoding="utf-8")).entries_dict
    papers = []
    for number, key in enumerate(keys, start=1):
        entry = {k: " ".join(v.split()) for k, v in entries[key].items()}
        # Two small repairs in the website export, leaving the manuscript alone.
        if key == "mathlib2020":  # https://arxiv.org/abs/1910.09336
            entry.setdefault("author", "{The mathlib Community}")
            entry["title"] = entry["title"].replace(" lean ", " {Lean} ")
        if key == "hubert2025alphaproof":
            entry["author"] = entry["author"].replace("{'", r"{\'")
        papers.append({
            "id": key,
            "number": number,
            "title": plain(entry["title"]),
            "authors": author_list(entry["author"]),
            "year": int(entry["year"]) if "year" in entry else None,
            "venue": venue(entry),
            "url": source_url(entry),
            "topics": topics[key],
            "bibtex": bibtex(entry),
        })
    return papers


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Extract the preprint's cited works in bibliography order.")
    parser.add_argument("source", type=Path, help="Path to arxiv_source")
    records = build(parser.parse_args().source)
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(json.dumps(records, indent=2, ensure_ascii=False) + "\n", encoding="utf-8", newline="\n")
    print(f"{len(records)} references, {sum(bool(p['url']) for p in records)} links written to {OUTPUT}")
