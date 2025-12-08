export type Role = 'admin' | 'professional' | 'patient';

export interface User {
  uid: string;
  email: string;
  role: Role;
  name?: string;
}

export interface Schedule {
  start: string; // HH:mm
  end: string;   // HH:mm
}

export interface WorkDaySchedule {
  morning: Schedule;
  afternoon: Schedule;
}

export interface Professional {
  uid: string;
  name: string;
  specialty: string;
  email: string;
  workDays: number[]; // 0 = Sunday, 1 = Monday, etc.
  schedules: WorkDaySchedule;
  appointmentDuration: number; // in minutes (e.g. 30, 60)
  googleCalendarConnected: boolean;
  createdBy: string; // admin uid
}

export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  professionalId: string;
  professionalName: string; // Denormalized for UI convenience
  userName: string;
  userPhone: string;
  userDocumentId: string; // Added document ID
  date: string; // ISO Date YYYY-MM-DD
  startTime: string; // HH:mm
  endTime: string; // HH:mm
  status: BookingStatus;
}

// Chat Types
export interface Message {
  id: string;
  text: string;
  sender: 'bot' | 'user';
  type: 'text' | 'options' | 'date-picker' | 'input';
  options?: { label: string; value: any }[];
  timestamp: number;
}