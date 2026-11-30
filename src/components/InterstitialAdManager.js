import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { getAdsSdkIfAllowed } from "./adsRuntime";
import { adsConfig } from "../config/ads";

const InterstitialAdManager = forwardRef(function InterstitialAdManager(_props, ref) {
  const [loaded, setLoaded] = useState(false);
  const adRef = useRef(null);
  useEffect(() => {
    let active = true;
    let unsubscribeLoaded, unsubscribeClosed, unsubscribeError;
    getAdsSdkIfAllowed().then((ads) => {
      if (!active || !ads) return;
      try {
        const interstitial = ads.InterstitialAd.createForAdRequest(__DEV__ ? ads.TestIds.INTERSTITIAL : adsConfig.interstitial.production);
        adRef.current = interstitial;
        unsubscribeLoaded = interstitial.addAdEventListener(ads.AdEventType.LOADED, () => { if (active) setLoaded(true); });
        unsubscribeClosed = interstitial.addAdEventListener(ads.AdEventType.CLOSED, () => { if (active) { setLoaded(false); try { interstitial.load(); } catch {} } });
        unsubscribeError = interstitial.addAdEventListener(ads.AdEventType.ERROR, () => { if (active) setLoaded(false); });
        interstitial.load();
      } catch { setLoaded(false); }
    }).catch(() => { if (active) setLoaded(false); });
    return () => { active = false; unsubscribeLoaded?.(); unsubscribeClosed?.(); unsubscribeError?.(); adRef.current = null; };
  }, []);
  useImperativeHandle(ref, () => ({
    showIfReady() {
      if (!loaded || !adRef.current) return false;
      try {
        const result = adRef.current.show();
        if (result && typeof result.catch === "function") result.catch(() => {});
        setLoaded(false);
        return true;
      } catch { setLoaded(false); return false; }
    }
  }), [loaded]);
  return null;
});
export default InterstitialAdManager;
