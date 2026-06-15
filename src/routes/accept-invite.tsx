import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { AuthShell } from '@/components/auth/auth-shell'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { acceptStaffInvitation } from '#/platform/tenants/server/admin'

const acceptInviteSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your full name'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
})

type AcceptInviteForm = z.infer<typeof acceptInviteSchema>

export const Route = createFileRoute('/accept-invite')({
  validateSearch: z.object({
    token: z.string().optional(),
  }),
  component: AcceptInvitePage,
})

function AcceptInvitePage() {
  const search = Route.useSearch()
  const [showPassword, setShowPassword] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const form = useForm<AcceptInviteForm>({
    resolver: zodResolver(acceptInviteSchema),
    defaultValues: {
      name: '',
      password: '',
    },
  })

  const onSubmit = async (values: AcceptInviteForm) => {
    if (!search.token) {
      setError('An invitation token is required.')
      return
    }

    setIsLoading(true)
    setError(null)

    try {
      const result = await acceptStaffInvitation({
        data: {
          token: search.token,
          name: values.name.trim(),
          password: values.password,
        },
      })
      window.location.assign(result.redirectTo)
    } catch (submissionError) {
      setError(
        submissionError instanceof Error
          ? submissionError.message
          : 'Unable to accept the invitation.',
      )
      setIsLoading(false)
    }
  }

  return (
    <AuthShell
      title="Accept your invitation"
      subtitle="Create your password once and we'll sign you straight into your Optic workspace."
    >
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel className="text-sm font-semibold">
                  Full Name
                </FormLabel>
                <FormControl>
                  <Input
                    placeholder="Sarah Ingabire"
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
                <FormLabel className="text-sm font-semibold">
                  Password
                </FormLabel>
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

          <Button
            type="submit"
            className="w-full h-11 font-semibold text-sm"
            disabled={isLoading || !search.token}
            style={{ background: '#1a4a6e', color: 'white' }}
          >
            {isLoading ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Activating access...
              </>
            ) : (
              'Accept Invitation'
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

          {!search.token ? (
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
              <span>This invitation link is missing its token.</span>
            </div>
          ) : null}

          <div className="text-sm">
            <Link
              to="/login"
              className="font-medium hover:underline"
              style={{ color: '#2d8a9e' }}
            >
              Back to sign in
            </Link>
          </div>
        </form>
      </Form>
    </AuthShell>
  )
}
