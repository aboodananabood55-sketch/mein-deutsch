/* Optional account sync with Firebase (email/password or Google). The site works without it. */
(function(){
'use strict';
const cfg={apiKey:"AIzaSyA6DumJIweJoPkbypvGVCZaBlJxFmRa9Ew",authDomain:"mein-deutsch-4cbe1.firebaseapp.com",projectId:"mein-deutsch-4cbe1",storageBucket:"mein-deutsch-4cbe1.firebasestorage.app",messagingSenderId:"1002915810527",appId:"1:1002915810527:web:12f39050d007e330526d6a"};
const btn=document.getElementById('acct');
if(!window.firebase||!btn){if(btn)btn.style.display='none';return;}
let auth,db,user=null,timer=null;
try{firebase.initializeApp(cfg);auth=firebase.auth();db=firebase.firestore();}catch(e){btn.style.display='none';return;}
const $=s=>document.querySelector(s);
const modal=document.createElement('div');modal.className='acct-modal';modal.innerHTML=`
<div class="acct-box">
  <button class="acct-x" aria-label="Close">✕</button>
  <div id="acct-out">
    <h2>Anmelden</h2>
    <p class="acct-sub">Sign in to keep your progress on every device. Without an account, progress stays on this device.</p>
    <button class="btn acct-google" id="g-in"><span>G</span> Continue with Google</button>
    <div class="acct-or">or with email</div>
    <input type="email" id="a-mail" placeholder="E-Mail" autocomplete="email">
    <input type="password" id="a-pass" placeholder="Passwort (min. 6)" autocomplete="current-password">
    <div class="row-btns"><button class="btn" id="a-in">Sign in</button><button class="btn ghost" id="a-up">Create account</button></div>
    <button class="ghostbtn" id="a-reset" style="margin-top:6px">Forgot password?</button>
    <p class="acct-msg" id="a-msg"></p>
  </div>
  <div id="acct-in" hidden>
    <h2>Dein Konto</h2>
    <p class="acct-sub" id="a-who"></p>
    <p class="acct-sub" id="a-sync">☁ Progress is saved to your account.</p>
    <button class="btn ghost" id="a-out">Sign out</button>
  </div>
</div>`;
document.body.appendChild(modal);
const open=()=>modal.classList.add('on'),close=()=>modal.classList.remove('on');
btn.onclick=open;$('.acct-x').onclick=close;modal.onclick=e=>{if(e.target===modal)close();};
const msg=t=>{$('#a-msg').textContent=t;};
const nice=e=>({'auth/invalid-email':'That email address is not valid.','auth/missing-password':'Please enter a password.','auth/weak-password':'The password needs at least 6 characters.','auth/email-already-in-use':'This email already has an account: use Sign in.','auth/invalid-credential':'Wrong email or password.','auth/wrong-password':'Wrong email or password.','auth/user-not-found':'No account with this email: use Create account.','auth/too-many-requests':'Too many tries. Wait a moment and try again.','auth/popup-closed-by-user':'The Google window was closed.','auth/network-request-failed':'No connection. Check your internet.'}[e.code]||e.message);
$('#a-in').onclick=()=>auth.signInWithEmailAndPassword($('#a-mail').value.trim(),$('#a-pass').value).catch(e=>msg(nice(e)));
$('#a-up').onclick=()=>auth.createUserWithEmailAndPassword($('#a-mail').value.trim(),$('#a-pass').value).catch(e=>msg(nice(e)));
$('#a-reset').onclick=()=>{const m=$('#a-mail').value.trim();if(!m){msg('Type your email first, then press "Forgot password?".');return;}auth.sendPasswordResetEmail(m).then(()=>msg('A reset link was sent to '+m+'.')).catch(e=>msg(nice(e)));};
$('#g-in').onclick=()=>{const p=new firebase.auth.GoogleAuthProvider();auth.signInWithPopup(p).catch(e=>{if(e.code==='auth/popup-blocked'||e.code==='auth/operation-not-supported-in-environment')auth.signInWithRedirect(p);else msg(nice(e));});};
$('#a-out').onclick=()=>auth.signOut();
window.cloudSave=function(data){if(!user)return;clearTimeout(timer);timer=setTimeout(()=>{db.collection('users').doc(user.uid).set({done:data.done,known:data.known,qs:data.qs||{},notes:data.notes||{},texts:data.texts||{},updated:firebase.firestore.FieldValue.serverTimestamp()},{merge:true}).then(()=>{$('#a-sync').textContent='☁ Saved '+new Date().toLocaleTimeString();}).catch(()=>{$('#a-sync').textContent='⚠ Could not save right now; it stays on this device.';});},1200);};
auth.onAuthStateChanged(async u=>{
  user=u;
  if(!u){btn.textContent='Anmelden';btn.classList.remove('in');$('#acct-out').hidden=false;$('#acct-in').hidden=true;return;}
  btn.textContent='☁ '+(u.displayName?u.displayName.split(' ')[0]:u.email.split('@')[0]);btn.classList.add('in');
  $('#acct-out').hidden=true;$('#acct-in').hidden=false;$('#a-who').textContent='Signed in as '+(u.email||u.displayName);msg('');
  try{const snap=await db.collection('users').doc(u.uid).get();if(snap.exists)window.MD.merge(snap.data());const st=window.MD.get();window.cloudSave({done:st.done,known:st.known,qs:st.qs,notes:st.notes,texts:st.texts});window.MD.rerender();}catch(e){$('#a-sync').textContent='⚠ Could not load your saved progress right now.';}
  setTimeout(close,600);
});
})();
