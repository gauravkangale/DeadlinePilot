from pathlib import Path
import shutil
root = Path(__file__).resolve().parents[1]
out = root / "firebase" / "public"
out.mkdir(parents=True, exist_ok=True)
html = (root / "index.html").read_text()
html = html.replace('<script defer src="/app.js"></script>', '<script defer src="/planner.js"></script><script defer src="/app.js"></script>')
html = html.replace('AI planning advice', 'Local planning advice').replace('Optional, anonymized planning facts only.', 'Calculated from your schedule on this device. No AI service or network request.').replace('Ask Cohere', 'Review plan')
(out / "index.html").write_text(html)
js = (root / "app.js").read_text()
old = "async function api(path,data){const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const body=await res.json();if(!res.ok)throw Error(body.error||'Request failed');return body}"
assert old in js, "API function changed; update Firebase adapter"
js = js.replace(old, "async function api(path,data){return window.DeadlinePilotLocal.api(path,data)}")
js = js.replace("Requesting advice…", "Reviewing plan…")
(out / "app.js").write_text(js)
shutil.copyfile(root / "style.css", out / "style.css")
shutil.copyfile(root / "firebase" / "planner.js", out / "planner.js")
print("Firebase static build generated (4 files).")
