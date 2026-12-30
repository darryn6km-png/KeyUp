import SwiftUI
import AVFoundation

@main
struct KeyUpTV: App {
    var body: some Scene { WindowGroup { LibraryView() } }
}

struct LibraryView: View {
    @AppStorage("home") private var address = ""
    @State private var room = ""
    @State private var token = ""
    @State private var tracks = [Track]()
    @State private var server: HomeServer?
    @State private var query = ""
    @State private var busy = false
    @State private var error = ""
    @State private var selection: Track?
    var body: some View {
        ZStack {
            Backdrop()
            HStack(spacing: 85) {
                VStack(alignment: .leading, spacing: 28) {
                    Label("KeyUp", systemImage: "waveform").font(.largeTitle.bold()).foregroundStyle(.mint)
                    if server == nil {
                        Text("Connect to your PC").font(.title2)
                        Text("Enter the private IPv4 address shown in KeyUp. Use a trusted home network.").foregroundStyle(.secondary)
                        TextField("PC address · 192.168.1.20", text: $address)
                        SecureField("Room code if needed", text: $room)
                        Button("Join as guest") { connect() }.disabled(busy)
                    } else {
                        Text("\(tracks.count) songs").font(.title2)
                        TextField("Title or artist", text: $query)
                        Button("Refresh") { connect() }.disabled(busy)
                        Button("Disconnect") {
                            token = ""; room = ""; tracks = []; query = ""; error = ""; server = nil
                        }.disabled(busy)
                    }
                    if busy { ProgressView() }
                    if !error.isEmpty { Text(error).foregroundStyle(.orange).font(.caption) }
                }.frame(width: 550)
                if server == nil {
                    VStack(alignment: .leading, spacing: 20) {
                        Text("Your living room\nis the stage.").font(.system(size: 86, weight: .bold))
                        Text("Start KeyUp on Windows, enable guest access and import a song with vocals separated.").foregroundStyle(.secondary)
                    }.frame(maxWidth: .infinity, alignment: .leading)
                } else {
                    ScrollView {
                        LazyVStack(spacing: 30) {
                            ForEach(tracks.filter { query.isEmpty || ($0.title + " " + $0.artist).localizedCaseInsensitiveContains(query) }) { track in
                                Button {
                                    selection = track
                                } label: {
                                    HStack {
                                        VStack(alignment: .leading) {
                                            Text(track.title).bold().lineLimit(1)
                                            Text(track.artist).font(.caption).lineLimit(1)
                                        }
                                        Spacer()
                                        if track.backing == nil { Text("Needs instrumental").font(.caption) }
                                        else { Image(systemName: "play.fill") }
                                    }.padding(10)
                                }.disabled(track.backing == nil)
                            }
                        }.padding(45)
                    }
                }
            }.padding(65)
        }.preferredColorScheme(.dark)
        .fullScreenCover(item: $selection) { song in
            if let server { Stage(server: server, token: token, song: song) }
        }
    }

    func connect() {
        guard let url = localBase(address.trimmingCharacters(in: .whitespaces)) else {
            error = "Use a private IPv4 address, optionally followed by a port."; return
        }
        busy = true; error = ""
        Task { @MainActor in
            defer { busy = false }
            do {
                let host = server ?? HomeServer(base: url)
                if token.isEmpty { token = try await host.join(room: room) }
                server = host
                tracks = try await host.library(token)
                if tracks.isEmpty { error = "No confirmed songs yet. Import one on the PC, then refresh." }
            } catch let issue { error = issue.localizedDescription }
        }
    }
}

struct Backdrop: View {
    var body: some View {
        LinearGradient(colors: [Color(red:0.03,green:0.18,blue:0.22),.black,.indigo.opacity(0.4)],
                       startPoint:.topLeading,endPoint:.bottomTrailing).ignoresSafeArea()
    }
}

struct Stage: View {
    let server: HomeServer
    let token: String
    let song: Track
    @Environment(\.dismiss) private var dismiss
    @State private var player: AVAudioPlayer?
    @State private var chart: Chart?
    @State private var error = ""
    @State private var paused = false
    @State private var finished = false

    var body: some View {
        ZStack {
            Backdrop()
            VStack(spacing: 35) {
                Text(song.title).font(.title.bold())
                Text(song.artist).foregroundStyle(.secondary)
                Spacer()
                if let player {
                    TimelineView(.periodic(from: .now, by: 0.08)) { _ in
                        let time = finished ? player.duration : player.currentTime
                        let cue = chart?.cue(at: Int(time * 1000))
                        VStack(spacing: 28) {
                            (Text(cue?.sung ?? "").foregroundColor(.mint) + Text(cue?.rest ?? ""))
                                .font(.system(size: 78, weight: .bold)).minimumScaleFactor(0.45).lineLimit(2)
                            Text(cue?.next ?? "").font(.title3).foregroundStyle(.secondary)
                            if chart == nil { Text("Instrumental only · Lyrics unavailable") }
                            ProgressView(value: min(time,player.duration), total: max(1,player.duration)).tint(.mint)
                        }
                    }
                } else if error.isEmpty { ProgressView("Loading instrumental…") }
                else { Text(error).foregroundStyle(.orange) }
                Spacer()
                HStack(spacing: 50) {
                    if let player {
                        Button(finished ? "Replay" : (paused ? "Play" : "Pause")) { toggle() }
                        Button("Restart") { player.currentTime = 0; finished = false; paused = !player.play() }
                    }
                    Button("Library") { dismiss() }
                }
            }.padding(90)
        }
        .onPlayPauseCommand { toggle() }
        .onExitCommand { dismiss() }
        .onDisappear { player?.stop(); player = nil }
        .task {
            do {
                guard let file = song.backing, safePart(song.id), safePart(file) else {
                    throw Problem(message: "No compatible instrumental file.")
                }
                let path = "songs/" + song.id
                if let data = try? await server.get(path + "/chart", token: token) {
                    chart = try? JSONDecoder().decode(Chart.self, from: data)
                }
                try Task.checkCancellation()
                let audio = try await server.get(path + "/files/" + file, token: token)
                try Task.checkCancellation()
                let engine = try AVAudioPlayer(data: audio)
                try AVAudioSession.sharedInstance().setCategory(.playback)
                try AVAudioSession.sharedInstance().setActive(true)
                guard engine.play() else { throw Problem(message: "Playback failed.") }
                player = engine
                while !Task.isCancelled {
                    try await Task.sleep(nanoseconds: 200_000_000)
                    if !paused && !engine.isPlaying { finished = true }
                }
            } catch let issue { if !Task.isCancelled { error = issue.localizedDescription } }
        }
    }

    func toggle() {
        guard let player else { return }
        if player.isPlaying { player.pause(); paused = true }
        else {
            if finished { player.currentTime = 0 }
            finished = false; paused = !player.play()
        }
    }
}
