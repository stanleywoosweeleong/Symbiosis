# 根系共生实验室 · Root symbiosis lab

An interactive simulation of a plant, its roots, the soil and its microbes: mycorrhizal fungi, rhizobia and soil bacteria trade water, nitrogen, phosphorus, potassium, iron and magnesium for the plant's sugar.

Open `index.html` in a browser, or use it at https://stanleywoosweeleong.github.io/Symbiosis/. No build step.

**Three languages.** 中文 (the default), English and Malay. On first launch the app shows its title and three buttons; the pick is kept (`rsl-lang`) and the 2-character button in the top bar (中文 / EN / BM) shows the language in use and switches to the next. Every text is looked up by its English wording in the Chinese and Malay word lists (`DICT` in `index.html`); `tests/i18n.test.js` fails if any English text has no entry. The top-bar title is the full name when it fits and otherwise the longest short name that does (根系共生, Root symbiosis or Root lab, Simbiosis Akar or Simbiosis), checked on every resize and Aa change so it never ends in "...". The tab title, install name and share preview keep the full name.

**Easy to read.** Body text is 17 px, medium weight, dark ink on a paper-white background, nothing under 16 px. The **Aa** button in the top bar steps through three text sizes and remembers the pick (`rsl-fs`). System fonts only, so nothing is fetched from font servers.

**Offline.** `sw.js` keeps the app on the phone after the first visit (cache `symbiosis-shell`). When `index.html` changes on the site, a "new version is ready" bar offers a refresh; an update cut off part-way is never half-saved. three.js for the 3D microscope lives in `vendor/` (r128, MIT licence) and is kept after its first use.

**Share.** The Share section has a QR code of the app's address, an editable WhatsApp message, Copy link, install steps for the phone in use, and the Woo Brothers link. `og.png` is the link preview picture.

**Mobile first and themed.** The layout is written for a phone first (17 px text, nothing smaller than 16 px, 44 px tap targets, no sideways scrolling); wider screens add a two-column layout. The theme button in the top bar offers Auto (follows the device), Light and Dark; the choice is remembered.

**Navigation.** On phones and tablets the bottom bar is the navigation: the section you are in on the left (tap for the list of all seven), previous and next on the right, and a progress strip. Wider screens show the sections as tabs in a pinned top bar instead, with the one you are reading highlighted. Every jump is a browser-history step, so Back returns to where you were and closes an open list first. The bar always names the section on screen: the last section whose heading has passed a line 30% down the visible page, or after a jump the section you jumped to. The bottom bar is the only navigation bar.

**Installable.** `manifest.webmanifest` gives the app its own id (`/Symbiosis/`), so a phone never confuses it with another app on the same site. Icons live in `icons/` and carry the app's name (`root-symbiosis-*`); `node tools/make-icons.js` redraws every size from one SVG.

## What is in it

- **Simulation**: toggle partners (fungi, rhizobia, bacteria, root-rot pathogen), change sunlight, rain, organic matter, soil pH, temperature and soil texture (sand, loam, clay), run day and night, add N, P or K fertiliser, or pick one of 16 scenarios. A picture key under the scene names what is shown; tap an entry (or press Enter on it) to read what it does.
- **Scenario wheel**: a thumb wheel on the right of the scene, numbered 1 to 16, with the scenario's name in a fixed strip below it; tap the name for the grouped list. Each pick is a browser-history step, so the phone's Back button returns to the previous scenario and closes the list first. Each scenario opens three days in, from the same full set of settings and the same random seed, so it always grows the same way. **Replant** starts a new seedling in the scenario's own starting soil (Drought's dry topsoil, Low potassium's poor soil, Heavy fertiliser's extra fertiliser).
- **Result card and comparison**: plant size out of 100 with what holds it back (the shortest bar), and the last three runs kept automatically beside the run now playing; the biggest at the same age is framed.
- **Light**: a light response curve with a compensation point; sun plant or shade plant.
- **Nitrogen cycle**: mineralisation to ammonium, nitrification to nitrate, rhizobia fixing nitrogen, leaching, ammonia loss in alkaline soil, denitrification in waterlogged soil.
- **Soil chemistry**: pH changes nutrient availability (iron shortage on chalk, aluminium and magnesium problems on acid soil).
- **Root rot**: a pathogen that protective bacteria and fungi can hold back.
- **Shared fungal network**: hyphae bridging to a neighbouring seedling.
- **Under the microscope**: seven scenes (root hair, arbuscule, nodule, root cross-section, root tip, soil crumb, nutrient holding or CEC), with pinch-zoom, in 2D or as rotatable 3D models (three.js, loaded on demand). Each has a "see it yourself" guide: sample, preparation, stain, magnification, what to look for and safety notes.
- **Challenges**: six missions with goals to reach. A challenge ends if the scenario is changed or the plant replanted; its outcome is decided on the exact simulation step it is met, whatever the speed.
- **Quiz**: 24 nutrient-cycling questions, each linked to a scenario or microscope view.

