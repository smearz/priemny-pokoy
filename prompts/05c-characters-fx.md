# Промт: персонажи, болезни и инструменты

## Что я решил за вас

Поправьте, если не согласны.
1. **Этап идёт после стиля.** Назовите его `05c-characters-fx` и ставьте после `05b`. Он берёт токены, `defs.svg` и компоненты из `art-bible.md`. Если рисовать персонажей раньше, придётся перерисовывать их под систему.
2. **Каждый персонаж получает «карточку дизайна»:** силуэт, акцентный цвет, фирменный предмет, осанка, черта лица, выражения и холостая анимация. Индивидуальность строится на этих деталях. Лица и одежда общие, а различаются эти признаки.
3. **Кровь и раны стилизованы под плакат.** Это плоские формы, без реалистичной жести. Так лучше для тона тёплой сатиры и для читаемости.
4. **Рисунок не должен менять сложность.** Допуски и зоны попадания остаются прежними. Если новая раненая ткань стала заметнее или менее заметна, это меняет сложность. Такие случаи агент должен помечать.
5. **Черты пациентов в промте даны как затравка.** Модель вправе их улучшить, но должна оставить главную черту каждого. Их можно править в `data/characters.json`.

---

## Промт

````
# TASK: redraw characters, give them individual traits, and upgrade the visuals and animations of diseases, wounds and tools — "Приёмный покой" (visual and animation layer only)

## 0. ROLE
You are a character artist, an FX/animation artist and a front-end engineer in one person. The game (see game/) works, and its design system exists (docs/art-bible.md, assets/defs.svg, CSS tokens, components, styleguide.html). Characters look generic and similar to each other, diseases and wounds look flat or crude, tools are weak icons with little feedback. Your task is to raise all three to one coherent, characterful level inside the existing design system.
You change the visual and animation layer only. You never change game logic, scoring, balance, tolerances, hit geometry or data semantics.
All player-facing text stays Russian. Code identifiers and comments: English. Explanations to the author: Russian. Compose Russian text natively; do not translate from English.

## 1. ACCESS MODE (decide first, state it)
- LIVE: you can run the game in a browser and take screenshots and short frame sequences. You MUST review your own work through them (phase G).
- STATIC: you can only read and write code. Then prefer simple, systemic, geometric solutions; do not claim visual quality you could not see; write a screenshot checklist for the author; say this at the top of your answer.

## 2. INPUTS (read first)
docs/art-bible.md (palette roles, shape rules, shadow, outline, light direction top-left), assets/defs.svg, the component library, styleguide.html, data/patients.json, data/dialogue.json, data/tools.json, docs/voice-bible.md and docs/era-glossary.md if they exist. If art-bible.md does not exist, say so, derive the rules from the existing CSS, write a short art-bible.md first, and go on.
If reference images are attached to the chat, match their feel; list what you took from each.

