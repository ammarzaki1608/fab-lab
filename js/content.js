/* content.js — the course, as data. Every lesson is a list of steps; one step = one idea.
 * Nothing here knows about the DOM: lab.js renders it, iso.js draws the figures.
 * Numbers match the fab-sim engine (step times, specs, die count), so the lessons and the
 * live demos cannot drift apart.
 */
(function (root) {
  'use strict';

  const COURSE = [
    {
      no: '01', title: 'Foundations', blurb: 'What a fab is, and why it is a building full of plumbing.',
      lessons: [
        {
          id: 'what-a-fab-does', title: 'What a fab actually does', figure: 'build3d',
          job: { role: 'Process integration engineer', does: 'Owns the whole stack of layers end to end: decides how the steps fit together, and is who the step owners call when a change in one step breaks another.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'A chip is built, not printed',
              body: ['A chip is a stack of very thin layers of material — insulating oxide, conducting metal, and the silicon itself — shaped with incredible precision. The job of a fab is to add a layer, cut a pattern into it, and repeat.'],
            },
            {
              tag: 'CONCEPT', head: 'Same recipe, 188 times a wafer',
              body: ['In this lab one 300 mm silicon wafer carries <b>188 identical chips</b> (dies). Every process step treats the whole wafer at once, so one lot carries 25 wafers × 188 dies = <b>4,700 chips</b> through the same recipe.'],
              note: 'Real die counts depend on die size: a large processor die gives under a hundred per 300 mm wafer, a small microcontroller several thousand. 188 is a convenient middle.',
            },
            {
              tag: 'NOTICE', head: 'Front end, then back end',
              body: ['<b>Front end</b> builds the transistors: oxidation, lithography, etch, implant, anneal. <b>Back end</b> wires them together: dielectric deposition, polish, metal. Test comes last, and only then is the wafer cut into single chips.'],
              note: 'This lab models the front end plus the first metal layer — ten steps, not the 1,000+ of a real fab. The logic is the same at every scale: add, pattern, measure, correct.',
            },
            {
              tag: 'WHY', head: 'Why it takes a whole building',
              body: ['Each step needs its own machine, its own chemistry and its own clean environment: a speck of dust the size of a virus kills a die. So the fab is a machine for keeping wafers clean, in vacuum or in inert gas, and moving them between tools without ever touching a human hand.'],
            },
          ],
        },
        {
          id: 'wafers-lots-foups', title: 'Wafers, dies and lots', figure: 'build3d',
          job: { role: 'Production supervisor', does: 'Runs a shift on the fab floor: knows where every lot is, which ones are late or on hold, and keeps the FOUPs moving.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'The unit of work is a lot, not a wafer',
              body: ['Wafers travel in a sealed plastic box called a <b>FOUP</b>, 25 wafers at a time. That box is the <b>lot</b>. From then until the wafer is cut, the 25 wafers normally stay together and share one history: one route, one set of recipes, one record. Real fabs sometimes split a lot (to hold a few wafers, or run an experiment on some) and merge it again later.'],
            },
            {
              tag: 'DATA', head: 'What the factory actually tracks',
              go: {"label": "See a traveler in the app", "tab": "lot", "speed": 7},
              body: ['For every lot: an ID (<code>L0042</code>), 25 wafer IDs, the route, the recipe used at each step, which machine and which chamber ran it, and when. That record is called the <b>traveler</b>, and it is the spine of every analysis later.'],
              note: 'The simulator\'s <b>Lot traveler</b> tab shows one row by row: tool, track-in/out time, the recipe actually used after correction, metrology, sensor and control-chart verdicts.',
            },
            {
              tag: 'CONCEPT', head: 'Only the wafers move inside',
              body: ['The FOUP docks at the tool\'s <b>load port</b>. A robot in a sealed, filtered enclosure takes one wafer out, passes it through a load lock if the tool runs in vacuum, processes it, and puts it back in the same slot. The box never opens in the open air of the fab — that is the whole point of the box.'],
            },
            {
              tag: 'WHY', head: 'Why 25?',
              body: ['Bigger batches mean fewer trips and fuller tools, but more wafers exposed if a step goes wrong, and longer waits for the batch to fill. 25 is the industry compromise for 300 mm wafers. A furnace is the exception: it loads ~100 wafers at once, which is one reason oxidation is cheap per wafer.'],
            },
          ],
        },
        {
          id: 'six-hours-weeks', title: 'Six hours of work, weeks of waiting', figure: 'pile',
          job: { role: 'Industrial engineer', does: 'Models capacity, WIP and cycle time, finds the bottleneck tool, and argues for where the next tool should go.' },
          steps: [
            {
              tag: 'DATA', head: 'Add up the actual process times',
              body: ['Start 5 min · oxidation 55 · lithography 45 · etch 40 · implant 30 · anneal 20 · deposition 35 · polish 45 · metal 50 · test 55. Total = <b>380 minutes</b>, about 6⅓ hours.'],
            },
            {
              tag: 'CONCEPT', head: 'That is not how long a lot takes',
              body: ['In this simulation a lot finishes in about <b>6.5 hours</b>, because queues are short: a new lot starts every hour and the tools just about keep up. In a real fab the same wafer spends <b>6–12 weeks</b> in the building.'],
              figure: 'flow',
            },
            {
              tag: 'WHY', head: 'Where the weeks go',
              body: ['Waiting. Hundreds of steps, hundreds of tools, and a tool only runs your lot when it is free, set up for your recipe, and has a full batch. Wafers queue in front of almost every step — that queue is called <b>WIP</b> (work in progress), and reducing it without starving tools is a whole discipline.'],
              note: 'Rule of thumb (Little\'s law): cycle time ≈ WIP ÷ throughput. Halve the WIP at the same output and you halve the wait.',
            },
            {
              tag: 'TRY', head: 'Feel the difference',
              go: {"label": "Run it: one bad furnace, watch WIP climb", "fault": "furnaceDrift", "speed": 7, "tab": "step"},
              body: ['In fab-sim, set the speed to 7 and watch the WIP counter. Then inject furnaceDrift: lots start failing the oxide control chart, MES puts each one on hold for an engineer, and WIP creeps up while they wait. Holds are one way a process fault turns into cycle time; a tool that is down or slow is the other.'],
            },
          ],
        },
      ],
    },

    {
      no: '02', title: 'The ten steps', blurb: 'One process at a time: what it does, what it measures, how it drifts.',
      lessons: [
        {
          id: 'oxidation', title: 'Oxidation: growing glass', figure: 'build3d',
          job: { role: 'Diffusion process engineer', does: 'Owns the furnaces: watches oxide thickness on SPC, qualifies recipe changes, and decides what happens to lots held for thickness.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'You cannot deposit this layer — you grow it',
              body: ['Heat silicon to about 900 °C in oxygen and the surface turns into silicon dioxide. The oxide grows <b>into</b> the silicon, so it is perfectly clean and stuck to the wafer at an atomic level. This is the gate insulator: the layer the transistor switches across.'],
            },
            {
              tag: 'DATA', head: 'The number that matters: 10 nm ± 0.5',
              body: ['The spec for gate oxide thickness is <b>10 ± 0.5 nm</b>. Too thin and the transistor leaks; too thick and it is too slow to switch. A 5% error is a real problem, which is why this step is measured on every lot.'],
              note: 'The lab uses round numbers so the arithmetic is easy to follow. A real process with an 80 nm gate used an oxide nearer 1.5–2 nm, and modern logic replaces SiO₂ with high-k dielectrics. The physics of the drift is the same.',
            },
            {
              tag: 'CONCEPT', head: 'Temperature is exponential',
              body: ['Oxidation kinetics (the Deal–Grove model) have Arrhenius-type rate constants, which the lab simplifies to <code>tox ≈ 10 · e^(0.0125 · (T − 900))</code>. Ten degrees too hot is not "a bit more oxide": in this formula it is about 13% more, far outside the ±5% spec. Small temperature errors become large thickness errors.'],
              note: 'That single exponent is why a drifting thermocouple is one of the most useful faults to study. Everything downstream — threshold voltage, leakage, yield — moves with it.',
            },
            {
              tag: 'DATA', head: 'Measured, but only partly',
              body: ['You cannot measure all 25 wafers in production. The simulator measures <b>3 wafers (slots 1, 13, 25) at 5 sites each</b> — 15 numbers per lot. Everything else about that lot is inferred. Keep that in mind: later, an ML model will be asked to guess the unmeasured 22.'],
            },
            {
              tag: 'WHY', head: 'Why there is no automatic correction here',
              body: ['Oxidation runs in a furnace holding a big batch, and the loop is slow: you would need to cool down, measure and requalify. So there is no run-to-run controller on this step in the lab — which is exactly why a furnace drift is so destructive, and why the data systems have to catch it instead.'],
            },
          ],
        },
        {
          id: 'lithography', title: 'Lithography: drawing the pattern', figure: 'wafer',
          job: { role: 'Lithography process engineer', does: 'Tunes dose and focus, owns the CD and overlay control charts, and looks after the run-to-run loop that adjusts the scanner.' },
          steps: [
            {
              figure: 'build3d',
              tag: 'CONCEPT', head: 'Light through a mask, into a resist',
              body: ['Spin a light-sensitive resist onto the wafer, shine deep-UV light (193 nm in this lab) through a mask that carries the pattern, then develop. With a positive resist, where the light hit, the resist washes away. That resist is now a stencil for the next step.'],
            },
            {
              tag: 'DATA', head: 'Critical dimension: 90 nm ± 4',
              body: ['The width of the printed line is the <b>CD</b>. After develop the spec is <b>90 ± 4 nm</b>. After etch it shrinks: the final gate length is <b>80 ± 4 nm</b>. Two different numbers, both checked, because the second one is what the transistor actually gets.'],
            },
            {
              tag: 'CONCEPT', head: 'Dose and focus: the two knobs',
              body: ['More dose means a narrower resist line (more light clears more resist at the edges): <code>CD ≈ 90 − 1.6 · (dose − 30) + 900 · focus²</code>. Notice the shape: dose is a straight line, focus is <b>quadratic</b> — the Bossung curve. Defocus moves CD the same way in both directions, and the penalty grows fast.'],
            },
            {
              tag: 'DATA', head: 'The controller adjusts dose, not focus',
              go: {"label": "Run it with the controller off", "hint": "\u2026and watch the CD distribution widen; the focus term is quadratic, so both edges of the wafer pay.", "fault": "focusDrift", "r2r": false, "speed": 7, "tab": "spc"},
              body: ['Run-to-run control measures the CD of the last lot and nudges the dose for the next one. Focus errors come from wafer flatness, topography and the scanner\'s levelling and optics, and are much harder to correct lot to lot. That asymmetry is why a focus drift is a nastier fault than a dose drift.'],
              note: 'In fab-sim: turn R2R off, inject focusDrift and watch CD distribution widen — the quadratic term punishes both edges of the wafer at once.',
            },
          ],
        },
        {
          id: 'etch', title: 'Etch: cutting the stencil', figure: 'twins',
          job: { role: 'Etch process and equipment engineers', does: 'The process engineer owns the final gate length; the equipment engineer schedules chamber cleans (PMs) and matches chamber A to chamber B after each one.' },
          steps: [
            {
              figure: 'build3d',
              tag: 'CONCEPT', head: 'Plasma removes what the resist does not protect',
              body: ['A reactive plasma eats the exposed material. Where resist remains, nothing happens. The resist pattern is transferred into the film — and, because the etch is not perfectly directional, the line also gets a little narrower than the resist was.'],
            },
            {
              tag: 'DATA', head: 'Final gate length = printed CD − bias − trim',
              body: ['<code>FI = DI − bias − trim</code>. <b>Bias</b> is the natural sideways etch, <b>trim</b> is the deliberate extra time the controller adds. Spec on the final gate length is <b>80 ± 4 nm</b>.'],
            },
            {
              tag: 'CONCEPT', head: 'Chambers are not clones',
              body: ['This step has two chambers, and each has a fixed mismatch: same recipe, slightly different result. MES sends each lot to the <b>least recently used</b> idle chamber, so traffic splits evenly — and a chamber problem affects half the lots, which is both good news and bad news.'],
              note: 'Good: half the damage. Bad: half the lots look fine, so the pooled average hides it. You have to split the data by chamber to see it — the entire point of chamber matching.',
            },
            {
              tag: 'CONCEPT', head: 'Wear is real: bias grows with RF hours',
              body: ['Every hour of plasma changes the chamber walls, so the bias creeps: <code>bias = 10 + 0.045 · hours</code>. After 60 hours it is 12.7 nm instead of 10. <b>Preventive maintenance</b> resets the hours — and the numbers snap back.'],
            },
            {
              tag: 'TRY', head: 'Watch a controller chase a worn chamber',
              body: ['With R2R on, the loop keeps trimming so the final CD stays on target while the chamber ages. Switch R2R off and the CD walks out of spec with the hours — same chamber, same wear, no correction.'],
            },
          ],
        },
        {
          id: 'implant-anneal', title: 'Implant and anneal: doping', figure: 'flow',
          job: { role: 'Implant and thermal process engineer', does: 'Watches dose and sheet resistance, and requalifies the implanter after any beam or source work.' },
          steps: [
            {
              figure: 'build3d',
              tag: 'CONCEPT', head: 'Fire ions into the silicon',
              body: ['Source and drain regions have to conduct, so dopant atoms are shot into the wafer at high energy. The implanter counts the dose as beam charge, in units of 10¹⁵ atoms/cm². Spec here is <b>5.0 ± 0.2</b>, a tight 4% window.'],
            },
            {
              tag: 'CONCEPT', head: 'Then heal the damage',
              body: ['Implanting wrecks the crystal lattice. A rapid thermal anneal — seconds at about 1,050 °C — repairs it and switches the dopants on. The result is measured as <b>sheet resistance</b>: 100 ± 10 Ω/□. Too little anneal means high resistance; too much means the dopants spread.'],
            },
            {
              tag: 'DATA', head: 'One measurement for two steps',
              body: ['Notice that the sheet-resistance check stands in for both: it is the first place an implant problem or an anneal problem becomes visible as a number. This is common in fabs — one metrology step certifies several process steps, which makes root-causing harder.'],
            },
            {
              tag: 'NOTICE', head: 'The unstable beam',
              body: ['The implanter\'s beam current wanders in this lab: the dose drifts and gets noisier. Because sheet resistance depends on dose, the effect arrives one step later — the signature of a fault that hides behind its own metrology.'],
            },
          ],
        },
        {
          id: 'deposit-polish', title: 'Deposition and polish', figure: 'build3d',
          job: { role: 'Thin films and CMP process engineer', does: 'Owns film thickness and polish rate, schedules pad changes, and chases particles and scratches with the defect team.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Build up, then flatten',
              body: ['PECVD deposits an insulating film (the interlayer dielectric) over the transistors. It arrives 500 nm thick, and it arrives <b>lumpy</b> — it follows the shape underneath. The next layer needs a flat surface, so CMP grinds it back to 300 nm.'],
            },
            {
              tag: 'DATA', head: 'Two thickness specs, two failure modes',
              body: ['Deposition: <b>500 ± 20 nm</b>. Polish: <b>300 ± 15 nm</b>. Too thin after polish and the metal above will short to the layer below; too thick and the contact will not open. Thickness errors are geometric: they show up on the wafer as rings, not as random dots.'],
            },
            {
              tag: 'CONCEPT', head: 'Polish rate falls as the pad wears',
              body: ['<code>rate = 3.4 · (1 − 0.003 · hours)</code> — after 50 hours the same polish time removes noticeably less. So post-polish thickness creeps up. R2R compensates by adding polish seconds; maintenance (a new pad) resets it.'],
            },
            {
              tag: 'NOTICE', head: 'The two dirtiest failures in the lab',
              body: ['<b>Particles</b> flake from chamber walls onto the wafer and kill the die they land on — in this lab they land as a cluster near the centre. <b>Scratches</b> come from slurry debris dragged by the pad — arcs. Both leave the averages looking fine and only the map telling the truth.'],
            },
          ],
        },
        {
          id: 'sort-test', title: 'Wafer sort: the verdict', figure: 'wafer',
          job: { role: 'Product and test engineers', does: 'Own the sort program and the bin definitions, and read the wafer maps that come off the prober every day.' },
          steps: [
            {
              figure: 'build3d',
              tag: 'CONCEPT', head: 'Two electrical tests, two different questions',
              body: ['When the wafer leaves the fab it is tested twice. <b>WAT</b> (wafer acceptance test, also called PCM or E-test) probes small test structures in the scribe lines between dies, at a handful of sites per wafer: transistor threshold voltage, drive current, leakage, sheet and contact resistance. It asks <i>did the process run right?</i> <b>Wafer sort</b> (probe test) then touches every die and asks <i>does this product work?</i> Each die gets a verdict — a <b>bin</b>.'],
            },
            {
              tag: 'NOTICE', head: 'What this lab simplifies',
              body: ['A real sort program tests the product, not single transistors: continuity (opens and shorts), input and supply leakage (IDDQ), functional and scan patterns, and speed or minimum-voltage searches. The engine gives every die its own Vt, Idsat, Ioff and contact resistance and bins on those directly, which stands in for the die-level tests those numbers drive: IDDQ tracks Ioff, and the speed and Vmin tests track Vt and Idsat.'],
            },
            {
              tag: 'DATA', head: 'Bin 1 is pass; the rest are reasons',
              body: ['Bin 1 passes. Other bins record <i>why</i> a die failed: too slow, too leaky, open or short. Real programs keep many <b>soft bins</b> (one per failing test) and map them onto a few <b>hard bins</b> that tell the prober what to do with the die. The mix is the <b>Pareto</b> — the first thing a yield engineer reads, because it says which failure mode to chase.'],
            },
            {
              tag: 'CONCEPT', head: 'Yield is the product of everything before it',
              body: ['A die fails because of a physical accumulation: a thin oxide raises threshold voltage, a wide gate lowers drive current, a particle kills it outright. Yield at sort is the join of every upstream step — the reason sorting data is the training set, not just a score.'],
            },
            {
              tag: 'TRY', head: 'Read a real map',
              go: {"label": "Open the wafer maps", "tab": "yield", "speed": 7},
              body: ['Below is a die map generated live by the engine: 188 dies, one bin per die. The highlighted dies failed. Ask yourself what shape the failures make before reading the caption — the shape is the clue to the cause.'],
              demo: 'wafermap',
            },
            {
              tag: 'WHY', head: 'Sort is not the last test',
              body: ['After sort the wafer is diced and the good dies are packaged: <b>assembly</b>. The packaged part is tested again at <b>final test</b>, often at hot and cold temperature, because packaging can damage a good die and some faults only show at temperature. Many products also go through <b>burn-in</b> (stress at high voltage and temperature to remove early-life failures) and, increasingly, <b>system-level test</b> in a board that runs real software.'],
              note: 'The simulator stops at wafer sort. The back end, where Assembly and Test sites and their equipment and spares come in, is walked through in the Assembly and final test lesson.',
            },
          ],
        },
      ],
    },

    {
      no: '03', title: 'The data systems', blurb: 'MES, FDC, SPC, R2R: who records, who watches, who adjusts.',
      lessons: [
        {
          id: 'mes', title: 'MES: the system of record', figure: 'flow',
          job: { role: 'MES and automation engineer', does: 'Maintains routes, dispatch rules and hold logic in the MES. When it is down, the whole fab stops.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'One system owns "where is everything"',
              body: ['The <b>Manufacturing Execution System</b> holds the route, decides which lot goes to which tool, records every track-in and track-out, and blocks a lot that is not allowed to move. If MES is down, the fab stops even though the tools work.'],
            },
            {
              tag: 'CONCEPT', head: 'Dispatch is a policy, not a queue',
              body: ['In this lab: when a tool frees up, MES picks the next non-held lot in that step\'s queue, and for multi-chamber steps it prefers the <b>least recently used</b> chamber so wear spreads evenly. Change the policy and the whole fab changes shape.'],
            },
            {
              tag: 'DATA', head: 'The traveler is the join key',
              go: {"label": "Open a real traveler, row by row", "tab": "lot", "speed": 7},
              body: ['Every analysis later — yield by chamber, SPC, root cause — is a <b>join</b> between a measurement and the traveler row that says which tool, chamber, recipe and time produced it. No traveler, no attribution. This is why MES data quality is a real engineering job.'],
            },
            {
              tag: 'NOTICE', head: 'MES can also stop the line',
              body: ['When a control chart flags an out-of-control lot, MES puts it <b>on hold</b>: it stays in the queue, marked, and waits for an engineer\'s disposition. Automatic hold is powerful and dangerous — a badly tuned chart can hold the whole fab.'],
            },
          ],
        },
        {
          id: 'fdc', title: 'FDC: watching the machine, not the wafer', figure: 'chart',
          job: { role: 'Equipment engineer', does: 'Sets up the sensor models and alarm limits for each chamber, and is the person paged when a tool alarms.' },
          steps: [
            {
              figure: 'build3d',
              tag: 'CONCEPT', head: 'Sensors, every run, every second',
              body: ['While a tool runs, it streams sensor traces: RF power, pressure, gas flow, temperature, endpoint. <b>Fault Detection and Classification</b> compares each trace, or summary statistics taken from it, against a known-good reference and alarms when it drifts. It needs no wafer measurement at all.'],
            },
            {
              tag: 'DATA', head: '60 points × 2 sensors, per run',
              body: ['In this lab each step uploads a compressed trace per lot: a summary of the two most telling sensors. A healthy fab produces <b>zero alarms</b> — the detector is tuned to be quiet, because an alarm you learn to ignore is worse than no alarm.'],
            },
            {
              tag: 'CONCEPT', head: 'Early, but not authoritative',
              go: {"label": "Run it: FDC alarms on the first lot", "fault": "furnaceDrift", "speed": 7, "tab": "step"},
              body: ['FDC sees the process, not the product. It can tell you "this chamber\'s temperature soak is 6 °C high" twenty lots before a wafer finally fails a spec. What it cannot tell you is whether the wafer is still good — that is metrology\'s job.'],
              note: 'That is the division of labour: FDC catches the cause early and cheaply; SPC catches the effect late and expensively. Fabs need both, and this lab is built to show you why.',
            },
            {
              tag: 'WHY', head: 'Why the alarm threshold is the hard part',
              body: ['Set it tight and every normal fluctuation pages someone — alarm fatigue, and engineers start ignoring it. Set it loose and you miss the drift. Real fabs tune per chamber, per recipe, and review false-alarm rates as a metric.'],
            },
          ],
        },
        {
          id: 'spc', title: 'SPC: is the process in control?', figure: 'chart',
          job: { role: 'Process engineer', does: 'Owns the control charts for their steps, sets the baseline limits, and signs the disposition of lots that go out of control.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Plot the measurement, draw the limits',
              body: ['<b>Statistical process control</b> charts a measured parameter over lot number, with a centre line and ±3σ limits. The limits come from the process itself — not from the spec. A point outside the limits means something changed, even if the part still passes.'],
            },
            {
              tag: 'CONCEPT', head: 'Phase I learns, Phase II watches',
              body: ['The first 40 lots set the baseline (Phase I). The limits are then <b>frozen</b>. From lot 41 the chart is watched (Phase II). If you kept recomputing the limits from recent data, a slow drift would drag the limits along with it and never trip — a classic and expensive mistake.'],
              note: 'In this lab σ is computed from the first 40 lots and stored once. It is also floored by the observed spread: run-to-run control makes consecutive lots similar, which would otherwise produce fake-narrow limits and constant false alarms.',
            },
            {
              tag: 'DATA', head: 'Two simple rules catch most real problems',
              body: ['<b>Rule 1:</b> one point beyond 3σ — a spike. <b>Rule 2:</b> nine points in a row on the same side of centre (Nelson rule 2; the Western Electric rules use eight) — a shift, even if every point is inside the limits. Rule 2 is how a slow drift gets caught before it becomes scrap.'],
            },
            {
              tag: 'TRY', head: 'Find the shift',
              go: {"label": "Run it: the furnace drifts, SPC walks", "fault": "furnaceDrift", "speed": 7, "tab": "spc"},
              body: ['This chart is generated by the engine with no fault injected: normal run-to-run variation only. Now inject furnaceDrift in the app and watch the points walk up, one lot at a time, until the chart finally speaks.'],
              demo: 'spc',
            },
          ],
        },
        {
          id: 'r2r', title: 'R2R: closing the loop', figure: 'chart',
          job: { role: 'APC engineer', does: 'Builds and tunes the run-to-run controllers, and watches the size of each correction for signs that a tool is wearing out.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Measure the last lot, adjust the next',
              body: ['<b>Run-to-run control</b> (R2R, one part of advanced process control, APC) reads the measurement of the lot just finished and changes the recipe of the lot about to start: a bit more dose, a bit less polish time. It is a feedback loop with a one-lot delay.'],
            },
            {
              tag: 'CONCEPT', head: 'Feedback and feed-forward are different',
              body: ['<b>Feedback</b> fixes a step using its own measurement (CD too wide → more dose, which narrows the line). <b>Feed-forward</b> passes the measurement downstream: the printed CD decides the etch trim time, so a litho error is compensated during etch. Both are in this lab.'],
            },
            {
              tag: 'DATA', head: 'One controller per chamber',
              body: ['Because the chambers differ, each chamber keeps its own correction. That is what makes closed-loop chambers <i>converge</i>: two chambers that start 0.75 nm apart end up matching, and the pooled chart narrows. Open the loop and the mismatch becomes visible again.'],
            },
            {
              tag: 'NOTICE', head: 'Control hides problems — on purpose and otherwise',
              body: ['A good controller makes the process look boring: the number sits on target and nothing alarms. But the machine underneath can still be degrading. If your only view is the controlled output, you will not notice until the correction runs out of range.'],
              note: 'This is why fabs watch the <b>correction itself</b> as a signal, not just the result. A dose correction creeping upward lot after lot is a machine telling you it is tired.',
            },
            {
              tag: 'TRY', head: 'Open and close the loop',
              go: {"label": "Run it with R2R off, then on", "hint": "Same fault, same seed: only the control loop changes.", "fault": "focusDrift", "r2r": false, "speed": 7, "tab": "spc"},
              body: ['Run the demo: the same fault, with and without control. The gap between the two bars is the value of the loop — and the smaller number is not "no problem", just "problem absorbed".'],
              demo: 'r2r',
            },
          ],
        },
      ],
    },

    {
      no: '04', title: 'Yield', blurb: 'Turning a wafer map into a machine name.',
      lessons: [
        {
          id: 'what-yield-is', title: 'What yield is', figure: 'wafer',
          job: { role: 'Yield engineer', does: 'Owns the yield number for a product: reports it every day and works down the Pareto of what is losing dies.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Yield is a fraction of dies, not of wafers',
              body: ['If 186 of 188 dies pass, that wafer\'s yield is 98.9%. A lot\'s yield is the mean over 25 wafers. One bad wafer is diluted 25-fold, which is why a single dramatic map can hide inside a healthy-looking lot number.'],
            },
            {
              tag: 'DATA', head: 'The Pareto tells you where to work',
              body: ['Failures arrive in bins, and the bin list is ranked: this run\'s biggest loss first. An engineer\'s week is spent moving the top bar down. Fixing the second bar while the first is untouched changes almost nothing.'],
            },
            {
              tag: 'CONCEPT', head: 'Every die failure has a physical cause upstream',
              body: ['A die does not "fail at test". It fails because its gate oxide was thin, or a particle landed on it, or its contact was not opened. Sorting only <i>reports</i> the failure; the cause is in the ten steps and their travelers.'],
            },
            {
              tag: 'WHY', head: 'Why 98% still costs a fortune',
              body: ['A fab making 4,700 dies per lot, 24 lots a day, loses ~94 dies per lot at 98%. At a few dollars per good die that is real money every single day — which is why yield engineers exist and why a 1% gain is a big deal.'],
            },
          ],
        },
        {
          id: 'wafer-maps', title: 'Wafer maps: the shape is the clue', figure: 'wafer',
          job: { role: 'Yield engineer', does: 'Classifies wafer-map patterns, more and more with machine learning, and ties each pattern to the step that causes it.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'A map is a picture of a cause',
              body: ['Plot which dies failed, keeping their position on the wafer, and patterns appear. The pattern is not decorative: it is the physical footprint of the mechanism that caused it. Learning to read shapes is the fastest root-cause tool in the fab.'],
            },
            {
              tag: 'DATA', head: 'Four signatures worth memorising',
              body: [
                '<b>Centre cluster</b> → something fell on the wafer or gas flow was wrong in the middle (particles).<br>' +
                '<b>Edge ring</b> → a radial effect: temperature, thickness or CD non-uniformity across the wafer.<br>' +
                '<b>Arcs</b> → mechanical dragging: slurry debris, a scratch from handling (CMP).<br>' +
                '<b>Whole wafer shifted</b> → all dies slightly wrong: a recipe or a tool offset, not a spot event.',
              ],
            },
            {
              tag: 'CONCEPT', head: 'A shape is a hypothesis, not a diagnosis',
              body: ['Seeing an edge ring tells you the effect is radial. It does not tell you which step: oxide thickness, deposited film and polished thickness all vary radially, on three different tools. To narrow it, test the radial numbers, not the picture: is the mean off, or only the edge?'],
            },
            {
              tag: 'NOTICE', head: 'Averages are blind to this',
              go: {"label": "Open the wafer maps", "tab": "yield", "speed": 7},
              body: ['A particle kills a few dies; the mean oxide thickness barely moves and the SPC chart stays quiet. The map is the only place the event is visible. This is exactly why fabs build image classifiers for wafer maps — the signal is spatial, not statistical.'],
              demo: 'wafermap',
            },
          ],
        },
        {
          id: 'chamber-matching', title: 'Chamber matching: naming the tool', figure: 'twins',
          job: { role: 'Equipment engineer', does: 'Qualifies chambers after maintenance and keeps twins matched. A chamber that will not match is taken out of service.' },
          steps: [
            {
              figure: 'build3d',
              tag: 'CONCEPT', head: 'A yield number is useless without "on which tool"',
              body: ['Two chambers, one recipe, 98% overall yield. That average could be 98/98 — or 96/100. Only the split tells you. <b>Chamber matching</b> is the practice of keeping twins identical and of reporting every metric per chamber.'],
            },
            {
              tag: 'DATA', head: 'Join the map to the traveler',
              body: ['For each finished lot, look up which chamber ran each multi-chamber step (the traveler has it), then group yield by chamber. In this lab that table is the Chambers tab. Careful: lots that ran chamber A at one step often ran the same path at the next steps too, so several chambers can look bad together. FDC and SPC tell you which one actually moved.'],
              note: 'Run the lab\'s own check: inject etchSeason and run about two simulated days. ETCH-03A\'s lots fall far below ETCH-03B\'s, which stay near 99%; the pooled number only shows a smaller drop with no name on it. The chamber\'s next scheduled PM clears the fault, as a real clean would.',
            },
            {
              tag: 'CONCEPT', head: 'Why the good twin matters',
              go: {"label": "Run it: same fault, one chamber", "fault": "etchSeason", "tab": "chambers", "speed": 7},
              body: ['The healthy chamber is a built-in control: same recipe, same period, same lots. When one twin is 2% worse, the difference cannot be the recipe or the material — it is the chamber. That is the cleanest experiment a fab ever gets, and it happens by accident every day.'],
            },
            {
              tag: 'WHY', head: 'Matching is maintenance, not luck',
              body: ['Fabs qualify chambers against each other after every maintenance event: run the same test wafer, compare, adjust hardware until they match. A chamber that will not match is taken out of service — because every lot it runs is a lot you cannot compare.'],
            },
          ],
        },
      ],
    },

    {
      no: '05', title: 'Putting it together', blurb: 'From a bad number to a machine name, the way engineers do it.',
      lessons: [
        {
          id: 'find-the-fault', title: 'Find the fault from the data', figure: 'chart',
          job: { role: 'Yield engineer, with process and equipment engineers', does: 'Leads the investigation when yield drops — which parameter, which step, which tool, since when — then hands the fix to the tool owner.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Work backwards, one system at a time',
              body: ['A yield drop lands on your desk. The method is always the same: <b>which parameter</b> moved, <b>which step</b> owns that parameter, <b>which tool or chamber</b> ran the affected lots, and <b>since when</b>. Four questions, in that order.'],
            },
            {
              tag: 'DATA', head: 'Pick the telling parameter',
              body: ['Yield alone is a symptom. Split the fails by bin: if it is "too slow", suspect gate length or oxide; if it is "leaky", suspect oxide or contact; if it is "defect", go to the map. The bin mix narrows the search before you look at a single chart.'],
            },
            {
              tag: 'CONCEPT', head: 'Use the split, not the average',
              body: ['Group that parameter by tool, by chamber, by time. Often the answer is a step function — everything before Tuesday was fine. A step change is a hardware event (a PM, a part swap, a new chamber); a ramp is wear; a scatter is a random defect mechanism.'],
            },
            {
              tag: 'CONCEPT', head: 'Confirm with a second, independent signal',
              body: ['Never close on one chart. Here: FDC says one etch chamber\'s RF trace left its band, SPC says the final CD walked, the map says the effect is radial (edge-heavy), and the traveler says the affected lots all came from one chamber. Four independent sources, one story.'],
              note: 'If your sources disagree, you have not found the cause yet — you have found a coincidence.',
            },
            {
              tag: 'TRY', head: 'Do it yourself',
              go: {"label": "Open the app and inject something blind", "hint": "Fault dropdown, any fault. Work the four questions before you read what you picked.", "fault": "etchSeason", "speed": 7, "tab": "chambers", "floor": true, "sel": "ETCH-03A"},
              body: ['In fab-sim, do not look at the fault dropdown. Inject a fault, then work the four questions: press the fault only when you are ready to check yourself. That loop — symptom, split, confirm — is the actual job.', 'Want it guided? <a href="sim/index.html?incident">Solve an incident</a> walks you through the same questions on three real cases, one tab at a time.'],
            },
          ],
        },
        {
          id: 'why-both', title: 'Why a fab needs both FDC and SPC', figure: 'chart',
          job: { role: 'Process control engineer', does: 'Decides what each data system watches and how tightly, so the fab catches problems early without drowning in alarms.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Cause versus effect, hours apart',
              body: ['Oxidation takes 55 minutes; the first measurement that reveals a problem happens within the same lot, but the effect on <b>yield</b> only appears at sort, after every other step has run — about five hours later in this lab, weeks later in a real fab. Data systems buy you that time back — or fail to.'],
            },
            {
              tag: 'DATA', head: 'The furnace case, in numbers',
              body: ['Furnace thermocouple drifts: oxide grows, threshold voltage rises, and yield falls hard — there is no controller on this step to absorb it. <b>FDC</b> sees the soak temperature leave its envelope while the first lot is still inside. <b>SPC</b> sees the thickness when the lot is measured. Sort sees the yield only at the end, after seven more process steps.'],
            },
            {
              tag: 'CONCEPT', head: 'Each system has a different failure mode',
              body: ['FDC without SPC: you fix causes that turn out not to matter, and you argue about alarms. SPC without FDC: you find out late, from expensive product, and your chart only covers the 3 wafers you measured. Together, one warns and the other confirms.'],
            },
            {
              tag: 'WHY', head: 'And a controller changes the argument',
              body: ['The furnace has no controller, but most steps do. Put the same kind of drift on a step with R2R (litho, etch, polish) and the output looks harmless — until the correction runs out of range. So a mature fab watches <b>three</b> things: the trace, the measurement, and the correction the controller had to apply. The third is the earliest warning of all.'],
            },
            {
              tag: 'TRY', head: 'Run the experiment',
              go: {"label": "Run it: furnace drift, read all four tabs", "fault": "furnaceDrift", "speed": 7, "tab": "chambers"},
              body: ['In fab-sim: inject furnaceDrift, then read FDC (instant alarm), SPC (thickness chart), Chambers (no split — one furnace), and Yield (collapses). Now inject etchSeason instead and watch which of the four reacts differently.'],
              demo: 'r2r',
            },
          ],
        },
      ],
    },
    {
      no: '06', title: 'Test & product engineering', blurb: 'The job after the fab: prove the part works, then prove it every time, cheaply.',
      lessons: [
        {
          id: 'test-phases', title: 'Six phases, six different jobs', figure: 'phases',
          job: { role: 'Product development and test engineers', does: 'Product development engineers work in bring-up and characterisation; test engineers own the production test program and floor through high-volume manufacturing.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'A product has a life, not a step',
              body: ['Everything before this chapter happens to one lot at a time. A <b>product</b> is different: it is designed once, brought to life once, characterised once, then manufactured millions of times. Test engineers work across that whole arc, which is why two job adverts with the same words can be completely different jobs.'],
            },
            {
              tag: 'CONCEPT', head: 'The six phases, and the job title in each',
              body: ['<b>Design</b>: design, verification and DFT engineers. <b>Bring-up</b>: post-silicon validation and product development engineers. <b>Characterise</b>: product development and product engineers. <b>Production test</b>: test program and test hardware engineers. <b>Ramp and volume</b>: test, product and yield engineers. <b>Returns</b>: failure analysis, quality and reliability engineers.'],
              note: 'Titles change between companies; read the duties, not the title. At CPU and GPU makers, the entry role in bring-up and characterisation is often titled <b>Product Development Engineer</b>. A memory maker may split similar work between <b>Test Program Development</b> or <b>Test Solution</b> engineers, who write the programs, and <b>Test Engineers</b>, who run production test.',
            },
            {
              tag: 'DATA', head: 'What actually changes between them',
              body: ['Bring-up answers <b>“does this design work at all, and under what conditions?”</b> — a handful of parts, thousands of measurements, no labels yet. Production test answers <b>“does this part work, in a few seconds, for years in the field?”</b> — millions of parts, one verdict each, and a cost target per second.'],
            },
            {
              tag: 'WHY', head: 'Why the AI skills transfer, and why they do not transfer for free',
              body: ['Python, statistics and pattern recognition are the same. But bring-up data is <b>small, hand-labelled and non-stationary</b> (yesterday\'s part is a different design), while production data is <b>huge, unlabelled and drifting</b> (every part is nominally identical, and that is the trap). A model that shines on one is usually naive on the other.'],
            },
            {
              figure: 'roles',
              tag: 'CONCEPT', head: 'The whole map: who else works on the chip',
              body: ['Test is one corner of a big building. Design engineers write the chip; the wafer fab\'s process, equipment and integration engineers make it; assembly engineers package it; quality and reliability engineers prove it lasts; and yield, data, industrial and automation engineers work across all of it. Tap any role in the map for what it does and the lesson that covers it.'],
            },
          ],
        },
        {
          id: 'ate-basics', title: 'The tester: force, measure, compare', figure: 'build3d',
          job: { role: 'Test hardware and test program engineers', does: 'Hardware engineers design the probe cards and load boards that carry every channel to the chip; program engineers decide what each channel drives, measures and expects.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'ATE: an instrument rack that runs a program',
              body: ['Automatic test equipment (<b>ATE</b>) is a mainframe, a <b>test head</b> full of instrument cards, and software that runs the test program. The test head docks onto a <b>prober</b> for wafers or a <b>handler</b> for packages. Between the tester and the chip sits the one part made for each product: a <b>probe card</b> for wafers, a <b>load board</b> with a socket for packages. The chip being tested is the <b>DUT</b>, the device under test.'],
            },
            {
              tag: 'CONCEPT', head: 'One channel per pin',
              body: ['Every signal pin gets its own channel: a <b>driver</b> that puts a high or low voltage (VIH, VIL) on the pin at a set time, a <b>comparator</b> that checks whether the pin is above VOH or below VOL at a set time (the <b>strobe</b>), and a <b>PMU</b> (precision measurement unit) for DC measurements. Relays connect one at a time. Power pins get a <b>device power supply</b> (DPS) that forces VDD and measures the supply current.'],
            },
            {
              tag: 'DATA', head: 'Every DC measurement is force one thing, measure the other',
              body: ['Force a current and measure the voltage (continuity, output levels), or force a voltage and measure the current (leakage, supply current). Each has a <b>clamp</b>, a limit on what the instrument will push, so a shorted pin cannot damage the part or the tester. Small currents need time to settle before they are read, and that waiting is a large share of test time.'],
            },
            {
              tag: 'CONCEPT', head: 'Patterns are the tester\'s sheet music',
              body: ['Functional tests are <b>vectors</b>: one row per clock cycle, one character per pin. <b>1</b>/<b>0</b> drive high or low, <b>H</b>/<b>L</b> expect high or low, <b>X</b> means do not care. A <b>timing set</b> says when in the cycle each edge is driven and when the comparator strobes; a <b>level set</b> says which voltages. A test is a pattern, plus timing, plus levels, plus limits.'],
              note: 'Scan and memory tests are the same idea at scale: millions of vectors, written by ATPG software or by the tester\'s algorithmic pattern generator.',
            },
            {
              tag: 'WHY', head: 'Why a data person needs to know this',
              body: ['STDF records what the tester did. A parametric test writes a PTR with the measured value, its units and its limits; a functional test writes an FTR with pass or fail and, when it fails, the failing cycle and pins. Knowing what was forced and what was measured is how you read those numbers correctly, and how you spot a tester problem pretending to be a yield problem.'],
            },
          ],
        },
        {
          id: 'test-types', title: 'Four kinds of test, cheapest first', figure: 'build3d',
          job: { role: 'Test program engineers', does: 'Choose which tests the program runs, in what order and under what conditions, so it catches defects at the lowest test time.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Continuity: is the needle on the pad?',
              body: ['Every pin has <b>ESD protection diodes</b> to the supply rails. With the supplies held at 0 V, the PMU pulls about 100 µA out of the pin. The current can only come up from ground through the diode, so a good contact reads about one diode drop below ground, near −0.6 V. An <b>open</b> (no contact) runs to the clamp; a <b>short</b> reads near 0 V. It takes milliseconds and always runs first.'],
              note: 'The same test is often repeated through the diode to VDD by forcing current into the pin instead.',
            },
            {
              tag: 'DATA', head: 'DC parametric: leakage and supply current',
              body: ['Force a pin high or low and measure the current leaking in (<b>IIH</b>, <b>IIL</b>), typically limited to around a microamp for a CMOS input. Check the output levels <b>VOH</b>/<b>VOL</b> while a load pulls current. On the supply, measure <b>IDDQ</b>, the current with the chip sitting still: a defect that bridges two nodes makes it jump. On the newest processes normal leakage is so large that IDDQ catches less, so it is used with care.'],
            },
            {
              tag: 'CONCEPT', head: 'Functional: does it do the job?',
              body: ['Apply patterns (scan, memory or functional) and compare every output at the strobe. One wrong bit fails the test, and the tester logs which cycle and which pin, which is where diagnosis starts. Functional tests catch most of the defects, and they take most of the test time.'],
            },
            {
              tag: 'CONCEPT', head: 'AC: is it fast enough?',
              body: ['Timing tests check propagation delay, setup and hold times, and the maximum frequency. In characterisation the tester <b>searches</b>: it moves an edge or the strobe in small steps until the result flips, which measures the real number. In production it checks once at the spec timing (<b>go/no-go</b>), because one check is much faster than a search.'],
            },
            {
              tag: 'WHY', head: 'Why that order',
              body: ['Continuity first, because a bad contact makes every later test fail for the wrong reason. DC tests next: they are quick, they find gross defects, and they stop a shorted part before it draws large currents. Functional and AC tests come last because they are the slowest. The lab\'s own program follows the same logic: continuity → Vt → Ioff → Idsat → scan.'],
            },
          ],
        },
        {
          id: 'limits-bins', title: 'Limits, guardbands and bins', figure: 'limits',
          job: { role: 'Test and product engineers', does: 'Set and defend the test limits, own the bin definitions, and decide what gets retested, so that both yield and outgoing quality are protected.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'The spec limit is the promise; the test limit is the check',
              body: ['The <b>spec limit</b> in the datasheet is what the customer is promised, across voltage, temperature and the part\'s lifetime. The <b>test limit</b> is set tighter. The gap is the <b>guardband</b>, and it exists because the measurement has error, the test runs at one temperature, and parts drift as they age.'],
            },
            {
              tag: 'DATA', head: 'The guardband costs yield, and noise sets its width',
              body: ['Every part between the test limit and the spec limit was probably good, and it was rejected anyway. How wide the guardband must be depends on how repeatable the measurement is. A <b>gauge R&R</b> study measures the same parts many times on several testers; <b>correlation units</b> (known parts) check that testers agree. Halve the measurement noise and the guardband can shrink, and the yield comes back.'],
            },
            {
              tag: 'CONCEPT', head: 'Soft bins say why; hard bins say where it goes',
              body: ['Every failing test maps to a <b>soft bin</b> that names the reason: continuity, leakage, IDDQ, a scan failure. A program can have dozens or hundreds. Soft bins roll up into a few <b>hard bins</b>, the physical categories the prober or handler sorts into: pass, fail, and sometimes speed grades. STDF stores both for every part.'],
            },
            {
              tag: 'CONCEPT', head: 'Stop on fail, continue on fail, and retest',
              body: ['In production the program usually <b>stops at the first fail</b>: the part is already rejected, so further tests only cost time. In characterisation it <b>continues on fail</b>, to collect every measurement. Some fails, mostly contact problems, are <b>retested</b> to recover good parts, but the rules are strict: retesting until a part passes would hide real failures.'],
            },
            {
              tag: 'WHY', head: 'Where the data skills come in',
              body: ['Limits are statistics. Engineers track each test\'s <b>Cpk</b> against its limits, the <b>fail Pareto</b> by soft bin, and parameters drifting toward a limit before the yield moves. Spotting that a tester, not the product, caused a shift, by comparing testers, sites and probe cards, is daily work in production test.'],
            },
          ],
        },
        {
          id: 'test-program', title: 'A test program is a program', figure: 'tester',
          job: { role: 'Test engineer', does: 'Writes and debugs the test program, orders the tests, and cuts test time without letting bad parts through.' },
          steps: [
            {
              figure: 'build3d',
              tag: 'CONCEPT', head: 'A probe card touches 5 dies at once',
              body: ['At wafer sort the wafer sits on a stage under a <b>probe card</b>: one set of needles per die, so a <b>site</b> tests one die at a time and five sites test five dies in parallel. A 188-die wafer is 38 touchdowns at best, not 188; the 3D scene shows why it really takes 44. Everything about test cost is really about that number.'],
              note: 'Five sites is the lab\'s number. Logic probe cards typically test a few to a few dozen dies per touchdown; memory probe cards can contact hundreds at once, because memory tests are long.',
            },
            {
              tag: 'CONCEPT', head: 'The program is an ordered list of tests',
              body: ['Each entry: a condition (voltage, temperature, timing), a measurement, a <b>limit</b>, and the <b>bin</b> a failure assigns. In the lab: continuity → Vt → Ioff → Idsat → scan/functional. Order matters: cheap tests first, because a die that fails continuity never needs the expensive one.'],
              note: 'A bin is not a number, it is a disposal decision. In the lab: bin 1 ships, bins 2–4 are parametric fails, bin 5 is a functional kill, bin 6 is open/short. An open/short fail is often the probe contact rather than the die, which is why those dies are usually re-probed before they are scrapped.'
            },
            {
              tag: 'DATA', head: 'The arithmetic of test time',
              body: ['In the simulator: 188 dies per wafer, 5 sites, and a program of 3.2 + 6.5 + 8.0 + 5.5 + 14.0 = 37.2 ms per die. That is 188 × 37.2 ÷ 5 ≈ <b>1.4 s of touch time per wafer</b>, plus handling. Cut one test by 2 ms and you save 75 ms a wafer — which at a million wafers is 21 hours of tester time.'],
              note: 'The lab\'s times are deliberately short. Real programs run far longer per die, and memory sort adds data-retention tests with long pauses, so whole-wafer sort is measured in minutes to hours. The arithmetic — time per die × dies ÷ sites — is the same.',
            },
            {
              tag: 'TRY', head: 'Read the program, then move the slider',
              go: {"label": "Open the test floor", "tab": "test", "speed": 7},
              body: ['The new <b>Test floor</b> tab runs that program on a sorted wafer: per-test pass/fail, the bin of every die, and the time it took. Then switch on adaptive test and watch what happens to test time — and to the parts you let through.'],
            },
          ],
        },
        {
          id: 'first-silicon', title: 'First silicon: the job is to find the bug', figure: 'shmoo',
          job: { role: 'Product and validation engineers', does: 'Bring up first silicon on the bench and the tester, sweep shmoo plots, and set the guardbands production will use.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Nothing is known yet, so nothing can be assumed',
              body: ['On first silicon there is no known-good part to compare against. The tester is running patterns that were written from a simulation, on a design that has never been manufactured. So bring-up is not measurement — it is <b>search</b>: does it power up, does the scan chain shift, does it fail at all corners or one?'],
            },
            {
              tag: 'DATA', head: 'The shmoo plot is the instrument',
              body: ['Sweep two conditions and colour the pass/fail grid: voltage down one axis, frequency up the other. The shape of the boundary is the answer. A clean diagonal edge means the part is working as designed and running out of timing margin. A hole in the middle or a ragged edge means a real defect — and its shape usually names the circuit.'],
            },
            {
              tag: 'CONCEPT', head: 'Characterisation writes the guardband',
              body: ['Production needs one number per die, not a map. So characterisation turns the boundary into limits with margin: the shipping window in the figure is deliberately inside the pass region, because parts drift with temperature, age and supplier. That margin is a decision, and it costs yield — which is why it gets argued over.'],
            },
            {
              tag: 'CONCEPT', head: 'Bench gear is part of the job',
              body: ['This is where the oscilloscope, logic analyser and voltmeter in a test-engineering job advert come from: when a scan pattern fails on silicon but passes in simulation, you probe the board, not the database. Python is used to automate the sweeps and parse the logs — not to replace the probe.'],
            },
          ],
        },
        {
          id: 'test-data', title: 'Every die is a row', figure: 'wafer',
          job: { role: 'Yield data and analytics engineer', does: 'Parses STDF from the testers, joins it to fab history, and builds the tables and dashboards everyone else reads.' },
          steps: [
            {
              figure: 'build3d',
              tag: 'CONCEPT', head: 'Sort output is a table, not a picture',
              body: ['The tester writes <b>STDF</b> (Standard Test Data Format), a binary log of records: lot and wafer headers, one result record per test per die, and one part record per die with its bins and x/y coordinates. Flatten it and you get one row per die, one column per test. A wafer is ~188 rows; a lot is ~4,700; a year of one product is millions of rows and billions of measurements. The wafer map is just that table, reshaped.'],
            },
            {
              tag: 'DATA', head: 'The join is what makes it valuable',
              body: ['Each die row carries its lot and wafer ID (from the STDF headers), and the lot carries its <b>traveler</b> — every tool and chamber that touched it. Join test data to process history and you can ask the only question that pays: which machine made the failing dies? That join is why the fab spends so much effort on ID tracking.'],
            },
            {
              tag: 'CONCEPT', head: 'Attribute data and variable data are different problems',
              body: ['<b>Attribute</b>: pass/fail, a bin. <b>Variable</b>: the measured value, continuous. Bins are easy to count and hide everything; parametrics are noisy but carry the trend. Most beginner mistakes come from modelling bins and then wondering why the model cannot say <i>why</i>.'],
            },
            {
              tag: 'TRY', head: 'Look at the same wafer three ways',
              go: {"label": "Open it: bins, then score", "tab": "test", "speed": 7, "amode": "score", "fault": "padScratch"},
              body: ['In the test floor, switch the map between <b>bins</b>, <b>score</b> (distance from the healthy centre) and <b>skipped</b> (what adaptive test let go). Same 188 dies, three completely different pictures — and only the third one is about money.'],
            },
          ],
        },
        {
          id: 'logic-test', title: 'CPU and GPU test: scan, harvest, bin', figure: 'build3d',
          job: { role: 'Product and test engineers (logic)', does: 'Own the scan and at-speed pattern sets, the speed and Vmin searches, and the rules that decide which cores are fused off and which model a die becomes.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Scan turns the chip into shift registers',
              body: ['A processor has billions of transistors behind a few thousand pins, so you cannot test the logic from the outside. <b>Design-for-test (DFT)</b> links the flip-flops into <b>scan chains</b>. In test mode the tester shifts a pattern into every flop, fires one functional clock to <b>capture</b> what the logic computes, then shifts the result out and compares every bit with the expected value.'],
            },
            {
              tag: 'DATA', head: 'Patterns are generated, and graded by coverage',
              body: ['ATPG software writes the patterns against <b>fault models</b>: <b>stuck-at</b> (a node fixed at 0 or 1) and <b>transition</b> faults (a node too slow, caught by an at-speed launch and capture). A pattern set is graded by <b>fault coverage</b>, usually aimed at 99% or more for stuck-at. On-chip compression lets thousands of patterns fit in a test time the business will pay for.'],
              note: 'Coverage below 100% is a known gap: those faults can escape to customers. That is one reason logic parts also get system-level test, running real software.',
            },
            {
              tag: 'CONCEPT', head: 'A failing bit points at a place',
              body: ['Each mismatch is a chain and a flop position. <b>Scan diagnosis</b> traces back through the logic that feeds that flop and lists the places a defect could be, so failure analysis knows where to cut. The caches on the same die are memory: they run <b>memory BIST</b> on chip and are repaired with spare rows and columns, the same idea as DRAM repair.'],
            },
            {
              tag: 'CONCEPT', head: 'Harvest the die, then bin it by speed',
              body: ['A die with one bad core is not scrap: fuses switch the core off and the die is sold as a model with fewer cores, often with a good core switched off too so the count matches a standard model. Then an <b>Fmax</b> or <b>Vmin</b> search finds how fast each enabled core runs; the slowest one, plus power, decides which speed model the die becomes.'],
              note: 'Sort measures speed and power; final test on the packaged part confirms the bin. One die design, harvested and binned, becomes a whole product family.',
            },
            {
              tag: 'WHY', head: 'Memory test versus logic test',
              body: ['Memory test writes and reads a regular array, and repairs it with spares. Logic test depends on DFT built in by the designers, on ATPG patterns and their coverage, and on speed and voltage searches; its "repair" is fusing off a core and selling a cheaper model. Job adverts mixing scan, ATPG, shmoo and binning are logic test jobs.'],
            },
          ],
        },
        {
          id: 'dft', title: 'Design for test: built in, not bolted on', figure: 'build3d',
          job: { role: 'DFT engineers and product development engineers', does: 'DFT engineers build scan, compression, JTAG and BIST into the design; product development engineers bring those features up on first silicon and turn them into production patterns.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Testability has to be designed in',
              body: ['A test needs two things: a way to set a node to a value (<b>controllability</b>) and a way to see what it did (<b>observability</b>). Deep inside a chip, neither comes for free. <b>Design for test</b> (DFT) adds hardware whose only job is testing: scan chains, a JTAG port, boundary scan, compression, and self-test engines. It costs area and design time, so how much to add is a design decision.'],
            },
            {
              tag: 'CONCEPT', head: 'JTAG: a four-wire door into every chip',
              body: ['The <b>IEEE 1149.1</b> standard (JTAG) gives chips the same small port: <b>TCK</b> (clock), <b>TMS</b> (mode select), <b>TDI</b> (data in) and <b>TDO</b> (data out). A small state machine, the <b>TAP controller</b>, first takes an instruction, then connects the chosen register between TDI and TDO. <b>Boundary scan</b> puts a cell beside every I/O pin, so the pins and the solder joints on a board can be tested without probes.'],
              note: 'Later standards build on the same port: IEEE 1500 wraps the cores inside a large chip, and IEEE 1687 (IJTAG) reaches on-chip instruments such as sensors and BIST engines.',
            },
            {
              tag: 'DATA', head: 'Compression: the same coverage, a fraction of the data',
              body: ['Long scan chains are slow to shift and need huge tester memory. With <b>scan compression</b>, a few tester pins feed an on-chip <b>decompressor</b> that drives hundreds of short internal chains, and a <b>compactor</b> folds the outputs back onto a few pins. Test data and time drop by ten to a hundred times or more. The catch is unknown (<b>X</b>) values: one X can spoil a compacted output, so they have to be masked.'],
            },
            {
              tag: 'CONCEPT', head: 'BIST: the chip tests itself',
              body: ['<b>Memory BIST</b> puts a small controller beside the embedded memories. It runs march algorithms on every address at full speed and reports pass, fail and the failing addresses for repair. <b>Logic BIST</b> uses an <b>LFSR</b> to make pseudo-random patterns and a <b>MISR</b> to fold the answers into one signature to compare. Neither needs tester patterns, so both can also run every time the chip powers up, in a car for example.'],
            },
            {
              tag: 'WHY', head: 'On the test floor, the tester mostly talks to DFT',
              body: ['A production flow loads JTAG instructions to set up test modes, runs compressed scan, starts the BIST engines and reads their results. So the first test is a <b>chain test</b>: shift a known pattern straight through every chain, without a capture. If that fails, the DFT logic itself is broken, and no other scan result on that die can be trusted.'],
            },
          ],
        },
        {
          id: 'memory-test', title: 'Memory sort: test every cell, then repair', figure: 'build3d',
          job: { role: 'Memory test engineer', does: 'Owns the march patterns and retention tests, the repair analysis, and the trend of spare rows and columns used per die.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'A memory die is billions of identical cells',
              body: ['Logic test asks <i>does the circuit work?</i> Memory test asks <i>does every cell store and return its bit?</i> The tester\'s algorithmic pattern generator writes and reads the whole array in set orders — <b>march patterns</b> that sweep addresses up and then down — to catch cells stuck at 0 or 1, cells that will not switch, neighbours that disturb each other, and address-decoder faults.'],
            },
            {
              tag: 'DATA', head: 'DRAM leaks, so the test waits',
              body: ['A DRAM cell is a tiny capacitor that loses its charge, so the chip refreshes every row on a fixed schedule — every 64 ms at normal temperature under the JEDEC standards. A <b>retention test</b> writes data, pauses, and reads it back, often hot, to find weak cells that would lose their bit before the next refresh. The pauses are why memory sort is slow and why its probe cards test so many dies at once.'],
            },
            {
              tag: 'CONCEPT', head: 'Fail, map, repair, retest',
              body: ['The tester records every failing address as a <b>fail bitmap</b>. Each die is built with spare rows and columns, so <b>repair analysis</b> works out which spares cover the failing lines, and fuses (laser fuses or electrical antifuses) reroute those addresses. The die is then retested. A die with more failing lines than spares is scrapped.'],
              note: 'So memory yield is the share of dies that can be repaired, not the share that are perfect. Engineers track yield before and after repair separately.',
            },
            {
              tag: 'WHY', head: 'The bitmap is the memory wafer map',
              body: ['Bitmap shapes point at causes, like wafer-map shapes do: a single bit is usually a defect in one cell, a whole failing row points at a wordline, a whole column at a bitline or sense amplifier, a block at a larger defect. And because repair hides defects from the final yield number, a rise in <b>spare usage</b> is the early warning — the memory version of watching the controller\'s correction.'],
              note: 'The lab\'s engine models a logic-style die, so repair is shown in the 3D scene but not simulated in the data.',
            },
          ],
        },
        {
          id: 'assembly-test', title: 'Assembly and final test', figure: 'build3d',
          job: { role: 'Assembly and test (AT) engineers', does: 'Process engineers own the grind, saw, attach, bond and mold steps; test engineers own the handler, sockets and final-test program, and chase every part lost between sort and final test.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'A good die is not a product yet',
              body: ['Sort says which dies work. <b>Assembly</b> turns them into parts you can solder: back-grind the wafer thin, dice it on tape, pick the passing dies by the wafer map, attach each to a leadframe or substrate, connect it with wire bonds or flip-chip bumps, and seal it in mold compound. Then the part is <b>tested again</b>.'],
            },
            {
              tag: 'DATA', head: 'The wafer map is the hand-off',
              body: ['Assembly does not re-test dies: the pick-and-place reads the sort map and picks only the passing bins. Each part keeps a link back to its lot, wafer and x, y, often through an ID fused into the die. When a part fails later, that link is how engineers find its sort data, its chambers and its neighbours on the wafer.'],
              note: 'In this lab the hand-off is the STDF part record from sort: x, y and bin for every die.',
            },
            {
              tag: 'CONCEPT', head: 'Final test catches what sort could not',
              body: ['A handler places each package in a socket on the load board and the tester runs the final program, usually at temperature. It finds damage from assembly (a cracked die, an open or shorted bond) and sorts good parts into <b>speed or power bins</b>. Memory and high-reliability parts may also get <b>burn-in</b> to shake out early failures.'],
            },
            {
              tag: 'WHY', head: 'Why sort works so hard to be right',
              body: ['Every die that fails only at final test has already been paid for: grinding, dicing, bonding, the package. So the economics push tests to the cheapest point that can catch the fault. The gap between sort yield and final-test yield is watched closely; a sudden rise points at either assembly or a test that is missing at sort.'],
              note: 'That is the "known good die" problem: for chips stacked in one package, a single bad die scraps the whole stack, so sort has to be nearly perfect.',
            },
          ],
        },
        {
          id: 'slt', title: 'System-level test: boot it and see', figure: 'escapes',
          job: { role: 'Product development and test engineers', does: 'Build and run system-level test: the boards, the test content, and the analysis that moves what it catches into cheaper earlier tests.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Some defects only show up running real software',
              body: ['Scan and ATPG target modelled faults, one node at a time. Some failures are not like that: marginal timing on one path, noise on the power supply when many blocks switch at once, interactions with memory or firmware. <b>System-level test</b> (SLT) puts the packaged part on a board like the real product, boots it, and runs real workloads. A part that passes every structural test can still fail here.'],
            },
            {
              tag: 'DATA', head: 'Escapes are counted in parts per million',
              body: ['An <b>escape</b> is a bad part that passed every test and reached a customer. Outgoing quality is measured in <b>DPPM</b>, defective parts per million. Each test stage removes some of what the stage before it missed, so the escapes shrink at every step. Consumer products accept more than cars do; automotive customers push towards single-digit DPPM or lower.'],
              note: 'The numbers in the figure are illustrative. Real figures depend on the product, the process and the customer, and companies guard them closely.',
            },
            {
              tag: 'CONCEPT', head: 'The price: minutes, not seconds',
              body: ['Sort and final test take seconds per part. SLT can take minutes, so it runs on racks with hundreds of sockets in parallel, and it still costs much more per part. That is why teams work to <b>shift left</b>: once SLT catches a new kind of failure, engineers look for a cheaper test at sort or final test (a new pattern, a tighter limit) that catches the same parts earlier.'],
            },
            {
              tag: 'WHY', head: 'Shift-left is a data problem',
              body: ['Each SLT failure can be traced back through its unit ID to its sort and final-test measurements. The question is: which earlier measurements, alone or together, would have flagged this part? That is a classic model on test data, with a very unbalanced dataset (few fails, millions of passes), and the cost of a missed fail is much higher than the cost of a false alarm.'],
            },
          ],
        },
        {
          id: 'reliability', title: 'Reliability: will it still work in ten years?', figure: 'bathtub',
          job: { role: 'Reliability and quality engineers', does: 'Plan and run burn-in and qualification stress tests, model failure rates over time, and decide whether a product is ready to ship.' },
          steps: [
            {
              tag: 'CONCEPT', head: 'Passing today is not the same as lasting',
              body: ['A part with a latent defect, a thin spot in an oxide or a weak contact, can pass every test and fail weeks later. Plotted over time, failure rates make a <b>bathtub curve</b>: many <b>early failures</b> from weak parts, then a long, low, flat <b>useful life</b>, then <b>wear-out</b> as mechanisms such as electromigration (metal atoms pushed along wires), oxide breakdown (TDDB) and transistor drift (BTI) build up.'],
            },
            {
              tag: 'CONCEPT', head: 'Burn-in: age the weak parts on purpose',
              body: ['<b>Burn-in</b> runs parts hot, at raised voltage, for hours, to push the weak ones through their early failures in the factory instead of at the customer. The parts are tested afterwards, and some systems test during burn-in. It is expensive (ovens, boards, hours of time), so as a process matures it is often reduced, sampled, or replaced by short voltage-stress screens at test.'],
              note: 'Memory makers use burn-in heavily, which is why it appears in their test job adverts.',
            },
            {
              tag: 'DATA', head: 'Acceleration: hours that stand in for years',
              body: ['Most failure mechanisms speed up with temperature, following the <b>Arrhenius</b> relation: acceleration = exp[(Ea/k)·(1/T<sub>use</sub> − 1/T<sub>stress</sub>)], with temperatures in kelvin. With an activation energy Ea of 0.7 eV, running at 125 °C instead of 55 °C speeds failures up about 78 times. So 1,000 hours of stress stands in for about 78,000 hours, roughly nine years, in use.'],
              note: 'Ea differs for each failure mechanism, and voltage adds its own acceleration, so real reliability models combine several factors.',
            },
            {
              tag: 'CONCEPT', head: 'Qualification: prove it before it ships',
              body: ['Before release, a product is <b>qualified</b> with stress tests defined by JEDEC standards, or by AEC-Q100 for cars. They include high-temperature operating life (<b>HTOL</b>, typically 1,000 hours at 125 °C), temperature cycling, humidity, and ESD and latch-up tests. A common HTOL plan is 77 parts from each of 3 lots, with zero failures allowed.'],
            },
            {
              tag: 'WHY', head: 'Reliability data is survival data',
              body: ['Reliability engineers work with failures over time, where most parts have not failed yet when the test stops (<b>censored data</b>). They fit <b>Weibull</b> distributions and report a <b>FIT</b> rate, failures per billion device-hours. It is a different kind of statistics from yield, and one where data skills are valued and scarce.'],
            },
          ],
        },
        {
          id: 'ai-in-test', title: 'Where AI helps, and where it lies', figure: 'chart',
          job: { role: 'Data scientist in test or yield', does: 'Builds wafer-map classifiers, anomaly detection and adaptive-test models, and has to show the test team they do not let escapes through.' },
          steps: [
            {
              tag: 'DATA', head: 'Four things ML genuinely does here',
              body: ['<b>1.</b> Wafer-map pattern recognition: classify the shape (edge ring, centre blob, scratch, random) in milliseconds instead of an engineer\'s afternoon. <b>2.</b> Anomaly detection on parametrics: flag a die or a lot that is inside limits but unlike its neighbours. <b>3.</b> Fail-signature clustering: group dies that fail the same way, so one root cause covers 400 parts. <b>4.</b> Adaptive test: predict which tests a die can safely skip.'],
            },
            {
              tag: 'CONCEPT', head: 'Prediction is cheap; a decision is not',
              body: ['A model that outputs a risk score is harmless. A model that <b>skips a test</b>, or gates a shipment, is a manufacturing decision with an escape cost attached. That is why the job adverts keep repeating “evaluate”, “validate”, “responsible use” and “engineering judgement” — the hard part is not the model, it is the threshold and who signs for it.'],
            },
            {
              tag: 'WHY', head: 'The four ways these models lie',
              body: ['<b>Drift</b>: the fab changes, the model does not — train on January, run in June, and it silently misses a new mechanism. <b>Skew</b>: trained on shipped (passing) parts, so it has never seen a real fail. <b>Data leakage</b>: the feature quietly encodes the answer, e.g. the tool ID of the chamber that happens to be broken this month. <b>Threshold</b>: tuned on last quarter\'s data, never re-checked against escapes.'],
              note: 'The honest test of a test-engineering model is not accuracy — it is <b>escapes, counted as DPPM (defective parts per million), at a fixed test-time budget</b>, measured on parts it has never seen.'
            },
            {
              tag: 'TRY', head: 'Turn it on and count the escapes',
              go: {"label": "Run it: adaptive test on", "tab": "test", "speed": 7, "atest": 1, "thr": 2.6,
                "hint": "Watch test time fall, then watch escapes appear. Move the threshold until both are acceptable — that trade-off is the job."},
              body: ['In the test floor, adaptive test skips the remaining tests for dies whose running score is below the threshold. Lower the threshold and you test more (costlier, safer); raise it and you ship parts you never measured. Every setting is a position on that curve — there is no free one.'],
            },
          ],
        },
      ],
    },
  ];

  // flatten for routing and progress
  const LESSONS = [];
  COURSE.forEach(ch => ch.lessons.forEach((l, i) => { l.chapter = ch; l.indexInChapter = i; LESSONS.push(l); }));
  LESSONS.forEach((l, i) => { l.n = i + 1; });

  root.FABLAB = { COURSE, LESSONS };
})(typeof window !== 'undefined' ? window : globalThis);
