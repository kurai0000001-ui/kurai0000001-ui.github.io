(function(){
  // 健保 2027 級距為依往例預估；勞保、勞退 2027 已公告（2026-11）
  var HEALTH_TAIL=[31800,33300,34800,36300,38200,40100,42000,43900,45800,48200,50600,53000,55400,57800,60800,63800,66800,69800,72800,76500,80200,83900,87600,92100,96600,101100,105600,110100,115500,120900,126300,131700,137100,142500,147900,150000,156400,162800,169200,175600,182000,189500,197000,204500,212000,219500,228200,236900,245600,254300,263000,273000,283000,293000,303000,313000];
  var PENSION_HEAD=[1500,3000,4500,6000,7500,8700,9900,11100,12540,13500,15840,16500,17280,17880,19047,20008,21009,22000,23100,24000,25250,26400,27600,28590,29500];
  var PENSION_TAIL=HEALTH_TAIL.slice(0,HEALTH_TAIL.indexOf(150000)+1);
  var LABOR_TAIL=[31800,33300,34800,36300,38200,40100,42000,43900,45800];
  var DATA={
    2027:{labor:[30900].concat(LABOR_TAIL),ei:[30900].concat(LABOR_TAIL,[48200,50600]),laborRate:0.12,health:[30900].concat(HEALTH_TAIL),pension:PENSION_HEAD.concat([30900],PENSION_TAIL)},
    2026:{labor:[29500,30300].concat(LABOR_TAIL),ei:[29500,30300].concat(LABOR_TAIL),laborRate:0.115,health:[29500,30300].concat(HEALTH_TAIL),pension:PENSION_HEAD.concat([30300],PENSION_TAIL)}
  };
  var EMP_RATE=0.01, HEALTH_RATE=0.0517;
  function grade(list,w){for(var i=0;i<list.length;i++){if(list[i]>=w)return list[i];}return list[list.length-1];}
  function r(x){return Math.round(x);}
  function fmt(n){return n.toLocaleString('zh-TW');}
  function calc(){
    var y=document.getElementById('year').value, d=DATA[y];
    var w=Math.max(0,Math.floor(Number(document.getElementById('wage').value)||0));
    var dep=Math.min(3,Number(document.getElementById('dep').value)||0);
    var vol=Number(document.getElementById('vol').value)||0;
    var out=document.getElementById('out');
    if(!w){out.innerHTML='<p>請輸入每月薪資。</p>';return;}
    var L=grade(d.labor,w), E=grade(d.ei,w), H=grade(d.health,w), P=grade(d.pension,w);
    var lab=r(L*d.laborRate*0.2), emp=r(E*EMP_RATE*0.2);
    var hp=r(H*HEALTH_RATE*0.3), hea=hp*(1+dep);
    var pen=r(P*vol/100);
    var take=w-lab-emp-hea-pen;
    var eLab=r(L*d.laborRate*0.7), eEmp=r(E*EMP_RATE*0.7), eHea=r(H*HEALTH_RATE*0.6*1.56), ePen=r(P*0.06);
    var cost=w+eLab+eEmp+eHea+ePen;
    out.innerHTML='<p>每月實領約</p><p class="big">NT$ '+fmt(take)+'</p>'+
      '<table><tr><th>項目（自付）</th><th>投保／提繳基準</th><td class="num"><b>金額</b></td></tr>'+
      '<tr><td>勞保費</td><td>'+fmt(L)+'</td><td class="num">'+fmt(lab)+'</td></tr>'+
      '<tr><td>就保費</td><td>'+fmt(E)+'</td><td class="num">'+fmt(emp)+'</td></tr>'+
      '<tr><td>健保費（'+(1+dep)+' 人）</td><td>'+fmt(H)+'</td><td class="num">'+fmt(hea)+'</td></tr>'+
      '<tr><td>勞退自提 '+vol+'%</td><td>'+fmt(P)+'</td><td class="num">'+fmt(pen)+'</td></tr>'+
      '<tr><th>合計扣除</th><td></td><td class="num"><b>'+fmt(lab+emp+hea+pen)+'</b></td></tr></table>'+
      '<p><b>雇主每月負擔</b>：勞保 '+fmt(eLab)+'、就保 '+fmt(eEmp)+'、健保 '+fmt(eHea)+'、勞退 6% '+fmt(ePen)+
      '，公司總成本約 <b>NT$ '+fmt(cost)+'</b>（未含職災保險、工資墊償基金）。</p>'+
      (y==='2027'?'<p class="muted"><small>2027 年健保級距與就保分級表（上限 50,600 元）依政府預告草案，以正式公告為準。</small></p>':'')+
      (w<Number(d.labor[0])?'<p class="muted"><small>月薪低於基本工資，勞健保以最低級距 '+fmt(d.labor[0])+' 元計算（部分工時者另有規定）。</small></p>':'');
  }
  ['year','wage','dep','vol'].forEach(function(id){document.getElementById(id).addEventListener('input',calc);});
  document.getElementById('calc').addEventListener('click',calc);
  calc();
  if(typeof module!=='undefined'){module.exports={DATA:DATA,grade:grade};}
})();
