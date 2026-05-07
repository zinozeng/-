import { OrderData } from '@/types';

const STORAGE_KEY = 'template_mappings';
const ORDERS_KEY = 'orders_db';

export interface TemplateMappingRule {
  id: string;
  fingerprint: string;
  mapping: Record<string, string>;
  createdAt: string;
}

export function saveTemplateMapping(fingerprint: string, mapping: Record<string, string>): void {
  try {
    const existing = getTemplateMappings();
    const existingIndex = existing.findIndex(m => m.fingerprint === fingerprint);

    const newMapping: TemplateMappingRule = {
      id: existingIndex >= 0 ? existing[existingIndex].id : Date.now().toString(),
      fingerprint,
      mapping,
      createdAt: new Date().toISOString(),
    };

    if (existingIndex >= 0) {
      existing[existingIndex] = newMapping;
    } else {
      existing.push(newMapping);
    }

    localStorage.setItem(STORAGE_KEY, JSON.stringify(existing));
  } catch (error) {
    console.error('Failed to save template mapping:', error);
  }
}

export function getTemplateMappings(): TemplateMappingRule[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

export function findMatchingMapping(headers: string[]): TemplateMappingRule | null {
  const normalizedHeaders = headers.map(h => h.trim().toLowerCase()).sort().join('|');
  const mappings = getTemplateMappings();

  for (const mapping of mappings) {
    const mappingHeaders = mapping.fingerprint.split('|').sort().join('|');
    if (mappingHeaders === normalizedHeaders) {
      return mapping;
    }

    const mappingHeaderSet = mapping.fingerprint.split('|');
    const currentHeaderSet = normalizedHeaders.split('|');
    const intersection = mappingHeaderSet.filter(h => currentHeaderSet.includes(h));
    const union = Array.from(new Set([...mappingHeaderSet, ...currentHeaderSet]));
    const similarity = union.length > 0 ? intersection.length / union.length : 0;

    if (similarity >= 0.7) {
      return mapping;
    }
  }

  return null;
}

export async function saveOrders(orders: OrderData[]): Promise<{ successCount: number, failCount: number }> {
  try {
    const response = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(orders),
    });
    const result = await response.json();
    return {
      successCount: result.successCount || 0,
      failCount: result.failCount || 0
    };
  } catch (error) {
    console.error('Failed to save orders:', error);
    throw error;
  }
}

export async function getOrders(): Promise<OrderData[]> {
  try {
    const response = await fetch('/api/orders');
    return await response.json();
  } catch {
    return [];
  }
}

export async function getExistingExternalCodes(): Promise<string[]> {
  const orders = await getOrders();
  return orders.filter(o => o.externalCode).map(o => o.externalCode);
}
