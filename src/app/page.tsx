'use client';

import { useState, useCallback, useRef } from 'react';
import { parseExcelFile, validateOrderData, exportToExcel, mapRowsToOrderData } from '@/lib/excel-parser';
import { saveTemplateMapping, findMatchingMapping, saveOrders, getExistingExternalCodes } from '@/lib/storage';
import { createHeaderFingerprint } from '@/lib/template';
import { OrderData, ValidationError } from '@/types';
import DataPreview from '@/components/DataPreview';
import OrderList from '@/components/OrderList';
import Toast from '@/components/Toast';
import ProgressBar from '@/components/ProgressBar';

type View = 'upload' | 'preview' | 'list';

const SYSTEM_FIELDS = [
  { key: 'externalCode', label: '外部编码' },
  { key: 'senderName', label: '发件人姓名' },
  { key: 'senderPhone', label: '发件人电话' },
  { key: 'senderAddress', label: '发件人地址' },
  { key: 'receiverName', label: '收件人姓名' },
  { key: 'receiverPhone', label: '收件人电话' },
  { key: 'receiverAddress', label: '收件人地址' },
  { key: 'weight', label: '重量(kg)' },
  { key: 'quantity', label: '件数' },
  { key: 'temperatureLayer', label: '温层' },
  { key: 'remarks', label: '备注' },
];

