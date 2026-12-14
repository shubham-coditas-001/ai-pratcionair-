import { screen, waitFor, render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { api, setAccessToken, ApiError } from '@/lib/api'
import { fmtTime, toUtc, timeSlots } from '@/lib/time'
import LoginPage from '@/features/auth/LoginPage'
import { RoleGuard } from '@/features/auth/RoleGuard'
import { StatusBadge } from '@/components/StatusBadge'
import { visitFormSchema } from '@/features/visits/VisitFormDialog'
import { slotIndex } from '@/features/bookings/RoomTimelinePage'
import { CheckInSheet } from '@/features/guard/CheckInSheet'
import { NotificationBell } from '@/features/notifications/NotificationBell'
import { AuthProvider } from '@/features/auth/AuthProvider'
import type { Visit } from '@/lib/types'
import { json, renderWithProviders } from './utils'

const fetchMock = vi.fn()
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
  setAccessToken(null)
})

/** Route-based fetch stub */
function routes(map: Record<string, (init?: RequestInit) => Response>) {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const key = Object.keys(map).find((k) => url.includes(k))
    return key ? map[key](init) : json({ error: { message: 'not mocked' } }, 404)
  })
}

const user = { id: 'u1', name: 'Gopal Guard', email: 'guard@x.com', role: 'GUARD', isActive: true, createdAt: '' }

describe('AUTH-FE-01/02 LoginPage', () => {
  it('shows validation errors and does not call login', async () => {
    routes({ '/auth/refresh': () => json({}, 401) })
    renderWithProviders(<LoginPage />, { route: '/login', path: '/login' })
    await userEvent.click(await screen.findByRole('button', { name: /sign in/i }))
    expect(await screen.findByText(/valid email/i)).toBeInTheDocument()
    expect(screen.getByText(/password is required/i)).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/auth/login'))).toBe(false)
  })

  it('redirects a guard to /guard after login', async () => {
    routes({
      '/auth/refresh': () => json({}, 401),
      '/auth/login': () => json({ accessToken: 't', user }),
    })
    renderWithProviders(<LoginPage />, { route: '/login', path: '/login' })
    await userEvent.type(await screen.findByLabelText(/email/i), 'guard@x.com')
    await userEvent.type(screen.getByLabelText(/password/i), 'secret')
    await userEvent.click(screen.getByRole('button', { name: /sign in/i }))
    expect(await screen.findByText('guard home')).toBeInTheDocument()
  })
})

describe('AUTH-FE-03 RoleGuard', () => {
  it('shows 403 for a host visiting an admin page', async () => {
    routes({ '/auth/refresh': () => json({ accessToken: 't' }), '/auth/me': () => json({ ...user, role: 'HOST' }) })
    const qc = new QueryClient()
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/admin/users']}>
          <AuthProvider>
            <Routes>
              <Route element={<RoleGuard roles={['ADMIN']} />}>
                <Route path="/admin/users" element={<div>users page</div>} />
              </Route>
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    )
    expect(await screen.findByText(/403/)).toBeInTheDocument()
    expect(screen.queryByText('users page')).not.toBeInTheDocument()
  })
})

describe('AUTH-FE-04 api client', () => {
  it('refreshes once on 401 and retries the request', async () => {
    setAccessToken('old')
    let calls = 0
    routes({
      '/auth/refresh': () => json({ accessToken: 'new' }),
      '/visits': (init) => {
        calls++
        const auth = (init?.headers as Record<string, string>).Authorization
        return auth === 'Bearer new' ? json([{ id: 'v1' }]) : json({ error: { code: 'TOKEN_EXPIRED' } }, 401)
      },
    })
    await expect(api('/visits')).resolves.toEqual([{ id: 'v1' }])
    expect(calls).toBe(2)
  })

  it('throws ApiError with server code and details', async () => {
    routes({ '/bookings': () => json({ error: { code: 'ROOM_CONFLICT', message: 'busy', details: { alternatives: [] } } }, 409) })
    const err = await api('/bookings', { method: 'POST', body: {} }).catch((e) => e)
    expect(err).toBeInstanceOf(ApiError)
    expect(err).toMatchObject({ status: 409, code: 'ROOM_CONFLICT', details: { alternatives: [] } })
  })
})

