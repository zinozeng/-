import { normalizeHeader, FIELD_ALIASES, createHeaderFingerprint } from './template';

describe('Template Mapping Tests', () => {
  describe('normalizeHeader', () => {
    it('should recognize externalCode aliases', () => {
      expect(normalizeHeader('外部编码')).toBe('externalCode');
      expect(normalizeHeader('订单号')).toBe('externalCode');
      expect(normalizeHeader('Reference')).toBe('externalCode');
      expect(normalizeHeader('REF')).toBe('externalCode');
    });

    it('should recognize senderName aliases', () => {
      expect(normalizeHeader('发件人姓名')).toBe('senderName');
      expect(normalizeHeader('寄件人姓名')).toBe('senderName');
      expect(normalizeHeader('发货人')).toBe('senderName');
      expect(normalizeHeader('Sender')).toBe('senderName');
    });

    it('should recognize receiverName aliases', () => {
      expect(normalizeHeader('收件人姓名')).toBe('receiverName');
      expect(normalizeHeader('收货人姓名')).toBe('receiverName');
      expect(normalizeHeader('收方')).toBe('receiverName');
      expect(normalizeHeader('Receiver')).toBe('receiverName');
    });

    it('should recognize phone field aliases', () => {
      expect(normalizeHeader('发件人电话')).toBe('senderPhone');
      expect(normalizeHeader('收件人电话')).toBe('receiverPhone');
    });

    it('should recognize weight and quantity', () => {
      expect(normalizeHeader('重量')).toBe('weight');
      expect(normalizeHeader('重量(kg)')).toBe('weight');
      expect(normalizeHeader('件数')).toBe('quantity');
      expect(normalizeHeader('数量')).toBe('quantity');
    });

    it('should recognize temperatureLayer', () => {
      expect(normalizeHeader('温层')).toBe('temperatureLayer');
      expect(normalizeHeader('温度层')).toBe('temperatureLayer');
      expect(normalizeHeader('TEMP')).toBe('temperatureLayer');
    });

    it('should return null for unknown headers', () => {
      expect(normalizeHeader('未知字段')).toBe(null);
      expect(normalizeHeader('')).toBe(null);
      expect(normalizeHeader(' ')).toBe(null);
    });
  });

  describe('createHeaderFingerprint', () => {
    it('should create consistent fingerprints', () => {
      const headers1 = ['发件人姓名', '收件人姓名', '重量'];
      const headers2 = ['收件人姓名', '发件人姓名', '重量'];
      const headers3 = ['发件人姓名', '收件人姓名', '重量', ' '];
      
      const fp1 = createHeaderFingerprint(headers1);
      const fp2 = createHeaderFingerprint(headers2);
      const fp3 = createHeaderFingerprint(headers3);
      
      expect(fp1).toBe(fp2);
      expect(fp1).not.toBe(fp3);
    });
  });

  describe('FIELD_ALIASES coverage', () => {
    it('should have all required fields', () => {
      const requiredFields = ['externalCode', 'senderName', 'senderPhone', 'senderAddress', 
        'receiverName', 'receiverPhone', 'receiverAddress', 'weight', 'quantity', 
        'temperatureLayer', 'remarks'];
      
      requiredFields.forEach(field => {
        expect(FIELD_ALIASES).toHaveProperty(field);
        expect(FIELD_ALIASES[field].length).toBeGreaterThan(0);
      });
    });
  });
});
