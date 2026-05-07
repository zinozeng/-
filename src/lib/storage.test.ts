import { saveTemplateMapping, getTemplateMappings, findMatchingMapping, saveOrders, getOrders, getExistingExternalCodes } from './storage';

const clearStorage = () => {
  const store: any = {};
  Object.keys(store).forEach(key => delete store[key]);
  (window.localStorage.clear as jest.Mock)();
};

describe('Storage Tests', () => {
  describe('Template Mapping Storage', () => {
    it('should save and retrieve template mappings', () => {
      clearStorage();
      const fingerprint = 'header1|header2|header3';
      const mapping = { senderName: '0', receiverName: '1', weight: '2' };

      saveTemplateMapping(fingerprint, mapping);
      const mappings = getTemplateMappings();

      expect(mappings.length).toBe(1);
      expect(mappings[0].fingerprint).toBe(fingerprint);
      expect(mappings[0].mapping).toEqual(mapping);
    });

    it('should update existing mapping', () => {
      clearStorage();
      const fingerprint = 'header1|header2';
      const mapping1 = { senderName: '0' };
      const mapping2 = { senderName: '1', receiverName: '0' };

      saveTemplateMapping(fingerprint, mapping1);
      saveTemplateMapping(fingerprint, mapping2);
      const mappings = getTemplateMappings();

      expect(mappings.length).toBe(1);
      expect(mappings[0].mapping).toEqual(mapping2);
    });

    it('should find matching mapping', () => {
      clearStorage();
      const fingerprint = '发件人姓名|收件人姓名|重量';
      const mapping = { senderName: '0', receiverName: '1', weight: '2' };

      saveTemplateMapping(fingerprint, mapping);
      const headers = ['发件人姓名', '收件人姓名', '重量'];
      const found = findMatchingMapping(headers);

      expect(found).not.toBeNull();
      expect(found?.mapping).toEqual(mapping);
    });

    it('should return null for no matching mapping', () => {
      clearStorage();
      const headers = ['未知字段1', '未知字段2'];
      const found = findMatchingMapping(headers);
      expect(found).toBeNull();
    });
  });

  describe('Order Storage', () => {
    it('should save and retrieve orders', async () => {
      clearStorage();
      const orders = [
        {
          id: '1',
          externalCode: 'ABC123',
          senderName: '张三',
          senderPhone: '13800138000',
          senderAddress: '北京',
          receiverName: '李四',
          receiverPhone: '13900139000',
          receiverAddress: '上海',
          weight: 5,
          quantity: 2,
          temperatureLayer: '常温' as const,
          remarks: '',
          rowIndex: 1,
        },
      ];

      (global.fetch as jest.Mock).mockImplementationOnce(() =>
        Promise.resolve({
          json: () => Promise.resolve({ success: true, successCount: 1, failCount: 0 }),
        })
      );
      await saveOrders(orders);

      (global.fetch as jest.Mock).mockImplementationOnce(() =>
        Promise.resolve({
          json: () => Promise.resolve(orders),
        })
      );
      const retrieved = await getOrders();

      expect(retrieved.length).toBe(1);
      expect(retrieved[0].externalCode).toBe('ABC123');
      expect(retrieved[0].senderName).toBe('张三');
    });

    it('should append orders to existing storage', async () => {
      clearStorage();
      const orders1 = [{
        id: '1',
        externalCode: 'ABC123',
        senderName: '张三',
        senderPhone: '13800138000',
        senderAddress: '北京',
        receiverName: '李四',
        receiverPhone: '13900139000',
        receiverAddress: '上海',
        weight: 5,
        quantity: 2,
        temperatureLayer: '常温' as const,
        remarks: '',
        rowIndex: 1,
      }];
      const orders2 = [{
        id: '2',
        externalCode: 'DEF456',
        senderName: '王五',
        senderPhone: '13700137000',
        senderAddress: '广州',
        receiverName: '赵六',
        receiverPhone: '13600136000',
        receiverAddress: '深圳',
        weight: 3,
        quantity: 1,
        temperatureLayer: '冷藏' as const,
        remarks: '易碎品',
        rowIndex: 2,
      }];

      (global.fetch as jest.Mock).mockImplementationOnce(() =>
        Promise.resolve({
          json: () => Promise.resolve({ success: true, successCount: 1, failCount: 0 }),
        })
      );
      await saveOrders(orders1);

      (global.fetch as jest.Mock).mockImplementationOnce(() =>
        Promise.resolve({
          json: () => Promise.resolve({ success: true, successCount: 1, failCount: 0 }),
        })
      );
      await saveOrders(orders2);

      (global.fetch as jest.Mock).mockImplementationOnce(() =>
        Promise.resolve({
          json: () => Promise.resolve([...orders1, ...orders2]),
        })
      );
      const retrieved = await getOrders();

      expect(retrieved.length).toBe(2);
    });

    it('should get existing external codes', async () => {
      clearStorage();
      const orders = [
        {
          id: '1',
          externalCode: 'ABC123',
          senderName: '张三',
          senderPhone: '13800138000',
          senderAddress: '北京',
          receiverName: '李四',
          receiverPhone: '13900139000',
          receiverAddress: '上海',
          weight: 5,
          quantity: 2,
          temperatureLayer: '常温' as const,
          remarks: '',
          rowIndex: 1,
        },
        {
          id: '2',
          externalCode: '',
          senderName: '王五',
          senderPhone: '13700137000',
          senderAddress: '广州',
          receiverName: '赵六',
          receiverPhone: '13600136000',
          receiverAddress: '深圳',
          weight: 3,
          quantity: 1,
          temperatureLayer: '冷藏' as const,
          remarks: '',
          rowIndex: 2,
        },
      ];

      (global.fetch as jest.Mock).mockImplementationOnce(() =>
        Promise.resolve({
          json: () => Promise.resolve({ success: true, successCount: 2, failCount: 0 }),
        })
      );
      await saveOrders(orders);

      (global.fetch as jest.Mock).mockImplementationOnce(() =>
        Promise.resolve({
          json: () => Promise.resolve(orders),
        })
      );
      const codes = await getExistingExternalCodes();

      expect(codes).toEqual(['ABC123']);
    });

    it('should handle empty storage', async () => {
      clearStorage();
      (global.fetch as jest.Mock).mockImplementationOnce(() =>
        Promise.resolve({
          json: () => Promise.resolve([]),
        })
      );
      const orders = await getOrders();
      expect(orders).toEqual([]);

      (global.fetch as jest.Mock).mockImplementationOnce(() =>
        Promise.resolve({
          json: () => Promise.resolve([]),
        })
      );
      const codes = await getExistingExternalCodes();
      expect(codes).toEqual([]);

      const mappings = getTemplateMappings();
      expect(mappings).toEqual([]);
    });
  });
});
