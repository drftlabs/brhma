// Words and pictures of the Home and Our Story pages that staff can change in Admin > Home & story.
// Pure code. Only changes are saved; anything not changed keeps the original below.
// Field: [key, label, type, original]. Types: text, area (new line = new line on the page), image, images, colour, toggle.

const f = (key, label, original, type = 'text') => ({ key, label, type, original });
const area = (key, label, original) => f(key, label, original, 'area');
const photo = (key, label, original = '', help) => ({ ...f(key, label, original, 'image'), help });

const home = [
  { title: 'Banner (first screen)', fields: [
    photo('hero_desktop', 'Banner photo for computers (wide, 16:9)', '/banners/home-desktop.jpg', 'Use a photo with calm space above the head. At least 1920 px wide looks sharpest.'),
    photo('hero_phone', 'Banner photo for phones (tall, 9:16)', '/banners/home-phone.jpg', 'Used on screens that are taller than they are wide.'),
    f('hero_alt', 'Photo description (for screen readers and search)', 'A model wearing BRHMA Orbit cargo joggers with a black bomber jacket'),
    f('hero_tint', 'Colour behind the photo', '#c6bdde', 'colour'),
    f('hero_mark', 'Show the large faded brand name over the photo', true, 'toggle'),
    f('hero_mark_en', 'Large faded word', 'BRHMA'),
    f('hero_mark_hi', 'Small faded word under it (not shown on wide screens)', 'ब्रह्मा'),
    f('hero_caption', 'Show the text card at the bottom of the photo', true, 'toggle'),
    f('hero_eyebrow', 'Card: small line', 'Drop 01: Elements'),
    f('hero_title', 'Card: heading', 'Five elements. One you.'),
    f('hero_hindi', 'Card: Hindi line', 'पाँच तत्व। एक आप।'),
  ] },
  { title: 'Big words (scroll zoom)', fields: [
    area('scale_title', 'First screen heading', 'One origin.\nInfinite energy.'),
    f('scale_title_hi', 'First screen Hindi line', 'एक स्रोत। अनंत ऊर्जा।'),
    f('scale_ghost', 'Faded background word', 'तत्व'),
    f('scale_drop', 'Second screen heading', 'Drop 01'),
    f('scale_drop_sub', 'Second screen small line', 'Elements'),
    f('scale_hi', 'Third screen Hindi heading', 'पंच तत्व'),
    f('scale_list', 'Third screen small line', 'Space · Air · Fire · Water · Earth'),
  ] },
  { title: 'Panch Tatva banner', fields: [
    f('tatva_en', 'English moving line (repeats)', 'Akash · Vayu · Agni · Jal · Prithvi'),
    f('tatva_hi', 'Hindi moving line (repeats)', 'आकाश · वायु · अग्नि · जल · पृथ्वी'),
  ] },
  { title: 'Hoodies, T-shirts and cargos', note: 'The three big tiles after the moving banner. They open the collection page of each line.', fields: [
    f('pair_eyebrow', 'Small line', 'Drop 01'),
    area('pair_title', 'Heading', 'Three pieces.\nFive elements.'),
    f('pair_hoodie_label', 'Hoodies tile: title', 'Hoodies'),
    f('pair_hoodie_text', 'Hoodies tile: text', 'Five pocket hoodies, one for each element.'),
    f('pair_hoodie_button', 'Hoodies tile: button', 'Shop hoodies'),
    photo('pair_hoodie_photo', 'Hoodies tile: photo', '/products/orbit-hoodie-3.jpg', 'A tall photo (4:5) works best.'),
    f('pair_hoodie_photo_alt', 'Hoodies tile: photo description', 'A model wearing the Orbit pocket hoodie'),
    f('pair_tee_label', 'T-shirts tile: title', 'T-shirts'),
    f('pair_tee_text', 'T-shirts tile: text', 'Ten tees, two for each element: heavyweight puff print and oversized flat print.'),
    f('pair_tee_button', 'T-shirts tile: button', 'Shop t-shirts'),
    photo('pair_tee_photo', 'T-shirts tile: photo', '/products/orbit-tee-life-3.jpg', 'A tall photo (4:5) works best.'),
    f('pair_tee_photo_alt', 'T-shirts tile: photo description', 'A model wearing the Orbit heavyweight tee'),
    f('pair_cargo_label', 'Cargos tile: title', 'Cargos'),
    f('pair_cargo_text', 'Cargos tile: text', 'Five cargo joggers, one for each element.'),
    f('pair_cargo_button', 'Cargos tile: button', 'Shop cargos'),
    photo('pair_cargo_photo', 'Cargos tile: photo', '/products/orbit-lean.jpg', 'A tall photo (4:5) works best.'),
    f('pair_cargo_photo_alt', 'Cargos tile: photo description', 'A model wearing the Orbit cargo joggers'),
    area('pair_combo', 'Line under the tiles', 'Wear them together. Buy the matching cargo joggers with the hoodie, or with the t-shirt, as an element combo and take 20% off the pair. It applies by itself in your bag.'),
  ] },
  { title: 'Five elements scroll', note: 'Names, lines, prices and photos here come from each product (Admin > Products). The hoodies scroll first, then the t-shirts, then the cargos.', fields: [
    f('five_button', 'Button text', 'Discover'),
    f('five_hoodie_label', 'Hoodies: small line', 'Hoodies'),
    f('five_tee_label', 'T-shirts: small line', 'T-shirts'),
    f('five_cargo_label', 'Cargos: small line', 'Cargos'),
  ] },
  { title: 'Photo gallery', fields: [
    { ...f('gallery_photos', 'Gallery photos', [], 'images'), help: 'Leave empty to choose the best product photos automatically. With your own photos, an even number up to 24 looks best.' },
  ] },
  { title: 'Product row', note: 'The product cards come from Admin > Products.', fields: [
    f('rail_title', 'Heading', 'Find your element.'),
    f('rail_hoodies', 'Hoodies row: title', 'Hoodies'),
    f('rail_tees', 'T-shirts row: title', 'T-shirts'),
    f('rail_cargos', 'Cargos row: title', 'Cargos'),
  ] },
  { title: 'Fit and fabric notes', fields: [
    area('fit_title', 'Heading', 'One fit.\nFive characters.'),
    f('fit1_label', 'Note 1: title', 'The fit'),
    area('fit1_text', 'Note 1: text', 'Hoodies and tees are boxy, with a dropped shoulder and the hem at the hip. Cargo joggers are roomy through the hip, with two front pleats, then tapered to a ribbed cuff.'),
    f('fit2_label', 'Note 2: title', 'The pockets'),
    area('fit2_text', 'Note 2: text', 'Every hoodie has a large pouch pocket in the element colour, and every tee carries the element in raised puff print on the back. Every pair of cargo joggers has four cargo pockets, two of them in the element colour.'),
    f('fit3_label', 'Note 3: title', 'The cloth'),
    area('fit3_text', 'Note 3: text', 'Cargo joggers: planned 14 oz cotton duck canvas, about 470 GSM, garment washed. Hoodies: planned heavyweight brushed-back cotton fleece. Tees: planned heavyweight cotton terry, about 260 GSM. Fibre, weight and care are confirmed on the sample.'),
  ] },
  { title: 'Closing line', fields: [
    f('closing_title', 'Large line', 'My energy, my rule.'),
    f('closing_button', 'Button text', 'Shop Drop 01'),
  ] },
];

