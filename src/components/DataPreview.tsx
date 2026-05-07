import React, { useState, useCallback, useRef, useEffect } from 'react';
import { OrderData, ValidationError } from '@/types';
import { v4 as uuidv4 } from 'uuid';

interface DataPreviewProps {
  data: OrderData[];
  setData: (data: OrderData[]) => void;
  errors: ValidationError[];
  headers: string[];
  mapping: Record<string, string>;
  onBack: () => void;
  onSubmit: () => void;
  onExport: () => void;
  onValidate: () => void;
  isSubmitting: boolean;
  submitProgress: { current: number; total: number };
  onShowMapping: () => void;
}

const DISPLAY_FIELDS = [
  { key: 'rowIndex', label: '行号', width: 'w-16' },
  { key: 'externalCode', label: '外部编码', width: 'w-32' },
  { key: 'senderName', label: '发件人姓名', width: 'w-28' },
  { key: 'senderPhone', label: '发件人电话', width: 'w-28' },
  { key: 'senderAddress', label: '发件人地址', width: 'w-48' },
  { key: 'receiverName', label: '收件人姓名', width: 'w-28' },
  { key: 'receiverPhone', label: '收件人电话', width: 'w-28' },
  { key: 'receiverAddress', label: '收件人地址', width: 'w-48' },
  { key: 'weight', label: '重量(kg)', width: 'w-24' },
  { key: 'quantity', label: '件数', width: 'w-20' },
  { key: 'temperatureLayer', label: '温层', width: 'w-24' },
  { key: 'remarks', label: '备注', width: 'w-32' },
];

const TEMPERATURE_OPTIONS = ['常温', '冷藏', '冷冻'];
const ITEMS_PER_PAGE = 50;

