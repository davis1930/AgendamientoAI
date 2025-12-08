import { 
  collection, 
  getDocs, 
  doc, 
  setDoc, 
  addDoc, 
  getDoc, 
  query, 
  where, 
  deleteDoc,
  Timestamp,
  updateDoc
} from 'firebase/firestore';
import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signInAnonymously, 
  signOut,
  signInWithPopup,
  GoogleAuthProvider,
  sendPasswordResetEmail,
  getAuth
} from 'firebase/auth';
import type { User as FirebaseUser } from 'firebase/auth'; // Type-only import
import { db, auth, googleProvider } from '../firebaseConfig';
import { Professional, Booking, User, Schedule } from '../types';
import { MOCK_ADMIN, MOCK_PROFESSIONALS } from '../constants';

// CLAVE MAESTRA para registrar administradores
const MASTER_KEY = "INGENIERIA2024"; 

// --- Helpers ---
const generateTimeSlots = (start: string, end: string, durationMinutes: number): string[] => {
  const slots: string[] = [];
  const [startHour, startMin] = start.split(':').map(Number);
  const [endHour, endMin] = end.split(':').map(Number);
  
  let current = new Date();
  current.setHours(startHour, startMin, 0, 0);
  
  const endTime = new Date();
  endTime.setHours(endHour, endMin, 0, 0);

  // Safety check
  const safeDuration = durationMinutes < 15 ? 30 : durationMinutes;

  while (current < endTime) {
    // Manual formatting to avoid locale issues (e.g. AM/PM)
    const h = current.getHours().toString().padStart(2, '0');
    const m = current.getMinutes().toString().padStart(2, '0');
    slots.push(`${h}:${m}`);
    
    current.setMinutes(current.getMinutes() + safeDuration);
  }
  return slots;
};

