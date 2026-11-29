import React, { useEffect, useState } from "react";
import { View } from "react-native";
import { getAdsSdkIfAllowed } from "./adsRuntime";

const PRODUCTION_BANNER_ID = "ca-app-pub-4568292017940942/4302902506";
const GOOGLE_TEST_BANNER_ID = "ca-app-pub-3940256099942544/6300978111";

export default function AdBanner() {
  const [adsSdk, setAdsSdk] = useState(null);

  useEffect(() => {
    let active = true;

    async function prepareAds() {
      const ads = await getAdsSdkIfAllowed();
      if (!active || !ads) {
        if (__DEV__) console.info("AdMob banner is waiting: UMP has not permitted ad requests.");
        return;
      }
      setAdsSdk(ads);
    }

    prepareAds();
    return () => {
      active = false;
    };
  }, []);

  if (!adsSdk) return null;

  const BannerAd = adsSdk.BannerAd;
  const adUnitId = __DEV__ ? GOOGLE_TEST_BANNER_ID : PRODUCTION_BANNER_ID;

  return (
    <View
      style={{
        alignItems: "center",
        justifyContent: "center",
        alignSelf: "stretch",
        minHeight: 50,
        backgroundColor: "#FFFFFF",
      }}
    >
      <BannerAd
        unitId={adUnitId}
        size={adsSdk.BannerAdSize.BANNER}
        onAdLoaded={() => {
          console.info("AdMob banner loaded successfully.");
        }}
        onAdFailedToLoad={(error) => {
          console.warn("AdMob banner failed to load:", {
            code: error?.code,
            message: error?.message,
          });
        }}
      />
    </View>
  );
}
