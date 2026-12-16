# AI4Math

Companion website for [Artificial Intelligence for Mathematical Reasoning](https://arxiv.org/abs/2606.08728). The PDF button opens the paper on arXiv; links to particular pages and figures open the bundled v5 preview, so their page numbers stay exact.

## Local development

Use a recent Node.js LTS release. From the repository root, run

```sh
npm ci
npm run dev
```

The [survey](http://localhost:5173/) and the [paper map](http://localhost:5173/map/) share one server. Run `npm test` to check the data, citations and interactive controls. The tests use jsdom and a software canvas.

The site consists of static HTML, CSS, ES modules and local assets. GitHub Pages can serve the repository root directly. Vite is only needed for local development.

| Files | Contents |
| --- | --- |
| `base.css`, `shared.js`, `theme.js`, `icons.js` | Shared by both pages: fonts, colours, glass, the masthead, the Sky theme toggle, buttons, dialogs, copying and BibTeX highlighting |
| `index.html`, `home.css`, `site.js`, `surface.js` | The survey page and its hero surfaces. `site.js` also holds the site search and command palette (/ or Ctrl+K), whose index covers sections, actions, reference numbers, papers and their short names, milestones, settings, method families, figures, benchmarks and chapters, and the reading list, kept in the browser and exported as one .bib file |
| `chronology.*`, `taxonomy.*`, `outline.*` | The timeline (Figure 6), the taxonomy (Figures 3 and 5) and the contents with figure previews |
| `ladder.js` | The supervision ladder (Figure 4): what six checkers certify on the running examples, in the wording of the figure's caption |
| `map/` | The paper map |
| `data/`, `assets/` | Survey data, figures, previews, logos, fonts and the PDF |

## Reading the map

The screening diagram follows the paper's selection of 238 records. The map covers all 305 bibliography entries. Its seven research families follow the colors of Figure 6, with two additional groups for benchmarks and background material. Assignments are editorial browsing aids.

Each line connects papers cited together in a single LaTeX citation command. Larger symbols indicate more mentions in this survey. The script computes the layout ahead of time, so distance within a cluster has no quantitative meaning. To share a paper, select it and copy the resulting URL.

## Updating the preprint

Run these commands from the website root after compiling the preprint. Replace the sample paths with the folder containing the preview PDF and its `arxiv_source` subfolder.

```sh
python -m pip install pymupdf pillow bibtexparser==1.4.4 playwright
python tools/build_survey.py path/to/revised_arxiv_preprint
python tools/build_papers.py path/to/revised_arxiv_preprint/arxiv_source
python tools/build_map.py path/to/revised_arxiv_preprint/arxiv_source
npm test
python tools/build_previews.py    # with npm run dev running
```

The visitor map at the foot of the page is the mapmyvisitors.com widget, in the colours of the homepage's. Its token is `data-token` on `.visitors` in `index.html` (on mapmyvisitors.com: the site, then Get Widget Code). If the widget cannot load, the footer links to the public [visitor map](https://mapmyvisitors.com/web/1ca3d).

The link previews (`assets/previews/social.jpg` and `map-social.jpg`, 1200 × 630) are pictures of the hero and the map. Their `og:image` URLs assume the site lives at https://awesome-ai4math.github.io/.

- Check figure crops, captions, headings and page links against the new PDF. Review the page cutoff and bibliography-number assignments in `tools/build_map.py` whenever references move.
- Review `data/notes.json`, `data/topics.json`, `data/timeline.json`, `chronology.js`, `taxonomy.js` and the survey text in `index.html` for changes to examples, categories and counts.
- Keep the citation metadata and version labels current. Update `assets/ai4math.bib` and both HTML citation blocks together.

## Credits

The [Continuous LM survey](https://continuous-lm.github.io/), with Sophia Tang's [map](https://continuous-lm.github.io/map/), and [Syed Rifat Raiyan's homepage](https://starscream-11813.github.io/) inspired the design. The footer's "Last update" reads the Last-Modified time GitHub Pages gives each deploy. The survey supplies the figures, literature, data and diagram colors.

The IUT [crest](https://github.com/Starscream-11813/Starscream-11813.github.io/blob/main/images/iut_big.png) and [wordmark](https://github.com/Starscream-11813/Starscream-11813.github.io/blob/main/images/iut_writing.png) come from the author's homepage assets. The [University of Manchester logo](https://assets.manchester.ac.uk/corporate/images/design/logo-university-of-manchester.png) comes from the university. The site serves its fonts locally, with their licenses in `assets/fonts/`: subsets of Latin Modern Roman and Latin Modern Math (the paper's own typefaces) for the title, numerals and equations, TeX Gyre Pagella for readers without an installed Palatino, Titillium Web for buttons and labels, and Courier Prime for BibTeX. The Palatino setup, the button family, the BibTeX logo and the Sky theme toggle follow the first author's homepage. The arXiv and DOI marks come from [Academicons](https://jpswalsh.github.io/academicons/) 1.9.4 (SIL OFL 1.1) and the PDF icon from [Font Awesome Free](https://fontawesome.com/license/free) 5 (CC BY 4.0), as on the homepage; the alphaXiv mark comes from alphaxiv.org. The logo is a golden rectangle cut into Fibonacci squares, with the golden spiral drawn through them.
