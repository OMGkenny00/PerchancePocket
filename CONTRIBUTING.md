# Contributing

Thanks for helping. Two things to keep in mind:

- Perchance changes often, so the scripts find things by their words and position, not by Perchance's internal names. Please keep to that.
- Adverts stay visible and full size, because they pay for the site.

## Build it

On Ubuntu or Debian, without Android Studio:

```
sudo apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 openjdk-21-jdk-headless
./build.sh
```

The first build makes its own test key. Uninstall the released app before installing your build.

| File | What it does |
| --- | --- |
| `assets/home.html` | Home, Community, Favourites and What's new |
| `assets/ai-ui.js` | The AI helper chat screen, which passes everything to Perchance's own helper |
| `assets/code-ui.js` | The Code and HTML tabs |
| `assets/agent-ui.js` | Use your own AI: chat app, agent link and folder |
| `assets/skin.js` | The app's look for Perchance's own image, chat, story, RPG and text tools |
| `assets/light-colours.txt` | The light partner of each dark colour |
| `assets/account-ui.js` | Account windows, including the list of your generators |
| `assets/page-ui.js` | Restyles Perchance's outer page: bar, login, account, editor |
| `assets/frame-ui.js` | Moves floating buttons inside generators into the menu, and draws the forum's bar |
| `assets/web-fixes.js` | Adds browser features Android's web view lacks |
| `assets/save-bridge.js` | Saves generated files to the phone |
| `src/…/BuddyArt.java` | How the buddy looks and moves |
| `src/…/BuddyOutside.java` | The buddy over other apps |
| `src/…/AgentLink.java` | The link an agent on the phone connects to |
| `src/…/FolderSync.java` | Keeps a page's files and a folder the same |
| `src/…/Updater.java` | Finds, downloads and installs new versions |
| `service-type.py` | Used by the build, see its first lines |
| `src/` | The Android app itself |

## Publish a new version

1. Raise `android:versionCode` (always, it must never go down) and `android:versionName` in `AndroidManifest.xml`, then build with the project's own signing key. Android refuses an update signed with any other key.
2. On GitHub: **Releases > Draft a new release**. The tag must be `v` and the version name, such as `v0.0.3`.
3. Write what's new. Start each change with `- ` and each heading with `### `. Put the biggest changes first: the card on Home shows the first three, and version 0.0.2 shows the first six lines.
4. Attach the APK, with the version in its file name so that the wrong one can't be picked, leave **Set as the latest release** ticked, and publish.

The app looks in the repository named in `assets/update-source.txt`. A fork should put its own name there.
