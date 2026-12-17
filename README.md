# GymMane Pocket

Based on GymMane by InlitX. Copyright © 2026 InlitX. Unofficial personal web deployment, modified 17 December 2026. [GPL v3](LICENSE), [additional attribution terms](ADDITIONAL_TERMS.md), no warranty. [Exercise art credits and CC BY-SA 4.0 license](CREDITS.md).

[Complete corresponding Flutter source and build instructions](https://github.com/InlitX/GymMane/tree/782a9960eac14ac7009f43ea1987556c5fada6d7) · [Download source](https://github.com/InlitX/GymMane/archive/782a9960eac14ac7009f43ea1987556c5fada6d7.tar.gz). The web folder from the official v2.9.0 selfhost release is used with an adjusted base path, manifest and loader. The replacement local storage adapter is supplied in source form in pocket.js. Serve this folder over HTTPS at /gymmane-pocket/. No personal data belongs in this repository.

Workouts and media stay in browser storage. No remote server, multi-device sync or login. Use the same Home Screen icon each time. Export backups regularly before removing the app or clearing site data.

Mobile rendering update, 17 December 2026. On touch devices the CanvasKit build caps its drawing scale at 2x, skips falling snow and uses flat surfaces for backdrop-heavy glass. The workout data format and exercise art are unchanged. To reproduce the bundle edits run python3 mobile.py on the original release web folder with this script present, then use this repository's index.html and flutter_bootstrap.js.

The mobile patch also uses CanvasKit’s built-in SVG parser for exercise drawings, with the original parser as fallback. No external drawing service is involved.

## Offline mode

Open the Home Screen app online until “Offline ready” appears. The worker checks the file list, sizes and SHA-256 hashes before storing static resources, including Flutter’s fallback font from Google Fonts. A partial download resumes on the next online launch. Workout records and user media remain separate in IndexedDB. Clearing website data may erase both. Keep regular exports. Links to other websites need internet. Run python3 offline.py after changes to regenerate library.js and the service worker revision.
