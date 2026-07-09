const BASE_URL = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(err.error || 'Request failed');
  }
  return res.json();
}

export const api = {
  // Clients
  getClients: () => request<any[]>('/clients'),
  searchClients: (q: string) => request<any[]>(`/clients/search?q=${encodeURIComponent(q)}`),
  getClient: (id: string) => request<any>(`/clients/${id}`),
  createClient: (data: { name: string; phone: string; email?: string; notes?: string }) =>
    request<any>('/clients', { method: 'POST', body: JSON.stringify(data) }),
  importClients: (csv: string) =>
    request<any>('/clients/import', { method: 'POST', body: JSON.stringify({ csv }) }),
  getClientReminders: (id: string) => request<any[]>(`/clients/${id}/reminders`),

  // Appointments
  getAppointments: (from: string, to: string) =>
    request<any[]>(`/appointments?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),
  getAppointment: (id: string) => request<any>(`/appointments/${id}`),
  createAppointment: (data: any) =>
    request<any>('/appointments', { method: 'POST', body: JSON.stringify(data) }),
  updateAppointment: (id: string, data: any) =>
    request<any>(`/appointments/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteAppointment: (id: string) =>
    request<any>(`/appointments/${id}`, { method: 'DELETE' }),

  // Availability
  getAvailability: (from: string, to: string) =>
    request<any[]>(`/availability?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`),

  // Services
  getServices: () => request<any[]>('/services'),

  // Auth
  getGoogleAuthUrl: () => `${BASE_URL}/auth/google`,

  // Raw request (for ad-hoc endpoints)
  request,
};
