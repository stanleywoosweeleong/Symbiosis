# Root symbiosis lab

An interactive simulation of a plant, its roots, the soil and its microbes: mycorrhizal fungi, rhizobia and soil bacteria trade water, nitrogen, phosphorus, potassium, iron and magnesium for the plant's sugar.

Open `index.html` in a browser. No build step.

**Mobile first and themed.** The layout is written for a phone first (17 px text, nothing smaller than 15 px, 44 px tap targets, no sideways scrolling); wider screens add a two-column layout. On a phone the scene stays pinned at the top while you scroll through the controls, so you can watch it react. The theme button in the top bar offers Auto (follows the device), Light and Dark; the choice is remembered.

**Navigation.** The top bar stays pinned. On wide screens it shows tabs for each section (Simulation, Microscope, Challenges, Quiz, Partners, Sources), with the one you are reading highlighted; on phones the same list, plus the experiment log, sits behind the Sections button. Every jump is a browser-history step, so Back returns to where you were and closes an open list first. Scenarios have their own bar above the scene (a bottom bar on phones).

**Installable.** `manifest.webmanifest` gives the app its own id (`/Symbiosis/`), so a phone never confuses it with another app on the same site. Icons live in `icons/` and carry the app's name (`root-symbiosis-*`); `node tools/make-icons.js` redraws every size from one SVG.

## What is in it

- **Simulation**: toggle partners (fungi, rhizobia, bacteria, root-rot pathogen), change sunlight, rain, organic matter, soil pH, temperature and soil texture (sand, loam, clay), run day and night, add fertiliser, or pick one of 16 scenarios.
- **Scenario navigation** (as in the Wood Vinegar and Soil Recovery apps): the current scenario on the left (tap for a grouped list), previous and next buttons on the right, and a progress strip. On phones it is a bottom bar while the simulation is on screen. Each pick is a browser-history step, so the phone's Back button returns to the previous scenario and closes the list first.
- **Light**: a light response curve with a compensation point; sun plant or shade plant.
- **Nitrogen cycle**: mineralisation to ammonium, nitrification to nitrate, rhizobia fixing nitrogen, leaching, ammonia loss in alkaline soil, denitrification in waterlogged soil.
- **Soil chemistry**: pH changes nutrient availability (iron shortage on chalk, aluminium and magnesium problems on acid soil).
- **Root rot**: a pathogen that protective bacteria and fungi can hold back.
- **Shared fungal network**: hyphae bridging to a neighbouring seedling.
- **Under the microscope**: six scenes (root hair, arbuscule, nodule, root cross-section, root tip, soil crumb), in 2D or as rotatable 3D models (three.js, loaded on demand). Each has a "see it yourself" guide: sample, preparation, stain, magnification, what to look for and safety notes.
- **Challenges**: six missions with goals to reach.
- **Experiment log**: record results and copy them as a table for a spreadsheet.
- **Quiz**: 24 nutrient-cycling questions, each linked to a scenario or microscope view.

Rates are simplified for teaching; the directions of the effects follow the sources below.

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
