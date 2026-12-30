# KeyUp TV • native tvOS preview

This branch adds a companion to the Windows KeyUp server. No desktop capture, AirPlay or Mac at home is required. The app is source code for testing, not an App Store release. The Windows installation and music stay on the PC.

## Prepare Windows

1. Use the Windows x64 download from [upstream releases](https://github.com/owenliu0924/KeyUp/releases). Review the [installation guide](../../docs/INSTALL.md) and model licences first. The upstream Windows build is unsigned.
2. Select Living Room, set an owner PIN and allow guest access on your trusted home network. Keep the PC awake and KeyUp running. Do not forward port 7800 to the internet.
3. Import a local song you have rights to use. Confirm the title and lyrics, wait for vocal separation and timed lyrics and test it on the PC. Simple mode has no instrumental stem.
4. Note the PC's private IPv4 address shown in KeyUp. From another device on the same network, open http://PC-IP:7800 in a browser to verify reachability. Replace PC-IP with the actual address. The TV uses the API, not that browser page.
5. Optional Windows PowerShell check from this folder: run `./Check-KeyUp.ps1` on the server PC. It checks the first page via loopback without creating a guest. A 401 means the local endpoint requires a session. This cannot verify TV network access.

## Build and installation

The [GitHub workflow](../../.github/workflows/tvos.yml) runs on pushes to apple-tv affecting this folder or the workflow. It runs Swift checks, generates the Xcode project with XcodeGen, and compiles for Apple TV and Simulator. The simulator artifact cannot be installed on a TV. If a tvOS SDK is missing, select an Xcode installation with tvOS support or download that component on the runner.

For an optional Mac build, install Xcode with tvOS and XcodeGen. Run `xcodegen generate` here, open KeyUpTV.xcodeproj and choose a tvOS 17+ simulator. Run the core checks with `swiftc Sources/Core.swift Tests/main.swift -o /tmp/keyuptest && /tmp/keyuptest`.

For a Windows-only household the intended distribution route is [TestFlight](https://developer.apple.com/testflight/). It needs a developer team with paid membership, unique registered bundle ID replacing the example ID, tvOS artwork, signing certificate and profile, an App Store Connect record, signed archive and upload. These release steps are not configured. Keep signing material out of the repository and use an isolated, approved signing environment. Install TestFlight on Apple TV and accept the invitation after a build is available. Beta builds expire.

## On the TV

Use Apple TV HD or 4K running tvOS 17 or later. Allow local network access. Enter the IPv4 address (optionally with :port, default 7800) without http://. Supply a room code if required, then join. Each new join creates a guest profile on the PC. Refresh reuses that session. Disconnect drops the local token, not the server profile. Only the address is remembered across launches. This preview uses plain HTTP on a trusted private LAN. Anyone able to intercept traffic could read guest credentials and media.

Browse or filter by title or artist. Select an available instrumental. The player downloads the whole track into memory before playing, then colours the main lyrics using the audio clock. Play/Pause, Restart and Back control playback. No timed chart means instrumental-only mode. The TV has its own playback state. It does not consume phone queue commands, mix lead vocals, render background video, use a microphone or calculate scores.

## Device acceptance checks still required

Verify guest admission, Chinese and English lyric spacing, audio decoding, correct word timing, replay, Back during download, interruption recovery, large libraries, unavailable tracks and the Windows firewall on a real private network. Check actual TV performance before relying on this for a party.
