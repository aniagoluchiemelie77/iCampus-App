import { useState } from 'react';

type PickerMode = 'date' | 'startTime' | 'endTime';

export const useDateTimePicker = () => {
  const [pickerMode, setPickerMode] = useState<PickerMode | null>(null);
  
  const formatDate = (date: Date) => date.toISOString().split('T')[0];
  // Keep storage and API values in 24-hour HH:mm format. The native picker
  // is configured with AM/PM display, while this stable format remains
  // independent of the device locale.
  const formatTime = (date: Date) =>
    `${String(date.getHours()).padStart(2, '0')}:${String(
      date.getMinutes(),
    ).padStart(2, '0')}`;

  const showPicker = (mode: PickerMode) => setPickerMode(mode);
  const hidePicker = () => setPickerMode(null);

  return {
    pickerMode,
    showPicker,
    hidePicker,
    formatDate,
    formatTime,
  };
};