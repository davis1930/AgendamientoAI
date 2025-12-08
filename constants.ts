import { Professional, Booking, User } from './types';

// Mock Admins
export const MOCK_ADMIN: User = {
  uid: 'admin-001',
  email: 'ingenieria@clinica.com',
  role: 'admin',
  name: 'Ingeniería Admin'
};

// Mock Professionals
export const MOCK_PROFESSIONALS: Professional[] = [
  {
    uid: 'pro-001',
    name: 'Dr. Juan Pérez',
    specialty: 'Odontología General',
    email: 'juan.perez@clinica.com',
    workDays: [1, 2, 3, 4, 5], // Mon-Fri
    schedules: {
      morning: { start: '08:00', end: '12:00' },
      afternoon: { start: '14:00', end: '18:00' }
    },
    appointmentDuration: 30,
    googleCalendarConnected: true,
    createdBy: 'admin-001'
  },
  {
    uid: 'pro-002',
    name: 'Dra. María Lopez',
    specialty: 'Ortodoncia',
    email: 'maria.lopez@clinica.com',
    workDays: [1, 3, 5], // Mon, Wed, Fri
    schedules: {
      morning: { start: '09:00', end: '13:00' },
      afternoon: { start: '15:00', end: '19:00' }
    },
    appointmentDuration: 30,
    googleCalendarConnected: false,
    createdBy: 'admin-001'
  }
];

// Mock Bookings
export const MOCK_BOOKINGS: Booking[] = [
  {
    id: 'booking-101',
    professionalId: 'pro-001',
    professionalName: 'Dr. Juan Pérez',
    userName: 'Carlos Cliente',
    userPhone: '555-0101',
    userDocumentId: '1001001',
    date: new Date().toISOString().split('T')[0],
    startTime: '09:00',
    endTime: '09:30',
    status: 'confirmed'
  },
  {
    id: 'booking-102',
    professionalId: 'pro-002',
    professionalName: 'Dra. María Lopez',
    userName: 'Ana Paciente',
    userPhone: '555-0202',
    userDocumentId: '1002002',
    date: new Date(Date.now() + 86400000).toISOString().split('T')[0], // Tomorrow
    startTime: '16:00',
    endTime: '16:30',
    status: 'confirmed'
  }
];