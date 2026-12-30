# Read-only local readiness check. No account or guest is created.
param([ValidateRange(1,65535)][int]$Port = 7800)
$ErrorActionPreference = 'Stop'
$base = "http://127.0.0.1:$Port/api/v1"
$page = Invoke-RestMethod -Uri "$base/songs" -TimeoutSec 10 -MaximumRedirection 0
$track = $page.items | Where-Object {
    -not $_.away -and $_.stems.instrumental.path -and $_.id -match '^[a-zA-Z0-9_-]+$'
} | Select-Object -First 1
if (-not $track) { throw 'No local instrumental on the first page. Confirm a processed song and try again.' }
$filename = $track.stems.instrumental.path
if ($filename -notmatch '^[a-zA-Z0-9_-]+\.[a-zA-Z0-9]+$') { throw 'Unexpected audio path.' }
$url = "$base/songs/$($track.id)"
$chart = Invoke-RestMethod -Uri "$url/chart" -TimeoutSec 10 -MaximumRedirection 0
$audio = Invoke-WebRequest -Uri "$url/files/$filename" -Method Head -UseBasicParsing -TimeoutSec 10 -MaximumRedirection 0
[PSCustomObject]@{
    Songs = $page.total
    Title = $track.title
    LyricLines = @($chart.lines).Count
    AudioStatus = [int]$audio.StatusCode
    MediaType = $audio.Headers['Content-Type']
}
