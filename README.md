# Primordial

A realistic, scientifically grounded game about life on Earth, from the Cambrian to the present day. It runs in a web browser.

The first level is the Burgess Shale sea, about 505 million years ago. You choose one of three animals and live its life:

- *Olenoides*, a trilobite: dig for worms, shed your shell to grow from 2.5 to 8 cm, and hide from the hunter *Sidneyia*.
- *Pikaia*, an early relative of animals with a backbone: graze slowly on specks above the mud, and hide among the sponges.
- *Anomalocaris*, the big hunter: chase soft prey through open water, and leave hard shells alone.

The title page is the Earth through time. Drag the line from the Cambrian to today and the lands drift, join and part, with a map for every 5 million years; turn the globe with a drag, and choose a place to go to its sea. So far six places can be visited, and the other periods say what the time was like. The sea is built only once a place is chosen.

Each level opens with the whole Earth as it was then, and falls through the clouds to the very spot. It plays the first time a level is started and then for the first new life of each visit. It can be skipped, or watched again from the title.

A grown animal has one last chapter: it buries and guards its eggs, leads a school of its own kind to food, wins a feeding ground from a rival, rolls through a storm, swims up a strong current, or sheds its last skins and slips away from what comes for them. The game says which parts of that are our guess. Then it can let time pass: a mudflow buries it, 505 million years go by, and the shale splits open on the player's own fossil. A calm sea, switched on from the title, has no hunters and no hunger.

The second level has begun: the warm, shallow sea over Ohio about 446 million years ago, in the Ordovician. You live the life of *Isotelus*, a trilobite that grows from 4 to 37 cm: follow burrows through the mud to catch worms, moult four times, dig in when a storm passes, roll up when the nautiloid *Treptoceras* drops from above, and outrun or hide from the sea scorpion *Megalograptus*. Or you live as *Treptoceras* itself, from 5 to 46 cm: hang over worms and small trilobites, drop on them, jet up from the sea scorpion, get down on the mud when a giant nautiloid comes near, and rise above the storms. It never moults; each new chamber of its shell is full of water at first and weighs it down. Or you live as *Megalograptus*, from 10 to 50 cm: lunge at trilobites before they roll up, look for pale ones that have just moulted, rake worms out of the mud, keep hunger away, and hide from bigger ones of your own kind while your new skin is soft. Once an animal is fully grown, you can let time pass: a last storm buries it in mud, and the rock at Caesar Creek opens with its fossil. From there a short scene shows what came next, as ice grows at the South Pole and the sea falls. From a fossil in any Cambrian place you can go on to the Ordovician, through a scene in which the years run and life multiplies. `?period=ordovician` in the address skips the globe and goes straight to that sea.

A second Cambrian place is the stormy sea over Sweden, about 498 million years ago, known for its *Orsten* fossils. Everything there is about the size of a grain of sand, so the way down goes on past a fingertip. You choose one of three animals: *Henningsmoenicaris* (0.6 to 2.5 mm) holds still so that its two eyes can measure a distance, then grabs in one dart; *Rehbachiella* grows from a larva of 0.16 mm that rows after its food to a sieving animal of 1.7 mm; and *Agnostus* (0.6 to 10 mm) grazes in the fluff and shuts itself like a clam. The mud has no oxygen, storm surges let bad water out of it, and hunters dart in a straight line. At the end, acid dissolves the limestone and the player's own fossil is turned by hand under an electron microscope. `?period=orsten` goes straight there.

A third Cambrian place is the muddy front of a river delta in what is now Chengjiang, China, at most 518 million years ago. You choose one of three animals: *Haikouichthys*, one of the first fish (1 to 2.5 cm), feeds in the haze and is safe in its shoal; *Fuxianhuia* (2 to 8 cm) sweeps the mud for food, digs in, and raises four young, which is marked as our guess because scientists dispute it; and *Amplectobelua* (10 to 90 cm) pinches prey out of swarms until the bright shallows are too small for it. When the river floods, fresh brown water spreads overhead and its mud rains down: swim out to salt water, where a blue arrow points, or stay low. *Amplectobelua* is pushed out to deeper water. The hunters there go after shoals as well as after you, and *Omnidens* lies out of sight under the mud until something swims over it, be it you, a shoal or a big *Amplectobelua*. At the end a flood buries you, and the fossil is a rust-coloured print in yellow mudstone. `?period=chengjiang` goes straight there.

