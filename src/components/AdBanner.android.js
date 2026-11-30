import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { getAdsSdkIfAllowed } from "./adsRuntime";
import { adsConfig } from "../config/ads";

export default function AdBanner() {
  const [adsSdk, setAdsSdk] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    getAdsSdkIfAllowed().then((ads) => { if (active && ads) setAdsSdk(ads); }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, []);
  if (!adsSdk || failed) return null;
  const BannerAd = adsSdk.BannerAd;
  return <View style={{ alignItems: "center", justifyContent: "center", alignSelf: "stretch", minHeight: 50, overflow: "hidden" }}>
    <BannerAd unitId={__DEV__ ? adsConfig.banner.test : adsConfig.banner.production} size={adsSdk.BannerAdSize.BANNER} onAdFailedToLoad={() => setFailed(true)} />
  </View>;
}
