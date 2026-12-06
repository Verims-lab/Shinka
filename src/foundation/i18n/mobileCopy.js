const copy = {
  en: { pull: 'Pull down to refresh', release: 'Release to refresh', close: 'Close', selected: 'Selected', check: 'Check / retry the same change', unknown: 'This change may have been saved. Check it before making another change' },
  tr: { pull: 'Yenilemek için aşağı çek', release: 'Yenilemek için bırak', close: 'Kapat', selected: 'Seçili', check: 'Kontrol et / aynı işlemi tekrar dene', unknown: 'Bu değişiklik kaydedilmiş olabilir. Başka bir değişiklik yapmadan önce kontrol et' },
};
export const mobileCopy = (key, language) => (copy[language] || copy.en)[key];