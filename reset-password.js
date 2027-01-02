'use strict';
// Public client key only; never use a service-role or secret key in a website.
const API = 'https://yenrwrtmjdnfeqtpzadq.supabase.co/auth/v1';
const PUBLIC_KEY = 'sb_publishable_gLd_uQ8oJSNoPVIePXXQfw_vjThJ6-J';
const REDIRECT = 'https://jeat7.github.io/eaton-vital-legal/reset-password.html';
const el = id => document.getElementById(id);
const status = message => { el('status').textContent=message;el('status').hidden=false; };
const requestPanel = el('request-panel'), updatePanel = el('update-panel');
let recoveryToken = '';
let submitting = false;
// Consume fragments immediately; do not persist recovery credentials or put them in query strings.
const params = new URLSearchParams(location.hash.slice(1));
const candidate = params.get('type') === 'recovery' ? params.get('access_token') : null;
const hadCallback = !!location.hash || !!location.search;
if(hadCallback)history.replaceState(null,'',location.pathname);
const headers = token => ({apikey:PUBLIC_KEY,'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})});
const call = (path,method,body,token) => fetch(API+path,{method,headers:headers(token),...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
function showRequest(message){ recoveryToken='';updatePanel.hidden=true;requestPanel.hidden=false;if(message)status(message); }
async function start(){
 if(!candidate){showRequest(hadCallback?'This recovery link is invalid or expired. Request a new email below.':'');return;}
 try{
  const r=await call('/user','GET',null,candidate);
  if(!r.ok)throw new Error('invalid');
  const user=await r.json();
  if(!user.id||!user.email)throw new Error('invalid');
  recoveryToken=candidate;
  el('account').textContent='Resetting the password for '+user.email+'.';
  requestPanel.hidden=true;updatePanel.hidden=false;
 }catch{showRequest('We could not verify this recovery link. Request a new email or try again when online.');}
}
el('request-form').addEventListener('submit',async event=>{
 event.preventDefault();if(submitting)return;submitting=true;el('send').disabled=true;
 try{
  const r=await call('/recover?redirect_to='+encodeURIComponent(REDIRECT),'POST',{email:el('email').value.trim()},null);
  if(r.status===429){status('Please wait before requesting another reset email.');return;}
  if(!r.ok && r.status>=500){status('Recovery is temporarily unavailable. Please try again later.');return;}
  // Keep request response identical for existing and unknown emails.
  status('If this address has an eligible Eaton Vital account, check your inbox and spam folder for a recovery link.');
 }catch{status('Could not reach account recovery. Check your connection and try again.');}
 finally{submitting=false;el('send').disabled=false;}
});
el('update-form').addEventListener('submit',async event=>{
 event.preventDefault();if(submitting||!recoveryToken)return;
 const password=el('password').value,confirm=el('confirm').value;
 if(password.length<8||password!==confirm){status('Enter matching passwords of at least eight characters.');return;}
 submitting=true;el('update').disabled=true;
 try{
  const r=await call('/user','PUT',{password},recoveryToken);
  if(r.status===401||r.status===403){showRequest('Your recovery session expired. Request a fresh reset email.');return;}
  if(!r.ok){status('The new password could not be set. Choose a different strong password or request a new recovery email.');return;}
  const token=recoveryToken;recoveryToken='';
  // Revoke this temporary recovery session only; do not invalidate unrelated sessions manually.
  try{await call('/logout?scope=local','POST',null,token);}catch{/* password already updated */}
  updatePanel.hidden=true;requestPanel.hidden=true;
  status('Password updated. Open Eaton Vital and sign in using your new password.');
 }catch{status('Could not complete the request. If uncertain whether it succeeded, try signing in with the new password before requesting another reset.');}
 finally{el('password').value='';el('confirm').value='';submitting=false;el('update').disabled=false;}
});
void start();
