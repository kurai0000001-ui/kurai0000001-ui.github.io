(function(){
  var $=function(id){return document.getElementById(id);};
  function n(id,max){var v=Number($(id).value)||0;v=Math.max(0,v);return max?Math.min(max,v):v;}
  function seg(h,a,b){return Math.max(0,Math.min(h,b)-a);} // 第 a+1 到 b 小時的時數
  function fmt(x){return Math.round(x).toLocaleString('zh-TW');}
  function calc(){
    var pay=n('pay'), hr=$('mode').value==='m'?pay/240:pay;
    $('rate').textContent='時薪約 '+hr.toFixed(2)+' 元';
    var wd=n('wd',4), rd=n('rd',12), hd=n('hd',12), t=Math.max(1,Math.floor(n('times')));
    var pWd=hr*(seg(wd,0,2)*4/3+seg(wd,2,4)*5/3);
    var pRd=hr*(seg(rd,0,2)*4/3+seg(rd,2,8)*5/3+seg(rd,8,12)*8/3);
    var pHd=hd>0?hr*8+hr*(seg(hd,8,10)*4/3+seg(hd,10,12)*5/3):0;
    var total=(pWd+pRd+pHd)*t;
    $('out').innerHTML=pay?('<p>應得加班費約</p><p class="big">NT$ '+fmt(total)+'</p><table>'+
      '<tr><td>平日延長 '+wd+' 小時</td><td class="num">'+fmt(pWd)+'</td></tr>'+
      '<tr><td>休息日 '+rd+' 小時</td><td class="num">'+fmt(pRd)+'</td></tr>'+
      '<tr><td>國定假日／特休 '+hd+' 小時</td><td class="num">'+fmt(pHd)+'</td></tr>'+
      '<tr><th>單次合計 × '+t+' 次</th><td class="num"><b>'+fmt(total)+'</b></td></tr></table>'+
      '<p class="muted"><small>平日加班超過 4 小時、單日工時超過 12 小時都違反勞基法。</small></p>'):'<p>請輸入薪資。</p>';
  }
  ['mode','pay','wd','rd','hd','times'].forEach(function(id){$(id).addEventListener('input',calc);});
  calc();
})();