Rates are simplified for teaching; the directions of the effects follow the sources below.

**How the code is laid out.** The app is one file on purpose, so it works offline from a single download. The comment at the top of its main script lists the parts (search for `// ---------- <name>`) and the eight rules the model keeps; `tests/model.test.js` checks each rule.

**How the simulation runs.** The model (`step()` in `index.html`) is kept apart from the pictures: it has its own seeded random numbers, and the drawings and the microscope use a second, separate generator, so looking at a scene never changes a result. Fertiliser granules enter the soil on a set step at a spot chosen when they are spread; the falling granule is only their picture. Nutrients and water already on their way up to the plant count against the room in its stores, so a store never passes its limit. Photosynthesis is one sum, shared by the plant, the light chart, the compensation point and the bars: water and leaf colour (iron, magnesium) both lower it. A fertiliser button that would overfill the soil adds nothing and says the soil is full; rain, decay and fertiliser already spread are never held back by how full the soil is. Growth stops at the plant's size limit, and only the size actually grown is paid for in sugar and nutrients. The line under the size names what holds growth back from the same factors the growth sum uses: light (not counted while the sugar store is full), temperature, water, each nutrient, iron, magnesium, root rot, waterlogging, fertiliser burn and acid soil; a sugar loss is explained by its real cause (dim light, too much light for a shade plant, heat, pale leaves or thirst), and the light chart shades every range of light where the plant loses sugar. A plant with no sugar left burns its own body and, at size 2, dies: the clock stops until Replant. The run comparison keeps one size per day for 60 days; the trend chart keeps the last 30. Speed is set by elapsed time, so a day takes the same time on 60, 90 and 120 Hz screens, with or without reduced motion. The Soil bacteria switch is the helpful root partners; other soil microbes stay, so the nitrogen cycle slows but does not stop (hence the scenario name Soil without partners, not sterile soil).

## Tests

Not part of the app. `npm install`, then:

- `npm test`: translations (`tests/i18n.test.js`), the offline copy and update flow (`tests/sw.test.js`, the real `sw.js` in a simulated worker: damaged or wrong-type files are never kept), page checks in jsdom (`tests/ui.test.js`: language picker, all three languages, Aa, share box, scenarios, quiz, broken saved data) and the simulation itself (`tests/model.test.js`: every scenario starts from its own settings; the whole model state, not only plant size, is the same on a repeat, with drawings, at any frame rate, with reduced motion and with fertiliser; Replant matches picking the scenario for all 16; challenges start from the same state with or without motion and are judged on the exact step; stores stay within their limits; the light chart agrees with the plant; 60 days of sizes are kept; a full soil refuses fertiliser out loud; the root rot challenge allows only microbes and no fertiliser, and a broken rule beats a win on the same step; a shade plant in strong light is said to lose sugar to too much light; crowded soil never blocks rain or decay; growth never passes the size limit; loam drains better than clay; the limit line names waterlogging, acid, heat and sugar piling up unused; both day–night challenges can be won and not by doing nothing; a win is saved even if the scenario then changes; a plant in darkness dies; potassium washout is counted; quick 2D/3D switching starts one download and a stale failure never changes the view; a failed 3D load says so; saved data of the wrong shape is ignored).
- `npm run test:browser`: real-browser checks on a pretend Android phone (Chromium) and iPhone (WebKit) through Playwright (`tests/e2e.js`): offline reopen, update bar, every language at every text size with nothing wider than the screen.

GitHub Actions runs both on every push (`.github/workflows/test.yml`).

## Sources

The same list is shown in the app's Sources section. Keep both up to date when adding topics.

