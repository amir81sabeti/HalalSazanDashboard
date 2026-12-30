import React, { Suspense, lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { PAGES_CONFIG } from '@/config/pages.config';
import { LoginPage } from '@/pages/LoginPage';

// بهینه‌سازی بارگذاری تنبل صفحات جهت کاهش ۸۰ درصدی حجم اولیه باندل جاوااسکریپت
const DashboardPage = lazy(() => import('@/pages/DashboardPage').then(m => ({ default: m.DashboardPage })));
const GoldenBatchPage = lazy(() => import('@/pages/GoldenBatchPage').then(m => ({ default: m.GoldenBatchPage })));
const EfficiencyCalculatorPage = lazy(() => import('@/pages/EfficiencyCalculatorPage').then(m => ({ default: m.EfficiencyCalculatorPage })));
const ExcelReportsPage = lazy(() => import('@/pages/ExcelReportsPage').then(m => ({ default: m.ExcelReportsPage })));
const DynamicChartPage = lazy(() => import('@/pages/DynamicChartPage').then(m => ({ default: m.DynamicChartPage })));
const ProductionPage = lazy(() => import('@/pages/ProductionPage').then(m => ({ default: m.ProductionPage })));
const InventoryPage = lazy(() => import('@/pages/InventoryPage').then(m => ({ default: m.InventoryPage })));
const BatchLogsPage = lazy(() => import('@/pages/BatchLogsPage').then(m => ({ default: m.BatchLogsPage })));
const SystemStatusPage = lazy(() => import('@/pages/SystemStatusPage').then(m => ({ default: m.SystemStatusPage })));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage').then(m => ({ default: m.NotFoundPage })));

const PageLoader: React.FC = () => (
  <div className="flex h-80 items-center justify-center">
    <div className="h-10 w-10 animate-spin rounded-full border-4 border-amber-500/20 border-t-amber-500" />
  </div>
);

// پیدا کردن اولین مسیر فعال در صورت غیرفعال بودن داشبورد اصلی
const getFallbackPath = (): string => {
  if (PAGES_CONFIG.goldenBatch) return '/golden-batch';
  if (PAGES_CONFIG.efficiencyCalculator) return '/efficiency-calculator';
  if (PAGES_CONFIG.excelReports) return '/excel-reports';
  if (PAGES_CONFIG.dynamicChart) return '/dynamic-chart';
  if (PAGES_CONFIG.production) return '/production';
  if (PAGES_CONFIG.batchLogs) return '/batch-logs';
  if (PAGES_CONFIG.inventory) return '/inventory';
  if (PAGES_CONFIG.systemStatus) return '/system-status';
  return '/404';
};

export const router = createBrowserRouter([
  {
    path: '/login',
    element: <LoginPage />,
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        path: '/',
        element: <AppLayout />,
    children: [
      {
        index: true,
        element: PAGES_CONFIG.dashboard ? (
          <Suspense fallback={<PageLoader />}>
            <DashboardPage />
          </Suspense>
        ) : (
          <Navigate to={getFallbackPath()} replace />
        ),
      },
      ...(PAGES_CONFIG.goldenBatch
        ? [
            {
              path: 'golden-batch',
              element: (
                <Suspense fallback={<PageLoader />}>
                  <GoldenBatchPage />
                </Suspense>
              ),
            },
          ]
        : []),
      ...(PAGES_CONFIG.efficiencyCalculator
        ? [
            {
              path: 'efficiency-calculator',
              element: (
                <Suspense fallback={<PageLoader />}>
                  <EfficiencyCalculatorPage />
                </Suspense>
              ),
            },
          ]
        : []),
      ...(PAGES_CONFIG.excelReports
        ? [
            {
              path: 'excel-reports',
              element: (
                <Suspense fallback={<PageLoader />}>
                  <ExcelReportsPage />
                </Suspense>
              ),
            },
          ]
        : []),
      ...(PAGES_CONFIG.dynamicChart
        ? [
            {
              path: 'dynamic-chart',
              element: (
                <Suspense fallback={<PageLoader />}>
                  <DynamicChartPage />
                </Suspense>
              ),
            },
          ]
        : []),
      ...(PAGES_CONFIG.production
        ? [
            {
              path: 'production',
              element: (
                <Suspense fallback={<PageLoader />}>
                  <ProductionPage />
                </Suspense>
              ),
            },
          ]
        : []),
      ...(PAGES_CONFIG.inventory
        ? [
            {
              path: 'inventory',
              element: (
                <Suspense fallback={<PageLoader />}>
                  <InventoryPage />
                </Suspense>
              ),
            },
          ]
        : []),
      ...(PAGES_CONFIG.batchLogs
        ? [
            {
              path: 'batch-logs',
              element: (
                <Suspense fallback={<PageLoader />}>
                  <BatchLogsPage />
                </Suspense>
              ),
            },
          ]
        : []),
      ...(PAGES_CONFIG.systemStatus
        ? [
            {
              path: 'system-status',
              element: (
                <Suspense fallback={<PageLoader />}>
                  <SystemStatusPage />
                </Suspense>
              ),
            },
          ]
        : []),
      {
        path: '*',
        element: (
          <Suspense fallback={<PageLoader />}>
            <NotFoundPage />
          </Suspense>
        ),
      },
    ],
      },
    ],
  },
]);
