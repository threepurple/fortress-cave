# Fortress Cave for Android (test APK)

This is a native Android WebView wrapper around the HTML5 game. At launch it checks the current public game page and uses the newest published game content automatically when online; if offline or the update page is unavailable, it opens the full bundled game/assets as fallback. The splash screen shows loading tips and a progress snake using the Three Purple character face. App package updates (the APK itself) still require Android installation confirmation. The user-provided Three Purple logo is used for the launcher icon. Game HTML, sprites, and textures are packaged locally so the solo campaign can open offline. Multiplayer (Bridge Battle and LAN entry points) is temporarily removed from the menu for corrections; the splash screen displays “MULTIPLAYER AUSENTE PARA CORREÇÕES” before the menu. The previous LAN and online-server tests did not yield a confirmed playable connection, so multiplayer remains unavailable until fixes and device testing are complete.

## Build

A push to `main` that changes `android/**` starts the GitHub Actions workflow `.github/workflows/build-android.yml`. It builds a debug APK and uploads it as the `Fortress-Cave-Android-debug` workflow artifact. No signing key is included: this is a test build, not a Play Store release.

Application id: `com.threepurple.fortresscave`  
Minimum Android: 6.0 (API 23)  
Target Android: API 35

Important testing caveats: WebView storage is separate for the online github.io page and the appassets offline copy. A save made in one does not automatically appear in the other. Debug APKs built on different fresh GitHub runners may have different signing certificates; Android will not install them over each other. Do not uninstall an older build without warning the player that local save data may be deleted.


## Camera-turn fix (0.1.6)
Campaign touch-look now tracks the specific touch identifier that started the drag, and clears it only when that same touch ends/cancels. Extra fingers cannot take over the camera. Abnormal large movement deltas are filtered and camera angles are normalized. The arena uses pointer capture and tracks its controlling pointerId, with matching cancel/lost-capture cleanup. This fix is also in the offline bundle; actual-device validation is still needed.


## Multiplayer paused (0.1.13)

The multiplayer menu entry and battle screen are temporarily disabled for corrections. The launch splash displays “MULTIPLAYER AUSENTE PARA CORREÇÕES” before showing the menu. Only the solo campaign is currently available. Multiplayer will be exposed again only after the related fixes and device testing.


## Annual Sandbox event
Every November 30 (America/Rio_Branco date), the menu reveals the Sandbox event. It provides every weapon and lets the player place/remove walls in the cave. Event availability is date-gated and hidden on other dates. Campaign state is kept in memory while the player visits Sandbox; leaving it restores the prior campaign state and save-slot availability. Sandbox play does not autosave into campaign slots. Walls can be placed in every open map cell; there is no arbitrary wall-count cap.


## Animated prop sprite sheets
The furnace/fire and nuclear core now use the creator-provided eight-frame transparent sprite sheets at `assets/threepurple/furnace-anim.png` and `assets/threepurple/nucleus-pulse.png`. The game animates the furnace at seven frames per second and the pulsing core at six frames per second. Both are synced into the Android offline asset bundle by `syncGameAssets`.


Android 0.1.13 includes the same animated furnace and pulsing core sprite-sheet references in its offline `index.html`; the asset files are synced into the APK by Gradle.


## Build mission and resource sprites (0.1.13)
The blue ore uses an eight-frame transparent strip at `assets/threepurple/blue-ore-anim.png`. The creator-provided rock and pickup images are `iron-rock.png`, `coal-rock.png`, and `nails-pile.png`. The furnace drops nails beside it after its timer; the player must collect the pile with MINE or USE. On the upper level the translucent green blueprint and minimap outline show the whole rectangular wall around the base; one USE at the blueprint consumes three wood and the nail bundle, then makes the ring solid. Existing saves with a completed furnace migrate to the dropped nails state. The pistol overlay is rotated/offset to align its muzzle with the screen-center reticle; shooting still uses the same center ray.


## Mining resources and perimeter wall (0.1.13)
The blue mineral uses an eight-frame 128x128 transparent strip at `assets/threepurple/blue-ore-anim.png`; iron, coal, and nails use `iron-rock.png`, `coal-rock.png`, and `nails-pile.png`. When the furnace timer completes, a pickup spawns beside the furnace. Collect it with MINE or USE. The upper-level green blueprint and minimap show the full perimeter; provide three wood plus the collected nails and USE the blueprint to build the timber ring. A doorway at the downstairs stairs stays open. Old chapter-2 saves with a finished furnace and no nails migrate to the pickup state. The pistol overlay is shifted so the sprite muzzle aligns with the center reticle; the hitscan still uses that center ray.
