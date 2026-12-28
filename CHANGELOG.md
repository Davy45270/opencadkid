# Changelog

## Unreleased

- Boubou’s cauldron now has a painted kitchen with 30 squares, two bags and a basket. Mix ingredients by dragging or tapping, serve the five friends (any finished dish pleases any friend, the one they asked for pays a coin) and use the coins to furnish a treehouse restaurant. Picture hints show one step at a time. Opening either bag shows every available ingredient without moving the board. The four guests each have their own place on the terrace. All 44 recipes carry over, the board resumes where you left it and all 83 paintings are available offline after installation.
- Little Go master now has the twenty lessons of its first batch: edges and corners, playing among stones, liberties on the edge, of a group and across diagonals, putting in atari, saving a stone, connecting to escape, captures on the edge, in the corner and of two stones at once, connecting, cutting, capture Go to three stones and a review. Each goal is checked by the engine, and a test proves that the solutions of every exercise are exactly the moves that reach it. The lesson list is numbered in the order of the course.
- New game, Little Go master (Pestouille guides it): the first lessons of Go on a 3×3 then 5×5 board, touched at the crossings of the lines. Put a stone on the star, find the liberties of a stone, capture a stone, capture a group, then capture Go against a weak seeded panda that can win a round, then steps down a level after each defeat of the child, down to a floor. A pure engine plays by area scoring, forbids suicide, refuses any repeated position (ko), counts passes, undoes by replaying the history and checks a saved lesson the same way. Graded hints, a gentle try that loses nothing, a saved lesson to resume.
- New game, The owl’s crosswords (ages 5–7): a picture crossword in three levels (one word then two crossing words, then up to three, then up to five), with the offered letters then the alphabet, a shared letter at each crossing, a gentle check of each full word, a one-letter hint and a saved game to resume. Its 21 word pictures, the owl and the logo are cut from the game's asset sheet, and 16 short words for the first level (bed, bus, nest, king, bear, moon, lion, bike, bowl, donkey, key, goose, rat, wolf, bag, foot) from a sheet of their own, shared with the word games, then 117 more pictured words (animals, food, home, nature, transport, toys, clothes, body) from an atlas drawn for the word games, all precached for offline play from the first visit. Mystery of the words gets these pictured words too, the short ones on its first level.
- Word mystery now has seven levels for ages 5–11, illustrated word cards, a first-letter hint and more forgiving finger tracing. Filler letters follow French or English letter frequencies.

- New game for readers, The magic dictation (6 and up), the first Kid game that needs reading: a finite vertical feed of word cards, one word per card, swiped up (or the « next word » button, or an arrow key) one after the other. The word is heard when its card arrives; touching the card says it again as often as wanted, holding it says it at 0.75×, and a button says it in a sentence. The voice is pre-generated at build time by a local speech engine and shipped as small OGG files, the same on every device and playable offline.
- A big keyboard of the game's own: AZERTY letters in big keys (44 px at least, four rows on a phone), a row of accents always visible, no suggestion, and a field that never opens the device keyboard nor corrects anything; the physical keyboard works too. At the first grade, the word's letters are shuffled tiles to put back in order.
- An answer is checked at once by a deterministic checker (Unicode NFC, spaces, letter alignment by dynamic programming, never a language model): a right word makes the mascot jump; a wrong one turns the card over and shows the word with the letters to look at and one line for a child (a missing letter, an accent, a double consonant, a sound written another way, a silent letter, an agreement ending, a homophone).
- Five, ten, fifteen or twenty cards, then a summary card that stops: no endless scrolling, no chaining, no streak, no notification. About a third of a feed are words to look at again (Leitner boxes per child profile, stored on the device); a missed word comes back three cards later. A profile is one of the five friends, never a name.
- 500 words, 100 per class (CP to CM2), chosen from the French education ministry's word frequency list (éduscol, Licence Ouverte 2.0), each with a context sentence and a one-line tip written by hand: all drafts, shown to no child until an adult has reviewed them. A homophone without a context sentence can never be published.
- The catalogue contract 1.1: every word carries a status (draft, waiting for review, approved, rejected) and four reviews (spelling, teaching, sentence, audio); only an approved word with its four reviews reaches a child, and only an adult approves. Each word also says how it is heard: alone, alone then in its sentence, always in its sentence (vert, verre, vers; sept, cet; un; rose, orange, marron as colours), or not yet, while an adult has not listened to a doubtful recording. The sentence is heard, never shown before the answer.
- Words added by hand to the frequency list for young children: vehicles, toys, clothes, family, colours, numbers, Noël, and two brand names to review (Lego, Playmobil); a capital key on the game's keyboard, for the next letter only.
- Corrected tips (ainsi, considérer, présence, aimer, question, journal, nécessaire), a more natural sentence for plutôt, and first-grade words chosen among frequent, regular, concrete nouns.
- The recordings that the automatic check heard wrong are kept as non-regression cases, with the text heard and the audio version, until an adult has listened to them.
- « Tout mélangé »: a game across every class at once, approved words only, without a duplicate, with its own spaced review and the class of each word in the summary; a clear note when fewer words are approved than the game asked.
- An adult mode, switched in the parents' space: a 🚩 button, far from « next word », reports a word (the word, its sentence, its tip or its sound, with a note), kept on the device and listed in the parents' space with an export.
- The 500 words are approved for play (approved at once by the adult, to test in play; the recordings flagged by the automatic check stay listed until heard); école, sac, verre, nez, rouge and voiture are first-grade words.
- A review page for the adult, made for a phone and kept out of the game: one class at a time, each word with its sentence, its tip and both recordings, and Validate, Correct or Remove. It is served on the local network only while reviewing, saves each choice, and its decisions are imported into the catalogue by a script.
- TicTac and Petit Astronome each have a card on the home page, after the games, that opens the sister app directly in the same tab, without the adult question; the parents' gear still asks it.
- Spelling review of the 500 words (2026-11-19): 12 mistakes and 48 awkward sentences or tips corrected, 13 sentences recorded again; a corrected word waits for an adult again, « sol » is now heard in its sentence (« sole » sounds the same).
- A kept recording is tied to its audio version and to the exact bytes the catalogue names (sha256): a regenerated or half-deployed recording is never kept nor played in another version. A slow word is never overtaken by its sentence, in reduced motion too; a late replay of the previous card is never heard; a stale kept copy is replaced. The assembly stops on a recording missing from the generator's manifest or whose bytes are not those it wrote, and a recording made again gets a new version; a slow replay is never cut by the sentence, and a wrong word's replay never plays on the next card.
- « plutôt » is said in « Je préfère le chocolat plutôt que la vanille. », where « plus tôt » cannot be read; it waits for an adult again. A targeted approval reads the audio cases themselves and refuses a word flagged since the last assembly.
- Puzzle: a guide drawn in a piece keeps the size and place it has in the model; the home landscape fills its whole banner on phones.

