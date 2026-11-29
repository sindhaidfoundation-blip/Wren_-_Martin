let consentPromise;
let sdkInitialization;

export async function getAdsSdkIfAllowed() {
  let ads;

  try {
    ads = require("react-native-google-mobile-ads");
  } catch (error) {
    console.error("AdMob SDK could not be loaded. Rebuild the native APK after checking the config plugin.", error);
    return null;
  }

  if (!consentPromise) {
    consentPromise = (async () => {
      try {
        const consentInfo = await ads.AdsConsent.gatherConsent();
        return consentInfo?.canRequestAds === true;
      } catch (consentError) {
        console.warn("AdMob consent gathering failed; checking the previously stored UMP consent status.", consentError);
        try {
          const previousConsentInfo = await ads.AdsConsent.getConsentInfo();
          return previousConsentInfo?.canRequestAds === true;
        } catch (statusError) {
          console.warn("Could not read the previous AdMob consent status.", statusError);
          return false;
        }
      }
    })();
  }

  const canRequestAds = await consentPromise;
  if (!canRequestAds) return null;

  if (!sdkInitialization) {
    sdkInitialization = ads.default().initialize().catch((error) => {
      sdkInitialization = null;
      console.error("Google Mobile Ads SDK initialization failed.", error);
      throw error;
    });
  }

  try {
    await sdkInitialization;
    return ads;
  } catch {
    return null;
  }
}