1. Smith SE, Read DJ (2008) Mycorrhizal Symbiosis, 3rd edn. Academic Press. *Used for:* Mycorrhizal fungi, arbuscules, phosphate and water uptake, the sugar trade, and suppression of fungi at high phosphate.
2. Brundrett MC, Tedersoo L (2018) Evolutionary history of mycorrhizal symbioses and global host plant diversity. New Phytologist 220: 1108–1115. *Used for:* About 70% of land plant species host arbuscular mycorrhizal fungi.
3. Jiang Y et al. (2017) Plants transfer lipids to sustain colonization by mutualistic mycorrhizal and parasitic fungi. Science 356: 1172–1175. *Used for:* The plant pays its fungus in fats as well as sugar.
4. Taiz L, Zeiger E, Møller IM, Murphy A (2015) Plant Physiology and Development, 6th edn. Sinauer. *Used for:* Light response curves, compensation points, sun and shade plants, root anatomy, the Casparian strip and ion transport across membranes.
5. Lambers H, Chapin FS, Pons TL (2008) Plant Physiological Ecology, 2nd edn. Springer. *Used for:* Light compensation points of crops and shade plants, photoinhibition, carbon spent on roots and exudates.
6. Atkin OK, Tjoelker MG (2003) Thermal acclimation and the dynamic response of plant respiration to temperature. Trends in Plant Science 8: 343–351. *Used for:* Respiration roughly doubling per 10 °C (Q10 about 2).
7. Marschner P, ed. (2012) Marschner's Mineral Nutrition of Higher Plants, 3rd edn. Academic Press. *Used for:* Roles and deficiency symptoms of N, P, K, Mg and Fe; pH and nutrient availability; aluminium toxicity.
8. Weil RR, Brady NC (2017) The Nature and Properties of Soils, 15th edn. Pearson. *Used for:* Soil texture, aggregates, pH, leaching, nitrification, denitrification and ammonia volatilisation.
9. Oldroyd GED, Murray JD, Poole PS, Downie JA (2011) The rules of engagement in the legume–rhizobial symbiosis. Annual Review of Genetics 45: 119–144. *Used for:* Rhizobia, nodule formation and nitrogen fixation.
10. Streeter J (1988) Inhibition of legume nodule formation and N2 fixation by nitrate. CRC Critical Reviews in Plant Sciences 7: 1–23. *Used for:* Plants cut back on nodules when soil nitrate is plentiful.
11. Appleby CA (1984) Leghemoglobin and Rhizobium respiration. Annual Review of Plant Physiology 35: 443–478. *Used for:* Leghaemoglobin, the pink oxygen-holding protein in active nodules.
12. Bais HP, Weir TL, Perry LG, Gilroy S, Vivanco JM (2006) The role of root exudates in rhizosphere interactions with plants and other organisms. Annual Review of Plant Biology 57: 233–266. *Used for:* Root exudates feeding the rhizosphere.
13. Hawes MC, Gunawardena U, Miyasaka S, Zhao X (2000) The role of root border cells in plant defense. Trends in Plant Science 5: 128–133. *Used for:* Root cap, border cells and mucilage.
14. Mendes R, Garbeva P, Raaijmakers JM (2013) The rhizosphere microbiome. FEMS Microbiology Reviews 37: 634–663. *Used for:* Protective and pathogenic microbes around roots.
15. Pieterse CMJ et al. (2014) Induced systemic resistance by beneficial microbes. Annual Review of Phytopathology 52: 347–375. *Used for:* Microbes priming plant defences against root rot.
16. Clarholm M (1985) Interactions of bacteria, protozoa and plants leading to mineralization of soil nitrogen. Soil Biology and Biochemistry 17: 181–187. *Used for:* The microbial loop: amoebae grazing bacteria release ammonium.
17. Sexstone AJ, Revsbech NP, Parkin TB, Tiedje JM (1985) Direct measurement of oxygen profiles and denitrification rates in soil aggregates. Soil Science Society of America Journal 49: 645–651. *Used for:* Oxygen-free centres of soil crumbs where denitrification happens.
18. Simard SW et al. (1997) Net transfer of carbon between ectomycorrhizal tree species in the field. Nature 388: 579–582. *Used for:* Carbon moving between plants through shared fungal networks.
19. Karst J, Jones MD, Hoeksema JD (2023) Positive citation bias and overinterpreted results lead to misinformation on common mycorrhizal networks in forests. Nature Ecology & Evolution 7: 501–511. *Used for:* Why the importance of shared networks in real forests is still debated.
20. Phillips JM, Hayman DS (1970) Improved procedures for clearing roots and staining parasitic and vesicular-arbuscular mycorrhizal fungi for rapid assessment of infection. Transactions of the British Mycological Society 55: 158–161. *Used for:* Clearing roots in hot KOH before staining.
21. Vierheilig H, Coughlan AP, Wyss U, Piché Y (1998) Ink and vinegar, a simple staining technique for arbuscular-mycorrhizal fungi. Applied and Environmental Microbiology 64: 5004–5007. *Used for:* The ink-and-vinegar stain in the arbuscule guide.
22. O'Brien TP, Feder N, McCully ME (1964) Polychromatic staining of plant cell walls by toluidine blue O. Protoplasma 59: 368–373. *Used for:* Toluidine blue for root cross-sections.
23. Cholodny N (1930) Über eine neue Methode zur Untersuchung der Bodenmikroflora. Archiv für Mikrobiologie 1: 620–652. *Used for:* The buried-slide method for soil fungi.
24. Baermann G (1917) Eine einfache Methode zur Auffindung von Ankylostomum (Nematoden) Larven in Erdproben. Geneeskundig Tijdschrift voor Nederlandsch-Indië 57: 131–137. *Used for:* The Baermann funnel for extracting nematodes from soil.
