import { onboardingCopy } from './onboardingCopy.js';
// Owner's 074 request: exact legal sentences and scoped interaction helpers.
// Loaded with legal screens so ordinary product startup retains its byte budget.
export const TERMS_COPY=Object.freeze({
 en:Object.freeze({
  providerWaitIssue:'Sign-in hasn’t finished yet. You can try again.',
  termsChecking:'Checking acceptance…',termsFinishing:'We’re verifying the confirmations you gave on the Welcome screen.',termsReauthenticate:'Check sign-in',
  welcomePreparing:'Preparing sign-in…',welcomePrepareRetry:'Prepare sign-in again',providerPending:'Sign-in is in progress. Return here after completing it.',providerCancel:'Cancel sign-in',providerBack:'Back to sign-in',providerReturnWaiting:'Sign-in is not confirmed yet. Check its status before trying again.',termsRecovery:'We couldn’t verify the confirmation from Welcome. Please confirm here to continue.',
  AUTH_REQUIRED:'Your sign-in has expired. Check sign-in to continue with Apple or Google.',TERMS_FORBIDDEN:'Access could not be confirmed. Check your account status or sign in again.',ACCOUNT_DELETION_IN_PROGRESS:'Your account has a pending privacy request. Open Account & Privacy to check it.',
  TERMS_RATE_LIMITED:'Too many checks. Please wait a moment and try again.',TERMS_TEMPORARILY_UNAVAILABLE:'The service is temporarily unavailable. Please try again.',TERMS_TIMEOUT:'The check took too long. Please check again.',TERMS_INVALID_RESPONSE:'We could not verify the response. Please check again.',TERMS_SESSION_UNCONFIRMED:'Your acceptance is saved, but app access has not been confirmed yet. Please check again.',

  termsAgreement:'I agree to the Terms of Use',termsLink:'Terms of Use',privacyInformation:'We handle your personal information in our Privacy Policy.',privacyLink:'Privacy Policy',
  termsContinue:'Accept and continue',termsCheck:'Check acceptance status',termsContinueSame:'Try the same acceptance again',termsNeeded:'Please confirm the current Terms to continue.',
  TERMS_CONFIRMATION_REQUIRED:'Please accept the Terms of Use',TERMS_CONFIGURATION_REQUIRED:'The Terms of Use are not ready for acceptance yet. Please try again later.',TERMS_STATE_UNAVAILABLE:'Your Terms acceptance could not be verified. Please check again.',TERMS_WRITE_UNCONFIRMED:'Your acceptance has not been confirmed. Check its status before trying again.',TERMS_VERSION_CHANGED:'The Terms of Use have changed. Please review and accept the current version.',TERMS_INTENT_UNAVAILABLE:'Your confirmation could not be carried through sign-in. Please try again.',
 }),
 tr:Object.freeze({
  providerWaitIssue:'Giriş henüz tamamlanmadı. Tekrar deneyebilirsin.',
  termsChecking:'Kabul kontrol ediliyor…',termsFinishing:'Hoş geldin ekranında verdiğin onayları doğruluyoruz.',termsReauthenticate:'Giriş durumunu kontrol et',
  welcomePreparing:'Giriş hazırlanıyor…',welcomePrepareRetry:'Girişi yeniden hazırla',providerPending:'Giriş işlemi sürüyor. Tamamladıktan sonra buraya dön.',providerCancel:'Girişi iptal et',providerBack:'Giriş ekranına dön',providerReturnWaiting:'Giriş henüz doğrulanmadı. Tekrar denemeden önce durumunu kontrol et.',termsRecovery:'Hoş geldin ekranındaki onayını doğrulayamadık. Devam etmek için burada onayla.',
  AUTH_REQUIRED:'Oturumunun süresi doldu. Apple veya Google ile devam etmek için giriş durumunu kontrol et.',TERMS_FORBIDDEN:'Erişimin doğrulanamadı. Hesap durumunu kontrol et veya yeniden giriş yap.',ACCOUNT_DELETION_IN_PROGRESS:'Hesabında bekleyen bir gizlilik isteği var. Kontrol etmek için Hesap ve Gizlilik ekranını aç.',
  TERMS_RATE_LIMITED:'Çok sık kontrol yapıldı. Biraz bekleyip tekrar dene.',TERMS_TEMPORARILY_UNAVAILABLE:'Hizmete geçici olarak ulaşılamıyor. Lütfen tekrar dene.',TERMS_TIMEOUT:'Kontrol beklenenden uzun sürdü. Lütfen tekrar kontrol et.',TERMS_INVALID_RESPONSE:'Yanıt doğrulanamadı. Lütfen tekrar kontrol et.',TERMS_SESSION_UNCONFIRMED:'Kabulün kaydedildi ancak uygulamaya erişimin henüz doğrulanmadı. Lütfen tekrar kontrol et.',

  termsAgreement:'Kullanım Koşullarını kabul ediyorum',termsLink:'Kullanım Koşullarını',privacyInformation:'Kişisel verilerinizi Gizlilik Politikamız kapsamında koruyoruz.',privacyLink:'Gizlilik Politikamız',
  termsContinue:'Kabul et ve devam et',termsCheck:'Kabul durumunu kontrol et',termsContinueSame:'Aynı kabulü tekrar dene',termsNeeded:'Devam etmek için güncel koşulları onayla.',
  TERMS_CONFIRMATION_REQUIRED:'Lütfen Kullanım Koşullarını kabul et',TERMS_CONFIGURATION_REQUIRED:'Kullanım Koşulları henüz kabul için hazır değil. Lütfen daha sonra tekrar dene.',TERMS_STATE_UNAVAILABLE:'Koşul kabulün doğrulanamadı. Lütfen tekrar kontrol et.',TERMS_WRITE_UNCONFIRMED:'Kabulün henüz doğrulanmadı. Tekrar denemeden önce durumunu kontrol et.',TERMS_VERSION_CHANGED:'Kullanım Koşulları değişti. Lütfen güncel sürümü inceleyip kabul et.',TERMS_INTENT_UNAVAILABLE:'Onayın giriş işlemine aktarılamadı. Lütfen tekrar dene.',
 }),
});
export const termsCopy=(key,language)=>TERMS_COPY[language]?.[key]??onboardingCopy(key,language);