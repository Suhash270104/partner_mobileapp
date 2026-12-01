import { resetAutoOpen } from './workspaceLaunch';
import { accessTokenExpiring, captureTokens, clearTokens, credentialsFor, getRefreshToken, getSessionSnapshot, isNativeApp, needsLaunchRefresh, nativeHeaders, saveSessionSnapshot } from './sessionTokens';

const API_BASE_URL = process.env.EXPO_PUBLIC_API_BASE_URL?.trim().replace(/\/+$/, '');

export type PartnerRoleType = 'customer' | 'designer' | 'technician' | 'realtor' | 'merchant';
export type PartnerRoleStatus = 'pending' | 'active' | 'suspended' | 'rejected';

export interface PartnerRole {
  type: PartnerRoleType;
  status: PartnerRoleStatus;
}

export interface PartnerProfile {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  profileImage?: string;
  companyName?: string;
}

export interface PartnerUser {
  id: string;
  email: string | null;
  phone: string | null;
  activeRole?: PartnerRoleType;
  roles: PartnerRole[];
  profiles: Partial<Record<PartnerRoleType, PartnerProfile>>;
}

export interface PartnerSession {
  user: PartnerUser | null;
  activeRole?: PartnerRoleType;
}

export interface PartnerNotificationPreferences {
  bookings: boolean;
  studio: boolean;
  leads: boolean;
  proposals: boolean;
  messages: boolean;
  marketplace: boolean;
  security: boolean;
}

export interface PartnerDevice {
  sessionId: string; deviceId?: string | null; userAgent?: string | null; ip?: string | null; activeRole?: string | null;
  createdAt?: string; lastUsedAt?: string; expiresAt?: string;
}

export interface MerchantStatus {
  success: boolean;
  isMerchant: boolean;
  isOwner: boolean;
  canAccessDashboard: boolean;
  storeRole: string | null;
  accessBlockedReason: string | null;
  merchant: {
    id: string;
    storeName: string;
    approvalStatus: string;
  } | null;
}

export interface TechnicianService {
  _id: string;
  title: string;
}
export interface TechnicianServiceSection {
  _id: string | null;
  name: string;
  items: TechnicianService[];
}
export interface TechnicianServiceCategory {
  key: string;
  name: string;
  sections: TechnicianServiceSection[];
}

export interface TechnicianProfileRecord {
  id?: string;
  _id?: string;
  name: string;
  email: string;
  phone: string;
  type: 'KN_CERTIFIED' | 'INDEPENDENT';
  city: string;
  categories: string[];
  experienceYears?: number;
  servicesOffered: (string | { _id: string })[];
  categoryExpertise: {
    categoryKey: string;
    experienceYears: number;
    note?: string;
    status?: string;
    rejectionReason?: string;
    proofs?: { url: string; label?: string }[];
  }[];
  coordinates?: { lat: number | null; lng: number | null };
  baseAddress?: string;
  baseAccuracyM?: number | null;
  serviceRadiusKm?: number;
  equipmentChecklist?: string[];
  bio?: string;
  profilePhoto?: string;
  liveSelfieUrl?: string;
  availabilitySlots?: { dayOfWeek: number; slots: string[] }[];
  isOnline?: boolean;
  currentStatus?: 'AVAILABLE' | 'BUSY' | 'OFF_DUTY';
  rating?: number;
  totalReviews?: number;
  responseRatePercent?: number;
  jobsCompleted?: number;
  earningsTotal?: number;
  earningsPending?: number;
  onboardingSubmittedAt?: string | null;
  rejectionReason?: string;
  bankDetails?: { accountNumber?: string; ifscCode?: string; upiId?: string };
  documents?: {
    skillCertificationUrl?: string;
    addressProof?: { type: string | null; documentNumber?: string; documentUrl?: string };
  };
  verificationStatus?: string;
  kycStatus?: string;
}

export interface TechnicianBookingRecord {
  // Set once the technician has said they reached the address; the customer's arrival code is sent then.
  technicianReachedAt?: string | null;
  id?: string;
  _id?: string;
  bookingNumber?: string;
  status: string;
  serviceCategory?: string;
  serviceSnapshot?: { title?: string };
  scheduledDate?: string;
  scheduledSlot?: string;
  customerDetails?: {
    name?: string;
    phone?: string;
    address?: {
      flatNo?: string;
      landmark?: string;
      street?: string;
      locality?: string;
      city?: string;
      pincode?: string;
      lat?: number | null;
      lng?: number | null;
    };
  };
  pricing?: {
    totalAmount?: number;
    balanceDue?: number;
    paymentStatus?: string;
  };
  problemDescription?: string;
  candidateTechnicianQueue?: { technicianId?: string; status?: string; assignedAt?: string }[];
  jobDocumentation?: {
    beforePhotos?: JobPhoto[];
    afterPhotos?: JobPhoto[];
    workSummaryNote?: string;
  };
  diagnosisAddons?: { discoveredIssue?: string; totalAddonPrice?: number; status?: string }[];
  completedAt?: string;
  updatedAt?: string;
}

/** Stored images are AVIF, which many Android phones cannot show in a native <Image>. For those, ask the
 * server for a JPEG copy of the same picture. Anything else is returned unchanged. */
