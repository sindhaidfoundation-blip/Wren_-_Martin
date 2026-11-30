# Wren & Martin Grammar Master

A bilingual English grammar learning app with Urdu explanations, interactive lessons, quizzes, daily practice and progress tracking.

## Android APK (standalone distribution)

This app uses native Google Mobile Ads code, so it must be built as a native APK (not run in Expo Go). The APK build profile is named `apk`.

### Recommended: signed APK with EAS

1. Install the EAS CLI and sign in:
   ```bash
   npm install
   npm install --global eas-cli
   eas login
   ```
2. Create a release keystore (keep it private; do not commit it):
   ```bash
   keytool -genkeypair -v -storetype JKS -keystore wren-martin-release.jks -alias wren-martin -keyalg RSA -keysize 2048 -validity 10000
   ```
3. Configure the Android signing credentials. In the EAS prompt, upload the existing keystore and enter the keystore password, key alias and key password:
   ```bash
   eas credentials --platform android
   ```
4. Build the signed standalone APK:
   ```bash
   eas build --platform android --profile apk
   ```

EAS stores the signing credentials securely. Back up the keystore and passwords somewhere private; losing them can prevent you from signing future updates with the same key.

### Local configuration checks

```bash
npm run check:config
npx expo-doctor
npx expo prebuild --platform android
```

A local `./gradlew assembleRelease` is only signed if the generated Android Gradle project has a release signingConfig pointing to your private keystore. EAS is the configured signed-APK path for this repository.

## App behaviour

- Lessons, Urdu/Sindhi explanations, quizzes, daily practice and progress are bundled locally.
- Learning progress and exam sessions are saved on the device with AsyncStorage.
- Internet access is not required for lesson content or quiz functionality. Ads are the only network-dependent feature.
- PDF certificate creation uses Expo Print; sharing uses the Android share sheet.
- The app does not configure accounts or cloud sync.

## Native AdMob configuration

The Expo config plugin in `app.json` contains the Android AdMob App ID. Production banner and interstitial unit IDs are centralized in `src/config/ads.js`. Development builds use Google's test ad unit IDs. Before a production APK is distributed, confirm the production IDs and consent requirements in the AdMob account.

## Project structure

- `App.js`: application screens, quiz logic and in-app navigation.
- `src/theme.js`: shared design tokens.
- `src/components/AppErrorBoundary.js`: fallback UI for render errors.
- `src/components/adsRuntime.js`: consent and Google Mobile Ads initialization.
- `src/config/ads.js`: ad unit IDs.
- `src/data/lessons.js`: lesson and quiz content.
- `src/data/topicDetails.js`: extended lesson explanations and tables.

The app is an original learning companion; lesson content is maintained in the repository's data files.

## Navigation map

- **Home** → Learn (View all), a lesson card, Daily Practice quiz, MCQ library, Practice, or Progress.
- **Learn** → Lesson detail.
- **MCQ library** → Topic MCQ quiz.
- **Lesson detail** → Chapter quiz; Mark lesson complete → Learn. Back returns to the screen that opened the lesson.
- **Practice** → Daily quiz, Mistake Review quiz, or Full Course Exam.
- **Progress** → Lesson detail from a weak-topic or mistake review row.
- **Quiz** → Back returns to the previous screen; Done returns to the originating library/practice screen. A perfect lesson quiz marks the lesson complete and returns to Learn. Exam completion returns to Practice.

The bottom navigation (Home, Learn, Practice, Progress) intentionally resets the history to that tab's root. Android hardware Back pops one screen at a time; at a root tab it returns to Home, and only Home allows the system to exit. Leaving a timed exam asks for confirmation.
