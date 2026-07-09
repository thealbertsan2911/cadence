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

export interface Occurrence {
  id: string;
  appointment_id: string;
  occurrence_ts: string;
  status: string;
  gcal_event_id?: string;
  client_id?: string;
  service_id?: string;
  duration_min?: number;
  title?: string;
  client_name?: string;
  client_phone?: string;
  service_name?: string;
}

export interface Appointment {
  id: string;
  client_id: string;
  service_id: string;
  title: string;
  start_ts: string;
  duration_min: number;
  recurrence: string;
  recurrence_count: number;
  until_date?: string;
  note?: string;
  gcal_event_id?: string;
  updated_at: string;
  updated_source: string;
  client_name?: string;
  service_name?: string;
  occurrences?: Occurrence[];
  reminder_rules?: ReminderRule[];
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
  status: string;
  sent_at?: string;
  ghl_message_id?: string;
  error?: string;
  occurrence_ts?: string;
  appointment_title?: string;
  service_name?: string;
}

export interface BusyBlock {
  start: string;
  end: string;
  title?: string;
  source?: string;
}
