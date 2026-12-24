(function(){
  var $=function(id){return document.getElementById(id);};
  function fmt(x){return Math.round(x).toLocaleString('zh-TW');}
  function schedule(P,annual,years,grace,method){
    var r=annual/100/12, n=years*12, g=Math.min(grace*12,n-1), rows=[], bal=P, pay=0, first=0, afterGrace=0;
    var m=n-g, eq=r===0?P/m:P*r*Math.pow(1+r,m)/(Math.pow(1+r,m)-1);
    var yp=0, yi=0;
    for(var k=1;k<=n;k++){
      var it=bal*r, pr;
      if(k<=g){pr=0;}else if(method==='eq'){pr=eq-it;}else{pr=P/m;}
      if(k===n)pr=bal;
      var p=it+pr; bal-=pr; yp+=p; yi+=it;
      if(k===1)first=p; if(k===g+1)afterGrace=p;
      if(k%12===0||k===n){rows.push([Math.ceil(k/12),yp,yi,Math.max(0,bal)]);yp=0;yi=0;}
    }
    var total=rows.reduce(function(s,x){return s+x[1];},0);
    return {rows:rows,first:first,afterGrace:afterGrace,total:total,interest:total-P,eq:eq,last:rows.length?null:null};
  }
  function calc(){
    var P=Math.max(0,Number($('amt').value)||0)*10000, rate=Math.max(0,Number($('rate').value)||0),
        yrs=Math.min(50,Math.max(1,Math.floor(Number($('yrs').value)||1))), grace=Math.max(0,Math.floor(Number($('grace').value)||0)),
        method=$('method').value;
    if(!P){$('out').innerHTML='<p>請輸入貸款金額。</p>';return;}
    var s=schedule(P,rate,yrs,grace,method), other=schedule(P,rate,yrs,grace,method==='eq'?'pr':'eq');
    var h='<p>'+(grace?'寬限期每月只繳利息':'第 1 個月月付金')+'</p><p class="big">NT$ '+fmt(s.first)+'</p><table>';
    if(grace)h+='<tr><td>寬限期後第 1 個月</td><td class="num">'+fmt(s.afterGrace)+'</td></tr>';
    h+='<tr><td>總還款金額</td><td class="num">'+fmt(s.total)+'</td></tr>'+
       '<tr><td>總利息</td><td class="num">'+fmt(s.interest)+'</td></tr>'+
       '<tr><td>改用'+(method==='eq'?'本金平均攤還':'本息平均攤還')+'的總利息</td><td class="num">'+fmt(other.interest)+'</td></tr></table>';
    $('out').innerHTML=h;
    $('sched').querySelector('tbody').innerHTML=s.rows.map(function(x){return '<tr><td>'+x[0]+'</td><td class="num">'+fmt(x[1])+'</td><td class="num">'+fmt(x[2])+'</td><td class="num">'+fmt(x[3])+'</td></tr>';}).join('');
  }
  ['amt','rate','yrs','grace','method'].forEach(function(id){$(id).addEventListener('input',calc);});
  calc();
  if(typeof module!=='undefined')module.exports={schedule:schedule};
})();