## 1.31.0

- New game, CaliRoux’s buses, the gentle Kid version of Opencade’s Bus en folie, with no move count, no undo and no game over: children wait at the bus stop, each wearing the cap of their bus’s colour, and the buses are parked in CaliRoux’s little yard among grey cars, a long lorry and orange cones. The child touches a vehicle: it drives straight ahead along its lane as far as it can, or backs up when it cannot go forward. A bus that reaches its gate leaves with the first child, but only if that child waits for its colour. Every colour also has its picture (heart, ball, star, triangle, square).
- No clock, no lives, nothing to lose: every scene is proved to have no dead end, whatever is touched. Funny tries cost nothing: the children shake their heads when it is not their bus, a stuck bus honks, a cone goes “bong”, the children wave, a pigeon walks into the yard, CaliRoux rolls over.
- 32 scenes written by hand, from one touch to twelve. New things one by one: a grey car in the way, two buses in turn, cones, a gate on the side, the long coach, the lorry, two gates, then the big yard of six. After three funny tries, the vehicle to touch shines until the next bus leaves; using that help costs one star.

## 1.30.0

- New game, CaliRoux’s grid, the gentle Kid version of Opencade’s grid of figures: a small grid of pictures (fruits, animals or coloured shapes) where each picture goes only once in every row, every column and every square, first 4 × 4, then 6 × 6. The child touches an empty cell then a picture of the big tray, or drags the picture onto the cell.
- No clock, no lives, nothing to lose: only the right picture stays, so the grid never holds a wrong one and there is no dead end. Funny tries cost nothing: the fruit pulls a face and goes back to the tray, the animals squabble, the shapes bump.
- 34 scenes written by hand, every grid checked to have exactly one solution, found by looking only. New things one by one: a row to finish, a column, a square, two to cross, then the big grid. After three funny tries in a row, the right picture and its cell shine; taking that help costs one star.

## 1.29.0

- New game, Pestouille’s screws, the gentle Kid version of Opencade’s Dévisso, with no reserve, no dead end and no game over: Pestouille takes a toy apart to put it away (a car, a rocket, a house, a boat, a train). The child touches a free screw, or the plate holding it: it spins, jumps and flies into the pot of its colour, and a plate with no screw left falls gently into the toy chest. Every colour also has its picture (heart, ball, star, triangle, square). At the end the toy puts itself back together and drives, flies, lights up or sails.
- No clock, no lives, nothing to lose: every screw always has its pot, and the only obstacle is the order, when a plate hides another. Funny tries cost nothing: the plate on top goes “knock knock” and wriggles, a screw touched again on its way spins like a top, a pot burps, the toy honks, rings or whistles, a jack-in-the-box pops out of the chest, Pestouille wears a plate as a hat.
- 32 scenes written by hand, every one checked to have no dead end. New things one by one: a plate on a plate, three colours, tilted plates, a plate held by two screws, piles three plates deep, then big toys. After three touches that take no screw out, the screw that frees the most shines; using it costs one star.

## 1.28.0

- New game, Lumi’s eggs, the gentle Kid version of Opencade’s Fusio, with no numbers and no game over: eggs sit in Lumi’s nest. The child slides a finger and everything slides to the edge; two alike that touch hatch into the next creature, read in pictures: egg, chick, hen, peacock, then a little dragon. When the creature asked for appears, the whole nest has a party.
- No clock, no lives, nothing to lose: if the nest is full and stuck, a gentle breeze carries the smallest away. Funny tries cost nothing: a boing against the edge, two different creatures sulking at each other, ouch the stone, a slide on the slant where they hesitate, a shake that makes them dizzy, Lumi jumping, the target waving hello.
- 32 scenes written by hand, every one checked to have no dead end. New things one by one: two to hatch, the hen, the big nest, the stone that cuts a row, Lumi laying a new egg after each slide, then the peacock and the dragon. After three funny tries or eight slides with no hatching, the right arrow shines; following it costs one star.

## 1.27.0

- New game, Tutu’s moles, the gentle Kid version of Opencade’s Démineur, where nothing explodes: sleeping moles hide under some clods of a little garden. The child touches a clod: with no mole under it, it opens on a flower and little mole faces tell how many moles sleep in the eight squares around. A clod with no mole around opens its neighbours all by itself. When every safe clod is open, the moles wake up, eat their carrots and have a party.
- No clock, no lives, nothing to lose: a mole touched by mistake just yawns “shh, I’m sleeping!” and goes back to sleep. Funny tries cost nothing: a rabbit that takes a misplaced carrot, a flower that sneezes pollen, Tutu’s somersault, a jumping carrot, an earthworm on the lawn, a rock that goes “knock”.
- 32 scenes written by hand, from 3×3 to 6×6 gardens, each solvable without guessing. New things one by one: two moles, carrots to mark a mole (a tool button or a long press), empty clods that open a whole area, two clues to cross, the big garden, rocks. After three funny tries in a row, a safe clod shines; using it costs one star.

## 1.26.0

- New game, Boubou’s robot, the gentle Kid version of Opencade’s Ferraille, with no shooting, no enemies and no deadly falls: a big friendly robot has broken down at the end of a toy workshop and its parts (golden bolts, cogs, a spring, batteries) are scattered over crates and shelves. The child touches a crate or a shelf and Boubou jumps onto it, picking up the parts on the way. When every part is back, the robot is mended, stands up and dances.
- No clock, no lives, nothing to lose: the workshop floor is a big soft cushion, so a jump too far just bounces Boubou back home. Funny tries cost nothing: a bong against a shelf too high, a ball pit Boubou comes out of covered in balls, a rubber duck that squeaks, running on the spot on a conveyor belt going the wrong way, the robot sneezing bolts when a part is still missing.
- 32 scenes written by hand, each with a short title said by Boubou, going up at least three floors. New things one by one: the trampoline, the conveyor belt, the ladder, the lift, a red button that brings out a bridge, heavy batteries carried one at a time. After three jumps that bring no part closer, the next good shelf shines.
- Two games can no longer share the same title: a test now checks every displayed name in French and in English. Erasing the progress in the parents’ space also erases the robot stars.

