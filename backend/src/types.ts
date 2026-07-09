export interface Client {
  id: string;
  name: string;
  phone: string;
  email?: string;
  notes?: string;
  created_at: string;
}

export interface Service {
  id: string;
  name: string;
  duration_min: number;
}

export interface Appointment {
  id: string;
  client_id: string;
  service_id: string;
  title?: string;
  start_ts: string;
  duration_min: number;
  recurrence: 'none' | 'weekly' | 'fortnightly' | 'monthly';
  recurrence_count?: number;
  until_date?: string;
  rrule?: string;
  gcal_event_id?: string;
  note?: string;
  updated_at: string;
  updated_source: 'app' | 'google';
}

export interface Occurrence {
  id: string;
  appointment_id: string;
  occurrence_ts: string;
  status: 'scheduled' | 'completed' | 'cancelled';
  gcal_event_id?: string;
}

export interface ReminderRule {
  id: string;
  appointment_id: string;
  offset_min: number;
  channel: string;
}

export interface Reminder {
  id: string;
  occurrence_id: string;
  rule_id: string;
  send_at: string;
  status: 'pending' | 'sent' | 'failed' | 'cancelled';
  sent_at?: string;
  ghl_message_id?: string;
  error?: string;
  retry_count: number;
}

export interface CreateAppointmentInput {
  client_id: string;
  service_id: string;
  title?: string;
  start_ts: string;
  duration_min: number;
  recurrence?: 'none' | 'weekly' | 'fortnightly' | 'monthly';
  recurrence_count?: number;
  until_date?: string;
  note?: string;
  reminder_offsets?: number[];
}

export interface CreateClientInput {
  name: string;
  phone: string;
  email?: string;
  notes?: string;
}