export function jpegSafeUrl(absolute: string, width = 900): string {
  if (API_BASE_URL && /\.avif(\?|$)/i.test(absolute) && !absolute.startsWith(API_BASE_URL)) {
    return `${API_BASE_URL}/images/jpeg?w=${width}&url=${encodeURIComponent(absolute)}`;
  }
  return absolute;
}

/** Photo URLs may come back relative or protocol-relative; make them loadable by <Image>. */
export function resolveMediaUrl(url?: string | null, width = 900): string {
  const value = (url || '').trim();
  if (!value) return '';
  if (/^(data:|file:|content:)/i.test(value)) return value;
  let absolute: string;
  if (/^https?:/i.test(value)) absolute = value;
  else if (value.startsWith('//')) absolute = `https:${value}`;
  else absolute = `${API_BASE_URL || ''}${value.startsWith('/') ? '' : '/'}${value}`;
  return jpegSafeUrl(absolute, width);
}

export interface JobPhoto {
  imageId?: string;
  url: string;
}

export type JobPhotoPhase = 'before' | 'after';
export type CollectionMethod = 'CASH_ON_SERVICE' | 'UPI_QR';

export const TECHNICIAN_CANCEL_REASONS: { code: string; label: string }[] = [
  { code: 'PERSONAL_EMERGENCY', label: 'Personal emergency' },
  { code: 'VEHICLE_BREAKDOWN', label: 'Vehicle broke down' },
  { code: 'PREVIOUS_JOB_OVERRAN', label: 'My previous job is running late' },
  { code: 'TOO_FAR', label: 'Too far to reach in time' },
  { code: 'NOT_MY_SKILL', label: "This job needs skills I don't have" },
  { code: 'CUSTOMER_UNREACHABLE', label: "I can't reach the customer" },
  { code: 'OTHER', label: 'Other reason' },
];

// Mirrors backend/config/serviceSlots.js, the weekly slot vocabulary for KN Certified technicians.
export const SERVICE_SLOT_OPTIONS = ['9:00 AM - 11:00 AM', '11:00 AM - 1:00 PM', '2:00 PM - 4:00 PM', '4:00 PM - 6:00 PM'];
export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export interface TechnicianEarningsRecord {
  earningsTotal: number;
  earningsPending: number;
  jobsCompleted: number;
  recentJobs: {
    _id?: string;
    bookingNumber?: string;
    pricing?: { totalAmount?: number; taxAmount?: number; paymentStatus?: string };
    updatedAt?: string;
    serviceCategory?: string;
    technicianPayout: number;
  }[];
}

export type TechnicianKycStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'IN_REVIEW' | 'EXPIRED' | 'EXEMPT';
export type KycSupportReason = 'id_not_accepted' | 'name_mismatch' | 'document_quality' | 'other';

export interface TechnicianKycState {
  status: TechnicianKycStatus;
  sessionId: string;
  declineCount: number;
  attemptLimit: number;
  attemptsRemaining: number;
  declineReasons: string[];
  nameMatch: 'MATCH' | 'MISMATCH' | 'UNKNOWN';
  documentName: string;
  expiryDate: string | null;
  verifiedAt: string | null;
  decidedAt: string | null;
  verificationStatus: 'PENDING' | 'VERIFIED' | 'REJECTED';
  setupIncomplete: boolean;
}

export interface TechnicianKycSupportTicket {
  ticketId: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  createdAt?: string;
}

export const KYC_SUPPORT_REASONS: { value: KycSupportReason; label: string }[] = [
  { value: 'id_not_accepted', label: "My ID wasn't accepted" },
  { value: 'name_mismatch', label: "The name on my ID doesn't match" },
  { value: 'document_quality', label: 'Photo or document quality issue' },
  { value: 'other', label: 'Something else' },
];

/** Shown whenever the server (or the proxy in front of it) refuses a file for being too large: HTTP 413. */
export const FILE_TOO_LARGE = 'This file is too large to upload. Please choose a smaller image or reduce its size (for example under 2 MB) and try again.';

/** The backend refuses unapproved studios with 403 DESIGNER_NOT_APPROVED. Say so plainly instead of showing a raw error. */
export function isNotApprovedError(error: unknown): boolean {
  return error instanceof PartnerApiError && error.status === 403 && (error.code === 'DESIGNER_NOT_APPROVED' || /not approved|approval/i.test(error.message));
}
const rethrowIfNotApproved = (action: string) => (error: unknown): never => {
  if (isNotApprovedError(error)) throw new PartnerApiError(`Your studio is still under review. Once KraftNex approves it you can ${action}.`, 403, 'DESIGNER_NOT_APPROVED');
  throw error;
};

export class PartnerApiError extends Error {
  constructor(message: string, readonly status: number, readonly code?: string, readonly data?: unknown) {
    super(message);
    this.name = 'PartnerApiError';
  }
}