## 1.25.0

- New game, Pestouille’s kart, the gentle Kid version of Opencade’s Dérapage, with no race and no rivals: Pestouille is a delivery dragon. A friend asks for something (a cake for the bear, a ball for the puppy, a letter for the owl), and the little kart drives on its own, slowly. At each fork the road waits, big arrows appear and wooden signs with pictures show where each road goes: the child touches an arrow. At the right friend’s house: delivery and confetti.
- No clock, no lives, nothing to lose: a wrong road leads to a funny try and loops back. Funny tries: a mud puddle and then a bubble car wash, sheep crossing the road, a haystack at a dead end, the wrong friend who waves hello, a wooden bridge that goes clack clack, a dark cave where only Pestouille’s eyes shine, a merry-go-round. Starred bends have a big “Drift!” button for a sparkly slide and a bonus star, never needed to finish.
- 32 scenes written by hand, each with a short title said by Pestouille. New things one by one: two forks in a row, starred bends, three-way signs, two parcels in one trip, signs that only show the colour of the roof (remember who asked!), one-way roads, a roundabout, a bridge, a tunnel. After two wrong roads, the right arrow shines.
- Erasing the progress in the parents’ space also erases the kart stars.

## 1.24.0

- New game, CaliRoux’s water balloons, the gentle Kid version of Opencade’s Les Artificiers, with no duel and no damage: CaliRoux stands on top of a big hill with a soft water-balloon slingshot. The child pulls back with a finger: the further you pull, the further it flies, and dots show the start of the arc. The balloon lands with a splash and the thirsty flowers it reaches drink, stand up and open; when every flower is open, a rainbow and butterflies.
- Turn by turn, no clock, no lives, no stock of balloons. Funny tries cost nothing: too short and CaliRoux gets splashed, too far and a fish jumps, a cow that moos and shakes her horns, a duck making waves in the pond, an apple falling on CaliRoux’s head, a passing cloud that rains for a moment, a frog in a new puddle, a kiss from a flower already open.
- 32 scenes written by hand, each with a short title said by CaliRoux, the flowers set at different heights on hills and rocks. New things one by one: a hill in between, wind with a big windsock, flowers up on rocks, apple trees to throw over, the cow, the pond, sand, a passing cloud, bunches watered in one splash, the giant watering balloon, and shorter dots. After three dry balloons a ghost hand shows the right pull.
- Erasing the progress in the parents’ space also erases the watering stars.

## 1.23.0

- New game, Tutu’s surprises, the gentle Kid version of Opencade’s Bombercade, with no bombs and no rivals: Tutu walks square by square around a little yard full of cartons and puts down a confetti box. It counts “3, 2, 1” with Tutu’s steps, then goes pouf: confetti flies out in a cross, shown beforehand in red dots, and opens the cartons it reaches. Kittens, balloons, apples and a teddy bear hide inside; when every surprise is found, the whole yard has a party.
- Turn by turn, no clock, no lives, nothing to lose: the box always comes back to Tutu’s pocket, a surprise is never lost, and a big “Wait” button moves the count on. Funny tries cost nothing: confetti all over Tutu (atchoo), a clown that pops out of an empty carton, confetti raining off the bricks, a snail or a duck that dances, a tiny “pfff” box that opens nothing, a face pulled at a wall.
- 32 scenes written by hand, each with a short title said by Tutu and the cartons drawing a shape (a house, a snake, a fish, a heart, a fir tree, a boat, a cat, a rocket, a star). New things one by one: brick walls, big cartons that need two poufs, flower beds Tutu walks around but confetti flies over, the big box, a strolling friend, a fan that blows the box one square, two boxes at once. After three boxes that open nothing useful, the best square shines.
- Erasing the progress in the parents’ space also erases the surprises stars.

## 1.22.0

- New game, Boubou’s trip, the gentle Kid version of Opencade’s Essaim, with no shooting and no enemies: Boubou flies a little round rocket up through space. The child touches one of five lanes and the rocket glides there, picking up stars and lost friends (a little rocket, a kitten, a robot) who line up behind it. When everything is picked up, the home planet appears and everyone gets off for a party.
- No clock, no lives, nothing to lose: what you miss comes back on the next pass, and after three misses its lane shines and it moves closer to the rocket. The sky slows down while a finger stays on the screen. Funny tries cost nothing: a soft rock (boing, the rocket spins), a sneeze in a dust cloud, a soap bubble, a comet that makes Boubou’s hair stand up, a bounce on the edge, a hug from a friend already aboard, a rainbow gate that only opens with a friend behind you.
- 32 scenes written by hand, each with a short title said by Boubou and the stars drawing a shape (a flower, a turtle, a fish, a boat, a house, a fir tree, a cat, a castle). New things one by one: friends, soft rocks, dust, bubbles, comets, star carpets that push sideways, the rainbow gate, a kind black hole that takes you round and out further on.
- Erasing the progress in the parents’ space also erases the trip stars. The offline cache budget grows to 480 kB to hold the whole Kid programme.

## 1.21.0

- New game, Lumi’s clouds, the gentle Kid version of Opencade’s Orbite, with no shooting and no enemies: a troop of grumpy clouds floats in the sky. The child touches a column, Lumi trots there and sends a big slow heart straight up. The cloud it reaches smiles, turns rainbow and flies away; when every cloud smiles, the sun comes out.
- No clock, no lives, nothing to lose. The sky stands still while a heart flies. Funny tries cost nothing: a heart that bounces on the Moon, slips between two clouds, gives a kiss to a cloud already smiling, makes the friendly bird spin, gets pushed against the edge by the wind; a raindrop on Lumi opens her umbrella; a helmeted cloud blushes at the first heart.
- 32 scenes written by hand, each with a short title said by Lumi and the troop drawing a shape (a smile, a boat, a fish, a heart, a star, a fir tree, a cat, a house). New things one by one: clouds that move one step per heart, clouds that sway, helmeted clouds, the bird, rain, clouds hiding behind others, a rainbow that cheers up the neighbours, wind. After three hearts that make no cloud smile, a good column shines in gold.
- Erasing the progress in the parents’ space also erases the clouds stars.

## 1.20.0

