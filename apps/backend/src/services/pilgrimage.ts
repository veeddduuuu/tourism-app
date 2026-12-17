export function pilgrimageGuide(destination:string) {
  if (!/^amritsar(?:,\s*punjab)?$/i.test(destination.trim())) return null;
  return {
    focus:'Sri Harmandir Sahib (Golden Temple), Amritsar',
    source:'https://sgpc.net/storage/2025/06/Sikh-Rehat-Maryada-English-n.pdf#page=27',
    guidance:'Remove footwear before entering the gurdwara. Wash soiled feet. Leave tobacco and other intoxicants outside.',
    limitation:'Confirm opening times, closures and accessible entry directly with the shrine. No live queue or ritual calendar data.',
  };
}