export default function DataPreview({
  data,
  setData,
  errors,
  onBack,
  onSubmit,
  onExport,
  onValidate,
  isSubmitting,
  onShowMapping,
}: DataPreviewProps) {
  const [editingCell, setEditingCell] = useState<{ row: number; field: string } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const inputRef = useRef<HTMLInputElement>(null);

  const totalPages = Math.ceil(data.length / ITEMS_PER_PAGE);
  const paginatedData = data.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const getErrorsForCell = (rowIndex: number, field: string): string[] => {
    return errors
      .filter(e => e.row === rowIndex && e.field === field)
      .map(e => e.message);
  };

  const getRowErrors = (rowIndex: number): ValidationError[] => {
    return errors.filter(e => e.row === rowIndex);
  };

  const handleCellClick = (rowIndex: number, field: string, value: string) => {
    if (field === 'rowIndex') return;
    setEditingCell({ row: rowIndex, field });
    setEditValue(value);
  };

  const handleCellBlur = () => {
    if (!editingCell) return;

    const { row, field } = editingCell;
    const rowIndex = data.findIndex(d => d.rowIndex === row);

    if (rowIndex >= 0) {
      const newData = [...data];
      const item = { ...newData[rowIndex] };

      if (field === 'weight') {
        item.weight = parseFloat(editValue) || 0;
      } else if (field === 'quantity') {
        item.quantity = Math.floor(parseFloat(editValue) || 0);
      } else if (field === 'temperatureLayer') {
        item.temperatureLayer = editValue as '常温' | '冷藏' | '冷冻';
      } else {
        (item as Record<string, unknown>)[field] = editValue;
      }

      newData[rowIndex] = item;
      setData(newData);
    }

    setEditingCell(null);
    setEditValue('');
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleCellBlur();
    } else if (e.key === 'Tab') {
      e.preventDefault();
      handleCellBlur();
      const currentFieldIndex = DISPLAY_FIELDS.findIndex(f => f.key === editingCell?.field);
      const nextField = DISPLAY_FIELDS[currentFieldIndex + 1] || DISPLAY_FIELDS[0];
      if (editingCell) {
        const nextRow = editingCell.row + 1;
        if (nextRow <= data.length) {
          // If next row is on next page, switch page
          const nextPage = Math.ceil(nextRow / ITEMS_PER_PAGE);
          if (nextPage !== currentPage) {
            setCurrentPage(nextPage);
          }
          setEditingCell({ row: nextRow, field: nextField.key });
          setEditValue(String((data.find(d => d.rowIndex === nextRow) as unknown as Record<string, unknown>)?.[nextField.key] || ''));
        }
      }
    } else if (e.key === 'Escape') {
      setEditingCell(null);
      setEditValue('');
    }
  };

  useEffect(() => {
    if (editingCell && inputRef.current) {
      inputRef.current.focus();
    }
  }, [editingCell]);

  const handleDeleteRow = (rowIndex: number) => {
    const newData = data.filter(d => d.rowIndex !== rowIndex);
    setData(newData);
    // Adjust current page if last item on page was deleted
    const newTotalPages = Math.ceil(newData.length / ITEMS_PER_PAGE);
    if (currentPage > newTotalPages && newTotalPages > 0) {
      setCurrentPage(newTotalPages);
    }
  };

  const handleAddRow = () => {
    const maxRowIndex = data.length > 0 ? Math.max(...data.map(d => d.rowIndex)) : 0;
    const newRow: OrderData = {
      id: uuidv4(),
      externalCode: '',
      senderName: '',
      senderPhone: '',
      senderAddress: '',
      receiverName: '',
      receiverPhone: '',
      receiverAddress: '',
      weight: 0,
      quantity: 0,
      temperatureLayer: '常温',
      remarks: '',
      rowIndex: maxRowIndex + 1,
    };
    setData([...data, newRow]);
    // Switch to the last page where the new row is added
    setCurrentPage(Math.ceil((data.length + 1) / ITEMS_PER_PAGE));
  };

  const errorSummary = errors.reduce((acc, err) => {
    const key = `${err.row}-${err.field}`;
    if (!acc[key]) {
      acc[key] = { row: err.row, field: err.field, messages: [] };
    }
    acc[key].messages.push(err.message);
    return acc;
  }, {} as Record<string, { row: number; field: string; messages: string[] }>);

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">数据预览</h2>
          <div className="flex gap-2">
            <button
              onClick={onBack}
              className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
            >
              返回上传
            </button>
            <button
              onClick={onValidate}
              className="px-4 py-2 bg-blue-100 text-blue-600 hover:bg-blue-200 rounded"
            >
              验证数据
            </button>
            <button
              onClick={onExport}
              className="px-4 py-2 bg-green-100 text-green-600 hover:bg-green-200 rounded"
            >
              导出Excel
            </button>
            <button
              onClick={onShowMapping}
              className="px-4 py-2 bg-orange-100 text-orange-600 hover:bg-orange-200 rounded"
            >
              修改映射
            </button>
            <button
              onClick={handleAddRow}
              className="px-4 py-2 bg-purple-100 text-purple-600 hover:bg-purple-200 rounded"
            >
              新增行
            </button>
          </div>
        </div>

        {errors.length > 0 && (
          <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-lg">
            <h3 className="font-semibold text-red-600 mb-2">
              发现 {errors.length} 个错误：
            </h3>
            <div className="max-h-40 overflow-y-auto">
              {Object.values(errorSummary).map((err, idx) => (
                <div key={idx} className="text-sm text-red-600 py-1">
                  <span className="font-medium">第 {err.row} 行 {err.field}：</span>
                  {err.messages.join('；')}
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-between items-center text-sm text-gray-600 mb-2">
          <div>共 {data.length} 条数据，{errors.length} 个错误</div>
          <div>第 {currentPage} / {totalPages} 页</div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="excel-table">
            <thead>
              <tr>
                <th className="w-12">操作</th>
                {DISPLAY_FIELDS.map(field => (
                  <th key={field.key} className={field.width}>{field.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedData.map(item => {
                const rowErrors = getRowErrors(item.rowIndex);
                const hasError = rowErrors.length > 0;

                return (
                  <tr key={item.id} className={hasError ? 'error-row' : ''}>
                    <td className="text-center">
                      <button
                        onClick={() => handleDeleteRow(item.rowIndex)}
                        className="text-red-500 hover:text-red-700 text-sm"
                      >
                        删除
                      </button>
                    </td>
                    {DISPLAY_FIELDS.map(field => {
                      const value = (item as unknown as Record<string, unknown>)[field.key];
                      const cellErrors = getErrorsForCell(item.rowIndex, field.label);
                      const hasCellError = cellErrors.length > 0;
                      const isEditing = editingCell?.row === item.rowIndex && editingCell?.field === field.key;

                      if (field.key === 'temperatureLayer') {
                        return (
                          <td
                            key={field.key}
                            className={`editable-cell ${hasCellError ? 'error-cell' : ''}`}
                            onClick={() => handleCellClick(item.rowIndex, field.key, String(value))}
                          >
                            {isEditing ? (
                              <select
                                ref={inputRef as unknown as React.RefObject<HTMLSelectElement>}
                                value={editValue}
                                onChange={e => setEditValue(e.target.value)}
                                onBlur={handleCellBlur}
                                onKeyDown={handleKeyDown}
                                className="w-full border rounded px-1 py-0.5"
                              >
                                {TEMPERATURE_OPTIONS.map(opt => (
                                  <option key={opt} value={opt}>{opt}</option>
                                ))}
                              </select>
                            ) : (
                              <span title={cellErrors.join('；')}>{String(value || '')}</span>
                            )}
                          </td>
                        );
                      }

                      return (
                        <td
                          key={field.key}
                          className={`editable-cell ${hasCellError ? 'error-cell' : ''}`}
                          onClick={() => handleCellClick(item.rowIndex, field.key, String(value))}
                          title={cellErrors.join('；')}
                        >
                          {isEditing ? (
                            <input
                              ref={inputRef as React.RefObject<HTMLInputElement>}
                              type={['weight', 'quantity'].includes(field.key) ? 'number' : 'text'}
                              value={editValue}
                              onChange={e => setEditValue(e.target.value)}
                              onBlur={handleCellBlur}
                              onKeyDown={handleKeyDown}
                              className="w-full border rounded px-1 py-0.5"
                            />
                          ) : (
                            <span>{String(value || '')}</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-4 p-4 bg-gray-50 border-t">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-4 py-2 border rounded bg-white disabled:opacity-50"
            >
              上一页
            </button>
            <div className="flex gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                let pageNum;
                if (totalPages <= 5) pageNum = i + 1;
                else if (currentPage <= 3) pageNum = i + 1;
                else if (currentPage >= totalPages - 2) pageNum = totalPages - 4 + i;
                else pageNum = currentPage - 2 + i;
                
                return (
                  <button
                    key={pageNum}
                    onClick={() => setCurrentPage(pageNum)}
                    className={`w-10 h-10 border rounded ${currentPage === pageNum ? 'bg-blue-500 text-white border-blue-500' : 'bg-white'}`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-4 py-2 border rounded bg-white disabled:opacity-50"
            >
              下一页
            </button>
          </div>
        )}
      </div>

      <div className="flex justify-center">
        <button
          onClick={onSubmit}
          disabled={errors.length > 0 || isSubmitting}
          className={`px-8 py-3 rounded-lg font-semibold text-lg ${
            errors.length > 0 || isSubmitting
              ? 'bg-gray-300 text-gray-500 cursor-not-allowed'
              : 'bg-blue-500 text-white hover:bg-blue-600'
          }`}
        >
          {isSubmitting ? '提交中...' : '提交下单'}
        </button>
      </div>
    </div>
  );
}
