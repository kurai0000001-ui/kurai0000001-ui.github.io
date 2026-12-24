(function(){
  var $=function(id){return document.getElementById(id);}, W='日一二三四五六';
  function parse(s){var p=(s||'').split('-').map(Number);return p.length===3&&p[0]?Date.UTC(p[0],p[1]-1,p[2]):null;}
  function iso(t){return new Date(t).toISOString().slice(0,10);}
  function label(t){var d=new Date(t);return d.getUTCFullYear()+' 年 '+(d.getUTCMonth()+1)+' 月 '+d.getUTCDate()+' 日（星期'+W[d.getUTCDay()]+'）';}
  function diff(){
    var a=parse($('d1').value), b=parse($('d2').value), o=$('diffOut');
    if(a===null||b===null){o.innerHTML='';return;}
    var n=Math.round((b-a)/864e5), sign=n<0?-1:1, abs=Math.abs(n)+($('incl').checked?1:0);
    o.innerHTML='<p class="big">'+(sign<0?'早了 ':'相差 ')+abs.toLocaleString('zh-TW')+' 天</p><p>約 '+Math.floor(abs/7)+' 週又 '+(abs%7)+' 天，約 '+(abs/30.4375).toFixed(1)+' 個月、'+(abs/365.2425).toFixed(2)+' 年</p>';
  }
  function add(){
    var a=parse($('base').value), n=Math.round(Number($('add').value)||0), o=$('addOut');
    if(a===null){o.innerHTML='';return;}
    o.innerHTML='<p class="big">'+label(a+n*864e5)+'</p>';
  }
  var now=new Date(), today=Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
  $('d1').value=iso(today);$('d2').value=iso(Date.UTC(now.getFullYear()+1,0,1));$('base').value=iso(today);
  ['d1','d2','incl'].forEach(function(k){$(k).addEventListener('input',diff);$(k).addEventListener('change',diff);});
  ['base','add'].forEach(function(k){$(k).addEventListener('input',add);});
  diff();add();
  if(typeof module!=='undefined')module.exports={parse:parse,label:label};
})();
