import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AlertCircle, Eye, EyeOff, Loader2, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { signInWithPassword } from '#/platform/auth/server/auth-actions'

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  remember: z.boolean(),
})

type LoginForm = z.infer<typeof loginSchema>

export default function Login() {
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const form = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '', remember: false },
  })

  const onSubmit = async (data: LoginForm) => {
    setIsLoading(true)
    setError(null)
    try {
      const result = await signInWithPassword({
        data: { email: data.email.trim(), password: data.password },
      })
      // Full navigation so SSR picks up the freshly set session cookie.
      window.location.assign(result.redirectTo)
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Please try again.',
      )
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen flex" style={{ background: '#f0f6fa' }}>
      {/* Left Panel - Branding */}
      <div
        className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 relative overflow-hidden"
        style={{
          background:
            'linear-gradient(135deg, #0c2340 0%, #1a4a6e 50%, #2d8a9e 100%)',
        }}
      >
        {/* Background pattern */}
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
            <div
              className="size-24 rounded-xl flex items-center justify-center"

            >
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
              patients, prescriptions, inventory, and lab orders — all in one
              place.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {[
              { value: '2,400+', label: 'Active Patients' },
              { value: '98.5%', label: 'Order Accuracy' },
              { value: '3 min', label: 'Fast Checkout' },
              { value: '12', label: 'Branches Managed' },
            ].map((stat) => (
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

      {/* Right Panel - Login Form */}
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md">
          {/* Mobile logo */}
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
                Welcome back
              </h2>
              <p className="text-sm text-muted-foreground">
                Sign in to your Optic workspace
              </p>
            </div>

            <Form {...form}>
              <form
                onSubmit={form.handleSubmit(onSubmit)}
                className="space-y-5"
              >
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-sm font-semibold">
                        Email Address
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="sarah@opticlinic.com"
                          type="email"
                          className="h-11"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="password"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="text-sm font-semibold">
                          Password
                        </FormLabel>
                        <Link
                          to="/forgot-password"
                          className="text-xs font-medium hover:underline"
                          style={{ color: '#2d8a9e' }}
                        >
                          Forgot password?
                        </Link>
                      </div>
                      <FormControl>
                        <div className="relative">
                          <Input
                            placeholder="••••••••"
                            type={showPassword ? 'text' : 'password'}
                            className="h-11 pr-10"
                            {...field}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                          >
                            {showPassword ? (
                              <EyeOff className="w-4 h-4" />
                            ) : (
                              <Eye className="w-4 h-4" />
                            )}
                          </button>
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="remember"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center gap-2">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            id="remember"
                          />
                        </FormControl>
                        <Label
                          htmlFor="remember"
                          className="text-sm text-muted-foreground cursor-pointer"
                        >
                          Keep me signed in for 30 days
                        </Label>
                      </div>
                    </FormItem>
                  )}
                />

                <Button
                  type="submit"
                  className="w-full h-11 font-semibold text-sm"
                  disabled={isLoading}
                  style={{ background: '#1a4a6e', color: 'white' }}
                >
                  {isLoading ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Signing in...
                    </>
                  ) : (
                    'Sign In to Workspace'
                  )}
                </Button>

                {error && (
                  <div
                    className="flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm"
                    style={{
                      background: 'rgba(239,68,68,0.06)',
                      borderColor: 'rgba(239,68,68,0.25)',
                      color: '#b91c1c',
                    }}
                    role="alert"
                  >
                    <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
              </form>
            </Form>
          </div>

          <p className="text-center text-xs text-muted-foreground mt-6">
            © {new Date().getFullYear()} Optic · Privacy · Terms · Support
          </p>
        </div>
      </div>
    </div>
  )
}
