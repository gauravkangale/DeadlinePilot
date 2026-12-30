"""Email-safe welcome templates; v1 retained as a reversible fallback."""
from html import escape

def render_welcome(confirm_url, version="v3"):
    url=escape(confirm_url,quote=True)
    if version not in ("v1","v2","v3"):raise ValueError("Unknown welcome design")
    text="""Thanks for signing up! I'll share the projects I'm building and useful things I come across along the way.

Confirm your email below to receive the next update:
"""+confirm_url+"""

The link is valid for 24 hours. If you didn't request this email, simply ignore it. You won't be subscribed until you confirm.

Gaurav Kangale
Developer & maker
https://grvua.me/
"""
    css="""<style type="text/css">.confirm-cta {background-color:#f23f17;}.confirm-cta:hover {background-color:#262922 !important;border-color:#262922 !important;color:#ffffff !important;}</style>"""
    if version=="v1":
        body="""<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f4f3eb;font-family:Arial,Helvetica,sans-serif;color:#262922;"><tr><td align="center" style="padding:24px 10px"><table role="presentation" width="550" cellspacing="0" cellpadding="0" style="width:100%;max-width:550px;border:1px solid #b8b8aa;background:#f5f4ec;"><tr><td style="padding:24px 28px;border-bottom:1px solid #b8b8aa"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="font:700 20px Arial;color:#262922;letter-spacing:1px">GRVUA<span style="color:#f23f17">■</span></td><td align="right" style="font:11px 'Courier New',monospace;color:#5f6359">[ NEWSLETTER / 01 ]</td></tr></table></td></tr><tr><td style="padding:36px 28px 30px"><div style="font:12px 'Courier New',monospace;color:#e53b16;letter-spacing:1px;margin-bottom:12px">SUBSCRIPTION / CONFIRMATION</div><h1 style="font:700 36px/1.05 Arial,Helvetica,sans-serif;letter-spacing:-1.4px;color:#262922;margin:0 0 22px">Good to have<br>you here.</h1><p style="font:16px/1.65 Arial;color:#45473e;margin:0 0 18px">Thanks for signing up! I'll share the projects I'm building and useful things I come across along the way.</p><p style="font:16px/1.65 Arial;color:#45473e;margin:0 0 24px">Confirm your email below to receive the next update.</p>{BUTTON}<p style="font:12px/1.5 'Courier New',monospace;color:#686b60;margin:14px 0 0">LINK VALID FOR 24 HOURS</p></td></tr><tr><td style="padding:20px 28px;border-top:1px dashed #b8b8aa"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="font:700 15px Arial;color:#262922">Gaurav Kangale<br><span style="font:13px Arial;color:#64685e">Developer &amp; maker</span></td><td align="right"><a href="https://grvua.me/" style="font:13px 'Courier New',monospace;color:#e53b16;text-decoration:none">grvua.me ↗</a></td></tr></table></td></tr><tr><td style="padding:17px 28px;background:#e9e8df;border-top:1px solid #b8b8aa;font:11px/1.6 Arial;color:#66695d">If you didn't request this email, simply ignore it. You won't be subscribed until you confirm.</td></tr></table></td></tr></table>"""
    else:
        text="""Good to have you here.

Thanks for signing up. I'll send you new projects I'm building and useful things I discover along the way. A little of what I'm making, learning and finding interesting.

Confirm your email to receive the next update:
"""+confirm_url+"""

This link expires in 24 hours. If you didn't request this, ignore the message. You won't be subscribed until you confirm.

Gaurav Kangale
Developer & maker
https://grvua.me/
"""
        body="""<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#ebeae2;color:#292b24;font-family:Arial,Helvetica,sans-serif;"><tr><td align="center" style="padding:24px 8px;"><table role="presentation" width="560" cellspacing="0" cellpadding="0" style="width:100%;max-width:560px;border:1px solid #b4b5aa;background-color:#f5f4eb;"><tr><td style="padding:20px 26px;border-bottom:1px solid #b4b5aa;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="font:700 21px Arial,Helvetica,sans-serif;color:#292b24;letter-spacing:1px;">GRVUA<span style="color:#f23f17;">■</span></td><td align="right" style="font:11px 'Courier New',monospace;color:#5e6258;">NOTES FROM GAURAV<br>[ SUBSCRIPTION ]</td></tr></table></td></tr><tr><td style="padding:34px 26px 26px;"><table role="presentation" cellspacing="0" cellpadding="0"><tr><td style="width:8px;height:8px;background-color:#f23f17;font-size:1px;line-height:1px;">&nbsp;</td><td style="padding-left:8px;font:11px 'Courier New',monospace;color:#696c61;letter-spacing:.5px;">WELCOME / ONE LAST STEP</td></tr></table><h1 style="font:700 42px/1.05 Arial,Helvetica,sans-serif;letter-spacing:-1.7px;color:#292b24;margin:18px 0 18px;">Good to have<br>you here.</h1><p style="font:16px/1.6 Arial,Helvetica,sans-serif;color:#41453b;margin:0 0 19px;">Thanks for signing up. I'll share the projects I'm building and useful things I discover along the way.</p><table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #c1c1b5;margin-bottom:24px;"><tr><td style="padding:12px 14px;border-right:1px solid #c1c1b5;width:50%;"><div style="font:11px 'Courier New',monospace;color:#74766a;margin-bottom:6px;">01 / PROJECTS</div><span style="font:700 15px Arial;color:#292b24;">What I'm building</span></td><td style="padding:12px 14px;width:50%;"><div style="font:11px 'Courier New',monospace;color:#74766a;margin-bottom:6px;">02 / NOTES</div><span style="font:700 15px Arial;color:#292b24;">What I'm learning</span></td></tr></table><p style="font:15px/1.5 Arial,Helvetica,sans-serif;color:#41453b;margin:0 0 15px;">Confirm your email to receive the next update.</p>{BUTTON}<p style="font:11px/1.5 'Courier New',monospace;color:#6a6d62;margin:12px 0 0;">EXPIRES IN 24 HOURS</p></td></tr><tr><td style="padding:18px 26px;border-top:1px dashed #b4b5aa;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td style="font:700 15px Arial;color:#292b24;">Gaurav Kangale<br><span style="font:12px Arial;color:#676a60;">Developer &amp; maker</span></td><td align="right"><a href="https://grvua.me/" style="font:13px 'Courier New',monospace;color:#df3914;text-decoration:none;">grvua.me ↗</a></td></tr></table></td></tr><tr><td style="padding:14px 26px;border-top:1px solid #b4b5aa;background-color:#e9e8df;font:11px/1.6 Arial;color:#66695d;">Didn't request this? Simply ignore the message. You won't be subscribed until you confirm.</td></tr></table></td></tr></table>"""
    if version=="v3":
        text=text.replace(" A little of what I'm making, learning and finding interesting.","")
        body=body.replace('GRVUA<span style="color:#f23f17;">■</span>','GRVUA')
        body=body.replace('NOTES FROM GAURAV<br>[ SUBSCRIPTION ]','NOTES FROM GAURAV')
        start=body.index('<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #c1c1b5;margin-bottom:24px;">')
        end=body.index('</table>',start)+len('</table>')
        body=body[:start]+body[end:]
        body=body.replace("margin:0 0 19px;","margin:0 0 24px;").replace("margin:0 0 15px;","margin:0 0 20px;")
    button="""<table role="presentation" cellspacing="0" cellpadding="0"><tr><td><a class="confirm-cta" href="{URL}" style="display:inline-block;background-color:#f23f17;color:#ffffff;text-decoration:none;font:700 13px 'Courier New',monospace;padding:16px 19px;border:1px solid #f23f17;">CONFIRM SUBSCRIPTION&nbsp;&nbsp;│&nbsp;&nbsp;→</a></td></tr></table>""".replace("{URL}",url)
    html='<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+css+'</head><body style="margin:0;padding:0;">'+body.replace("{BUTTON}",button)+'</body></html>'
    return text,html
