import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: '万能导入 - 多模板自动导入下单系统',
  description: '物流快递批量下单系统，支持多种Excel模板自动识别与导入',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className="min-h-screen bg-gray-50">
        <div className="min-h-screen flex flex-col">
          <header className="bg-white shadow-sm border-b">
            <div className="max-w-7xl mx-auto px-4 py-4">
              <h1 className="text-2xl font-bold text-gray-800">万能导入 - 多模板自动导入下单系统</h1>
            </div>
          </header>
          <main className="flex-1">
            {children}
          </main>
          <footer className="bg-white border-t mt-8">
            <div className="max-w-7xl mx-auto px-4 py-4 text-center text-gray-500 text-sm">
              © 2024 万能导入系统 - 支持多模板Excel批量导入
            </div>
          </footer>
        </div>
      </body>
    </html>
  );
}
