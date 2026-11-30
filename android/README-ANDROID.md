# Fortress Cave for Android (test APK)

This is a native Android WebView wrapper around the HTML5 game. At launch it checks the current public game page and uses the newest published game content automatically when online; if offline or the update page is unavailable, it opens the full bundled game/assets as fallback. The splash screen shows loading tips and a progress snake using the Three Purple character face. App package updates (the APK itself) still require Android installation confirmation. The user-provided Three Purple logo is used for the launcher icon. Game HTML, sprites, and textures are packaged locally so the campaign and bot battle can open offline. The LAN battle uses direct WebRTC offer/answer codes and is experimental; it has not yet been verified between two Android devices.

## Build

A push to `main` that changes `android/**` starts the GitHub Actions workflow `.github/workflows/build-android.yml`. It builds a debug APK and uploads it as the `Fortress-Cave-Android-debug` workflow artifact. No signing key is included: this is a test build, not a Play Store release.

Application id: `com.threepurple.fortresscave`  
Minimum Android: 6.0 (API 23)  
Target Android: API 35

Important testing caveats: WebView storage is separate for the online github.io page and the appassets offline copy. A save made in one does not automatically appear in the other. Debug APKs built on different fresh GitHub runners may have different signing certificates; Android will not install them over each other. Do not uninstall an older build without warning the player that local save data may be deleted.


## Camera-turn fix (0.1.6)
Campaign touch-look now tracks the specific touch identifier that started the drag, and clears it only when that same touch ends/cancels. Extra fingers cannot take over the camera. Abnormal large movement deltas are filtered and camera angles are normalized. The arena uses pointer capture and tracks its controlling pointerId, with matching cancel/lost-capture cleanup. This fix is also in the offline bundle; actual-device validation is still needed.
