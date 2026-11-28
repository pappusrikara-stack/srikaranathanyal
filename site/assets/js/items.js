// The item pool and the round draw. This file imports nothing, so node can check it on its own.
// Bin information lives only here, never on a model.

export const BINS = [
  { id: 'recycle', name: 'Recycle', note: '', short: 'Clean, empty containers and flat paper.',
    examples: ['Aluminum and steel cans', 'Glass jars and bottles', 'Cardboard and cereal boxes', 'Empty plastic bottles'] },
  { id: 'compost', name: 'Compost', note: 'if your area collects it', short: 'Food scraps and dirty paper.',
    examples: ['Banana peels and apple cores', 'Coffee grounds', 'Used paper napkins'] },
  { id: 'trash', name: 'Trash', note: '', short: 'What no other bin can take.',
    examples: ['Foam takeout boxes', 'Chip bags', 'Paper coffee cups'] },
  { id: 'dropoff', name: 'Drop-off', note: 'special collection or store drop-off', short: 'Take these to a special collection or a store.',
    examples: ['Batteries', 'Plastic bags and bubble wrap', 'Old phones', 'CFL light bulbs'] }
];

const G = true;
const row = (id, name, bin, level, family, why, guide = false) => ({ id, name, bin, why, level, family, guide, model: id });