- New game, Lumi’s cubes, the gentle Kid version of Opencade’s Empilo: nothing falls by itself and there is no clock. A piece waits at the top; the child slides it over a column (or touches the column), can turn it with a big button, then lets go: it comes down gently and lands. A full row turns rainbow and flies away as butterflies.
- Soft cubes: a cube placed over an empty square slides into it, so the well never keeps a hole. The well never overflows either: when it is nearly full, a cloud blows the top row away. Funny tries cost nothing: “ooh ooh” in a hole, a piece too wide for the column, a dizzy piece turned four times, a cloud that sneezes. The next piece is shown, and the big “Swap” button takes the other one.
- 32 scenes written by hand, each with a short title said by Lumi: pieces of one to four cubes, turning from scene 6, a row already nearly full, drawings to light up at the bottom of the well (a house, a boat, a heart, a fir tree, a rocket, a fish, a castle, a star, a flower), chicks to free from under stones, a rainbow cube that fills the hole you touch, a sweet cube that lifts its whole column away. After three placings that help no goal, a good place shines in gold.
- Erasing the progress in the parents’ space also erases the cubes stars.

## 1.19.0

- New game, Boubou’s garden, the gentle Kid version of Opencade’s Dédale: Boubou walks a small maze of flowering hedges and picks up seeds; when the last seed is picked, flowers grow everywhere at once. Turn by turn: one step per gesture, and the “On my own” button lets him walk on to the next crossing.
- No chasers, no clock, no lives, nothing to lose. Friends stroll along a dotted path you can see (a butterfly, a hedgehog, a ladybird): meeting one is a funny try, a tickle or a hug. Funny tries also for a hedge (boing), a puddle, the brook, and a garden gate that says “not yet!”. A sun makes the friends dance and give a bonus seed.
- 32 scenes written by hand, each with a short title said by Boubou, the hedges drawing something every time: a house, a heart, a snail, a star, glasses, a castle, a fir tree, a boat, a mushroom, a moon, a big butterfly. New things one by one: friends, puddles, suns, a flower key for a little gate, a tunnel between two edges, a bridge over the brook, a carpet of leaves that slides. After three funny tries, the way to the nearest seed shines.
- Erasing the progress in the parents’ space also erases the garden stars.

## 1.18.0

- New game, Lumi’s nuggets, the gentle Kid version of Opencade’s Pépites: Lumi digs an underground garden square by square, picks up golden nuggets, then the burrow door opens and she goes home. Turn by turn: nothing moves until the child takes a step, then rocks and apples that are no longer held fall one square.
- Nobody is ever squashed, no lives, nothing to lose. A rock that falls on Lumi bounces off her helmet (bonk!) and rolls aside. Funny tries cost nothing: a rock too heavy to push, hard stone that goes bzzz, a sleepy worm that yawns, a splash, the door that says “not yet!”. A big free “Back” button undoes the last step, and no scene can ever get stuck, even without it.
- 30 scenes written by hand, each with a short title said by Lumi: falling rocks, rocks to push into holes, apples that roll down rocks, hard stone, water that flows into the tunnels you dig, sleepy earthworms that leave for an apple, giant nuggets that need two taps. After three funny tries, the next good step shines.
- Erasing the progress in the parents’ space also erases the nuggets stars.

## 1.17.0

- New game, Boubou’s rocket, the gentle Kid version of Opencade’s Alunir: Boubou flies a little round rocket that comes down very slowly towards the Moon and lands it on a starry pad. One gesture: press to puff and go up, let go to come down gently; slide a finger or touch the big arrows to drift sideways. No turning, no fuel, no clock.
- No crash, no explosion, no lives, nothing to lose. Touching down too fast, beside the pad, on a rock or in a crater is a funny try: the rocket bounces like a ball, Boubou’s eyes spin, a crater puffs dust and spits it back out, a green friend giggles, and the rocket rises a little so the child tries again. Speeds are always low and bounded: a child who touches nothing still lands in the end.
- 32 scenes written by hand, each with a short title said by Boubou: a pad to the side, rocks to go around, stars to catch on the way, a pad on top of a hill, wind shown by arrows, a pad that slides, two friends to visit in order, a tunnel through layers of rock, a little passenger to take home. After three funny tries, a golden arrow shows the pad and the rocket comes down slower.
- Erasing the progress in the parents’ space also erases the rocket stars.

## 1.16.0

- New game, Lumi’s bricks, the gentle Kid version of Opencade’s Briqueterie: a brick breaker without a paddle and without reflexes. A wall of coloured bricks hides a drawing; the child aims along a dotted line that shows the first bounce, Lumi throws the ball, it bounces, breaks what it touches and always comes back into Lumi’s arms. The drawing appears little by little and is shown big at the end.
- No clock, no paddle, no lost ball, no lives, nothing to lose. A throw that breaks nothing is a funny try: an iron brick that laughs, a jelly brick that wobbles, a cloud that sneezes, the ball landing on Lumi’s head, a dizzy ball, a boing in the grass.
- 32 scenes written by hand, each with a short title said by Lumi and its own hidden drawing (a sun, a house with a smoking chimney, a sleeping cat, a rocket, a snowman… and the five friends at the end): bricks that need two hits, iron bricks, sweet bricks that give two balls on the next throw, confetti bombs, bricks on wheels, jelly bricks, a coloured ball that goes through its colour. After three throws that break nothing, a good direction shows in gold.
- Erasing the progress in the parents’ space also erases the bricks stars.

## 1.15.0

- New game, Boubou’s necklace, the gentle Kid version of Opencade’s Collier: a necklace of coloured beads lies along a path, and Boubou throws the bead he holds where the child touches or aims along a long dotted line. Three alike that touch fly away as butterflies and the two ends meet again, sometimes in a chain. Every colour also carries a shape, and close colours never share a scene.
- The necklace never moves by itself and never grows: no clock, no hole that swallows it, no lives, nothing to lose. A bead that makes no line still goes in, and the bead at the end slips off the string and flies away. Funny tries: a bead that boings off the edge and comes back, one that knocks on a rock, one that wakes nobody, a tickle, a blush. The next bead is always a colour still on the necklace, and the big “Swap” button gives the other one.
- 32 scenes written by hand, each with a short title said by Boubou: bends and arches, chain reactions, a rainbow bead that goes with every colour, sleepy beads to wake with a line next to them, rocks that make the bead bounce, two necklaces, a necklace all around Boubou. After three throws that make no line, a good place on the necklace shines.
- Erasing the progress in the parents’ space also erases the necklace stars.

## 1.14.0

