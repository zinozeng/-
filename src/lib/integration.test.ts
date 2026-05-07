import { autoDetectMapping } from './excel-parser';
import { saveTemplateMapping, findMatchingMapping } from './storage';
import { createHeaderFingerprint } from './template';

// Mock localStorage
const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value.toString(); },
    clear: () => { store = {}; },
    removeItem: (key: string) => { delete store[key]; }
  };
})();

Object.defineProperty(global, 'localStorage', { value: localStorageMock });

describe('Template Learning Integration', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('should learn and apply new mapping for unknown headers', () => {
    const unknownHeaders = ['字段1', '字段2', '字段3'];
    const fingerprint = createHeaderFingerprint(unknownHeaders);
    
    // 1. Initial detection should be empty for unknown headers
    const initialMapping = autoDetectMapping(unknownHeaders);
    expect(Object.keys(initialMapping).length).toBe(0);
    
    // 2. User manually maps "字段1" to "senderName" and "字段2" to "receiverName"
    const manualMapping = {
      'senderName': '0',
      'receiverName': '1'
    };
    
    saveTemplateMapping(fingerprint, manualMapping);
    
    // 3. Next time same headers are uploaded, it should find the mapping
    const matched = findMatchingMapping(unknownHeaders);
    expect(matched).not.toBeNull();
    expect(matched?.mapping).toEqual(manualMapping);
  });

  it('should find mapping based on similarity (0.8 threshold)', () => {
    const originalHeaders = ['姓名', '电话', '地址', '重量', '件数', '温层', '外部单号'];
    const fingerprint = createHeaderFingerprint(originalHeaders);
    const mapping = { 'senderName': '0', 'senderPhone': '1' };
    
    saveTemplateMapping(fingerprint, mapping);
    
    // Slightly different headers (one missing, one renamed)
    const similarHeaders = ['姓名', '电话', '地址', '重量', '件数', '温层', '备注']; // 6 out of 7 match
    const matched = findMatchingMapping(similarHeaders);
    
    expect(matched).not.toBeNull();
    expect(matched?.fingerprint).toBe(fingerprint);
  });
});