const optionalPhoto = (key, where) => [
  photo(key, `Optional photo ${where}`, '', 'Empty means no photo, as in the original design.'),
  f(key + '_alt', 'Photo description', ''),
];
const essence = (n, title, hindi, text) => [
  f(`e${n}_eyebrow`, `Card ${n}: small line`, `Our essence · 0${n}`), f(`e${n}_title`, `Card ${n}: heading`, title),
  f(`e${n}_hindi`, `Card ${n}: Hindi word`, hindi), area(`e${n}_text`, `Card ${n}: text`, text),
];
const pair = (key, label, a, b) => [f(key + '_a', `${label}: title`, a), area(key + '_b', `${label}: text`, b)];
const block = (key, eyebrow, title, text) => [f(key + '_eyebrow', 'Small line', eyebrow), area(key + '_title', 'Heading', title), area(key + '_text', 'Text', text)];
const panel = (n, eyebrow, title, text) => [f(`p${n}_eyebrow`, `Panel ${n}: small line`, eyebrow), area(`p${n}_title`, `Panel ${n}: heading`, title), area(`p${n}_text`, `Panel ${n}: text`, text)];

const story = [
  { title: 'Opening', note: 'The large BRHMA letters are the logo and stay as they are.', fields: [
    f('intro_eyebrow', 'Small line', 'Our story'),
    area('intro_title', 'Heading', 'One origin.\nInfinite energy.'),
    f('intro_hindi', 'Hindi line', 'एक स्रोत। अनंत ऊर्जा।'),
  ] },
  { title: 'The name', fields: [
    f('name_eyebrow', 'Small line', 'The name'),
    area('name_text', 'Paragraph (words light up as you scroll)', 'Before the outfit, there is an energy. The pull to create, to move, to become someone on your own terms. BRHMA is the name we give that first spark.'),
    ...optionalPhoto('photo1', 'after this section'),
  ] },
  { title: 'Our essence (3 cards)', fields: [
    ...essence(1, 'Energy first.', 'ऊर्जा', 'Everything we make begins with a feeling, not a trend. If an idea does not carry energy, it does not carry our name.'),
    ...essence(2, 'Self, over uniform.', 'पहचान', 'We do not tell you who to be. We create with a point of view, then leave room for yours. What you make of it is the final detail.'),
    ...essence(3, 'Power, held.', 'संयम', 'Presence does not need to shout. We choose restraint, so that every decision we keep has room to be felt.'),
    ...optionalPhoto('photo2', 'after these cards'),
  ] },
  { title: 'Our focus', fields: [
    f('focus_line1', 'Upper moving line', 'Meaning · Craft · Identity · Meaning · Craft'),
    ...block('focus', 'Our focus', 'Fewer things.\nMore meaning.', 'We give our attention to one world at a time. One idea, explored completely: its design, its details, its language and the way it reaches you.'),
    f('focus_line2', 'Lower moving line', 'Craft · Identity · Meaning · Craft · Identity'),
  ] },
  { title: 'How we release', fields: [
    ...block('release', 'How we release', 'We create\nin drops.', 'A drop is a limited collection built around a single idea. It has its own beginning, its own visual world and its own reason to exist. We would rather give you a chapter worth waiting for than a catalogue that never ends.'),
    ...pair('r1', 'Point I', 'One idea', 'Each collection answers to one thought, and nothing is added just to fill a rail.'),
    ...pair('r2', 'Point II', 'Limited by design', 'We keep each collection limited, so it stays focused and distinct.'),
    ...pair('r3', 'Point III', 'A new chapter', 'What comes next gets its own story. The origin stays the same.'),
    ...optionalPhoto('photo3', 'after this section'),
  ] },
  { title: 'What we make', fields: [
    f('make_eyebrow', 'Small line', 'What we make'),
    area('make_title', 'Heading', 'More than\none piece.'),
    area('make_text', 'Text', 'We began Drop 01 with cargo joggers, hoodies and t-shirts, but BRHMA is not a joggers brand. We make stylish streetwear, built around one idea at a time.'),
    ...pair('m1', 'Row 1', 'Hoodies', 'Five pocket hoodies in Drop 01, one for each element.'),
    ...pair('m2', 'Row 2', 'Cargo joggers', 'Five cargo joggers in Drop 01, one for each element.'),
    ...pair('m3', 'Row 3', 'T-shirts', 'Ten tees in Drop 01, two for each element: heavyweight puff print and oversized flat print.'),
    ...pair('m4', 'Row 4', 'More elements', 'Every new drop brings a new idea and the pieces to wear it in.'),
  ] },
  { title: 'The standard (sideways panels)', fields: [
    ...block('standard', 'The standard', 'Quality you can feel.', 'A name is only as strong as what you hold in your hands. These are the standards we set for our work.'),
    ...panel(1, '01 · The cloth', 'It starts with the material.', 'We judge cloth by its weight, its touch, the way it falls and how it holds up to wear and washing. It has to earn its place before design begins to matter.'),
    ...panel(2, '02 · The making', 'Detail is not decoration.', 'Seams, stitching, trims and finish all get the same attention. What you see from across the room should still hold up in your hands.'),
    ...panel(3, '03 · The proof', 'Tested before it is trusted.', 'We review samples for fit, feel and finish before approving them. What we say about a material should be something we have confirmed.'),
  ] },
  { title: 'Our image', fields: [
    f('image_ghost', 'Faded background word', 'छवि'),
    ...block('image', 'Our image', 'Quiet confidence,\nseen clearly.', 'How we appear is part of what we make. We want every frame, word and package to feel like it comes from one place.'),
    ...pair('i1', 'Point 1', 'Space to breathe', 'Open frames, calm layouts and nothing competing for attention.'),
    ...pair('i2', 'Point 2', 'Real presence', 'People with their own character, photographed with confidence rather than performance.'),
    ...pair('i3', 'Point 3', 'One voice, two languages', 'English leads. Hindi answers with feeling, written to be felt and not translated word for word.'),
    ...pair('i4', 'Point 4', 'The name, kept clean', 'BRHMA stands as a word. No extra symbol is needed.'),
  ] },
  { title: 'Where we stand', fields: [
    ...block('stand', 'Where we stand', 'Rooted in India.\nDefined by you.', 'We are building a premium Indian name with a luxury mindset: an idea with depth, design with discipline, and a voice that belongs to a new generation.'),
    f('s1_a', 'Row 1: first part', 'Meaning'), f('s1_b', 'Row 1: second part', 'over noise'),
    f('s2_a', 'Row 2: first part', 'Point of view'), f('s2_b', 'Row 2: second part', 'over passing trends'),
    f('s3_a', 'Row 3: first part', 'Focused drops'), f('s3_b', 'Row 3: second part', 'over endless choice'),
    f('s4_a', 'Row 4: first part', 'Self-expression'), f('s4_b', 'Row 4: second part', 'over fitting in'),
    ...optionalPhoto('photo4', 'after this section'),
  ] },
  { title: 'Closing', fields: [
    area('end_title', 'Large line', 'My energy,\nmy rule.'),
    f('end_sign', 'Sign-off', 'BRHMA'),
  ] },
];

