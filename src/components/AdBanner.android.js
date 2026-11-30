import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { getAdsSdkIfAllowed } from "./adsRuntime";
import { adsConfig } from "../config/ads";

export default function AdBanner({ placement = "lesson" }) {
  const [adsSdk, setAdsSdk] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    getAdsSdkIfAllowed()
      .then((ads) => { if (active && ads) setAdsSdk(ads); })
      .catch((error) => {
        console.warn("[AdMob] Banner setup failed.", error);
        if (active) setFailed(true);
      });
    return () => { active = false; };
  }, []);

  if (!adsSdk || failed) return null;
  const BannerAd = adsSdk.BannerAd;
  const unitId = __DEV__ ? adsConfig.banner.test : (placement === "home" ? adsConfig.banner.home : adsConfig.banner.lesson);
  return (
    <View style={{ alignItems: "center", justifyContent: "center", alignSelf: "stretch", minHeight: 50, overflow: "hidden" }}>
      <BannerAd
        unitId={unitId}
        size={adsSdk.BannerAdSize.BANNER}
        onAdLoaded={() => { setFailed(false); console.info("[AdMob] Banner loaded:", placement); }}
        onAdFailedToLoad={(error) => { console.warn("[AdMob] Banner failed to load:", placement, error); setFailed(true); }}
      />
    </View>
  );
}