A second Ordovician place is the cold sea near the South Pole over what is now Morocco, about 478 million years ago, known for the Fezouata fossils. You choose one of three animals. *Aegirocassis* (20 cm to more than 2 m) sweeps drifting clouds of food with its net, hides in them while it is small, shakes the net clean when silt clogs it, chases swarms by coming close with the net shut and then surging, and rides a river of fast water across the open sea to a bloom. *Ampyx* (6 mm to 2 cm) has no eyes: the sea floor lies round it like a dim clay model, only what it touches has colour, and a ring on the mud shows from which side smells and steps come. Standing still, it feels farther, and as it gathers a line of its own kind, all that they touch gets colour too. The sea scorpion *?Carcinosoma* (3 to 25 cm) throws its spiny limbs open and strikes: from above while it is small, from under the mud half grown, and from behind at swimmers in open water. Large prey bucks and has to be held, and its struggle draws hunters: let it go, and they take it instead of you. Full grown, it hunts in front of a rolling wall of silt. Storms send a sheet of silt over the floor, and a last one buries you. The fossil differs for each: a giant in the round, a whole line, or a few pieces. `?period=fezouata` goes straight there.

The Silurian has begun with a first piece of the warm, green bay over what is now Qujing, China, about 423 million years ago (`game/src/world/qujing.ts`, with its rules in `game/src/game/bay.ts`). Thickets of coral stand on open mud beside a deeper channel, and a fish fits only into those whose gaps are wide enough for it. So far you live as *Entelognathus*, one of the first fish with a face like ours. Small (5 cm), it picks tiny animals off the corals while *Guiyu* waits at the rim. Half grown (12 cm), it digs in the mud, cracks trilobites and steals scraps from *Megamastax*, a hunter of about 1 m that goes after everybody. Full grown (20 cm), it takes a thicket and drives off four rivals. Clouds of mud drift through, and then you feel others move as rings in the water. The life ends with a list of what is known and what is guessed. There is no fossil ending yet. `?period=qujing` goes straight there. Small, it picks corals bare and has to cross open mud to the next ones; half grown, it digs animals out of mounds in the mud and snaps them up as they bolt; grown, it defends a thicket against rivals that each fight in their own way. Its ending (`game/src/game/qujing-story.ts`, words in `game/src/data/qujing-burial.ts`) shows the body come apart on the mud and the fossil found in two pieces, and a last screen where everything that no fossil shows fades to a dotted line (`game/src/creature/known.ts`, which works on any model made with `Kit`).

Around you live *Flexicalymene*, *Rafinesquina*, *Promopalaeaster*, *Cyclonema*, the clam *Ambonychia* on the moss animals, the small disc *Carneyella* on shells, and drifting graptolites (`game/src/world/residents.ts` and `settlers.ts`). "Meanwhile, far away" in the database holds cards about six animals that lived elsewhere in the same period (`game/src/data/faraway.ts`).

The Cambrian sea is 8 m across for the small animals and 16 m for *Anomalocaris*. The Ohio sea is 30 m across. There is no wall at the edge of either: a current carries you back (`game/src/world/bounds.ts`). In the Cambrian, the animals and food around you move along with you, so nowhere is empty.

The other animals live by their own needs (`game/src/game/needs.ts` and `hunting.ts`). They get hungry and tired, look for mud or water with food in it, use it up and move on, rest, and hunt each other. A hunter goes for you first. Once you have hidden or got away it swims or walks off and goes after somebody else, and when it has just eaten it leaves you alone for a while. Which animal eats what follows the fossils where they say something, and the database marks the rest as our guess.

Each life is saved separately, with the food eaten so far; dying costs half of what was eaten since the last growth. A new start faces the nearest meal, and an arrow points to it until the animal has eaten twice. `P` or `Escape` pauses. A creature database fills in as you meet animals. It has 21 animals for the Burgess Shale, nine for Sweden, 15 for China, 19 for Morocco, 13 for Ohio and eight for Qujing, and each entry says what is fossil evidence, what is inferred and what is our guess. Fifteen of the Cambrian ones (`src/creature/fauna.ts`, `src/world/community.ts`) are met rather than played.

Five animals that are met rather than lived can be played freely once they are fully understood (`game/src/game/free*.ts`): Cambroraster, Sidneyia, Hallucigenia, Omnidens and the giant endocerid. Nothing hunts them, they do not grow, and nothing about them is saved. A level lists them under `sandbox`, and `node tools/free.cjs <animal>` play-tests one.

The Fossil Record, on the title page, brings all of these together: every animal by time and place, the ones not met yet as outlines, and a page for each with the living animal (`game/src/ui/record.ts`). A finished life lies as a fossil on the timeline. `game/src/data/record.ts` lists the places and who can be played there, and `game/src/data/kinship.ts` holds who is related to whom, with the branches that are not certain marked, for an evolution tree later on. Nothing on the screen shows that yet.

- `game/`: the game (Three.js with WebGPU, TypeScript, Vite)
- `game/src/periods/`: one file per level, loaded only when it is played
- `reference/prototype/`: the original browser prototype, kept for reference only

## Run it

Needs Node 22.18 or later.