export const ITEMS = [
  // recycle
  row('sodaCan', 'Aluminum soda can', 'recycle', 'easy', 'can', 'Empty it and toss it in. Aluminum recycles again and again.', G),
  row('steelCan', 'Steel soup can', 'recycle', 'easy', 'can', 'Steel cans recycle just like aluminum. Empty and rinse it.', G),
  row('glassJar', 'Glass jar', 'recycle', 'easy', 'glass', 'Empty and rinse it. The lid can go in too in most towns.', G),
  row('cardboardBox', 'Flattened cardboard box', 'recycle', 'easy', 'box', 'Flatten it and keep it dry.', G),
  row('cerealBox', 'Cereal box', 'recycle', 'easy', 'box', 'Paperboard recycles. Flatten it and keep it dry.', G),
  row('waterBottle', 'Empty plastic water bottle', 'recycle', 'easy', 'bottle', 'Empty plastic bottles are accepted almost everywhere.'),
  row('sodaBottle', 'Big plastic soda bottle', 'recycle', 'easy', 'bottle', 'Plastic drink bottles are taken almost everywhere. Empty it first.'),
  row('milkJug', 'Plastic milk jug', 'recycle', 'easy', 'jug', 'Almost every curbside program takes milk jugs. Give it a quick rinse.'),
  row('detergentJug', 'Laundry detergent jug', 'recycle', 'easy', 'jug', 'Sturdy plastic jugs are taken in most curbside programs. Empty it first.'),
  row('shampooBottle', 'Empty shampoo bottle', 'recycle', 'tricky', 'bottle', 'Bathroom bottles recycle too, and they are easy to forget. Empty it first.'),
  row('wineBottle', 'Glass wine bottle', 'recycle', 'easy', 'glass', 'Glass bottles recycle in most curbside programs. Empty it first.'),
  row('sauceJar', 'Glass pasta sauce jar', 'recycle', 'easy', 'glass', 'Scrape it out and rinse it. Glass jars recycle in most towns.'),
  row('newspaper', 'Newspaper', 'recycle', 'easy', 'paper', 'Clean, dry paper recycles.'),
  row('magazine', 'Glossy magazine', 'recycle', 'tricky', 'paper', 'Shiny paper still recycles in most curbside programs.'),
  row('officePaper', 'Sheet of printer paper', 'recycle', 'easy', 'paper', 'Clean office paper recycles. Keep it dry.'),
  row('windowEnvelope', 'Envelope with a plastic window', 'recycle', 'tricky', 'paper', 'Most programs take envelopes with small windows. The plastic is screened out later.'),
  row('paperBag', 'Brown paper grocery bag', 'recycle', 'easy', 'bag-paper', 'Clean paper bags recycle with paper and cardboard.'),
  row('shoeBox', 'Shoebox', 'recycle', 'easy', 'box', 'Paperboard boxes recycle. Flatten it if you can.'),
  row('tpTube', 'Toilet paper tube', 'recycle', 'tricky', 'tube', 'It is plain cardboard, so it recycles with paper.'),
  row('coffeeCan', 'Metal coffee can', 'recycle', 'easy', 'can', 'Metal cans recycle. Empty it first.'),
  // compost
  row('bananaPeel', 'Banana peel', 'compost', 'easy', 'peel', 'Food scraps belong in compost.', G),
  row('appleCore', 'Apple core', 'compost', 'easy', 'core', 'Food scraps belong in compost.', G),
  row('coffeeGrounds', 'Coffee grounds', 'compost', 'easy', 'grounds', 'Coffee grounds are food scraps, so they go in compost.', G),
  row('napkin', 'Used paper napkin', 'compost', 'tricky', 'dirtyPaper', "Dirty paper can't be recycled, but it can be composted.", G),
  row('orangePeel', 'Orange peel', 'compost', 'easy', 'peel', 'Fruit peels are food scraps, so they go in compost.'),
  row('eggshells', 'Eggshells', 'compost', 'tricky', 'shells', 'Eggshells are food scraps. They break down in compost.'),
  row('breadCrust', 'Stale bread crust', 'compost', 'easy', 'bread', 'Bread is food, so compost programs that collect food take it.'),
  row('cornCob', 'Corn cob', 'compost', 'easy', 'cob', 'Cobs are food scraps. They break down in compost.'),
  row('melonRind', 'Cantaloupe rind', 'compost', 'easy', 'rind', 'Melon rinds are food scraps, so they go in compost.'),
  row('avocadoPit', 'Avocado skin and pit', 'compost', 'tricky', 'pit', 'The hard pit is food scraps too. It breaks down in compost, just slowly.'),
  row('carrotTops', 'Carrot tops', 'compost', 'easy', 'greens', 'Vegetable scraps go in compost.'),
  row('potatoPeels', 'Potato peels', 'compost', 'easy', 'peel', 'Vegetable peels are food scraps, so they go in compost.'),
  row('paperTowel', 'Used paper towel', 'compost', 'tricky', 'dirtyPaper', "Dirty paper towels can't be recycled, but they can be composted."),
  row('coffeeFilter', 'Coffee filter with grounds', 'compost', 'tricky', 'grounds', 'Paper filters and grounds both break down. Compost them together.'),
  row('leaves', 'Pile of fallen leaves', 'compost', 'tricky', 'yard', 'Leaves are yard waste. Areas that collect compost usually take them.'),
  row('cutFlowers', 'Wilted flowers', 'compost', 'tricky', 'yard', 'Old flowers are plant scraps. Take off any rubber band or plastic first.'),
  row('pumpkin', 'Old pumpkin', 'compost', 'easy', 'squash', 'Pumpkins are food scraps, so they go in compost.'),
  row('onionSkins', 'Onion skins', 'compost', 'easy', 'skins', 'Onion skins are food scraps. They break down in compost.'),
  // trash
  row('foamBox', 'Foam takeout box', 'trash', 'tricky', 'foam', "Most curbside programs can't take foam.", G),
  row('chipBag', 'Chip bag', 'trash', 'tricky', 'snackBag', 'The shiny lining is mixed material, so most curbside programs cannot recycle it.', G),
  row('paperCup', 'Paper coffee cup', 'trash', 'tricky', 'cup', 'The plastic lining inside keeps most curbside programs from recycling it.', G),
  row('candyWrapper', 'Candy wrapper', 'trash', 'easy', 'snackBag', "Wrappers are mixed materials that curbside programs can't recycle."),
  row('straw', 'Plastic straw', 'trash', 'tricky', 'smallPlastic', 'Straws are too small and light for sorting machines.'),
  row('plasticFork', 'Plastic fork', 'trash', 'tricky', 'smallPlastic', "Most curbside programs don't take plastic utensils. They are too small to sort."),
  row('toothpasteTube', 'Toothpaste tube', 'trash', 'tricky', 'tube-mixed', "Most tubes are layers of mixed materials that curbside programs can't recycle."),
  row('toothbrush', 'Old toothbrush', 'trash', 'easy', 'smallPlastic', "Plastic with bristles can't be recycled curbside."),
  row('diaper', 'Used diaper', 'trash', 'easy', 'hygiene', 'Diapers go in the trash. Never in recycling or compost.'),
  row('brokenGlass', 'Broken drinking glass', 'trash', 'tricky', 'brokenGlass', 'Drinking glass is not the same as jar glass, and broken pieces hurt sorters. Wrap it and trash it.'),
  row('ceramicMug', 'Chipped ceramic mug', 'trash', 'tricky', 'ceramic', "Ceramic is not glass, so curbside programs can't recycle it."),
  row('receipt', 'Shiny paper receipt', 'trash', 'tricky', 'receipt', "Most receipts are coated paper that recycling programs don't want."),
  row('coffeePod', 'Plastic coffee pod', 'trash', 'tricky', 'pod', "Pods are small and made of mixed parts, so most curbside programs can't take them."),
  row('clingWrap', 'Used plastic cling wrap', 'trash', 'tricky', 'wrap', 'Stretchy food wrap is too dirty and clingy to recycle.'),
  row('juicePouch', 'Juice pouch with a straw', 'trash', 'tricky', 'pouch', "Pouches are layers of plastic and foil. Most programs can't recycle them."),
  row('gum', 'Chewed gum', 'trash', 'easy', 'gum', "Gum doesn't break down. Wrap it in paper and put it in the trash."),
  row('sponge', 'Old kitchen sponge', 'trash', 'easy', 'sponge', "Kitchen sponges can't be recycled curbside."),
  row('incandescent', 'Old incandescent light bulb', 'trash', 'tricky', 'bulb-old', "Old-style bulbs have no mercury, and curbside programs can't recycle them."),
  // dropoff
  row('batteryAA', 'AA battery', 'dropoff', 'tricky', 'battery', 'Batteries can spark fires in garbage trucks. Take them to a drop-off.', G),
  row('plasticBag', 'Plastic grocery bag', 'dropoff', 'tricky', 'film', 'Bags tangle sorting machines. Take them back to a store drop-off bin.', G),
  row('bubbleWrap', 'Bubble wrap', 'dropoff', 'tricky', 'film', 'It is a plastic film, like grocery bags. Take it to a store drop-off bin.', G),
  row('phone', 'Old phone', 'dropoff', 'easy', 'device', 'Phones hold a battery and metals worth recovering. Take it to an electronics drop-off.', G),
  row('cflBulb', 'Twisty CFL light bulb', 'dropoff', 'tricky', 'bulb-mercury', 'CFL bulbs contain a little mercury. Take them to a store or special collection drop-off.'),
  row('battery9v', '9-volt battery', 'dropoff', 'easy', 'battery', 'Its ends can touch metal and spark. Tape the ends and take it to a battery drop-off.'),
  row('coinBattery', 'Coin battery', 'dropoff', 'tricky', 'battery', 'Coin batteries are a fire risk and dangerous for kids. Take them to a battery drop-off.'),
  row('powerBank', 'Phone power bank', 'dropoff', 'tricky', 'lithium', 'It holds a lithium battery that can start fires in trucks. Take it to a battery drop-off.'),
  row('laptop', 'Old laptop', 'dropoff', 'easy', 'device', 'Laptops hold a battery and metals worth recovering. Take it to an electronics drop-off.'),
  row('tablet', 'Old tablet', 'dropoff', 'easy', 'device', 'Tablets hold a battery and metals worth recovering. Take it to an electronics drop-off.'),
  row('earbuds', 'Wired earbuds', 'dropoff', 'tricky', 'cord', 'They are small electronics. Take them to an electronics drop-off.'),
  row('chargerCable', 'Phone charger cable', 'dropoff', 'tricky', 'cord', 'Cords tangle sorting machines. Electronics drop-offs take them.'),
  row('vape', 'Disposable vape', 'dropoff', 'tricky', 'lithium', 'Vapes hold a lithium battery that can start fires. Take it to a battery or hazardous waste drop-off.'),
  row('breadBag', 'Empty bread bag', 'dropoff', 'tricky', 'film', 'Clean, dry plastic bags go to a store drop-off bin, not curbside.'),
  row('zipBag', 'Clean zip-top bag', 'dropoff', 'tricky', 'film', 'Clean plastic bags go to a store drop-off bin, not curbside.'),
  row('airPillows', 'Air pillows from a package', 'dropoff', 'tricky', 'film', 'Pop them first. They are plastic film, so take them to a store drop-off bin.'),
  row('mailer', 'All-plastic shipping mailer', 'dropoff', 'tricky', 'film', 'It is plastic film. Peel off the label and take it to a store drop-off bin.'),
  row('fluorescentTube', 'Long fluorescent tube', 'dropoff', 'easy', 'bulb-mercury', 'Fluorescent tubes contain a little mercury. Take them to a store or special collection drop-off.'),
  row('stringLights', 'String of holiday lights', 'dropoff', 'tricky', 'cord', 'Light strings tangle sorting machines. Many stores and scrap yards collect them.'),
  row('motorOil', 'Jug of used motor oil', 'dropoff', 'easy', 'hazard', 'Used oil is hazardous. Auto parts stores and special collection take it.')
];