## 3. HARD CONSTRAINTS
- VISUAL ONLY. Do not change: scoring, tolerances, timings of game logic, gesture logic, hit-test geometry, patient data semantics, dialogue content.
- Every target, hit zone, wound area and tool target keeps EXACTLY the same position, size and id. If art is redrawn, align it to the existing geometry, not the other way around. Verify by overlaying the hit zones (author mode) on screenshots before and after.
- DIFFICULTY NEUTRALITY: the new art must not make targets clearer or vaguer than they are now. Measure the contrast of each target vs its surroundings before and after (state the numbers). If the redraw changes it by more than a small margin, restore the old level or report it in the note instead of silently changing difficulty. No new highlight, arrow, glow or hint that was not there, and none removed.
- Runs from file://, no CDN, no external requests, no build step. Mouse only.
- Style: only palette variables via CSS classes or currentColor (no hardcoded hex inside assets), shared filters and patterns from defs.svg, one outline rule, one shading rule (a single darker shape or halftone, no gradients), hard offset shadow only. Calm work area: no texture or ornament under hit zones.
- Tone: warm satire. Wounds and blood are stylized flat shapes in the poster palette; no gore, no realistic viscera, no shock imagery. Seriousness lives in small details (a grimace, a clenched hand), not in graphic detail. Nobody is mocked for how they look: caricature the situation and habits, not bodies or illnesses.
- Safe motion: no flashing, no strobe, no sudden brightness jumps, no screen shake. Idle loops are slow (3–8 s), ease in/out. prefers-reduced-motion: all decorative animation off, functional feedback remains as static or very short state changes. Pause freezes everything (CSS animation-play-state, rAF loops, timers).
- PERFORMANCE BUDGET: 60 fps on an ordinary laptop. Max 6 concurrently animated elements outside the work area, max 12 animated elements inside it; prefer CSS transform/opacity animation; no per-frame DOM creation (pool and reuse particles: max 40 particles on screen); SVG filters never applied to the whole work area or animated; no blur filters on animated elements. Every animation, timer and listener is cleaned up in the screen's exit(). Replaying a patient 10 times must not grow the DOM or leave running animations.
- Keep data/*.json and data/*.js twins in sync. Do not break the test hooks (?test=1, PP_TEST); getStep() coordinates must stay valid.
- Regression: run tools/regression (matrix with fixed seeds) before and after; scores must be identical. If you cannot run it, say so and list the files you touched that could affect geometry.

## 4. PHASES (in order; do not skip)

### PHASE A — AUDIT (read-only; "before" screenshots to reports/ui/before-art/)
Inventory and rate, with numbers:
- CHARACTERS: every character asset (hero, Тамара Ильинична, Аркадий Борисович, Профессор, Инспектор, patients 1–8 and any extra): how many distinct silhouettes, how many share the same body/face base, expressions available, animation available, readability at portrait size and at table-view size.
- DISEASES AND WOUNDS: every wound/ailment visual: states available (untreated / cleaned / treated / complication), animation (none/static/loop), whether blood, burns, foreign bodies, tumor, infection focus, fracture, swelling, bruise are each recognizable at a glance in 1 second. List the ones that are not.
- TOOLS: tray icon, cursor sprite, in-use feedback, result feedback, states (idle, hover, active, cooldown, depleted/worn, disabled, wrong-zone) for each of the 14 tools: a matrix of what exists and what is missing.
- Top 8 problems ranked.

### PHASE B — BIBLES AND KIT (before drawing anything)
B1. docs/character-bible.md (Russian). For EVERY character a design card:
  1) one-line essence (who is this person to the player);
  2) SILHOUETTE: must be recognizable as a flat black shape (build, headwear, posture, a signature prop outline);
  3) ACCENT COLOR from the palette roles (no two characters share the same accent + silhouette);
  4) SIGNATURE PROP, which also connects to the story (e.g. the thing that caused the visit);
  5) CLOTHING with 1986 accuracy (check against docs/era-glossary.md; mark "проверить" when unsure);
  6) FACE FEATURE that is specific (not just "tired eyes"): glasses type, mustache, hairline, scar, teeth, complexion — kept dignified;
  7) POSTURE and WEIGHT (stands, slumps, fidgets), hands habit;
  8) EXPRESSIONS: at least neutral, talking, caught-in-a-lie/nervous, in pain, relieved, plus one personal expression (pride, suspicion, embarrassment, etc.);
  9) IDLE ANIMATION: 1 loop (3–8 s) that expresses character, plus 1 rare variation;
  10) OPERATING-TABLE LOOK: how this person looks lying on the table (clothing removed/cut as needed, signature prop nearby on the tray or chair), so the person remains recognizable;
  11) TRAIT-TO-STORY LINK: how the look hints at the hidden truth without spoiling it (a clue for attentive players is welcome but must be subtle; list each such clue so the author can judge).
Seed traits (you may improve them, but keep each person's core trait; write final versions into the bible and data/characters.json):
- Дачник: панама с дыркой, растянутые трико, сандалии на носок, гордая осанка человека, который «знает рецепт»; жест — назидательный палец; взгляд косится на сетку с банками.
- Бабушка с самоваром: платок в горох, очки с заклеенной дужкой, авоська; не выпускает блюдце; дует на него по привычке.
- Передовик производства: пиджак с планкой и значком «Ударник коммунистического труда», тщательный пробор, карточку держит обеими руками; поправляет значок.
- Сторож универмага: ушанка набекрень в любую погоду, телогрейка, рот сжат плотнее, чем нужно; сглатывает.
- Фарцовщик: «варёнки», очки-«хамелеоны», нарочитая небрежность, жвачка; оглядывается на дверь.
- Радиолюбитель: очки с толстыми линзами, свитер, наушники на шее, припой на пальцах; склоняет голову, будто слышит пломбу.
- Председатель колхоза: габардиновый плащ, шляпа, портфель, грузная важность; обшаривает карманы в поисках печати.
- Инспектор из райздрава: серый костюм, портфель, блокнот, идеальный пробор; пишет в блокнот; в финале — испарина, ослабленный галстук, портфель не отпускает.
- Тамара Ильинична: халат и колпак, очки на цепочке, вязаная кофта под халатом, термос; в движениях никогда не спешит.
- Аркадий Борисович: халат нараспашку поверх галстука, платок в руке, папка под мышкой, испарина на лбу; смотрит на часы и на дверь.
- Профессор: не стоит в кадре; его образ — кассета и магнитофон «Электроника» с рукописной подписью и портретом на вкладыше; при реплике — мягкий отблеск катушек.
- Герой-интерн: слишком чистый халат, домашние брюки, фонендоскоп на шее вверх ногами; молчит, но выражением лица реагирует.
(Patients 9+ if they exist: write cards in the same format.)
B2. RIG CONVENTION (so animation is cheap and consistent): each character SVG has fixed layer ids: body, clothes, head, brows, eyes, mouth, hands, prop, overlay; expressions are swapped by toggling classes on brows/eyes/mouth groups (no redrawing); idle animation via CSS transforms on 2–4 named parts. Write the convention into docs/art-bible.md.
B3. docs/fx-bible.md (Russian): the visual grammar of diseases and wounds (see phase D) and of tool feedback (phase E): shapes, colors by palette role, timing and easing, what is allowed and forbidden.
B4. gallery.html (hidden page, extension of styleguide.html): every character with all expressions and idle loops; every wound/disease in all states; every tool in all states and use animations; buttons to play, pause, toggle reduced motion, and to overlay hit zones. This page is the review and test bench.

### PHASE C — CHARACTERS
Redraw all characters per their cards, in the shared kit. Deliver per character: portrait (dialogue), table view (operation) and, for staff, corridor figure. Requirements:
- Silhouette test: render all characters as flat black shapes in one image; each must be identifiable (report the result).
- Distinct, not generic: no two characters may share a head shape + hair + clothing combination.
- Expressions switchable by class, driven from existing dialogue events if the dialogue data has an emotion/state field; otherwise add an OPTIONAL field `mood` to dialogue lines (default neutral, no behavior change when absent), and assign moods to the existing lines of the tutorial patient and patients 2–3 as a demo; list the rest for the author.
- Idle loops and a rare variation; talking animation (mouth/brow, not a lip-sync): short, light, stops when the line ends; pain/relief reactions on the table tied to existing events (complication, success), with no logic change.
- The patient's look reacts subtly to existing state (trust gauge or vitals) only if the state is already exposed; otherwise skip and report.
- Callback: signature props reappear in corridor/epilogue art where it is cheap.
- Table view: the person stays recognizable lying down; clothing state (whole / cut) changes with the scissors step if that step exists.

### PHASE D — DISEASES, WOUNDS, BLOOD, FX
For each type — cut/laceration, glass fragments, burn (1st–2nd degree, blisters), bleeding (capillary and arterial look), foreign body (key, banknotes, stamp, etc.), infection focus, tumor, fracture/deformity, bruise/swelling, shock/pallor — define in docs/fx-bible.md and implement:
- STATE LADDER for each wound: untreated → (cleaned) → treated (sutured / covered / taped / bandaged / splinted) → complication variant. Each state has a distinct readable silhouette, not just a color change. Treatment steps visibly change the wound step by step (the player must SEE the result of work: the wound closing, the stitches landing with consistent spacing, the pad sitting on the wound, the bandage layers building up).
- ANIMATIONS (subtle, looping, slow): blood welling and slowly running with the same flat-shape language (a few drops and a trickle, pooled shapes, no particle spray); a faint pulse in a bleeding point synchronized to the monitor's rhythm; burn blisters with a slight sheen shape; infection focus with a slow breathing halo built from the hatching pattern; tumor with a barely visible pulse; swelling with a soft bulge; foreign body that sits in the wound and shifts when touched by tweezers; paleness and sweat beads when vitals are low (only if vitals state is exposed).
- DIEGETIC MONITOR: a drawn 1986 bedside monitor or a simple paper-strip/oscilloscope display for vitals, in the poster style; green-phosphor look is allowed if it follows the palette; no flashing alarm; the warning state is a calm color/shape change plus a text label.
- Cleanliness effect: gauze wipe reveals the wound by removing blood shapes with a soft fade; applicator gel leaves a glossy shape (a highlight shape, not a filter); blood does not cover hit zones in a way that changes difficulty (keep the zone outline visible exactly as before).
- COLOR + SHAPE: state differences are readable without hue (hatching, outline style, icon). Test with a grayscale screenshot and report.
- Each disease visual has a "tell" matching the story hints in the patient data (e.g. wound pattern consistent with the evidence about the jar) — check that the art does not contradict patient JSON (describe each check).
- Complications get visual cues in the same grammar (overheating = warm tint + wavy hatching on tissue; pressure drop = pallor; patient flinch = a short body shift). No flashing.

### PHASE E — TOOLS
For each of the 14 tools (scissors, gauze_wipe, applicator, tweezers, needle_holder, dressing_pad, medical_tape, bandage, pressure_pad, tourniquet, splint, syringe, scalpel, electrocautery):
- 1986 AUTHENTICITY: draw the period object (steel instruments with ring handles, reusable glass syringe with metal plunger, rubber Esmarch-type tourniquet, ladder-style wire splint, gauze bandage, cotton-gauze pads, glass applicator bottle, a heavy electrocautery unit with a cable). Mark any detail you are unsure of as "проверить".
- TRAY ICON: one family look (same outline, same light), readable at 48 px, with states: idle, hover, selected, disabled, needed-for-this-step (use the existing "needed" signal; do not add new hints), worn/low consumable if tool_wear exists.
- CURSOR SPRITE: a distinct sprite for each tool; document and verify the HOTSPOT so that the logical point of the gesture equals the drawn working tip (scissors blades' meeting point, tweezers tip, needle point, scalpel edge, etc.); size 32–48 px; a version with a visible outline that works on any background. States: active, holding (pressed), forbidden zone, cooldown. Prefer CSS cursor with SVG data URI or a custom DOM cursor driven by rAF with no lag; if you use a DOM cursor, hide the OS cursor only inside the work area and never leave it hidden after a screen exit, blur or mouseup outside (sticky-cursor safety).
- IN-USE ANIMATION per tool, tied to existing gesture events (no logic changes), for example: scissors blades open/close following movement and leave a clean cut line; scalpel leaves a thin line that opens slightly after the cut; tweezers pinch around the object and the object follows with a slight lag; needle drags a thread trail and each stitch lands with a small settle; gauze darkens with blood as it is used; applicator leaves a glossy trail; bandage unrolls as a strip following the spiral; pressure pad compresses visibly with a gauge ring; tourniquet band tightens and the limb below shows a mild color change, with the strain gauge in the same visual language; splint snaps to the axis with a slight settle; syringe plunger moves with the liquid level and a drop at the needle tip; electrocautery shows a soft warm glow and a faint haze that grows with heat (a shape, not a flashing light).
- RESULT FEEDBACK: success and failure each have a short, non-color cue (shape/icon/shake-free motion), consistent across tools, with sound ids hooked to the existing sound events (do not add new audio logic; reuse existing ids).
- CONSUMABLES/WEAR: if tool_wear exists in difficulty.json, show it as a small meter drawn on the tool icon; if not, do not invent it.

### PHASE F — INTEGRATION
- Replace assets in place; keep ids; keep layer order; keep the placeholders convention (stamp "РИСУНОК НЕ ГОТОВ" for anything unfinished; list them).
- Preload critical SVGs so that transitions show no pop-in; clear every animation and particle on screen exit; never show the previous patient's visuals (leak check across 10 replays).
- Add data/characters.json (+ .js twin): id, display name, accent role, signature prop, expressions list, idle ids, optional mood map. Validate in tools/validate-data.js (missing expression, missing asset id).

### PHASE G — VERIFICATION AND SELF-CRITIQUE
1. Screenshots "after" (reports/ui/after-art/): gallery.html full; each patient in interview and on the table; the corridor; tools in use (3 frames per tool); 1280x720 and 1920x1080; zoom 90% and 125%.
2. Checks with numbers: silhouette test; distinct-features table (character × feature); grayscale test for wounds; target contrast before/after (difficulty neutrality); hit zone overlay alignment (author mode) before/after; cursor hotspot test for all 14 tools; fps during the heaviest scene (bleeding + monitor + idle + tool animation) and animated element counts versus the budget; DOM growth over 10 replays; reduced-motion check; missing-fonts/assets fallback check; pause freezes everything.
3. Run the regression bot and the validator; report results (scores must be identical).
4. Strict art-director critique: at least 10 specific items that still look weak (character/tool/disease, why); fix the top 5; list the rest in the note honestly.

## 5. DEFINITION OF DONE
- character-bible.md, fx-bible.md, gallery.html, data/characters.json.
- All characters redrawn with distinct silhouettes, expressions, idle loops; patients are recognizable on the table.
- All wound/disease types with state ladders and animations within budget.
- All 14 tools with icon, cursor (verified hotspot), in-use animation, result feedback.
- Regression scores identical; no difficulty drift beyond reported margins; performance and cleanup verified.

## 6. FREEDOM
You may improve traits, props, animation details and layout inside the constraints. If a better idea departs from this prompt, do it and add a short "Отступления" note. If something is contradictory or infeasible, choose a reasonable option, explain briefly and go on. Do not stop to ask questions. If the output does not fit in one answer: finish phases A–B and the tutorial patient + patients 2–3 + all tools first, state honestly what remains, and mark stubs with TODO.

## 7. OUTPUT FORMAT
1) Mode (LIVE/STATIC) and audit numbers (Russian).
2) A short plan (up to 12 lines).
3) Full code and assets of all new and changed files, each under a heading with its path.
4) Run instructions (3–5 lines): open gallery.html, run the bot.
5) A note in Russian: что сделано / до-после в числах / что осталось заглушкой / отступления / какие "подсказки в облике" добавлены (список для автора) / что проверить руками.
6) Items that need the author's decision (characters' looks, props), as a short list.
````

---

## Как это встроить в проект

- **Этап и ветка.** Положите файл в `prompts/05c-characters-fx.md`. Перед запуском сделайте коммит. Это крупная правка графики, и откат может понадобиться.
- **Разбивка по чатам.** Весь промт в один чат не уместится. Разбивайте так:
  1. фазы A–B (аудит и библии);
  2. фаза C для героя, Тамары, Аркадия и пациентов 1–3;
  3. фаза D (болезни);
  4. фаза E (инструменты);
  5. фаза C для остальных пациентов и фазы F–G.
  
  Каждый раз пишите: «Do only phase X, continue from the previous state».
- **Что вы решаете сами.** Прочитайте `character-bible.md` до рисования. Карточки персонажей дешёвые, а перерисовка дорогая. Раздел «подсказки в облике» вы тоже решаете сами: подсказывать ли внимательным игрокам, что пациент врёт.
- **Скриншоты.** Как и в стилевом этапе, без них модель работает вслепую. Если у неё нет браузера, присылайте скриншоты `gallery.html` и правьте по ним. Для силуэтов и курсоров это особенно важно: хотспот курсора по коду не проверить.
- **Референсы.** Для этого этапа полезны не плакаты, а лица и одежда эпохи: кадры из «Служебного романа», «Любовь и голуби», «Покровских ворот», фото очередей и поликлиник 80-х. Приложите 5–8 штук с пометкой «Match this feel». Они дают разнообразие лиц лучше любого описания.
- **Риск.** Здесь вероятнее всего появятся тихие изменения сложности. Раны станут заметнее, зоны чище, подсказки яснее. Поэтому в промт заложены измерение контраста до и после и запуск бота. Если числа разойдутся, сначала разберитесь с этим, а потом смотрите, красиво ли получилось.
- **Что не стоит просить.** Реалистичную анатомию, детальную кровь и анимацию «как в мультфильме». Это ломает стиль и бюджет производительности, а смех в игре держится на деталях и репликах.

Если у вас уже есть наброски или рисунки героев (даже грубые), приложите их. Я поправлю раздел 4B, чтобы модель опиралась на ваши образы, а не придумывала свои.