export const Api = {
  // --- SYSTEM INITIALIZATION ---
  
  initializeSystem: async (): Promise<boolean> => {
    try {
      // Real check to Firestore
      const healthRef = doc(db, '_system', 'healthcheck');
      await setDoc(healthRef, { 
        lastCheck: new Date().toISOString(),
        status: 'online' 
      });

      const adminCheck = await getDoc(doc(db, 'users', MOCK_ADMIN.uid));
      
      if (!adminCheck.exists()) {
        // Seeding initial data
        await setDoc(doc(db, 'users', MOCK_ADMIN.uid), MOCK_ADMIN);
        
        for (const pro of MOCK_PROFESSIONALS) {
          await setDoc(doc(db, 'users', pro.uid), {
            uid: pro.uid,
            name: pro.name,
            email: pro.email,
            role: 'professional'
          });
          
          await setDoc(doc(db, 'professionals', pro.uid), {
            ...pro,
            appointmentDuration: 30
          });
        }
      }
      return true;
    } catch (error: any) {
      console.error("Fallo en inicialización:", error);
      throw error;
    }
  },

  // --- GOOGLE AUTHENTICATION ---

  loginWithGoogle: async (): Promise<{ user: User | null; isNewUser: boolean; firebaseUser: FirebaseUser }> => {
    // Add scopes for Calendar access
    googleProvider.addScope('https://www.googleapis.com/auth/calendar');
    googleProvider.addScope('https://www.googleapis.com/auth/calendar.events');
    googleProvider.setCustomParameters({ prompt: 'select_account' });
    
    const result = await signInWithPopup(auth, googleProvider);
    const uid = result.user.uid;
    
    // Store access token in session storage for Real API calls (Frontend only approach)
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
        sessionStorage.setItem('google_access_token', credential.accessToken);
    }

    const userDoc = await getDoc(doc(db, 'users', uid));
    
    if (userDoc.exists()) {
      return { 
        user: userDoc.data() as User, 
        isNewUser: false, 
        firebaseUser: result.user 
      };
    } else {
      return { 
        user: null, 
        isNewUser: true, 
        firebaseUser: result.user 
      };
    }
  },

  finishGoogleRegistration: async (
    firebaseUser: FirebaseUser, 
    role: 'admin' | 'professional', 
    masterKey?: string
  ): Promise<User> => {
    
    if (role === 'admin' && masterKey !== MASTER_KEY) {
        throw new Error("Clave Maestra incorrecta.");
    }

    const uid = firebaseUser.uid;
    const email = firebaseUser.email || '';
    const name = firebaseUser.displayName || 'Usuario Google';

    const userDocData: User = { uid, email, name, role };
    await setDoc(doc(db, 'users', uid), userDocData);

    if (role === 'professional') {
      const newPro: Professional = {
        uid,
        name,
        email,
        specialty: 'General',
        workDays: [1, 2, 3, 4, 5],
        schedules: {
          morning: { start: '08:00', end: '12:00' },
          afternoon: { start: '14:00', end: '18:00' }
        },
        appointmentDuration: 30,
        googleCalendarConnected: true, 
        createdBy: 'google-oauth'
      };
      await setDoc(doc(db, 'professionals', uid), newPro);
    }
    return userDocData;
  },

  // --- TRADITIONAL AUTH ---

  register: async (data: { email: string; password: string; name: string; role: 'admin' | 'professional'; masterKey?: string }): Promise<User> => {
    if (data.role === 'admin' && data.masterKey !== MASTER_KEY) {
      throw new Error("Clave Maestra incorrecta.");
    }

    const userCredential = await createUserWithEmailAndPassword(auth, data.email, data.password);
    const uid = userCredential.user.uid;

    const userDocData: User = { uid, email: data.email, name: data.name, role: data.role };
    await setDoc(doc(db, 'users', uid), userDocData);

    if (data.role === 'professional') {
      const newPro: Professional = {
        uid,
        name: data.name,
        email: data.email,
        specialty: 'General',
        workDays: [1, 2, 3, 4, 5],
        schedules: {
          morning: { start: '08:00', end: '12:00' },
          afternoon: { start: '14:00', end: '18:00' }
        },
        appointmentDuration: 30,
        googleCalendarConnected: false,
        createdBy: 'self-register'
      };
      await setDoc(doc(db, 'professionals', uid), newPro);
    }
    
    return userDocData;
  },

  login: async (email: string, password: string): Promise<User> => {
    const userCredential = await signInWithEmailAndPassword(auth, email, password);
    const uid = userCredential.user.uid;
    
    const userDoc = await getDoc(doc(db, 'users', uid));

    if (userDoc.exists()) {
      return userDoc.data() as User;
    }

    // Fallback for older data structure
    const proDoc = await getDoc(doc(db, 'professionals', uid));
    if (proDoc.exists()) {
      const data = proDoc.data() as Professional;
      return { uid, email, role: 'professional', name: data.name };
    }

    await signOut(auth);
    throw new Error("ACCESO DENEGADO: Usuario no encontrado en la base de datos.");
  },

  logout: async () => {
    sessionStorage.removeItem('google_access_token');
    await signOut(auth);
  },

  // --- FIRESTORE: PROFESSIONALS ---

  getProfessionals: async (): Promise<Professional[]> => {
    const querySnapshot = await getDocs(collection(db, 'professionals'));
    return querySnapshot.docs.map(doc => ({
      uid: doc.id,
      ...doc.data()
    } as Professional));
  },

  getProfessionalById: async (uid: string): Promise<Professional | null> => {
    const docRef = doc(db, 'professionals', uid);
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { uid: docSnap.id, ...docSnap.data() } as Professional;
    }
    return null;
  },

  saveProfessional: async (pro: Professional): Promise<void> => {
    // No simulation delays. Direct write.
    const docRef = doc(db, 'professionals', pro.uid);
    await setDoc(docRef, pro, { merge: true });
    // Also update the User collection for name consistency
    await setDoc(doc(db, 'users', pro.uid), { name: pro.name }, { merge: true });
  },

  deleteProfessional: async (uid: string): Promise<void> => {
    await deleteDoc(doc(db, 'professionals', uid));
    await deleteDoc(doc(db, 'users', uid));
  },

  // --- FIRESTORE: BOOKINGS ---

  getBookings: async (user: User): Promise<Booking[]> => {
    let q;
    const bookingsRef = collection(db, 'bookings');
    if (user.role === 'admin') {
      q = query(bookingsRef);
    } else {
      q = query(bookingsRef, where('professionalId', '==', user.uid));
    }
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() } as Booking));
  },

  // --- LOGIC: SCHEDULING ---

  getAvailableSlots: async (professionalId: string, date: string): Promise<string[]> => {
    const proDoc = await getDoc(doc(db, 'professionals', professionalId));
    if (!proDoc.exists()) throw new Error("Professional not found");
    const pro = proDoc.data() as Professional;

    const dateObj = new Date(date + 'T12:00:00'); 
    const dayOfWeek = dateObj.getDay(); 

    if (!pro.workDays.includes(dayOfWeek)) {
      return []; 
    }

    const duration = pro.appointmentDuration || 30;

    const morningSlots = generateTimeSlots(pro.schedules.morning.start, pro.schedules.morning.end, duration);
    const afternoonSlots = generateTimeSlots(pro.schedules.afternoon.start, pro.schedules.afternoon.end, duration);
    const allSlots = [...morningSlots, ...afternoonSlots];

    const q = query(
      collection(db, 'bookings'), 
      where('professionalId', '==', professionalId),
      where('date', '==', date),
      where('status', '==', 'confirmed')
    );
    
    const querySnapshot = await getDocs(q);
    const busyStartTimes = querySnapshot.docs.map(d => (d.data() as Booking).startTime);

    return allSlots.filter(slot => !busyStartTimes.includes(slot));
  },

  // --- NEW: Check for duplicate active bookings ---
  checkActiveBooking: async (documentId: string): Promise<Booking | null> => {
    try {
        // Query by documentId and confirmed status
        const q = query(
            collection(db, 'bookings'), 
            where('userDocumentId', '==', documentId),
            where('status', '==', 'confirmed')
        );
        
        const snapshot = await getDocs(q);
        
        // Filter in memory for future dates (YYYY-MM-DD comparison works alphabetically)
        const today = new Date().toISOString().split('T')[0];
        
        // Ensure d.data() properties exist before access
        const activeBooking = snapshot.docs.map(d => ({id: d.id, ...d.data()} as Booking)).find(b => b.date && b.date >= today);
        
        return activeBooking || null;
    } catch (e) {
        console.error("Error checking active booking", e);
        return null;
    }
  },

  cancelBooking: async (bookingId: string): Promise<void> => {
    const bookingRef = doc(db, 'bookings', bookingId);
    // Option A: Delete it
    // await deleteDoc(bookingRef); 
    // Option B: Set status to cancelled (Better for history)
    await updateDoc(bookingRef, { status: 'cancelled' });
  },

  bookAppointment: async (
    professionalId: string, 
    slot: string, 
    userInfo: { name: string; phone: string; documentId: string }, 
    date: string
  ): Promise<Booking> => {
    
    // Auth Check Logic Wrapped
    try {
        if (!auth.currentUser) {
            await signInAnonymously(auth);
        }
    } catch (e: any) {
        console.error("Authentication Error:", e);
        if (e.code === 'auth/operation-not-allowed') {
            throw new Error("ERROR DE CONFIGURACIÓN: Debes habilitar 'Anónimo' en Firebase Console > Authentication > Sign-in method.");
        }
        throw new Error("Error de autenticación: " + e.message);
    }
    
    const proDoc = await getDoc(doc(db, 'professionals', professionalId));
    const proData = proDoc.data() as Professional;

    const [h, m] = slot.split(':').map(Number);
    const endDate = new Date();
    const duration = proData.appointmentDuration || 30;
    endDate.setHours(h, m + duration);
    const eh = endDate.getHours().toString().padStart(2, '0');
    const em = endDate.getMinutes().toString().padStart(2, '0');
    const endTime = `${eh}:${em}`;

    const newBooking: Omit<Booking, 'id'> = {
      professionalId,
      professionalName: proData.name,
      userName: userInfo.name,
      userPhone: userInfo.phone,
      userDocumentId: userInfo.documentId,
      date,
      startTime: slot,
      endTime,
      status: 'confirmed'
    };

    const docRef = await addDoc(collection(db, 'bookings'), newBooking);
    return { id: docRef.id, ...newBooking };
  },

  // --- REAL GOOGLE INTEGRATION ---

  connectGoogleCalendar: async (professionalId: string): Promise<boolean> => {
    // 1. Force a Re-Auth to get the scopes specifically
    googleProvider.addScope('https://www.googleapis.com/auth/calendar');
    googleProvider.addScope('https://www.googleapis.com/auth/calendar.events');
    googleProvider.setCustomParameters({ 
        prompt: 'consent',
        access_type: 'offline' // Request refresh token logic (managed by firebase internally usually)
    });

    const result = await signInWithPopup(auth, googleProvider);
    
    // 2. Save the credential in session for immediate use
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
        sessionStorage.setItem('google_access_token', credential.accessToken);
    }

    // 3. Update DB status
    const ref = doc(db, 'professionals', professionalId);
    await setDoc(ref, { googleCalendarConnected: true }, { merge: true });
    
    return true;
  },

  checkRealCalendarConnection: async (): Promise<string> => {
    // 1. Get Token
    const token = sessionStorage.getItem('google_access_token');
    
    if (!token) {
        throw new Error("No hay token de acceso. Por favor desconecta y conecta nuevamente la cuenta.");
    }

    // 2. REAL CALL to Google API
    try {
        const response = await fetch('https://www.googleapis.com/calendar/v3/users/me/calendarList', {
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });

        if (!response.ok) {
            if (response.status === 401) throw new Error("Token expirado. Conecta la cuenta nuevamente.");
            throw new Error(`Error de Google: ${response.statusText}`);
        }

        const data = await response.json();
        const primary = data.items.find((c: any) => c.primary);
        const email = primary ? primary.id : 'desconocido';

        return `✅ Conexión REAL y verificada con API de Google.\nCalendario principal: ${email}`;

    } catch (e: any) {
        throw new Error(e.message || "Fallo al conectar con Google API");
    }
  },

  // --- PASSWORD MANAGEMENT ---

  resetProfessionalPassword: async (uid: string): Promise<string> => {
    const userDoc = await getDoc(doc(db, 'users', uid));
    if (!userDoc.exists()) throw new Error("Usuario no encontrado.");
    const email = userDoc.data().email;
    if (!email) throw new Error("El usuario no tiene email registrado.");

    // REAL Firebase Password Reset
    await sendPasswordResetEmail(auth, email);
    return email;
  },
};