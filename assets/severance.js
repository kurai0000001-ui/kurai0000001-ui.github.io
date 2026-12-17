(function(){
  var $=function(id){return document.getElementById(id);};
  function fmt(x){return Math.round(x).toLocaleString('zh-TW');}
  function parse(s){var p=(s||'').split('-').map(Number);return p.length===3&&p[0]?{y:p[0],m:p[1],d:p[2]}:null;}
  function dim(y,m){return new Date(y,m,0).getDate();}
  // 回傳 [年, 月, 日]，以「同日」為滿月，含最後工作日當天
  function diff(a,b){
    var e=new Date(b.y,b.m-1,b.d+1); // 最後工作日隔天
    var y=e.getFullYear()-a.y, m=e.getMonth()+1-a.m, d=e.getDate()-a.d;
    if(d<0){m--;var pm=e.getMonth()===0?12:e.getMonth();var py=e.getMonth()===0?e.getFullYear()-1:e.getFullYear();d+=dim(py,pm);}
    if(m<0){y--;m+=12;}
    return [y,m,d];
  }
  function calc(){
    var a=parse($('start').value), b=parse($('end').value), avg=Math.max(0,Number($('avg').value)||0), o=$('out');
    if(!a||!b||!avg){o.innerHTML='<p>請輸入日期與平均月薪。</p>';return;}
    if(new Date(b.y,b.m-1,b.d)<new Date(a.y,a.m-1,a.d)){o.innerHTML='<p>離職日不能早於到職日。</p>';return;}
    var t=diff(a,b), yrs=t[0]+t[1]/12+t[2]/365;
    var months=Math.min(6,yrs*0.5), sev=avg*months;
    var totalMonths=t[0]*12+t[1];
    var nd=totalMonths>=36?30:totalMonths>=12?20:totalMonths>=3?10:0;
    var nPay=$('notice').value==='0'?avg/30*nd:0;
    o.innerHTML='<p>資遣費約</p><p class="big">NT$ '+fmt(sev)+'</p><table>'+
      '<tr><td>年資</td><td class="num">'+t[0]+' 年 '+t[1]+' 個月 '+t[2]+' 天（'+yrs.toFixed(3)+' 年）</td></tr>'+
      '<tr><td>資遣費基數</td><td class="num">'+months.toFixed(3)+' 個月'+(yrs*0.5>6?'（已達上限）':'')+'</td></tr>'+
      '<tr><td>預告期間</td><td class="num">'+nd+' 天</td></tr>'+
      '<tr><td>預告工資</td><td class="num">'+fmt(nPay)+'</td></tr>'+
      '<tr><th>合計</th><td class="num"><b>NT$ '+fmt(sev+nPay)+'</b></td></tr></table>'+
      (a.y<2005||(a.y===2005&&a.m<7)?'<p class="muted"><small>你有 2005 年 7 月以前的年資，若保留舊制年資，那段要另外以每年 1 個月計算。本工具全部以新制計算。</small></p>':'');
  }
  var now=new Date();$('end').value=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0')+'-'+String(now.getDate()).padStart(2,'0');
  ['start','end','avg','notice'].forEach(function(id){$(id).addEventListener('input',calc);});
  calc();
  if(typeof module!=='undefined')module.exports={diff:diff};
})();
