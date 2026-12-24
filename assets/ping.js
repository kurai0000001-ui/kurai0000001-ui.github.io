(function(){
  var M2={ping:400/121,m2:1,ft2:0.09290304,jo:1.62};
  var ids=Object.keys(M2), $=function(id){return document.getElementById(id);};
  function round(x){return Math.round(x*10000)/10000;}
  function from(src){
    var v=Number($(src).value);
    if(!isFinite(v)||$(src).value===''){ids.forEach(function(k){if(k!==src)$(k).value='';});return;}
    var m=v*M2[src];
    ids.forEach(function(k){if(k!==src)$(k).value=round(m/M2[k]);});
  }
  ids.forEach(function(k){$(k).addEventListener('input',function(){from(k);});});
  function rect(){var a=(Number($('w').value)||0)*(Number($('h').value)||0);
    $('rectOut').textContent=round(a)+' ㎡ ＝ '+round(a/M2.ping)+' 坪';}
  ['w','h'].forEach(function(k){$(k).addEventListener('input',rect);});
  var rows='';[1,5,8,10,12,15,20,25,30,35,40,50,60,80,100].forEach(function(p){rows+='<tr><td>'+p+'</td><td>'+round(p*M2.ping)+'</td></tr>';});
  $('pingTable').querySelector('tbody').innerHTML=rows;
  from('ping');rect();
})();
