"""DeadlinePilot: a constraint-aware personal project planning agent."""
from datetime import datetime, timedelta, timezone
from pathlib import Path
import argparse, json, subprocess, urllib.request, urllib.parse

UTC = timezone.utc

def dt(value):
    t = datetime.fromisoformat(value.replace("Z", "+00:00"))
    if t.tzinfo is None:
        raise ValueError("Dates must include their timezone offset")
    return t

def plan(tasks, now, daily_hours=3, horizon=14):
    """Schedule hourly blocks by earliest deadline, then priority. Never invent time."""
    if not 1 <= daily_hours <= 12 or not 1 <= horizon <= 60:
        raise ValueError("daily_hours must be 1..12; horizon must be 1..60")
    if now.tzinfo is None:
        raise ValueError("now must be timezone-aware")
    if not isinstance(tasks, list) or not 1 <= len(tasks) <= 30:
        raise ValueError("Provide 1 to 30 tasks")
    ordered = []
    seen = set()
    for task in tasks:
        name = str(task["name"]).strip()
        deadline = dt(task["deadline"])
        hours = int(task["hours"])
        priority = int(task.get("priority", 3))
        if not name or len(name) > 100 or name in seen or not 1 <= hours <= 100 or not 1 <= priority <= 5:
            raise ValueError("Invalid task: name, 1..100 hours, priority 1..5 required")
        seen.add(name)
        ordered.append((deadline, -priority, name, hours))
    schedule = []
    blocked = []
    slots = []
    for d in range(horizon):
        day = (now + timedelta(days=d)).date()
        start = datetime.combine(day, datetime.min.time(), now.tzinfo).replace(hour=17)
        for h in range(daily_hours):
            s = start + timedelta(hours=h)
            if s >= now:
                slots.append(s)
    used = set()
    for deadline, _, name, hours in sorted(ordered):
        eligible = [s for s in slots if s not in used and s + timedelta(hours=1) <= deadline]
        chosen = eligible[:hours]
        for slot in chosen:
            used.add(slot)
            schedule.append({"task":name,"start":slot.isoformat(),"end":(slot+timedelta(hours=1)).isoformat()})
        if len(chosen) < hours:
            blocked.append({"task":name,"hours_missing":hours-len(chosen),"deadline":deadline.isoformat()})
    return {"schedule":sorted(schedule,key=lambda x:dt(x["start"])), "blocked":blocked,
            "capacity_hours":len(slots), "allocated_hours":len(used)}

def connector_summary(result):
    """Send only anonymized planning facts through the authorized Sprite gateway."""
    discovery = subprocess.run(["sprite-env", "connectors", "find", "cohere"], capture_output=True,
                               text=True, timeout=12, check=True)
    obj = json.loads(discovery.stdout)
    if obj.get("match") != "connected":
        raise RuntimeError("Cohere connector is not enabled")
    base = obj["connector"]["gateway_base_url"]
    url = urllib.parse.urlparse(base)
    if (url.scheme != "http" or url.hostname != "sprite.internal" or url.port is not None
            or url.username or url.password or url.query or url.fragment
            or not url.path.startswith("/v1/gateway/cohere/")):
        raise RuntimeError("Unrecognized Sprite gateway")
    names = list(dict.fromkeys([x["task"] for x in result["schedule"] + result["blocked"]]))
    aliases = {name: f"Task {i+1}" for i, name in enumerate(names)}
    summary = []
    for name, alias in aliases.items():
        slots = [x for x in result["schedule"] if x["task"] == name]
        blocked = next((x for x in result["blocked"] if x["task"] == name), None)
        summary.append({"task": alias, "allocated_hours": len(slots),
                        "first_slot": slots[0]["start"] if slots else None,
                        "last_slot_end": slots[-1]["end"] if slots else None,
                        "hours_missing": blocked["hours_missing"] if blocked else 0,
                        "blocked_deadline": blocked["deadline"] if blocked else None})
    facts = {"allocated_hours": result["allocated_hours"], "capacity_hours": result["capacity_hours"],
             "task_summary": summary,
             "next_action": {**result["schedule"][0], "task": aliases[result["schedule"][0]["task"]]} if result["schedule"] else None}
    data = {"model": "command-a-03-2025", "max_tokens": 320,
            "messages": [
                {"role": "system", "content": "You are DeadlinePilot, a planning adviser. Use only the supplied schedule. Give 3 short actionable recommendations: first task to start, capacity conflict if any, and how to reduce scope or negotiate time. Any nonzero hours_missing is a capacity conflict even when scheduled blocks do not overlap. Use plain text, no Markdown. Do not change or invent deadlines or claim actions have been taken. Use anonymized task labels exactly. Never request credentials."},
                {"role": "user", "content": json.dumps(facts)}
            ]}
    request = urllib.request.Request(base.rstrip("/")+"/v2/chat",data=json.dumps(data).encode(),
                                     headers={"Content-Type":"application/json"},method="POST")
    with urllib.request.urlopen(request, timeout=30) as response:
        payload = json.load(response)
    advice = "\n".join(part["text"] for part in payload["message"]["content"] if part.get("type") == "text").strip()
    if not advice:
        raise RuntimeError("Connector returned no text")
    legend = "Task key: " + "; ".join(f"{alias} = {name}" for name, alias in aliases.items())
    return legend + "\n\n" + advice

def main():
    ap=argparse.ArgumentParser(description="Plan work around competing deadlines.")
    ap.add_argument("tasks",type=Path)
    ap.add_argument("--hours",type=int,default=3)
    ap.add_argument("--days",type=int,default=14)
    ap.add_argument("--now",help="ISO timestamp including offset")
    ap.add_argument("--explain",action="store_true",help="Opt in to sending schedule data to Cohere via the authorized Sprite connector")
    args=ap.parse_args()
    now=dt(args.now) if args.now else datetime.now().astimezone()
    data=json.loads(args.tasks.read_text())
    result=plan(data,now,args.hours,args.days)
    print(json.dumps(result,indent=2))
    if args.explain:
        print("\nAI explanation:",connector_summary(result))

if __name__ == "__main__":
    main()
