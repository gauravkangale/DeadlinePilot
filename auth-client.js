import { initializeApp } from 'firebase/app';
import { initializeAuth, browserLocalPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, reauthenticateWithPopup, deleteUser } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache, doc, getDocFromServer, runTransaction } from 'firebase/firestore';
import config from './firebase-config.json';
import { mergeLocalSchedule, migrateLocalSchedule } from './cloud-sync.mjs';

const app = initializeApp(config);
const auth = initializeAuth(app, { persistence: browserLocalPersistence, popupRedirectResolver: browserPopupRedirectResolver });
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });
const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
const db = initializeFirestore(app, { localCache: memoryLocalCache() });
const requireUser = user => {
  if (!user || auth.currentUser?.uid !== user.uid || !user.emailVerified || !user.providerData.some(p => p.providerId === 'google.com')) throw Error('Sign in with Google to continue.');
};
function failure(status, message) { const e = Error(message); e.status = status; return e; }
async function request(user, method, data, path="/api/account/migration") {
  requireUser(user);
  const token = await user.getIdToken();
  requireUser(user);
  const response = await fetch(path, {
    method, cache:'no-store', credentials:'omit',
    headers:{ Authorization:'Bearer '+token, ...(data ? {'Content-Type':'application/json'} : {}) },
    ...(data ? {body:JSON.stringify(data)} : {}),
  });
  const result = await response.json();
  if (!response.ok) throw failure(response.status, result.error || 'Account storage unavailable.');
  requireUser(user);
  return result;
}
function checkSize(events){
  if(events.length>5000||new TextEncoder().encode(JSON.stringify(events)).length>700000)throw Error('Workspace exceeds the storage size limit.');
}
async function mergeIntoCloud(user,incoming){
  requireUser(user);
  const ref=doc(db,'users',user.uid,'workspaces','schedule');
  const result=await runTransaction(db,async tx=>{
    requireUser(user);
    const snap=await tx.get(ref);requireUser(user);
    const current=snap.exists()?snap.data():{revision:0,events:[]};
    if(!Number.isInteger(current.revision)||current.revision<0||!Array.isArray(current.events))throw Error('Invalid cloud workspace.');
    const events=mergeLocalSchedule(current.events,incoming);checkSize(events);
    if(events.length===current.events.length)return current;
    const next={revision:current.revision+1,events};tx.set(ref,next);return next;
  });
  requireUser(user);return result;
}
async function syncLocal(user){
  return migrateLocalSchedule({
    verifyUser:()=>requireUser(user),
    readLocal:()=>request(user,'GET'),
    finishLocal:revision=>request(user,'PUT',{revision}),
    mergeCloud:incoming=>mergeIntoCloud(user,incoming),
  });
}
async function read(user) {
  requireUser(user);
  if(local)await syncLocal(user);
  requireUser(user);
  const snapshot=await getDocFromServer(doc(db,'users',user.uid,'workspaces','schedule'));
  requireUser(user);
  return snapshot.exists() ? snapshot.data() : { revision:0, events:[] };
}
async function write(user, revision, events) {
  requireUser(user);
  checkSize(events);

  const ref=doc(db,'users',user.uid,'workspaces','schedule');
  const next=await runTransaction(db,async transaction=>{
    requireUser(user);
    const snapshot=await transaction.get(ref);
    const current=snapshot.exists()?snapshot.data().revision:0;
    if(current!==revision) throw failure(409,'Schedule changed elsewhere. Refresh before editing.');
    transaction.set(ref,{revision:current+1,events});
    return {revision:current+1};
  });
  requireUser(user);
  return next;
}
window.DeadlinePilotAuth = Object.freeze({
  observe: callback => onAuthStateChanged(auth, callback),
  signIn: () => signInWithPopup(auth,provider),
  signOut: () => signOut(auth),
  canDeleteAccount: !local,
  storageLabel: 'Cloud sync',
  async deleteAccount(user,revision){
    requireUser(user);
    if(local)throw Error('Local preview cannot delete the hosted account.');
    await reauthenticateWithPopup(user,provider);
    requireUser(user);
    const ref=doc(db,'users',user.uid,'workspaces','schedule');
    await runTransaction(db,async tx=>{
      requireUser(user);
      const snap=await tx.get(ref);
      if(snap.exists()&&snap.data().revision!==revision)throw failure(409,'Schedule changed elsewhere. Refresh and retry.');
      if(snap.exists())tx.delete(ref);
    });
    try{await deleteUser(user)}catch{throw Error('Workspace data erased, but account deletion could not complete. Refresh and retry.')}
  },
  read, write, mergeGuest:mergeIntoCloud,
});