describe('time helpers (NFR-6)', () => {
  it('displays UTC in office time and converts back', () => {
    expect(fmtTime('2026-12-14T04:30:00Z')).toBe('10:00 AM')
    expect(toUtc('2026-12-14', '10:00').toISOString()).toBe('2026-12-14T04:30:00.000Z')
    expect(timeSlots('09:00', '10:00')).toEqual(['09:00', '09:15', '09:30', '09:45', '10:00'])
  })
  it('BKG-FE-01 booking column index', () => {
    expect(slotIndex('2026-12-14T02:30:00Z')).toBe(0) // 08:00 IST
    expect(slotIndex('2026-12-14T04:45:00Z')).toBe(9) // 10:15 IST
  })
})

describe('VIS-FE-01 visit form schema', () => {
  const base = { name: 'Eve', phone: '9876543210', email: '', purpose: 'R1', date: '2026-12-20', start: '10:00', end: '11:00', bookRoom: false }
  it('accepts a valid form', () => expect(visitFormSchema.safeParse(base).success).toBe(true))
  it('rejects end before start and missing room when booking', () => {
    expect(visitFormSchema.safeParse({ ...base, end: '09:00' }).success).toBe(false)
    expect(visitFormSchema.safeParse({ ...base, bookRoom: true }).success).toBe(false)
    expect(visitFormSchema.safeParse({ ...base, phone: 'abc' }).success).toBe(false)
  })
})

describe('StatusBadge', () => {
  it('renders friendly labels', () => {
    render(<StatusBadge status="CHECKED_IN" />)
    expect(screen.getByText('Inside')).toBeInTheDocument()
  })
})

const visit: Visit = {
  id: 'v1', code: 'GK-ABCDE', purpose: 'R1', status: 'EXPECTED', scheduledStart: '2026-12-14T04:30:00Z', scheduledEnd: '2026-12-14T05:30:00Z',
  checkInAt: null, checkOutAt: null, interviewCompletedAt: null, isWalkIn: false, badgeReturned: null, badge: null,
  host: { id: 'h1', name: 'Harish Host', email: 'h@x.com' },
  visitor: { id: 'p1', name: 'Eve Candidate', phone: '9876543210', email: null, idType: null, idNumberMasked: null, photoUrl: null },
  booking: null,
}

describe('GRD-FE-02 CheckInSheet', () => {
  it('pre-fills the suggested badge and enables confirm only after ID type + number', async () => {
    routes({ '/auth/refresh': () => json({}, 401), '/guard/badges/suggest': () => json({ id: 'b7', number: 'B-007' }) })
    renderWithProviders(<CheckInSheet visit={visit} onClose={() => undefined} />)
    expect(await screen.findByDisplayValue('B-007')).toBeInTheDocument()
    const confirm = screen.getByRole('button', { name: /confirm check-in/i })
    expect(confirm).toBeDisabled()
    await userEvent.click(screen.getByRole('radio', { name: 'PAN card' }))
    await userEvent.type(screen.getByLabelText(/id number/i), 'abcde1234f')
    expect(screen.getByLabelText(/id number/i)).toHaveValue('ABCDE1234F')
    expect(confirm).toBeEnabled()
    // GRD-FE-05: large touch target
    expect(confirm.className).toContain('min-h-12')
  })
})

describe('NTF-FE-01 NotificationBell', () => {
  it('shows unread count', async () => {
    routes({
      '/auth/refresh': () => json({}, 401),
      '/notifications': () => json({ unread: 3, items: [{ id: 'n1', type: 'X', title: 'Visitor arrived', body: 'Eve is here', link: null, readAt: null, createdAt: new Date().toISOString() }] }),
    })
    renderWithProviders(<NotificationBell />)
    await waitFor(() => expect(screen.getByTestId('unread-count')).toHaveTextContent('3'))
  })
})