const BY_ID = new Map(ITEMS.map(it => [it.id, it]));
export const byId = id => BY_ID.get(id);

// A fair whole number from 0 to n - 1.
function randomInt(n) {
  const limit = Math.floor(4294967296 / n) * n, buf = new Uint32Array(1);
  do { globalThis.crypto.getRandomValues(buf); } while (buf[0] >= limit);
  return buf[0] % n;
}
export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
// n different entries, in random order.
export const sample = (list, n = 1) => shuffle(list).slice(0, n);
export const chance = () => randomInt(2) === 0;
export const pickOne = list => list[randomInt(list.length)];

// Take one item per request, never two of a family. Returns null if it paints itself into a corner.
function fill(requests, allowed) {
  const out = [], families = new Set();
  for (const [bin, level] of shuffle(requests)) {
    const choices = ITEMS.filter(it => it.bin === bin && it.level === level && !families.has(it.family) && allowed(it));
    if (!choices.length) return null;
    const it = pickOne(choices);
    families.add(it.family);
    out.push(it);
  }
  return out;
}
function mustFill(requests, allowed) {
  for (let tries = 0; tries < 200; tries++) {
    const out = fill(requests, allowed);
    if (out) return out;
  }
  throw new Error('could not draw a round');
}

const hasTriple = list => list.some((it, i) => i > 1 && it.bin === list[i - 1].bin && it.bin === list[i - 2].bin);
function order(list) {
  let out = shuffle(list);
  for (let tries = 0; tries < 50 && hasTriple(out); tries++) out = shuffle(list);
  return out;
}

const PRACTICE_SHAPE = BINS.flatMap(b => [[b.id, 'easy'], [b.id, 'tricky']]);
const FINAL_SHAPE = Object.entries({ recycle: 3, compost: 2, trash: 2, dropoff: 3 })
  .flatMap(([bin, n]) => Array.from({ length: n }, (_, i) => [bin, i === 0 ? 'tricky' : 'easy']));

// Takes no arguments on purpose: it runs before a player has a version, so it cannot depend on one.
export function drawRound() {
  const practice = mustFill(PRACTICE_SHAPE, () => true);
  const used = new Set(practice.map(it => it.id));
  // the final round never repeats a practice item or an item named on the guide card
  const final = mustFill(FINAL_SHAPE, it => !it.guide && !used.has(it.id));
  return { practice: order(practice), final: order(final) };
}
