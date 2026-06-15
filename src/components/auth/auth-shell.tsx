import type { ReactNode } from 'react'
import { ShieldCheck } from 'lucide-react'

interface AuthShellProps {
  title: string
  subtitle: string
  children: ReactNode
}

const authStats = [
  { value: '2,400+', label: 'Active Patients' },
  { value: '98.5%', label: 'Order Accuracy' },
  { value: '3 min', label: 'Fast Checkout' },
  { value: '12', label: 'Branches Managed' },
]

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  return (
    <div className="min-h-screen flex" style={{ background: '#f0f6fa' }}>
      <div
        className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden"
        style={{
          background:
            'linear-gradient(135deg, #0c2340 0%, #1a4a6e 50%, #2d8a9e 100%)',
        }}
      >
        <div className="absolute inset-0 opacity-10">
          {[...Array(6)].map((_, i) => (
            <div
              key={i}
              className="absolute rounded-full border"
              style={{
                width: `${200 + i * 80}px`,
                height: `${200 + i * 80}px`,
                top: '50%',
                left: '50%',
                transform: 'translate(-50%, -50%)',
                borderColor: 'rgba(92,189,185,0.5)',
              }}
            />
          ))}
        </div>

        <div className="relative z-10">
          <div className="flex items-center gap-3">
            <div className="size-24 rounded-xl flex items-center justify-center">
              <img
                src="/images/optic_logo_white.svg"
                alt="OptiCare"
                className="size-20"
              />
            </div>
          </div>
        </div>

        <div className="relative z-10 space-y-8">
          <div>
            <h2
              className="text-4xl font-bold text-white leading-tight mb-4"
              style={{ fontFamily: 'Sora, sans-serif' }}
            >
              Smart Eyewear Management
              <br />
              for Modern Shops
            </h2>
            <p className="text-lg" style={{ color: 'rgba(255,255,255,0.7)' }}>
              The all-in-one platform for running an optical business. Manage
              patients, prescriptions, inventory, and lab orders - all in one
              place.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {authStats.map((stat) => (
              <div
                key={stat.label}
                className="rounded-xl p-4"
                style={{
                  background: 'rgba(255,255,255,0.08)',
                  backdropFilter: 'blur(10px)',
                }}
              >
                <div
                  className="text-2xl font-bold mb-1"
                  style={{ color: '#5cbdb9', fontFamily: 'Sora, sans-serif' }}
                >
                  {stat.value}
                </div>
                <div
                  className="text-sm"
                  style={{ color: 'rgba(255,255,255,0.6)' }}
                >
                  {stat.label}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" style={{ color: '#5cbdb9' }} />
          <span className="text-sm" style={{ color: 'rgba(255,255,255,0.6)' }}>
            RISA Compliant · Data Privacy · 256-bit Encryption
          </span>
        </div>
      </div>

      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: '#0c2340' }}
            >
              <img
                src="/images/optic_logo_white.svg"
                alt="OptiCare"
                className="w-6 h-6"
              />
            </div>
          </div>

          <div className="bg-white rounded-2xl shadow-lg p-8">
            <div className="mb-8">
              <h2
                className="text-2xl font-bold text-foreground mb-2"
                style={{ fontFamily: 'Sora, sans-serif' }}
              >
                {title}
              </h2>
              <p className="text-sm text-muted-foreground">{subtitle}</p>
            </div>

            {children}
          </div>

          <p className="text-center text-xs text-muted-foreground mt-6">
            © {new Date().getFullYear()} Optic · Privacy · Terms · Support
          </p>
        </div>
      </div>
    </div>
  )
}
