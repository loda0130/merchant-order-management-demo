(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const paths = {
    box:'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M7.5 4.5l9 5v4',
    truck:'M2 6h12v12H9M5 18H2V6m12 4h4l4 5v3h-2m-5 0h-1M9 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0m11 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0',
    shop:'M4 10v11h16V10M2 9l2-6h16l2 6a2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0 2.5 2.5 0 0 1-5 0M9 21v-6h6v6',
    copy:'M9 9h12v12H9zM15 5V3H3v12h2',
    warehouse:'M3 21V8l9-5 9 5v13H3zm4 0V11h10v10M7 14h10M7 17h10',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2l-2 2v1m0 3h.01',
    search:'M18 10.5A7.5 7.5 0 1 1 3 10.5a7.5 7.5 0 0 1 15 0M16 16l5 5',
    down:'M6 9l6 6 6-6', up:'M6 15l6-6 6 6', close:'M6 6l12 12M18 6L6 18',
    download:'M4 15v5h16v-5M12 3v12m-5-5 5 5 5-5',
    clock:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
    sort:'M8 4v16m-4-4 4 4 4-4M14 5h7m-7 5h5m-5 5h3',
    flag:'M5 21V4m0 1q4-3 8-1t7 0v10q-4 2-8 0t-7 0'
  };
  const icon = (name,size=15) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`;
  const btn = (act,label,cls='button-text',extra='') => `<button type="button" class="button ${cls}" data-do="${act}" ${extra}>${label}</button>`;
  const copy = (s,label='复制') => btn('copy',icon('copy',13),'button-text copy',`data-value="${esc(s)}" title="${label}" aria-label="${label}"`);
  const options = (arr,current) => arr.map(v=>`<option ${v===current?'selected':''}>${esc(v)}</option>`).join('');
  const pad = x => String(x).padStart(2,'0');
  function date(ts,full=false) {
    if (!ts) return '—';
    const d=new Date(ts);
    return `${full?d.getFullYear()+'-':''}${pad(d.getMonth()+1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  const money = n => '€'+Number(n).toFixed(2);
  const purchasePrice = n => '$'+Number(n).toFixed(2);
  function receipt(r){
    const row=(name,value,sign='',type='')=>{
      const tone=value===0?'zero':sign==='+'?'plus':'';
      return `<span class="fee-row ${tone}"><span>${name}${type}</span><b>${value?sign:''}${money(value)}</b></span>`;
    };
    const kind=r.activity?'活动价':'常规价';
    const reduction=(Math.round(r.coupon*100)+Math.round(r.discount*100))/100;
    return `<div class="receipt">
      ${row('商品金额',r.price,'',`<small class="${r.activity?'promo':''}">${kind}</small>`)}
      ${row('券优惠',reduction,'-')}
      ${row('关税',r.deduction,'-')}
      ${row('关税补贴',r.subsidy,'+')}
      ${row('联盟推广',r.affiliate,'-')}
      ${btn('money','<span>实收</span><strong>'+money(r.paid)+'</strong>','button-text net','title="金额明细" aria-label="金额明细 实收 '+money(r.paid)+'"')}
    </div>`;
  }
  const pending='待发货', sent='已发货', all='全部', qc='质检异常';
  const {create, warehouses} = window.OrderData;
  const sets=new Map(), selected=new Set();
  const consolidated = r => ['普通集运','7日达'].includes(r.type);
  const open = r => r.stage===pending && r.status!=='已取消';
  let rows,filtered,visible,stage,shop,own,tab,filter,sort,page,size=20;
  let timer;
  function toast(msg) {
    clearTimeout(timer);
    $('toast').textContent=msg;
    $('toast').hidden=false;
    timer=setTimeout(()=>$('toast').hidden=true,2600);
  }
  const isPending = () => stage===pending;
  const isGlobal = () => Boolean(filter.q && ['子订单号','物流单号'].includes(filter.mode));
  const sixStates = () => !isPending() && hasWarehouse();
  const shippedTabs = () => [all,...(shop==='集运店铺'?['未入库','未上网']:['未上网','未入库']),
    '运输中','已签收','运输前取消','运输后退款'];
  const hasWarehouse = () => shop!=='海外仓店铺';
  function loadStore() {
    shop=$('shop').value;
    own=$('own').value==='自营';
    const key=shop+own;
    if(!sets.has(key)) sets.set(key,create(shop,own));
    rows=sets.get(key);
    navigate();
  }
  function navigate() {
    stage=location.hash==='#shipped'?sent:pending;
    $('heading').textContent=stage+'订单';
    document.title=stage+'订单 · 商家中心';
    $('guidance').innerHTML=(hasWarehouse()?btn('warehouse',icon('warehouse')+' 集运仓地址','button-secondary'):'')+btn('help',icon('help')+' 发货须知','button-secondary');
    reset();
  }
  function menus() {
    const link=(name,hash,symbol,count,hint)=>`<a href="#${hash}" ${stage===name?'aria-current="page"':''} title="${hint}">${icon(symbol,18)}${name}订单${count?`<span class="red" aria-label="${hint} ${count}">${count}</span>`:''}</a>`;
    $('menus').innerHTML=link(pending,'pending','box',rows.filter(open).length,'尚未发货')+link(sent,'shipped','truck',rows.filter(r=>r.stage===sent&&r.quality).length,'已发货中的质检异常');
  }
  function reset(){
    $('filters').reset();
    $('filter-error').textContent='';
    $('country').innerHTML='<option value="">全部目的国</option>'+options([...new Set(rows.map(r=>r.country))]);
    $('type').innerHTML='<option value="">全部订单类型</option>'+options([...new Set(rows.map(r=>r.type))]);
    $('type').disabled=shop==='海外仓店铺';
    if($('type').disabled) $('type').selectedIndex=1;
    const field=(id,label,list,type='text')=>`<label class="field">${label}${list?`<select id="${id}"><option value="">全部</option>${options(list)}</select>`:`<input type="${type}" id="${id}">`}</label>`;
    $('extra').innerHTML=field('from','支付开始日期',null,'date')+field('to','支付结束日期',null,'date')+
      field('remark','订单备注',['有备注','无备注'])+field('payStatus','支付状态',['已支付','已退款'])+
      (!isPending()?field('logistics','国际物流状态',[...new Set(rows.filter(r=>r.stage===sent).map(r=>r.logistics).filter(Boolean))])+
      (hasWarehouse()?field('picked','是否揽收',['是','否'])+
        field('onlineTime','上网时间',['6天内','超过6天'])+field('arrivalTime','入库时间',['5天内','超过5天']):''):'')+
      (own?field('source','商品原始链接')+field('url','商品采购链接')+field('sourceVendor','来源供应商')+field('vendor','采购供应商'):'');
    if(sixStates()){
      for(const [id,other] of [['onlineTime','arrivalTime'],['arrivalTime','onlineTime']]){
        $(id).onchange=()=>{if($(id).value)$(other).value=''};
      }
    }
    $('extra').hidden=true;
    $('keyword').placeholder='跨状态查单，支持多个单号';
    filter={};
    tab=all;
    sort=isPending()?'发货时限优先':'发货时间倒序';
    refresh();
  }
  function expand(state) {
    $('extra').hidden=!state;
    $('expand').setAttribute('aria-expanded',String(state));
    $('expand').innerHTML='更多筛选'+icon(state?'up':'down');
  }
  function submit(e){
    e.preventDefault();
    const next={mode:$('mode').value,q:$('keyword').value.trim(),country:$('country').value,type:$('type').disabled?'':$('type').value,period:$('period').value};
    $('extra').querySelectorAll('input,select').forEach(el=>next[el.id]=el.value.trim());
    if(next.from && next.to && next.from>next.to) {
      expand(true);$('filter-error').textContent='支付结束日期不能早于开始日期';$('to').focus();return;
    }
    $('filter-error').textContent='';
    filter=next;
    tab=all;
    sort=isGlobal()?'确认时间倒序':isPending()?'发货时限优先':'发货时间倒序';
    expand(false);
    refresh();
  }
  function matches(r) {
    const f=filter;
    if(f.q) {
      const values={'子订单号':[r.id],'物流单号':consolidated(r)?[r.domestic,r.international]:[r.international],'商品名称':[r.name],'商品ID':[r.productId,r.mpid,r.nspid],'商家SKU编码':[r.sku],'商家商品编码':[r.spu]}[f.mode];
      const terms=f.mode==='商品名称'?[f.q]:f.q.split(/[\s,，;；]+/).filter(Boolean);
      if(!terms.some(s=>values.some(v=>v && String(v).toLowerCase().includes(s.toLowerCase()))))return false;
    }
    if(!isGlobal() && r.stage!==stage) return false;
    if(['country','type','payStatus','logistics'].some(k=>f[k]&&f[k]!==r[k])) return false;
    if(f.remark && hasNote(r)!==(f.remark==='有备注'))return false;
    if(f.picked && (r.type==='海外仓' || (f.picked==='是')!==r.picked))return false;
    if(f.onlineTime && (!r.onlineAt || (r.onlineAt<=r.onlineDue)!==(f.onlineTime==='6天内')))return false;
    if(f.arrivalTime && (!r.arrivalAt || (r.arrivalAt<=r.arrivalDue)!==(f.arrivalTime==='5天内')))return false;
    if(f.from && r.payAt<new Date(f.from+'T00:00:00').getTime())return false;
    if(f.to && r.payAt>new Date(f.to+'T23:59:59.999').getTime())return false;
    if(Number(f.period)){
      const d=new Date();d.setHours(0,0,0,0);d.setDate(d.getDate()+1-Number(f.period));
      if(r.payAt<d.getTime())return false;
    }
    return !['source','url','sourceVendor','vendor'].some(k=>f[k] && !r.purchase?.[k].toLowerCase().includes(f[k].toLowerCase()));
  }
  function inTab(r,key){
    if(key===all) return true;
    if(key===qc)return r.stage===sent&&!!r.quality;
    return r.status===key||r.stage===key;
  }
  function refresh(){selected.clear();page=1;render()}
  function render(){
    menus();
    $('heading').textContent=isGlobal()?'跨状态查询结果':stage+'订单';
    expand(!$('extra').hidden);
    const applied=[...$('extra').querySelectorAll('input,select')].filter(el=>filter[el.id]).map(el=>esc(el.parentElement.firstChild.textContent)+' · '+esc(filter[el.id]));
    if(filter.country)applied.push(filter.country);
    if(filter.type)applied.push(filter.type);
    if(Number(filter.period))applied.push('支付日期 · '+(filter.period==='1'?'今天':'近 '+filter.period+' 天'));
    if(tab===qc)applied.unshift(qc);
    if(isGlobal())applied.unshift('跨菜单查询 · 待发货和已发货全部状态');
    $('conditions').innerHTML=applied.map(x=>`<span class="${[filter.country,filter.type].includes(x)||x.startsWith('支付日期 · ')?'compact-condition':''}">${x}</span>`).join('')+btn('reset','清除条件');
    $('conditions').hidden=!applied.length;
    const base=rows.filter(matches);
    const tabs=isGlobal()?[all,pending,sent]:isPending()?[all,'未发货',...(hasWarehouse()?['待揽收','揽收失败']:[]),'已取消']:
      sixStates()?shippedTabs():[all,'待上网','运输中','已签收'];
    $('tabs').innerHTML=tabs.map(t=>{
      const n=base.filter(r=>inTab(r,t)).length;
      return btn('tab',`${esc(t)}<span class="${[qc,'揽收失败'].includes(t)&&n?'alert':''}">${n}</span>`,'tab',`data-key="${esc(t)}" aria-pressed="${tab===t}"`);
    }).join('');
    const sorts=[...(!isGlobal()?(isPending()?['发货时限优先']:['发货时间倒序',...(hasWarehouse()?['入库时限优先']:[])]):[]),'确认时间倒序','确认时间正序','实收金额降序'];
    $('sort').innerHTML=icon('sort')+'<select aria-label="排序方式" id="sortby">'+options(sorts,sort)+'</select>';
    const key=r=>({'发货时限优先':open(r)?r.dueAt:Infinity,'入库时限优先':r.status==='未入库'?r.arrivalDue:Infinity,'发货时间倒序':-r.shippedAt,'确认时间倒序':-r.confirmAt,'确认时间正序':r.confirmAt,'实收金额降序':-r.paid})[sort];
    filtered=base.filter(r=>inTab(r,tab)).sort((a,b)=>key(a)-key(b));
    const max=Math.max(1,Math.ceil(filtered.length/size));
    page=Math.min(max,page);
    visible=filtered.slice((page-1)*size,page*size);
    renderTable();
    batch();
    $('footer').innerHTML=`<span>共 ${filtered.length} 条</span><div class="pagination"><label class="field"><select id="size" aria-label="每页条数">${[10,20,50].map(n=>`<option value="${n}" ${size===n?'selected':''}>${n} 条/页</option>`).join('')}</select></label>${btn('prev','上一页','',page===1?'disabled':'')}${Array.from({length:max},(_,i)=>btn('page',i+1,page===i+1?'button-primary':'',`data-page="${i+1}"`)).join('')}${btn('next','下一页','',page===max?'disabled':'')}</div>`;
  }
  function batch(){
    const n=selected.size;
    const scope=n?rows.filter(r=>selected.has(r.id)):filtered;
    const label=isGlobal()?'批量操作':isPending()?'批量标记发货':shop==='集运店铺'?'批量国内物流':'批量修改运单';
    $('bulk').innerHTML=btn(isGlobal()?'bulkmenu':isPending()?'ship':'edit',label,'button-primary')+
      (scope.some(window.Fulfillment.canLabel)?btn('label','批量导出面单',''):'')+
      (scope.some(r=>window.Fulfillment.canPickup(r,stage))?btn('pickup','申请揽收',''):'')+
      btn('other','更多操作 '+icon('down'),'')+`<span class="sel-count">已选 <b>${n}</b> 单</span>`+(n?btn('clear','取消选择'):'');
    $('tools').innerHTML=btn('export',icon('download')+(n?'导出已选':'导出订单'),'');
    const master=$('check-all');
    const chosen=visible.filter(r=>selected.has(r.id)).length;
    master.checked=chosen>0&&chosen===visible.length;
    master.indeterminate=chosen>0&&chosen<visible.length;
    master.disabled=!visible.length;
  }
  function timeLeft(ts,shipping=false){
    const diff=ts-Date.now(), m=Math.ceil(Math.abs(diff)/60000);
    const duration=(m>=1440?Math.floor(m/1440)+'天':'')+(m>=60?Math.floor(m/60)%24+'小时':'')+m%60+'分';
    const tone=shipping ? (diff<=86400000?'alert':diff<=172800000?'warn':'safe') :
      (diff<3600000?'alert':diff<14400000?'warn':'');
    return `<strong class="deadline ${tone}">${icon('clock',14)}${diff<0?'超时 ':'剩 ' }${duration}</strong>`;
  }
  function progress(r) {
    if(r.status==='已取消')return '<span class="muted">已取消</span>';
    const limit=(label,ts)=>`<div class="limit"><span>最晚${label}</span> <time title="${date(ts,true)}">${date(ts)}</time></div>`;
    const target=consolidated(r)?limit('入库',r.arrivalDue):limit('上网',r.onlineDue);
    if(open(r))return timeLeft(r.dueAt,true)+limit('发货',r.dueAt)+target;
    const status=r.quality?`<div class="alert">${esc(r.quality)}</div>`:
      r.status==='未入库'?timeLeft(r.arrivalDue):['未上网','待上网'].includes(r.status)?timeLeft(r.onlineDue):`<b>${esc(r.status)}</b>`;
    return status+target+`<div class="muted">${r.arrivalAt?'入库 '+date(r.arrivalAt):r.onlineAt&&sixStates()?'上网 '+date(r.onlineAt):'已发货时间 '+date(r.shippedAt)}</div>`;
  }
  function timeCell(r){
    return progress(r)+(shop==='海外仓店铺'&&r.stage===sent?logistics(r):'');
  }
  const hasNote=r=>Boolean(r.remark||r.remarkImage);
  const numberLine=(label,value,title=label)=>`<span class="code-line"><span>${label}</span><b>${esc(value)}</b>${copy(value,'复制'+title)}</span>`;
  function euCodes(r){
    return r.mpid?`<div class="eu-codes">${numberLine('M-PID',r.mpid)}${numberLine('NS-PID',r.nspid)}</div>`:'';
  }
  function artwork(r){
    if(!r.remarkImage)return '';
    const sun=r.remarkImage==='sun';
    return `<svg class="print-art" viewBox="0 0 100 100" role="img" aria-label="定制图案 · ${sun?'海上日落':'山峰'}">
      <rect width="100" height="100" rx="8" fill="${sun?'#ffefd3':'#dff3ea'}"/>
      <circle cx="50" cy="40" r="24" fill="${sun?'#fa8454':'#e9b958'}"/>
      ${sun?'<path d="M12 54Q31 44 50 54T88 54M12 65Q31 55 50 65T88 65M20 76Q35 68 50 76T80 76" stroke="#14627a" stroke-width="6" fill="none"/>':'<path d="M5 80L40 22 58 51 70 34 95 80" fill="#165856"/><path d="M26 45L40 22 54 45 39 38Z" fill="white"/>'}
    </svg>`;
  }
  function noteBlock(r){
    if(!hasNote(r))return '';
    return btn('note',`<strong>${icon('flag',13)} 订单备注</strong>${r.remarkImage?artwork(r):''}<span>${esc(r.remark||'查看定制图')}</span>`,'order-note');
  }
  function tag(r){
    return `<span class="badge ${r.type==='7日达'?'fast':r.type==='自发货'?'badge-active':'normal'}">${r.type}</span>`;
  }
  function recipientText(r){
    const a=r.recipient;
    return [a.name,a.phone,a.email,a.street,a.region,a.zip,r.country].join('\n');
  }
  function destination(r) {
    const [country,code]=r.country.split(' ');
    const a=r.recipient;
    return `<div class="location"><i class="flag ${code}"></i>${country} <span class="muted">${code}</span> ${r.stage===sent?'':tag(r)}</div>`+
      (a?`<div class="recipient">${esc(a.name)} · ${esc(a.phone)} ${copy(recipientText(r),'复制完整收件信息')}</div><div class="muted">${a.zip} · ${esc(a.region)} · ${esc(a.street)}</div><div class="muted">${esc(a.email)}</div>`:'')+euCodes(r);
  }
  function goods(r){
    return `<div class="product">${btn('zoom',window.productArt(r.product),'sku-zoom',`title="放大 SKU 图" aria-label="放大 ${esc(r.name)} SKU 图" data-row="${r.id}"`)}<div class="sku-info">
      <div class="sku-summary">
        <div><div class="product-name">${esc(r.name)}</div><div>${esc(r.variant)}</div></div>
        <strong class="qty ${r.qty>1?'multi':''}" aria-label="数量 ${r.qty} 件">${r.qty}<small>件</small></strong>
      </div>
      ${numberLine('商品ID',r.productId)}${numberLine('SKU',r.sku,'商家SKU编码')}
    </div></div>`;
  }
  function order(r){
    const s=r.quality?qc:r.stage===sent?r.logistics:r.status;
    return `<div class="order-no">${btn('detail',r.id,'button-text order-id')} ${copy(r.id,'复制子订单号')}</div><div class="muted">确认 ${date(r.confirmAt,true)}</div><div class="statusline">${r.stage===sent?tag(r):''}<span class="dot-state ${[qc,'揽收失败'].includes(s)?'failed':s==='已取消'?'cancelled':open(r)?'waiting':'ok'}">${esc(s)}</span>${r.payStatus==='已退款'?'<span class="badge">已退款</span>':''}</div>${noteBlock(r)}`;
  }
  function purchaseCell(r) {
    const p=r.purchase;
    return `<div><b>${purchasePrice(p.cost)}</b> / 件</div><div>${esc(p.vendor)}</div>${btn('purchase','原商品')}<span class="muted"> · </span>${btn('purchase',p.url===p.source?'采购链接':'换货采购',p.url===p.source?'button-text':'button-text warn')}`;
  }
  function logistics(r){
    if(open(r)||r.status==='已取消')return '—';
    const item=(l,no)=>`<div class="waybill"><span class="muted">${l}物流单号</span>
      <div>${no?esc(no)+' '+copy(no,'复制'+l+'物流单号'):'暂未生成'}</div></div>`;
    const carrier=`<div class="muted">${esc(r.carrier)}${r.type==='海外仓'?'':r.picked?' · 已揽收':r.pickup?' · 待揽收':' · 未揽收'}</div>`;
    const bills=carrier+(consolidated(r)?item('国内',r.domestic):'')+item('国际',r.international);
    if(!r.international)return bills;
    const latest=esc(trackingEvents(r)[0][1]);
    return bills+`<div class="track-latest" title="${latest}">${latest}</div>`+
      btn('tracking','查看轨迹','button-text track-link','aria-haspopup="dialog"');
  }
  function trackingEvents(r){
    const hub=consolidated(r);
    const start=hub?r.arrivalAt:r.onlineAt;
    const events=[];
    if(!hub)events.push([r.shippedAt,'商家已提交国际运单']);
    if(start){
      events.push([start,hub?'集运仓已入库，国际运单已生成':'承运商已收件，物流已上网']);
      // 在演示数据的实际时间范围内生成国际运输节点。
      const at=fraction=>start+Math.floor((Date.now()-start)*fraction);
      if(!r.quality){
        events.push([at(.22),'包裹已离开发运中心，运往 '+r.country]);
        if(r.status==='已签收'){
          events.push([at(.55),'目的国清关完成'],[at(.72),'当地配送员正在派送'],[at(.9),'包裹已签收']);
        }else if(r.status==='运输后退款')events.push([at(.8),'运输后已退款']);
      }
    }else if(r.status==='运输前取消')events.push([null,'运输前已取消']);
    else events.push([null,r.pickup?'已申请揽收，等待承运商收件':'等待承运商更新首条物流轨迹']);
    return events.reverse();
  }
  function tracking(r){
    if(!r?.international || r.stage!==sent)return;
    const info=[['子订单号',esc(r.id)],['国际物流单号',esc(r.international)+' '+copy(r.international,'复制国际物流单号')],['目的国',esc(r.country)]];
    if(!consolidated(r))info.push(['承运商',esc(r.carrier)]);
    show('popup','国际物流轨迹',pairs(info)+`<p class="muted">模拟轨迹 · 最新记录在前</p>
      <ol class="tracking-list">${trackingEvents(r).map(([ts,label])=>`<li>${esc(label)}${ts?`<time>${date(ts,true)}</time>`:''}</li>`).join('')}</ol>`);
  }
  function actions(r){
    const primary=open(r)&&r.status!=='待揽收'?btn('ship','标记发货','ship'):
      r.quality?btn('detail','查看异常','button-text alert'):
      ['未入库','未上网','待上网'].includes(r.status)?btn('edit',consolidated(r)?'修改国内运单':'修改运单'):btn('detail','订单详情');
    const label=!window.Fulfillment.canLabel(r)?'':btn('label','下载面单','ship');
    return `<div class="row-actions">${primary}${label}${btn('rowmenu','更多'+icon('down',12))}</div>`;
  }
  function renderTable(){
    dismiss();
    const shipping=!isPending()||isGlobal();
    const direct=shop!=='集运店铺';
    const columns=[
      [shipping&&shop==='海外仓店铺'?'履约进度 / 物流信息':isGlobal()?'履约进度':isPending()?'发货时限':direct?'上网 / 入库时限':'入库 / 物流进度','time',
        timeCell],
      ['子订单号 / 确认时间','ord',order],['商品信息 / 数量','goods',goods],
      [direct?'目的国 / 收件信息':!isPending()&&!isGlobal()?'目的国':'目的国 / 订单类型','dest',destination],
      ...(own?[['采购信息','purchase',purchaseCell]]:[]),
      ...(shipping&&hasWarehouse()?[['物流进度','logistics',logistics]]:[]),
      ['实收 (EUR)','numeric',receipt],
      ['操作','ops',actions]
    ];
    $('grid').className='table-scroll'+(direct?' direct':'')+(shipping?' shipping':'')+(shipping&&hasWarehouse()?' split-logistics':'')+(own?' self':'');
    $('grid').innerHTML=`<table aria-label="订单明细"><thead><tr><th class="selection-cell"><input type="checkbox" id="check-all" title="全选本页" aria-label="全选本页"></th>${columns.map(([label,cls])=>`<th class="${cls}">${label}</th>`).join('')}</tr></thead><tbody>${visible.map(r=>`<tr data-row="${r.id}" class="${selected.has(r.id)?'checked':''}"><td class="selection-cell"><input type="checkbox" aria-label="选择 ${r.id}" data-check="${r.id}" ${selected.has(r.id)?'checked':''}></td>${columns.map(([label,cls,format])=>`<td class="${cls}" data-label="${label}">${format(r)}</td>`).join('')}</tr>`).join('')||`<tr><td class="empty-state" colspan="${columns.length+1}">${Object.values(filter).some(Boolean)?'没有匹配的订单，请检查筛选条件':'当前状态暂无订单'}　${btn('reset','重置筛选')}</td></tr>`}</tbody></table>`;
  }
  function show(id,title,content){
    const d=$(id);
    d.innerHTML=`<div class="dialog-heading"><h2 id="${id}-title">${esc(title)}</h2>${btn('close',icon('close',19),'button-text','aria-label="关闭"')}</div><div class="dialog-content">${content}</div>`;
    if(!d.open)d.showModal();
    d.scrollTop=0;
  }
  const section=(title,body)=>`<section class="block"><h3>${title}</h3>${body}</section>`;
  const pairs=items=>`<dl>${items.map(([k,v])=>`<dt>${k}</dt><dd>${v||'—'}</dd>`).join('')}</dl>`;
  function showDetail(r,focus) {
    const a=r.recipient,p=r.purchase;
    const moneyRows=[['价格类型',r.activity?'活动价':'常规价'],['商品金额',money(r.price)],['使用优惠券ID',r.coupon?'CP-'+r.id.slice(-6):'—'],['商家优惠金额',money(r.coupon)],['活动优惠金额',money(r.discount)],['关税补贴',money(r.subsidy)],['多件关税扣除',money(r.deduction)],['实收金额',money(r.paid)],['参与活动',r.activity],['支付状态',r.payStatus]];
    const amounts=section('金额明细 · EUR',pairs(moneyRows));
    const purchase=p?section('采购信息',pairs([['原商品链接',esc(p.source)+copy(p.source)],['来源供应商',esc(p.sourceVendor)],['采购链接',esc(p.url)+copy(p.url)],['采购供应商',esc(p.vendor)],['采购价',purchasePrice(p.cost)+' / 件']])):'';
    const address=a?section('收件信息 '+btn('copy','复制全部','button-text',`data-value="${esc(recipientText(r))}"`),pairs([['姓名',a.name],['联系方式',a.phone],['邮箱',a.email],['目的国',r.country],['邮编',a.zip],['省市区',a.region],['街道门牌号',a.street]])):section('配送信息',pairs([['目的国',r.country],['发货方式',r.type+' '+btn('warehouse','集运仓地址')]]));
    const timing=[['支付时间',date(r.payAt,true)],['确认时间',date(r.confirmAt,true)],['最晚发货时间',date(r.dueAt,true)],['标记发货时间',date(r.shippedAt,true)]];
    timing.push(consolidated(r)?['最晚入库时间',date(r.arrivalDue,true)]:['最晚上网时间',date(r.onlineDue,true)]);
    if(consolidated(r)&&r.stage===sent)timing.push(['入库时间',date(r.arrivalAt,true)]);
    if(r.stage===sent&&r.type!=='海外仓')timing.push(['是否揽收',r.picked?'是':r.pickup?'待揽收':'否']);
    if(r.onlineAt&&r.type==='自发货')timing.push(['上网时间',date(r.onlineAt,true)]);
    if(r.pickup)timing.push(['揽收物流商',esc(r.pickup.provider)],['揽收地址',esc(r.pickup.origin)],['到货地址',esc(r.pickup.destination)],['包裹预估重量',r.pickup.weight+' kg']);
    if(r.stage===sent)timing.push(['承运商',esc(r.carrier)],...(consolidated(r)?[['国内物流单号',esc(r.domestic)]]:[]),['国际物流单号',esc(r.international)],['国际物流状态',esc(r.logistics)]);
    const head=`<div class="detail-head">${r.id} ${copy(r.id)} ${tag(r)} ${r.stage} · ${esc(r.status)}</div>`+(r.quality?`<div class="issue">质检异常 · ${esc(r.quality)}</div>`:'');
    const product=section('商品信息',goods(r)+euCodes(r)+pairs([['商家商品编码',r.spu],['订单备注',noteBlock(r)]]));
    const sections={money:amounts,purchase,product,address,timeline:section('履约信息',pairs(timing))};
    const keys=[...new Set([focus,'product','address','timeline','money','purchase'])];
    show('drawer','订单详情',head+keys.map(k=>sections[k]||'').join(''));
    $('drawer').dataset.row=r.id;
  }
  function warehouse(){
    const cards=Object.entries(warehouses).map(([k,a])=>section(k+'发货地址',pairs([['仓库地址',a.street],['收件人',a.name],['联系电话',a.phone]])+btn('copy',icon('copy')+' 复制仓库信息','',`data-value="${esc([a.name,a.phone,a.street].join('\n'))}"`))).join('');
    show('popup','集运仓地址',cards+'<p class="muted">请按订单类型核对仓库，以上均为演示地址。</p>');
  }
  function help(){
    show('popup','发货须知',(hasWarehouse()?section('集运订单','<ol><li>按订单类型核对仓库和发货时限，请以列表所示截止时间为准。</li><li>同一子订单的商品齐备后独立打包，贴一张对应面单。</li><li>使用规范快递袋或纸箱，条码贴在平整处，避免胶带遮挡，发货前检查能否扫描。</li><li>控制包装尺寸及重量。签收后仍未入库时，可按子订单号或国内运单号查询，并及时跟进异常。</li></ol>'):'')+(shop!=='集运店铺'?section('直发订单','按订单收件信息发货，核对邮编、门牌号和联系方式，发货后填写承运商与运单号。'):'')+'<p class="muted">本页仅供演示，所有订单与时限均为模拟数据。刷新后恢复初始状态。</p>');
  }
  const menu=document.createElement('div');
  menu.className='more-list';
  menu.hidden=true;
  menu.setAttribute('role','group');
  document.body.append(menu);
  let anchor;
  function dismiss(restore=false){
    if(!anchor)return;
    menu.hidden=true;
    anchor.setAttribute('aria-expanded','false');
    if(restore)anchor.focus({preventScroll:true});
    anchor=null;
  }
  document.addEventListener('click',e=>{
    if(!menu.contains(e.target)&&!anchor?.contains(e.target))dismiss();
  },true);
  document.addEventListener('keydown',e=>{
    if(anchor&&e.key==='Escape'){e.preventDefault();dismiss(true)}
  });
  document.addEventListener('focusin',e=>{
    if(anchor&&e.target!==anchor&&!menu.contains(e.target))dismiss();
  });
  document.addEventListener('scroll',e=>{if(e.target!==menu)dismiss()},true);
  window.addEventListener('resize',()=>dismiss());
  function more(r,trigger){
    if(anchor===trigger)return dismiss(true);
    dismiss();
    anchor=trigger;
    anchor.setAttribute('aria-expanded','true');
    const choices=[];
    if(r){
      choices.push(['detail','订单详情']);
      if(window.Fulfillment.canPickup(r,stage))choices.push(['pickup','申请揽收']);
      if(open(r)&&r.status!=='待揽收'&&consolidated(r))choices.push(['stock','备货仓发货']);
      if((open(r)||r.status==='未入库')&&r.payStatus!=='已退款')choices.push(['cancel','取消订单']);
    }else{
      if(isGlobal()||isPending())choices.push(['ship','批量标记发货'],['picklist','下载拣货单']);
      if(isGlobal()||!isPending())choices.push(['edit','批量修改运单']);
      choices.push(['template',isPending()?'标记发货模板':'物流导入模板']);
      if(hasWarehouse()&&(isPending()||isGlobal()))choices.push(['rates','下载揽收价卡'],['stock','备货仓发货']);
    }
    menu.setAttribute('aria-label',r?r.id+' 更多操作':'批量操作');
    menu.innerHTML=choices.map(([act,name])=>btn(act,name,act==='cancel'?'button-delete':'button-text',r?`data-row="${r.id}"`:'')).join('');
    menu.hidden=false;
    const rect=trigger.getBoundingClientRect();
    const x=r?rect.right-menu.offsetWidth:rect.left;
    const y=rect.bottom+5+menu.offsetHeight>innerHeight-8?rect.top-5-menu.offsetHeight:rect.bottom+5;
    menu.style.left=Math.max(8,Math.min(x,document.documentElement.clientWidth-menu.offsetWidth-8))+'px';
    menu.style.top=Math.max(8,y)+'px';
    menu.firstElementChild.focus({preventScroll:true});
  }
  $('popup').addEventListener('click',e=>{
    if(e.target!==$('popup')||!$('popup').querySelector('.sku-large'))return;
    const box=e.target.getBoundingClientRect();
    if(e.clientX<box.left||e.clientX>box.right||e.clientY<box.top||e.clientY>box.bottom)e.target.close();
  });
  async function copyText(b){
    try{
      await navigator.clipboard.writeText(b.dataset.value);
      if(b.closest('dialog')){
        const old=b.innerHTML;
        b.textContent='已复制';setTimeout(()=>b.innerHTML=old,1400);
      }else toast('已复制');
    }catch{
      show('popup','请手动复制',`<label class="field">当前浏览器无法自动复制<textarea readonly rows="6">${esc(b.dataset.value)}</textarea></label>`);
      $('popup').querySelector('textarea').select();
    }
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-do]');
    if(!b)return;
    const act=b.dataset.do;
    const r=rows.find(x=>x.id===b.closest('[data-row]')?.dataset.row);
    const target=r?[r]:rows.filter(x=>selected.has(x.id));
    if(menu.contains(b))dismiss(true);
    switch(act){
      case 'copy':return void copyText(b);
      case 'close':return b.closest('dialog').close();
      case 'reset':return reset();
      case 'expand':return expand($('extra').hidden);
      case 'tab':tab=b.dataset.key;return refresh();
      case 'page':case 'prev':case 'next':
        page=act==='page'?Number(b.dataset.page):page+(act==='prev'?-1:1);
        render();window.scrollTo(0,0);return;
      case 'clear':selected.clear();render();return;
      case 'warehouse':return warehouse();
      case 'help':return help();
      case 'tracking':return tracking(r);
      case 'detail':case 'money':case 'purchase':return showDetail(r,act);
      case 'other':case 'rowmenu':case 'bulkmenu':return more(r,b);
      case 'zoom':
        return show('popup',r.name,`<div class="sku-large">${window.productArt(r.product)}<p>${esc(r.variant)} · ${esc(r.sku)}</p></div>`);
      case 'note':
        if(!r||!hasNote(r))return;
        return show('popup','订单备注',`<p class="muted">${esc(r.id)}</p>
          ${r.remarkImage?'<div class="art-preview">'+artwork(r)+'</div>':''}
          ${r.remark?'<p style="white-space:pre-wrap">'+esc(r.remark)+'</p>':''}`);
      case 'rates':
        return show('popup','揽收价卡','<p>仅供演示，示例价格不用于结算。</p><div class="actions end"><a class="button" download="揽收价卡-演示.csv" href="data:text/csv;charset=utf-8,%EF%BB%BF%E6%9C%8D%E5%8A%A1%2C%E9%A6%96%E9%87%8D(kg)%2C%E9%A6%96%E9%87%8D%E8%B4%B9%E7%94%A8(CNY)%2C%E7%BB%AD%E9%87%8D%E6%AF%8Fkg%E8%B4%B9%E7%94%A8(CNY)%2C%E8%AF%B4%E6%98%8E%0D%0A%E6%99%AE%E9%80%9A%E9%9B%86%E8%BF%90%2C1%2C6.00%2C2.00%2C%E6%A8%A1%E6%8B%9F%E6%95%B0%E6%8D%AE%E4%BB%85%E4%BE%9B%E6%BC%94%E7%A4%BA%0D%0A7%E6%97%A5%E8%BE%BE%2C1%2C8.00%2C3.00%2C%E6%A8%A1%E6%8B%9F%E6%95%B0%E6%8D%AE%E4%BB%85%E4%BE%9B%E6%BC%94%E7%A4%BA%0D%0A">下载模拟价卡 CSV</a></div>');
      default:
        if(act==='export'&&!filtered.length)return toast('当前没有可导出的订单');
        if(!target.length&&!['export','template'].includes(act))return toast('请先勾选需要操作的订单');
        return window.Fulfillment.run(act,act==='export'&&!target.length?filtered:target,{refresh,toast,warehouse:warehouses,stage,allRows:rows});
    }
  });
  document.addEventListener('change',e=>{
    const t=e.target;
    if(t.id==='shop'||t.id==='own')return loadStore();
    if(t.id==='mode')$('keyword').placeholder=['子订单号','物流单号'].includes(t.value)?'跨状态查单，支持多个单号':'请输入'+t.value;
    if(t.id==='period'){
      if(t.value==='custom'){expand(true);$('from').focus()}
      else $('from').value=$('to').value='';
    }
    if(['from','to'].includes(t.id))$('period').value=$('from').value||$('to').value?'custom':'';
    if(t.id==='sortby'){sort=t.value;page=1;render()}
    if(t.id==='size'){size=Number(t.value);page=1;render()}
    if(t.id==='check-all'||t.dataset.check){
      const ids=t.dataset.check?[t.dataset.check]:visible.map(r=>r.id);
      ids.forEach(id=>t.checked?selected.add(id):selected.delete(id));
      document.querySelectorAll('[data-check]').forEach(box=>{
        box.checked=selected.has(box.dataset.check);
        box.closest('tr').classList.toggle('checked',box.checked);
      });
      batch();
    }
  });
  $('keyword').addEventListener('paste',e=>{
    const value=e.clipboardData.getData('text');
    if($('mode').value!=='商品名称'&&/[\n\r\t]/.test(value)){
      e.preventDefault();$('keyword').setRangeText(value.trim().replace(/\s+/g,','),$('keyword').selectionStart,$('keyword').selectionEnd,'end');
    }
  });
  $('filters').addEventListener('submit',submit);
  $('brand').innerHTML=icon('box',23);
  $('shop-icon').innerHTML=icon('shop',16);
  $('search').innerHTML=icon('search')+' 查询';
  $('menus').addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(!a)return;
    if(a.hash==='#shipped'&&e.target.closest('.red')&&!e.ctrlKey&&!e.metaKey){
      e.preventDefault();
      if(location.hash!==a.hash)history.pushState(null,'',a.hash);
      navigate();tab=qc;refresh();return;
    }
    if(a.hash===location.hash)navigate();
  });
  window.addEventListener('hashchange',navigate);
  $('drawer').addEventListener('close',()=>{ $('drawer').replaceChildren();delete $('drawer').dataset.row; });
  $('popup').addEventListener('close',()=>{ if(!$('popup').open)$('popup').replaceChildren(); });
  loadStore();
  setInterval(()=>{
    document.querySelectorAll('tr[data-row] .time').forEach(cell=>{
      const r=visible.find(x=>x.id===cell.closest('tr').dataset.row);
      if(r)cell.innerHTML=timeCell(r);
    });
  },30000);
})();