- New game, Lumi’s caterpillar, the gentle Kid version of Opencade’s Serpentin: a caterpillar eats every leaf of the garden, grows one ring per leaf, then crawls into its cocoon and comes out as a butterfly. It moves only when the child guides it (slide a finger, touch a big arrow or the next square): no clock, nothing moves by itself.
- No lives, nothing to lose, never stuck. Bumping into the edge, a stone, a flower, a puddle or its own body is a funny try that changes nothing, and the caterpillar can always turn round with the big “I turn round” button (its head becomes its tail). A free “Back” button undoes the last step.
- 32 scenes written by hand, each with a short title said by Lumi: stones, turning round, flowers to sniff and not to eat, puddles, a sweet leaf that grows two rings, an apple that shrinks it, a tunnel under the hedge, a bridge to cross over its own tail, and leaves to eat in rainbow order. After three funny tries, the next good step shines.
- Erasing the progress in the parents’ space also erases the caterpillar stars.

## 1.13.0

- New game, Boubou’s boxes, the gentle Kid version of Opencade’s Caisses: Boubou tidies his toys by pushing toy boxes onto their places in the garden. He can also pull a box, so a box stuck in a corner always comes back out: no scene can ever get stuck. A big free “Back” button undoes the last step, as often as wanted.
- No clock, no step limit, no lives, nothing to lose. A wrong step is a funny try that changes nothing: the box bonks the wall and rolls its eyes, two boxes are too heavy, Boubou bumps his nose or stubs his toe, a toy shakes its head at the wrong place, a splash at the pond, a pull on nothing and Boubou sits down on his bottom.
- 32 scenes written by hand, each with a short title said by Boubou: pulling, places with a toy drawn on them (ball on ball, teddy on teddy), a pond, a conveyor belt, a door opened by a button, ice where a box slides to the wall, a hole to fill with a box to walk over. After three funny tries, the next good step shines.
- Erasing the progress in the parents’ space also erases the boxes stars.

## 1.12.0

- New game, Lumi’s crossing, the gentle Kid version of Opencade’s Traverse: a little one crosses roads, rivers and rails to reach Lumi. It is turn by turn: nothing moves until the child takes a step (slide a finger, touch a big arrow or the next square), then cars, logs and water lilies move one notch, so the child always sees what comes next.
- No clock, no lives, nothing to lose. A wrong step is a funny try and the world waits: a car honks and brakes, a truck goes pouet, a slow tractor nudges, a duck bumps, the train whistles at its lowered gate, a splash in the river, a water lily that dives, a log about to leave the board. The little one hops back to the square before and nothing is lost.
- 34 scenes written by hand, each with a short title said by Lumi: two-way roads, a long truck, a slow tractor, logs that carry, water lilies that dive in turn, a train announced by its gate, a friend to fetch, an apple to pick on the way, a red light to touch, and a “I’m watching” button that lets the world move without stepping. After three funny tries, the first step of a shortest way pulses.
- Erasing the progress in the parents’ space also erases the crossing stars.

## 1.11.1

- A game opened from the bottom of the home page now shows its first levels: the level picker used to open scrolled down to the last, locked levels.

## 1.11.0

- New game, Lumi’s sweets, the gentle Kid version of Opencade’s Gourmandises: swap two neighbouring sweets by sliding a finger or with two touches; three alike in a line jump into Lumi’s jar. Every colour also carries a shape (heart, diamond, star, square, round, berlingot), and close colours never share a scene.
- No clock, no move limit, no lives, nothing to lose. A swap that makes no line is a funny try and leaves the board as it was: two sweets bump heads, leapfrog, blush, a friend is tickled, a wrapper crinkles, a sugar cube is too heavy, chocolate is sticky. The board never gets stuck: with no swap left, it mixes itself.
- 32 scenes written by hand, each with a short title said by Lumi: a rainbow sweet that takes a whole colour, wrapped sweets that pop their neighbours, sugar cubes that melt in two, a cherry and a teddy bear to bring down, chocolate that spreads gently, and boards shaped as a heart, a house, an hourglass, a cake, an arch and a rocket. After three tries that make no line, a good swap pulses.
- Erasing the progress in the parents’ space also erases the sweets stars.

## 1.10.0

- New game, Boubou’s bubbles, the gentle Kid version of Opencade’s Bubble Lab: aim with a finger along a long dotted line and throw coloured bubbles at a hanging cluster. Three of a colour that touch fly away as butterflies, and whatever no longer hangs falls gently and grows into flowers. Every colour also carries a shape (heart, diamond, star, square, circle, triangle), and close colours never share a scene.
- No clock, no lives, no ceiling coming down, nothing to lose. A throw that changes nothing is a funny try: boing on the empty ceiling (Boubou scratches his head), a dizzy bubble after many bounces, a friend who waves, a cloud that sneezes, two bubbles that kiss, a face pulled at the wrong colours.
- 32 scenes written by hand, each with a short title said by Lumi or Boubou: a rainbow bubble that goes with every colour, sleepy clouds that float away, a chick, a ladybird and a snail to free from their bubbles, ice bubbles that melt in two throws, a swinging cluster, planks to bounce on. After three throws that change nothing, a golden line shows a good throw.
- Erasing the progress in the parents’ space also erases the bubbles stars.

## 1.9.0

- Lumi’s walk, new levels written as scenes: 52 scenes, each with a short title Lumi says (“A little rabbit is lost”, “The little ones want to see the sea”…) and its own strong moment. Eight sceneries: meadow, autumn, beach, mountain, forest, snow, rain and night.
- New things on the path, all waiting for a touch, never for a clock: a lost rabbit, hedgehog or duckling who follows the troupe to the door, a sleeping bear to tickle, a leaf boat, a flower that lowers a castle drawbridge (even from another floor), a dark cave lit by a jar of fireflies, balloons to float over a tall rock, a bouncy mushroom, a rainbow fork full of treats (the tasty way or straight on), treats to pick into a basket, puddles to splash in and piles of leaves.
- Wrong jobs are now tried for real, and they are funny: a tunnel dug over a ditch ends in a splash, a bridge against a wall folds up like an accordion, a ladder over a ditch becomes a seesaw… twelve little scenes, one for each obstacle and wrong job. Then the little one simply waits again: nothing is lost and they cost no star.
- Harder choices: once two jobs are known, every known job is offered (three or four buttons), not only the right ones. The right one shines and Lumi names it after three tries on the same obstacle, or after about 24 seconds; only that help lowers the stars.
- Progress: the levels changed, so the walk keeps its stars under a new key. As many levels as were open stay open; erasing the progress in the parents’ space erases it too.

## 1.8.0