export const PAGE_SECTIONS = { home, story };
export const PAGE_NAMES = { home: 'Home page', story: 'Our Story page' };
export const fieldsOf = (page) => PAGE_SECTIONS[page].flatMap((s) => s.fields);

const IMAGE_OK = /^(https?:\/\/|\/(?!\/))\S*$/;
const MAX_GALLERY = 24;

/** Returns the value if it fits the field, otherwise undefined. */
function fit(field, v) {
  if (field.type === 'toggle') return typeof v === 'boolean' ? v : undefined;
  if (field.type === 'images') return Array.isArray(v) && v.length <= MAX_GALLERY && v.every((x) => typeof x === 'string' && x.length <= 600 && IMAGE_OK.test(x)) ? v : undefined;
  if (typeof v !== 'string') return undefined;
  if (field.type === 'image') return v === '' || (v.length <= 600 && IMAGE_OK.test(v)) ? v : undefined;
  if (field.type === 'colour') return /^#[0-9a-f]{6}$/i.test(v) ? v : undefined;
  const text = v.replace(/\r/g, '').trim();
  if (text.length > 2000) return undefined;
  return field.type === 'area' ? text : text.replace(/\n+/g, ' ');
}

/** Originals plus saved changes. Anything unknown or broken in the saved data is ignored. */
export function pageContent(page, saved) {
  return Object.fromEntries(fieldsOf(page).map((field) => {
    const v = saved && Object.prototype.hasOwnProperty.call(saved, field.key) ? fit(field, saved[field.key]) : undefined;
    return [field.key, v === undefined ? field.original : v];
  }));
}

/** Checks what the editor sends and keeps only what differs from the original. Throws with a readable message. */
export function pageChanges(page, input) {
  if (!input || typeof input !== 'object') throw new Error('Nothing to save.');
  const out = {};
  for (const field of fieldsOf(page)) {
    if (!(field.key in input)) continue;
    let v = fit(field, input[field.key]);
    if (v === undefined) {
      const why = field.type === 'images' ? `use up to ${MAX_GALLERY} links that start with https:// or /.` : field.type === 'image' ? 'use a link that starts with https:// or /.' : field.type === 'colour' ? 'choose a colour.' : 'is too long.';
      throw new Error(`${field.label}: ${why}`);
    }
    // An empty main banner would leave a blank first screen, so it goes back to the original.
    if (field.key === 'hero_desktop' && v === '') v = field.original;
    if (JSON.stringify(v) !== JSON.stringify(field.original)) out[field.key] = v;
  }
  return out;
}
