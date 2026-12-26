// 計算正確性測試：node scripts/test.js（在 repo 根目錄執行）
const fs=require('fs'),assert=require('assert');
function load(file,vals){
  const els={};const mk=v=>({value:v??'',checked:false,hidden:false,innerHTML:'',textContent:'',addEventListener(){},querySelector(){return mk('')}});
  for(const k in vals)els[k]=mk(vals[k]);
  global.document={getElementById:id=>els[id]||(els[id]=mk('')),querySelector:()=>mk('')};
  const module={exports:null};new Function('module',fs.readFileSync(file,'utf8'))(module);
  return {els,api:module.exports,text:id=>els[id].innerHTML.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ')};
}
let r=load('assets/salary.js',{year:'2027',wage:'40000',dep:'0',vol:'0'});
assert(r.text('out').includes('962')&&r.text('out').includes('622'),'薪資 40,000 勞保 962、健保 622');
r=load('assets/salary.js',{year:'2027',wage:'30000',dep:'0',vol:'0'});
assert(r.text('out').includes('742')&&r.text('out').includes('479'),'薪資 30,000 → 30,900 級');
r=load('assets/salary.js',{year:'2027',wage:'60000',dep:'0',vol:'0'});
assert(/就保費 50,600 101/.test(r.text('out')),'2027 就保上限 50,600 → 101');
r=load('assets/salary.js',{year:'2026',wage:'60000',dep:'0',vol:'0'});
assert(/就保費 45,800 92/.test(r.text('out')),'2026 就保上限 45,800 → 92');
r=load('assets/overtime.js',{mode:'m',pay:'40000',wd:'2',rd:'0',hd:'0',times:'1'});
assert(r.text('out').includes('NT$ 444'),'平日加班 2 小時 444');
r=load('assets/tax.js',{self:'600000',married:'0',spouse:'0',dep:'0',dep70:'0',other:'0',withheld:'0'});
assert(r.text('out').includes('NT$ 6,800'),'年薪 60 萬稅額 6,800');
assert.strictEqual(r.api.taxOf(1380000),122900);
r=load('assets/mortgage.js',{amt:'1000',rate:'2.2',yrs:'30',grace:'0',method:'eq'});
assert(r.text('out').includes('NT$ 37,970'),'房貸 1,000 萬月付 37,970');
r=load('assets/severance.js',{start:'2022-03-01',end:'',avg:'40000',notice:'1'});
assert.deepStrictEqual(r.api.diff({y:2022,m:3,d:1},{y:2023,m:2,d:28}),[1,0,0]);
r=load('assets/ping.js',{ping:'30'});
assert.strictEqual(r.els.m2.value,99.1736);
r=load('assets/days.js',{});
assert.strictEqual(r.api.label(Date.UTC(2026,11,24)),'2026 年 12 月 24 日（星期四）');
r=load('assets/year.js',{});
assert.strictEqual(r.api.gz(2027)+r.api.sx(2027),'丁未羊');
console.log('全部測試通過');
