<p align="center">
  <img src="docs/banner.png" alt="Perchance Pocket, the unofficial app for perchance.org" width="100%">
</p>

<p align="center">
  <b>The unofficial app that gives a fresh look to <a href="https://perchance.org">Perchance</a> on Android.</b><br>
  The same tools, in a full-screen app made for your phone.
</p>

<p align="center">
  <a href="https://github.com/OMGkenny00/PerchancePocket/releases/latest"><b>Download the latest version</b></a>
</p>

---

Perchance Pocket puts a new interface on top of [perchance.org](https://perchance.org). Perchance still does all the work: the images, the chats and the AI helper are the real ones. The app only changes how they look and how you get to them.

It's a non-profit project made by a fan. It isn't made or run by Perchance.

<p align="center">
  <img src="docs/home.png" width="24%" alt="Home, with images, chat and stories">
  <img src="docs/ai-helper.png" width="24%" alt="The AI helper building a page, with the buddy at the top">
  <img src="docs/community.png" width="24%" alt="Community, with search, categories and sorting">
  <img src="docs/story.png" width="24%" alt="The story generator in the app's look">
</p>

## What you get

- **One home page** for images, chat, stories, RPG and building your own
- **A clean look** for Perchance's own tools, in dark or light. Pages made by the community keep their original style
- **Community browser** with search, categories, sorting and a page of the day
- **Favourites** you can sort, group and rename
- **The AI helper as a chat screen**, with your live page, the code and the HTML one tap away
- **Your own AI, if you have one**: work on your page from a chat app, an agent on your phone or a folder
- **Login and account pages** that fit your phone
- **One movable menu button** in place of the top bar and floating buttons
- **Updates inside the app**, offered on the home page when they're out, with a list of what's new

### Meet the buddy

<img src="docs/buddy.png" alt="The buddy: resting, working, working, celebrating and done" width="420">

He sits at the top of the screen while the AI helper builds, and tells you when it's done. Tap him to go straight to your page. If you allow it, he stays on your screen in other apps too, so you can check on progress.

## Install

1. On your phone, open the [latest release](https://github.com/OMGkenny00/PerchancePocket/releases/latest) and download the APK.
2. Open the file. Android asks you to allow installs from your browser, because the app isn't on the Play Store.
3. That's it. Later versions show up on the app's home page, where you tap **Update**.

You need Android 10 or newer.

### If Google Play Protect warns you

From version 0.0.3, your phone may say **"Harmful app blocked"** when you install or update. We want to be open about that.

**Why it happens.** Google doesn't tell us the exact reason. Our best guess is that the app does several things that bad apps also do:

- It isn't on the Play Store.
- It shows Perchance's login page inside the app.
- It downloads and installs its own updates, after you tap **Update**.
- It keeps running in the background while the AI helper builds.
- New in 0.0.3: the buddy can show over other apps, and your own AI agent can connect to the app. Both are off until you turn them on.

**What we're doing.** We believe the warning is a mistake, and we sent Google an appeal on 1 January 2027. Google doesn't reply to these appeals, so the only sign will be whether the warning stops. We'll update this page if it does.

**What you can do.** It's your choice. All the code is here, so you can read it or [build the app yourself](CONTRIBUTING.md). Only download the APK from this project's [releases](https://github.com/OMGkenny00/PerchancePocket/releases). GitHub shows a SHA-256 code next to each file, so you can check that yours is the same. If you trust it, choose **Install anyway**. If you'd rather wait and see if the warning goes away, that's fine too. Please leave Play Protect switched on either way.

## Privacy and adverts

- Your email and password are typed into Perchance's own form. The app restyles that form and doesn't read what you type.
- Favourites and recent pages stay on your phone. The app has no server and no tracking of its own. It asks GitHub for new releases when it opens, at most every six hours.
- Perchance's adverts stay visible and full size, because they pay for the site. Please keep it that way in contributions.
- While the AI helper is building, the app shows a notification and stays running. It stops as soon as the helper is done.
- **Display over other apps** is only asked for if you let the buddy out, and only used to show him.
- The link for your own agent is off until you turn it on. It only answers on your phone, needs a key, and turns itself off after two hours without use. What your own AI does with your code is between you and that AI.

## Something wrong?

You can report bugs and problems in two places:

- **Here on GitHub:** open a [new issue](https://github.com/OMGkenny00/PerchancePocket/issues/new).
- **On the Perchance forum:** there will also be a post about the app on the [forum](https://perchance.org/forum), where you can reply with anything you find.

A screenshot helps a lot. So does the app's own report: open the page that's wrong, choose **Menu > More options > Copy a problem report**, and paste it in. Email addresses are taken out of it, but read it before you post it.

## Contributing

Ideas, fixes and bug reports are welcome. [CONTRIBUTING.md](CONTRIBUTING.md) explains how to build the app and what each file does.
