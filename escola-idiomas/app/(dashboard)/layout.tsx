// app/(dashboard)/layout.tsx
import { AuthProvider } from '@/components/AuthProvider'
import Sidebar from '@/components/layout/Sidebar'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <div className="flex min-h-screen bg-slate-50">
        <Sidebar />
        <main className="flex-1 min-w-0 lg:ml-0">
          <div className="p-4 lg:p-8 pt-14 lg:pt-8">
            {children}
          </div>
        </main>
      </div>
    </AuthProvider>
  )
}
