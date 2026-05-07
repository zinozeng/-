export const FIELD_ALIASES: Record<string, string[]> = {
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

export const REQUIRED_FIELDS = ['senderName', 'senderPhone', 'senderAddress', 'receiverName', 'receiverPhone', 'receiverAddress', 'weight', 'quantity', 'temperatureLayer'];

export const OPTIONAL_FIELDS = ['externalCode', 'remarks'];

export const TEMPERATURE_VALUES = ['常温', '冷藏', '冷冻'];

export function normalizeHeader(header: string): string | null {
  const trimmed = header.trim().toLowerCase();
  for (const [field, aliases] of Object.entries(FIELD_ALIASES)) {
    if (aliases.some(alias => alias.toLowerCase() === trimmed)) {
      return field;
    }
  }
  return null;
}

export function generateHeaderFingerprint(headers: string[]): string {
  const normalized = headers.map(h => h.trim().toLowerCase()).sort().join('|');
  return normalized;
}

export function createHeaderFingerprint(headers: string[]): string {
  return generateHeaderFingerprint(headers);
}
