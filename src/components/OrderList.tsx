'use client';

import { useState, useMemo, useEffect } from 'react';
import { getOrders } from '@/lib/storage';
import { OrderData } from '@/types';

interface OrderListProps {
  onBack: () => void;
}

const ITEMS_PER_PAGE = 20;

export default function OrderList({ onBack }: OrderListProps) {
  const [orders, setOrders] = useState<OrderData[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [searchField, setSearchField] = useState<'externalCode' | 'receiverName' | 'all'>('all');
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const fetchOrders = async () => {
      setIsLoading(true);
      try {
        const data = await getOrders();
        setOrders(data);
      } finally {
        setIsLoading(false);
      }
    };
    fetchOrders();
  }, []);

  const filteredOrders = useMemo(() => {
    if (!searchTerm) return orders;

    return orders.filter(order => {
      if (searchField === 'externalCode') {
        return order.externalCode.toLowerCase().includes(searchTerm.toLowerCase());
      }
      if (searchField === 'receiverName') {
        return order.receiverName.toLowerCase().includes(searchTerm.toLowerCase());
      }
      return (
        order.externalCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.receiverName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.senderName.toLowerCase().includes(searchTerm.toLowerCase())
      );
    });
  }, [orders, searchTerm, searchField]);

  const totalPages = Math.ceil(filteredOrders.length / ITEMS_PER_PAGE);
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  const formatDate = (dateStr: string) => {
    try {
      const date = new Date(dateStr);
      return date.toLocaleString('zh-CN');
    } catch {
      return dateStr;
    }
  };

  return (
    <div className="space-y-4">
      <div className="bg-white rounded-lg shadow p-4">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">已导入运单列表</h2>
          <button
            onClick={onBack}
            className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded"
          >
            返回上传
          </button>
        </div>

        <div className="flex gap-4 mb-4">
          <select
            value={searchField}
            onChange={e => setSearchField(e.target.value as 'externalCode' | 'receiverName' | 'all')}
            className="border rounded px-3 py-2"
          >
            <option value="all">全部字段</option>
            <option value="externalCode">外部编码</option>
            <option value="receiverName">收件人姓名</option>
          </select>
          <input
            type="text"
            placeholder="搜索..."
            value={searchTerm}
            onChange={e => {
              setSearchTerm(e.target.value);
              setCurrentPage(1);
            }}
            className="flex-1 border rounded px-3 py-2"
          />
        </div>

        <div className="text-sm text-gray-600 mb-4">
          共 {filteredOrders.length} 条记录，第 {currentPage}/{totalPages} 页
        </div>

        <div className="overflow-x-auto">
          <table className="excel-table">
            <thead>
              <tr>
                <th className="w-20">序号</th>
                <th className="w-32">外部编码</th>
                <th className="w-24">发件人</th>
                <th className="w-28">发件人电话</th>
                <th className="w-24">收件人</th>
                <th className="w-28">收件人电话</th>
                <th className="w-12">重量</th>
                <th className="w-12">件数</th>
                <th className="w-20">温层</th>
                <th className="w-40">收件人地址</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={10} className="text-center py-8">
                    <div className="flex flex-col items-center gap-2">
                      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
                      <p className="text-gray-500">正在从数据库加载数据...</p>
                    </div>
                  </td>
                </tr>
              ) : paginatedOrders.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-8 text-gray-500">
                    暂无数据
                  </td>
                </tr>
              ) : (
                paginatedOrders.map((order, idx) => (
                  <tr key={order.id}>
                    <td className="text-center">{(currentPage - 1) * ITEMS_PER_PAGE + idx + 1}</td>
                    <td>{order.externalCode || '-'}</td>
                    <td>{order.senderName}</td>
                    <td>{order.senderPhone}</td>
                    <td>{order.receiverName}</td>
                    <td>{order.receiverPhone}</td>
                    <td>{order.weight}</td>
                    <td>{order.quantity}</td>
                    <td>{order.temperatureLayer}</td>
                    <td className="truncate max-w-xs" title={order.receiverAddress}>
                      {order.receiverAddress}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1 border rounded disabled:opacity-50"
            >
              上一页
            </button>
            {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
              let pageNum;
              if (totalPages <= 5) {
                pageNum = i + 1;
              } else if (currentPage <= 3) {
                pageNum = i + 1;
              } else if (currentPage >= totalPages - 2) {
                pageNum = totalPages - 4 + i;
              } else {
                pageNum = currentPage - 2 + i;
              }
              return (
                <button
                  key={pageNum}
                  onClick={() => setCurrentPage(pageNum)}
                  className={`px-3 py-1 border rounded ${
                    currentPage === pageNum ? 'bg-blue-500 text-white' : ''
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1 border rounded disabled:opacity-50"
            >
              下一页
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
