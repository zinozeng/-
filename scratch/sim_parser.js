
const XLSX = require('xlsx');
const uuid = require('uuid');

const FIELD_ALIASES = {
  externalCode: ['外部编码', '外部单号', '订单号', '单号', '订单编号', 'reference', 'Reference', 'REF', 'ref', '外部订单号', '客户单号', 'Ref Code'],
  senderName: ['发件人姓名', '寄件人姓名', '发货人', '寄件人', 'sender', 'Sender', 'SENDER', 'from_name', 'FromName', '发件人', '发件方', '发货方'],
  senderPhone: ['发件人电话', '寄件人电话', '发货电话', '寄件人电话', 'sender_phone', 'SenderPhone', 'FROM_TEL', 'from_tel', 'FromTel', '发件电话', '发货人电话', 'Sender Tel'],
  senderAddress: ['发件人地址', '寄件人地址', '发货地址', '寄件人地址', 'sender_address', 'SenderAddress', 'FROM_ADDR', 'from_addr', 'FromAddr', '发件地址', '发货人地址', 'Sender Address'],
  receiverName: ['收件人姓名', '收货人姓名', '收件人', '收货人', 'receiver', 'Receiver', 'RECEIVER', 'to_name', 'ToName', '收件人', '收方', '收件方', '收货方'],
  receiverPhone: ['收件人电话', '收货人电话', '收件人电话', '收货人电话', 'receiver_phone', 'ReceiverPhone', 'TO_TEL', 'to_tel', 'ToTel', '收件电话', '收货人电话', 'Receiver Tel', '收货电话', '收货手机'],
  receiverAddress: ['收件人地址', '收货人地址', '收件人地址', '收货人地址', 'receiver_address', 'ReceiverAddress', 'TO_ADDR', 'to_addr', 'ToAddr', '收件地址', '收货人地址', 'Receiver Address', '收货地址'],
  weight: ['重量', '重量(kg)', '重量kg', 'weight', 'Weight', 'WEIGHT', 'wt', 'WT', '货重', '重量（kg）', 'Weight(kg)'],
  quantity: ['件数', '数量', '包裹数', 'quantity', 'Quantity', 'QUANTITY', 'qty', 'QTY', '件', 'NUM', 'Qty'],
  temperatureLayer: ['温层', '温度层', '储存方式', 'temperature', 'Temperature', 'TEMP', 'temp', '温层类型', '温度要求', 'Temp Zone', '温控'],
  remarks: ['备注', '备注信息', 'remarks', 'Remarks', 'REMARKS', 'note', 'Note', 'NOTE', '说明', '附言', '备注说明'],
};

function normalizeHeader(header) {
  if (!header) return null;
  const trimmed = String(header).trim().toLowerCase();
  for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
    if (aliases.some(alias => alias.toLowerCase() === trimmed)) {
      return field;
    }
  }
  return null;
}

function autoDetectMapping(headers) {
  const mapping = {};
  headers.forEach((header, index) => {
    const normalized = normalizeHeader(header);
    if (normalized) {
      mapping[normalized] = String(index);
    }
  });
  return mapping;
}

function mapRowToOrderData(row, mapping, index) {
  const getValue = (field) => {
    const colIndex = mapping[field];
    if (colIndex === undefined) return '';
    const value = row[parseInt(colIndex)];
    return value !== null && value !== undefined ? String(value).trim() : '';
  };

  const getNumber = (field) => {
    const value = getValue(field);
    const num = parseFloat(value);
    return isNaN(num) ? 0 : num;
  };

  return {
    id: uuid.v4(),
    externalCode: getValue('externalCode'),
    senderName: getValue('senderName'),
    senderPhone: getValue('senderPhone'),
    senderAddress: getValue('senderAddress'),
    receiverName: getValue('receiverName'),
    receiverPhone: getValue('receiverPhone'),
    receiverAddress: getValue('receiverAddress'),
    weight: getNumber('weight'),
    quantity: Math.floor(getNumber('quantity')),
    temperatureLayer: getValue('temperatureLayer'),
    remarks: getValue('remarks'),
    rowIndex: index + 1,
  };
}

async function simulateParser(filePath) {
  const workbook = XLSX.readFile(filePath);
  
  let bestSheetName = workbook.SheetNames[0];
  let bestHeaders = [];
  let bestRows = [];
  let bestMapping = {};
  let maxMatchCount = -1;
  let headerRowOffset = 0;

  for (const sheetName of workbook.SheetNames) {
    console.log(`Checking sheet: ${sheetName}`);
    const worksheet = workbook.Sheets[sheetName];
    const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    
    for (let rowIndex = 0; rowIndex < Math.min(10, jsonData.length); rowIndex++) {
      const currentHeaders = jsonData[rowIndex].map(h => String(h || '').trim());
      const currentMapping = autoDetectMapping(currentHeaders);
      const matchCount = Object.keys(currentMapping).length;
      console.log(`  Row ${rowIndex}: matches=${matchCount}`);

      if (matchCount > maxMatchCount) {
        maxMatchCount = matchCount;
        bestSheetName = sheetName;
        bestHeaders = currentHeaders;
        bestRows = jsonData.slice(rowIndex + 1);
        bestMapping = currentMapping;
        headerRowOffset = rowIndex + 1;
      }
    }
  }

  console.log(`Final Decision: Sheet='${bestSheetName}', MaxMatch=${maxMatchCount}`);
  
  if (maxMatchCount <= 0) {
    console.log('Falling back to first sheet...');
    // ... fallback logic ...
  }

  const parsedData = [];
  bestRows.forEach((row, i) => {
    if (row.some(cell => cell !== null && cell !== '')) {
      parsedData.push(mapRowToOrderData(row, bestMapping, i + headerRowOffset));
    }
  });

  console.log(`Total parsed rows: ${parsedData.length}`);
  if (parsedData.length > 0) {
      console.log('First row of data:', parsedData[0]);
  }
}

simulateParser('/Users/zsz/Desktop/template5-multisheet.xlsx');
