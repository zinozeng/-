import * as XLSX from 'xlsx';
import { OrderData, ValidationError } from '@/types';
import { normalizeHeader } from './template';
import { v4 as uuidv4 } from 'uuid';

export interface ParseResult {
  data: OrderData[];
  headers: string[];
  rawRows: (string | number | null)[][];
  mapping: Record<string, string>;
  errors: string[];
  headerRowOffset: number;
}

export function parseExcelFile(
  file: File,
  onProgress?: (current: number, total: number) => void
): Promise<ParseResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = async (e) => {
      try {
        const arrayBuffer = e.target?.result;
        if (!arrayBuffer) {
          reject(new Error('无法读取文件内容'));
          return;
        }

        const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: true });

        if (!workbook || workbook.SheetNames.length === 0) {
          reject(new Error('Excel文件无效或没有工作表'));
          return;
        }

        let bestSheetName = workbook.SheetNames[0];
        let bestHeaders: string[] = [];
        let bestRows: (string | number | null)[][] = [];
        let bestMapping: Record<string, string> = {};
        let maxMatchCount = -1;
        let headerRowOffset = 0;

        // Iterate through sheets to find the one with the best header match
        for (const sheetName of workbook.SheetNames) {
          const worksheet = workbook.Sheets[sheetName];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as (string | number | null)[][];
          
          if (jsonData.length === 0) continue;

          // Search for header row in the first 10 rows
          for (let rowIndex = 0; rowIndex < Math.min(10, jsonData.length); rowIndex++) {
            const currentHeaders = jsonData[rowIndex].map(h => String(h || '').trim());
            const currentMapping = autoDetectMapping(currentHeaders);
            const matchCount = Object.keys(currentMapping).length;

            if (matchCount > maxMatchCount) {
              maxMatchCount = matchCount;
              bestSheetName = sheetName;
              bestHeaders = currentHeaders;
              bestRows = jsonData.slice(rowIndex + 1);
              bestMapping = currentMapping;
              headerRowOffset = rowIndex + 1; // 0-indexed row after header
            }
          }
        }

        if (maxMatchCount <= 0) {
          // Fallback to first sheet if no mapping found
          const worksheet = workbook.Sheets[workbook.SheetNames[0]];
          const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' }) as (string | number | null)[][];
          bestHeaders = jsonData[0]?.map(h => String(h || '').trim()) || [];
          bestRows = jsonData.slice(1);
          bestMapping = autoDetectMapping(bestHeaders);
          headerRowOffset = 1;
        }

        const mapping = bestMapping;
        const headers = bestHeaders;
        const rows = bestRows;
        
        // Chunk processing for progress and to avoid UI blocking
        const parsedData: OrderData[] = [];
        const totalRows = rows.length;
        
        const processChunk = async (startIndex: number): Promise<void> => {
          const chunkEnd = Math.min(startIndex + 100, totalRows);
          for (let i = startIndex; i < chunkEnd; i++) {
            const row = rows[i];
            // Only process non-empty rows
            if (row.some(cell => cell !== null && cell !== '')) {
              parsedData.push(mapRowToOrderData(row, mapping, i + headerRowOffset));
            }
          }
          
          if (onProgress) {
            onProgress(chunkEnd, totalRows);
          }
          
          if (chunkEnd < totalRows) {
            await new Promise(resolve => setTimeout(resolve, 0));
            return processChunk(chunkEnd);
          }
        };

        await processChunk(0);

        if (parsedData.length === 0) {
          reject(new Error('Excel文件中没有有效数据行'));
          return;
        }

        resolve({
          data: parsedData,
          headers,
          rawRows: rows,
          mapping,
          errors: [],
          headerRowOffset,
        });
      } catch (error) {
        reject(new Error(`解析Excel文件失败: ${error instanceof Error ? error.message : '未知错误'}`));
      }
    };

    reader.onerror = () => {
      reject(new Error('读取文件失败'));
    };

    reader.readAsArrayBuffer(file);
  });
}

export function autoDetectMapping(headers: string[]): Record<string, string> {
  const mapping: Record<string, string> = {};

  headers.forEach((header, index) => {
    const normalized = normalizeHeader(header);
    if (normalized) {
      mapping[normalized] = String(index);
    }
  });

  return mapping;
}

export function mapRowsToOrderData(
  rows: (string | number | null)[][], 
  mapping: Record<string, string>,
  startRowIndex: number = 1
): OrderData[] {
  return rows.map((row, index) => mapRowToOrderData(row, mapping, index + startRowIndex));
}

