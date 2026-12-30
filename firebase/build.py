from pathlib import Path
import shutil, subprocess
root = Path(__file__).resolve().parents[1]
out = root / "firebase" / "public"
out.mkdir(parents=True, exist_ok=True)
subprocess.run(["npm", "run", "build:auth"], cwd=root, check=True)
html = (root / "index.html").read_text()
html = html.replace('<script defer src="/app.js"></script>', '<script defer src="/planner.js"></script><script defer src="/app.js"></script>')
(out / "index.html").write_text(html)
js = (root / "app.js").read_text()
old = "async function api(path,data){const res=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});const body=await res.json();if(!res.ok)throw Error(body.error||'Request failed');return body}"
assert old in js, "API function changed; update Firebase adapter"
js = js.replace(old, "async function api(path,data){return window.DeadlinePilotLocal.api(path,data)}")
(out / "app.js").write_text(js)
shutil.copyfile(root / "style.css", out / "style.css")
shutil.copyfile(root / "firebase" / "planner.js", out / "planner.js")
shutil.copyfile(root / "auth-client.bundle.js", out / "auth-client.bundle.js")
shutil.copyfile(root / "contact-pixel-mask.svg", out / "contact-pixel-mask.svg")
for asset in ("legacy-backup.html", "legacy-backup.js"):
    shutil.copyfile(root / "firebase" / asset, out / asset)
print("Firebase static build generated (8 files).")
