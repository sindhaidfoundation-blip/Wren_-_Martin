import React, { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import { getAdsSdkIfAllowed } from "./adsRuntime";

const PRODUCTION_INTERSTITIAL_ID = "ca-app-pub-4568292017940942/1808601103";

const InterstitialAdManager = forwardRef(function InterstitialAdManager(_props, ref) {
  const [adInstance, setAdInstance] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const adRef = useRef(null);

  useEffect(() => {
    let active = true;
    let unsubscribeLoaded;
    let unsubscribeClosed;
    let unsubscribeError;

    async function prepareInterstitial() {
      const ads = await getAdsSdkIfAllowed();
      if (!active || !ads) return;

      try {
        const unitId = __DEV__ ? ads.TestIds.INTERSTITIAL : PRODUCTION_INTERSTITIAL_ID;
        const interstitial = ads.InterstitialAd.createForAdRequest(unitId);
        adRef.current = interstitial;

        unsubscribeLoaded = interstitial.addAdEventListener(ads.AdEventType.LOADED, () => {
          if (active) setLoaded(true);
        });
        unsubscribeClosed = interstitial.addAdEventListener(ads.AdEventType.CLOSED, () => {
          if (!active) return;
          setLoaded(false);
          interstitial.load();
        });
        unsubscribeError = interstitial.addAdEventListener(ads.AdEventType.ERROR, (error) => {
          if (!active) return;
          setLoaded(false);
          console.warn("AdMob interstitial failed:", { code: error?.code, message: error?.message });
        });

        setAdInstance(interstitial);
        interstitial.load();
      } catch (error) {
        console.warn("Could not prepare the AdMob interstitial.", error);
      }
    }

    prepareInterstitial();

    return () => {
      active = false;
      unsubscribeLoaded?.();
      unsubscribeClosed?.();
      unsubscribeError?.();
      adRef.current = null;
    };
  }, []);

  useImperativeHandle(ref, () => ({
    showIfReady() {
      if (!loaded || !adRef.current) {
        if (__DEV__) console.info("Interstitial not shown because no ad is ready.");
        return false;
      }
      adRef.current.show().catch((error) => {
        console.warn("Could not show the AdMob interstitial.", error);
      });
      setLoaded(false);
      return true;
    }
  }), [loaded]);

  return null;
});

export default InterstitialAdManager;