function mapRowToOrderData(row: (string | number | null)[], mapping: Record<string, string>, index: number): OrderData {
  const getValue = (field: string): string => {
    const colIndex = mapping[field];
    if (colIndex === undefined) return '';
    const value = row[parseInt(colIndex)];
    return value !== null && value !== undefined ? String(value).trim() : '';
  };

  const getNumber = (field: string): number => {
    const value = getValue(field);
    const num = parseFloat(value);
    return isNaN(num) ? 0 : num;
  };

  return {
    id: uuidv4(),
    externalCode: getValue('externalCode'),
    senderName: getValue('senderName'),
    senderPhone: getValue('senderPhone'),
    senderAddress: getValue('senderAddress'),
    receiverName: getValue('receiverName'),
    receiverPhone: getValue('receiverPhone'),
    receiverAddress: getValue('receiverAddress'),
    weight: getNumber('weight'),
    quantity: Math.floor(getNumber('quantity')),
    temperatureLayer: getValue('temperatureLayer') as any,
    remarks: getValue('remarks'),
    rowIndex: index + 1,
  };
}

export function validateOrderData(data: OrderData[], existingCodes: string[] = []): ValidationError[] {
  const errors: ValidationError[] = [];
  const codeCount: Record<string, number> = {};

  data.forEach((item) => {
    if (item.externalCode) {
      codeCount[item.externalCode] = (codeCount[item.externalCode] || 0) + 1;
    }
  });

  const tempValues = ['常温', '冷藏', '冷冻'];

  data.forEach((item, idx) => {
    const row = item.rowIndex || (idx + 1);

    if (!item.senderName) {
      errors.push({ row, field: '发件人姓名', message: '发件人姓名为必填项' });
    }
    if (!item.senderPhone) {
      errors.push({ row, field: '发件人电话', message: '发件人电话为必填项' });
    } else if (!/^1[3-9]\d{9}$/.test(item.senderPhone)) {
      errors.push({ row, field: '发件人电话', message: '电话格式错误（应为11位手机号）' });
    }
    if (!item.senderAddress) {
      errors.push({ row, field: '发件人地址', message: '发件人地址为必填项' });
    }
    if (!item.receiverName) {
      errors.push({ row, field: '收件人姓名', message: '收件人姓名为必填项' });
    }
    if (!item.receiverPhone) {
      errors.push({ row, field: '收件人电话', message: '收件人电话为必填项' });
    } else if (!/^1[3-9]\d{9}$/.test(item.receiverPhone)) {
      errors.push({ row, field: '收件人电话', message: '电话格式错误（应为11位手机号）' });
    }
    if (!item.receiverAddress) {
      errors.push({ row, field: '收件人地址', message: '收件人地址为必填项' });
    }
    if (item.weight <= 0) {
      errors.push({ row, field: '重量', message: '重量必须为正数' });
    }
    if (item.quantity <= 0 || !Number.isInteger(item.quantity)) {
      errors.push({ row, field: '件数', message: '件数必须为正整数' });
    }
    if (!tempValues.includes(item.temperatureLayer)) {
      errors.push({ row, field: '温层', message: `温层必须为${tempValues.join('/')}之一` });
    }

    if (item.externalCode) {
      if (codeCount[item.externalCode] > 1) {
        const duplicateRows = data
          .map((d, i) => d.externalCode === item.externalCode ? (d.rowIndex || i + 1) : -1)
          .filter(r => r !== -1);
        errors.push({ row, field: '外部编码', message: `与第${duplicateRows.join(',')}行重复` });
      }
      if (existingCodes.includes(item.externalCode)) {
        errors.push({ row, field: '外部编码', message: '与已导入数据重复' });
      }
    }
  });

  return errors;
}

export function exportToExcel(data: OrderData[], filename: string): void {
  const exportData = data.map(item => ({
    '外部编码': item.externalCode,
    '发件人姓名': item.senderName,
    '发件人电话': item.senderPhone,
    '发件人地址': item.senderAddress,
    '收件人姓名': item.receiverName,
    '收件人电话': item.receiverPhone,
    '收件人地址': item.receiverAddress,
    '重量(kg)': item.weight,
    '件数': item.quantity,
    '温层': item.temperatureLayer,
    '备注': item.remarks,
  }));

  const ws = XLSX.utils.json_to_sheet(exportData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '运单数据');

  const colWidths = [
    { wch: 15 }, { wch: 10 }, { wch: 12 }, { wch: 30 },
    { wch: 10 }, { wch: 12 }, { wch: 30 }, { wch: 10 },
    { wch: 8 }, { wch: 8 }, { wch: 20 },
  ];
  ws['!cols'] = colWidths;

  XLSX.writeFile(wb, filename);
}
