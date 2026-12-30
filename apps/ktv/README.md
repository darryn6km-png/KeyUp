# KeyUp Web

Open https://ktv.lhideas.com in a modern browser on the main display. Use arrow keys and Enter, or a pointer. Escape returns to the library. A browser on Apple TV must support JS, Web Audio, WebRTC data channels, local ICE, Web Crypto and remote key or pointer events. Marquee and physical iPhones have not been tested. No native tvOS install is included.

## Home session

1. Test Sing now with one of three original synthesised tracks. A local click may be needed for audio.
2. Click Pair a device on the screen. Scan with iPhone Camera, then choose Use as remote. Choose a song for immediate playback or use its + button to enqueue it.
3. For separate Windows storage, click Pair a device again. Visit the same address in Edge on the PC. Choose Join screen and enter the new code, then Share Windows library. Open KeyUp folder and select the library directory. Leave this tab open. If Windows itself is the display, just open the folder on the display.
4. Use a trusted home LAN. A QR or code grants control or sharing for one connection. Keep the codes private. Reload the main page to drop all connections and forget the selected files. Tabs must stay awake.

## Scope

The public shell has original demos and a local player. Run upstream KeyUp on Windows to prepare and confirm tracks first. This app reads each song.json, instrumental stem and optional chart.json. First 150 songs including demos, 120 MB instrumental and 3 MB chart limits per file. Local browser decoding support and available memory determine actual limits. Tracks transfer in full before playback. No background video, source downloads, model inference, scoring, microphone monitoring or permanent library storage. No tunnel into Windows is required.

The Worker serves the bundled UI. D1 holds encrypted WebRTC offers and answers with a three-minute validity. The next offer cleans up expired rows. The random pairing token is in a URL fragment or entered manually. A device that knows it can pair. Audio, lyrics and control messages travel over direct WebRTC data channels without relay. No STUN/TURN. If the LAN isolates devices, WebRTC is missing, or local connections are blocked, pairing can fail. A Windows source shares its selected prepared songs with the paired screen. Never share a code with someone you do not trust.

## Build

Use Python 3 to run python build.py here. The generated dist.js is a standalone Cloudflare module Worker. Bind ROOMS to a dedicated D1 database initialised with schema.sql. Do not commit credentials. The public application is deployed manually. GitHub Actions checks browser behaviour against a local signalling fixture and a synthetic song. The test does not access personal audio.

## Windows AI and YouTube

Open https://ktv.lhideas.com/#youtube to start the LAN handoff. Use upstream KeyUp 0.3.4 on Windows x64. Finish its first-run AI model setup, enable LAN and online import, and permit song requests for the intended profiles. Start the local stage. Enter the private Windows IPv4 address and port shown by KeyUp, then choose iPhone QR. On the phone check the displayed address and use the same trusted Wi-Fi. Search passes q to KeyUp's songs page in a separate tab. Use the result's request button in KeyUp to add it to the Windows room. KeyUp handles sign-in, permissions, model downloads and playback. The browser demo queue is independent. The PC must stay awake.

The handoff is a link, not a tunnel. It does not detect an installed engine or grant access to it. Only the LAN address is remembered in the browser. The QR uses a fragment and carries no credentials. KeyUp uses local HTTP by default so use trusted home Wi-Fi and avoid entering owner credentials on a phone. The tests intercept the LAN URLs and do not access YouTube or real PCs.
