let consentPromise;
let sdkInitialization;
export async function getAdsSdkIfAllowed() {
  let ads;
  try { ads = require("react-native-google-mobile-ads"); } catch { return null; }
  if (!consentPromise) {
    consentPromise = (async () => {
      try { const info = await ads.AdsConsent.gatherConsent(); return info?.canRequestAds === true; }
      catch {
        try { const previous = await ads.AdsConsent.getConsentInfo(); return previous?.canRequestAds === true; }
        catch { return false; }
      }
    })();
  }
  const canRequestAds = await consentPromise;
  if (!canRequestAds) return null;
  if (!sdkInitialization) sdkInitialization = ads.default().initialize().catch(() => { sdkInitialization = null; return null; });
  try { return (await sdkInitialization) === null ? null : ads; } catch { return null; }
}
