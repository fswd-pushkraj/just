import mongoose from 'mongoose';
import { 
  MOCK_STUDENTS, MOCK_TEACHERS, MOCK_ATTENDANCE, 
  MOCK_NOTIFICATIONS, MOCK_TERM_WORK, MOCK_APPLICATIONS, 
  MOCK_DEPARTMENTS 
} from '../constants.js';

// Schemas
const StudentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  mobile: { type: String, required: true },
  role: { type: String, default: 'student' },
  rollNumber: { type: String, required: true },
  departmentId: { type: String, required: true },
  year: { type: String, required: true },
  division: { type: String, required: true },
  isGraduated: { type: Boolean, default: false },
  graduationYear: { type: String },
}, { timestamps: true });
StudentSchema.index({ departmentId: 1, year: 1, division: 1, id: 1 });
StudentSchema.index({ departmentId: 1, isGraduated: 1, year: 1, id: 1 });

const TeacherSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  mobile: { type: String, required: true },
  role: { type: String, default: 'teacher' },
  teacherCode: { type: String, required: true },
  departments: [{ type: String }],
  assignedYears: [{ type: String }],
}, { timestamps: true });
TeacherSchema.index({ departments: 1, id: 1 });

const AttendanceSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  studentId: { type: String, required: true, index: true },
  date: { type: String, required: true, index: true },
  status: { type: String, enum: ['Present', 'Absent'], required: true },
  markedByTeacherId: { type: String, required: true },
}, { timestamps: true });
AttendanceSchema.index({ studentId: 1, date: -1, id: 1 });
AttendanceSchema.index({ date: -1, studentId: 1, status: 1 });

const NotificationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  userId: { type: String, required: true, index: true },
  message: { type: String, required: true },
  date: { type: String, required: true },
  read: { type: Boolean, default: false },
}, { timestamps: true });
NotificationSchema.index({ userId: 1, read: 1, date: -1, id: 1 });
NotificationSchema.index({ userId: 1, read: 1, id: 1 });

const TermWorkSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  studentId: { type: String, required: true, index: true },
  subjects: { type: Array, default: [] },
  overallRemarks: { type: String, default: '' },
  eligibilityForExam: { type: String, enum: ['Eligible', 'Provisional', 'Detained'], default: 'Eligible' },
  evaluatedByTeacherName: { type: String, default: '' },
  teacherDesignation: { type: String, default: '' },
  verifiedByHodName: { type: String, default: '' },
  evaluationDate: { type: String, default: '' },
}, { timestamps: true });
TermWorkSchema.index({ studentId: 1, id: 1 });

const ApplicationSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  studentId: { type: String, required: true, index: true },
  studentName: { type: String, required: true },
  rollNumber: { type: String, required: true },
  departmentId: { type: String, required: true },
  type: { type: String, required: true },
  subject: { type: String, default: '' },
  reason: { type: String, required: true },
  fromDate: { type: String, default: '' },
  toDate: { type: String, default: '' },
  appliedDate: { type: String, default: () => new Date().toISOString().split('T')[0] },
  status: { type: String, enum: ['Pending', 'Under Process', 'Approved', 'Rejected'], default: 'Pending' },
  reviewedBy: { type: String },
  reviewerRole: { type: String },
  reviewedDate: { type: String },
  remarks: { type: String },
}, { timestamps: true });
ApplicationSchema.index({ studentId: 1, appliedDate: -1, id: 1 });
ApplicationSchema.index({ departmentId: 1, status: 1, appliedDate: -1, id: 1 });

const DepartmentSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  name: { type: String, required: true },
  teacherId: { type: String, required: true },
}, { timestamps: true });

const BlockedClientSchema = new mongoose.Schema({
  clientKey: { type: String, required: true, unique: true, index: true },
  ip: { type: String, required: true, index: true },
  deviceId: { type: String, default: 'unknown', index: true },
  failedAttempts: { type: Number, default: 0 },
  suspicionScore: { type: Number, default: 0 },
  offenseCount: { type: Number, default: 0 },
  isBlocked: { type: Boolean, default: false, index: true },
  blockedAt: { type: Date, default: null },
  blockedUntil: { type: Date, default: null, index: true },
  blockDurationHours: { type: Number, default: 24 },
  reason: { type: String, default: '' },
  lastAttemptAt: { type: Date, default: Date.now },
  lastRoute: { type: String, default: '' },
  userAgent: { type: String, default: '' },
  unblockedBy: { type: String, default: '' },
  unblockedAt: { type: Date, default: null },
}, { timestamps: true });

const SecurityEventSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true },
  timestamp: { type: Date, default: Date.now, index: true },
  eventType: {
    type: String,
    enum: [
      'LOGIN_FAILED',
      'LOGIN_SUCCESS',
      'CLIENT_BLOCKED',
      'SUSPICIOUS_ACTIVITY',
      'RATE_LIMIT_EXCEEDED',
      'CLIENT_UNBLOCKED',
      'MASS_ASSIGNMENT_ATTEMPT',
      'UNAUTHORIZED_ACCESS',
    ],
    required: true,
  },
  severity: { type: String, enum: ['info', 'warning', 'critical'], default: 'info' },
  ip: { type: String, required: true },
  deviceId: { type: String, default: 'unknown' },
  route: { type: String, default: '' },
  details: { type: String, default: '' },
  offenseCount: { type: Number, default: 0 },
}, { timestamps: true });

const AdminConfigSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true },
  salt: { type: String, required: true },
  hash: { type: String, required: true },
  updatedAt: { type: Date, default: Date.now },
}, { timestamps: true });

// Models (typed as any to prevent Mongoose 9 union overload mismatches)
export const StudentModel: any = mongoose.models.Student || mongoose.model('Student', StudentSchema);
export const TeacherModel: any = mongoose.models.Teacher || mongoose.model('Teacher', TeacherSchema);
export const AttendanceModel: any = mongoose.models.Attendance || mongoose.model('Attendance', AttendanceSchema);
export const NotificationModel: any = mongoose.models.Notification || mongoose.model('Notification', NotificationSchema);
export const TermWorkModel: any = mongoose.models.TermWork || mongoose.model('TermWork', TermWorkSchema);
export const ApplicationModel: any = mongoose.models.Application || mongoose.model('Application', ApplicationSchema);
export const DepartmentModel: any = mongoose.models.Department || mongoose.model('Department', DepartmentSchema);
export const BlockedClientModel: any = mongoose.models.BlockedClient || mongoose.model('BlockedClient', BlockedClientSchema);
export const SecurityEventModel: any = mongoose.models.SecurityEvent || mongoose.model('SecurityEvent', SecurityEventSchema);
export const AdminConfigModel: any = mongoose.models.AdminConfig || mongoose.model('AdminConfig', AdminConfigSchema);

// Disable buffering so queries fail immediately or fall back cleanly if disconnected
mongoose.set('bufferCommands', false);

const DEFAULT_MONGODB_URI = (process.env.MONGODB_URI || '').trim();

// Connection state tracking
let isConnected = false;
let connectionError: string | null = null;
let activeMongoUri: string | null = null;
let connectInFlight: Promise<boolean> | null = null;

// Attach connection event handlers
mongoose.connection.on('disconnected', () => {
  isConnected = false;
});
mongoose.connection.on('error', (err: any) => {
  isConnected = false;
  connectionError = err?.message || String(err);
});

export function isMongoConnected(): boolean {
  return isConnected && mongoose.connection.readyState === 1;
}

export function setMongoDisconnected(errMsg?: string) {
  isConnected = false;
  if (errMsg) connectionError = errMsg;
}

export function getMongoUri(): string {
  return activeMongoUri || (process.env.MONGODB_URI || '').trim() || DEFAULT_MONGODB_URI;
}

export interface MaskedMongoTarget {
  username: string;
  host: string;
  dbName: string;
}

