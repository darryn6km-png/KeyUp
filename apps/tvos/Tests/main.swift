import Foundation
precondition(localBase("192.168.1.23")?.absoluteString == "http://192.168.1.23:7800/api/v1/")
precondition(localBase("10.1.2.3:8000") != nil)
for bad in ["example.com","8.8.8.8","172.32.0.4","10.0.0.1:0","10.0.0.1:7800@host","192.168.0.01"] {
    precondition(localBase(bad) == nil)
}
precondition(!safePart("../private") && safePart("instrumental.flac"))
let page = try JSONDecoder().decode(Page.self, from: Data(#"{"items":[{"id":"a","title":"Test","artist":"A","stems":{"instrumental":{"path":"instrumental.flac"}}},{"id":"b","title":"Simple","artist":"B","stems":{}}],"next_cursor":"2"}"#.utf8))
precondition(page.items[0].backing == "instrumental.flac" && page.items[1].backing == nil)
let chart = try JSONDecoder().decode(Chart.self, from: Data(#"{"offset_ms":150,"lines":[{"start_ms":100,"end_ms":600,"tokens":[{"text":"早","start_ms":100},{"text":"安","start_ms":350}]},{"start_ms":400,"end_ms":650,"background":true,"tokens":[]},{"start_ms":800,"end_ms":1050,"tokens":[{"text":"世界","start_ms":800}]}]}"#.utf8))
precondition(chart.cue(at:249).sung == "")
precondition(chart.cue(at:250).sung == "早")
precondition(chart.cue(at:500).sung == "早安" && chart.cue(at:500).next == "世界")
precondition(chart.cue(at:750).rest == "世界")
precondition(chart.cue(at:1200).sung == "")
print("KeyUp TV contract checks passed")
