(function(){
var K='tcf-cram120::',b=document.body;
function get(k,d){try{var v=localStorage.getItem(K+k);return v===null?d:JSON.parse(v)}catch(e){return d}}
function put(k,v){try{localStorage.setItem(K+k,JSON.stringify(v))}catch(e){}}
var got=get('got',{});
document.querySelectorAll('.ln').forEach(function(li){var id=li.dataset.id;if(got[id])li.classList.add('got');
  li.querySelector('.tick').addEventListener('click',function(){if(got[id]){delete got[id];li.classList.remove('got')}else{got[id]=1;li.classList.add('got')}put('got',got)});
  li.querySelector('.fr').addEventListener('click',function(){li.classList.toggle('shown')})});
var bh=document.getElementById('b-hide');
function setHide(on){b.classList.toggle('hide',on);bh.textContent=on?'Reveal all':'Hide all';document.querySelectorAll('.ln.shown').forEach(function(l){l.classList.remove('shown')})}
setHide(get('hide',true));bh.addEventListener('click',function(){var on=!b.classList.contains('hide');put('hide',on);setHide(on)});
function tog(id,cls){var bt=document.getElementById(id),on=get(cls,false);function ap(){b.classList.toggle(cls,on);bt.classList.toggle('on',on)}ap();bt.addEventListener('click',function(){on=!on;put(cls,on);ap()})}
tog('b-must','mustonly');tog('b-todo','todo');
var st=get('start',null),sb=document.getElementById('start'),ck=document.getElementById('clock'),plan=[].slice.call(document.querySelectorAll('.plan li'));
function tick(){if(!st){ck.textContent='';return}sb.textContent='Restart';var el=(Date.now()-st)/60000,l=Math.max(0,120-el)*60,h=Math.floor(l/3600),m=Math.floor(l/60)%60,s=Math.floor(l)%60;
  ck.textContent=h+':'+(m<10?'0':'')+m+':'+(s<10?'0':'')+s;plan.forEach(function(li){li.classList.toggle('now',el>=+li.dataset.a&&el<+li.dataset.b)})}
sb.addEventListener('click',function(){if(st&&!confirm('Restart the 2-hour clock?'))return;st=Date.now();put('start',st);tick()});tick();setInterval(tick,1000);
document.querySelectorAll('.tclock').forEach(function(bt){var label=bt.textContent,n=0,iv=null;bt.addEventListener('click',function(){
  if(iv){clearInterval(iv);iv=null;bt.textContent=label;bt.classList.remove('hot');return}
  n=+bt.dataset.s;function show(){bt.textContent=Math.floor(n/60)+':'+(n%60<10?'0':'')+(n%60)+' · tap to stop'}show();
  iv=setInterval(function(){n--;if(n<=0){clearInterval(iv);iv=null;bt.textContent='Time · '+label;bt.classList.remove('hot');return}bt.classList.toggle('hot',n<=30);show()},1000)})});
var AL=/[0-9A-Za-zÀ-ÖØ-öø-ÿŒœÆæ]/;
document.querySelectorAll('.pad textarea').forEach(function(t){var c=t.parentNode.querySelector('.cnt'),k='draft-'+t.dataset.k,lo=+t.dataset.lo,hi=+t.dataset.hi;t.value=get(k,'');
  function up(){var n=t.value.trim()?t.value.trim().split(/\s+/).filter(function(w){return AL.test(w)}).length:0;c.textContent=n+' words (limits '+lo+'–'+hi+')';c.className='cnt '+(n>=lo&&n<=hi?'in':(n?'out':''))}
  t.addEventListener('input',function(){put(k,t.value);up()});up()});
})();
