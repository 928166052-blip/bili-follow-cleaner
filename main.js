(async()=>{
'use strict'
function md5(input){
 const b=[...new TextEncoder().encode(input)],len=b.length*8
 b.push(128)
 while(b.length%64!==56)b.push(0)
 for(let i=0;i<8;i++)b.push(Math.floor(len/256**i)&255)
 let h=[0x67452301,0xefcdab89,0x98badcfe,0x10325476]
 for(let p=0;p<b.length;p+=64){
  let [a,x,y,z]=h
  for(let i=0;i<64;i++){
   let r=i>>4,k=p+4*([i,5*i+1,3*i+5,7*i][r]%16)
   let t=a+[(x&y)|(~x&z),(z&x)|(~z&y),x^y^z,y^(x|~z)][r]+Math.floor(Math.abs(Math.sin(i+1))*4294967296)+(b[k]|b[k+1]<<8|b[k+2]<<16|b[k+3]<<24)
   let s=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21][4*r+i%4]
   ;[a,x,y,z]=[z,(x+((t<<s)|(t>>>(32-s))))|0,x,y]
  }
  h=h.map((v,i)=>(v+[a,x,y,z][i])|0)
 }
 return h.flatMap(v=>[0,8,16,24].map(s=>((v>>>s)&255).toString(16).padStart(2,'0'))).join('')
}
function signed(params,nav){
 const keys=[nav.wbi_img.img_url,nav.wbi_img.sub_url].map(u=>u.split('/').pop().split('.')[0]).join('')
 const key=[46,47,18,2,53,8,23,32,15,50,10,31,58,3,45,35,27,43,5,49,33,9,42,19,29,28,14,39,12,38,41,13].map(i=>keys[i]).join('')
 const q=new URLSearchParams({...params,wts:Math.floor(Date.now()/1000)})
 q.sort()
 return q+'&w_rid='+md5(q.toString()+key)
}
const eligible=u=>u.attribute===2&&u.special===0&&!u.tag?.includes(-10)
const old=t=>Number.isSafeInteger(t)&&t>1000000000&&t*1000<Date.now()-db.days*86400000
function latest(list){
 return Array.isArray(list)&&list.length&&list.every(t=>Number.isSafeInteger(t)&&t>1000000000)?Math.max(...list):0
}
async function inspect(u,api,nav){
 if(!eligible(u))return {state:'保护'}

 const v=await api('space/wbi/arc/search?'+signed({mid:u.mid,pn:1,ps:30,order:'pubdate',tid:0,platform:'web',web_location:1550101},nav))
 const vs=v?.list?.vlist?.map(i=>Number(i.created))||[]
 const video=latest(vs)
 if(!video)return {state:'未知',reason:'无完整视频日期',video}
 if(!old(video))return {video,state:'近期投稿'}
 const d=await api('polymer/web-dynamic/v1/feed/space?'+signed({host_mid:u.mid,platform:'web',offset:''},nav))
 const dates=(d?.items||[]).map(i=>Number(i.modules?.module_author?.pub_ts))
 const dynamic=latest(dates)
 if(!dynamic||!d.items.some(i=>!i.modules?.module_tag?.text))return {video,dynamic,state:'未知',reason:'无完整动态日期'}
 return {video,dynamic,state:old(dynamic)?'候选':'近期动态'}
}
const day=86400000
const uid=()=>document.cookie.match(/(?:^|;\s*)DedeUserID=(\d+)/)?.[1]
const owner=uid()
if(!owner)return
const key='v4-'+owner,backupKey='backup-'+key
let db={rows:[],days:365},busy=false,stop=false,next=0,page=0,selected=new Set(),view='候选'
const host=document.createElement('div')
document.documentElement.append(host)
const root=host.attachShadow({mode:'closed'}),$=id=>root.getElementById(id)
root.innerHTML=`<style>
:host{all:initial}*{box-sizing:border-box} [hidden]{display:none!important}
aside{position:fixed;z-index:2147483600;right:22px;bottom:72px;font:14px/1.55 "Microsoft YaHei",sans-serif;color:#18191c;--blue:#00aeec;--pink:#fb7299;--muted:#61666d}
button,select,input{font:inherit;cursor:pointer;color:inherit}button,select{border:0;border-radius:9px;padding:8px 13px;background:#f1f2f3;transition:.16s}button:hover{filter:brightness(.96)}button:disabled{opacity:.42;cursor:default}button:focus-visible{outline:2px solid #008dc4}
#launch,section{background:white;border:1px solid #e3e5e7;box-shadow:0 6px 26px #14374917}
#launch{float:right;color:#008dc4;border-radius:24px;font-weight:600;display:flex;align-items:center;gap:7px}
svg{width:23px;height:23px;color:var(--blue)}
section{width:min(508px,94vw);border-radius:18px;overflow:auto;max-height:calc(100dvh - 104px)}
header,footer,.line,.tools,nav,.item{display:flex;align-items:center;gap:9px;flex-wrap:wrap}
header{padding:17px 20px;background:linear-gradient(110deg,#e7f8ff,#fff 68%,#fff1f6)}
strong{font-size:17px}small,#info,.hint{font-size:12px;color:var(--muted)}
.push{margin-left:auto}#close{background:none;font-size:21px;padding:0 6px}
main{padding:16px 20px 8px}.line{justify-content:space-between}
#scan{background:var(--blue);color:white}#remove{background:#ed5b86;color:white;font-weight:600}
#info{margin:14px 0 7px;overflow-wrap:anywhere}progress{appearance:none;width:100%;height:5px;border:0;display:block}progress::-webkit-progress-bar{background:#f1f2f3;border-radius:6px}progress::-webkit-progress-value{background:var(--blue);border-radius:6px}
nav{margin:13px 0 9px;gap:3px}nav button{font-size:13px;padding:6px 8px;background:none;color:var(--muted)}nav .on,#pick{background:#e3f7ff;color:#007faa}
.tools{font-size:12px}.tools button{padding:5px 9px}#query{flex:1;min-width:105px;background:#f6f7f8;border:0;border-radius:7px;padding:7px 10px;cursor:text}
#list{max-height:31vh;overflow:auto;margin:8px 0}.item{padding:9px 2px;border-bottom:1px solid #f1f2f3;flex-wrap:nowrap}.item div{min-width:0;flex:1}.item a{display:block;color:#18191c;text-decoration:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.item a:hover{color:var(--blue)}.item b{font-size:12px;color:#ad4165}input[type=checkbox]{accent-color:var(--blue);width:16px;height:16px}
#empty{text-align:center;color:#9499a0;padding:22px 0}.hint{margin:12px 0 3px}footer{padding:13px 20px;border-top:1px solid #eee;position:sticky;bottom:0;background:white}#export{font-size:12px}
</style><aside><button id="launch"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="6" width="18" height="15" rx="5"/><path d="M8 2l4 4 4-4M8 13l3 3 5-6"/></svg>关注整理</button>
<section hidden id="box"><header><strong>关注整理</strong><small>V4</small><small id="account" class="push"></small><button id="close" aria-label="收起">×</button></header>
<main><div class="line"><label>停更超过 <select id="days"><option value="183">半年 · 183 天</option><option selected value="365">一年 · 365 天</option><option value="730">两年 · 730 天</option></select></label><button id="fresh" hidden>重新扫描</button><button id="scan">一键扫描</button><button id="pause" hidden>停止</button></div>
<div id="info" role="status">点击扫描，读取当前账号的关注列表</div><progress id="bar" value="0" max="1"></progress>
<nav id="tabs"></nav><div class="tools"><input id="query" placeholder="搜索昵称或 UID"><button id="pick">全选候选</button><button id="clear">清空选择</button></div>
<div id="list"></div><div class="tools"><button id="prev">上一页</button><small id="pages"></small><button id="next">下一页</button><button id="export" class="push">导出备份</button></div>
<div class="hint">视频与动态均超期才入选。保留特别关注、互关和日期不明账号。未排除主播。扫描时请保留此页，可收起面板。</div></main>
<footer><span id="count"></span><button id="remove" class="push">一键取关</button></footer></section></aside>`
const say=t=>$('info').textContent=t
const fmt=t=>t?new Date(t*1000).toLocaleDateString():'—'
const check=()=>{if(owner!==uid())throw Error('账号变化，请刷新页面');if(stop)throw Error('已停止')}
const save=()=>chrome.storage.local.set({[key]:db})
const can=u=>u.state==='候选'&&eligible(u)&&old(u.video)&&old(u.dynamic)
function count(){
 $('count').textContent='已选 '+selected.size+' 人'
 $('remove').disabled=busy||!selected.size||!db.complete
}
function render(){
 const rows=db.rows,pending=rows.filter(u=>u.state==='待查').length
 $('bar').max=rows.length||1;$('bar').value=rows.length-pending
 $('account').textContent='UID '+owner
 $('days').value=db.days;$('days').disabled=busy
 $('fresh').hidden=busy||!pending
 $('scan').hidden=busy;$('pause').hidden=!busy
 $('scan').textContent=pending?'继续扫描':rows.length?'重新扫描':'一键扫描'
 $('tabs').replaceChildren()
 for(const name of ['候选','保护','未知','待核实','已取关','全部']){
 const n=name==='全部'?rows.length:rows.filter(u=>u.state===name).length
 if(!n&&['待核实','已取关'].includes(name))continue
 const b=document.createElement('button');b.textContent=name+' '+n;b.className=view===name?'on':''
 b.onclick=()=>{view=name;page=0;render()};$('tabs').append(b)
 }
 const q=$('query').value.trim().toLowerCase()
 const match=rows.filter(u=>(view==='全部'||u.state===view)&&(u.uname.toLowerCase().includes(q)||String(u.mid).includes(q)))
 const pages=Math.max(1,Math.ceil(match.length/30));page=Math.min(page,pages-1)
 $('pages').textContent=(page+1)+' / '+pages;$('prev').disabled=!page;$('next').disabled=page+1>=pages
 $('list').replaceChildren()
 for(const u of match.slice(page*30,page*30+30)){
 const row=document.createElement('div');row.className='item'
 row.innerHTML='<input type="checkbox"><div><a target="_blank" rel="noopener"></a><small></small></div><b></b>'
 const [c,a,m,b]=row.querySelectorAll('input,a,small,b')
 c.checked=selected.has(u.mid);c.disabled=busy||!db.complete||!can(u);c.setAttribute('aria-label',u.uname)
 c.onchange=()=>{if(c.checked)selected.add(u.mid);else selected.delete(u.mid);count()}
 a.textContent=u.uname;a.href='https://space.bilibili.com/'+u.mid
 m.textContent=u.reason||('视频 '+fmt(u.video)+' · 动态 '+fmt(u.dynamic))
 b.textContent=can(u)?Math.floor((Date.now()/1000-Math.max(u.video,u.dynamic))/86400)+' 天':u.state
 $('list').append(row)
 }
 if(!match.length)$('list').innerHTML='<div id="empty">'+(rows.length?'暂无匹配账号':'扫描结果会显示在这里')+'</div>'
 $('pick').disabled=busy||!db.complete||view!=='候选'||!match.length
 $('pick').textContent=q?'全选匹配项':'全选候选'
 $('pick').onclick=()=>{for(const u of match)if(can(u))selected.add(u.mid);render()}
 $('clear').disabled=busy;$('export').disabled=busy||!rows.length;count()
}
async function api(path,write){
 await new Promise(r=>setTimeout(r,Math.max(0,next-Date.now())))
 check()
 const opts={credentials:'include',signal:AbortSignal.timeout(20000)}
 if(write){
 const csrf=document.cookie.match(/(?:^|;\s*)bili_jct=([^;]+)/)?.[1]
 if(!csrf||path!=='relation/modify')throw Error('请重新登录')
 opts.method='POST';opts.body=new URLSearchParams({fid:write,act:2,re_src:11,csrf})
 }
 next=Date.now()+(write?3500:1800)
 const res=await fetch('https://api.bilibili.com/x/'+path,opts)
 if(!res.ok)throw Error('HTTP '+res.status)
 const j=await res.json()
 if(j.code!==0)throw Error(j.code+' '+j.message)
 return j.data
}
async function follows(){
 const map=new Map()
 for(let pn=1;;pn++){
 say('正在读取关注列表 · 第 '+pn+' 页')
 const d=await api('relation/followings?vmid='+owner+'&pn='+pn+'&ps=50&order=desc')
 const before=map.size
 for(const {mid,uname,attribute,special,tag} of d.list||[]){
 if(!Number.isSafeInteger(mid)||mid<=0)throw Error('UID 异常')
 map.set(mid,{mid,uname,attribute,special,tag,state:'待查'})
 }
 if(d.total===map.size)return [...map.values()]
 if(before===map.size||!Number.isInteger(d.total))throw Error('关注列表不完整')
 }
}
async function scan(nav,fresh){
 if(fresh){
 const rows=await follows();check()
 db={rows,days:db.days,start:Date.now(),complete:false};await save()
 }
 let missing=0
 for(const [i,u] of db.rows.entries()){
 if(u.state!=='待查')continue
 check();say('扫描 '+(i+1)+' / '+db.rows.length+' · '+u.uname)
 Object.assign(u,await inspect(u,api,nav))
 missing=u.state==='未知'?missing+1:0
 if(i%10===0){await save();render()}
 if(missing>=10)throw Error('连续十人日期不完整，请稍后继续')
 }
 db.complete=true;db.end=Date.now()
 say('扫描完成 · 共 '+db.rows.length+' 人 · 请核对候选后再选择')
}
async function clean(nav){
 const targets=db.rows.filter(u=>selected.has(u.mid)&&can(u))
 if(!db.complete||targets.length!==selected.size||!targets.length)throw Error('名单有变化，请重新选择')
 if(!confirm(nav.uname+'（'+owner+'）将取消关注已选的 '+targets.length+' 人，可能包含主播。执行前会自动保存本地备份，无法自动撤销。确认继续？')){say('已取消操作');return}
 await chrome.storage.local.set({[backupKey]:db})
 let n=0,skip=0
 for(const u of targets){
 check();say('已取关 '+n+' · 跳过 '+skip+' · 复核 '+u.uname)
 const rel=await api('relation?fid='+u.mid)
 if(!eligible(rel)||Number(rel.mid)!==u.mid){u.state='保护';skip++;continue}
 const fresh=await inspect(u,api,nav)
 if(fresh.state!=='候选'){Object.assign(u,fresh);skip++;continue}
 check();u.state='待核实';await save()
 await api('relation/modify',u.mid)
 const after=await api('relation?fid='+u.mid)
 if(![0,1].includes(after.attribute))throw Error('结果未确认，请查看对方主页')
 u.state='已取关';u.removed=Date.now();n++;selected.delete(u.mid);await save();render()
 }
 say('完成 · 已取关 '+n+' 人 · 跳过 '+skip+' 人')
}
async function run(mode){
 if(busy)return
 if(mode==='fresh'&&db.rows.length&&!confirm('重新读取全部关注，替换当前扫描进度？'))return
 busy=true;stop=false;render()
 try{
 await navigator.locks.request(key,{ifAvailable:true},async lock=>{
 if(!lock)throw Error('另一个页面正在运行')
 const actual=(await chrome.storage.local.get(key))[key]
 if((actual?.rev||0)!==(db.rev||0))throw Error('其他页面已更新数据，请刷新')
 const nav=await api('web-interface/nav')
 if(!nav.isLogin||String(nav.mid)!==owner)throw Error('请登录后刷新')
 const rev=Date.now()
 try{
 if(mode==='clean')await clean(nav)
 else{selected.clear();page=0;view='候选';$('query').value='';await scan(nav,mode==='fresh')}
 }finally{db.rev=rev;await save()}
 })
 }catch(e){say('暂停 · '+e.message+'。待核实项请到主页确认，不会自动重试。')}
 finally{busy=false;selected.clear();render()}
}
$('launch').onclick=()=>{$('box').hidden=false;$('launch').hidden=true}
$('close').onclick=()=>{$('box').hidden=true;$('launch').hidden=false}
$('prev').onclick=()=>{page--;render()}
$('next').onclick=()=>{page++;render()}
$('query').oninput=()=>{page=0;render()}
$('clear').onclick=()=>{selected.clear();render()}
$('days').onchange=()=>{
 const d=Number($('days').value)
 if(db.rows.length&&!confirm('切换期限需要重新扫描。确定切换吗？')){render();return}
 db={rows:[],days:d,rev:db.rev};selected.clear();say('已切换期限，请点击一键扫描');render()
}
$('pause').onclick=()=>{stop=true;say('正在停止…')}
$('scan').onclick=()=>run(db.rows.some(u=>u.state==='待查')?'resume':'fresh')
$('fresh').onclick=()=>run('fresh')
$('remove').onclick=e=>{if(e.isTrusted)return run('clean')}
$('export').onclick=async()=>{
 const prior=(await chrome.storage.local.get(backupKey))[backupKey]
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify({owner,current:db,beforeRemoval:prior},null,2)],{type:'application/json'}))
 a.download='关注备份-'+owner+'-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
const cached=(await chrome.storage.local.get(key))[key]
if(cached){db=cached;say((db.complete?'上次扫描完成 · ':'上次扫描未完成 · ')+new Date(db.end||db.start||Date.now()).toLocaleString())}
render()


})()