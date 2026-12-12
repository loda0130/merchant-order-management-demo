// 独立的演示数据。时限仅用于构造不同场景，不代表线上考核规则。
window.OrderData = (() => {
  const minute = 60000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const start = Date.now();
  const warehouses = {
    '普通集运': { name: '样例仓 · 普通组', phone: '000-0000-0101', street: '示例市星港区云帆路 1 号 A 仓 01 口' },
    '7日达': { name: '样例仓 · 快线组', phone: '000-0000-0102', street: '示例市星港区云帆路 1 号 B 仓 02 口' }
  };
  // 商品单价以美分保存。
  const products = [
    ['纯棉圆领休闲 T 恤', 'TS', 1890, '雾蓝', ['M', 'L', 'XL']],
    ['轻量防泼水双肩包', 'BP', 3650, '炭黑', ['16 L', '20 L', '24 L']],
    ['透气网面运动鞋', 'SN', 4299, '米白', ['EU 39', 'EU 40', 'EU 42']],
    ['不锈钢随行保温杯', 'BT', 1580, '银色', ['350 ml', '500 ml', '650 ml']],
    ['宽松落肩连帽衫', 'HD', 2890, '燕麦', ['S', 'M', 'L']],
    ['无线降噪头戴耳机', 'HP', 5690, '黑色', ['标准版', '长续航版', '折叠版']],
    ['刺绣弯檐棒球帽', 'CP', 1299, '深绿', ['均码', '小号', '大号']],
    ['城市通勤斜挎包', 'CB', 2450, '焦糖', ['迷你款', '标准款', '加宽款']]
  ];
  const destinations = [
    ['德国 DE', 'Berlin / Mitte', 'Mia', '49'],
    ['法国 FR', 'Île-de-France / Paris / 11e', 'Léo', '33'],
    ['英国 GB', 'England / London / Camden', 'Eve', '44'],
    ['意大利 IT', 'Lazio / Roma / Prati', 'Luca', '39'],
    ['荷兰 NL', 'Noord-Holland / Amsterdam / West', 'Noa', '31'],
    ['西班牙 ES', 'Madrid / Madrid / Centro', 'Alba', '34']
  ];
  const shops = ['集运店铺', '自发货店铺', '海外仓店铺'];

  function orderType(shop, index) {
    if (shop === '海外仓店铺') return '海外仓';
    if (shop === '自发货店铺') {
      if (index === 20 || index === 28) return '普通集运';
      if (index === 22 || index === 33) return '7日达';
      return '自发货';
    }
    return [1, 15, 33, 48].includes(index) ? '7日达' : '普通集运';
  }

  function fulfillment(index, type) {
    const consolidated = Object.hasOwn(warehouses, type);
    const lead = (type === '7日达' ? 24 : 48) * hour;
    if (index < 28) {
      let status = index >= 24 ? '已取消' : '未发货';
      if (consolidated && [20, 21].includes(index)) status = '待揽收';
      if (consolidated && [19, 22, 23].includes(index)) status = '揽收失败';
      const minutesLeft = [48, 96, 145, 218, 325, 424][index] ??
        (index === 18 ? -65 : index === 19 ? -189 : 29 + index * 75);
      const dueAt = start + Math.min(minutesLeft * minute, lead - 3 * hour);
      return {
        stage: '待发货', status, dueAt, confirmAt: dueAt - lead,
        shippedAt: null, arrivalAt: null, arrivalDue: null, quality: '',
        picked: false, logistics: status === '已取消' ? '已取消' : '待发货'
      };
    }

    const n = index - 28;
    const quality = consolidated && ({ 5: '商品与订单规格不符', 9: '外包装破损', 17: '实收件数不足' }[n] || '');
    const transit = n < 4 ? null : n % 7 === 0 ? 8 : n % 6 === 0 ? 6.5 : 1 + n % 3;
    const age = n < 4 ? (5 + n * 17) * hour : ((consolidated ? transit : 0) + 1 + n / 3) * day;
    const shippedAt = start - Math.round(age);
    const confirmAt = shippedAt - (3 + n % 12) * hour;
    const arrivalAt = consolidated && transit ? shippedAt + transit * day : null;
    const logistics = quality ? '质检异常' : consolidated && !arrivalAt ? '待入库' :
      n < 4 ? '待上网' : n < 19 ? '运输中' : '已签收';
    const status = !consolidated ? logistics : !arrivalAt ? '未入库' :
      transit > 7 ? '>7天入库' : transit >= 6 ? '6-7天入库' : '准时入库';
    return {
      stage: '已发货', status, confirmAt, dueAt: confirmAt + lead, shippedAt, arrivalAt,
      arrivalDue: consolidated ? shippedAt + (type === '7日达' ? 3 : 5) * day : null,
      picked: n > 0, quality: quality || '', logistics
    };
  }

  function create(shop, own) {
    const shopIndex = shops.indexOf(shop);
    if (shopIndex < 0) throw new RangeError('未识别的店铺类型');
    return Array.from({ length: 56 }, (_, i) => {
      const type = orderType(shop, i);
      const delivery = fulfillment(i, type);
      const direct = !Object.hasOwn(warehouses, type);
      const product = i % products.length;
      const [name, code, cents, color, variants] = products[product];
      const v = Math.floor(i / products.length) % variants.length;
      const [country, region, first, prefix] = destinations[i % destinations.length];
      const seq = String(710001 + shopIndex * 10000 + (own ? 1000 : 0) + i * 13);
      const productId = String(87041000 + product);
      const spu = code + '-' + productId.slice(-4);
      const qty = [1, 2, 1, 1, 3, 1, 2][i % 7];
      const total = cents * qty;
      const coupon = i % 4 === 1 ? 150 : 0;
      const discount = i % 5 === 2 ? Math.round(total * 0.1) : 0;
      const subsidy = i % 3 === 1 ? 65 : 0;
      const deduction = (qty - 1) * 55;
      const shipped = delivery.stage === '已发货';
      const order = {
        ...delivery, id: 'G83030566' + seq + String(8100 + i * 19), type, country,
        product, productId, name, variant: color + ' / ' + variants[v], qty, spu, sku: spu + '-0' + (v + 1),
        mpid: 'M' + (30216840 + product), nspid: 'NS' + (71002650 + product),
        price: total / 100, coupon: coupon / 100, discount: discount / 100,
        subsidy: subsidy / 100, deduction: deduction / 100,
        paid: (total - coupon - discount + subsidy - deduction) / 100,
        activity: discount ? '限时特惠' : '',
        remark: i % 5 === 1 ? '请核对件数' : i % 7 === 4 ? '加固包装' : '',
        payAt: delivery.confirmAt - (2 + i % 11) * minute,
        payStatus: delivery.status === '已取消' || i === 51 ? '已退款' : '已支付',
        domestic: shipped && !direct ? 'CNDEMO' + seq : '',
        international: shipped && (direct || (delivery.arrivalAt && !delivery.quality)) ? 'INTDEMO' + seq : '',
        carrier: !shipped ? '' : direct ? '示例国际速递' : '示例国内快递'
      };
      if (direct) {
        order.recipient = {
          name: first + ' Demo', phone: '+' + prefix + ' 000 000 ' + seq.slice(-4),
          email: 'parcel-' + seq + '@example.invalid', zip: '00' + seq.slice(-3),
          region, street: (i + 1) + ' Example Lane, Apt ' + (101 + i)
        };
      }
      if (own) {
        const source = 'https://example.invalid/goods/' + productId;
        const replacement = i % 11 === 2;
        const sourceVendor = ['远帆样品店', '晨岛样品店', '林溪样品店'][product % 3];
        order.purchase = {
          source, sourceVendor, vendor: replacement ? '候补样品店' : sourceVendor,
          url: replacement ? 'https://example.invalid/replacement/' + productId : source,
          cost: Math.round(cents * (replacement ? 0.62 : 0.55)) / 100
        };
      }
      return order;
    });
  }

  return { create, warehouses, products };
})();