// Renews the session. Only ONE refresh runs at a time: the backend rotates the refresh token on every
// use and revokes the whole session if a token that was already used is presented again, so several
// requests whose access token expires together must share a single refresh, never each send their own.
let refreshInFlight: Promise<void> | null = null;
function refreshSession(): Promise<void> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      // A phone sends its stored refresh token in the body; the browser sends its refresh cookie.
      const refreshToken = await getRefreshToken();
      if (isNativeApp && !refreshToken) throw new PartnerApiError('Please sign in again.', 401, 'AUTH_SESSION_EXPIRED');
      await request('/v1/auth/refresh', { method: 'POST', body: JSON.stringify(isNativeApp ? { refreshToken } : {}) }, true);
    })()
      .catch((error) => {
        // "Just refreshed by another request": the new tokens are already stored, so carry on.
        if (error instanceof PartnerApiError && error.status === 409 && error.code === 'AUTH_REFRESH_RACE') return;
        // 409: another request just rotated this token and its new pair is already stored. Keep it.
        if (error instanceof PartnerApiError && error.status === 409) return;
        // A rejected refresh token (401/403) means the session is over; forget it so the app shows sign-in instead of looping.
        // A network failure is NOT a rejection: the session stays, and the next request tries again.
        if (error instanceof PartnerApiError && [401, 403].includes(error.status)) void clearTokens();
        throw error;
      })
      .finally(() => { refreshInFlight = null; });
  }
  return refreshInFlight;
}

