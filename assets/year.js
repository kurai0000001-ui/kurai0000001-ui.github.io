(function(){
  var GAN='甲乙丙丁戊己庚辛壬癸', ZHI='子丑寅卯辰巳午未申酉戌亥', SX='鼠牛虎兔龍蛇馬羊猴雞狗豬';
  var NOW=new Date().getFullYear();
  function mod(a,n){return ((a%n)+n)%n;}
  function gz(y){return GAN[mod(y-4,10)]+ZHI[mod(y-4,12)];}
  function sx(y){return SX[mod(y-4,12)];}
  function rocText(y){var r=y-1911;return r>0?'民國 '+r+' 年':'民國前 '+(1-r)+' 年';}
  function show(y){
    var o=document.getElementById('yearOut');
    if(!y){o.innerHTML='<p class="muted">請輸入年份。</p>';return;}
    var age=NOW-y;
    o.innerHTML='<p class="big">'+rocText(y)+' ＝ 西元 '+y+' 年</p><p>干支：'+gz(y)+'年　生肖：'+sx(y)+
      (age>=0?'　今年（'+NOW+'）生日後實歲：'+age+' 歲':'　距今還有 '+(-age)+' 年')+'</p>';
  }
  var roc=document.getElementById('roc'), ad=document.getElementById('ad');
  roc.addEventListener('input',function(){var r=parseInt(roc.value,10);if(isNaN(r)||r===0){show(0);return;}var y=r+1911;ad.value=y;show(y);});
  ad.addEventListener('input',function(){var y=parseInt(ad.value,10);if(isNaN(y)){show(0);return;}roc.value=y-1911>0?y-1911:'';show(y);});
  var tb=document.querySelector('#yearTable tbody'), h='';
  for(var y=NOW+1;y>=NOW-80;y--){h+='<tr><td>'+(y-1911)+'</td><td>'+y+'</td><td>'+gz(y)+'</td><td>'+sx(y)+'</td></tr>';}
  tb.innerHTML=h;
  ad.value=NOW;roc.value=NOW-1911;show(NOW);
  if(typeof module!=='undefined'){module.exports={gz:gz,sx:sx};}
})();
