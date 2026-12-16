"""Usage: python tools/build_survey.py path/to/revised_arxiv_preprint [--outline-only]
Requires PyMuPDF and Pillow. Run alongside build_papers.py when updating the survey.
Review the hand-curated timeline, topics, figure descriptions and text on the
site after each revision.
"""
import csv
import json
import re
import shutil
import sys
from pathlib import Path

import pymupdf

root = Path(__file__).resolve().parents[1]
source = Path(sys.argv[1]) / "arxiv_source"
preview, = source.parent.glob("*_preview.pdf")
doc = pymupdf.open(preview)
destinations = doc.resolve_names()
tex = (source / "main.tex").read_text(encoding="utf-8")

def save(name, rows):
    (root / "data" / name).write_text(
        json.dumps(rows, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )

sections = []
for kind, title in re.findall(r"^\\(section|subsection|subsubsection)\{(.+?)\}(?=\\label|%|\s*$)", tex, re.M):
    title = re.sub(r"\\text(?:it|sc)\{(.+?)\}", r"\1", title).replace(r"\H{o}", "ő")
    title = title.replace("``", "“").replace("''", "”").replace("\\&", "&").strip()
    if kind == "section":
        number = str(len(sections)+1)
        item = {"number": number, "title": title, "children":[]}
        sections.append(item)
    else:
        parent = sections[-1] if kind == "subsection" else sections[-1]["children"][-1]
        children = parent.setdefault("children", [])
        number = f"{parent['number']}.{len(children)+1}"
        item = {"number": number, "title": title}
        children.append(item)
    item["page"] = destinations[f"{kind}.{number}"]["page"] + 1
assert len(sections) + sum(1 + len(c.get("children", [])) for s in sections for c in s["children"]) == sum(
    k.startswith(("section.", "subsection.", "subsubsection.")) for k in destinations
)

# Section, figure title and a short description for the web preview.
figures = [
    (1, "A Geometry3K problem",
     "The diagram and the written question each supply facts about the same triangle. A solver has to combine both sets of facts."),
    (1, "Euclid’s theorem in Lean",
     "A model translates the claim that there are infinitely many primes into Lean. A proof checker checks the formal statement, while a reader checks the translation."),
    (1, "From 1,847 records to 238",
     "The survey tracks which records pass each screening step and groups the included works by their main contribution."),
    (2, "What six different checkers can verify",
     "The same examples pass through answer matching, code execution, voting, process scoring, symbolic deduction and proof checking."),
    (2, "A taxonomy of mathematical reasoning",
     "Each branch runs from a problem setting through families of methods to specific systems, from word problems to mathematical discovery."),
    (2, "Six decades of mathematical reasoning",
     "Seven lanes trace the first releases of systems and benchmarks. Dashed arrows join systems that share a method."),
    (3, "Two trees for the library problem",
     "Both trees have valid arithmetic. The second multiplies rooms by books per box, and the units reveal the mistake."),
    (3, "Seq2Tree and Graph2Tree",
     "Graph2Tree adds links between quantities and their descriptions, plus an arrow from the larger number to the smaller one."),
    (4, "Comprehension, generation and verification",
     "A solver interprets the problem, proposes a solution and checks it. Errors and counterexamples can send it back to reconsider the givens."),
    (4, "Four ways to coordinate agents",
     "Agents can debate, pass work from one role to the next, combine proposals in layers or route questions to selected peers."),
    (4, "From direct answers to graphs of thoughts",
     "A single chain of reasoning can branch into competing paths, put answers to a vote or merge useful intermediate results."),
    (4, "Reinforcement learning for reasoning",
     "The upper track follows online methods from PPO to DAPO. A separate branch shows how training can use previously collected preferences."),
    (7, "Verifying a mathematical discovery",
     "The resolution of Erdős problem #728 illustrates how a proposal becomes a formal proof and how researchers check its novelty."),
    (8, "Comparing results across protocols",
     "The panels distinguish final answers from formal proofs and show how the same model’s score changes with the evaluation protocol."),
]

# In this CAS template the figure destination is the upper-left corner of
# the artwork. The caption text block gives the lower boundary and column
# width. Rendering from the compiled PDF also captures all TikZ subfigures.
anchors = sorted((v for k, v in destinations.items() if k.startswith("figure.caption.")),
                 key=lambda d: (d["page"], -d["to"][1]))
assert len(anchors) == len(figures), "Review figure numbering and descriptions"
folder = root / "assets" / "figures"
folder.mkdir(exist_ok=True, parents=True)
for number, (anchor, (section, title, description)) in enumerate(zip(anchors, figures), 1):
    page = doc[anchor["page"]]
    caption, = (b for b in page.get_text("blocks") if b[4].startswith(f"Figure {number}:"))
    x, y = anchor["to"]
    clip = pymupdf.Rect(x - 3, page.rect.height - y, caption[2] + 3, caption[1])
    assert clip.width > 200 and clip.height > 50, f"Check Figure {number} crop"
    for width, suffix in [(880, "-preview"), (2160, "")]:
        scale = width / clip.width
        pix = page.get_pixmap(clip=clip, matrix=pymupdf.Matrix(scale, scale), annots=False)
        pix.pil_save(folder / f"{number}{suffix}.webp", format="WEBP", lossless=True)
    sections[section - 1].setdefault("figures", []).append({
        "number": number, "title": title, "description": description, "page": page.number + 1,
    })

save("contents.json",sections)
if "--outline-only" in sys.argv:
    sys.exit()
csv_path = source / "anc" / "Supplement_S2_performance" / "S2_figure_points.csv"
with csv_path.open(encoding="utf-8-sig", newline="") as file:
    save("results.json", list(csv.DictReader(file)))
shutil.copyfile(csv_path, root / "assets" / "S2_figure_points.csv")
shutil.copyfile(preview, root / "assets" / "ai4math.pdf")
