export interface OrderData {
  id: string;
  externalCode: string;
  senderName: string;
  senderPhone: string;
  senderAddress: string;
  receiverName: string;
  receiverPhone: string;
  receiverAddress: string;
  weight: number;
  quantity: number;
  temperatureLayer: '常温' | '冷藏' | '冷冻';
  remarks: string;
  rowIndex: number;
}

export interface ValidationError {
  row: number;
  field: string;
  message: string;
}

export interface TemplateMapping {
  id: string;
  headerFingerprint: string;
  mapping: Record<string, string>;
  createdAt: Date;
}

export interface ExcelColumn {
  header: string;
  index: number;
}

export interface ImportProgress {
  current: number;
  total: number;
  percentage: number;
}

export interface SubmitResult {
  success: number;
  failed: number;
  errors: Array<{ row: number; message: string }>;
}
