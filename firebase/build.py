from pathlib import Path
import shutil, subprocess
root = Path(__file__).resolve().parents[1]
out = root / "firebase" / "public"
out.mkdir(parents=True, exist_ok=True)
subprocess.run(["npm", "run", "build:auth"], cwd=root, check=True)
html = (root / "index.html").read_text()
html = html.replace('<script defer src="/app.js"></script>', '<script defer src="/planner.js"></script><script defer src="/app.js"></script>')
# Enable public subscription only when a verified, explicit Apps Script deployment is configured.
import json, re
endpoint_file = root / "firebase" / "newsletter-endpoint.json"
endpoint = json.loads(endpoint_file.read_text()).get("url") if endpoint_file.exists() else None
assert '<form id="footer-subscribe" autocomplete="on">' in html
if endpoint:
    if not re.fullmatch(r"https://script\.google\.com/macros/s/[A-Za-z0-9_-]+/exec", endpoint):
        raise ValueError("Invalid public newsletter endpoint")
    html = html.replace('<form id="footer-subscribe" autocomplete="on">', f'<form id="footer-subscribe" autocomplete="on" data-newsletter-available="external" action="{endpoint}" method="post" target="_blank"><input type="hidden" name="kind" value="subscribe"><input type="hidden" name="consent" value="yes"><input type="text" name="website" class="sr-only" tabindex="-1" aria-hidden="true" autocomplete="off">')
    html = html.replace('<input id="footer-email" type="email"', '<input id="footer-email" name="email" type="email"')
    html = html.replace('Email updates from writtenby.grvua@gmail.com. Confirm by email to subscribe.', 'Notes from Gaurav. Confirm your email to subscribe.')
else:
    html = html.replace('<form id="footer-subscribe" autocomplete="on">', '<form id="footer-subscribe" autocomplete="on" data-newsletter-available="false">')
    html = html.replace('<input id="footer-email" type="email"', '<input id="footer-email" type="email" disabled')
    html = html.replace('<button type="submit" aria-label="Subscribe to email updates">', '<button type="submit" aria-label="Email subscriptions coming soon" disabled>')
    html = html.replace('Email updates from writtenby.grvua@gmail.com. Confirm by email to subscribe.', 'Email updates coming soon. Subscriptions are not available on this site yet.')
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
for asset in ("assistant-core.js", "assistant.js"):
    shutil.copyfile(root / asset, out / asset)
print("Firebase static build generated.")
