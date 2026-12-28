/**
 * DEMONSTRATION CONTENT. Used by scripts/seed.ts and, while SHOW_MOCK_PRODUCTS is on,
 * by src/services/mock-catalogue.ts. Otherwise the website reads only Supabase. Images are CC0; see docs/ASSET_SOURCES.md.
 */
export type SeedCategory = { slug: string; name: string; description: string; cover: string };
export type SeedCollection = { slug: string; name: string; subtitle: string; description: string; cover: string; featured: boolean };
export type SeedArtwork = {
  slug: string;
  title: string;
  category: string;
  collections: string[];
  price: number;
  /** Longest side in cm. The other side follows the photograph's proportions. */
  longSide: number;
  medium: string;
  surface: string;
  description: string;
  alt: string;
  availability?: "available" | "reserved" | "sold";
  featured?: boolean;
  framed?: boolean;
  source: { museum: string } | { photo: string; page: string; by: string };
  /** Fraction trimmed from each edge to remove paper margins or frame edges. */
  trim?: number;
  /** Centres (0-1) of close-up crops, for photographs large enough to crop. */
  details?: [number, number][];
};
export type SeedGalleryImage = {
  key: string;
  section: "artist" | "studio" | "process" | "commission";
  alt: string;
  caption: string;
  photo: string;
  page: string;
  by: string;
};

const stock = (id: string, page: string, by = "Steve Johnson") => ({
  photo: `https://cdn.stocksnap.io/img-thumbs/960w/${id}.jpg`,
  page: `https://stocksnap.io/photo/${page}-${id}`,
  by,
});

export const categories: SeedCategory[] = [
  { slug: "oil-paintings", name: "Oil Paintings", description: "Slow, layered colour with the depth only oil gives.", cover: "two-poplars-in-wind" },
  { slug: "acrylic-paintings", name: "Acrylic Paintings", description: "Quick-drying, direct and full of energy.", cover: "red-earth-green-water" },
  { slug: "abstract", name: "Abstract", description: "Colour, weight and rhythm without a subject.", cover: "undertow" },
  { slug: "landscapes", name: "Landscapes", description: "Valleys, water and weather.", cover: "vale-of-kashmir" },
  { slug: "canvas-florals", name: "Canvas Florals", description: "Flowers and still life on canvas.", cover: "roses-in-a-green-vase" },
  { slug: "portraits", name: "Portraits", description: "Faces, held still for a while.", cover: "the-blue-feather" },
  { slug: "pencil-sketches", name: "Pencil Sketches", description: "Graphite on paper, close and quiet.", cover: "three-quarter-light" },
  { slug: "handmade-drawings", name: "Handmade Drawings", description: "Charcoal, ink and pastel on paper.", cover: "wind-in-the-poplars" },
];

export const collections: SeedCollection[] = [
  { slug: "valleys-and-water", name: "Valleys & Water", subtitle: "Mountains, rivers and the light between them", description: "Landscapes for people who miss the hills. Lakes held under mountains, coastlines at low tide and the long gold hour at the end of an autumn day.", cover: "vale-of-kashmir", featured: true },
  { slug: "the-flower-room", name: "The Flower Room", subtitle: "Still life with roses, blossom and orchid", description: "Flowers painted as portraits: roses just past their best, a branch of apple blossom, one orchid against the rain. Made for dining rooms, hallways and gifts.", cover: "spring-flowers-at-the-wall", featured: true },
  { slug: "after-dark", name: "After Dark", subtitle: "Dusk, moonlight and embers", description: "Paintings that wake up when the lamps go on. Burning skies, a moonlit bay and deep blue abstracts for evening rooms.", cover: "last-light", featured: true },
  { slug: "quiet-faces", name: "Quiet Faces", subtitle: "Portraits in oil, pastel and pencil", description: "Portraits that reward a second look. They also show the range of finishes available for a commission, from a single pencil line to a full oil.", cover: "the-blue-feather", featured: false },
  { slug: "works-on-paper", name: "Works on Paper", subtitle: "Graphite, charcoal, ink and pastel", description: "Smaller, more intimate pieces on paper. A good place to begin a collection, and easy to hang in a group.", cover: "wind-in-the-poplars", featured: false },
  { slug: "colour-unbound", name: "Colour Unbound", subtitle: "Abstracts in acrylic and oil", description: "Paint for its own sake: palette-knife ridges, dragged pigment and colour that changes with the time of day.", cover: "undertow", featured: false },
];

