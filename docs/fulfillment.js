(() => {
  'use strict';
  const titles = {
    ship: '标记发货', edit: '修改物流信息', cancel: '取消订单', pickup: '申请揽收',
    stock: '备货仓发货', label: '下载面单', picklist: '下载拣货单', export: '导出订单', template: '下载发货模板'
  };
  const hints = {
    ship: '确认后，订单移至「已发货订单」。请使用模拟运单号。',
    edit: '确认后将覆盖下方订单原有的承运商和运单号。',
    cancel: '取消后，待发货订单归入「已取消」，已发货订单归入「运输前取消」，支付状态将模拟变为已退款。本次演示中无法撤销。',
    pickup: '请核对上门揽收地址和系统分配的到货地址。',
    stock: '确认后，备货仓将模拟出库并生成国内运单，订单移至「已发货订单」。',
    label: '生成可打印的 HTML 面单，每单一页。仅供模拟，不能用于实际寄件。',
    picklist: '拣货单包含子订单号、商品、规格、商家 SKU 编码和数量。',
    export: '生成 CSV 文件。仅直发订单包含收件信息，仅自营店铺包含采购信息。'
  };
  const isHub = row => ['普通集运', '7日达'].includes(row.type);
  const numberKey = row => isHub(row) ? 'domestic' : 'international';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function exclusion(action, row, stage) {
    if (action === 'export') return '';
    if (['已取消','运输前取消'].includes(row.status)) return '订单已取消';
    if (action === 'label') return row.type === '自发货' ? '自发货不支持下载面单' : '';
    if (row.payStatus === '已退款') return '订单已退款';
    const pending = row.stage === '待发货';
    if (action === 'pickup') {
      if (row.type === '海外仓') return '海外仓不支持揽收';
      if (row.picked || row.pickup || row.status === '待揽收') return '已揽收或已提交申请';
      if (isHub(row)) {
        if (!pending || stage !== '待发货') return '集运订单仅支持在待发货页申请';
        return ['未发货', '揽收失败'].includes(row.status) ? '' : '当前状态不可申请';
      }
      if (pending || stage !== '已发货') return '自发货订单请先标记发货，再到已发货页申请';
      if (row.status !== '未上网') return '订单已上网';
      return row.carrier ? '' : '请先补充承运商';
    }
    if (action === 'cancel') return pending || row.status === '未入库' ? '' : '仅可取消待发货或未入库订单';
    if (action === 'edit') {
      return !pending && ['未入库', '未上网', '待上网'].includes(row.status) ? '' : '仅可修改未入库或未上网订单';
    }
    if (!pending) return '订单已发货';
    if (action === 'picklist') return '';
    if (!['未发货', '揽收失败'].includes(row.status)) return '已申请揽收';
    if (action !== 'ship' && !isHub(row)) return '仅适用于集运订单';
    return '';
  }

  function download(name, text, mime = 'text/csv') {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF', text], {type: mime + ';charset=utf-8'}));
    link.download = name;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  function csvCell(value) {
    let v = String(value ?? '');
    if (typeof value === 'string' && /^\s*[=+\-@＝＋－＠]/.test(v)) v = "'" + v;
    return '"' + v.replaceAll('"', '""') + '"';
  }
  function csv(name, headers, rows) {
    download(name + '.csv', [headers, ...rows].map(line => line.map(csvCell).join(',')).join('\r\n'));
  }
  function template(rows) {
    csv('物流填写模板', ['子订单号', '承运商', '运单号'], rows.map(r => [r.id, r.carrier, r[numberKey(r)]]));
  }
  function exportRows(rows) {
    const fields = {
      id: '子订单号', stage: '订单阶段', status: '状态', type: '履约类型', country: '目的国',
      name: '商品名称', variant: '规格', qty: '数量', productId: '商品ID', mpid: 'M-PID',
      spu: '商家商品编码', nspid: 'NS-PID', sku: '商家SKU编码', remark: '订单备注',
      price: '商品金额 EUR', coupon: '商家券优惠 EUR', discount: '活动优惠 EUR', subsidy: '关税补贴 EUR',
      deduction: '多件关税扣除 EUR', affiliate: '联盟推广 EUR', paid: '实收 EUR', activity: '参与活动', payStatus: '支付状态',
      carrier: '承运商', domestic: '国内物流单号', international: '国际物流单号', logistics: '国际物流状态',
      quality: '质检异常原因'
    };
    const times = {payAt: '支付', confirmAt: '确认', dueAt: '发货截止', shippedAt: '标记发货', arrivalDue: '最晚入库', onlineDue: '最晚上网', arrivalAt: '入库', onlineAt: '上网'};
    if (!rows.some(isHub)) delete fields.domestic;
    if (!rows.some(r=>r.mpid)) { delete fields.mpid; delete fields.nspid; }
    if (rows.some(r=>r.remarkImage)) fields.remarkImage = 'POD图案编号';
    const headers = [...Object.values(fields), '是否揽收', ...Object.values(times).map(t => t + '时间 UTC')];
    const direct = rows.some(r => !isHub(r) && r.recipient);
    const own = rows.some(r => r.purchase);
    if (direct) headers.push('收件人', '电话', '邮箱', '邮编', '省市区', '街道门牌号');
    if (own) headers.push('原商品链接', '采购链接', '采购价 USD', '来源供应商', '采购供应商');
    csv('订单明细', headers, rows.map(r => {
      const line = [...Object.keys(fields).map(k => k==='domestic' && !isHub(r) ? '' : r[k]), r.picked ? '是' : '否',
        ...Object.keys(times).map(k => r[k] ? new Date(r[k]).toISOString().slice(0, 19).replace('T', ' ') : '')];
      if (direct) {
        const to = isHub(r) ? {} : r.recipient || {};
        line.push(to.name, to.phone, to.email, to.zip, to.region, to.street);
      }
      if (own) {
        const p = r.purchase || {};
        line.push(p.source, p.url, p.cost, p.sourceVendor, p.vendor);
      }
      return line;
    }));
  }

  function labels(rows, warehouse) {
    const pages = rows.map(r => {
      const hub = isHub(r);
      const to = hub ? warehouse[r.type] : r.recipient;
      const address = [hub ? '' : r.country, to.zip, to.region, to.street].filter(Boolean).join(' ');
      return `<article><header>演示面单 · 不可寄递</header><h2>${escape(r.type)} / ${escape(r.country)}</h2>
        <p>${hub ? '集运仓' : '收件人'}　${escape(to.name)}　${escape(to.phone)}</p>
        <p>${escape(address)}</p><p>${escape(to.email)}</p><hr>
        <p>子订单号　${escape(r.id)}</p><p>${escape(r.carrier)}　${escape(r[numberKey(r)])}</p>
        <p>${escape(r.sku)}　× ${escape(r.qty)}</p></article>`;
    });
    download('演示面单.html', `<!doctype html><meta charset="utf-8"><title>演示面单</title>
      <style>body{font:15px/1.5 sans-serif}article{max-width:92mm;padding:4mm;margin:auto;border:1px solid;overflow-wrap:anywhere}
      header{color:#b00}article+article{break-before:page;margin-top:8mm}</style>${pages.join('')}`, 'text/html');
  }

  function parsePaste(text, validIds) {
    const values = new Map();
    const lines = text.trim().split(/\r?\n/);
    for (const [index, line] of lines.entries()) {
      if (!line.trim()) continue;
      const cols = line.split(line.includes('\t') ? '\t' : /[,，]/).map(s => s.trim().replace(/^"(.*)"$/, '$1'));
      const [id, carrier, code] = cols;
      if (!index && id === '子订单号') continue;
      const prefix = '第 ' + (index + 1) + ' 行';
      if (cols.length !== 3 || !carrier || !code) throw Error(prefix + '请填写子订单号、承运商和运单号');
      if (!validIds.has(id)) throw Error(prefix + '子订单号不在本次处理范围');
      if (values.has(id)) throw Error(prefix + '子订单号重复');
      values.set(id, {carrier, code});
    }
    if (!values.size) throw Error('请先粘贴物流数据');
    return values;
  }

  function apply(action, row, shipment, now) {
    if (action === 'pickup') {
      row.pickup = shipment;
      if (isHub(row)) row.status = '待揽收';
      return;
    }
    if (action === 'cancel') {
      const status = row.stage === '已发货' ? '运输前取消' : '已取消';
      Object.assign(row, {pickup: null, status, payStatus: '已退款', logistics: status});
      return;
    }
    if (action === 'stock') shipment = {carrier: '备货仓配送', code: 'DEMO' + row.id};
    row.carrier = shipment.carrier;
    row[numberKey(row)] = shipment.code;
    if (action === 'edit') return;
    const hub = isHub(row);
    const status = hub ? '未入库' : row.type === '海外仓' ? '待上网' : '未上网';
    Object.assign(row, {
      stage: '已发货', status, shippedAt: now, picked: action === 'stock',
      logistics: status
    });
  }

  function orderLine(row, editing) {
    const details = `<div><strong>${escape(row.id)}</strong><small>${escape(row.type)} · ${escape(row.country)}</small></div>`;
    const info = `<div class="summary">${escape(row.name)} × ${escape(row.qty)}<small>${escape(row.variant)} · ${escape(row.status)}</small></div>`;
    const inputs = `<label class="field">承运商<input name="carrier" ${row.pickup?'readonly':''} list="fulfill-carriers" placeholder="选择或输入" value="${escape(row.carrier)}"></label>
      <label class="field">${isHub(row) ? '国内' : '国际'}运单号<input name="code" placeholder="请输入运单号" value="${escape(row[numberKey(row)])}"></label>`;
    return `<div class="line">${details}${editing ? inputs : info}</div>`;
  }

  function pickupForm(rows, warehouse, added) {
    const groups = new Map();
    for (const row of rows) {
      const hub = warehouse[row.type];
      const destination = hub ? hub.street + ' · ' + hub.name + ' · ' + hub.phone :
        `示例市星港区物流大道 6 号 · ${row.carrier} 专属收货站`;
      if (!groups.has(destination)) groups.set(destination, []);
      groups.get(destination).push(row);
    }
    const html = [...groups].map(([destination, items], i) => `<section class="pickup-package">
        <strong>包裹 ${i+1} · ${escape(isHub(items[0])?items[0].type:items[0].carrier)} · ${items.length} 单</strong>
        <p>到货地址　${escape(destination)}</p>
        <div class="bulk-tools"><label class="field">预估重量（kg）<input type="number" name="weight" min="0.01" max="20" step="0.01" placeholder="请输入" required></label>
        <span>预估费用（元） <output>—</output></span></div>
        <div>${items.map(r=>added.has(r)?`<div class="added-order">${orderLine(r,false)}<button type="button" class="button button-text" data-remove="${escape(r.id)}">移除</button></div>`:orderLine(r,false)).join('')}</div></section>`).join('');
    return {html, groups:[...groups]};
  }

  function run(action, rows, {refresh, toast, warehouse, stage, allRows = rows}) {
    if (action === 'template') return template(rows);
    if (!rows.length) return toast('请先选择订单');
    const accepted = [], rejected = [];
    for (const row of rows) {
      const reason = exclusion(action, row, stage);
      if (reason) rejected.push(`<p>${escape(row.id)} · ${reason}</p>`);
      else accepted.push(row);
    }
    let count = accepted.length;
    const editing = count && ['ship', 'edit'].includes(action);
    const added = new Set();
    let pickup = count && action === 'pickup' ? pickupForm(accepted,warehouse,added) : null;
    const danger = action === 'cancel';
    const title = titles[action];
    const dialog = document.createElement('dialog');
    dialog.className = editing || pickup ? 'fulfill' : 'fulfill confirm-only';
    dialog.setAttribute('aria-labelledby', 'fulfill-title');
    dialog.innerHTML = `<form novalidate>
      <header class="dialog-heading"><h2 id="fulfill-title">${title}</h2><span class="badge">本地演示</span></header>
      <div class="confirm-body">
        <p class="selection-summary">共 ${rows.length} 单，${count ? '将处理 ' + count + ' 单。' : '没有符合条件的订单。'}${count ? hints[action] : ''}</p>
        ${rejected.length ? `<details ${count ? '' : 'open'}><summary class="feedback-warning">跳过 ${rejected.length} 单，查看原因</summary>${rejected.join('')}</details>` : ''}
        ${editing ? `<datalist id="fulfill-carriers">${['顺丰速运','中通快递','圆通速递','韵达快递','DHL','UPS','FedEx','DPD'].map(c => `<option value="${c}"></option>`).join('')}</datalist>
          <details><summary>批量粘贴物流信息</summary>
          <label class="field">从表格复制子订单号、承运商、运单号三列。可保留表头，按子订单号匹配。
          <textarea rows="3" placeholder="每行一单，用制表符或逗号分隔"></textarea></label>
          <div class="bulk-tools"><button type="button" class="button button-text" name="sample">下载 CSV 模板</button>
          <small role="status"></small><button type="button" class="button" name="fill">填入下方列表</button></div></details>` : ''}
        ${pickup ? `<label class="field">揽收物流商<select name="provider"><option>京东快递</option><option>圆通快递</option></select></label>
        <label class="field">上门揽收地址<select name="origin">
      <option>示例市云帆路 88 号 · 一号库 · 陈示例 · 000-0000-0111</option>
      <option>示例市云帆路 99 号 · 二号库 · 林示例 · 000-0000-0222</option>
      </select></label>
      <small>${isHub(accepted[0])?'按集运仓分包':'按标记发货时填写的承运商分包，自动匹配到货地址'}。每包最多 20 kg，费用为模拟估算。</small>
        <div class="pickup-add">
          <label class="field">手动添加订单<input name="extraOrders" list="pickup-options" autocomplete="off" placeholder="输入或粘贴子订单号，多个用空格或逗号分隔"></label>
          <datalist id="pickup-options"></datalist>
          <button type="button" name="addOrder" class="button">添加订单</button>
        </div><small role="status" class="pickup-feedback"></small>
        <div class="pickup-parcels">${pickup.html}</div>` : `<div>${accepted.map(r => orderLine(r, editing)).join('')}</div>`}
      </div>
      <footer class="dialog-actions"><p role="alert" class="feedback-error"></p>
        <button type="button" name="back" class="button" autofocus>${!count ? '关闭' : danger ? '保留订单' : '取消'}</button>
        ${count ? `<button type="submit" class="button ${danger ? 'button-danger' : 'button-primary'}">${danger ? '确认取消订单' : action === 'ship' ? '确认发货' : action === 'edit' ? '保存修改' : title}（${count}）</button>` : ''}
      </footer></form>`;

    const $ = sel => dialog.querySelector(sel);
    const alert = $('[role=alert]');
    const fields = [...dialog.querySelectorAll('.line')].map(line => ({
      carrier: line.querySelector('[name=carrier]'), code: line.querySelector('[name=code]')
    }));
    const resetError = () => {
      alert.textContent = '';
      dialog.querySelectorAll('[aria-invalid]').forEach(input => input.removeAttribute('aria-invalid'));
    };
    function fail(field, message) {
      field.setAttribute('aria-invalid', 'true');
      field.focus();
      alert.textContent = message;
    }
    if (editing) {
      const paste = $('textarea');
      $('[name=sample]').onclick = () => template(accepted);
      $('[name=fill]').onclick = () => {
        resetError();
        try {
          const values = parsePaste(paste.value, new Set(accepted.map(r => r.id)));
          accepted.forEach(({id}, i) => {
            if (!values.has(id)) return;
            fields[i].carrier.value = values.get(id).carrier;
            fields[i].code.value = values.get(id).code;
          });
          paste.value = '';
          $('[role=status]').textContent = '已填入 ' + values.size + ' 单，请核对';
        } catch (e) {
          fail(paste, e.message);
        }
      };
      paste.oninput = () => { $('[role=status]').textContent = ''; };
    }
    let weights = [];
    if (pickup) {
      const extra = $('[name=extraOrders]');
      const feedback = $('.pickup-feedback');
      const parcels = $('.pickup-parcels');
      const byId = new Map(allRows.map(r=>[r.id,r]));
      function updatePackages() {
        const previous = new Map(weights.map((input,i)=>[pickup.groups[i][0],input.value]));
        pickup = pickupForm(accepted,warehouse,added);
        parcels.innerHTML = pickup.html;
        weights = [...parcels.querySelectorAll('[name=weight]')];
        weights.forEach((input,i) => {
          const [destination,items] = pickup.groups[i];
          const express = items[0].type === '7日达';
          input.oninput = () => {
            resetError();
            input.closest('.bulk-tools').querySelector('output').textContent = input.validity.valid ?
              ((express?8:6)+(Math.ceil(input.valueAsNumber)-1)*(express?3:2)).toFixed(2) : '—';
          };
          input.value = previous.get(destination) || '';
          input.oninput();
        });
        count = accepted.length;
        $('.selection-summary').textContent = `已选 ${rows.length} 单，手动添加 ${added.size} 单，本次申请 ${count} 单。` + hints.pickup;
        $('[type=submit]').textContent = `申请揽收（${count}）`;
        $('#pickup-options').innerHTML = allRows.filter(r=>!accepted.includes(r)&&!exclusion('pickup',r,stage))
          .map(r=>`<option value="${escape(r.id)}">${escape(r.name)} · ${escape(r.type)}</option>`).join('');
      }
      updatePackages();
      function addOrders() {
        const ids = extra.value.toUpperCase().split(/[\s,，;；、]+/).filter(Boolean);
        if (!ids.length) return fail(extra,'请输入子订单号');
        const errors = [];
        const before = added.size;
        for (const id of ids) {
          const row = byId.get(id);
          const reason = !row ? '本店未找到订单' : accepted.includes(row) ? '已在申请列表' : exclusion('pickup',row,stage);
          if (reason) errors.push(id+' · '+reason);
          else { accepted.push(row); added.add(row); }
        }
        updatePackages();
        feedback.textContent = `已添加 ${added.size-before} 单` + (errors.length?'，跳过 '+errors.join('；'):'') + '。请核对包裹重量。';
        extra.value = '';
        extra.focus();
      }
      $('[name=addOrder]').onclick = addOrders;
      extra.onkeydown = event => {
        if (event.key==='Enter'&&!event.isComposing) {event.preventDefault();addOrders();}
      };
      parcels.onclick = event => {
        const button = event.target.closest('[data-remove]');
        if (!button) return;
        const row = byId.get(button.dataset.remove);
        if (!added.delete(row)) return;
        accepted.splice(accepted.indexOf(row),1);
        updatePackages();
        feedback.textContent = '已移除 '+row.id+'，请核对包裹重量。';
      };
    }
    $('[name=back]').onclick = () => dialog.close();
    $('form').onsubmit = event => {
      event.preventDefault();
      if (!count || !dialog.open) return;
      resetError();
      const shipments = [];
      if (pickup) {
        const extra = $('[name=extraOrders]');
        if (extra.value.trim()) return fail(extra,'请先添加订单或清空子订单号');
        const packages = new Map();
        for (const [i, [destination, items]] of pickup.groups.entries()) {
          const input = weights[i];
          if (!input.validity.valid) return fail(input,'请输入 0.01 至 20 kg 的重量，最多两位小数');
          const parcel = {provider:$('[name=provider]').value, origin:$('[name=origin]').value, destination, weight:input.valueAsNumber};
          items.forEach(row=>packages.set(row, parcel));
        }
        accepted.forEach(row=>shipments.push(packages.get(row)));
      }
      if (editing) {
        if ($('textarea').value.trim()) {
          $('textarea').closest('details').open = true;
          return fail($('textarea'), '请先填入下方列表，或清空粘贴区');
        }
        for (const field of fields) {
          const carrier = field.carrier.value.trim();
          const code = field.code.value.trim();
          if (accepted[i].pickup && carrier !== accepted[i].carrier)
            return fail(field.carrier,'已申请揽收，只可修改运单号');
          if (!carrier || carrier.length > 40 || !/^[\p{L}\d][\p{L}\d .&()（）-]*$/u.test(carrier))
            return fail(field.carrier, '请输入承运商名称，最长 40 个字符');
          if (!/^[\da-z][\da-z-]{3,49}$/i.test(code))
            return fail(field.code, '运单号需为 4–50 位字母、数字或连字符');
          shipments.push({carrier, code});
        }
      }
      if (action === 'export') exportRows(accepted);
      else if (action === 'label') labels(accepted, warehouse);
      else if (action === 'picklist') csv('拣货单', ['子订单号','商品名称','规格','商家SKU编码','数量'],
        accepted.map(r => [r.id, r.name, r.variant, r.sku, r.qty]));
      else {
        const now = Date.now();
        accepted.forEach((r, i) => apply(action, r, shipments[i], now));
        dialog.close();
        refresh();
        return toast(`${count} 单已${action === 'edit' ? '更新物流信息' : title}`);
      }
      dialog.close();
      toast(`已生成 ${count} 单的下载文件`);
    };
    dialog.onclose = () => dialog.remove();
    document.body.append(dialog);
    dialog.showModal();
    if (editing) fields[0].carrier.focus({preventScroll:true});
  }
  window.Fulfillment = {
    run,
    canPickup: (row,stage) => !exclusion('pickup',row,stage),
    canLabel: row => !exclusion('label',row)
  };
})();
