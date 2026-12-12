(() => {
  'use strict';
  const titles = {
    ship: '标记发货', edit: '修改物流信息', cancel: '取消订单', pickup: '申请揽收',
    stock: '备货仓发货', label: '下载面单', picklist: '下载拣货单', export: '导出订单', template: '下载发货模板'
  };
  const hints = {
    ship: '确认后，订单移至「已发货订单」。请使用模拟运单号。',
    edit: '确认后将覆盖下方订单原有的承运商和运单号。',
    cancel: '取消后，订单将移至「待发货订单」的「已取消」分类，支付状态将模拟变为已退款。本次演示中无法撤销。',
    pickup: '确认后，所列集运订单将变为「待揽收」。',
    stock: '确认后，备货仓将模拟出库并生成国内运单，订单移至「已发货订单」。',
    label: '生成可打印的 HTML 面单，每单一页。仅供模拟，不能用于实际寄件。',
    picklist: '拣货单包含子订单号、商品、规格、商家 SKU 编码和数量。',
    export: '生成 CSV 文件。仅直发订单包含收件信息，仅自营店铺包含采购信息。'
  };
  const isHub = row => ['普通集运', '7日达'].includes(row.type);
  const numberKey = row => isHub(row) ? 'domestic' : 'international';
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  function exclusion(action, row) {
    if (action === 'export') return '';
    if (row.status === '已取消') return '订单已取消';
    if (action === 'label') return '';
    if (row.payStatus === '已退款') return '订单已退款';
    const pending = row.stage === '待发货';
    if (action === 'cancel') return pending || row.status === '未入库' ? '' : '仅可取消待发货或未入库订单';
    if (action === 'edit') {
      return !pending && ['未入库', '待上网'].includes(row.status) ? '' : '仅可修改未入库或待上网订单';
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
      name: '商品名称', variant: '规格', qty: '数量', productId: '商品ID', mpid: 'MPID',
      spu: '商家商品编码', nspid: 'NSPID', sku: '商家SKU编码', remark: '订单备注',
      price: '商品金额 USD', coupon: '商家券优惠 USD', discount: '活动优惠 USD', subsidy: '关税补贴 USD',
      deduction: '多件关税扣除 USD', paid: '实收 USD', activity: '参与活动', payStatus: '支付状态',
      carrier: '承运商', domestic: '国内物流单号', international: '国际物流单号', logistics: '国际物流状态',
      quality: '质检异常原因'
    };
    const times = {payAt: '支付', confirmAt: '确认', dueAt: '发货截止', shippedAt: '标记发货', arrivalDue: '最晚入库', arrivalAt: '入库'};
    const headers = [...Object.values(fields), '是否揽收', ...Object.values(times).map(t => t + '时间 UTC')];
    const direct = rows.some(r => !isHub(r) && r.recipient);
    const own = rows.some(r => r.purchase);
    if (direct) headers.push('收件人', '电话', '邮箱', '邮编', '省市区', '街道门牌号');
    if (own) headers.push('原商品链接', '采购链接', '采购价 USD', '来源供应商', '采购供应商');
    csv('订单明细', headers, rows.map(r => {
      const line = [...Object.keys(fields).map(k => r[k]), r.picked ? '是' : '否',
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
      row.status = '待揽收';
      return;
    }
    if (action === 'cancel') {
      Object.assign(row, {stage: '待发货', status: '已取消', payStatus: '已退款', logistics: '已取消'});
      return;
    }
    if (action === 'stock') shipment = {carrier: '备货仓配送', code: 'DEMO' + row.id};
    row.carrier = shipment.carrier;
    row[numberKey(row)] = shipment.code;
    if (action === 'edit') return;
    const hub = isHub(row);
    Object.assign(row, {
      stage: '已发货', status: hub ? '未入库' : '待上网', shippedAt: now, picked: action === 'stock',
      logistics: hub ? '待入库' : '待上网', arrivalDue: hub ? now + (row.type === '7日达' ? 3 : 5) * 86400000 : null
    });
  }

  function orderLine(row, editing) {
    const details = `<div><strong>${escape(row.id)}</strong><small>${escape(row.type)} · ${escape(row.country)}</small></div>`;
    const info = `<div class="summary">${escape(row.name)} × ${escape(row.qty)}<small>${escape(row.variant)} · ${escape(row.status)}</small></div>`;
    const inputs = `<label class="field">承运商<input name="carrier" list="fulfill-carriers" placeholder="选择或输入" value="${escape(row.carrier)}"></label>
      <label class="field">${isHub(row) ? '国内' : '国际'}运单号<input name="code" placeholder="请输入运单号" value="${escape(row[numberKey(row)])}"></label>`;
    return `<div class="line">${details}${editing ? inputs : info}</div>`;
  }

  function run(action, rows, {refresh, toast, warehouse}) {
    if (action === 'template') return template(rows);
    if (!rows.length) return toast('请先选择订单');
    const accepted = [], rejected = [];
    for (const row of rows) {
      const reason = exclusion(action, row);
      if (reason) rejected.push(`<p>${escape(row.id)} · ${reason}</p>`);
      else accepted.push(row);
    }
    const count = accepted.length;
    const editing = count && ['ship', 'edit'].includes(action);
    const danger = action === 'cancel';
    const title = titles[action];
    const dialog = document.createElement('dialog');
    dialog.className = editing ? 'fulfill' : 'fulfill confirm-only';
    dialog.setAttribute('aria-labelledby', 'fulfill-title');
    dialog.innerHTML = `<form novalidate>
      <header class="dialog-heading"><h2 id="fulfill-title">${title}</h2><span class="badge">本地演示</span></header>
      <div class="confirm-body">
        <p>共 ${rows.length} 单，${count ? '将处理 ' + count + ' 单。' : '没有符合条件的订单。'}${count ? hints[action] : ''}</p>
        ${rejected.length ? `<details ${count ? '' : 'open'}><summary class="feedback-warning">跳过 ${rejected.length} 单，查看原因</summary>${rejected.join('')}</details>` : ''}
        ${editing ? `<datalist id="fulfill-carriers">${['顺丰速运','中通快递','圆通速递','韵达快递','DHL','UPS','FedEx','DPD'].map(c => `<option value="${c}"></option>`).join('')}</datalist>
          <details><summary>批量粘贴物流信息</summary>
          <label class="field">从表格复制子订单号、承运商、运单号三列。可保留表头，按子订单号匹配。
          <textarea rows="3" placeholder="每行一单，用制表符或逗号分隔"></textarea></label>
          <div class="bulk-tools"><button type="button" class="button button-text" name="sample">下载 CSV 模板</button>
          <small role="status"></small><button type="button" class="button" name="fill">填入下方列表</button></div></details>` : ''}
        <div>${accepted.map(r => orderLine(r, editing)).join('')}</div>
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
    $('[name=back]').onclick = () => dialog.close();
    $('form').onsubmit = event => {
      event.preventDefault();
      if (!count || !dialog.open) return;
      resetError();
      const shipments = [];
      if (editing) {
        if ($('textarea').value.trim()) {
          $('textarea').closest('details').open = true;
          return fail($('textarea'), '请先填入下方列表，或清空粘贴区');
        }
        for (const field of fields) {
          const carrier = field.carrier.value.trim();
          const code = field.code.value.trim();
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
  window.Fulfillment = {run};
})();