const oil = { medium: "Oil", surface: "Canvas" };
const acrylic = { medium: "Acrylic", surface: "Canvas" };
const graphite = { medium: "Graphite", surface: "Paper" };
const charcoal = { medium: "Charcoal", surface: "Paper" };

export const artworks: SeedArtwork[] = [
  { slug: "vale-of-kashmir", title: "Vale of Kashmir", category: "landscapes", collections: ["valleys-and-water"], price: 185000, longSide: 130, ...oil, featured: true, framed: true, source: { museum: "2014.12" }, trim: 0.012, details: [[0.68, 0.72], [0.14, 0.3]],
    description: "Morning mist lifts off a lake ringed by mountains, and the far bank catches the first warmth of the day. The distance is built from thin, pale glazes; the trees in front are heavier and darker, so your eye travels a long way in.\n\nA painting for a wide wall, best seen from across the room first and close up afterwards.", alt: "Misty lake in a green valley beneath pale mountains, trees in the foreground" },
  { slug: "last-light", title: "Last Light", category: "landscapes", collections: ["valleys-and-water", "after-dark"], price: 210000, longSide: 140, ...oil, featured: true, framed: true, source: { museum: "1965.233" }, trim: 0.012, details: [[0.32, 0.25], [0.6, 0.72]],
    description: "Ten minutes after sunset, when the clouds go red from underneath and the water keeps the last yellow of the sky. The hills are nearly black, which lets the colour above them burn.\n\nIt looks its best under a warm lamp in the evening.", alt: "Crimson clouds over a dark river valley with a yellow horizon" },
  { slug: "copper-lake", title: "Copper Lake", category: "landscapes", collections: ["valleys-and-water"], price: 98000, longSide: 90, ...oil, source: { museum: "1970.162" }, trim: 0.012, details: [[0.55, 0.4]],
    description: "One colour, pushed as far as it will go. A mountain and its reflection share the same copper haze, separated only by a thin line of trees.\n\nCalm enough for a bedroom, warm enough for a room that faces north.", alt: "Mountain and lake in a warm copper haze" },
  { slug: "sunny-autumn-day", title: "Sunny Autumn Day", category: "landscapes", collections: ["valleys-and-water"], price: 120000, longSide: 100, ...oil, featured: true, source: { museum: "1956.578" }, trim: 0.012, details: [[0.78, 0.25]],
    description: "Tall trees at the edge of a field, half in leaf and half in rust. The edges are soft on purpose: the paint was worked while wet, so branches dissolve into the sky.\n\nThe small red tree on the right is the whole reason for the picture.", alt: "Autumn trees with red and gold leaves at the edge of a green field" },
  { slug: "moon-over-the-bay", title: "Moon over the Bay", category: "landscapes", collections: ["after-dark", "valleys-and-water"], price: 135000, longSide: 120, ...oil, source: { museum: "1970.161" }, trim: 0.012, details: [[0.52, 0.45]], availability: "reserved",
    description: "The moon is hidden, but everything knows where it is. A break in the cloud silvers the water, and the wet stones along the shore pick up what is left.\n\nAlmost monochrome, with more blue in it than a photograph can show.", alt: "Moonlight breaking through clouds over a dark sea and rocky shore" },
  { slug: "the-still-pond", title: "The Still Pond", category: "landscapes", collections: ["valleys-and-water"], price: 88000, longSide: 90, ...oil, source: { museum: "1944.80" }, trim: 0.015, details: [[0.3, 0.45]],
    description: "Grey-green trees leaning over a pond on a windless afternoon. The palette is kept to four or five colours, close in tone, so the painting stays quiet on the wall.", alt: "Feathery trees reflected in a grey pond under a cloudy sky" },
  { slug: "october-hills", title: "October Hills", category: "landscapes", collections: ["valleys-and-water"], price: 110000, longSide: 110, ...oil, source: { museum: "1967.5" }, trim: 0.012, details: [[0.35, 0.72]], availability: "sold",
    description: "A plain of red and russet woodland running out to lilac mountains. Two thirds of the canvas is sky, laid in long horizontal strokes, to give the feeling of standing somewhere high up with nothing in the way.", alt: "Russet autumn woodland stretching to distant lilac mountains" },
  { slug: "low-tide", title: "Low Tide", category: "landscapes", collections: ["valleys-and-water"], price: 145000, longSide: 100, ...oil, featured: true, source: { museum: "1947.196" }, trim: 0.015, details: [[0.7, 0.38], [0.6, 0.75]],
    description: "A pale cliff at midday and its reflection breaking up on the water. The sea is made of short separate strokes in blue, green and a little pink, which only settle into water when you step back.\n\nA bright, open painting for a room that needs air.", alt: "Pale sea cliff reflected in rippling blue water" },
  { slug: "the-pink-cloud", title: "The Pink Cloud", category: "canvas-florals", collections: ["colour-unbound", "valleys-and-water"], price: 95000, longSide: 65, ...oil, source: { museum: "2020.106" }, trim: 0.012, details: [[0.5, 0.35]],
    description: "A summer cloud painted in small separate dabs of coral, violet and pale gold above a garden and a single cypress. From close up it is pure pattern; from the sofa it is six o'clock in the evening.", alt: "Large coral and violet cloud over a garden, painted in small dots" },
  { slug: "winter-sky", title: "Winter Sky", category: "landscapes", collections: ["after-dark"], price: 92000, longSide: 90, ...oil, source: { museum: "1927.388" }, trim: 0.012, details: [[0.5, 0.62]],
    description: "A low sun going down behind bare ground. The light sits in one narrow band between dark earth and darker cloud, and the reds are kept small so that you find them slowly.", alt: "Low red sun under heavy clouds across a frozen marsh" },

  { slug: "terraced-fields", title: "Terraced Fields", category: "oil-paintings", collections: ["colour-unbound"], price: 78000, longSide: 75, ...oil, source: { museum: "2020.117" }, trim: 0.015, details: [[0.45, 0.6]],
    description: "Hillside fields reduced to flat shapes of green, plum and burnt orange. There is no shading at all; the depth comes entirely from one colour sitting against another.", alt: "Flat patchwork of green, plum and orange fields with a slim tree" },
  { slug: "two-poplars-in-wind", title: "Two Poplars in Wind", category: "oil-paintings", collections: ["colour-unbound", "valleys-and-water"], price: 160000, longSide: 90, ...oil, featured: true, source: { museum: "1958.32" }, trim: 0.012, details: [[0.5, 0.3], [0.4, 0.75]],
    description: "Two gold trees twisting upward against a restless blue sky. The paint is thick enough to cast its own shadow, and every stroke follows the direction of the wind.\n\nHang it where side light can catch the ridges.", alt: "Two golden poplar trees against swirling blue sky, thick brushwork" },
  { slug: "river-bend-at-noon", title: "River Bend at Noon", category: "oil-paintings", collections: ["valleys-and-water"], price: 105000, longSide: 90, ...oil, source: { museum: "1963.573" }, trim: 0.012, details: [[0.65, 0.65]],
    description: "A river curling through long grass in full sun. Orange is set directly beside blue all over the canvas, which is why the whole surface seems to hum.", alt: "Bright river bend with orange grasses and blue water" },
  { slug: "white-dress-under-pines", title: "White Dress under Pines", category: "oil-paintings", collections: ["quiet-faces"], price: 150000, longSide: 100, ...oil, framed: true, source: { museum: "1992.398" }, trim: 0.012, details: [[0.65, 0.3]],
    description: "Broken sunlight falling through pine branches onto a white dress. There is hardly any pure white in it: the fabric is made of blue, lilac and warm cream.", alt: "Woman in a long white dress standing in dappled light beneath pine trees" },
  { slug: "yellow-room", title: "The Yellow Room", category: "oil-paintings", collections: ["quiet-faces"], price: 240000, longSide: 130, ...oil, featured: true, framed: true, source: { museum: "1921.1239" }, trim: 0.012, details: [[0.68, 0.3], [0.33, 0.3]],
    description: "A woman in a peacock-blue dress, thinking about something else. Behind her the wall is a sheet of embroidered gold, and the daffodils repeat it in a lighter key.\n\nThe largest figure painting in the demonstration collection.", alt: "Woman in a blue dress seated before a golden wall beside a vase of daffodils" },

  { slug: "spring-flowers-at-the-wall", title: "Spring Flowers at the Wall", category: "canvas-florals", collections: ["the-flower-room"], price: 175000, longSide: 110, ...oil, featured: true, framed: true, source: { museum: "1953.155" }, trim: 0.012, details: [[0.62, 0.85], [0.6, 0.45]],
    description: "Peonies, lilac and hydrangea heaped against a dark wall, as if somebody had just put them down. Each flower is painted at its own speed: quick for the lilac, slow for the open peonies at the bottom.", alt: "Abundant peonies, lilac and hydrangeas against a dark background" },
  { slug: "vase-in-amber-light", title: "Vase in Amber Light", category: "canvas-florals", collections: ["the-flower-room", "colour-unbound"], price: 125000, longSide: 75, ...oil, source: { museum: "1935.233" }, trim: 0.012, details: [[0.5, 0.5]],
    description: "A white vase of garden flowers floating in a field of amber, rose and gold. The background was built first and left to glow, and the bouquet was placed into it last.", alt: "Mixed bouquet in a white vase against a glowing amber background" },
  { slug: "apple-blossom", title: "Apple Blossom", category: "canvas-florals", collections: ["the-flower-room"], price: 68000, longSide: 45, ...oil, source: { museum: "1915.687" }, trim: 0.012, details: [[0.45, 0.32]],
    description: "One cut branch on a table: pink buds, open flowers and the bark they came from. A small painting with a lot of patience in it, and a favourite shape for a gift.", alt: "Branch of pink apple blossom on a dark table" },
  { slug: "orchid-after-rain", title: "Orchid after Rain", category: "canvas-florals", collections: ["the-flower-room", "after-dark"], price: 82000, longSide: 50, ...oil, source: { museum: "1915.461" }, trim: 0.03, details: [[0.6, 0.35]],
    description: "A single pale orchid in front of a wet green forest. The flower is sharp and close, everything behind it is soft, and the air between the two feels heavy.", alt: "Pale pink orchid against a misty dark green forest" },
  { slug: "roses-in-a-green-vase", title: "Roses in a Green Vase", category: "canvas-florals", collections: ["the-flower-room"], price: 98000, longSide: 60, ...oil, featured: true, framed: true, source: { museum: "1941.14" }, trim: 0.012, details: [[0.45, 0.35], [0.5, 0.75]], availability: "reserved",
    description: "Loose roses in red, cream and blush, slightly too many for the vase. The brush was never lifted for long, so the petals run into each other the way they do in a real bunch.", alt: "Red, cream and pink roses in a round green vase" },
  { slug: "gold-chrysanthemum", title: "Gold Chrysanthemum", category: "canvas-florals", collections: ["the-flower-room"], price: 54000, longSide: 45, ...oil, source: { museum: "1958.38" }, trim: 0.015, details: [[0.48, 0.35]],
    description: "One heavy flower head on an ochre ground, drawn almost entirely in line. Somewhere between a painting and a drawing, and easy to live with.", alt: "Single chrysanthemum drawn in line on an ochre background" },

  { slug: "woman-with-a-pendant", title: "Woman with a Pendant", category: "portraits", collections: ["quiet-faces"], price: 165000, longSide: 65, ...oil, source: { museum: "1951.358" }, trim: 0.012, details: [[0.5, 0.25]], availability: "sold",
    description: "A long neck, a tilted head and a small gold pendant holding the composition together. The features are simplified, yet the expression is hard to forget.", alt: "Stylised portrait of a woman with auburn hair, black waistcoat and gold pendant" },
  { slug: "the-blue-feather", title: "The Blue Feather", category: "portraits", collections: ["quiet-faces"], price: 190000, longSide: 90, ...oil, featured: true, framed: true, source: { museum: "1917.400" }, trim: 0.012, details: [[0.62, 0.3], [0.35, 0.55]],
    description: "A woman trims a hat by the window, holding one blue feather up to the light. Everything else in the picture, the robe, the table and the shadows, is a quieter version of that same blue.", alt: "Woman in a blue patterned robe holding a feather at a table" },
  { slug: "study-in-grey", title: "Study in Grey", category: "portraits", collections: ["quiet-faces"], price: 115000, longSide: 80, ...oil, source: { museum: "1972.120" }, trim: 0.012, details: [[0.66, 0.25]],
    description: "A sitter in a wicker chair, turned slightly away. The room is all soft grey, which makes the muted rose of the dress feel like a bright colour.", alt: "Woman seated in a wicker chair in a soft grey room" },
  { slug: "child-in-white", title: "Child in White", category: "portraits", collections: ["quiet-faces"], price: 128000, longSide: 55, ...oil, framed: true, source: { museum: "1982.256" }, trim: 0.012, details: [[0.5, 0.33]],
    description: "A direct, serious gaze above a white collar. A good reference for a family portrait commission: plain background, natural light and all of the attention on the face.", alt: "Portrait of a dark-haired girl in a white and lilac dress" },
  { slug: "out-of-the-mist", title: "Out of the Mist", category: "portraits", collections: ["quiet-faces", "after-dark"], price: 86000, longSide: 50, ...oil, source: { museum: "1967.126" }, trim: 0.012, details: [[0.5, 0.42]],
    description: "A face appearing out of warm brown shadow. It was made largely by taking paint away, wiping light into a dark ground until somebody was there.", alt: "Soft sepia portrait of a woman emerging from shadow" },

  { slug: "undertow", title: "Undertow", category: "abstract", collections: ["colour-unbound", "after-dark"], price: 72000, longSide: 100, ...acrylic, featured: true, source: stock("Z9CLCWFKBH", "blue-abstract"),
    description: "Turquoise dragged over deep blue with a wide, dry brush. Where the top layer skips, the weave of the canvas shows through and the darker colour pulls you under.", alt: "Layered turquoise and deep blue brushstrokes on canvas" },
  { slug: "red-earth-green-water", title: "Red Earth, Green Water", category: "acrylic-paintings", collections: ["colour-unbound"], price: 84000, longSide: 110, ...acrylic, featured: true, source: stock("HAGFBT3KXX", "colorful-art"),
    description: "Three bands: a hot sky, a strip of cool green and dark red ground. It could be a landscape or simply three colours holding each other in balance.", alt: "Horizontal bands of orange, teal and dark red paint" },
  { slug: "night-tide", title: "Night Tide", category: "acrylic-paintings", collections: ["colour-unbound", "after-dark"], price: 66000, longSide: 90, ...acrylic, source: stock("XQESGTCJEV", "dark-abstract"),
    description: "A curve of pale blue turning over in the dark, with sparks of orange thrown off the edge. Made quickly, in one sitting, and left alone.", alt: "Sweeping blue and orange strokes on a dark teal ground" },
  { slug: "monsoon-window", title: "Monsoon Window", category: "abstract", collections: ["colour-unbound"], price: 58000, longSide: 80, ...acrylic, source: stock("IY8KP6RYMV", "messy-abstract"),
    description: "White paint scraped sideways across blue and rust, like rain on glass with a street behind it. The surface has real relief and changes as you walk past.", alt: "White, blue and rust paint scraped across canvas" },
  { slug: "basant", title: "Basant", category: "acrylic-paintings", collections: ["colour-unbound"], price: 76000, longSide: 95, ...acrylic, source: stock("NH46TSWFWC", "messy-abstract"), availability: "sold",
    description: "Kite-festival yellow running into orange and red, over a cool green base. The paint was poured from the top, then stopped with a knife.", alt: "Vertical abstract in yellow, orange and teal with poured paint" },
  { slug: "morning-market", title: "Morning Market", category: "abstract", collections: ["colour-unbound"], price: 69000, longSide: 90, ...acrylic, source: stock("J8HQTPQR4I", "abstract-art"),
    description: "Pale blue, coral and orange laid on with a palette knife in short upright strokes. Busy in the middle, with room to breathe at the sides.", alt: "Palette-knife abstract in light blue, coral and orange" },
  { slug: "paper-boats", title: "Paper Boats", category: "acrylic-paintings", collections: ["colour-unbound"], price: 52000, longSide: 70, ...acrylic, source: stock("Z4U5HRHBUA", "abstract-painting"),
    description: "Soft greys and off-whites interrupted by red and turquoise. Thin charcoal-like lines tie the shapes together, as if someone had tried to map them.", alt: "Abstract of off-white, red and turquoise shapes with thin dark lines" },

  { slug: "three-quarter-light", title: "Three-Quarter Light", category: "pencil-sketches", collections: ["works-on-paper", "quiet-faces"], price: 28000, longSide: 40, ...graphite, source: { museum: "1994.103" }, trim: 0.035, details: [[0.5, 0.42]],
    description: "A head turned away so that only the cheek and the brim of a hat catch the light. Drawn with a broad carpenter's pencil and softened with a fingertip.", alt: "Pencil drawing of a woman in a hat seen from behind in profile" },
  { slug: "long-dark-hair", title: "Long Dark Hair", category: "pencil-sketches", collections: ["works-on-paper", "quiet-faces"], price: 24000, longSide: 35, ...graphite, source: { museum: "1949.439" }, trim: 0.035, details: [[0.45, 0.4]],
    description: "Downcast eyes and a fall of dark hair on warm toned paper. Very little is described; the paper does most of the work.", alt: "Graphite drawing of a woman with long dark hair on toned paper" },
  { slug: "plain-gaze", title: "Plain Gaze", category: "pencil-sketches", collections: ["works-on-paper", "quiet-faces"], price: 26000, longSide: 38, ...graphite, source: { museum: "1951.483" }, trim: 0.04, details: [[0.5, 0.35]], availability: "reserved",
    description: "A frontal portrait with nothing to hide behind. The face is finished, the clothes are barely begun, and that is where it was decided to stop.", alt: "Light pencil portrait of a woman looking directly ahead" },
  { slug: "chestnut-and-pine", title: "Chestnut and Pine", category: "pencil-sketches", collections: ["works-on-paper", "valleys-and-water"], price: 18000, longSide: 42, ...graphite, source: { museum: "1969.241" }, trim: 0.03, details: [[0.25, 0.4]],
    description: "Two trees studied side by side on one sheet: one round and full of leaf, the other all angles. A page from a sketching day, kept as it was.", alt: "Pencil studies of a chestnut tree and a pine tree" },

  { slug: "wind-in-the-poplars", title: "Wind in the Poplars", category: "handmade-drawings", collections: ["works-on-paper", "valleys-and-water"], price: 42000, longSide: 70, ...charcoal, featured: true, framed: true, source: { museum: "2023.112" }, trim: 0.03, details: [[0.55, 0.45]],
    description: "A line of poplars bending over still water before rain. The darks are pressed hard into the paper, and the lights along the bank were lifted out with an eraser.", alt: "Charcoal drawing of poplars bending in the wind beside water" },
  { slug: "end-of-the-harvest", title: "End of the Harvest", category: "handmade-drawings", collections: ["works-on-paper"], price: 38000, longSide: 65, ...charcoal, source: { museum: "1999.49" }, trim: 0.015, details: [[0.3, 0.5]],
    description: "Haystacks dissolving into evening mist. There is not a single hard line in it, only charcoal dust worked into the grain of the paper until the field appears.", alt: "Soft charcoal drawing of haystacks fading into mist" },
  { slug: "boats-at-rest", title: "Boats at Rest", category: "handmade-drawings", collections: ["works-on-paper"], price: 32000, longSide: 55, ...charcoal, source: { museum: "1970.332" }, trim: 0.03, details: [[0.65, 0.45]],
    description: "Fishing boats pulled up at the waterline, put down in a few dark strokes. The rest of the page is left almost empty to make space for the sea.", alt: "Charcoal drawing of fishing boats at the edge of the sea" },
  { slug: "grandfather", title: "Grandfather", category: "handmade-drawings", collections: ["works-on-paper", "quiet-faces"], price: 35000, longSide: 50, ...charcoal, source: { museum: "1944.8" }, trim: 0.03, details: [[0.5, 0.35]],
    description: "An old man looking up at something out of frame. The lines around the eye and jaw carry the likeness, and the coat is only suggested.", alt: "Charcoal profile portrait of an elderly man looking upward" },
  { slug: "dreaming-in-flowers", title: "Dreaming in Flowers", category: "handmade-drawings", collections: ["works-on-paper", "the-flower-room", "quiet-faces"], price: 88000, longSide: 90, medium: "Pastel", surface: "Paper", featured: true, source: { museum: "1926.1976" }, trim: 0.012, details: [[0.3, 0.45], [0.8, 0.4]],
    description: "A girl in profile beside a cloud of flowers that may or may not be real. Pastel in violet, cobalt and coral on grey paper, left unblended so that the colours stay loud.", alt: "Pastel of a girl in profile beside a mass of vivid flowers" },
  { slug: "amaryllis", title: "Amaryllis", category: "handmade-drawings", collections: ["works-on-paper", "the-flower-room"], price: 30000, longSide: 48, medium: "Watercolour and pencil", surface: "Paper", source: { museum: "1923.2490" }, trim: 0.035, details: [[0.5, 0.28]],
    description: "Red trumpets of amaryllis in watercolour over a light pencil drawing. The pencil lines are left visible, so you can see how it was thought out.", alt: "Watercolour of a red amaryllis with green leaves" },
];

