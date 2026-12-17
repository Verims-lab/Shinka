const countryNames = {
  tr: typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['tr'], { type: 'region', style: 'short' }) : null,
  en: typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null,
};

export function placeLabel(place, language = 'en') {
  if (!place?.birthplace_name) return '';
  const { birthplace_name: name, birthplace_country_code: code, birthplace_region_name: region } = place;
  if (place.place_kind === 'COUNTRY') return name;
  const country = /^[A-Z]{2}$/.test(code ?? '') ? (countryNames[language]?.of(code) || code) : '';
  return [name, region || place.place_path?.[1], country && country !== name ? country : null].filter(Boolean).join(', ');
}