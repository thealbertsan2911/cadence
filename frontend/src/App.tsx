import { useState, useCallback } from 'react';
import NavBar from './components/NavBar';
import CalendarView from './components/WeekView';
import BookingPanel from './components/BookingPanel';
import { api } from './utils/api';
import { Occurrence, Client, BusyBlock } from './utils/types';

export default function App() {
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingAppointment, setEditingAppointment] = useState<any>(null);
  const [selectedSlot, setSelectedSlot] = useState<{ start: Date; end: Date } | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleSlotClick = useCallback((start: Date, end: Date) => {
    setSelectedSlot({ start, end });
    setEditingAppointment(null);
    setPanelOpen(true);
  }, []);

  const handleAppointmentClick = useCallback(async (occurrence: Occurrence) => {
    try {
      const appt = await api.getAppointment(occurrence.appointment_id);
      setEditingAppointment(appt);
      setSelectedSlot(null);
      setPanelOpen(true);
    } catch {
      setPanelOpen(false);
    }
  }, []);

  const handleClose = useCallback(() => {
    setPanelOpen(false);
    setEditingAppointment(null);
    setSelectedSlot(null);
  }, []);

  const handleSaved = useCallback(() => {
    setRefreshKey(k => k + 1);
    handleClose();
  }, [handleClose]);

  return (
    <div>
      <NavBar />
      <CalendarView
        key={refreshKey}
        onSlotClick={handleSlotClick}
        onAppointmentClick={handleAppointmentClick}
      />
      {panelOpen && (
        <BookingPanel
          editAppointment={editingAppointment}
          selectedSlot={selectedSlot}
          onClose={handleClose}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
