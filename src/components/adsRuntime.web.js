// Web builds do not include the native Google Mobile Ads SDK.
export async function getAdsSdkIfAllowed() {
  return null;
}
