let sdkInitialization;

/** Prepare Google Mobile Ads and respect the current UMP consent decision. */
export async function getAdsSdkIfAllowed() {
  let ads;
  try {
    ads = require("react-native-google-mobile-ads");
  } catch (error) {
    console.warn("[AdMob] Native Google Mobile Ads module is unavailable.", error);
    return null;
  }

  try {
    await ads.AdsConsent.gatherConsent();
  } catch (error) {
    console.warn("[AdMob] Consent update/form step failed; checking saved UMP state.", error);
  }

  let consentInfo;
  try {
    consentInfo = await ads.AdsConsent.getConsentInfo();
  } catch (error) {
    console.warn("[AdMob] Could not read UMP consent state.", error);
    return null;
  }

  if (consentInfo?.canRequestAds !== true) {
    console.warn("[AdMob] Ad requests are blocked by UMP consent state.", consentInfo);
    return null;
  }

  if (!sdkInitialization) {
    sdkInitialization = ads.default().initialize().catch((error) => {
      console.warn("[AdMob] Google Mobile Ads SDK initialization failed.", error);
      sdkInitialization = null;
      return null;
    });
  }

  try {
    const initialization = await sdkInitialization;
    if (initialization === null) return null;
    console.info("[AdMob] Google Mobile Ads SDK initialized; ad requests are permitted.");
    return ads;
  } catch (error) {
    console.warn("[AdMob] Google Mobile Ads SDK initialization failed.", error);
    sdkInitialization = null;
    return null;
  }
}
