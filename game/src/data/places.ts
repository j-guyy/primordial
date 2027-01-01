/**
 * Where each level takes place, on the Earth of its time. The maps and the positions come from tools/earth.py.
 *
 * Heights: Scotese and Wright 2018, PALEOMAP (doi.org/10.5281/zenodo.5460860, CC BY 4.0), the maps for 540, 500, 505, 520, 480, 470, 445, 430, 425, 420, 405, 380, 360 (twice), 325, 320, 280, 255 and 250 million years ago.
 * Positions and today's coastline: the plate model made with them (doi.org/10.5281/zenodo.10596610). Other models differ, by several
 * hundred kilometres or more this far back, so the latitudes are a reconstruction and not a measurement.
 *
 * Today's coastline is moved back in one piece, as a guide for the eye. For Europe that is far from true: most of it joined much later, and only the north and
 * east belonged to Baltica. The depth given for Kinnekulle only colours the water; no source gives one in metres. For North America, its western parts really joined later, and
 * the rocks of the Burgess Shale were pushed inland when the Rockies rose, so the spot lies further out than the outline suggests.
 *
 * Chengjiang: this model puts it at 35.5 N. Rock magnetism puts it at about 13.6 S (doi.org/10.1029/2026JB035049), so the words on the way down say that it is not settled.
 * Its depth only colours the water; no source gives one that all agree on.
 *
 * Nilpena: about 555 million years old. The height maps and the plate model stop at 540, so that map is used, and the words say so. It puts the spot at 16 N. Another model, Merdith and others 2021 (doi.org/10.1016/j.earscirev.2020.103477), which does go back to 555, puts it at 4 N.
 * The map has a sea 150 m deep there, where the rocks show a floor within reach of light and storms, so the depth is set by hand and only colours the water.
 *
 * Fezouata: this model puts it at about 75 S; others give 65 to 74 S, so the words say that estimates differ. Its depth is estimated at 30 to 150 m; 70 is used.
 *
 * Zapla: the map for 470 million years ago. This model puts it at about 42 S; another (Merdith and others, 2021) at 28.5 S, so the words say that it is not settled. The coarse map has land 750 m high there, where the rocks show mud
 * between the tides, so the height only tells the way down that it lies on land, and the flat is drawn in ui/globe.ts.
 *
 * Qujing: the map for 425 million years ago; another model puts it at about 2 S, so the words say that it is not settled. The coarse map has low land there, so the depth is set by hand, and only
 * colours the water: the study of the rocks says below low tide, and gives no metres.
 *
 * Texas: the map for 280 million years ago. The bones at Craddock are some 283 to 274 million years old; 280 lies within that and has a map of its own. The coarse map has shallow sea there, where the rocks show a
 * river plain near a coast, so the height is set by hand, and the last stretch of the way down, over the plain, is drawn in ui/globe.ts.
 *
 * Madagascar: the map nearest to 256 million years ago. The age of the rocks is not measured directly, and the lake is too small for the map, so its shores, its depth and the walls of the valley are made up.
 *
 * South Africa: the map for 250 million years ago, the nearest to 252. The model puts the spot at 63.5 S. The river, its banks and how far the plain was bare are made up after the rocks, and the height only tells the way down that it lies on land.
 *
 * Herefordshire: the map for 430 million years ago, with England and Wales moved as one block. It has an island there, where the rocks show a sea floor below the light, 100 to 200 m deep, so the depth is set by hand
 * (the finders, in American Scientist; the address is with the ending, in herefordshire-burial.ts).
 *
 * East Greenland: the map for 360 million years ago puts it at 1.5 S. A study of these rocks puts it at 15 S (Marshall and others, 2020, doi.org/10.1007/s12549-020-00448-x, after Torsvik and Cocks), about 1000 km from the sea, so the words say that it is not settled. The coarse map has high
 * mountains there, the remains of the Caledonian range; the river plain lay in a basin among them, so its depth is set by hand and only colours the water.
 *
 * Cleveland: the map for 360 million years ago, the nearest to its 361. It has a sea about 140 m deep there. Estimates for the real one differ widely, so the depth only colours the water.
 *
 * Gogo: the map for 380 million years ago. Australia is moved with its old western block; its east was still being added to then.
 *
 * Rhynie: the map for 405 million years ago, the nearest to its 407, with Britain moved with the block that Rhynie stands on. England was still partly apart from it, so that end of the coast lies out at sea.
 * The map puts it at 25 S. Magnetism in lava near Oban, 425 to 419 million years old, gives 25.5 to 26 S (Piper and others, 2025, doi.org/10.1017/S0016756824000463, which also quotes 16 S from rocks about 408 million years old
 * at Comrie, Turnell 1985, close to a great fault that may have turned them). Studies of Rhynie itself say 25 S (Wellman 2018, doi.org/10.1098/rstb.2016.0491) and 28 S. Two other plate models, Merdith 2021 and Golonka, give 21 and 7 S.
 * It lay in a small valley among worn-down mountains, with a river flowing north and an old lava flow (Wellman 2018). The coarse map only has the edge of the mountains, so the valley is drawn by hand, in ui/globe.ts.
 * The oldest land community kept so well: Edwards and others, 2018 (doi.org/10.1098/rstb.2016.0489).
 *
 * Bear Gulch: the map for 325 million years ago, the nearest to its 326. The model puts it at 4.4 N; the scientists who describe the site say 10 to 12 N, so the words say that it is not settled. The coarse map has open sea 100 m deep there,
 * where the rocks show a bay at most about 30 m deep, so the depth is set by hand and only colours the water.
 *
 * Joggins: the map for 320 million years ago, the nearest to its 318. The model puts it at 8.5 S. The coarse map has mountains there, more than 1000 m high, where the rocks show a wet plain with rivers near a coast, so the height is set by
 * hand, and the last stretch of the way down, over the forest, is drawn in ui/globe.ts.
 *
 * Shells and soft bodies in the Ordovician: the sources are in tours.ts.
 *
 * Our guesses: the colours of the land, the clouds, the fine shape of every coast, and the time of day.
 */
