import { initializeApp } from 'firebase/app';
import { initializeAuth, browserSessionPersistence, browserPopupRedirectResolver, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth';
import { initializeFirestore, memoryLocalCache, doc, getDocFromServer, runTransaction } from 'firebase/firestore';
import config from './firebase-config.json';

const app = initializeApp(config);
const auth = initializeAuth(app, { persistence: browserSessionPersistence, popupRedirectResolver: browserPopupRedirectResolver });
const provider = new GoogleAuthProvider();
provider.setCustomParameters({ prompt: 'select_account' });
const local = ['127.0.0.1', 'localhost'].includes(location.hostname);
const db = local ? null : initializeFirestore(app, { localCache: memoryLocalCache() });
const requireUser = user => {
  if (!user || auth.currentUser?.uid !== user.uid || !user.emailVerified || !user.providerData.some(p => p.providerId === 'google.com')) throw Error('Sign in with Google to continue.');
};
function failure(status, message) { const e = Error(message); e.status = status; return e; }
async function request(user, method, data) {
  requireUser(user);
  const token = await user.getIdToken();
  requireUser(user);
  const response = await fetch('/api/account/events', {
    method, cache:'no-store', credentials:'omit',
    headers:{ Authorization:'Bearer '+token, ...(data ? {'Content-Type':'application/json'} : {}) },
    ...(data ? {body:JSON.stringify(data)} : {}),
  });
  const result = await response.json();
  if (!response.ok) throw failure(response.status, result.error || 'Account storage unavailable.');
  requireUser(user);
  return result;
}
async function read(user) {
  requireUser(user);
  if (local) return request(user,'GET');
  const snapshot=await getDocFromServer(doc(db,'users',user.uid,'workspaces','schedule'));
  requireUser(user);
  return snapshot.exists() ? snapshot.data() : { revision:0, events:[] };
}
async function write(user, revision, events) {
  requireUser(user);
  if (new TextEncoder().encode(JSON.stringify(events)).length > 700000) throw Error('Workspace exceeds the storage size limit.');
  if (local) return request(user,'PUT',{revision,events});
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
  read, write,
});