export const galleryImages: SeedGalleryImage[] = [
  { key: "at-the-easel", section: "artist", alt: "Painter seated at an easel in a sunlit studio", caption: "Working at the easel", ...stock("ZAJ8B3VGGD", "studio-woman", "Burst") },
  { key: "studio-window", section: "studio", alt: "Brushes in a glass jar beside a bright studio window", caption: "Brushes by the window", ...stock("PSEKRQ0TOP", "studio-artist") },
  { key: "studio-focus", section: "studio", alt: "Painter concentrating on a canvas in warm window light", caption: "Afternoon light", ...stock("TO1A2BRB6H", "focus-studio", "Burst") },
  { key: "worn-brushes", section: "studio", alt: "A row of well-used paint brushes", caption: "Brushes with a few paintings behind them", ...stock("TUGU9ISH84", "collection-artist") },
  { key: "watercolour-pans", section: "studio", alt: "Worn pans of watercolour paint", caption: "Watercolour pans", ...stock("TTEHLKLNAP", "paint-color") },
  { key: "desk-from-above", section: "process", alt: "Palette, paint tubes and brushes laid out on a wooden table", caption: "Choosing the palette", ...stock("TCHBOFXNQ1", "paint-supplies", "Burst") },
  { key: "first-wash", section: "process", alt: "Hand laying down a wash of blue paint with a brush", caption: "The first wash", ...stock("BEWOYG4VRW", "painting-painter", "Bench Accounting") },
  { key: "building-texture", section: "process", alt: "Brushes resting on thick layers of paint", caption: "Building up the surface", ...stock("CY0LQ3KEQ3", "art-paint") },
  { key: "mixing-colour", section: "process", alt: "Open paint pots and brushes on a white table", caption: "Mixing colour", ...stock("0BDFNIEMFZ", "paint-supplies") },
  { key: "framed-room", section: "commission", alt: "Living room with framed pictures on patterned walls and fresh flowers", caption: "Pictures at home", ...stock("PQK21GNW3L", "house-interior", "Flaunter .com") },
];

/** Newest first. The first seven featured works hang on the homepage wall, so sizes and moods are mixed on purpose. */
const lead = [
  "vale-of-kashmir", "the-blue-feather", "red-earth-green-water", "spring-flowers-at-the-wall", "wind-in-the-poplars", "yellow-room", "two-poplars-in-wind",
  "apple-blossom", "night-tide", "three-quarter-light", "river-bend-at-noon",
  "low-tide", "dreaming-in-flowers", "roses-in-a-green-vase", "last-light", "undertow", "sunny-autumn-day",
];
export const hangingOrder: string[] = [
  ...lead,
  ...categories
    .map((c) => artworks.filter((a) => a.category === c.slug && !lead.includes(a.slug)))
    .flatMap((group, g) => group.map((a, i) => ({ slug: a.slug, rank: i + g / 10 })))
    .sort((a, b) => a.rank - b.rank)
    .map((a) => a.slug),
];
