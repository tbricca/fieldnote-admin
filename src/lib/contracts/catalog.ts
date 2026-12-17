import type { Category, ProductBadge } from "./types";

/**
 * The 48-product catalog from the storefront's seed spec
 * (Fieldnote docs/02-seed-data-spec.md): 6 categories, two-word names,
 * prices ending in 5 or 9, compare-at prices on roughly 20% of products.
 * The six products the storefront's mock Shopify client returns keep the
 * same titles and photos so the two apps agree.
 */
export interface CatalogItem {
  code: string; // SKU stem, e.g. "FN-JKT-0142"
  title: string;
  category: Category;
  price: number;
  compareAt?: number;
  badges?: ProductBadge[];
  sizes: "apparel" | "footwear" | "pack" | "one";
  colors: string[];
  popularity: number;
  imageUrl?: string;
  imageAlt?: string;
  description: string;
  status?: "active" | "draft";
}

const u = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=400&q=70`;

export const CATALOG: CatalogItem[] = [
  // Outerwear (10)
  { code: "FN-JKT-0142", title: "Cascade 3L Shell", category: "Outerwear", price: 389, badges: ["Best Seller"], sizes: "apparel", colors: ["Moss", "Slate"], popularity: 10, imageUrl: u("photo-1551698618-1dfe5d97d256"), imageAlt: "Cascade 3L Shell rain jacket, worn skiing", description: "3-layer waterproof laminate shell with pit zips and a helmet-compatible hood." },
  { code: "FN-JKT-0188", title: "Ridgeline Down Parka", category: "Outerwear", price: 549, compareAt: 649, badges: ["Limited"], sizes: "apparel", colors: ["Black", "Ember"], popularity: 5, description: "800-fill responsibly sourced down parka for deep-winter days." },
  { code: "FN-JKT-0103", title: "Fieldweight Anorak", category: "Outerwear", price: 189, sizes: "apparel", colors: ["Sand", "Moss"], popularity: 4, description: "Packable ripstop anorak with a kangaroo chest pocket." },
  { code: "FN-JKT-0117", title: "Squall Wind Shell", category: "Outerwear", price: 149, sizes: "apparel", colors: ["Glacier", "Black"], popularity: 5, description: "92 g wind shell that stuffs into its own pocket." },
  { code: "FN-JKT-0125", title: "Timberline Insulated Jacket", category: "Outerwear", price: 279, sizes: "apparel", colors: ["Moss", "Rust"], popularity: 6, description: "Synthetic insulation that stays warm when wet." },
  { code: "FN-JKT-0131", title: "Driftwood Rain Jacket", category: "Outerwear", price: 229, sizes: "apparel", colors: ["Slate", "Sand"], popularity: 5, description: "2.5-layer everyday rain jacket with a stowable hood." },
  { code: "FN-JKT-0156", title: "Summit Hardshell", category: "Outerwear", price: 499, badges: ["New"], sizes: "apparel", colors: ["Ember", "Black"], popularity: 3, description: "Alpine 3-layer shell with reinforced shoulders for pack wear." },
  { code: "FN-JKT-0163", title: "Harbor Field Coat", category: "Outerwear", price: 319, sizes: "apparel", colors: ["Olive", "Navy"], popularity: 2, description: "Waxed-cotton field coat with a removable liner." },
  { code: "FN-JKT-0170", title: "Alpenglow Down Vest", category: "Outerwear", price: 179, sizes: "apparel", colors: ["Moss", "Black"], popularity: 4, description: "700-fill down vest for layering under a shell." },
  { code: "FN-JKT-0194", title: "Coastline Softshell", category: "Outerwear", price: 199, sizes: "apparel", colors: ["Slate"], popularity: 3, description: "Stretch softshell with a brushed interior.", status: "draft" },

  // Packs & Bags (9)
  { code: "FN-PCK-0221", title: "Longhaul 45L Pack", category: "Packs & Bags", price: 279, badges: ["Best Seller"], sizes: "pack", colors: ["Moss", "Black"], popularity: 9, imageUrl: u("photo-1553062407-98eeb64c6a62"), imageAlt: "Longhaul 45L Pack on a trail", description: "45-litre travel pack with a clamshell opening and stowable harness." },
  { code: "FN-PCK-0240", title: "Daybreak 22L", category: "Packs & Bags", price: 129, compareAt: 159, sizes: "one", colors: ["Sand", "Moss", "Black"], popularity: 7, description: "Everyday daypack with a padded laptop sleeve." },
  { code: "FN-PCK-0255", title: "Waypoint Duffel 60L", category: "Packs & Bags", price: 199, badges: ["New"], sizes: "one", colors: ["Black", "Ember"], popularity: 6, imageUrl: u("photo-1622560480605-d83c853bc5c3"), imageAlt: "Waypoint Duffel 60L travel bag", description: "Weatherproof duffel with backpack straps." },
  { code: "FN-PCK-0262", title: "Ridgerunner 30L", category: "Packs & Bags", price: 189, sizes: "pack", colors: ["Slate", "Moss"], popularity: 4, description: "Fast-and-light hiking pack with a ventilated back panel." },
  { code: "FN-PCK-0268", title: "Courier Sling", category: "Packs & Bags", price: 59, sizes: "one", colors: ["Black", "Sand"], popularity: 6, description: "Crossbody sling for the essentials." },
  { code: "FN-PCK-0274", title: "Basecamp Haul Bag", category: "Packs & Bags", price: 149, sizes: "one", colors: ["Ember"], popularity: 3, description: "Hauling bag in 1000D coated nylon." },
  { code: "FN-PCK-0281", title: "Transit Roller 40L", category: "Packs & Bags", price: 329, sizes: "one", colors: ["Black"], popularity: 2, description: "Carry-on roller with a repairable wheel kit." },
  { code: "FN-PCK-0287", title: "Trailhead Hip Pack", category: "Packs & Bags", price: 69, sizes: "one", colors: ["Moss", "Black", "Glacier"], popularity: 5, description: "Two-pocket hip pack for short hikes." },
  { code: "FN-PCK-0293", title: "Summit Pack 65L", category: "Packs & Bags", price: 299, badges: ["Pro Only"], sizes: "pack", colors: ["Slate"], popularity: 2, description: "Expedition pack offered to Pro outfitters." },

  // Footwear (8)
  { code: "FN-FTW-0310", title: "Traverse Mid GTX", category: "Footwear", price: 249, badges: ["Best Seller"], sizes: "footwear", colors: ["Brown", "Black"], popularity: 9, imageUrl: u("photo-1520639888713-7851133b1ed0"), imageAlt: "Traverse Mid GTX hiking boots", description: "Waterproof mid-height hiker with a Vibram outsole." },
  { code: "FN-FTW-0325", title: "Camp Slip-On", category: "Footwear", price: 99, sizes: "footwear", colors: ["Sand", "Black"], popularity: 5, description: "Packable camp shoe with a collapsible heel." },
  { code: "FN-FTW-0331", title: "Switchback Trail Runner", category: "Footwear", price: 149, sizes: "footwear", colors: ["Glacier", "Ember"], popularity: 7, description: "Grippy trail runner with a rock plate." },
  { code: "FN-FTW-0337", title: "Granite Approach Shoe", category: "Footwear", price: 169, sizes: "footwear", colors: ["Slate"], popularity: 3, description: "Sticky-rubber approach shoe for scrambles." },
  { code: "FN-FTW-0343", title: "Talus Low", category: "Footwear", price: 139, sizes: "footwear", colors: ["Brown", "Moss"], popularity: 4, description: "Low-cut day hiker with a wide toe box." },
  { code: "FN-FTW-0349", title: "Frostline Winter Boot", category: "Footwear", price: 229, compareAt: 259, sizes: "footwear", colors: ["Black"], popularity: 4, description: "Insulated winter boot rated to -25°C." },
  { code: "FN-FTW-0355", title: "Riverbed Sandal", category: "Footwear", price: 109, sizes: "footwear", colors: ["Black", "Sand"], popularity: 2, description: "Water sandal with a quick-drain footbed." },
  { code: "FN-FTW-0361", title: "Canyon Hiker", category: "Footwear", price: 199, badges: ["New"], sizes: "footwear", colors: ["Brown"], popularity: 3, description: "Breathable hiker for hot, dry trails." },

  // Layers (8)
  { code: "FN-LYR-0402", title: "Merino 190 Crew", category: "Layers", price: 95, sizes: "apparel", colors: ["Black", "Moss", "Sand"], popularity: 8, description: "190 gsm Merino wool base layer." },
  { code: "FN-LYR-0418", title: "Gridfleece Half-Zip", category: "Layers", price: 119, compareAt: 149, sizes: "apparel", colors: ["Ember", "Slate"], popularity: 6, description: "Grid fleece mid-layer that breathes on the climb." },
  { code: "FN-LYR-0424", title: "Merino 250 Hoodie", category: "Layers", price: 159, sizes: "apparel", colors: ["Moss", "Black"], popularity: 4, description: "Heavier Merino hoodie for cold mornings." },
  { code: "FN-LYR-0431", title: "Basin Tech Tee", category: "Layers", price: 45, sizes: "apparel", colors: ["Sand", "Glacier", "Black"], popularity: 7, description: "Quick-dry tee with odor control." },
  { code: "FN-LYR-0437", title: "Thermal Grid Tights", category: "Layers", price: 79, sizes: "apparel", colors: ["Black"], popularity: 4, description: "Grid-back thermal tights." },
  { code: "FN-LYR-0443", title: "Loft Pile Fleece", category: "Layers", price: 139, badges: ["New"], sizes: "apparel", colors: ["Sand", "Moss"], popularity: 5, description: "High-pile fleece jacket with a recycled shell." },
  { code: "FN-LYR-0449", title: "Sun Hoodie", category: "Layers", price: 69, sizes: "apparel", colors: ["Glacier", "Sand"], popularity: 4, description: "UPF 50 sun hoodie." },
  { code: "FN-LYR-0455", title: "Alpha Midlayer", category: "Layers", price: 149, sizes: "apparel", colors: ["Slate", "Ember"], popularity: 3, description: "Active insulation for stop-and-go days." },

  // Accessories (8)
  { code: "FN-ACC-0501", title: "Trailhead Cap", category: "Accessories", price: 38, sizes: "one", colors: ["Moss", "Sand", "Black"], popularity: 6, description: "Five-panel cap with a packable brim." },
  { code: "FN-ACC-0522", title: "Dryline Stuff Sack Set", category: "Accessories", price: 42, badges: ["New"], sizes: "one", colors: ["Assorted"], popularity: 5, description: "Three roll-top stuff sacks in 5, 10 and 15 L." },
  { code: "FN-ACC-0507", title: "Merino Beanie", category: "Accessories", price: 35, sizes: "one", colors: ["Ember", "Slate", "Moss"], popularity: 6, description: "Fine-gauge Merino beanie." },
  { code: "FN-ACC-0513", title: "Ridge Trekking Poles", category: "Accessories", price: 89, sizes: "one", colors: ["Black"], popularity: 4, description: "Carbon trekking poles with flick locks." },
  { code: "FN-ACC-0518", title: "Liner Gloves", category: "Accessories", price: 29, sizes: "apparel", colors: ["Black"], popularity: 5, description: "Touchscreen-friendly liner gloves." },
  { code: "FN-ACC-0527", title: "Hiker Sock 3-Pack", category: "Accessories", price: 45, sizes: "apparel", colors: ["Assorted"], popularity: 7, description: "Merino blend crew socks." },
  { code: "FN-ACC-0533", title: "Headlamp 400", category: "Accessories", price: 59, sizes: "one", colors: ["Black"], popularity: 4, description: "400-lumen rechargeable headlamp." },
  { code: "FN-ACC-0539", title: "Gaiter Neck Wrap", category: "Accessories", price: 18, sizes: "one", colors: ["Moss", "Ember"], popularity: 3, description: "Merino neck gaiter." },

  // Camp & Travel (5)
  { code: "FN-CMP-0601", title: "Basin Trail Bottle", category: "Camp & Travel", price: 48, sizes: "one", colors: ["Moss", "Sand"], popularity: 7, imageUrl: u("photo-1523362628745-0c100150b504"), imageAlt: "Basin Trail Bottle on a rock", description: "Double-wall insulated bottle, 750 ml." },
  { code: "FN-CMP-0615", title: "Nightfall 20° Bag", category: "Camp & Travel", price: 279, compareAt: 329, badges: ["Limited"], sizes: "one", colors: ["Ember"], popularity: 4, description: "20°F down sleeping bag with a draft collar." },
  { code: "FN-CMP-0621", title: "Ridge Line 2P Tent", category: "Camp & Travel", price: 449, badges: ["Best Seller"], sizes: "one", colors: ["Sand"], popularity: 5, imageUrl: u("photo-1504280390367-361c6d9f38f4"), imageAlt: "Ridge Line 2P Tent pitched at camp", description: "Two-person freestanding backpacking tent." },
  { code: "FN-CMP-0628", title: "Camp Kitchen Kit", category: "Camp & Travel", price: 89, sizes: "one", colors: ["Assorted"], popularity: 3, description: "Nesting pot, two mugs and a folding spork." },
  { code: "FN-CMP-0634", title: "Packable Camp Chair", category: "Camp & Travel", price: 119, sizes: "one", colors: ["Moss", "Black"], popularity: 3, description: "1 kg camp chair with a stuff sack." },
];

export const SIZE_SETS: Record<CatalogItem["sizes"], string[]> = {
  apparel: ["S", "M", "L", "XL"],
  footwear: ["8", "9", "10", "11", "12"],
  pack: ["S/M", "L/XL"],
  one: [""],
};

export const FIRST_NAMES = [
  "Elena", "Isabela", "Marcus", "Aisha", "Sofia", "Ethan", "Zara", "Noah", "Priya", "Lucas", "Mei", "Omar", "Hannah",
  "Diego", "Freya", "Kenji", "Amara", "Leo", "Nadia", "Theo", "Ines", "Samuel", "Yara", "Felix", "Chloe", "Mateo",
  "Ava", "Ravi", "Lena", "Jonah", "Maya", "Tomas", "Eva", "Kai", "Rosa", "Adrian", "Lila", "Hugo", "Nora", "Arjun",
  "Clara", "Malik", "Ingrid", "Owen", "Sana", "Elias", "Julia", "Kofi", "Wren", "Dmitri",
] as const;

export const LAST_NAMES = [
  "Petrova", "Moreira", "Webb", "Okafor", "Marchetti", "Park", "Qureshi", "Lindqvist", "Raman", "Ferreira", "Tanaka",
  "Haddad", "Becker", "Alvarez", "Nilsen", "Mori", "Mensah", "Rossi", "Karimi", "Laurent", "Castillo", "Brennan",
  "Sato", "Novak", "Duarte", "Hughes", "Iyer", "Kowalski", "Olsen", "Reyes", "Abara", "Fischer", "Kaur", "Larsen",
  "Moreau", "Nakamura", "Osei", "Pereira", "Quinn", "Salazar",
] as const;

export const EMAIL_DOMAINS = [
  "tundramail.example", "sierramail.example", "switchback.example", "summitpost.example", "dolomitepost.example",
  "ridgecrest.example", "karakorum.example", "alpenmail.example", "basecamp.example", "trailpost.example",
] as const;

export const PRO_COMPANIES = [
  "Northbound Guides", "Cedar Peak Outfitters", "Glacier Ridge Rescue", "Saltmarsh Kayak Co.", "High Desert Expeditions",
  "Bluebird Ski School", "Riverbend Adventure Camp", "Granite State Trail Crew", "Coastal Range Search & Rescue",
  "Timber & Tide Tours", "Upslope Climbing Gym", "Wildflower Outdoor School",
] as const;

export const CITIES = [
  ["Portland", "OR", "97205"], ["Seattle", "WA", "98101"], ["Denver", "CO", "80202"], ["Boulder", "CO", "80302"],
  ["Salt Lake City", "UT", "84101"], ["San Francisco", "CA", "94110"], ["Oakland", "CA", "94612"], ["Bend", "OR", "97701"],
  ["Missoula", "MT", "59801"], ["Austin", "TX", "78701"], ["Burlington", "VT", "05401"], ["Asheville", "NC", "28801"],
  ["Minneapolis", "MN", "55401"], ["Boise", "ID", "83702"], ["Flagstaff", "AZ", "86001"], ["Brooklyn", "NY", "11211"],
] as const;

export const STREETS = ["Alder St", "Cedar Ave", "Juniper Ln", "Birch Rd", "Aspen Way", "Willow Ct", "Summit Dr", "Ridge Rd"] as const;
