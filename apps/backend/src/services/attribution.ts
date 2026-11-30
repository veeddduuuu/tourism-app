/**
 * Source credit for ingested place content. Briefs are Wikipedia intro
 * extracts (CC BY-SA 4.0, which requires attribution + link); thumbnails come
 * from Wikimedia Commons, where each file has its own licence on its file page.
 */
export interface PlaceAttribution {
  text: string;
  url: string | null;
  license: string | null;
  licenseUrl: string | null;
  imageCredit: string | null;
}

const COMMONS_IMAGE = /^https?:\/\/([a-z0-9-]+\.)*wikimedia\.org\//i;

export function placeAttribution(row: {
  source: string | null;
  wikipediaUrl: string | null;
  images: unknown;
}): PlaceAttribution | null {
  const images = Array.isArray(row.images) ? row.images : [];
  const fromCommons = images.some((u) => typeof u === 'string' && COMMONS_IMAGE.test(u));
  const imageCredit = fromCommons ? 'Image: Wikimedia Commons (licence on the file page)' : null;

  if (row.wikipediaUrl && (row.source ?? '').includes('wikipedia')) {
    return {
      text: 'Description from Wikipedia',
      url: row.wikipediaUrl,
      license: 'CC BY-SA 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      imageCredit,
    };
  }
  // Hand-written (seed/curated) text with a reference link.
  if (row.wikipediaUrl) {
    return { text: 'Read more on Wikipedia', url: row.wikipediaUrl, license: null, licenseUrl: null, imageCredit };
  }
  if (imageCredit) {
    return { text: 'Aaroh catalog', url: null, license: null, licenseUrl: null, imageCredit };
  }
  return null;
}