export function getMaskedMongoTarget(uriOverride?: string): MaskedMongoTarget | null {
  const uri = (uriOverride || getMongoUri()).trim();
  if (!uri) return null;
  try {
    const normalized = uri.replace(/^mongodb(\+srv)?:\/\//i, 'https://');
    const parsed = new URL(normalized);
    const username = parsed.username ? decodeURIComponent(parsed.username) : '(none)';
    const host = parsed.host || 'unknown-cluster';
    const rawPath = parsed.pathname.replace(/^\/+/, '').trim();
    const dbName = rawPath || 'bsp_polytechnic';
    return { username, host, dbName };
  } catch {
    return null;
  }
}

export function getMongoStatus() {
  const uri = getMongoUri();
  return {
    connected: isMongoConnected(),
    uriConfigured: Boolean(uri.length > 0),
    error: connectionError,
    target: getMaskedMongoTarget(uri),
  };
}

// Automatically seed database with initial records if empty
async function seedInitialDataIfEmpty() {
  try {
    const studentCount = await StudentModel.countDocuments();
    if (studentCount === 0) {
      console.log('⚡ Initializing MongoDB: Seeding default students, teachers, attendance & departments...');
      await Promise.all([
        StudentModel.insertMany(MOCK_STUDENTS as any),
        TeacherModel.insertMany(MOCK_TEACHERS as any),
        AttendanceModel.insertMany(MOCK_ATTENDANCE as any),
        NotificationModel.insertMany(MOCK_NOTIFICATIONS as any),
        TermWorkModel.insertMany(MOCK_TERM_WORK as any),
        DepartmentModel.insertMany(MOCK_DEPARTMENTS as any),
      ]);
      console.log('✅ Base collections seeded successfully!');
    }

    const appCount = await ApplicationModel.countDocuments();
    if (appCount === 0 && MOCK_APPLICATIONS.length > 0) {
      await ApplicationModel.insertMany(MOCK_APPLICATIONS as any);
      console.log('✅ Seeded default student applications into MongoDB!');
    }
  } catch (err) {
    console.log('Notice during database initial seed:', err);
  }
}

async function tryConnectWithUri(uri: string): Promise<void> {
  if (mongoose.connection.readyState !== 0) {
    try {
      await mongoose.disconnect();
    } catch (_) {}
  }

  const connectOptions: mongoose.ConnectOptions = {
    serverSelectionTimeoutMS: 3500,
    connectTimeoutMS: 4000,
  };

  // If URI lacks an explicit database path, provide default dbName
  const target = getMaskedMongoTarget(uri);
  try {
    const parsed = new URL(uri.replace(/^mongodb(\+srv)?:\/\//i, 'https://'));
    const rawDbPath = parsed.pathname.replace(/^\/+/, '').trim();
    if (!rawDbPath) {
      connectOptions.dbName = target?.dbName || 'bsp_polytechnic';
    }
  } catch {
    if (!/[a-zA-Z0-9_-]+\?/.test(uri) && (uri.endsWith('/') || !uri.split('.mongodb.net')[1] || uri.split('.mongodb.net')[1] === '/')) {
      connectOptions.dbName = 'bsp_polytechnic';
    }
  }

  await mongoose.connect(uri, connectOptions);
  if (mongoose.connection.db) {
    await mongoose.connection.db.admin().ping();
  }
}

async function runConnectSequence(): Promise<boolean> {
  const envUri = (process.env.MONGODB_URI || '').trim();

  // If no MongoDB URI is configured, skip connection and run in local-storage fallback mode
  if (!envUri) {
    console.log('ℹ️ MONGODB_URI not configured. Running with local storage fallback.');
    connectionError = 'MONGODB_URI not configured';
    return false;
  }

  const candidates = envUri !== DEFAULT_MONGODB_URI
    ? [envUri, DEFAULT_MONGODB_URI]
    : [envUri];

  let lastErrorMsg = '';

  for (const candidateUri of candidates) {
    try {
      await tryConnectWithUri(candidateUri);
      activeMongoUri = candidateUri;
      isConnected = true;
      connectionError = null;
      console.log('🎉 Successfully connected to MongoDB Database!');

      // Seed initial data if database is fresh
      await seedInitialDataIfEmpty();
      return true;
    } catch (error: any) {
      isConnected = false;
      activeMongoUri = null;
      lastErrorMsg = error?.message || String(error);

      try {
        await mongoose.disconnect();
      } catch (_) {}

      const isAuthErr = lastErrorMsg.toLowerCase().includes('auth');
      if (isAuthErr && candidateUri === envUri && candidates.length > 1) {
        continue;
      }
      break;
    }
  }

  connectionError = lastErrorMsg;
  if (lastErrorMsg.includes('whitelist') || lastErrorMsg.includes('Could not connect to any servers')) {
    console.log('ℹ️ MongoDB Atlas Notice: IP whitelist requires 0.0.0.0/0 in Atlas Network Access. Running with local storage fallback.');
  } else if (lastErrorMsg.toLowerCase().includes('auth')) {
    console.log('ℹ️ MongoDB Atlas Notice: Authentication rejected for the configured database user. Update credentials in Atlas Database Access to re-enable cloud sync.');
  } else {
    console.log(`ℹ️ MongoDB Connection Notice: ${lastErrorMsg}. Running with local storage fallback.`);
  }
  return false;
}

// Connect to MongoDB (serialized so concurrent startup/retry calls never collide)
export async function connectMongoDB(): Promise<boolean> {
  if (isMongoConnected()) {
    return true;
  }
  if (connectInFlight) {
    return connectInFlight;
  }
  connectInFlight = runConnectSequence().finally(() => {
    connectInFlight = null;
  });
  return connectInFlight;
}

export async function disconnectMongoDB(): Promise<void> {
  await mongoose.disconnect();
  isConnected = false;
}

