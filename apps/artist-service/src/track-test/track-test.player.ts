// Simple HTML player used only for backend testing.
// Lyrics are inserted with textContent, so uploaded text can't inject HTML.
export function playerHtml(id: string): string {
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>GeoMelody – track test</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 640px; margin: 32px auto; padding: 0 16px; background: #111; color: #eee; }
  h1 { font-size: 20px; margin: 0 0 4px; }
  .meta { color: #999; font-size: 13px; margin-bottom: 16px; }
  audio { width: 100%; margin-bottom: 16px; }
  #lyrics { height: 60vh; overflow-y: auto; padding: 25vh 0; text-align: center; box-sizing: border-box; }
  #lyrics p { margin: 10px 0; font-size: 18px; color: #777; transition: color .2s, font-size .2s; cursor: pointer; }
  #lyrics p.active { color: #fff; font-size: 22px; font-weight: 600; }
  #lyrics.plain { padding: 0; text-align: left; }
  #lyrics.plain p { cursor: default; color: #ddd; font-size: 16px; }
  .error { color: #f66; }
</style>
</head>
<body>
<h1 id="title">Loading…</h1>
<div class="meta" id="meta"></div>
<audio id="audio" controls preload="metadata"></audio>
<div id="lyrics"></div>
<script>
(async function () {
  var id = ${JSON.stringify(id)};
  var base = '/artist/test-track/' + id;
  var res = await fetch(base);
  if (!res.ok) { document.getElementById('title').textContent = 'Track not found'; return; }
  var t = await res.json();

  document.getElementById('title').textContent = t.title;
  var kind = t.lyrics.synced ? 'Synced lyrics (LRC)' : (t.lyrics.lines.length ? 'Plain lyrics' : 'No lyrics');
  document.getElementById('meta').textContent = kind + ' · ' + (t.sizeBytes / 1048576).toFixed(1) + ' MB';

  var audio = document.getElementById('audio');
  audio.src = base + '/audio';
  audio.onerror = function () {
    var m = document.getElementById('meta');
    m.textContent += ' · audio failed to load';
    m.className = 'meta error';
  };

  var box = document.getElementById('lyrics');
  var lines = t.lyrics.lines;
  if (!t.lyrics.synced) box.classList.add('plain');

  var els = lines.map(function (l) {
    var p = document.createElement('p');
    p.textContent = l.text || '♪';
    if (t.lyrics.synced) {
      p.onclick = function () { audio.currentTime = l.time; audio.play(); };
    }
    box.appendChild(p);
    return p;
  });

  if (!t.lyrics.synced) return;

  var current = -1;
  audio.addEventListener('timeupdate', function () {
    var now = audio.currentTime + 0.05;
    var i = -1;
    for (var k = 0; k < lines.length && lines[k].time <= now; k++) i = k;
    if (i === current) return;
    if (current >= 0) els[current].classList.remove('active');
    current = i;
    if (i >= 0) {
      els[i].classList.add('active');
      els[i].scrollIntoView({ block: 'center', behavior: 'smooth' });
    }
  });
})();
</script>
</body>
</html>`;
}
