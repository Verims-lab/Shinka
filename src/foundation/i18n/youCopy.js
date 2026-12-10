import { APPROVED_COPY } from '../uiuxTables';
import { onboardingCopy } from './onboardingCopy';
// You interface copy only. No legal text or notification-delivery claims.
export const YOU_COPY = Object.freeze({
  en: {
    languageUnknown:'Your language save is unconfirmed. Check App Preferences in You', languageError:APPROVED_COPY.you[2], title:'You', profile:'Personal details', preferences:'App Preferences', account:'Account & Privacy',
    display_name:'Name (optional)', nameLabel:'Name', birth_date:'Date of birth', birth_time:'Birth time (optional)', birthTimeLabel:'Birth time', sun:'Sun sign',
    edit:'Edit profile', save:'Save', cancel:APPROVED_COPY.you[12], saved:'Profile saved.',
    loading:'Loading…', saving:'Saving…', loadError:'We couldn’t load your profile. Please try again',
    loadWait:'Your profile is temporarily unavailable. Try again in a moment.', reload:'Try again',
    saveError:APPROVED_COPY.you[0], unknown:'The save result is unconfirmed. Check the saved values before retrying',
    check:'Check saved result', retry:'Retry the same save', conflict:'These values changed elsewhere. Reopen the saved values and review your draft',
    reopen:'Reopen saved values', language:'Language', appearance:'Appearance', themeLight:'Light', themeDark:'Dark',
    preferencesSaved:'Preferences saved.', preferencesDraft:'Unsaved changes. Tap Save to apply.', privacy:'Privacy Policy', terms:'Terms of Service',
    consent:'Health Data Consent', consentDetails:'Health Data Consent details', GRANTED:'Consent granted', WITHDRAWN:'Consent withdrawn', NOT_GIVEN:'Consent not given', signOut:'Sign Out', back:'Back to Shinka',
    ARIES:'Aries',TAURUS:'Taurus',GEMINI:'Gemini',CANCER:'Cancer',LEO:'Leo',VIRGO:'Virgo',LIBRA:'Libra',SCORPIO:'Scorpio',SAGITTARIUS:'Sagittarius',CAPRICORN:'Capricorn',AQUARIUS:'Aquarius',PISCES:'Pisces',
  },
  tr: {
    languageUnknown:'Dil tercihin doğrulanamadı. Profil ekranından kayıtlı tercihini kontrol et', languageError:'Dil tercihin güncellenemedi. Lütfen tekrar dene', title:'Profil',profile:'Kişisel bilgiler',preferences:'Uygulama Tercihleri',account:'Hesap ve Gizlilik',
    display_name:'İsim (isteğe bağlı)',nameLabel:'İsim',birth_date:'Doğum tarihi',birth_time:'Doğum saati (isteğe bağlı)',birthTimeLabel:'Doğum saati',sun:'Güneş burcu',
    edit:'Profili düzenle',save:'Kaydet',cancel:'Vazgeç',saved:'Profil kaydedildi.',loading:'Yükleniyor…',saving:'Kaydediliyor…',loadError:'Profilin yüklenemedi. Lütfen tekrar dene',
    loadWait:'Profilin şu anda yüklenemiyor. Biraz sonra tekrar dene.', reload:'Tekrar dene',
    saveError:onboardingCopy('saveError','tr'),unknown:'Kayıt sonucu doğrulanamadı. Yeniden denemeden önce kayıtlı değerleri kontrol et',
    check:'Kayıt sonucunu kontrol et',retry:'Aynı kaydı yeniden dene',conflict:'Bu değerler başka bir yerde değişti. Kayıtlı değerleri yeniden açıp taslağını gözden geçir',
    reopen:'Kayıtlı değerleri yeniden aç',language:'Dil',appearance:'Görünüm',themeLight:'Açık',themeDark:'Koyu',
    preferencesSaved:'Tercihler kaydedildi.',preferencesDraft:'Kaydedilmemiş değişiklik var. Uygulamak için Kaydet’e dokun.',
    privacy:'Gizlilik Politikası',terms:'Kullanım Koşulları',consent:'Sağlık Verisi Onamı',consentDetails:'Sağlık Verisi Onamı ayrıntıları',
    GRANTED:'Onam verildi',WITHDRAWN:'Onam geri çekildi',NOT_GIVEN:'Onam verilmedi',signOut:'Çıkış yap',back:'Shinka’ya dön',
    ARIES:'Koç',TAURUS:'Boğa',GEMINI:'İkizler',CANCER:'Yengeç',LEO:'Aslan',VIRGO:'Başak',LIBRA:'Terazi',SCORPIO:'Akrep',SAGITTARIUS:'Yay',CAPRICORN:'Oğlak',AQUARIUS:'Kova',PISCES:'Balık',
  },
});
export const youCopy = (key, language = 'en') => YOU_COPY[language]?.[key] ?? YOU_COPY.en[key] ?? onboardingCopy(key, language);