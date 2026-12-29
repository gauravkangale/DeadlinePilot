import json, sys, random, subprocess
from datetime import datetime, timedelta, timezone
from pathlib import Path
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root))
from agent import plan,dt
r=random.Random(845)
cases=[]
for zone in (330,0,-420,345):
    tz=timezone(timedelta(minutes=zone))
    for idx in range(30):
        now=datetime(2026,12,29,r.randrange(0,24),r.randrange(0,60),tzinfo=tz)
        tasks=[{"name":f"Task {j+1}","deadline":(now+timedelta(hours=r.randrange(-24,300))).isoformat(),"hours":r.randrange(1,13),"priority":r.randrange(1,6)} for j in range(r.randrange(1,12))]
        cases.append({"now":now.isoformat(),"hours":r.randrange(1,13),"days":r.randrange(1,16),"tasks":tasks})
expected=[plan(c["tasks"],dt(c["now"]),c["hours"],c["days"]) for c in cases]
script="const p=require('./firebase/planner.js');const fs=require('fs'); const cases=JSON.parse(fs.readFileSync(0,'utf8'));process.stdout.write(JSON.stringify(cases.map(p.plan)));"
actual=json.loads(subprocess.check_output(["node","-e",script],input=json.dumps(cases).encode(),cwd=root))
for i,(a,b) in enumerate(zip(actual,expected)):
    assert a==b, f"Planner parity failed on case {i}"
assert len(actual)==len(expected)
print(f"{len(cases)} matching Python/JavaScript planner cases")
