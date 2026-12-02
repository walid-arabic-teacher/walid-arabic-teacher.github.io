(function(){
var g='',k='',cards=[].slice.call(document.querySelectorAll('#vgrid .vcard')),c=document.getElementById('count');
function apply(){var n=0;cards.forEach(function(x){var ok=(!g||x.dataset.g===g)&&(!k||x.dataset.k===k);x.hidden=!ok;if(ok)n++;});c.textContent=n+' من '+cards.length+' فيديو';}
document.querySelectorAll('.chip').forEach(function(b){b.addEventListener('click',function(){
 var isK=b.classList.contains('k');
 document.querySelectorAll(isK?'.chip.k':'.chip:not(.k)').forEach(function(o){o.classList.remove('on');});
 b.classList.add('on'); if(isK)k=b.dataset.k; else g=b.dataset.g; apply();});});
apply();
})();