async function uploadFormData<T>(path: string, formData: FormData, skipRefresh: boolean): Promise<T> {
  if (!API_BASE_URL) {
    throw new PartnerApiError('The partner app is not connected. Set EXPO_PUBLIC_API_BASE_URL in its environment.', 0, 'API_URL_MISSING');
  }
  const sessionHeaders = await nativeHeaders();

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}${path}`);
    xhr.withCredentials = credentialsFor(path) === 'include';
    xhr.timeout = 120000;
    xhr.setRequestHeader('Accept', 'application/json');
    Object.entries(sessionHeaders).forEach(([name, value]) => xhr.setRequestHeader(name, value));
    xhr.onload = () => {
      let body: Record<string, unknown> = {};
      try {
        body = JSON.parse(xhr.responseText) as Record<string, unknown>;
      } catch {
        body = {};
      }

      if (xhr.status === 401 && !skipRefresh) {
        void refreshSession()
          .then(() => uploadFormData<T>(path, formData, true))
          .then(resolve, reject);
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new PartnerApiError(
          xhr.status === 413 ? FILE_TOO_LARGE : typeof body.message === 'string' ? body.message : `Kraftnex request failed (${xhr.status}).`,
          xhr.status,
          typeof body.code === 'string' ? body.code : undefined,
        ));
        return;
      }
      resolve(body as T);
    };
    xhr.onerror = () => reject(new PartnerApiError(
      `Could not reach Kraftnex for POST ${path}. Check that your phone and computer can reach the configured API.`,
      0,
      'NETWORK',
    ));
    xhr.ontimeout = () => reject(new PartnerApiError('The document upload timed out. Check your connection and try again.', 0, 'TIMEOUT'));
    xhr.onabort = () => reject(new PartnerApiError('The document upload was canceled.', 0, 'ABORTED'));
    xhr.send(formData);
  });
}

async function request<T>(path: string, init: RequestInit = {}, skipRefresh = false): Promise<T> {
  if (!API_BASE_URL) {
    throw new PartnerApiError('The partner app is not connected. Set EXPO_PUBLIC_API_BASE_URL in its environment.', 0, 'API_URL_MISSING');
  }

  // Renew an access token that is about to lapse BEFORE sending, so people do not pay a wasted 401 round trip every 15 minutes.
  // Auth-flow calls never trigger or wait for a refresh.
  if (!skipRefresh && !path.startsWith('/v1/auth/') && !path.startsWith('/auth/') && accessTokenExpiring()) {
    try { await refreshSession(); } catch { /* a rejected session is handled by the 401 path below; a network error just retries later */ }
  }

  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (isFormData && init.body instanceof FormData) {
    return uploadFormData<T>(path, init.body, skipRefresh);
  }
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      credentials: credentialsFor(path),
      headers: { Accept: 'application/json', ...(!isFormData ? { 'Content-Type': 'application/json' } : {}), ...(await nativeHeaders()), ...init.headers },
    });
  } catch (error) {
    const detail = error instanceof Error && error.message ? ` ${error.message}` : '';
    throw new PartnerApiError(
      `Could not reach Kraftnex for ${init.method || 'GET'} ${path}.${detail} Check that your phone and computer can reach the configured API.`,
      0,
      'NETWORK',
    );
  }

  if (response.status === 401 && !skipRefresh && !path.startsWith('/v1/auth/login') && !path.startsWith('/v1/auth/refresh')) {
    await refreshSession();
    return request<T>(path, init, true);
  }

  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new PartnerApiError(response.status === 413 ? FILE_TOO_LARGE : body?.message || `Kraftnex request failed (${response.status}).`, response.status, body?.code, body?.data ?? body);
  await captureTokens(body);
  return body as T;
}

export const partnerApi = {
  session: async () => {
    // First check of this app run: renew once so the 30-day idle window slides forward and the access token's expiry is known.
    // Offline, this fails quietly and the saved account is kept.
    if (needsLaunchRefresh()) { try { await refreshSession(); } catch { /* handled by the checks below */ } }
    const current = await request<PartnerSession>('/v1/auth/session');
    if (current.user) { void saveSessionSnapshot({ user: current.user, activeRole: current.activeRole }); return current; }
    // The 15-minute access token reads as "nobody is signed in" (HTTP 200, user: null), not a 401, so
    // the usual refresh-on-401 never runs. Renew once before treating the person as signed out; with no
    // refresh token this fails harmlessly and the answer stays "signed out".
    try {
      await refreshSession();
    } catch (error) {
      // Only a rejected refresh token means "signed out". A dropped connection or a server hiccup must surface as an error
      // (with Try again) so a signed-in person is never shown a "please log in" screen because of it.
      if (error instanceof PartnerApiError && (error.status === 0 || error.status >= 500)) throw error;
      return current;
    }
    const renewed = await request<PartnerSession>('/v1/auth/session');
    if (renewed.user) void saveSessionSnapshot({ user: renewed.user, activeRole: renewed.activeRole });
    return renewed;
  },
  /** The last confirmed account, for an instant first paint and for offline starts. Never a credential. */
  cachedSession: async (): Promise<PartnerSession | null> => {
    const saved = await getSessionSnapshot();
    return saved?.user ? { user: saved.user as PartnerUser, activeRole: saved.activeRole as PartnerRoleType | undefined } : null;
  },
  devices: () => request<{ sessions: PartnerDevice[] }>('/v1/auth/sessions'),
  revokeDevice: (sessionId: string) => request<{ message?: string }>(`/v1/auth/sessions/${encodeURIComponent(sessionId)}`, { method: 'DELETE' }),
  logoutEverywhere: async () => {
    try { return await request<{ message?: string }>('/v1/auth/logout-all', { method: 'POST', body: '{}' }); }
    finally { await clearTokens(); resetAutoOpen(); }
  },
  forgotPassword: (email: string) => request<{ message: string }>('/v1/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  }, true),
  logout: async () => {
    // Stop pushes to this phone while the session is still valid; never let it block signing out.
    try { await Promise.race([(await import('./partnerPush')).unregisterPartnerDevicePush(), new Promise(resolve => setTimeout(resolve, 4000))]); } catch { /* best effort */ }
    const refreshToken = await getRefreshToken();
    try {
      return await request<{ message: string }>('/v1/auth/logout', { method: 'POST', body: JSON.stringify(refreshToken ? { refreshToken } : {}) }, true);
    } finally {
      // Whatever the server said, this phone is signed out.
      await clearTokens();
      resetAutoOpen();
    }
  },
  merchantStatus: () => request<MerchantStatus>('/marketplace/merchant/auth/status'),
  sendTechnicianOtp: (phone: string) => request<{ message: string }>('/technician/send-otp', {
    method: 'POST', body: JSON.stringify({ phone, intent: 'register' }),
  }, true),
  verifyTechnicianOtp: (phone: string, otp: string, pushToken?: string | null) => request<{
    exists: boolean;
    phone: string;
    phoneVerificationToken: string;
    technician?: { id?: string; _id?: string; name?: string; email?: string; phone?: string; profilePhoto?: string; city?: string; bio?: string };
  }>('/technician/verify-otp', { method: 'POST', body: JSON.stringify({ phone, otp, pushToken }) }, true),
  technicianServiceCatalog: () => request<{ categories: TechnicianServiceCategory[] }>('/services/catalog'),
  reverseGeocode: (lat: number, lng: number) => request<{ address?: { formattedAddress?: string; locality?: string; city?: string } }>(`/services/geocode/reverse?lat=${encodeURIComponent(lat)}&lng=${encodeURIComponent(lng)}`),
  forwardGeocode: (address: string) => request<{ lat: number; lng: number; formattedAddress: string }>(`/services/geocode/forward?address=${encodeURIComponent(address)}`),
  registerTechnician: (payload: Record<string, unknown>) => request<{ technician: { id?: string; _id?: string } }>('/technician/register', {
    method: 'POST', body: JSON.stringify(payload),
  }, true),
  technicianProfile: () => request<{ technician: TechnicianProfileRecord }>('/technician/profile'),
  technicianKycStatus: () => request<{
    kyc: TechnicianKycState;
    support: TechnicianKycSupportTicket | null;
    configured: boolean;
  }>('/kyc/status'),
  createTechnicianKycSession: () => request<{ url: string; sessionId: string; reused: boolean }>('/kyc/session', {
    method: 'POST',
    // returnTo: 'app' makes Didit finish on a page that opens this app again, not the website's result page.
    body: JSON.stringify({ returnTo: 'app' }),
  }),
  syncTechnicianKyc: (sessionId?: string) => request<{ action: string; kyc: TechnicianKycState }>('/kyc/sync', {
    method: 'POST',
    body: JSON.stringify(sessionId ? { sessionId } : {}),
  }),
  submitTechnicianKycSupportRequest: (input: { reason: KycSupportReason; message: string }) => request<{
    ticketId: string;
    status: TechnicianKycSupportTicket['status'];
    duplicate: boolean;
  }>('/kyc/support-request', {
    method: 'POST',
    body: JSON.stringify(input),
  }),
  updateTechnicianAvailability: (isOnline: boolean, currentStatus?: TechnicianProfileRecord['currentStatus']) => request<{ technician: TechnicianProfileRecord }>('/technician/status', {
    method: 'PATCH',
    body: JSON.stringify({ isOnline, ...(currentStatus ? { currentStatus } : {}) }),
  }),
  technicianIncomingJob: () => request<{ booking: TechnicianBookingRecord | null; bookings?: TechnicianBookingRecord[] }>('/technician/jobs/incoming'),
  technicianActiveJobs: () => request<{ bookings: TechnicianBookingRecord[] }>('/technician/jobs/active'),
  technicianJobHistory: () => request<{ bookings: TechnicianBookingRecord[] }>('/technician/jobs/history'),
  technicianEarnings: () => request<TechnicianEarningsRecord>('/technician/earnings'),
  respondToTechnicianJob: (bookingId: string, action: 'accept' | 'reject') => request<{ message: string; booking?: TechnicianBookingRecord }>(`/technician/jobs/${encodeURIComponent(bookingId)}/respond`, {
    method: 'POST',
    body: JSON.stringify({ action }),
  }),
  startTechnicianTravel: (bookingId: string) => request<{ booking: TechnicianBookingRecord }>(`/technician/jobs/${encodeURIComponent(bookingId)}/start-travel`, {
    method: 'PATCH',
    body: '{}',
  }),
  markTechnicianReached: (bookingId: string, position: { lat: number; lng: number }) => request<{ booking: TechnicianBookingRecord }>(`/technician/jobs/${encodeURIComponent(bookingId)}/reached`, {
    method: 'PATCH', body: JSON.stringify(position),
  }),
  markTechnicianArrived: (bookingId: string, input: { otp: string; selfieUrl: string; lat?: number; lng?: number }) => request<{ booking: TechnicianBookingRecord }>(`/technician/jobs/${encodeURIComponent(bookingId)}/arrived`, {
    method: 'PATCH', body: JSON.stringify(input),
  }),
  startTechnicianWork: (bookingId: string) => request<{ booking: TechnicianBookingRecord }>(`/technician/jobs/${encodeURIComponent(bookingId)}/start-work`, {
    method: 'PATCH', body: '{}',
  }),
  initTechnicianJobPhoto: (bookingId: string, input: { phase: JobPhotoPhase; fileName: string; fileType: string; fileSize?: number }) => request<{ imageId: string; uploadUrl: string }>(`/technician/jobs/${encodeURIComponent(bookingId)}/photos/init`, {
    method: 'POST', body: JSON.stringify(input),
  }),
  completeTechnicianJobPhoto: (bookingId: string, imageId: string, input: { phase: JobPhotoPhase; lat: number | null; lng: number | null }) => request<{ booking: TechnicianBookingRecord }>(`/technician/jobs/${encodeURIComponent(bookingId)}/photos/${encodeURIComponent(imageId)}/complete`, {
    method: 'POST', body: JSON.stringify(input),
  }),
  markTechnicianWorkDone: (bookingId: string, workSummaryNote?: string) => request<{ booking: TechnicianBookingRecord }>(`/technician/jobs/${encodeURIComponent(bookingId)}/mark-work-done`, {
    method: 'PATCH', body: JSON.stringify(workSummaryNote ? { workSummaryNote } : {}),
  }),
  submitTechnicianDiagnosisAddon: (bookingId: string, input: { discoveredIssue: string; suggestedFix: string; partName: string; partPrice: number; laborPrice: number }) => request<{ booking: TechnicianBookingRecord }>(`/technician/jobs/${encodeURIComponent(bookingId)}/diagnosis-addon`, {
    method: 'POST', body: JSON.stringify(input),
  }),
  completeTechnicianJob: (bookingId: string, input: { otp: string; collected?: { method: CollectionMethod; amount: number } }) => request<{ booking: TechnicianBookingRecord }>(`/technician/jobs/${encodeURIComponent(bookingId)}/complete`, {
    method: 'PATCH', body: JSON.stringify(input),
  }),
  cancelTechnicianJob: (bookingId: string, reasonCode: string, note: string) => request<{ message: string }>(`/technician/jobs/${encodeURIComponent(bookingId)}/cancel`, {
    method: 'POST', body: JSON.stringify({ reasonCode, note }),
  }),
  updateTechnicianLocation: (input: { lat: number; lng: number; accuracy?: number }) => request<{ recorded: boolean }>('/technician/location', {
    method: 'PATCH', body: JSON.stringify(input),
  }),
  // `app` tells the backend which app this phone token belongs to, so a partner-only alert is not also
  // delivered to the customer app of someone who holds both kinds of account.
  getNotificationPreferences: () => request<{ success: boolean; preferences: PartnerNotificationPreferences }>('/notifications/preferences'),
  updateNotificationPreferences: (patch: Partial<Omit<PartnerNotificationPreferences, 'security'>>) => request<{ success: boolean; preferences: PartnerNotificationPreferences }>('/notifications/preferences', {
    method: 'PUT', body: JSON.stringify(patch),
  }),
  registerPushToken: (token: string, platform: 'android' | 'ios') => request<{ success: boolean }>('/ai/push-token', {
    method: 'POST', body: JSON.stringify({ token, platform, app: 'partner' }),
  }),
  unregisterPushToken: (token: string) => request<{ success: boolean }>('/ai/push-token', {
    method: 'DELETE', body: JSON.stringify({ token }),
  }),
  submitTechnicianOnboarding: () => request<{ ok: boolean; alreadySubmitted?: boolean; submittedAt?: string }>('/technician/onboarding/submit', {
    method: 'POST', body: '{}',
  }),
  updateTechnicianProfile: (payload: Record<string, unknown>) => request<{ technician: TechnicianProfileRecord }>('/technician/profile', {
    method: 'PATCH', body: JSON.stringify(payload),
  }),
  uploadTechnicianDocument: (file: { uri: string; name: string; mimeType: string }) => {
    const body = new FormData();
    body.append('file', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
    return request<{ url: string }>('/technician/profile/document', { method: 'POST', body });
  },
  saveTechnicianExpertise: (payload: Record<string, unknown>) => request<{
    categories: string[];
    servicesOffered: (string | { _id: string })[];
    categoryExpertise: TechnicianProfileRecord['categoryExpertise'];
  }>('/technician/expertise', { method: 'PUT', body: JSON.stringify(payload) }),
  recordPartnerLegalConsent: (context: string) => request<{ ok: boolean; acceptedAt: string; policyVersion: string }>('/consent/legal', {
    method: 'POST',
    body: JSON.stringify({ audience: 'partner', context, policyVersion: '2026-10-22', source: 'partner' }),
  }),
  accountRegisterSendOtp: (email: string, phone: string) => request<{ message?: string; resendAfterSeconds?: number }>('/customer/register/send-otp', {
    method: 'POST', body: JSON.stringify({ email, phone }),
  }, true),
  accountRegisterVerifyOtp: (phone: string, otp: string) => request<{ exists?: boolean; phoneVerificationToken: string }>('/customer/register/verify-otp', {
    method: 'POST', body: JSON.stringify({ phone, otp }),
  }, true),
  accountRegister: (payload: { name: string; email: string; phone: string; password: string; phoneVerificationToken: string }) => request<{ message?: string }>('/customer/register', {
    method: 'POST', body: JSON.stringify({ ...payload, website: '' }),
  }, true),
  studioDashboard: () => request<StudioDashboardResponse>('/dashboard/professional'),
  updateStudioProfile: (payload: Record<string, unknown>) => request<Record<string, unknown>>('/professional/profile', { method: 'PUT', body: JSON.stringify(payload) }),
  openClientProjects: () => request<OpenClientProject[] | { projects?: OpenClientProject[] }>('/client-projects?projectType=client'),
  assignedStudioProjects: (designerId: string) => request<OpenClientProject[]>(`/client-projects/for-professional/${designerId}`),
  assignedStudioProjectsMe: () => request<OpenClientProject[]>('/client-projects/for-professional/me'),
  createStudioProject: (payload: Record<string, unknown>) => request<Record<string, unknown>>('/client-projects', { method: 'POST', body: JSON.stringify(payload) }),
  clientProjectFull: (projectId: string) => request<StudioProjectDetail>(`/client-projects/${projectId}`),
  // Thin typed pass-through for studio screens that call a handful of REST endpoints each.
  call: <T = Record<string, unknown>>(path: string, method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' = 'GET', body?: unknown, headers?: Record<string, string>) =>
    request<T>(path, { method, ...(headers ? { headers } : {}), ...(body !== undefined ? { body: typeof FormData !== 'undefined' && body instanceof FormData ? body : JSON.stringify(body) } : {}) }),
  studioChatRooms: () => request<unknown[] | { rooms?: unknown[] }>('/chat/rooms/professional/me'),
  sendChatMessage: (roomId: string, message: Record<string, unknown>) => request<{ message?: Record<string, unknown> }>('/chat/message', { method: 'POST', body: JSON.stringify({ roomId, message }) }),
  myProposals: () => request<unknown[]>('/proposals/my-proposals'),
  studioLeads: () => request<StudioLead[]>('/professional/leads?include=refunded'),
  studioAvailableLeads: () => request<StudioAvailableLead[]>('/professional/leads/available'),
  studioUnlockQuote: (projectId: string) => request<StudioUnlockQuote>(`/professional/leads/${projectId}/unlock-quote`),
  studioUnlockWithCredit: (projectId: string) => request<{ leadCredits?: number; bonusLeadCredits?: number }>(`/professional/leads/${projectId}/unlock-with-credit`, { method: 'POST', body: '{}' }),
  studioRefundReasons: () => request<{ reasons?: { id: string; label: string }[] }>('/professional/leads/refund-reasons'),
  studioRequestRefund: (projectId: string, reason: string, details: string) => request<{ success?: boolean }>(`/professional/leads/${projectId}/refund-request`, { method: 'POST', body: JSON.stringify({ reason, details }) }),
  clientProjectDetail: (projectId: string) => request<{ clientName?: string; clientPhone?: string; clientEmail?: string; exactAddress?: string }>(`/client-projects/${projectId}`),
  submitStudioProposal: (payload: { projectId: string; priceEst: string; timeline: string; scopeText: string }) => request<{ proposal?: StudioProposalRecord }>('/proposals', { method: 'POST', body: JSON.stringify(payload) }).catch(rethrowIfNotApproved('send proposals')),
  openProfessionalChatRoom: (projectId: string) => request<{ room?: { roomId?: string } }>('/chat/room/professional', { method: 'POST', body: JSON.stringify({ projectId }) }).catch(rethrowIfNotApproved('message clients')),
  createCashfreeOrder: (payload: Record<string, unknown>) => request<CashfreeOrder>('/payments/cashfree/order', { method: 'POST', body: JSON.stringify(payload) }),
  verifyCashfreeOrder: (orderId: string, buyerType: 'designer') => request<{ success: boolean; status: 'PAID' | 'PENDING' | 'FAILED' | 'USER_DROPPED' }>('/payments/cashfree/verify', { method: 'POST', body: JSON.stringify({ orderId, buyerType }) }),
  leadCreditHistory: () => request<{ success?: boolean; entries?: LeadCreditEntry[] }>('/professional/lead-credits/history'),
  becomeProfessional: (payload: Record<string, unknown>) => request<{ message?: string }>('/identity/become-professional', { method: 'POST', body: JSON.stringify(payload) }),
  executionProjectReport: (projectId: string) => request<{ success?: boolean; report?: ExecutionProjectReport }>(`/execution/projects/${encodeURIComponent(projectId)}/report`),
  publicPricing: () => request<{ subscriptions?: PublicPlan[] }>('/pricing/public'),
  professionalProfile: () => request<ProfessionalProfileRecord>('/professional/profile'),
  saveProfessionalOnboarding: (payload: { stage: number; businessName: string; companyName: string; data: Record<string, unknown>; isComplete: boolean }) => request<{
    success: boolean;
    designer: { _id?: string; id?: string };
  }>('/professional/onboarding', { method: 'POST', body: JSON.stringify(payload) }),
  verifyProfessionalGst: (gstin: string) => request<{ success: boolean; message?: string; data?: ProfessionalGstDetails }>('/professional/onboarding/verify-gst', {
    method: 'POST',
    body: JSON.stringify({ gstin }),
  }),
  initImageUpload: (payload: { entityType: string; entityId?: string; fileName: string; fileType: string; fileSize?: number }) => request<{
    success: boolean;
    imageId: string;
    uploadUrl: string;
    key: string;
  }>('/images/init', { method: 'POST', body: JSON.stringify(payload) }),
  completeImageUpload: (imageId: string) => request<{ success: boolean; image: { url: string } }>(`/images/${imageId}/complete`, {
    method: 'POST',
    body: '{}',
  }),
  uploadMedia: (file: { uri: string; name: string; mimeType: string }, folder: string) => {
    const body = new FormData();
    body.append('file', { uri: file.uri, name: file.name, type: file.mimeType } as unknown as Blob);
    body.append('folder', folder);
    return request<{ publicUrl: string; key: string; isMock?: boolean }>('/media/upload', { method: 'POST', body });
  },
};

export interface ProfessionalGstDetails {
  gstin?: string;
  legalName?: string;
  tradeName?: string;
  gstStatus?: string;
  constitution?: string;
  taxpayerType?: string;
  pan?: string;
  state?: string;
  isVerified?: boolean;
  verifiedAt?: string;
}

export interface ProfessionalProfileRecord {
  _id?: string;
  companyName?: string;
  businessName?: string;
  city?: string;
  experience?: number;
  isOnboarded?: boolean;
  isProfileComplete?: boolean;
  onboardingStage?: number;
  onboardingData?: Record<string, unknown>;
  acceptedBudgetCategories?: string[];
  membershipLevel?: string;
  industries?: string[];
  portfolioImages?: string[];
  approvalStatus?: string;
  isApproved?: boolean;
  leadCredits?: number;
  bonusLeadCredits?: number;
  subscriptionTier?: string;
  billingInterval?: string;
  subscriptionStartDate?: string | null;
  unlockedClientProjectIds?: unknown[];
  servicesOffered?: string[];
  availability?: string;
}

export function firstNameOf(user: PartnerUser | null): string | null {
  if (!user) return null;
  const profile = user.profiles?.customer
    || (user.activeRole ? user.profiles?.[user.activeRole] : undefined)
    || Object.values(user.profiles || {}).find(Boolean);
  const name = profile?.name?.trim();
  return name ? name.split(/\s+/)[0] : null;
}

/** Full display name: the customer profile first, then the active role's, then any profile that has a name. */
export function fullNameOf(user: PartnerUser | null): string | null {
  if (!user) return null;
  const profiles = Object.values(user.profiles || {}).filter(Boolean);
  const candidates = [user.profiles?.customer, user.activeRole ? user.profiles?.[user.activeRole] : undefined, ...profiles];
  return candidates.map(profile => profile?.name?.trim()).find(Boolean) || null;
}

/** Signed in, but the account has no name or no email yet (for example it was created by phone alone). */
export function accountNeedsDetails(user: PartnerUser | null): boolean {
  if (!user) return false;
  const profiles = Object.values(user.profiles || {}).filter(Boolean);
  return !fullNameOf(user) || !(user.email || profiles.some(profile => profile?.email));
}

export interface StudioProposalRecord {
  _id?: string;
  id?: string;
  status?: string;
  createdAt?: string;
  priceEst?: string;
  amount?: string | number;
  proposedPrice?: string | number;
  budget?: string | number;
  timeline?: string;
  scopeText?: string;
  title?: string;
  projectTitle?: string;
  clientName?: string;
  location?: string;
  city?: string;
  customerId?: { name?: string };
  customer?: { name?: string };
  projectId?: { _id?: string; id?: string; title?: string; clientName?: string; location?: string; city?: string } | string;
  project?: { _id?: string; id?: string; title?: string; location?: string; city?: string; budgetRange?: string; timeline?: string };
}

export interface StudioDashboardResponse {
  stats?: { leads?: number; proposalsSubmitted?: number; shortlisted?: number; projectsWon?: number; conversations?: number };
  professional?: { profileViews?: number };
  proposals?: StudioProposalRecord[];
  recentMessages?: { id?: string | number; roomId?: string; clientName?: string; text?: string; time?: string }[];
  revenueEarned?: number;
  revenueBreakdown?: { id: string; projectId: string; title: string; clientName: string; status?: string; quote: string; amountLakhs: number; basis: 'quote' | 'client budget'; at?: string | null }[];
  kaiMetrics?: { score?: number; responseRate?: number; proposalQuality?: number; clientSatisfaction?: number; onTimeDelivery?: number; ratingLabel?: string; stars?: number; betterThanPercentile?: number };
}

export interface LeadCreditEntry {
  _id?: string;
  type: 'GRANT' | 'DEBIT';
  source: 'LEAD_PACK_PURCHASE' | 'LEAD_UNLOCK' | 'SUBSCRIPTION' | 'WELCOME_BONUS' | 'LEAD_REFUND' | string;
  wallet?: 'PLAN' | 'BONUS';
  amount: number;
  balanceAfter: number;
  orderId?: string;
  projectId?: string;
  /** The lead an unlock was spent on (DEBIT entries). */
  project?: { title: string; city: string; category: string };
  createdAt?: string;
}

export interface ExecutionProjectReport {
  projectId?: string;
  tasksTotal: number;
  tasksDone: number;
  progressEntries: number;
  visitsScheduled: number;
  visitsCompleted: number;
  onTimeCheckInRate: number | null;
}

export interface CashfreeOrder { success: boolean; orderId: string; paymentSessionId: string; environment: 'production' | 'sandbox'; amount?: number; message?: string; returnUrl?: string }

export interface PublicPlan {
  id: string;
  name?: string;
  badge?: string;
  isPopular?: boolean;
  monthlyPrice?: number;
  projectLeadUnlocksPerMonth?: number;
  leadUnlocksPerMonth?: number;
  subtitle?: string;
  credits?: number;
  creditTiers?: { credits: number; renders?: number; monthlyPrice: number; yearlyPrice?: number }[];
  featureSections?: { title?: string; items?: (string | { text?: string; label?: string })[]; features?: (string | { text?: string })[] }[];
  promo?: { isLive?: boolean; label?: string; monthlyPrice?: number };
}

export interface StudioLead {
  id?: string;
  _id?: string;
  projectId?: string;
  roomId?: string;
  status?: string;
  unlockedAt?: string;
  isAwarded?: boolean;
  hasSubmittedProposal?: boolean;
  proposalStatus?: string;
  origin?: string;
  unlockMethod?: string | null;
  creditWallet?: string | null;
  amountPaid?: number | null;
  project?: { _id?: string; id?: string; title?: string; location?: string; city?: string; budgetRange?: string; propertyType?: string; timeline?: string; serviceType?: string };
  customer?: { name?: string; email?: string; phone?: string };
  refund?: { status?: string; reasonLabel?: string; adminNote?: string; creditReturned?: boolean; reviewedAt?: string } | null;
}

export interface StudioAvailableLead {
  id: string;
  title?: string;
  location?: string;
  city?: string;
  budgetRange?: string;
  propertyType?: string;
  timeline?: string;
  areaSqFt?: string | number;
  proposalsReceived?: number;
  maxProposals?: number;
}

export interface StudioUnlockQuote {
  state: 'LOCKED' | 'UNLOCKED' | 'BLOCKED';
  blockedReason: { code: string; message: string } | null;
  leadCredits: number;
  creditCost: number;
  payPrice: number | null;
  payTier: string;
  projectTier?: string;
  bonusLeadCredits?: number;
  planLeadCredits?: number;
  subscriptionTier: string;
}

export interface OpenClientProject {
  _id?: string;
  id?: string;
  title?: string;
  status?: string;
  designerId?: string;
  projectType?: string;
  location?: string;
  city?: string;
  locality?: string;
  budgetRange?: string;
  budgetCategory?: string;
  propertyType?: string;
  timeline?: string;
  areaSqFt?: string | number;
  previewThumbnail?: string;
  moderationStatus?: string;
  proposalsReceived?: number;
  maxProposals?: number;
  updatedAt?: string;
  createdAt?: string;
  membershipLevel?: string;
  category?: string;
  subtype?: string;
  serviceType?: string;
  description?: string;
}

export interface StudioProjectDetail extends OpenClientProject {
  description?: string;
  clientName?: string;
  serviceType?: string;
  tags?: string[];
  galleryImages?: { main?: string; others?: string[] };
  images?: string[];
  portfolioImages?: string[];
}

/** A studio that admin has not approved (yet). Uses approvalStatus too, so a missing isApproved flag cannot hide the banner. */
export function studioApprovalState(profile: { isApproved?: boolean; approvalStatus?: string } | null | undefined): 'approved' | 'pending' | 'rejected' {
  if (!profile) return 'approved';
  const status = (profile.approvalStatus || '').toLowerCase();
  if (status === 'rejected' || status === 'suspended') return 'rejected';
  if (profile.isApproved === true || status === 'approved') return 'approved';
  return 'pending';
}
