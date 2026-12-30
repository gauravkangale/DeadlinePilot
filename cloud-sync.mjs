// Keep the cloud record when a matching event already exists. Never replace an entire account with a local backup.
const eventKey = e => JSON.stringify([String(e.title).trim().toLowerCase(),new Date(e.date).toISOString(),e.end?new Date(e.end).toISOString():'',String(e.location||'').trim().toLowerCase(),e.link||'']);
export function mergeLocalSchedule(cloud,local) {
  const ids=new Set(cloud.map(e=>e.id)), keys=new Set(cloud.map(eventKey)), events=[...cloud];
  for(const event of local){const key=eventKey(event);if(ids.has(event.id)||keys.has(key))continue;events.push(event);ids.add(event.id);keys.add(key);}
  return events;
}
export async function migrateLocalSchedule({readLocal,mergeCloud,finishLocal,verifyUser}){
  verifyUser();
  const local=await readLocal();verifyUser();
  if(!local.pending)return;
  if(!Number.isInteger(local.revision)||local.revision<0||!Array.isArray(local.events))throw Error('Invalid local migration data.');
  if(local.events.length)await mergeCloud(local.events);
  verifyUser();await finishLocal(local.revision);verifyUser();
}
