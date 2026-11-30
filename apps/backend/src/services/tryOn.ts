export interface ClothingOutfit {
  id: string;
  name: string;
  region: string;
  description: string;
  /** Keywords matched against city / destination (lowercase). */
  tags: string[];
  gender: 'anyone' | 'women' | 'men';
}

const OUTFITS: ClothingOutfit[] = [
  {
    id: 'rajasthan-lehenga',
    name: 'Rajasthani Lehenga & Odhni',
    region: 'Rajasthan',
    description: 'Mirror-work lehenga, odhni, and juttis — festive desert court style.',
    tags: ['rajasthan', 'jaipur', 'udaipur', 'jodhpur', 'jaisalmer', 'pushkar', 'bikaner'],
    gender: 'women',
  },
  {
    id: 'rajasthan-bandhani',
    name: 'Bandhani Safa & Angrakha',
    region: 'Rajasthan',
    description: 'Tie-dye safa turban with angrakha kurta and mojari shoes.',
    tags: ['rajasthan', 'jaipur', 'jodhpur', 'jaisalmer', 'udaipur'],
    gender: 'men',
  },
  {
    id: 'punjab-salwar',
    name: 'Punjabi Salwar Kameez',
    region: 'Punjab',
    description: 'Phulkari dupatta over a bright salwar kameez.',
    tags: ['punjab', 'amritsar', 'ludhiana', 'chandigarh', 'patiala'],
    gender: 'women',
  },
  {
    id: 'punjab-kurta',
    name: 'Punjabi Kurta & Pagri',
    region: 'Punjab',
    description: 'Cotton kurta-pajama with a colourful pagri.',
    tags: ['punjab', 'amritsar', 'ludhiana', 'chandigarh'],
    gender: 'men',
  },
  {
    id: 'kerala-kasavu',
    name: 'Kasavu Mundu & Neryathu',
    region: 'Kerala',
    description: 'Ivory cotton with gold kasavu border — Onam and temple wear.',
    tags: ['kerala', 'kochi', 'kozhikode', 'thiruvananthapuram', 'alleppey', 'munnar', 'backwaters'],
    gender: 'anyone',
  },
  {
    id: 'tamil-saree',
    name: 'Kanchipuram Silk Saree',
    region: 'Tamil Nadu',
    description: 'Heavy silk, temple border, and gold jewellery.',
    tags: ['tamil nadu', 'chennai', 'madurai', 'thanjavur', 'kanchipuram', 'mahabalipuram'],
    gender: 'women',
  },
  {
    id: 'bengal-tant',
    name: 'Bengali Tant Saree',
    region: 'West Bengal',
    description: 'Light tant cotton with a red border — Durga Puja classic.',
    tags: ['west bengal', 'bengal', 'kolkata', 'darjeeling', 'sundarbans'],
    gender: 'women',
  },
  {
    id: 'kashmir-pheran',
    name: 'Kashmiri Pheran',
    region: 'Kashmir',
    description: 'Embroidered wool pheran for mountain mornings.',
    tags: ['kashmir', 'srinagar', 'gulmarg', 'pahalgam', 'ladakh', 'leh', 'himachal', 'manali', 'shimla'],
    gender: 'anyone',
  },
  {
    id: 'goa-kunbi',
    name: 'Goan Kunbi Saree',
    region: 'Goa',
    description: 'Checked cotton kunbi drape with a seaside casual twist.',
    tags: ['goa', 'panaji', 'calangute', 'old goa'],
    gender: 'women',
  },
  {
    id: 'assam-mekhela',
    name: 'Mekhela Chador',
    region: 'Assam',
    description: 'Muga silk mekhela chador with traditional jewellery.',
    tags: ['assam', 'guwahati', 'kaziranga', 'majuli'],
    gender: 'women',
  },
  {
    id: 'india-saree',
    name: 'Classic Silk Saree',
    region: 'India',
    description: 'A graceful silk saree with simple gold jewellery.',
    tags: [],
    gender: 'women',
  },
  {
    id: 'india-kurta',
    name: 'Cotton Kurta Set',
    region: 'India',
    description: 'Breathable kurta, churidar, and a light stole for temples and forts.',
    tags: [],
    gender: 'anyone',
  },
];

export function outfitsForLocation(city?: string, destination?: string): ClothingOutfit[] {
  const hay = `${city ?? ''} ${destination ?? ''}`.toLowerCase();
  const matched = OUTFITS.filter(
    (o) => o.tags.length > 0 && o.tags.some((t) => hay.includes(t))
  );
  const fallbacks = OUTFITS.filter((o) => o.tags.length === 0);
  const list = matched.length ? [...matched, ...fallbacks] : fallbacks;
  const seen = new Set<string>();
  return list.filter((o) => {
    if (seen.has(o.id)) return false;
    seen.add(o.id);
    return true;
  });
}

export function getOutfit(id: string): ClothingOutfit | undefined {
  return OUTFITS.find((o) => o.id === id);
}

function buildTryOnPrompt(outfit: ClothingOutfit, gender: string, city: string): string {
  const person =
    gender === 'men'
      ? 'a South Asian man, 28 years old'
      : gender === 'women'
        ? 'a South Asian woman, 26 years old'
        : 'a South Asian traveler, mid-20s';

  return [
    'Photorealistic full-body fashion photograph,',
    person,
    `wearing authentic ${outfit.name} (${outfit.description})`,
    `standing in ${city || outfit.region}, India,`,
    'natural daylight, shallow depth of field, travel magazine style,',
    'no text, no watermark, no logo',
  ].join(' ');
}

/** Public image URL via Pollinations (no API key). Cached by prompt on their CDN. */
export function tryOnImageUrl(outfit: ClothingOutfit, gender: string, city: string): string {
  const prompt = buildTryOnPrompt(outfit, gender, city);
  const params = new URLSearchParams({
    width: '768',
    height: '1024',
    nologo: 'true',
    seed: String(
      Math.abs(
        [...outfit.id, gender, city].reduce((a, c) => a + c.charCodeAt(0), 0)
      )
    ),
  });
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}?${params.toString()}`;
}
