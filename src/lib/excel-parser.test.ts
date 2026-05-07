import { validateOrderData, autoDetectMapping } from './excel-parser';
import { OrderData } from '../types';
import { normalizeHeader } from './template';

describe('Excel Parser & Validation Tests', () => {
  const createValidOrder = (overrides: Partial<OrderData> = {}): OrderData => ({
    id: 'test-id',
    externalCode: '',
    senderName: '张三',
    senderPhone: '13800138000',
    senderAddress: '北京市朝阳区',
    receiverName: '李四',
    receiverPhone: '13900139000',
    receiverAddress: '上海市浦东新区',
    weight: 5.5,
    quantity: 2,
    temperatureLayer: '常温',
    remarks: '',
    rowIndex: 1,
    ...overrides,
  });

  describe('normalizeHeader', () => {
    it('should be case-insensitive', () => {
      expect(normalizeHeader('RECEIVER')).toBe('receiverName');
      expect(normalizeHeader('receiver')).toBe('receiverName');
    });

    it('should handle whitespace', () => {
      expect(normalizeHeader('  收件人  ')).toBe('receiverName');
    });

    it('should return null for unknown headers', () => {
      expect(normalizeHeader('未知字段')).toBeNull();
    });
  });

  describe('autoDetectMapping', () => {
    it('should detect mapping regardless of order', () => {
      const headers = ['件数', '重量', '收件人', '发件人姓名', '发件人电话', '发件人地址', '收件人电话', '收件人地址', '温层'];
      const mapping = autoDetectMapping(headers);
      expect(mapping.quantity).toBe('0');
      expect(mapping.weight).toBe('1');
      expect(mapping.receiverName).toBe('2');
    });

    it('should handle English headers', () => {
      const headers = ['Sender', 'Receiver', 'Weight', 'Quantity', 'Temperature'];
      const mapping = autoDetectMapping(headers);
      expect(mapping.senderName).toBe('0');
      expect(mapping.receiverName).toBe('1');
      expect(mapping.weight).toBe('2');
    });
  });

  describe('Required Field Validation', () => {
    it('should detect missing senderName', () => {
      const orders = [createValidOrder({ senderName: '' })];
      const errors = validateOrderData(orders);
      expect(errors).toContainEqual({ row: 1, field: '发件人姓名', message: '发件人姓名为必填项' });
    });

    it('should detect missing weight (zero)', () => {
      const orders = [createValidOrder({ weight: 0 })];
      const errors = validateOrderData(orders);
      expect(errors).toContainEqual({ row: 1, field: '重量', message: '重量必须为正数' });
    });

    it('should detect invalid temperatureLayer', () => {
      const orders = [createValidOrder({ temperatureLayer: 'invalid' as any })];
      const errors = validateOrderData(orders);
      expect(errors).toContainEqual({ row: 1, field: '温层', message: '温层必须为常温/冷藏/冷冻之一' });
    });
  });

  describe('Phone Format Validation', () => {
    it('should reject invalid phone numbers', () => {
      const orders = [
        createValidOrder({ senderPhone: '1234567890', rowIndex: 1 }),    // 10 digits
        createValidOrder({ senderPhone: 'abc12345678', rowIndex: 2 }),   // non-numeric
      ];
      const errors = validateOrderData(orders);
      expect(errors.some(e => e.row === 1 && e.field === '发件人电话')).toBe(true);
      expect(errors.some(e => e.row === 2 && e.field === '发件人电话')).toBe(true);
    });
  });

  describe('Duplicate Detection', () => {
    it('should detect duplicate external codes within batch', () => {
      const orders = [
        createValidOrder({ externalCode: 'ABC123', rowIndex: 1 }),
        createValidOrder({ externalCode: 'ABC123', rowIndex: 2 }),
      ];
      const errors = validateOrderData(orders);
      const duplicateErrors = errors.filter(e => e.field === '外部编码' && e.message.includes('重复'));
      expect(duplicateErrors.length).toBe(2);
      expect(duplicateErrors[0].message).toContain('1,2');
    });

    it('should detect duplicate with existing codes', () => {
      const orders = [createValidOrder({ externalCode: 'EXISTING', rowIndex: 1 })];
      const errors = validateOrderData(orders, ['EXISTING']);
      expect(errors).toContainEqual({ row: 1, field: '外部编码', message: '与已导入数据重复' });
    });
  });

  describe('Comprehensive Validation', () => {
    it('should show all errors at once', () => {
      const orders = [createValidOrder({
        senderName: '',
        senderPhone: 'invalid',
        weight: -1,
        temperatureLayer: 'wrong' as any,
        rowIndex: 1,
      })];
      const errors = validateOrderData(orders);
      expect(errors.length).toBe(4);
      const fields = errors.map(e => e.field);
      expect(fields).toContain('发件人姓名');
      expect(fields).toContain('发件人电话');
      expect(fields).toContain('重量');
      expect(fields).toContain('温层');
    });
  });

  describe('Optional Fields', () => {
    it('should accept missing optional fields', () => {
      const orders = [createValidOrder({ externalCode: '', remarks: '' })];
      const errors = validateOrderData(orders);
      const optionalErrors = errors.filter(e => ['外部编码', '备注'].includes(e.field));
      expect(optionalErrors.length).toBe(0);
    });
  });
});
