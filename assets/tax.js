(function(){
  var EX=101000, EX70=151500, STD1=136000, STD2=272000, SAL=227000, BASIC=220000;
  var BR=[[610000,0.05,0],[1380000,0.12,42700],[2770000,0.20,153100],[5190000,0.30,430100],[Infinity,0.40,949100]];
  function taxOf(net){if(net<=0)return 0;for(var i=0;i<BR.length;i++){if(net<=BR[i][0])return Math.round(net*BR[i][1]-BR[i][2]);}}
  function rateOf(net){for(var i=0;i<BR.length;i++){if(net<=BR[i][0])return BR[i][1];}}
  var $=function(id){return document.getElementById(id);};
  function v(id){return Math.max(0,Math.floor(Number($(id).value)||0));}
  function fmt(x){return Math.round(x).toLocaleString('zh-TW');}
  function salNet(s){return s-Math.min(s,SAL);}
  // 回傳 {tax, net}；sep: 0=全部合併, 1=本人薪資分開, 2=配偶薪資分開
  function compute(o,sep){
    var people=(o.m?2:1)+o.dep+o.dep70;
    var exAll=EX*((o.m?2:1)+o.dep)+EX70*o.dep70;
    var std=o.m?STD2:STD1;
    var basicDiff=Math.max(0,BASIC*people-(exAll+std));
    var sSelf=salNet(o.self), sSp=o.m?salNet(o.spouse):0;
    var sepTax=0, exLeft=exAll;
    if(sep===1){sepTax=taxOf(sSelf-EX);exLeft-=EX;sSelf=0;}
    if(sep===2){sepTax=taxOf(sSp-EX);exLeft-=EX;sSp=0;}
    var net=Math.max(0,sSelf+sSp+o.other-exLeft-std-basicDiff);
    return {tax:taxOf(net)+sepTax,net:net,basicDiff:basicDiff,sep:sep};
  }
  function calc(){
    var o={self:v('self'),m:$('married').value==='1',spouse:v('spouse'),dep:v('dep'),dep70:v('dep70'),other:v('other')};
    $('spouseBox').hidden=!o.m;
    var opts=[compute(o,0)];
    if(o.m){opts.push(compute(o,1));opts.push(compute(o,2));}
    var best=opts.reduce(function(a,b){return b.tax<a.tax?b:a;});
    var w=v('withheld'), diff=best.tax-w;
    var names=['全部合併計稅','本人薪資分開計稅','配偶薪資分開計稅'];
    var h='<p>115 年度應納稅額約</p><p class="big">NT$ '+fmt(best.tax)+'</p><table>';
    if(o.m){opts.forEach(function(x){h+='<tr><td>'+names[x.sep]+(x===best?'（最省）':'')+'</td><td class="num">'+fmt(x.tax)+'</td></tr>';});}
    h+='<tr><td>綜合所得淨額（合併部分）</td><td class="num">'+fmt(best.net)+'</td></tr>'+
       '<tr><td>適用最高稅率</td><td class="num">'+Math.round(rateOf(best.net)*100)+'%</td></tr>'+
       '<tr><td>基本生活費差額</td><td class="num">'+fmt(best.basicDiff)+'</td></tr>'+
       '<tr><td>已扣繳稅款</td><td class="num">'+fmt(w)+'</td></tr>'+
       '<tr><th>'+(diff>=0?'報稅時還要補繳':'報稅後可退稅')+'</th><td class="num"><b>NT$ '+fmt(Math.abs(diff))+'</b></td></tr></table>';
    $('out').innerHTML=h;
  }
  ['self','married','spouse','dep','dep70','other','withheld'].forEach(function(id){$(id).addEventListener('input',calc);});
  calc();
  if(typeof module!=='undefined')module.exports={taxOf:taxOf,compute:compute};
})();