- New game, Lumi’s walk: Lumi’s five little ones walk from a trapdoor to a rainbow door. In front of a ditch, a wall, soft earth or a step too high, they wait at the edge, never fall; the child touches the one who waits and gives it its job: a bridge, a tunnel, a hole or a ladder. No clock, no lives. A wrong job only makes it shake its head; after two, Lumi names the right one. 52 levels: twelve drawn by hand bring in the jobs one by one, forty generated and checked by a solver go up to four obstacles over three floors, in four sceneries.
- Erasing the progress in the parents’ space also erases the walk stars.

## 1.7.1

- Tutu’s hiding places: the objects now belong to the landscape. They stand on its ground (sand, meadow, bridge, pier, rocks) instead of floating in the sky or on water, get smaller with distance, cast a soft shadow and take the colour of the light around them; the hidden ones are half behind a piece of the painting itself instead of a green tuft or a white cloud. More than half of every object to find still shows.

## 1.7.0

- New game, Tutu’s hiding places: objects hide in the painted landscapes, some half behind tall grass or a cloud, and the child touches the ones shown in the list. 12 levels, from 3 objects to find among 2 decoys up to 8 among 14, smaller and more often hidden. After three misses in a row, one target shines. Works offline.
- Erasing the progress in the parents’ space now also erases the snack and hide-and-seek stars.

## 1.6.8

- Tutu’s drums: 8 new levels, from 9 to 16: longer repetitions, an eight-beat rhythm, a new melody mode where both the drums and their long/short spacing count, and revision rounds mixing repetition, rhythm and melody. Levels 1 to 8 are unchanged and keep their stars.

## 1.6.7

- Pestouille’s puzzle: 8 new levels, from 9 to 16, from 9 to 24 pieces (wavy 3×3, then 4×3, 4×4, 5×4 and 6×4 boards); each new size comes first with the eye button, then without any picture to peek at. Levels 1 to 8 are unchanged and keep their stars.

## 1.6.6

- Pestouille’s path: 8 new levels, from 9 to 16. The path now snakes through whole columns (27 to 51 cells on 9×7 and 9×8 boards), up to six optional stars hide farther in dead ends, and from level 13 there is no bulb: the child finds the way alone. Levels 1 to 8 are unchanged and keep their stars.

## 1.6.5

- CaliRoux’s tidy-up: 8 new levels, from 9 to 16. Five or six objects per question, all three shapes at once, then mixed colours that no longer help: every box holds several colours, and the odd one out wears a colour of its family. Levels 1 to 8 are unchanged and keep their stars.

## 1.6.4

- Lumi's patterns: 10 new levels, from 11 to 20. Four-symbol patterns only (AABC, ABAC, ABCD), a new countdown of dots, holes in longer patterns, two holes filled from left to right and two-item continuations, with up to five choices. Levels 1 to 10 are unchanged and keep their stars.

## 1.6.3

- Tutu's sounds: 10 new levels, from 11 to 20. More letters or pictures to choose from (up to six), sound-only questions with five and six letters, and sorting four pictures into three letter boxes whose sounds are never close. Levels 1 to 10 are unchanged and keep their stars.

## 1.6.2

- CaliRoux's shapes: 10 new levels, from 11 to 20. Four colours at once, an odd one out (also hidden among look-alike shapes), shape + colour + size together, six choices with two near misses of each kind, sizes that never give the answer away, sorting four pieces into three or four boxes, and a mixed review. Levels 1–10 are unchanged.

## 1.6.1

- Lumi's cards: 7 new levels, from 8 to 14. Picture-and-shadow pairs on bigger boards, a 4×6 board of twelve pairs that still fits a phone without scrolling, and a new mode where both cards are shadows and only the outline tells them apart. Levels 1–7 are unchanged.

## 1.6.0

- Twice as many levels, published one game at a time. Boubou's baskets: eight harder levels, 8 to 16. Count, fill and compare larger quantities (6 to 10); wrong cards that are only one away; baskets that differ by one; count one kind of object among ten of two kinds; and a mixed review of everything. The first eight levels and their rounds do not change.

## 1.5.2

- Boubou's studio: the eraser reaches a hair past its brush width, so erasing a mark along the same path no longer leaves a faint ghost line along its edges.

## 1.5.1

- Boubou's studio: the eraser now removes only what the child painted with the brush. It used to be a white brush, so it also wiped the model's outlines; now the outlines, the ink and the coloured zones stay, and a mark drawn after the eraser shows again. Old pictures that were flattened with white eraser marks show what lies beneath them.
- Boubou's studio: brush marks now move with the picture like the coloured zones do. A mark drawn on a wing flaps with the wing, a mark on an ear wiggles with the ear, and the rest follows the whole picture.

## 1.5.0

- Boubou's snack: 100 new levels, from 17 to 116. Seven kinds of rig take turns (one string, two strings, a slack string, a hook, a bubble that lifts the sweet to Boubou, a bubble that catches it on the way down, four strings), from one gesture to three. Every level is checked by the solver: finishable, three stars reachable, timing forgiving for small hands (at least ten steps either way), nothing happens without a gesture, and no new level plays like another one, even shifted sideways.

## 1.4.0

- Pestouille’s path: a painted signpost, drawn by the author, now stands at the start of every maze, on the border next to the start square, and points the way of the first step: right on the first two levels, down or up on the later ones (turned a quarter, or mirrored for a path leaving to the left). It sits outside the board, so it never covers a square or Pestouille, and taps on it do nothing.
- The signpost is a small WebP (17 kB) fetched only when a maze opens, never by the home or level screens; until it arrives, and offline before a first visit, a simple drawn signpost shows in its place. Once seen it stays on the device for offline play, kept out of the offline bundle like the painted puzzle scenes.

## 1.3.1