export default function Home() {
  const [view, setView] = useState<View>('upload');
  const [data, setData] = useState<OrderData[]>([]);
  const [errors, setErrors] = useState<ValidationError[]>([]);
  const [headers, setHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<(string | number | null)[][]>([]);
  const [currentMapping, setCurrentMapping] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [showMappingModal, setShowMappingModal] = useState(false);
  const [manualMapping, setManualMapping] = useState<Record<string, string>>({});
  const [headerRowOffset, setHeaderRowOffset] = useState(1);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const handleFileSelect = async (file: File) => {
    if (!file.name.match(/\.(xlsx|xls)$/i)) {
      showToast('请上传 Excel 文件 (.xlsx 或 .xls)', 'error');
      return;
    }

    setIsLoading(true);
    setProgress({ current: 0, total: 100 });

    try {
      const result = await parseExcelFile(file, (current, total) => {
        setProgress({ current, total });
      });

      let mapping = result.mapping;
      const savedMapping = findMatchingMapping(result.headers);
      setHeaderRowOffset(result.headerRowOffset);

      if (savedMapping) {
        const dynamicMapping: Record<string, string> = {};
        
        Object.entries(savedMapping.mapping).forEach(([field, savedValue]) => {
          // Try to find the header name in current headers
          const currentIdx = result.headers.findIndex(h => h.trim().toLowerCase() === savedValue.trim().toLowerCase());
          
          if (currentIdx >= 0) {
            dynamicMapping[field] = currentIdx.toString();
          } else {
            // Fallback: if savedValue was an index (legacy), try to use it if it matches our heuristic
            const legacyIdx = parseInt(savedValue);
            if (!isNaN(legacyIdx) && result.headers[legacyIdx]) {
               dynamicMapping[field] = savedValue;
            }
          }
        });
        
        // Merge with auto-detected mapping for any missing fields
        mapping = { ...result.mapping, ...dynamicMapping }; 
        
        setCurrentMapping(mapping);
        const reMappedData = mapRowsToOrderData(result.rawRows, mapping, result.headerRowOffset);
        setData(reMappedData);
        result.data = reMappedData;
      } else {
        setCurrentMapping(mapping);
        setManualMapping(mapping);
        
        const requiredFields = ['senderName', 'senderPhone', 'senderAddress', 'receiverName', 'receiverPhone', 'receiverAddress', 'weight', 'quantity', 'temperatureLayer'];
        const hasAllRequired = requiredFields.every(field => mapping[field]);
        
        if (!hasAllRequired) {
          setShowMappingModal(true);
        }
      }

      setHeaders(result.headers);
      setRawRows(result.rawRows);
      // If we didn't re-map above, use result.data
      if (!savedMapping) {
        setData(result.data);
      }
      setProgress({ current: 100, total: 100 });

      const existingCodes = await getExistingExternalCodes();
      const validationErrors = validateOrderData(result.data, existingCodes);
      setErrors(validationErrors);

      if (validationErrors.length > 0) {
        showToast(`导入完成，发现 ${validationErrors.length} 个错误`, 'error');
      } else {
        showToast(`成功导入 ${result.data.length} 条数据`, 'success');
      }

      setView('preview');
    } catch (error) {
      showToast(error instanceof Error ? error.message : '文件解析失败', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFileSelect(file);
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
  }, []);

  const handleDragLeave = useCallback(() => {
    setIsDragOver(false);
  }, []);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFileSelect(file);
  };

  const handleMappingSave = async () => {
    if (Object.keys(manualMapping).length > 0) {
      const fingerprint = createHeaderFingerprint(headers);
      
      const headerNameMapping: Record<string, string> = {};
      Object.entries(manualMapping).forEach(([field, idxStr]) => {
        const idx = parseInt(idxStr);
        headerNameMapping[field] = headers[idx];
      });

      saveTemplateMapping(fingerprint, headerNameMapping);
      setCurrentMapping(manualMapping);
      
      const reMappedData = mapRowsToOrderData(rawRows, manualMapping, headerRowOffset);
      setData(reMappedData);
      
      const existingCodes = await getExistingExternalCodes();
      const validationErrors = validateOrderData(reMappedData, existingCodes);
      setErrors(validationErrors);
      
      showToast('映射已保存，数据已更新', 'success');
    }
    setShowMappingModal(false);
  };

  const handleMappingChange = (headerIndex: string, fieldKey: string) => {
    setManualMapping(prev => {
      const newMapping: Record<string, string> = { ...prev };
      // Remove any existing mapping for this fieldKey to avoid duplicates
      Object.keys(newMapping).forEach(key => {
        if (key === fieldKey) {
          delete newMapping[key];
        }
      });
      // Also remove any other field mapping to this same headerIndex
      Object.keys(newMapping).forEach(key => {
        if (newMapping[key] === headerIndex) {
          delete newMapping[key];
        }
      });
      
      if (fieldKey) {
        newMapping[fieldKey] = headerIndex;
      }
      return newMapping;
    });
  };

  const handleDataUpdate = async (updatedData: OrderData[]) => {
    setData(updatedData);
    const existingCodes = await getExistingExternalCodes();
    const validationErrors = validateOrderData(updatedData, existingCodes);
    setErrors(validationErrors);
  };

  const handleSubmit = async () => {
    if (errors.length > 0) {
      showToast(`请先修正所有错误（共 ${errors.length} 个）`, 'error');
      return;
    }

    setIsLoading(true);
    setProgress({ current: 0, total: data.length });

    try {
      // Simulate submission progress
      for (let i = 0; i < data.length; i += Math.max(1, Math.floor(data.length / 20))) {
        await new Promise(resolve => setTimeout(resolve, 50));
        setProgress({ current: Math.min(i + Math.floor(data.length / 20), data.length), total: data.length });
      }

      const result = await saveOrders(data);
      setProgress({ current: data.length, total: data.length });

      if (result.failCount > 0) {
        showToast(`提交完成。成功 ${result.successCount} 条，失败 ${result.failCount} 条（可能存在外部编码重复）`, 'success');
      } else {
        showToast(`成功提交 ${result.successCount} 条运单`, 'success');
      }
      
      setView('list');
      setData([]);
      setErrors([]);
    } catch (error) {
      showToast('提交失败，请检查网络连接', 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleExport = () => {
    exportToExcel(data, '运单数据导出.xlsx');
    showToast('导出成功', 'success');
  };

  const handleBack = () => {
    setView('upload');
    setData([]);
    setErrors([]);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {view === 'upload' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">上传 Excel 文件</h2>

            <div
              className={`drop-zone ${isDragOver ? 'active' : ''}`}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onClick={() => fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleFileInput}
              />
              <div className="text-gray-600">
                <p className="text-lg mb-2">拖拽 Excel 文件到此处</p>
                <p className="text-sm">或点击选择文件</p>
                <p className="text-xs mt-2 text-gray-400">支持 .xlsx 和 .xls 格式</p>
              </div>
            </div>

            {isLoading && (
              <div className="mt-4">
                <ProgressBar progress={progress} />
                <p className="text-sm text-gray-600 mt-2 text-center">
                  正在解析... {Math.round((progress.current / progress.total) * 100)}% ({progress.current}/{progress.total})
                </p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-lg shadow p-6">
            <h2 className="text-xl font-semibold mb-4">支持的字段</h2>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {SYSTEM_FIELDS.map(field => (
                <div key={field.key} className="text-sm">
                  <span className="font-medium">{field.label}</span>
                  {['senderName', 'senderPhone', 'receiverName', 'receiverPhone', 'weight', 'quantity', 'temperatureLayer'].includes(field.key) && (
                    <span className="text-red-500 ml-1">*</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={() => setView('list')}
            className="w-full py-3 bg-gray-100 hover:bg-gray-200 rounded-lg text-gray-700 font-medium"
          >
            查看已导入运单
          </button>
        </div>
      )}

      {view === 'preview' && (
        <DataPreview
          data={data}
          setData={handleDataUpdate}
          errors={errors}
          headers={headers}
          mapping={currentMapping}
          onBack={handleBack}
          onSubmit={handleSubmit}
          onExport={handleExport}
          onValidate={async () => {
            const existingCodes = await getExistingExternalCodes();
            const validationErrors = validateOrderData(data, existingCodes);
            setErrors(validationErrors);
            if (validationErrors.length === 0) {
              showToast('验证通过，无错误', 'success');
            } else {
              showToast(`发现 ${validationErrors.length} 个错误`, 'error');
            }
          }}
          onShowMapping={() => {
            setManualMapping(currentMapping);
            setShowMappingModal(true);
          }}
          isSubmitting={isLoading}
          submitProgress={progress}
        />
      )}

      {view === 'list' && (
        <OrderList
          onBack={() => setView('upload')}
        />
      )}

      {showMappingModal && (
        <div className="modal-overlay" onClick={() => setShowMappingModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <h2 className="text-xl font-semibold mb-4">列映射配置</h2>
            <p className="text-sm text-gray-600 mb-4">
              检测到新的模板格式，请配置 Excel 列与系统字段的对应关系
            </p>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {headers.map((header, index) => (
                <div key={index} className="flex items-center gap-4">
                  <span className="w-8 text-center text-gray-400">{index + 1}</span>
                  <span className="flex-1 text-sm font-medium">{header || '(空列)'}</span>
                  <select
                    value={Object.keys(manualMapping).find(key => manualMapping[key] === index.toString()) || ''}
                    onChange={e => handleMappingChange(index.toString(), e.target.value)}
                    className="border rounded px-2 py-1 text-sm"
                  >
                    <option value="">-- 不映射 --</option>
                    {SYSTEM_FIELDS.map(field => (
                      <option key={field.key} value={field.key}>{field.label}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
            <div className="mt-4 flex gap-2 justify-end">
              <button
                onClick={() => setShowMappingModal(false)}
                className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
              >
                取消
              </button>
              <button
                onClick={handleMappingSave}
                className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
              >
                保存映射
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && <Toast message={toast.message} type={toast.type} />}

      {isLoading && view === 'preview' && (
        <div className="fixed inset-0 bg-black bg-opacity-30 flex items-center justify-center z-40">
          <div className="bg-white rounded-lg p-6 w-80">
            <h3 className="font-semibold mb-4">正在提交...</h3>
            <ProgressBar progress={progress} />
            <p className="text-sm text-gray-600 mt-2 text-center">
              {Math.round((progress.current / progress.total) * 100)}% ({progress.current}/{progress.total})
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