```sh
cd game
npm install
npm run dev      # play while editing
npm run build    # type-check and build into game/dist
npm test         # leg geometry, rules of a life, hunting behaviour, database
```

Where WebGPU is missing, the game falls back to WebGL 2. Add `?webgl` to the address to force that, or `?quality=low` or `?quality=high` to pick the graphics level.

`game/tools/shot.cjs` saves pictures of fixed moments, and `game/tools/play.cjs` plays the built game through its controls, including a whole life as each animal (add `careless` for a player who never runs away). `game/tools/ending.cjs` clicks through the ending of each animal (name one of Ohio's for the storm and the scene after it, or add `cross` to a Cambrian one to go on to Ohio), `game/tools/calm.cjs` checks the calm sea, and `game/tools/ohio.cjs` plays the Ordovician and checks that older saves still open (add `low careful`, `low careless` or `low calm` for a whole life as *Isotelus*, or `low touch` for the phone controls and bumping into things). `game/tools/treptoceras.cjs` and `game/tools/megalograptus.cjs` do the same for the other two. All of them need Playwright and a build.

`node tools/models.cjs sheet.png period=chengjiang ids=haikouichthys`, run in `game`, draws animals from five sides, and with `beat=1` over one second of movement. Run one at a time: two at once spoil each other's Vite cache. The sea scorpions of the Bertie lagoon in New York, which has no level yet, are drawn with `period=bertie`; `speed`, `swim=1`, `youth`, `soft`, `husk`, `feed` and `reach` show them walking, rowing, young, just moulted, as an empty skin, eating and striking.

`game/tools/balance.cjs chengjiang 3` plays three careful, average and careless lives of each animal in China (or `orsten`, for Sweden) and sums up wounds and deaths.

`game/tools/orsten.cjs low rehbachiella` (or another of its animals, with `careless`) plays a whole life in Sweden, and `game/tools/shrink.cjs` takes pictures of the fall past a fingertip. `game/tools/chengjiang.cjs low fuxianhuia` does the same for China, `game/tools/fezouata.cjs ampyx` for Morocco, and `game/tools/qujing.cjs entelognathus` for Qujing. `game/tools/hunts.cjs chengjiang haikouichthys` lets a sea run by itself and counts whom its hunters go after (`cambrian`, `orsten` and `ordovician` work as well, and `walk` as the last word makes the player wander about).

`game/tools/descent.cjs` takes pictures of the opening, and `check` with it tries the Start, Skip and replay buttons. `game/tools/earth.py` makes the maps for it. Add `?straight` to the address to start without the globe and the opening. `game/tools/apart.cjs cambrian olenoides` counts how often animals are inside each other, with and without the step in `game/src/world/apart.ts` that keeps them apart.

`game/tools/title.cjs` takes pictures of the title page at any time, and `check` with it drags the line, picks places and goes back out. `game/tools/timeline.py` makes its maps. A new place needs an entry in `game/src/data/places.ts`, which puts it on the globe and on the line, and its map from `earth.py`.

`game/tools/record.cjs` takes pictures of the Fossil Record, and `check` with it uses it as a player would. `node tools/cards.cjs`, run in `game`, draws the small pictures of the animals; run it when one is added or changes its look (`cambrian ids=waptia` for a single one).

`game/tools/legacy.cjs` plays the last chapter of every grown animal, or of the ones named after a folder for its pictures (add `calm`, `idle`, `phone` or `quick`).

`game/tools/start.cjs` checks the first moments as every animal (is the first meal in the picture?), the pause menu, and that food is kept. Name a level, a folder for pictures, or `phone` with it.

## Online

`.github/workflows/pages.yml` tests, builds and publishes the game to GitHub Pages whenever `main` changes.

## Science

One unit in the game is one centimetre, except in Sweden, where it is a tenth of a millimetre. The facts behind *Olenoides*, with sources and how sure we are of each, are in `game/src/data/olenoides.ts`, the same for *Sidneyia* in `sidneyia.ts`, and for *Pikaia* and *Anomalocaris* in `swimmers.ts`. *Isotelus* is in `isotelus.ts`; the facts behind *Treptoceras* and the giant are with their entries in `ohio.ts`. The text of the creature database is in `creatures.ts` and `ohio.ts`, and the text beside the fossil in `burial.ts`.

Still to be checked against the original papers: the number of leg pairs under the tail of *Olenoides*, and which legs of *Sidneyia* carried gills. Most of the sponges are *Hazelia*, the commonest in the main quarry, with a few *Vauxia*, which was rare there; how many of each animal and sponge there are is our choice, and so is the exact shape of each sponge. Colours, sounds, speeds (the mudflow's too) and the walking rhythm are guesses, and so is *Anomalocaris* hunting *Pikaia* and which other soft animals it takes.

The swimmers that row beat their limbs in a wave from the last pair to the first, as [crustaceans alive today do](https://pmc.ncbi.nlm.nih.gov/articles/PMC4183325/). That these older animals did the same is inferred, and the pace, the wave along the flaps of *Anomalocaris* and its relatives, and the fine grain and blotches of the skin are guesses.

Under water, shells and skins shine less than in air, because water bends light almost as much as they do, and distance takes red light first (and blue as well where there is mud or algae). The exact strengths are set by eye. So are the mud lying on shells and sponges, and the trails, droppings and burrow mouths painted on the sea floor.

In the sea over Sweden, all speeds, how long oxygen lasts, what hunted whom, the colours, the size of the food clouds and the unknown long hunter are guesses. Water at that size is thick and small animals are quick, so time there is slowed to about a tenth. The text is in `game/src/data/orsten.ts`.

In the sea off Chengjiang, all speeds and colours, how long an animal can stand fresh water, what hunted whom, big swimmers leaving for deeper water in a flood, *Omnidens* lying in wait, its body and *Fuxianhuia* looking after its young are guesses. Where it lay is not settled: the map model puts it at 35.5 N, and rock magnetism at about 13.6 S. The text is in `game/src/data/chengjiang.ts`.

In the sea over Morocco, all speeds and colours, the clouds of food, how fast a net clogs, the young of *Aegirocassis*, its journey, the swarms it chases and the fast water it rides, what a blind trilobite felt, why it walked in lines and what hunted it, the body, eyes and paddles of *?Carcinosoma* and all its ways of hunting, and the larger sea scorpion in open water are guesses. For the conodont *Drepanoistodus*, only the teeth are fossils: the body follows a relative with similar teeth, and its eyes, fins, length, prey and enemies are guesses. The text is in `game/src/data/fezouata.ts`.

How the last storm in Ohio looked and how fast its mud came, how far the ice reached and which coasts fell dry afterwards are guesses. The globe lowers the sea by 160 m there, because its map is too coarse to show the 50 to 100 m that the sources give. In the game the mud settles within seconds; the real burial took hours to weeks. The text and sources are in `game/src/data/ohio-burial.ts` and `game/src/data/tours.ts`.

The conodont *Amorphognathus* in Ohio is also known only from its teeth. Its body follows relatives from Scotland and South Africa; its length, its groups, its food and that it was at this spot, rather than close by in Indiana, are guesses.

In the bay at Qujing, how thickly the corals stood and which kinds they were, all speeds and colours, the sizes of the young, every meal, that fish hid between corals and fought over them, and how far a fish feels movement are guesses. The trilobite and the lamp shell are plain ones that stand for kinds we could not name, and the spiny fish follow later relatives. The text is in `game/src/data/qujing.ts`. So are the mounds and the animals that bolt out of them, the tricks of the rivals, the bank of mud that buries the fish, and that both halves belong to one animal: the real ones, described in 2013 and 2023, are two different fish.

For the Bertie lagoon, `game/src/creature/rig.ts` gives animals real joints, and `game/src/creature/scorpions.ts` makes each sea scorpion from one table of numbers, with what comes from fossils and what we chose written beside it. All colours, the way the claws fold and most of Pterygotus, which is known from one finger of a claw, are guesses. `game/tests/bertie.test.ts` fails if a limb comes up through a shell at any age.

In the Ohio sea, the height, crowding and colours of the sea lilies and moss animals are guesses, and so are the walking and ploughing speeds of *Isotelus*, the number of its moults, what *Treptoceras* ate and how it caught it, that *Megalograptus* and the giant nautiloid hunted it, how long a new chamber takes to drain (it lasts seconds here), its size when young, the size of the giant in Ohio, and the size and habits of the worms. So are the speeds, lunge, hunger and moults of *Megalograptus*, the size of its young, and that bigger ones came after a freshly moulted one. That *Megalograptus* ate *Isotelus* and its own kind rests on droppings of a close relative. So are what *Ambonychia* held on to, how it and *Carneyella* open and shut, and the graptolites being there at all: they are known from the layer just below. The dark bands of *Isotelus* follow possible traces of pigment in fossils.

The maps in `game/public/earth` are made from the height maps of Scotese and Wright 2018 (PALEOMAP, [doi.org/10.5281/zenodo.5460860](https://doi.org/10.5281/zenodo.5460860), CC BY 4.0) for 520, 505, 500, 480, 445 and 425 million years ago, and the plate model that belongs to them. Each level's position comes from that model; other models differ. The 109 maps in `game/public/earth/time` come from the same sources, one every 5 million years. Where it was green and how far the ice reached are our rough guesses, made by a simple rule in `timeline.py` and a few dates in `game/src/data/ages.ts`, which also holds the sources for the periods. `game/src/data/places.ts` says which parts of the opening are guesses.
