import Foundation

struct Track: Decodable, Identifiable {
    struct Asset: Decodable { let path: String }
    let id, title, artist: String
    let stems: [String: Asset]
    let away: Bool?
    var backing: String? {
        guard away != true else { return nil }
        return stems["instrumental"]?.path ?? stems.values.first { $0.path == "instrumental.flac" }?.path
    }
}

struct Page: Decodable {
    let items: [Track]
    let next_cursor: String?
}

struct Chart: Decodable {
    struct Word: Decodable { let start_ms: Int; let text: String }
    struct Line: Decodable {
        let start_ms, end_ms: Int
        let tokens: [Word]
        let background: Bool?
        var text: String { tokens.map(\.text).joined() }
    }
    let lines: [Line]
    let offset_ms: Int

    func cue(at time: Int) -> (sung: String, rest: String, next: String) {
        let now = time - offset_ms
        guard let i = lines.firstIndex(where: { $0.background != true && $0.end_ms > now }) else {
            return ("", "", "")
        }
        let line = lines[i]
        let prefix = line.tokens.prefix { $0.start_ms <= now && line.start_ms <= now }
        let next = lines.dropFirst(i+1).first { $0.background != true }?.text ?? ""
        return (prefix.map(\.text).joined(), line.tokens.dropFirst(prefix.count).map(\.text).joined(), next)
    }
}

func localBase(_ address: String) -> URL? {
    let parts = address.split(separator: ":", omittingEmptySubsequences: false)
    guard (1...2).contains(parts.count) else { return nil }
    let ip = parts[0].split(separator: ".", omittingEmptySubsequences: false)
    let octets = ip.compactMap { UInt8($0) }
    guard octets.count == 4, ip.count == 4,
          octets.map({ String($0) }).joined(separator: ".") == String(parts[0]),
          octets[0] == 10 || (octets[0] == 192 && octets[1] == 168)
            || (octets[0] == 172 && (16...31).contains(octets[1])),
          let port = UInt16(parts.count == 2 ? String(parts[1]) : "7800"), port > 0 else { return nil }
    return URL(string: "http://\(parts[0]):\(port)/api/v1/")
}

func safePart(_ s: String) -> Bool {
    !s.isEmpty && !s.hasPrefix(".") && s.utf8.count <= 100 &&
        s.utf8.allSatisfy { (48...57).contains($0) || (65...90).contains($0) ||
            (97...122).contains($0) || [45,46,95].contains($0) }
}
