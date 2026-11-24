import type { ImageSourcePropType } from 'react-native';

// These Commons photographs have documented licenses and visible in-app credits.
// They remain editorial illustrations of the named places, not live views.
export interface CuratedMedia {
  id: string;
  place: string;
  state: string;
  image: ImageSourcePropType;
  author: string;
  license: string;
  licenseUrl: string;
  sourceUrl: string;
}
export const CURATED_MEDIA: CuratedMedia[] = [
  {id:'7fbb4af3-2850-41cc-92b4-92ed6240f971',place:'Taj Mahal',state:'Uttar Pradesh',image:require('../assets/images/curated/taj_today.jpg'),author:'IM3847',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',sourceUrl:'https://commons.wikimedia.org/wiki/File:Complete_view_of_Tajmahal.jpg'},
  {id:'dc74ef89-3076-44ec-9c3d-961ffc6373ff',place:'Hawa Mahal',state:'Rajasthan',image:require('../assets/images/curated/hawa_mahal_new.jpg'),author:'Donvikro',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',sourceUrl:'https://commons.wikimedia.org/wiki/File:Hawa_Mahal,_Jaipur,_Rajasthan,_India_in_2026.jpg'},
  {id:'aba4123c-54b8-435c-b46a-9875eab1fb82',place:'Virupaksha Temple',state:'Karnataka',image:require('../assets/images/curated/hampi_temple.jpg'),author:'Vyacheslav Argenberg',license:'CC BY 4.0',licenseUrl:'https://creativecommons.org/licenses/by/4.0/',sourceUrl:'https://commons.wikimedia.org/wiki/File:Hampi,_Virupaksha_Temple,_Karnataka,_India.jpg'},
  {id:'2c9b1930-2689-443e-a6d6-1abc41966479',place:'Golden Temple',state:'Punjab',image:require('../assets/images/curated/golden_temple.jpg'),author:'Pppsn',license:'CC BY-SA 4.0',licenseUrl:'https://creativecommons.org/licenses/by-sa/4.0/',sourceUrl:'https://commons.wikimedia.org/wiki/File:GoldenTempleAmritsar.jpg'},
  {id:'176647e5-15ef-4a74-9556-18f26df3c08e',place:'Alleppey Backwaters',state:'Kerala',image:require('../assets/images/curated/kerala_backwater.jpg'),author:'Utpal Nath',license:'CC BY 2.0',licenseUrl:'https://creativecommons.org/licenses/by/2.0/',sourceUrl:'https://commons.wikimedia.org/wiki/File:Kerala_backwater.jpg'},
];
export const HISTORIC_TAJ: CuratedMedia = {id:'taj-1900',place:'Taj Mahal, circa 1890–1900',state:'Uttar Pradesh',image:require('../assets/images/curated/taj_1900.jpg'),author:'Detroit Publishing Co. / Photoglob Zürich',license:'Public domain',licenseUrl:'https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia',sourceUrl:'https://commons.wikimedia.org/wiki/File:Taj_Mahal,_Agra,_India,_ca._1900.jpg'};
export const CURATED_BY_ID = new Map(CURATED_MEDIA.map(item => [item.id,item]));
export const CURATED_PLACE_IDS = CURATED_MEDIA.map(item => item.id).join(',');
