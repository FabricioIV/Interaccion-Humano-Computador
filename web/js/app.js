(function(){
var names=["Inicio / Login","Mapa principal","Confirmación","Durante el viaje","Post-viaje"];
var scs=document.querySelectorAll('.sc'),dots=document.querySelector('.dots'),sn=document.querySelector('.stepname');
function show(i){scs.forEach(function(s,k){s.classList.toggle('on',k===i)});
dots.querySelectorAll('button').forEach(function(b,k){if(k===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')});
sn.textContent='Pantalla '+(i+1)+' de 5: '+names[i]}
names.forEach(function(n,i){var b=document.createElement('button');b.textContent=i+1;b.setAttribute('aria-label','Ir a la pantalla '+(i+1)+': '+n);b.onclick=function(){show(i)};dots.appendChild(b)});
document.querySelectorAll('[data-go]').forEach(function(b){b.onclick=function(){show(+b.dataset.go)}});
var st=document.querySelector('.stars');
for(var n=1;n<=5;n++)(function(n){var b=document.createElement('button');b.textContent='★';b.setAttribute('role','radio');b.setAttribute('aria-checked','false');b.setAttribute('aria-label',n+' de 5');
b.onclick=function(){st.querySelectorAll('button').forEach(function(x,k){x.classList.toggle('f',k<n);x.setAttribute('aria-checked',k===n-1)})};st.appendChild(b)})(n);
show(0);
var dm=document.getElementById('dmsg');
document.getElementById('acc').onclick=function(){dm.textContent='Viaje aceptado. Ya puedes ir al punto de recojo.';dm.style.color='var(--green)'};
document.getElementById('rej').onclick=function(){dm.textContent='Solicitud rechazada. Pasa al siguiente conductor.';dm.style.color='var(--muted)'};
var r=document.getElementById('dm');
r.oninput=function(){var m=parseFloat(r.value);document.getElementById('fare').textContent='S/ '+(15*m).toFixed(2).replace('.',',');document.getElementById('mult').textContent='(×'+m.toFixed(1).replace('.',',')+(m>=2.5?', tope máximo':'')+')'};
})();
