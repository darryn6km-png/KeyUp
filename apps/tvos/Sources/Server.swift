import Foundation

struct Problem: LocalizedError {
    let message: String
    var errorDescription: String? { message }
}

final class HomeServer: NSObject, URLSessionTaskDelegate, @unchecked Sendable {
    let base: URL
    init(base: URL) { self.base = base }

    func urlSession(_ session: URLSession, task: URLSessionTask,
                    willPerformHTTPRedirection response: HTTPURLResponse,
                    newRequest request: URLRequest,
                    completionHandler: @escaping (URLRequest?) -> Void) {
        completionHandler(nil)
    }

    func get(_ path: String, token: String = "", body: Data? = nil) async throws -> Data {
        guard let url = URL(string: path, relativeTo: base)?.absoluteURL,
              url.host == base.host, url.port == base.port, url.scheme == base.scheme,
              url.path.hasPrefix(base.path) else { throw Problem(message: "Invalid song address.") }
        var req = URLRequest(url: url)
        req.timeoutInterval = path.contains("/files/") ? 90 : 12
        if let body {
            req.httpMethod = "POST"
            req.httpBody = body
            req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        if !token.isEmpty { req.setValue("Bearer " + token, forHTTPHeaderField: "Authorization") }
        let config = URLSessionConfiguration.ephemeral
        config.httpShouldSetCookies = false
        config.urlCache = nil
        let session = URLSession(configuration: config, delegate: self, delegateQueue: nil)
        defer { session.finishTasksAndInvalidate() }
        let (data, response) = try await session.data(for: req)
        let status = (response as? HTTPURLResponse)?.statusCode ?? 0
        guard (200...299).contains(status) else {
            throw Problem(message: "KeyUp returned \(status). Check guest access, room code and song availability.")
        }
        return data
    }

    func join(room: String) async throws -> String {
        struct Login: Decodable { let token: String }
        let body = try JSONEncoder().encode(room.isEmpty ? [String:String]() : ["room":room])
        let data = try await get("auth/guest", body: body)
        return try JSONDecoder().decode(Login.self, from: data).token
    }

    func library(_ token: String) async throws -> [Track] {
        var result = [Track]()
        var cursor: String?
        var seen = Set<String>()
        repeat {
            let path = "songs" + (cursor.map { "?cursor=" + $0 } ?? "")
            let data = try await get(path, token: token)
            let page = try JSONDecoder().decode(Page.self, from: data)
            result += page.items
            cursor = page.next_cursor
            if let c = cursor, Int(c) == nil || !seen.insert(c).inserted {
                throw Problem(message: "Unexpected library page. Check KeyUp version.")
            }
        } while cursor != nil
        return result
    }
}
