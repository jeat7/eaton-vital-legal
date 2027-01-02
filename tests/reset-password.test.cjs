const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const src=fs.readFileSync(__dirname+'/../reset-password.js','utf8');
const tick=()=>new Promise(r=>setImmediate(r));
async function harness(hash, responses=[],search=''){
 const calls=[],replacements=[],elements=new Map();
 const el=id=>{if(!elements.has(id))elements.set(id,{hidden:true,disabled:false,value:'',textContent:'',listeners:{},addEventListener(name,cb){this.listeners[name]=cb;}});return elements.get(id);};
 const context={document:{getElementById:el},URLSearchParams,location:{hash,search,pathname:'/eaton-vital-legal/reset-password.html'},history:{replaceState(...a){replacements.push(a);}},fetch:async(url,options)=>{calls.push({url,options});if(!responses.length)throw Error('Unexpected fetch');const response=responses.shift();return {ok:response.status>=200&&response.status<300,status:response.status,json:async()=>response.json};}};
 vm.runInNewContext(src, context);await tick();
 const submit=id=>el(id).listeners.submit({preventDefault(){}});
 return {calls,replacements,el,submit};
}
test('request has no token, uses exact redirect, neutral email response',async()=>{
 const h=await harness('',[{status:200}]);assert.equal(h.el('request-panel').hidden,false);
 h.el('email').value='example@example.test';await h.submit('request-form');
 assert.match(h.calls[0].url,/\/recover\?redirect_to=/);assert.equal(new URL(h.calls[0].url).searchParams.get('redirect_to'),'https://jeat7.github.io/eaton-vital-legal/reset-password.html');assert.equal(h.calls[0].options.headers.Authorization,undefined);
 assert.match(h.el('status').textContent,/If this address/);
});
test('unknown email gets the identical neutral response',async()=>{
 const h=await harness('',[{status:400}]);h.el('email').value='unknown@example.test';await h.submit('request-form');assert.match(h.el('status').textContent,/If this address/);
});
test('invalid/non-recovery callbacks do not enable update or contact backend',async()=>{
 const h=await harness('#type=signup&access_token=not-recovery');assert.equal(h.replacements.length,1);assert.equal(h.calls.length,0);assert.equal(h.el('update-panel').hidden,true);assert.equal(h.el('request-panel').hidden,false);
});
test('recovery validates authenticated user before updating, clears password fields after success',async()=>{
 const h=await harness('#type=recovery&access_token=fake-recovery-token&refresh_token=not-used',[{status:200,json:{id:'user',email:'account@example.test'}},{status:200},{status:204}]);
 assert.equal(h.replacements.length,1);assert.equal(h.el('update-panel').hidden,false);assert.equal(h.calls[0].options.headers.Authorization,'Bearer fake-recovery-token');
 h.el('password').value='Test-only-example-1';h.el('confirm').value='Mismatch';await h.submit('update-form');assert.equal(h.calls.length,1);
 h.el('confirm').value=h.el('password').value;await h.submit('update-form');assert.equal(h.calls[1].options.method,'PUT');assert.equal(h.calls[1].options.headers.Authorization,'Bearer fake-recovery-token');assert.equal(h.calls[2].url.endsWith('/logout?scope=local'),true);assert.equal(h.el('password').value,'');assert.equal(h.el('confirm').value,'');assert.equal(h.el('update-panel').hidden,true);assert.match(h.el('status').textContent,/Password updated/);
});
test('expired recovery cannot update',async()=>{
 const h=await harness('#type=recovery&access_token=expired',[{status:401}]);assert.equal(h.calls.length,1);assert.equal(h.el('update-panel').hidden,true);assert.equal(h.el('request-panel').hidden,false);
});
test('rate limit is handled safely',async()=>{
 const h=await harness('',[{status:429}]);h.el('email').value='account@example.test';await h.submit('request-form');assert.match(h.el('status').textContent,/Please wait/);
});
