interface GhlSendSmsInput {
  phone: string;
  message: string;
  appointmentId: string;
  occurrenceId: string;
}

interface GhlSmsResponse {
  success: boolean;
  messageId?: string;
  error?: string;
}

export async function sendSms(input: GhlSendSmsInput): Promise<GhlSmsResponse> {
  const apiKey = process.env.GHL_API_KEY;
  const locationId = process.env.GHL_LOCATION_ID;

  if (!apiKey || !locationId) {
    return { success: false, error: 'GHL_API_KEY or GHL_LOCATION_ID not configured' };
  }

  try {
    const response = await fetch(
      `https://rest.gohighlevel.com/v1/messages/send`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
          type: 'SMS',
          contact: input.phone,
          message: input.message,
          scheduled: false,
          locationId,
        }),
      }
    );

    if (!response.ok) {
      const errBody = await response.text();
      return { success: false, error: `GHL API error ${response.status}: ${errBody}` };
    }

    const data: any = await response.json();
    return { success: true, messageId: data.id || data.messageId };
  } catch (err: any) {
    return { success: false, error: err.message || 'Unknown GHL error' };
  }
}

export function buildReminderMessage(
  clientName: string,
  serviceName: string,
  date: string,
  time: string
): string {
  const firstName = clientName.split(' ')[0];
  return `Hi ${firstName}, reminder: your ${serviceName} appointment is on ${date} at ${time}. Reply to reschedule.`;
}
