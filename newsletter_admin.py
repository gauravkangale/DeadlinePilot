"""Run locally as the owner. Never paste an app password into a chat."""
import argparse, getpass
from pathlib import Path
from newsletter import configure, counts, broadcast, SENDER
p=argparse.ArgumentParser(description='DeadlinePilot newsletter admin')
sub=p.add_subparsers(dest='cmd',required=True)
c=sub.add_parser('configure');c.add_argument('--base',default='http://localhost:8087')
sub.add_parser('status')
b=sub.add_parser('broadcast');b.add_argument('--subject',required=True);b.add_argument('--body-file',type=Path,required=True);b.add_argument('--send',action='store_true',help='Actually send after explicit typed confirmation')
a=p.parse_args()
try:
    if a.cmd=='configure':
        configure(getpass.getpass('Google app password for '+SENDER+' (hidden): '),a.base)
        print('Gmail connection verified. No email sent.')
    elif a.cmd=='status':print(counts())
    else:
        body=a.body_file.read_text();info=broadcast(a.subject,body)
        print('Subject:',a.subject,'\n',body,'\nVerified unsent recipients:',info['eligible'])
        if a.send and info['eligible'] and input('Type SEND to broadcast this announcement: ')=='SEND':
            print(broadcast(a.subject,body,confirm=True))
        else:print('Preview only. No emails sent.')
except Exception:
    print('Could not complete the operation. Check Gmail setup, text, and recipient limits. No credentials shown.')
    raise SystemExit(1)