import type { PeriodId } from '../periods/period.ts';

export interface Place {
  /** File name of the map in public/earth. */
  map: string; age: string; name: string; today: string;
  /** The level it belongs to, when it was, in millions of years ago, and what the title says about it. */
  level: PeriodId; million: number; scene: string;
  /** Where the spot lay then, in degrees. */
  lat: number; lon: number;
  /** Depth in metres that the water near the spot is coloured by, where the level knows better than the coarse map; 0 to follow the map, and below 0 for land that high. */
  depth: number;
  /** It lies on dry land: the fall ends over a valley with hot springs, and through steam instead of water, over a red plain with a dry river, and through dust, over a swamp forest, and through its mist, over a forest that a river has flooded, over a lake between steep walls, over mud by the sea, over a valley that is drying out, and through dust, or over a bare red mudflat. */ ground?: boolean | 'red' | 'wood' | 'flood' | 'lake' | 'shore' | 'dust' | 'mud';
  /** Which side the camera swings in from, in radians: 0 is from the south, positive from the east. */
  side: number;
  /** Colours just under the surface, above and below, for the moment of going in. On dry land, those of steam over warm ground. */
  water: [string, string];
  /** Lands to name while the whole Earth is in view. */
  lands: { name: string; lat: number; lon: number }[];
  /** What is said on the way down: when, in seconds, and the words. */
  words: [number, string][];
}
export const PLACES: Record<string, Place> = {
  nilpena: {
    map: 'nilpena.png', age: 'About 555 million years ago', name: 'Nilpena', today: 'Today: dry hills in a national park in the Flinders Ranges, South Australia', level: 'nilpena', million: 555, scene: 'A sunlit sea floor under a skin of microbes, home to some of the oldest known large animals, in what is now South Australia.', lat: 16.01, lon: -161.84, depth: 15, side: 1.05, water: ['#4f9a8c', '#123a36'],
    lands: [{ name: 'Gondwana', lat: -30, lon: -172 }, { name: 'South China', lat: 32, lon: 158 }],
    words: [
      [0.5, 'This is the Earth long before the first shells and the first fish. On land, nothing stands taller than a crust of microbes.'],
      [4.2, 'The glowing line is the coast of today’s Australia. No map reaches back quite far enough, so this one is about 15 million years too young.'],
      [9.2, 'Our spot lay in the warm north. How far from the equator is not settled: one map says 16 degrees, another 4.'],
      [12.8, 'We are going to a shallow sea floor that is soft and alive. Some of the oldest known large animals lie on it, and nobody hunts them.'],
    ],
  },
  chengjiang: {
    map: 'chengjiang.png', age: 'About 518 million years ago', name: 'Chengjiang', today: 'Today: hills near Kunming in Yunnan, China', level: 'chengjiang', million: 518, scene: 'The muddy front of a river delta, rich in food and shaken by floods, in what is now China.', lat: 35.53, lon: 162.09, depth: 40, side: 1.1, water: ['#8a9a5a', '#2c2a14'],
    lands: [{ name: 'Gondwana', lat: -40, lon: -150 }],
    words: [
      [0.5, 'This is the Earth early in the Cambrian. In the sea, most of the great groups of animals have just appeared.'],
      [4.2, 'The glowing line is the coast of today’s Asia. Its parts were still scattered. This one is South China.'],
      [9.2, 'Where it lay is not settled. This map puts it north of the equator. Magnetism in the rocks says south of it.'],
      [12.8, 'We are going to the mouth of a river. Its floods bury animals in fine mud, down to their gills.'],
    ],
  },
  burgess: {
    map: 'cambrian.png', age: 'About 505 million years ago', name: 'The Burgess Shale', today: 'Today: mountains in British Columbia, Canada', level: 'cambrian', million: 505, scene: 'Dim, calm water over soft mud at the edge of the deep, in what is now Canada.', lat: 1.31, lon: -79.51, depth: 0, side: 1.15, water: ['#1d5a63', '#071d22'],
    lands: [{ name: 'Laurentia', lat: -17, lon: -72 }, { name: 'Siberia', lat: -9, lon: 2 }, { name: 'Baltica', lat: -50, lon: -10 }, { name: 'Gondwana', lat: -66, lon: -110 }],
    words: [
      [0.5, 'This is the Earth of the Cambrian. The lands are bare rock and sand, and nearly all animals live in the sea.'],
      [4.2, 'The glowing line is the coast of today’s North America. It lay on its side, mostly south of the equator, with much of it under shallow sea.'],
      [9.2, 'We are going to its far edge, where the shallow sea drops away into the deep ocean.'],
      [12.8, 'The mud down there will one day be the Burgess Shale, high in the Rocky Mountains.'],
    ],
  },
  orsten: {
    map: 'orsten.png', age: 'About 498 million years ago', name: 'Kinnekulle', today: 'Today: a flat-topped hill by a lake in southern Sweden', level: 'orsten', million: 498, scene: 'Airless mud under a storm-stirred sea, where most animals are about the size of a grain of sand, in what is now Sweden.', lat: -40.76, lon: -21.82, depth: 60, side: -1.1, water: ['#5f8f7c', '#1c2a20'],
    lands: [{ name: 'Baltica', lat: -50, lon: -10 }, { name: 'Laurentia', lat: -17, lon: -72 }, { name: 'Siberia', lat: -9, lon: 2 }, { name: 'Gondwana', lat: -66, lon: -110 }],
    words: [
      [0.5, 'This is the Earth late in the Cambrian. Nearly all animals still live in the sea.'],
      [4.2, 'The glowing line is the coast of today’s Europe. Only part of it was one land then, called Baltica, far in the south.'],
      [9.2, 'We are going to a shallow sea that covers it, over what is now Sweden. Storms reach the bottom.'],
      [12.8, 'The mud down there is black and has almost no air in it. The life we are looking for is mostly about the size of a grain of sand.'],
    ],
  },
  fezouata: {
    map: 'fezouata.png', age: 'About 478 million years ago', name: 'The Fezouata sea', today: 'Today: stony desert near Zagora in southern Morocco', level: 'fezouata', million: 478, scene: 'A cold sea near the South Pole, home to giants and to blind walkers in line, in what is now Morocco.', lat: -74.94, lon: 107.26, depth: 70, side: 1.2, water: ['#5fa3a8', '#0c2f36'],
    lands: [{ name: 'Gondwana', lat: -50, lon: 80 }, { name: 'Laurentia', lat: -12, lon: -55 }, { name: 'Baltica', lat: -45, lon: 0 }, { name: 'Siberia', lat: 2, lon: 5 }],
    words: [
      [0.5, 'This is the Earth early in the Ordovician. Shells are about to fill the seas, but soft animals have not gone.'],
      [4.2, 'The glowing line is the coast of today’s Africa. It lay in the far south, at the edge of a great land, Gondwana.'],
      [9.2, 'We are going close to the South Pole. Estimates run from 65 to 75 degrees south. In summer the sun does not set.'],
      [12.8, 'The mud there keeps even soft bodies. Some are of kinds known from the Cambrian, and one is a giant.'],
    ],
  },
  zapla: {
    map: 'zapla.png', age: 'About 472 million years ago', name: 'The bare shore', today: 'Today: forested mountains, the Sierra de Zapla, in the far north of Argentina', level: 'zapla', million: 472, scene: 'Red, cracked mud by the sea, where perhaps one of the first land plants drifts in as a speck of spores, in what is now Argentina.', lat: -42.14, lon: -131.34, depth: -30, ground: 'mud', side: -1.1, water: ['#dcb79c', '#8a5440'],
    lands: [{ name: 'Gondwana', lat: -20, lon: 170 }, { name: 'South Pole', lat: -88, lon: 20 }],
    words: [
      [0.5, 'This is the Earth in the Ordovician. The seas are full of life, but the land looks empty from up here. No animal is known to live on it.'],
      [4.8, 'The glowing line is the coast of today’s South America. It was one corner of Gondwana, the largest land of its time.'],
      [9.2, 'Our spot lies at its edge, south of the equator. How far south is not settled.'],
      [13, 'We are going to a shore of bare mud. Spores from its rocks are among the oldest signs of plants on land.'],
    ],
  },
  iowa: {
    map: 'iowa.png', age: 'About 464 million years ago', name: 'The Decorah crater', today: 'Today: under the town of Decorah in Iowa, USA', level: 'iowa', million: 464, scene: 'A drowned crater, bright at the top and black at the bottom, home of giant conodonts and great sea scorpions, in what is now Iowa.', lat: -20.3, lon: -67.4, depth: 30, side: 1.2, water: ['#5fb3a8', '#0b1a1c'],
    lands: [{ name: 'Laurentia', lat: -8, lon: -50 }, { name: 'Gondwana', lat: -62, lon: -105 }],
    words: [
      [0.5, 'This is the Earth in the middle of the Ordovician. Life in the sea is quickly growing richer in kinds.'],
      [4.2, 'The glowing line is the coast of today’s North America. The sea stands low, and much of it is dry land. Our spot lies in a warm bay near the shore.'],
      [9.2, 'Here a rock from space struck the sea, and left a hole more than five kilometres wide. Water filled it.'],
      [12.8, 'Long after, animals live in the drowned crater. Its deep water holds hardly any oxygen, and so its mud keeps them.'],
    ],
  },
  ohio: {
    map: 'ordovician.png', age: 'About 446 million years ago', name: 'Caesar Creek', today: 'Today: southwest Ohio, USA', level: 'ordovician', million: 446, scene: 'A bright, shallow sea full of shells, over what is now Ohio.', lat: -24.53, lon: -56.37, depth: 23, side: 1.35, water: ['#6fc4b4', '#17544f'],
    lands: [{ name: 'Laurentia', lat: -8, lon: -42 }, { name: 'Siberia', lat: 21, lon: 8 }, { name: 'Baltica', lat: -26, lon: 11 }, { name: 'Gondwana', lat: -62, lon: -105 }],
    words: [
      [0.5, 'This is the Earth of the late Ordovician. Shells and armour now fill the seas, far more than in the Cambrian.'],
      [4.2, 'The glowing line is the coast of today’s North America. The sea stands so high that most of it is under water.'],
      [9.2, 'We are going to a warm sea over what is now Ohio, only about 20 to 25 metres deep. Storms can stir it to the bottom.'],
      [12.8, 'Soft animals live there too. Most rot away before they can turn to stone, so few of their fossils are found.'],
    ],
  },
  herefordshire: {
    map: 'herefordshire.png', age: 'About 430 million years ago', name: 'Herefordshire', today: 'Today: farmland in western England', level: 'herefordshire', million: 430, scene: 'A drowned reef too deep for daylight, where the water shines wherever something moves, over what is now England.', lat: -25.29, lon: -15.39, depth: 150, side: 1.2, water: ['#123a5c', '#01040c'],
    lands: [{ name: 'Laurentia', lat: -2, lon: -45 }, { name: 'Baltica', lat: -14, lon: 6 }, { name: 'Gondwana', lat: -60, lon: 40 }],
    words: [
      [0.5, 'This is the Earth in the middle of the Silurian. The ice of the great extinction has melted, and warm seas are full of life again.'],
      [4.2, 'The glowing line is the coast of today’s Britain, moved back in one piece. Its two halves were still apart: Scotland belonged to Laurentia.'],
      [9.2, 'We are going to a sea about 25 degrees south of the equator. That is an estimate. Volcanoes, probably far away, throw out ash.'],
      [12.8, 'Little or no daylight reaches the bottom, perhaps 100 to 200 metres down. An old, dead reef lies there in the dark.'],
    ],
  },
  qujing: {
    map: 'qujing.png', age: 'About 423 million years ago', name: 'Qujing', today: 'Today: hills and lakes in Yunnan, China', level: 'qujing', million: 423, scene: 'A warm, green bay with thickets of coral, where fish have grown jaws, in what is now China.', lat: 9.05, lon: 129.93, depth: 35, side: 1.1, water: ['#7fae74', '#14301f'],
    lands: [{ name: 'Gondwana', lat: -45, lon: 60 }],
    words: [
      [0.5, 'This is the Earth late in the Silurian. Small plants have begun to grow on wet land, and in the sea, fish have jaws.'],
      [4.2, 'The glowing line is the coast of today’s Asia. South China is still a land of its own, in the tropics.'],
      [9.2, 'This map puts our spot at 9° north. Another puts it just south of the equator, so that is not settled.'],
      [12.8, 'We are going into a warm, shallow bay. The oldest fish with faces like ours swim there.'],
    ],
  },
  bertie: {
    map: 'bertie.png', age: 'About 420 million years ago', name: 'Passage Gulf', today: 'Today: near Utica in New York, USA', level: 'bertie', million: 420, scene: 'A salty lagoon where crowds of sea scorpions shed their skins, over what is now New York.', lat: -31.7, lon: -37.3, depth: 3, side: 1.3, water: ['#b7d6bd', '#4b7567'],
    lands: [{ name: 'Laurussia', lat: -12, lon: -30 }, { name: 'Gondwana', lat: -58, lon: 40 }],
    words: [
      [0.5, 'This is the Earth at the end of the Silurian. Along the water, the first plants with stalks turn the land green.'],
      [4.2, 'The glowing line is the coast of today’s North America. It has just run into northern Europe, and mountains are rising where they met.'],
      [9.2, 'We are going south of the equator, to a dry coast. In lagoons there, so much sea water dried up that thick layers of salt were left.'],
      [12.8, 'The water ahead of us is shallow, pale and sometimes very salty. Few animals can live in it. Sea scorpions can.'],
    ],
  },
  rhynie: {
    map: 'rhynie.png', age: 'About 407 million years ago', name: 'Rhynie', today: 'Today: farm fields in north-east Scotland', level: 'rhynie', million: 407, scene: 'A valley of hot springs that turned a small world of plants and animals to stone, in what is now Scotland.', lat: -25.12, lon: -0.65, depth: 0, ground: true, side: 1.15, water: ['#d9d3bd', '#8f8a6a'],
    lands: [{ name: 'Laurussia', lat: -3, lon: -14 }, { name: 'Gondwana', lat: -64, lon: 18 }],
    words: [
      [0.5, 'This is the Earth early in the Devonian. Small plants have spread over the land, but there are no forests yet.'],
      [4.2, 'The glowing line is the coast of today’s Britain. Two old lands had collided here, and mountains still stood along the seam.'],
      [9.2, 'The map puts our spot 25° south of the equator. Magnetism in old Scottish lava says nearly the same. An older study says 16°.'],
      [12.8, 'We are going to a valley of hot springs. Their water turned to stone the oldest life on land that we know in fine detail.'],
    ],
  },
  cairo: {
    map: 'cairo.png', age: 'About 385 million years ago', name: 'Cairo', today: 'Today: an old quarry near Cairo, New York', level: 'cairo', million: 385, scene: 'One of the oldest forests known, under the brown water of a flood, where an armored fish hides among the trunks, in what is now New York.', lat: -37.78, lon: -22.11, depth: -30, ground: 'flood', side: 1.1, water: ['#9a8452', '#2c2414'],
    lands: [{ name: 'Laurussia', lat: -12, lon: -22 }, { name: 'Gondwana', lat: -58, lon: 30 }],
    words: [
      [0.5, 'This is the Earth in the middle of the Devonian. Plants have been on land for a long time, but trees are new.'],
      [4.2, 'The glowing line is the coast of today’s North America. New mountains rise along its edge, and rivers run down from them.'],
      [9.2, 'This map puts our spot about 38° south of the equator. Rivers from the mountains cross a low plain there.'],
      [12.8, 'We are going to one of the oldest forests known. A flood has just covered its floor, and fish swim between the trees.'],
    ],
  },
  gogo: {
    map: 'gogo.png', age: 'About 380 million years ago', name: 'Gogo', today: 'Today: dry cattle country, Western Australia', level: 'gogo', million: 380, scene: 'The steep front of a great reef built by sponges, above a basin of poisoned water, in what is now Australia.', lat: -18.81, lon: 129.47, depth: 0, side: -1.15, water: ['#2f8f96', '#0a2b38'],
    lands: [{ name: 'Gondwana', lat: -58, lon: 90 }, { name: 'Laurussia', lat: -12, lon: -22 }],
    words: [
      [0.5, 'This is the Earth late in the Devonian. Fish rule the sea, and the first forests are spreading over the land.'],
      [4.2, 'The glowing line is the coast of today’s Australia. It was the edge of a giant land, Gondwana, and shallow sea covered parts of it.'],
      [9.2, 'We are going to its warm northern side. A reef grows there, built by sponges and microbes more than by corals.'],
      [12.8, 'Its front drops into a basin where the deep water holds no oxygen. Fish that sank there kept their shape in balls of lime.'],
    ],
  },
  cleveland: {
    map: 'cleveland.png', age: 'About 361 million years ago', name: 'The Cleveland sea', today: 'Today: under the city of Cleveland in Ohio, USA', level: 'cleveland', million: 361, scene: 'Bright open water above a black, poisoned deep, where armored giants and early relatives of sharks hunt, over what is now Ohio.', lat: -28.18, lon: -30.06, depth: 140, side: 1.15, water: ['#3f93a0', '#06161c'],
    lands: [{ name: 'Euramerica', lat: -8, lon: -28 }, { name: 'Gondwana', lat: -58, lon: 20 }, { name: 'Siberia', lat: 38, lon: 20 }],
    words: [
      [0.5, 'This is the Earth just before the end of the Devonian. Forests stand on land, and fish of every kind fill the seas.'],
      [4.2, 'The glowing line is the coast of today’s North America. A warm sea lay over much of its east.'],
      [9.2, 'We are going to open water over what is now Ohio. The top is full of light and life. The deep has no oxygen, and it is black.'],
      [12.8, 'Whatever sank there was not eaten. So its mud kept the armor of giants, and sharklike fish with their skin and their last meals.'],
    ],
  },
  greenland: {
    map: 'greenland.png', age: 'About 360 million years ago', name: 'East Greenland', today: 'Today: bare red mountains by the fjords of East Greenland', level: 'greenland', million: 360, scene: 'A red river plain that floods and dries, where the first animals with legs meet a giant fish, in what is now Greenland.', lat: -1.54, lon: -3.74, depth: 3, side: 1.2, water: ['#a08a58', '#33261a'],
    lands: [{ name: 'Laurussia', lat: -12, lon: -22 }, { name: 'Gondwana', lat: -52, lon: 20 }],
    words: [
      [0.5, 'This is the Earth near the end of the Devonian. The land is green now, and the first forests stand along the rivers.'],
      [4.2, 'The glowing line is the coast of today’s Greenland. It lay in the tropics then, in the middle of a great land.'],
      [9.2, 'This map puts our spot just south of the equator. A study of the rocks says 15° south, so that is not settled.'],
      [12.8, 'We are going to a river plain between mountains. It floods and dries out, and fish with lungs and animals with legs live in it.'],
    ],
  },
  beargulch: {
    map: 'beargulch.png', age: 'About 326 million years ago', name: 'Bear Gulch', today: 'Today: dry ranch country in central Montana', level: 'beargulch', million: 326, scene: 'A warm, sunlit bay full of strange sharks, where milky water sinks after the rain, in what is now Montana.', lat: 4.35, lon: -36.34, depth: 20, side: -1.1, water: ['#7cc4ae', '#12403c'],
    lands: [{ name: 'Pangaea, still coming together', lat: -14, lon: -12 }, { name: 'Siberia', lat: 46, lon: 30 }],
    words: [
      [0.5, 'This is the Earth of the Carboniferous. Forests grow in the warm swamps, and ice is spreading over the far south.'],
      [4.2, 'The glowing line is the coast of today’s North America. Shallow seas covered much of its west.'],
      [9.2, 'This map puts our spot 4° north of the equator. Those who dig there say 10 to 12°, so that is not settled.'],
      [12.8, 'We are going to a small, warm bay. Its lime mud kept whole sharks and fish, some with their last meal inside.'],
    ],
  },
  joggins: {
    map: 'joggins.png', age: 'About 318 million years ago', name: 'Joggins', today: 'Today: sea cliffs in Nova Scotia', level: 'joggins', million: 318, scene: 'A wet forest of scale trees with black pools, where small animals sleep in hollow trunks, in what is now Nova Scotia.', lat: -8.53, lon: -7.55, depth: -30, ground: 'wood', side: -1.1, water: ['#aebfa4', '#3c4a34'],
    lands: [{ name: 'Pangaea, still coming together', lat: -24, lon: 4 }, { name: 'Siberia', lat: 50, lon: 34 }],
    words: [
      [0.5, 'This is the Earth of the later Carboniferous. Two great lands have met, and ice covers much of the south.'],
      [5.2, 'The glowing line is the coast of today’s North America. Our spot lies on its eastern side, close to new mountains.'],
      [9.2, 'It is about 9° south of the equator here, warm all year. Forests like this one turned into much of the world’s coal.'],
      [13, 'We are going to a river plain that floods and burns. Its trees were buried standing, some with animals inside.'],
    ],
  },
  garnett: {
    map: 'garnett.png', age: 'About 304 million years ago', name: 'Garnett', today: 'Today: a quarry near Garnett, Kansas', level: 'garnett', million: 304, scene: 'A wood of early conifers by a shore of soft mud, where a small runner and animals with sails hunt between the tides, in what is now Kansas.', lat: -2.92, lon: -27.69, depth: -30, ground: 'shore', side: -1.15, water: ['#d8c69c', '#7c6a48'],
    lands: [{ name: 'Pangaea', lat: -24, lon: -4 }, { name: 'Siberia', lat: 50, lon: 34 }],
    words: [
      [0.5, 'This is the Earth near the end of the Carboniferous. Nearly all land is joining into one, and ice covers much of the south.'],
      [5.2, 'The glowing line is the coast of today’s North America. A shallow sea came and went over its middle.'],
      [9.2, 'It is about 3° south of the equator here. The great swamp forests are drying out, and conifers spread on drier ground.'],
      [13, 'We are going to a shore in what is now Kansas. Its fine mud kept whole skeletons of some of the oldest relatives of reptiles and mammals.'],
    ],
  },
  texas: {
    map: 'texas.png', age: 'About 280 million years ago', name: 'The last pool', today: 'Today: ranch country in north Texas', level: 'texas', million: 280, scene: 'A river that is drying up under a hard sun, where hunters with sails dig for what hides in the mud, in what is now Texas.', lat: 1.94, lon: -28.84, depth: -30, ground: 'red', side: -1.2, water: ['#d9ac84', '#8a4a30'],
    lands: [{ name: 'Pangaea', lat: -18, lon: -8 }, { name: 'Siberia', lat: 52, lon: 38 }],
    words: [
      [0.5, 'This is the Earth of the early Permian. Nearly all the land is one continent now, Pangaea, and ice still lies in the south.'],
      [5.6, 'The glowing line is the coast of today’s North America, deep inside the joined lands.'],
      [9.2, 'Our spot lies close to the equator. The rocks are not dated exactly: 283 to 274 million years old.'],
      [13.2, 'We are going to a river that is running dry. Around its last pool, everybody hunts everybody.'],
    ],
  },
  madagascar: {
    map: 'madagascar.png', age: 'About 256 million years ago', name: 'The deep lake', today: 'Today: dry hills in the south-west of Madagascar', level: 'madagascar', million: 256, scene: 'A deep lake in a valley that is being pulled apart, with reptiles that glide, dive and run along its shore, in what is now Madagascar.', lat: -52.38, lon: 26.42, depth: -30, ground: 'lake', side: -1.1, water: ['#b9cdd0', '#3d5c5e'],
    lands: [{ name: 'Pangaea', lat: -14, lon: 4 }, { name: 'South Pole', lat: -88, lon: 20 }],
    words: [
      [0.5, 'This is the Earth of the late Permian. The great ice of the south has melted, and woods grow close to the pole.'],
      [5.4, 'The glowing line is the coast of today’s Madagascar. It is no island yet, but lies deep inside the joined lands.'],
      [9.4, 'Our spot is about as far from the equator as London is today. It was warm here, with strong seasons.'],
      [13.2, 'We are going to a deep lake. The land is pulling apart here, and the valley has filled with water.'],
    ],
  },
  karoo: {
    map: 'karoo.png', age: 'About 252 million years ago', name: 'The dying valley', today: 'Today: sheep farms near Bethulie in South Africa', level: 'karoo', million: 252, scene: 'A river valley that is drying out while the worst of all dyings begins, with the last great hunter of its time, in what is now South Africa.', lat: -63.5, lon: -20.86, depth: -30, ground: 'dust', side: -1.1, water: ['#dcc09a', '#8a6844'],
    lands: [{ name: 'Pangaea', lat: -18, lon: 2 }, { name: 'South Pole', lat: -88, lon: 20 }],
    words: [
      [0.5, 'This is the Earth at the very end of the Permian. In Siberia, far to the north, enormous eruptions are filling the air with gas.'],
      [5.6, 'The glowing line is the coast of today’s southern Africa. Back then it was joined to South America and Antarctica.'],
      [9.6, 'Our spot lies far in the south, yet it was warm here. How quickly this land dried out is still argued about.'],
      [13.4, 'We are going to a river that is failing. Most of the animals in this valley will not live through what is coming.'],
    ],
  },
};
/** Places with a way down from space that wait for Justin's word before they go on the title page. They open by their address only. Moving one up into PLACES, with its shelf in record.ts, opens it. */
export const SOON: Record<string, Place> = {
  southchina: {
    map: 'southchina.png', age: 'About 252 million years ago', name: 'One of the last reefs', today: 'Today: green hills in western Hubei, China', level: 'southchina', million: 252, scene: 'The steep edge of a reef built by sponges, in the last clear sea before the worst of all dyings, in what is now South China.', lat: 9.95, lon: 97.16, depth: 60, side: 1.1, water: ['#3fa3b4', '#06202e'],
    lands: [{ name: 'Pangaea', lat: -12, lon: 2 }, { name: 'South China', lat: 1, lon: 101 }, { name: 'Tethys Ocean', lat: -8, lon: 62 }],
    words: [
      [0.5, 'This is the Earth at the very end of the Permian. Nearly all land is one. A few pieces lie apart from it, in a warm ocean.'],
      [4.6, 'The glowing line is the coast of today’s eastern Asia. One of those pieces, South China, lay close to the equator.'],
      [9.2, 'Shallow sea covers most of it. Along steep edges, sponges and crusts of algae have built reefs. We are going to one of the last.'],
      [13, 'The time left for it is short. Ash from volcanoes near this sea keeps the date of what comes next.'],
    ],
  },
};
