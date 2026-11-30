/**
 * Wikidata QIDs we treat as tourist-worthy instance types (no P279* walk).
 * Checked against Wikidata labels on 2026-10-13: several earlier ids pointed
 * at unrelated items (e.g. "waterfall" was roller coaster, "gurdwara" a
 * Spanish church), so gurdwaras, stupas, waterfalls, hill stations,
 * mausoleums and stepwells were never discovered. Keep the label comments
 * exact so a wrong id is easy to spot.
 */
export const PLACE_CLASS_QIDS = [
  'Q570116', // tourist attraction
  'Q4989906', // monument
  'Q839954', // archaeological site
  'Q842402', // Hindu temple
  'Q44539', // temple
  'Q2613100', // Jain temple
  'Q32815', // mosque
  'Q16970', // church building
  'Q337986', // gurdwara
  'Q5393308', // Buddhist temple
  'Q180987', // stupa
  'Q23413', // castle
  'Q1785071', // fort
  'Q16560', // palace
  'Q33506', // museum
  'Q207694', // art museum
  'Q34038', // waterfall
  'Q46169', // national park
  'Q473972', // protected area (wildlife sanctuaries)
  'Q23397', // lake
  'Q40080', // beach
  'Q35509', // cave
  'Q8502', // mountain
  'Q2393184', // hill station
  'Q1107656', // garden
  'Q167346', // botanical garden
  'Q5003624', // memorial
  'Q162875', // mausoleum
  'Q381885', // tomb
  'Q1473950', // stepwell
  'Q35112127', // historic building
  'Q210272', // cultural heritage
  'Q420962', // heritage railway (toy trains etc.)
  'Q12323', // dam (optional scenic)
  'Q12518', // tower
  'Q48356', // minaret (Qutb Minar)
  'Q62832', // observatory (Jantar Mantar)
  'Q143912', // triumphal arch (India Gate, Gateway of India)
  'Q1010155', // ghat (Varanasi, Haridwar, Ujjain riverfronts)
] as const;

const TEMPLE = new Set([
  'Q842402', // Hindu temple
  'Q44539', // temple
  'Q2613100', // Jain temple
  'Q32815', // mosque
  'Q16970', // church building
  'Q337986', // gurdwara
  'Q5393308', // Buddhist temple
  'Q180987', // stupa
]);
const FORT = new Set(['Q23413', 'Q1785071']);
const MUSEUM = new Set(['Q33506', 'Q207694']);
const BEACH = new Set(['Q40080']);
const HILL = new Set(['Q8502', 'Q2393184']);
const NATURE = new Set([
  'Q34038', // waterfall
  'Q46169', // national park
  'Q473972', // protected area
  'Q23397', // lake
  'Q35509', // cave
  'Q1107656', // garden
  'Q167346', // botanical garden
]);

export function categoryFromClassIds(classIds: string[]): string {
  if (classIds.some((id) => TEMPLE.has(id))) return 'temple';
  if (classIds.some((id) => FORT.has(id))) return 'fort';
  if (classIds.some((id) => MUSEUM.has(id))) return 'museum';
  if (classIds.some((id) => BEACH.has(id))) return 'beach';
  if (classIds.some((id) => HILL.has(id))) return 'hill';
  if (classIds.some((id) => NATURE.has(id))) return 'nature';
  if (classIds.length === 0) return 'other';
  return 'heritage';
}