- Tooling: code review now runs on oxlint with its type-aware companion `oxlint-tsgolint`, in place of ESLint and typescript-eslint, which do not accept TypeScript 7. `.oxlintrc.json` keeps the same rules as before, generated from the ESLint configuration it replaces: the type-aware checks (forgotten promises, `any` spreading, unsafe template and `+` operands…) and the engine purity rule (no `Math.random`, `Date` or DOM globals in `src/engines`). Only `no-octal` and `no-dupe-args` are gone, both already syntax errors in ES modules.
- Tooling: TypeScript 7.0.2 (was 6.0.3); `npm run typecheck` is still `tsc --noEmit` and takes about a second. No code change was needed. Dependabot no longer holds back TypeScript major versions.
- CI: browser tests run only for what a change touches (the touched game's specs, the games importing a changed shared module, or one short test per game when the impact cannot be determined), never the whole suite. `scripts/e2e-impact.js` computes the selection, the same locally and in CI; `npm run test:impact` fails when a spec file belongs to no group.

## 1.3.0

- Pestouille’s puzzle: six new painted scenes, cut from the author’s own Pistouille landscapes, join the six drawn scenes: Boubou in the zen garden, CaliRoux in the Ardennes forest, Pestouille at the fiery volcano, Tutu on the tropical islands, Lumi in the starry galaxy and CaliRoux with Tutu in the spring valley. Each guide stands in front of the painting, as in the other scenes, and every scene has French and English names.
- Each painting is a small WebP (35–56 kB) fetched only when a puzzle shows it; until it arrives, a simple drawn version of the same landscape is shown and the puzzle plays the same. Once seen, a painting stays on the device for offline play. The installed app itself does not grow: the paintings are kept out of the offline bundle.
- Parents’ space: a “Donner mon avis” link, behind the adult question like every way out of the app, opens the game's public feedback forms in a new tab (`rel="noopener"`). Nothing is sent from the app, and no tracker is involved.
- Two short French feedback forms (“Quelque chose ne marche pas”, “J'ai une idée”) and a `CONTRIBUTING.md` explaining how to report.

## 1.2.0

- Parents’ space: a new “My other games” entry lists the author’s three other games (Opencade, TicTac, Petit Astronome), each with its icon and one sentence. Like every way out of the app, it sits behind the adult question; a tap opens the game in the same tab.
- The list and its icons ship with the app, so it still shows offline; nothing is requested from the network.

## 1.1.0

- Add **Boubou’s snack**, an eleventh game for ages 4–8: a sweet hangs from strings, and cutting them with a finger lets it fall into Boubou’s mouth. A tap cuts the closest string, a swipe every string it crosses; touching the sweet itself cuts nothing. Bubbles lift the sweet until they are popped, hooks catch it when it passes within reach, and slack strings catch it on the way down.
- Sixteen levels, each proven by an exhaustive solver over every cut and pop on a fixed time grid: finishable, three stars reachable, nothing happens without the child, and the reference plan tolerates timing errors. Deterministic fixed-step physics; a missed sweet floats away and the level starts again by itself, with no lives and no timer. Best stars are kept on the device and unlock the next level.
- Boubou’s studio: the paper behind each model takes a colour like any zone; the brush now paints over the coloured model, whose lines stay on top; a blank page joins the ten models and opens with the brush; a new model starts on fresh paper.
- Boubou’s studio: the sheet in progress is kept on the device and comes back after leaving the studio or reloading the page; the picture can be saved as a PNG file on the device, with no network.
- Boubou’s studio: every model has a pre-authored animation (wings that flap, a tail that wags, a rocket that takes off, a door that opens…) in which only the child’s colours change. Reduced motion shows it still.
- Saved works move to a second format; works saved by earlier versions keep exactly what the child saw.
- Home: the game cards no longer fade out and back in each time the home screen appears, which looked like flickering on a light screen; the small guides on the cards stay still while the landscape cast keeps its gentle motion.

## 1.0.1

- Reserve two explicit text lines for game instructions, encouragements and feedback, and space for the studio stamp; wrap text without clipping. Keep sorting pieces at their grid origin during touch activation.
- Measure gentle returns relative to the original parent after finite motion, with a bounded half-pixel tolerance and no residual transform. Add target, instruction and feedback geometry regressions after an error and a hint in all five drag games, using both default and wider fallback typography. Browser execution awaits CI.

- Wait for finite gesture feedback before recording pattern positions, then poll for strict state equality after cancellation. Replace fixed gentle-return delays with bounded animation and exact geometry checks in shape, sound and sorting regressions; verify that no drag transform remains.

- During a memory mismatch, a hidden-card touch closes both cards and opens its target immediately; touching either visible card only closes the pair. Preserve move counts and accidental-double-touch protection.
- Redraw all ten colouring sheets with rounded contours, smiling faces, recognisable guide features and large colourable object details, with 8–20 closed regions per sheet.
- Add handwritten memory transition oracles, controlled-clock touch regressions, guide-feature identifiers and geometric smile/eyebrow checks. Preserve existing geometry, colouring and history checks. Test suites and visual capture review await orchestrator execution.

## 1.0.0

- Complete the ten-game catalogue with Boubou’s studio: ten procedural colouring drawings and calm free finger drawing, twelve bilingual spoken colours, white eraser and three brush sizes.
- Add forty undo/redo steps, confirmed clearing, bounded simplified geometry and versioned compact local artwork serialization.
- Add a twelve-work local gallery, Boubou’s voluntary completion stamp without stars, tolerant corruption handling, storage-failure feedback and confirmed parental gallery erasure. No artwork leaves the phone.
- Reuse shared activation, viewport coordinate conversion, primary pointer capture, local speech, read-only observations and event diagnostics.
- Author independent engine, gallery, language, responsive geometry, immediate-touch and 300-point two-finger browser regressions; optional studio and refreshed catalogue captures await orchestrator execution. No test runner or browser was launched during authoring.

## 0.10.0

- Add Tutu’s drums: eight seeded levels of repetition, generous short/long rhythm imitation and free eight-beat composition with playback.
- Give six shaded instruments distinct shapes and quiet pentatonic WebAudio notes; lights keep play available with sound muted or unavailable. Respect reduced motion and background cancellation.
- Add an explicit shared activation exception for musical pointerdown, rapid beats and simultaneous fingers. Reuse viewport coordinates and bounded event history.
- Slow demonstrations after mistakes, hint after two errors, adapt sequence length and preserve independent best stars and unlocks.
- Author 300-seed engine tests, synthetic rhythm boundary tests, fake audio/speech tests, DOM light oracles, noisy touch, responsive painted-size checks and optional captures. Test suites and captures await orchestrator execution.

## 0.9.0

- Add CaliRoux’s tidy-up: eight seeded levels for colour, shape, size, category, three bins, two criteria and a unique odd one out, with 180 bilingual everyday object variants.
- Validate disjoint sorting and occupied bins; prevent colour-only shortcuts and require both clues for combined rules. Count hints per object, return wrong drops softly and reuse common stars, unlocks, local voice and isolated save records.
- Reuse shared touch activation and coordinate helpers, inclusive 24 px snapping, selected-object bin keys, read-only snapshots and event history. Verify selection-aware double-continuation pattern activation keys at zero elapsed time.
- Add independent 300-seed engine oracles, zero-delay activation regressions, per-rule browser sessions, noisy mobile gestures, actual painted-size and responsive overflow checks, plus two optional captures.
- Version 0.9.0. Tests and captures await orchestrator execution; no test runner or browser was launched during authoring.

## 0.8.0

- Add Lumi’s patterns: ten seeded levels covering AB, AAB, ABB, ABC, AABB, ABCD, middle gaps, two ordered continuations and growing dot groups.
- Validate periodic answers against every compatible period up to four. Randomize answer positions without triples; use wrong-rank and outside-motif distractors with shape or dot-count differences beyond colour.
- Reuse shared touch activation, drag coordinates, local bilingual speech, soft audio, rewards and isolated best-score persistence. Add a pale rainbow, two-error base-motif hints and reduced-motion empty slots.
- Author independent 300-seed unit oracles, complete-mode browser sessions, noisy mobile gestures, responsive painted-size checks and two optional captures. Unit tests, browser tests and screenshots await orchestrator execution; no test runner or browser was launched during authoring.

## 0.7.1

- Correction : deux images posées rapidement dans la même boîte sont désormais toutes deux acceptées.

## 0.7.0

- Give Boubou a softly shaded cream coat, dark eye patches, paw pads, bamboo and fruit basket; CaliRoux a warm red coat, white face mask and striped plume; Pestouille a red coat, cream belly, curved gold horns, veined green wings and book; Tutu a warm face, pink flower and layered tutu; Lumi a rainbow mane, blue eyes, twisted gold horn and star.
- Add per-instance radial paint servers, ground shadows, bright eyes, expressive brows and coloured outlines, keeping the character API and reduced-motion drawing stable.
- Enrich the home panorama with layered hills, luminous clouds, trees and flowers. Add discreet peripheral bamboo, night-sky, autumn, jungle, castle and meadow decorations to the six games.
- Give cards and buttons gentle depth, a pressed state, a short entrance and a waving guide with reduced-motion support. Keep responses at least 72 px, including four-column memory grids on narrow phones.
- Shade fruit, shape, memory, sound and puzzle illustrations without changing their silhouettes, measured sizes, identifiers or geometric signatures. Outline prompts and memory shadows stay solid.
- Add SVG validity, paint-server isolation, calculated text contrast and generated precache gzip-budget tests. Canonicalize only instance namespaces in exact character comparisons; extend the sound SVG vocabulary for gradient definitions. Extend mobile captures to the entire catalogue, puzzle and path screens.
- Version 0.7.0. Unit and browser suites await orchestrator execution; neither suite nor a browser is run during this beauty pass.

## 0.6.0

- Add Pestouille’s path: eight seeded perfect mazes, finger tracing with exact cell interpolation, wall stops, backtracking, keyboard arrows and three-cell hints.
- Add procedural destinations, optional stars and a completion medal; preserve separate best stars and medals with safe save migration.
- Reuse screen-to-zone conversion, local speech, synthesized sound, unlocking and the read-only observation hook. Existing games’ rules are unchanged; only shared catalogue count assertions change.
- Add independent 300-seed topology, state, interpolation, help, rewards, language and storage tests; browser DOM maze solvers, noisy mobile gestures, responsive measurements and optional start/finish captures. Unit and browser suites await orchestrator execution.

## 0.5.0

- Add Pestouille’s puzzle: eight seeded levels, six procedural scenes, complementary SVG curves, gentle snapping and nonpunitive bounded drops.
- Add primary pointer capture, noisy touch support, 16 px keyboard movement, optional model, idle hints, speech, chimes and reduced-motion celebration.
- Keep separate best puzzle stars with safe migration and shared unlocking conventions. Puzzle rewards count assistance rather than question answers.
- Add independent seeded geometry, state, SVG, i18n and persistence tests; complete drag and noisy mobile suites, responsive painted-size checks and optional start/finish captures. Browser and unit suites await orchestrator execution.
- Update only generic registry and home game-count expectations. Other games’ rules and tests are unchanged.

## 0.4.0

- Add Tutu’s sounds: ten levels, four modes, uppercase and lowercase, native French and English lexicons with twenty letter families and sixty words each.
- Add seeded pure rounds, conservative sound-neighbour exclusions, two-error spoken/visual hints, native SVG pictures and touch sorting with a keyboard alternative.
- Reuse the common rewards and preserve independent sounds progress with safe save migration; existing game engines and rules are unchanged.
- Add independent lexicon, SVG, phoneme, seeded, session, reward, i18n and persistence tests, two browser suites and two optional captures. Tests await orchestrator execution.
- Extend generic catalogue/home expectations from three games to four; existing game tests are unchanged.

## 0.3.0

- Add CaliRoux's shapes: ten levels recognizing eight shapes, eight colours, combinations and sizes, then sorting into two or three colour boxes.
- Add seeded pure questions, conservative colour exclusions, spoken French agreement and English adjective order, outlined SVG prompts, two-error hints and gentle touch dragging with snap assistance.
- Reuse counting's reward and unlocking functions without changing either existing game's rules. Keep separate shape records with safe migration.
- Add independent seeded, state, geometry, language and persistence tests, complete-mode browser and noisy-finger suites, and two optional captures. Tests await orchestrator execution.
- Update generic catalogue and home assertions for three playable games; counting and memory tests are unchanged.

## 0.2.0

- Add Lumi's cards: six progressive memory levels, an optional picture–shadow level, sixteen distinct procedural SVG silhouettes and bilingual spoken card names.
- Add deterministic shuffled boards, short introductory previews, gentle repeated-miss hints, soft matched-pair chimes and one-to-three-star completion.
- Fit twenty large touch cards on a phone without scrolling; respect reduced motion and expose detached board/card geometry through the observation hook.
- Preserve independent best scores and unlocks for each game while reading existing counting saves.
- Add seeded engine, distribution, reward, SVG, language, persistence, click and noisy-touch tests, plus two optional screenshots. Tests await execution by the browser/test orchestrator.
- Qualify existing counting, offline and screenshot game selectors now that the home has two playable cards; counting rules are unchanged.

## 0.1.0

- Introduce Opencadkid, a French-first, bilingual, touch-oriented educational collection.
- Add Boubou's baskets: eight levels of counting, filling and comparison, deterministic pure engines, hints and gentle rewards.
- Add five procedural SVG guides, illustrated home, speech, synthesized sounds and adult-gated settings and sister-app link.
- Store progress locally; support offline installation with reproducible panda icons.
- Add unit and browser test suites, pinned CI and Pages workflows, and specifications for nine future games.
