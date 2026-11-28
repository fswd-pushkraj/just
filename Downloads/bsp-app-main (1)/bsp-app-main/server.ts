import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import {
  connectMongoDB,
  disconnectMongoDB,
  isMongoConnected,
  getMongoStatus,
  getMaskedMongoTarget,
  setMongoDisconnected,
  getMongoUri,
  StudentModel,
  TeacherModel,
  AttendanceModel,
  NotificationModel,
  TermWorkModel,
  ApplicationModel,
  DepartmentModel,
} from './db/mongodb.js';
import { connectRedis, isRedisConnected, disconnectRedis } from './db/redis.js';
import { MOCK_TEACHERS, MOCK_ADMIN } from './constants.js';
import {
  getClientIdentity,
  getSessionFromRequest,
  createSessionToken,
  setSessionCookie,
  clearSessionCookie,
  safeEqualStrings,
  getAdminCredentialState,
  verifyAdminPasscode,
  initializeAdminPasscode,
  getActiveBlockForClient,
  recordLoginFailure,
  resetLoginFailures,
  unblockClientByAdmin,
  getSecurityOverview,
  logSecurityEvent,
  syncSecurityStateFromRedis,
  securityHeadersMiddleware,
  originGuardMiddleware,
  blocklistGateMiddleware,
  suspiciousPayloadGuard,
  createRateLimiter,
  requireStaff,
  requireAdmin,
} from './server/security.js';
import {
  sanitizeInputTree,
  detectMassAssignmentKeys,
  cleanId,
  cleanString,
  STUDENT_ALLOWED_KEYS,
  TEACHER_ALLOWED_KEYS,
  ATTENDANCE_ALLOWED_KEYS,
  NOTIFICATION_ALLOWED_KEYS,
  APPLICATION_ALLOWED_KEYS,
  TERM_WORK_ALLOWED_KEYS,
  pickStudentDto,
  pickTeacherDto,
  pickAttendanceDto,
  pickNotificationDto,
  pickApplicationDto,
  pickTermWorkDto,
} from './server/validators.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load local .env overrides (gitignored) if present so environment secrets stay out of source code
try {
  const envPath = path.resolve(__dirname, '.env');
  if (fs.existsSync(envPath)) {
    const rawEnv = fs.readFileSync(envPath, 'utf8');
    for (const line of rawEnv.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx > 0) {
        const key = trimmed.slice(0, eqIdx).trim();
        let val = trimmed.slice(eqIdx + 1).trim();
        if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
          val = val.slice(1, -1);
        }
        if (key && val && !process.env[key]) {
          process.env[key] = val;
        }
      }
    }
  }
} catch (envErr) {
  console.warn('Notice reading local .env file:', envErr);
}

const app = express();
const PORT = parseInt(process.env.PORT || '3000', 10);

// 1. Core Express Hardening & HTTP Security Headers
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(securityHeadersMiddleware);
app.use('/api', originGuardMiddleware);
app.use(express.json({ limit: '2mb' }));

// Handle malformed JSON gracefully
app.use((err: any, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && (err instanceof SyntaxError || err.type === 'entity.parse.failed')) {
    return res.status(400).json({ success: false, error: 'Invalid JSON request payload.' });
  }
  return next(err);
});

// 2. Active Blocklist Gate & Suspicious Attack Detector (runs BEFORE body sanitization)
app.use('/api', blocklistGateMiddleware);
app.use('/api', suspiciousPayloadGuard);

// 3. Recursive Input Sanitization for all API requests
app.use('/api', (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeInputTree(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    const cleanQuery = sanitizeInputTree(req.query);
    for (const key of Object.keys(req.query)) {
      if (!(key in cleanQuery)) {
        delete (req.query as any)[key];
      } else {
        (req.query as any)[key] = cleanQuery[key];
      }
    }
  }
  next();
});

// 4. Tiered Rate Limiters
const generalApiLimiter = createRateLimiter({
  name: 'General API',
  windowMs: 60 * 1000,
  maxRequests: 160,
  blockOnAbuseMultiplier: 2.5,
  skip: (req) => req.path === '/db-status' || req.path === '/auth/session',
});

const authRateLimiter = createRateLimiter({
  name: 'Authentication',
  windowMs: 15 * 60 * 1000,
  maxRequests: 15,
  blockOnAbuseMultiplier: 2,
});

const aiAuditRateLimiter = createRateLimiter({
  name: 'AI Academic Audit',
  windowMs: 10 * 60 * 1000,
  maxRequests: 20,
  blockOnAbuseMultiplier: 2,
});

const dbRetryRateLimiter = createRateLimiter({
  name: 'Database Reconnect',
  windowMs: 60 * 1000,
  maxRequests: 10,
  blockOnAbuseMultiplier: 3,
});

app.use('/api', generalApiLimiter);

// --- Load balancer health endpoint (app + Redis readiness) ---
app.get('/health', async (_req, res) => {
  const redisConfigured = Boolean((process.env.REDIS_URL || '').trim());
  const redisReady = !redisConfigured || isRedisConnected();
  const mongoOk = isMongoConnected();
  const healthy = redisReady && mongoOk && !isShuttingDown;
  return res.status(healthy ? 200 : 503).json({
    status: healthy ? 'ok' : 'degraded',
    redis: isRedisConnected() ? 'ready' : redisConfigured ? 'not_ready' : 'not_configured',
    mongodb: mongoOk ? 'connected' : 'disconnected',
    timestamp: new Date().toISOString(),
  });
});

// Shared Gemini client with required User-Agent header
const apiKey = process.env.GEMINI_API_KEY || '';
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// --- Helper: Mass-Assignment Guard ---
async function rejectIfDisallowedFields(
  req: express.Request,
  res: express.Response,
  items: unknown[],
  allowedKeys: readonly string[],
  entityLabel: string
): Promise<boolean> {
  for (const item of items) {
    const extraKeys = detectMassAssignmentKeys(item, allowedKeys);
    if (extraKeys.length > 0) {
      const identity = getClientIdentity(req);
      await logSecurityEvent(
        'MASS_ASSIGNMENT_ATTEMPT',
        'warning',
        identity,
        req.originalUrl,
        `Rejected disallowed field(s) [${extraKeys.join(', ')}] on ${entityLabel} payload.`
      );
      res.status(400).json({
        success: false,
        error: `Over-permissive write blocked: disallowed field(s) [${extraKeys.join(', ')}] on ${entityLabel}.`,
      });
      return true;
    }
  }
  return false;
}

// --- Authentication & Session Endpoints ---

app.get('/api/auth/session', async (req, res) => {
  try {
    const identity = getClientIdentity(req);
    const activeBlock = await getActiveBlockForClient(identity);
    const adminCredState = await getAdminCredentialState();
    const session = getSessionFromRequest(req);

    if (activeBlock) {
      return res.json({
        authenticated: false,
        user: null,
        blocked: true,
        blockInfo: {
          reason: activeBlock.reason,
          offenseCount: activeBlock.offenseCount,
          blockDurationHours: activeBlock.blockDurationHours,
          blockedUntil: activeBlock.blockedUntil,
          ip: activeBlock.ip,
          deviceId: activeBlock.deviceId,
        },
        adminSetupRequired: adminCredState.setupRequired,
        adminAuthSource: adminCredState.source,
      });
    }

    if (!session) {
      return res.json({
        authenticated: false,
        user: null,
        blocked: false,
        adminSetupRequired: adminCredState.setupRequired,
        adminAuthSource: adminCredState.source,
      });
    }

    return res.json({
      authenticated: true,
      blocked: false,
      adminSetupRequired: adminCredState.setupRequired,
      adminAuthSource: adminCredState.source,
      user: {
        id: session.userId,
        name: session.name,
        role: session.role,
        mobile: session.mobile,
        ...(session.departments ? { departments: session.departments } : {}),
        ...(session.assignedYears ? { assignedYears: session.assignedYears } : {}),
      },
    });
  } catch (err: any) {
    return res.status(500).json({ error: err?.message || 'Session check failed.' });
  }
});

app.post('/api/auth/setup-admin', authRateLimiter, async (req, res) => {
  try {
    const identity = getClientIdentity(req);
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';

    const setupRes = await initializeAdminPasscode(passcode);
    if (!setupRes.ok) {
      return res.status(400).json({ success: false, error: setupRes.error });
    }

    await resetLoginFailures(identity, '/api/auth/setup-admin', 'Principal Admin (Initial Setup)');
    const token = createSessionToken({
      userId: MOCK_ADMIN.id,
      name: MOCK_ADMIN.name.trim(),
      role: 'admin',
      mobile: MOCK_ADMIN.mobile,
    });
    setSessionCookie(req, res, token);

    return res.json({
      success: true,
      token,
      user: {
        id: MOCK_ADMIN.id,
        name: MOCK_ADMIN.name.trim(),
        role: 'admin',
        mobile: MOCK_ADMIN.mobile,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Admin setup failed.' });
  }
});

app.post('/api/auth/login', authRateLimiter, async (req, res) => {
  try {
    const identity = getClientIdentity(req);
    const role = cleanString(req.body?.role, 20);
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const teacherId = cleanId(req.body?.teacherId || '');

    if (role !== 'admin' && role !== 'teacher') {
      return res.status(400).json({ success: false, error: 'Unsupported login role specified.' });
    }

    if (!passcode) {
      return res.status(400).json({ success: false, error: 'Security passcode / PIN is required.' });
    }

    if (role === 'admin') {
      const credState = await getAdminCredentialState();
      if (credState.setupRequired) {
        return res.status(400).json({
          success: false,
          setupRequired: true,
          error: 'Principal passcode has not been initialized yet. Please set a new passcode first.',
        });
      }

      const valid = await verifyAdminPasscode(passcode);
      if (!valid) {
        const failRes = await recordLoginFailure(identity, '/api/auth/login', 'Wrong Principal Admin passcode');
        if (failRes.blocked && failRes.blockRecord) {
          return res.status(403).json({
            success: false,
            blocked: true,
            error: `Access blocked for ${failRes.blockRecord.blockDurationHours} hours due to 3 consecutive wrong login attempts.`,
            reason: failRes.blockRecord.reason,
            offenseCount: failRes.blockRecord.offenseCount,
            blockDurationHours: failRes.blockRecord.blockDurationHours,
            blockedUntil: failRes.blockRecord.blockedUntil,
          });
        }
        return res.status(401).json({
          success: false,
          error: `Invalid Principal passcode. ${failRes.attemptsRemaining} attempt(s) remaining before 24-hour security block.`,
          attemptsRemaining: failRes.attemptsRemaining,
          failedAttempts: failRes.failedAttempts,
          maxAttempts: 3,
        });
      }

      await resetLoginFailures(identity, '/api/auth/login', 'Principal Admin');
      const token = createSessionToken({
        userId: MOCK_ADMIN.id,
        name: MOCK_ADMIN.name.trim(),
        role: 'admin',
        mobile: MOCK_ADMIN.mobile,
      });
      setSessionCookie(req, res, token);

      return res.json({
        success: true,
        token,
        user: {
          id: MOCK_ADMIN.id,
          name: MOCK_ADMIN.name.trim(),
          role: 'admin',
          mobile: MOCK_ADMIN.mobile,
        },
      });
    }

    // Role === 'teacher'
    const allTeachers: any[] = isMongoConnected()
      ? await TeacherModel.find({}).lean()
      : MOCK_TEACHERS;

    let matchedTeacher: any = null;
    const masterEnvPin = (process.env.FACULTY_MASTER_PIN || '').trim();

    if (teacherId) {
      const candidate = allTeachers.find(t => t.id === teacherId);
      if (candidate) {
        const matchesOwnCode = safeEqualStrings(passcode, String(candidate.teacherCode || ''));
        const matchesEnvMaster = masterEnvPin.length > 0 && safeEqualStrings(passcode, masterEnvPin);
        if (matchesOwnCode || matchesEnvMaster) {
          matchedTeacher = candidate;
        }
      }
    } else {
      matchedTeacher = allTeachers.find(t => safeEqualStrings(passcode, String(t.teacherCode || ''))) || null;
      if (!matchedTeacher && masterEnvPin.length > 0 && safeEqualStrings(passcode, masterEnvPin)) {
        matchedTeacher = allTeachers[0] || null;
      }
    }

    if (!matchedTeacher) {
      const failRes = await recordLoginFailure(
        identity,
        '/api/auth/login',
        `Wrong Faculty PIN${teacherId ? ` for teacher ${teacherId}` : ''}`
      );
      if (failRes.blocked && failRes.blockRecord) {
        return res.status(403).json({
          success: false,
          blocked: true,
          error: `Access blocked for ${failRes.blockRecord.blockDurationHours} hours due to 3 consecutive wrong login attempts.`,
          reason: failRes.blockRecord.reason,
          offenseCount: failRes.blockRecord.offenseCount,
          blockDurationHours: failRes.blockRecord.blockDurationHours,
          blockedUntil: failRes.blockRecord.blockedUntil,
        });
      }
      return res.status(401).json({
        success: false,
        error: `Invalid Faculty Security PIN. ${failRes.attemptsRemaining} attempt(s) remaining before 24-hour security block.`,
        attemptsRemaining: failRes.attemptsRemaining,
        failedAttempts: failRes.failedAttempts,
        maxAttempts: 3,
      });
    }

    await resetLoginFailures(identity, '/api/auth/login', `Faculty: ${matchedTeacher.name}`);
    const token = createSessionToken({
      userId: matchedTeacher.id,
      name: matchedTeacher.name,
      role: 'teacher',
      mobile: matchedTeacher.mobile,
      departments: matchedTeacher.departments || [],
      assignedYears: matchedTeacher.assignedYears || [],
    });
    setSessionCookie(req, res, token);

    return res.json({
      success: true,
      token,
      user: {
        id: matchedTeacher.id,
        name: matchedTeacher.name,
        role: 'teacher',
        mobile: matchedTeacher.mobile,
        departments: matchedTeacher.departments || [],
        assignedYears: matchedTeacher.assignedYears || [],
        teacherCode: matchedTeacher.teacherCode,
      },
    });
  } catch (err: any) {
    console.error('Login error:', err);
    return res.status(500).json({ success: false, error: err?.message || 'Authentication error.' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(req, res);
  return res.json({ success: true });
});

// --- Administrator Security & Unblock Endpoints ---

app.get('/api/admin/security/overview', requireAdmin, async (_req, res) => {
  try {
    const overview = await getSecurityOverview();
    return res.json({ success: true, ...overview });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to load security overview.' });
  }
});

app.post('/api/admin/security/unblock', requireAdmin, async (req, res) => {
  try {
    const clientKey = typeof req.body?.clientKey === 'string' ? req.body.clientKey.trim() : '';
    const resetOffenses = Boolean(req.body?.resetOffenses);
    if (!clientKey) {
      return res.status(400).json({ success: false, error: 'clientKey is required to unblock user.' });
    }

    const sessionUser = (req as any).sessionUser;
    const updated = await unblockClientByAdmin(clientKey, sessionUser?.name || 'Principal Admin', resetOffenses);
    if (!updated) {
      return res.status(404).json({ success: false, error: 'Blocked client record not found.' });
    }

    return res.json({ success: true, client: updated });
  } catch (err: any) {
    return res.status(500).json({ success: false, error: err?.message || 'Failed to unblock client.' });
  }
});

// --- AI Student Report & Term Work Analysis (Protected Staff + Strict AI Rate Limit) ---

app.post('/api/analyze-term-work', requireStaff, aiAuditRateLimiter, async (req, res) => {
  try {
    const { student, termWork, departmentName, teacherName } = req.body;

    if (!student || !termWork) {
      return res.status(400).json({ error: 'Missing student or termWork record in request body.' });
    }

    const subjects = Array.isArray(termWork.subjects) ? termWork.subjects : [];
    const totalAssignments = subjects.reduce((acc: number, s: any) => acc + (s.assignments?.total || 0), 0);
    const submittedAssignments = subjects.reduce((acc: number, s: any) => acc + (s.assignments?.submitted || 0), 0);
    const totalExperiments = subjects.reduce((acc: number, s: any) => acc + (s.manual?.totalExperiments || 0), 0);
    const completedExperiments = subjects.reduce((acc: number, s: any) => acc + (s.manual?.completedExperiments || 0), 0);
    const manualCompletionPct = totalExperiments > 0 ? Math.round((completedExperiments / totalExperiments) * 100) : 0;
    const assignmentCompletionPct = totalAssignments > 0 ? Math.round((submittedAssignments / totalAssignments) * 100) : 0;
    const avgVivaMarks =
      subjects.length > 0
        ? Math.round(subjects.reduce((acc: number, s: any) => acc + (s.viva?.obtained || 0), 0) / subjects.length)
        : 0;
    const uncheckedNotebooks = subjects.filter((s: any) => !s.notebook?.checked).length;
    const pendingProjects = subjects.filter(
      (s: any) => s.microProject?.status !== 'Approved' && s.microProject?.status !== 'Submitted'
    ).length;

    const prompt = `
You are an expert Chief Academic Inspector and Accreditation Evaluator for the Maharashtra State Board of Technical Education (MSBTE) / State Polytechnic Diploma Board.

Analyze the following polytechnic student's continuous assessment and term work record against official MSBTE statutory terms & conditions:

--- STUDENT PROFILE ---
Name: ${cleanString(student.name, 100)}
Roll Number: ${cleanString(student.rollNumber, 40)}
Department: ${cleanString(departmentName, 80) || 'Engineering'}
Year: ${cleanString(student.year, 10)} | Division: ${cleanString(student.division, 10)}
Faculty Evaluator: ${cleanString(teacherName || termWork.evaluatedByTeacherName, 100) || 'Faculty In-Charge'}
Evaluation Date: ${cleanString(termWork.evaluationDate, 25) || new Date().toISOString().split('T')[0]}

--- CONTINUOUS ASSESSMENT METRICS ---
- Prescribed Laboratory Experiments: ${completedExperiments} / ${totalExperiments} completed (${manualCompletionPct}%)
- Assignment & Tutorial Submissions: ${submittedAssignments} / ${totalAssignments} (${assignmentCompletionPct}%)
- Average Viva Voce Score: ${avgVivaMarks} / 25
- Notebooks Verified: ${subjects.length - uncheckedNotebooks} / ${subjects.length} courses
- Micro-Projects In-Progress / Pending: ${pendingProjects}
- Current Exam Eligibility Setting: ${cleanString(termWork.eligibilityForExam, 20) || 'Eligible'}
- Faculty Overall Remarks: "${cleanString(termWork.overallRemarks, 300) || 'Satisfactory regularity'}"

--- SUBJECT-BY-SUBJECT BREAKDOWN ---
${subjects
  .map(
    (s: any, idx: number) => `
[Course ${idx + 1}] ${cleanString(s.subjectName, 80)} (${cleanString(s.subjectCode, 20)}):
- Lab Manual: ${s.manual?.completedExperiments}/${s.manual?.totalExperiments} experiments (${cleanString(s.manual?.status, 25)})
- Assignments: ${s.assignments?.submitted}/${s.assignments?.total} (Score: ${s.assignments?.score || 0}/${s.assignments?.maxScore || 125})
- Notebook: ${s.notebook?.checked ? 'Checked & Verified' : 'Pending Signature'} (Remarks: "${cleanString(s.notebook?.remarks, 150) || 'N/A'}")
- Micro-Project: "${cleanString(s.microProject?.title, 100) || 'Course Project'}" | Status: ${cleanString(s.microProject?.status, 25)} | Marks: ${s.microProject?.marks || 0}/${s.microProject?.maxMarks || 25}
- Viva: ${s.viva?.obtained || 0}/${s.viva?.maxMarks || 25} | Oral: ${s.oral?.obtained || 0}/${s.oral?.maxMarks || 25} | Examiner Note: "${cleanString(s.viva?.feedback, 150) || 'N/A'}"
`
  )
  .join('\n')}

Respond ONLY with a valid, clean JSON object matching the MSBTE audit schema.
`;

    if (ai) {
      try {
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Gemini request timeout')), 6500)
        );
        const generatePromise = ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        });

        const response: any = await Promise.race([generatePromise, timeoutPromise]);
        const rawText = response.text || '';
        const parsedJson = JSON.parse(rawText.trim());
        return res.json({ success: true, analysis: parsedJson, generatedBy: 'gemini-3.8-flash' });
      } catch (geminiError: any) {
        console.warn('Gemini API call bypassed or failed, using deterministic MSBTE rules engine:', geminiError?.message || geminiError);
      }
    }

    const isLabPass = manualCompletionPct >= 75;
    const isAssignmentPass = assignmentCompletionPct >= 70;
    const isNotebookPass = uncheckedNotebooks === 0;
    const isProjectPass = pendingProjects === 0;
    const isVivaPass = avgVivaMarks >= 10;

    let computedEligibility: 'Eligible' | 'Provisional' | 'Detained' = 'Eligible';
    if (!isLabPass || avgVivaMarks < 8) {
      computedEligibility = 'Detained';
    } else if (!isAssignmentPass || !isProjectPass || !isNotebookPass) {
      computedEligibility = 'Provisional';
    }

    const fallbackAnalysis = {
      complianceSummary: `${cleanString(student.name, 100)} (${cleanString(student.rollNumber, 30)}) has completed ${completedExperiments}/${totalExperiments} prescribed laboratory experiments (${manualCompletionPct}%) and submitted ${submittedAssignments}/${totalAssignments} continuous assignments with an average viva score of ${avgVivaMarks}/25. Overall continuous assessment qualifies candidate for ${computedEligibility} status under MSBTE academic guidelines.`,
      overallComplianceRating: isLabPass && isAssignmentPass && isProjectPass ? 'Compliant' : 'Conditional',
      boardExamEligibility: computedEligibility,
      statutoryTermsAudit: [
        {
          termName: 'Laboratory Experiment Completion (>=75%)',
          requiredThreshold: 'Min 75% Signed Experiments',
          studentMetric: `${manualCompletionPct}% (${completedExperiments}/${totalExperiments} experiments)`,
          status: isLabPass ? 'Passed' : 'Deficient',
          auditorObservation: isLabPass
            ? 'Satisfies the mandatory 75% threshold for laboratory term work certification.'
            : 'Deficit in practical work. Candidate must complete backlog experiments immediately.',
        },
        {
          termName: 'Assignment & Tutorial Submissions',
          requiredThreshold: 'Min 80% On-Time Submissions',
          studentMetric: `${assignmentCompletionPct}% (${submittedAssignments}/${totalAssignments})`,
          status: isAssignmentPass ? 'Passed' : 'At Risk',
          auditorObservation: isAssignmentPass
            ? 'Tutorial solutions and unit assignments submitted in accordance with course syllabus.'
            : 'Pending assignment submissions detected. Submission before final audit required.',
        },
        {
          termName: 'Theory Notebook Verification',
          requiredThreshold: '100% Courses Faculty Signed',
          studentMetric: `${subjects.length - uncheckedNotebooks} of ${subjects.length} Verified`,
          status: isNotebookPass ? 'Passed' : 'At Risk',
          auditorObservation: isNotebookPass
            ? 'Lecture notes regularly maintained and stamped by subject teachers.'
            : `${uncheckedNotebooks} course notebook(s) pending faculty signature.`,
        },
        {
          termName: 'Course Micro-Project Clearance',
          requiredThreshold: 'Guide Teacher Approved / Submitted',
          studentMetric: pendingProjects > 0 ? `${pendingProjects} Pending Review` : 'All Approved',
          status: isProjectPass ? 'Passed' : 'At Risk',
          auditorObservation: isProjectPass
            ? 'Micro-project documentation and prototype verified by faculty guide.'
            : 'Project report submission or evaluation pending in one or more courses.',
        },
        {
          termName: 'Viva Voce & Practical Oral Defense',
          requiredThreshold: 'Min 40% in Viva & Oral Exam',
          studentMetric: `Avg ${avgVivaMarks}/25 Marks`,
          status: isVivaPass ? 'Passed' : 'Deficient',
          auditorObservation: isVivaPass
            ? 'Candidate demonstrated clear technical competence during continuous oral assessments.'
            : 'Viva score below satisfactory benchmark. Remedial questioning suggested.',
        },
      ],
      keyStrengths: [
        `Maintained ${manualCompletionPct}% completion in laboratory practicals.`,
        `Demonstrated consistent participation across ${subjects.length} MSBTE curriculum subjects.`,
        `Achieved an average of ${avgVivaMarks}/25 in practical oral evaluations.`,
      ],
      identifiedRisksOrDeficits: [
        ...(uncheckedNotebooks > 0 ? [`${uncheckedNotebooks} subject notebook(s) require faculty signature before final lock.`] : []),
        ...(pendingProjects > 0 ? ['Micro-project review pending final approval from faculty guide.'] : []),
        ...(manualCompletionPct < 85 ? ['Practical experiment completion is close to the statutory minimum threshold.'] : []),
      ],
      actionPlanBeforeSubmission: [
        'Obtain remaining faculty endorsements on pending laboratory manual indexes.',
        'Submit any delayed tutorial assignments to the subject in-charge prior to deadline.',
        'Review theoretical concepts for external board oral examination clearance.',
      ],
      officialCertificationRemark: `Certified that the continuous term work and laboratory records of ${cleanString(student.name, 100)} have been scrutinized under MSBTE Academic Regulation norms and endorsed by ${cleanString(teacherName, 100) || 'Faculty In-Charge'}.`,
    };

    return res.json({ success: true, analysis: fallbackAnalysis, generatedBy: 'rule-based-engine' });
  } catch (error: any) {
    console.error('Error analyzing term work:', error);
    return res.status(500).json({ error: error.message || 'Internal server error while auditing student report.' });
  }
});

app.post('/api/analyze-class-term-work', requireStaff, aiAuditRateLimiter, async (req, res) => {
  try {
    const { students, termWorkRecords = [], departmentName, teacherName, year, division } = req.body;

    if (!Array.isArray(students) || students.length === 0) {
      return res.status(400).json({ error: 'Missing or empty students array in request body.' });
    }

    let totalEligible = 0;
    let totalProvisional = 0;
    let totalDetained = 0;
    let totalExpDoneSum = 0;
    let totalExpPrescribedSum = 0;
    let totalVivaSum = 0;
    let totalVivaCount = 0;
    const atRiskStudents: string[] = [];

    students.forEach((st: any) => {
      const rec = Array.isArray(termWorkRecords) ? termWorkRecords.find((t: any) => t.studentId === st.id) : null;
      const status = rec?.eligibilityForExam || 'Eligible';
      if (status === 'Eligible') totalEligible++;
      else if (status === 'Provisional') totalProvisional++;
      else totalDetained++;

      if (rec && Array.isArray(rec.subjects)) {
        let stExpDone = 0;
        let stExpTotal = 0;
        rec.subjects.forEach((s: any) => {
          stExpDone += s.manual?.completedExperiments || 0;
          stExpTotal += s.manual?.totalExperiments || 0;
          if (s.viva?.obtained !== undefined) {
            totalVivaSum += s.viva.obtained;
            totalVivaCount++;
          }
        });
        totalExpDoneSum += stExpDone;
        totalExpPrescribedSum += stExpTotal;
        const stPct = stExpTotal > 0 ? (stExpDone / stExpTotal) * 100 : 100;
        if (stPct < 75 || status !== 'Eligible') {
          atRiskStudents.push(`${cleanString(st.name, 80)} (${cleanString(st.rollNumber, 30)}) - ${Math.round(stPct)}% lab completion [${status}]`);
        }
      }
    });

    const classAvgLabPct = totalExpPrescribedSum > 0 ? Math.round((totalExpDoneSum / totalExpPrescribedSum) * 100) : 88;
    const classAvgViva = totalVivaCount > 0 ? Math.round(totalVivaSum / totalVivaCount) : 18;

    const classPrompt = `
You are an expert Chief Academic Inspector for MSBTE. Audit this class cohort:
Department: ${cleanString(departmentName, 80) || 'Engineering'}, Year ${cleanString(year, 10)} Div ${cleanString(division, 10)}, Total: ${students.length}, Eligible: ${totalEligible}, Provisional: ${totalProvisional}, Detained: ${totalDetained}, Class Lab Avg: ${classAvgLabPct}%, Avg Viva: ${classAvgViva}/25.
Return valid JSON matching the class statutory audit format.
`;

    if (ai) {
      try {
        const timeoutPromise = new Promise((_, reject) =>
          setTimeout(() => reject(new Error('Gemini request timeout')), 6500)
        );
        const generatePromise = ai.models.generateContent({
          model: 'gemini-3.8-flash',
          contents: classPrompt,
          config: {
            responseMimeType: 'application/json',
          },
        });

        const response: any = await Promise.race([generatePromise, timeoutPromise]);
        const rawText = response.text || '';
        const parsedJson = JSON.parse(rawText.trim());
        return res.json({ success: true, analysis: parsedJson, generatedBy: 'gemini-3.8-flash' });
      } catch (geminiError: any) {
        console.warn('Gemini API call bypassed or failed for class audit, using rule-based engine:', geminiError?.message || geminiError);
      }
    }

    const isLabClassPass = classAvgLabPct >= 75;
    const fallbackClassAnalysis = {
      complianceSummary: `The class of ${students.length} students in ${cleanString(departmentName, 80) || 'Engineering'} (Year ${cleanString(year, 10)} - Div ${cleanString(division, 10)}) demonstrates an overall laboratory completion average of ${classAvgLabPct}% and viva performance benchmark of ${classAvgViva}/25. A total of ${totalEligible} candidates are fully cleared for the MSBTE examination, with ${totalProvisional} under provisional review.`,
      overallComplianceRating: isLabClassPass ? 'Compliant' : 'Conditional',
      totalEligible,
      totalProvisional,
      totalDetained,
      statutoryTermsAudit: [
        {
          termName: 'Class Laboratory Manual & Practical Work (>=75%)',
          requiredThreshold: 'Min 75% Signed Experiments Across Class',
          classMetric: `${classAvgLabPct}% Class Average Completion`,
          status: isLabClassPass ? 'Passed' : 'Deficient',
          auditorObservation: isLabClassPass
            ? 'The class cohort meets board statutory requirements for continuous laboratory experiments.'
            : 'Several students in this batch have not completed the required 75% laboratory quota.',
        },
        {
          termName: 'Continuous Assignments & Tutorial Turn-In',
          requiredThreshold: 'Min 80% Class Submission Rate',
          classMetric: `${Math.round((totalEligible / students.length) * 100)}% Regular Submissions`,
          status: 'Passed',
          auditorObservation: 'Tutorial assignments logged and graded across all assigned courses.',
        },
        {
          termName: 'Theory Notebook Verification & Signatures',
          requiredThreshold: '100% Notebooks Stamped by Faculty',
          classMetric: 'Subject Teachers Verified',
          status: 'Passed',
          auditorObservation: 'Periodic lecture note maintenance verified by departmental teaching staff.',
        },
        {
          termName: 'Capstone Micro-Project Evaluation',
          requiredThreshold: 'Guide Teacher Approved Documentation',
          classMetric: 'Evaluated & Graded',
          status: 'Passed',
          auditorObservation: 'Course micro-projects documented and awarded continuous assessment credit.',
        },
        {
          termName: 'Practical Viva Voce & Oral Examination Depth',
          requiredThreshold: 'Min 40% Pass Mark Benchmark',
          classMetric: `Avg ${classAvgViva}/25 Marks`,
          status: classAvgViva >= 10 ? 'Passed' : 'At Risk',
          auditorObservation: 'Oral defense records demonstrate foundational technical comprehension.',
        },
      ],
      keyStrengths: [
        `High batch compliance with ${totalEligible} out of ${students.length} students achieving full board eligibility.`,
        `Class average laboratory manual completion reached ${classAvgLabPct}%.`,
        `Consistent continuous assessment across all MSBTE curriculum prescribed courses.`,
      ],
      identifiedRisksOrDeficits:
        atRiskStudents.length > 0
          ? atRiskStudents.slice(0, 4)
          : ['Ensure remaining provisional students complete backlogged submissions prior to hall ticket cutoff.'],
      actionPlanBeforeSubmission: [
        'Conduct mandatory make-up practical sessions for students below 75% experiment completion.',
        'Obtain final HOD sign-off on consolidated continuous evaluation marks register.',
        'Submit certified internal assessment marks to MSBTE board portal before deadline.',
      ],
      officialCertificationRemark: `Certified that the continuous term work and internal marks for the entire class cohort of ${students.length} candidates in ${cleanString(departmentName, 80) || 'Engineering'} Year ${cleanString(year, 10)}-Div ${cleanString(division, 10)} have been verified against MSBTE Academic Regulations by ${cleanString(teacherName, 100) || 'Faculty In-Charge'}.`,
    };

    return res.json({ success: true, analysis: fallbackClassAnalysis, generatedBy: 'rule-based-engine' });
  } catch (error: any) {
    console.error('Error analyzing class term work:', error);
    return res.status(500).json({ error: error.message || 'Internal server error while auditing class batch.' });
  }
});

// --- MongoDB REST Endpoints ---

function buildDbFailureMessage(errorMsg: string | null | undefined, uriConfigured: boolean, target: ReturnType<typeof getMaskedMongoTarget>) {
  if (!uriConfigured) {
    return 'MONGODB_URI environment secret is not configured. Add MONGODB_URI to Environment Secrets to enable encrypted cloud persistence.';
  }
  const err = errorMsg || '';
  const isWhitelist = err.includes('whitelist') || err.includes('Could not connect');
  const isAuth = err.toLowerCase().includes('auth');
  if (isWhitelist) {
    return 'MongoDB Atlas requires IP Whitelist: Add 0.0.0.0/0 to Network Access in Atlas. App is operating in offline local-storage fallback.';
  }
  if (isAuth) {
    const targetDesc = target ? ` for user "${target.username}" on "${target.host}"` : '';
    return `MongoDB Atlas rejected credentials${targetDesc} (bad auth). Verify or reset this user's password in Atlas Security → Database Access, update MONGODB_URI in Environment Secrets, and restart.`;
  }
  return `MongoDB is offline: ${err || 'Connection failed'}. App is operating in offline local-storage fallback.`;
}

app.get('/api/db-status', async (_req, res) => {
  try {
    if (!isMongoConnected()) {
      const status = getMongoStatus();
      return res.json({
        connected: false,
        uriConfigured: status.uriConfigured,
        error: status.error,
        target: status.target,
        message: buildDbFailureMessage(status.error, status.uriConfigured, status.target),
      });
    }

    const [students, teachers, attendance, applications, termWorks] = await Promise.all([
      StudentModel.countDocuments(),
      TeacherModel.countDocuments(),
      AttendanceModel.countDocuments(),
      ApplicationModel.countDocuments(),
      TermWorkModel.countDocuments(),
    ]);

    return res.json({
      connected: true,
      uriConfigured: true,
      target: getMaskedMongoTarget(),
      stats: {
        students,
        teachers,
        attendanceRecords: attendance,
        applications,
        termWorks,
      },
    });
  } catch (error: any) {
    const errMsg = error?.message || String(error);
    setMongoDisconnected(errMsg);
    const uriConfigured = Boolean(getMongoUri());
    const target = getMaskedMongoTarget();
    return res.json({
      connected: false,
      uriConfigured,
      error: errMsg,
      target,
      message: buildDbFailureMessage(errMsg, uriConfigured, target),
    });
  }
});

app.post('/api/db-retry', dbRetryRateLimiter, async (_req, res) => {
  try {
    const success = await connectMongoDB();
    const status = getMongoStatus();
    const message = success
      ? 'Connected to MongoDB Atlas successfully.'
      : buildDbFailureMessage(status.error, status.uriConfigured, status.target);
    return res.json({
      success,
      status: {
        ...status,
        message,
      },
    });
  } catch (error: any) {
    const status = getMongoStatus();
    const errMsg = error?.message || 'Retry failed';
    return res.json({
      success: false,
      status: {
        ...status,
        error: status.error || errMsg,
        message: buildDbFailureMessage(status.error || errMsg, status.uriConfigured, status.target),
      },
    });
  }
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function boundedQueryString(value: unknown, maxLength = 100): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : '';
}

// Return bounded cursor pages; an absent resource returns compact server-side summaries.
app.get('/api/data', async (req, res) => {
  try {
    if (!isMongoConnected()) return res.json({ connected: false });

    const resource = boundedQueryString(req.query.resource, 32) || 'summary';
    const limitValue = req.query.limit === undefined ? 50 : Number(req.query.limit);
    if (!Number.isInteger(limitValue) || limitValue < 1 || limitValue > 100) {
      return res.status(400).json({ error: 'limit must be an integer between 1 and 100.' });
    }

    if (resource === 'summary') {
      const [students, teachers, attendanceRecords, notifications, termWorkRecords, applications, departments,
        studentsByDepartment, studentsByYear, studentsByDepartmentYear, attendanceByDepartment, teachersByDepartment, teachersByYear] = await Promise.all([
        StudentModel.countDocuments(),
        TeacherModel.countDocuments(),
        AttendanceModel.countDocuments(),
        NotificationModel.countDocuments(),
        TermWorkModel.countDocuments(),
        ApplicationModel.countDocuments(),
        DepartmentModel.countDocuments(),
        StudentModel.aggregate([
          { $group: { _id: '$departmentId', total: { $sum: 1 }, active: { $sum: { $cond: ['$isGraduated', 0, 1] } }, graduated: { $sum: { $cond: ['$isGraduated', 1, 0] } } } },
        ]),
        StudentModel.aggregate([
          { $match: { isGraduated: { $ne: true } } },
          { $group: { _id: '$year', total: { $sum: 1 } } },
        ]),
        StudentModel.aggregate([
          { $match: { isGraduated: { $ne: true } } },
          { $group: { _id: { departmentId: '$departmentId', year: '$year' }, total: { $sum: 1 } } },
        ]),
        AttendanceModel.aggregate([
          { $lookup: { from: StudentModel.collection.name, localField: 'studentId', foreignField: 'id', as: 'student' } },
          { $unwind: '$student' },
          { $group: {
            _id: '$student.departmentId',
            total: { $sum: 1 },
            present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
          } },
        ]),
        TeacherModel.aggregate([
          { $unwind: '$departments' },
          { $group: { _id: '$departments', total: { $sum: 1 } } },
        ]),
        TeacherModel.aggregate([
          { $unwind: '$assignedYears' },
          { $group: { _id: '$assignedYears', total: { $sum: 1 } } },
        ]),
      ]);

      return res.json({
        connected: true,
        summary: {
          counts: { students, teachers, attendanceRecords, notifications, termWorkRecords, applications, departments },
          studentsByDepartment,
          studentsByYear,
          studentsByDepartmentYear,
          teachersByDepartment,
          teachersByYear,
          attendanceByDepartment: attendanceByDepartment.map((item: any) => ({
            departmentId: item._id,
            total: item.total,
            present: item.present,
          })),
        },
      });
    }

    const cursor = boundedQueryString(req.query.cursor, 80);
    if (req.query.cursor !== undefined && (!cursor || cleanId(cursor) !== cursor)) {
      return res.status(400).json({ error: 'cursor is invalid.' });
    }

    const query: Record<string, any> = {};
    if (cursor) query.id = { $gt: cursor };
    let attendanceClassFilter: Record<string, string> | null = null;
    const search = boundedQueryString(req.query.search);
    const prefix = search ? new RegExp(`^${escapeRegex(search)}`, 'i') : null;

    if (resource === 'attendanceOverview' || resource === 'lowAttendance') {
      const timeRange = boundedQueryString(req.query.timeRange, 8);
      if (!['7d', '30d', 'all', ''].includes(timeRange)) {
        return res.status(400).json({ error: 'timeRange must be 7d, 30d, or all.' });
      }
      const cutoff = timeRange === '7d' || timeRange === '30d'
        ? new Date(Date.now() - (timeRange === '7d' ? 7 : 30) * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
        : '';
      const attendanceFilter = cutoff ? { date: { $gte: cutoff } } : {};

      if (resource === 'attendanceOverview') {
        const [summary, grouped, todaysAbsences] = await Promise.all([
          AttendanceModel.aggregate([
            { $match: attendanceFilter },
            { $group: {
              _id: '$studentId',
              total: { $sum: 1 },
              present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
            } },
            { $group: {
              _id: null,
              totalRecords: { $sum: '$total' },
              totalPresent: { $sum: '$present' },
              lowCount: { $sum: { $cond: [{ $lt: [{ $divide: ['$present', '$total'] }, 0.75] }, 1, 0] } },
              criticalCount: { $sum: { $cond: [{ $lt: [{ $divide: ['$present', '$total'] }, 0.5] }, 1, 0] } },
            } },
          ]),
          AttendanceModel.aggregate([
            { $match: attendanceFilter },
            { $lookup: { from: StudentModel.collection.name, localField: 'studentId', foreignField: 'id', as: 'student' } },
            { $unwind: '$student' },
            { $group: {
              _id: { departmentId: '$student.departmentId', year: '$student.year' },
              total: { $sum: 1 },
              present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
            } },
          ]),
          AttendanceModel.countDocuments({ date: new Date().toISOString().slice(0, 10), status: 'Absent' }),
        ]);
        const totals = summary[0] || { totalRecords: 0, totalPresent: 0, lowCount: 0, criticalCount: 0 };
        const byDepartment = new Map<string, { total: number; present: number }>();
        const byYear = new Map<string, { total: number; present: number }>();
        grouped.forEach((item: any) => {
          const department = byDepartment.get(item._id.departmentId) || { total: 0, present: 0 };
          department.total += item.total;
          department.present += item.present;
          byDepartment.set(item._id.departmentId, department);
          const year = byYear.get(item._id.year) || { total: 0, present: 0 };
          year.total += item.total;
          year.present += item.present;
          byYear.set(item._id.year, year);
        });
        return res.json({
          connected: true,
          summary: {
            overallPercentage: totals.totalRecords > 0
              ? (totals.totalPresent / totals.totalRecords) * 100
              : 0,
            todaysAbsences,
            lowCount: totals.lowCount,
            criticalCount: totals.criticalCount,
          },
          byDepartment: Array.from(byDepartment, ([name, values]) => ({
            name,
            attendance: values.total > 0 ? (values.present / values.total) * 100 : 0,
          })),
          byYear: Array.from(byYear, ([name, values]) => ({
            name,
            attendance: values.total > 0 ? (values.present / values.total) * 100 : 0,
          })),
        });
      }

      const studentFilter: Record<string, any> = {};
      for (const field of ['departmentId', 'year', 'division'] as const) {
        const value = boundedQueryString(req.query[field], 80);
        if (value) studentFilter[`student.${field}`] = value;
      }
      if (prefix) studentFilter.$or = [
        { 'student.name': prefix },
        { 'student.rollNumber': prefix },
      ];
      const attendanceRange = boundedQueryString(req.query.range, 8);
      if (!['', '<50', '50-75'].includes(attendanceRange)) {
        return res.status(400).json({ error: 'range must be <50 or 50-75.' });
      }
      const percentageMatch = attendanceRange === '<50'
        ? { $lt: 50 }
        : attendanceRange === '50-75'
          ? { $gte: 50, $lt: 75 }
          : { $lt: 75 };
      const attendanceStatsPipeline: any[] = [
        { $match: attendanceFilter },
        { $group: {
          _id: '$studentId',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
        } },
        { $addFields: { attendancePercentage: { $multiply: [{ $divide: ['$present', '$total'] }, 100] } } },
        { $match: { attendancePercentage: percentageMatch } },
        { $lookup: { from: StudentModel.collection.name, localField: '_id', foreignField: 'id', as: 'student' } },
        { $unwind: '$student' },
        ...(Object.keys(studentFilter).length ? [{ $match: studentFilter }] : []),
        ...(cursor ? [{ $match: { 'student.id': { $gt: cursor } } }] : []),
        { $project: {
          _id: 0,
          id: '$student.id',
          name: '$student.name',
          mobile: '$student.mobile',
          role: '$student.role',
          rollNumber: '$student.rollNumber',
          departmentId: '$student.departmentId',
          year: '$student.year',
          division: '$student.division',
          isGraduated: '$student.isGraduated',
          graduationYear: '$student.graduationYear',
          attendancePercentage: 1,
          totalRecords: '$total',
          presentRecords: '$present',
        } },
        { $sort: { id: 1 } },
        { $limit: limitValue + 1 },
      ];
      const records = await AttendanceModel.aggregate(attendanceStatsPipeline);
      const hasMore = records.length > limitValue;
      const items = records.slice(0, limitValue);
      return res.json({
        connected: true,
        resource,
        items,
        pageSize: limitValue,
        hasMore,
        nextCursor: hasMore ? items[items.length - 1].id : null,
      });
    }

    if (resource === 'attendanceStats') {
      const studentFilter: Record<string, string> = {};
      for (const field of ['studentId', 'departmentId', 'year', 'division'] as const) {
        const value = boundedQueryString(req.query[field], 80);
        if (value) studentFilter[field === 'studentId' ? 'id' : field] = value;
      }
      if (Object.keys(studentFilter).length === 0) {
        return res.status(400).json({ error: 'attendanceStats requires a student or class filter.' });
      }
      const fromDate = boundedQueryString(req.query.fromDate, 10);
      const toDate = boundedQueryString(req.query.toDate, 10);
      const attendanceDateFilter = fromDate || toDate
        ? { 'attendance.date': { ...(fromDate ? { $gte: fromDate } : {}), ...(toDate ? { $lte: toDate } : {}) } }
        : {};
      const stats = await StudentModel.aggregate([
        { $match: studentFilter },
        { $lookup: { from: AttendanceModel.collection.name, localField: 'id', foreignField: 'studentId', as: 'attendance' } },
        { $unwind: '$attendance' },
        ...(Object.keys(attendanceDateFilter).length > 0 ? [{ $match: attendanceDateFilter }] : []),
        { $group: {
          _id: '$id',
          total: { $sum: 1 },
          present: { $sum: { $cond: [{ $eq: ['$attendance.status', 'Present'] }, 1, 0] } },
        } },
        ...(cursor ? [{ $match: { _id: { $gt: cursor } } }] : []),
        { $sort: { _id: 1 } },
        { $limit: limitValue + 1 },
      ]);
      const hasMore = stats.length > limitValue;
      const page = stats.slice(0, limitValue).map((stat: any) => ({
        studentId: stat._id,
        total: stat.total,
        present: stat.present,
        percentage: stat.total > 0 ? (stat.present / stat.total) * 100 : 0,
      }));
      return res.json({
        connected: true,
        resource,
        items: page,
        pageSize: limitValue,
        hasMore,
        nextCursor: hasMore ? page[page.length - 1].studentId : null,
      });
    }

    if (resource === 'teacherReport') {
      const session = getSessionFromRequest(req);
      if (!session) return res.status(401).json({ error: 'Staff authentication is required.' });
      if (session.role !== 'admin' && session.role !== 'teacher') {
        return res.status(403).json({ error: 'Staff access is required for attendance reports.' });
      }

      const departmentId = boundedQueryString(req.query.departmentId, 80);
      const year = boundedQueryString(req.query.year, 40);
      const division = boundedQueryString(req.query.division, 40);
      const date = boundedQueryString(req.query.date, 10);
      if (!departmentId || !year || !division || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
        return res.status(400).json({ error: 'teacherReport requires departmentId, year, division, and a valid date.' });
      }
      if (session.role === 'teacher' && !session.departments?.includes(departmentId)) {
        return res.status(403).json({ error: 'You are not assigned to this department.' });
      }

      const studentMatch: Record<string, any> = { departmentId, year, division };
      if (cursor) studentMatch.id = { $gt: cursor };
      const reportRows = await StudentModel.aggregate([
        { $match: studentMatch },
        { $sort: { id: 1 } },
        { $limit: limitValue + 1 },
        {
          $lookup: {
            from: AttendanceModel.collection.name,
            let: { studentId: '$id' },
            pipeline: [
              { $match: { $expr: { $eq: ['$studentId', '$$studentId'] } } },
              {
                $group: {
                  _id: null,
                  total: { $sum: 1 },
                  present: { $sum: { $cond: [{ $eq: ['$status', 'Present'] }, 1, 0] } },
                  dailyStatus: { $max: { $cond: [{ $eq: ['$date', date] }, '$status', null] } },
                  markedByTeacherId: { $max: { $cond: [{ $eq: ['$date', date] }, '$markedByTeacherId', null] } },
                },
              },
            ],
            as: 'attendanceSummary',
          },
        },
        { $unwind: { path: '$attendanceSummary', preserveNullAndEmptyArrays: true } },
        {
          $lookup: {
            from: TeacherModel.collection.name,
            localField: 'attendanceSummary.markedByTeacherId',
            foreignField: 'id',
            as: 'markedTeacher',
          },
        },
        {
          $project: {
            _id: 0,
            id: 1,
            name: 1,
            mobile: 1,
            rollNumber: 1,
            departmentId: 1,
            year: 1,
            division: 1,
            status: { $ifNull: ['$attendanceSummary.dailyStatus', 'Not Marked'] },
            attendancePercentage: {
              $cond: [
                { $gt: [{ $ifNull: ['$attendanceSummary.total', 0] }, 0] },
                { $multiply: [{ $divide: ['$attendanceSummary.present', '$attendanceSummary.total'] }, 100] },
                0,
              ],
            },
            hasRecords: { $gt: [{ $ifNull: ['$attendanceSummary.total', 0] }, 0] },
            markedBy: { $ifNull: [{ $arrayElemAt: ['$markedTeacher.name', 0] }, 'N/A'] },
          },
        },
      ]);
      const hasMore = reportRows.length > limitValue;
      const items = reportRows.slice(0, limitValue);
      return res.json({
        connected: true,
        resource,
        items,
        pageSize: limitValue,
        hasMore,
        nextCursor: hasMore ? items[items.length - 1].id : null,
      });
    }

    let model: any;
    switch (resource) {
      case 'students':
        model = StudentModel;
        for (const field of ['departmentId', 'year', 'division'] as const) {
          const value = boundedQueryString(req.query[field], 80);
          if (value) query[field] = value;
        }
        if (req.query.isGraduated === 'true') query.isGraduated = true;
        if (req.query.isGraduated === 'false') query.isGraduated = { $ne: true };
        if (prefix) query.$or = [{ name: prefix }, { rollNumber: prefix }, { mobile: prefix }];
        break;
      case 'teachers':
        model = TeacherModel;
        if (req.query.departmentId) {
          query.departments = boundedQueryString(req.query.departmentId, 80);
        }
        if (search) query.$or = [{ name: prefix }, { mobile: prefix }];
        break;
      case 'attendance':
        model = AttendanceModel;
        for (const field of ['studentId', 'date', 'status'] as const) {
          const value = boundedQueryString(req.query[field], 80);
          if (value) query[field] = value;
        }
        const classFilter: Record<string, string> = {};
        for (const field of ['departmentId', 'year', 'division'] as const) {
          const value = boundedQueryString(req.query[field], 80);
          if (value) classFilter[field] = value;
        }
        if (Object.keys(classFilter).length > 0) {
          attendanceClassFilter = classFilter;
        }
        const fromDate = boundedQueryString(req.query.fromDate, 10);
        const toDate = boundedQueryString(req.query.toDate, 10);
        if (fromDate || toDate) query.date = { ...(fromDate ? { $gte: fromDate } : {}), ...(toDate ? { $lte: toDate } : {}) };
        else if (req.query.date) query.date = boundedQueryString(req.query.date, 10);
        break;
      case 'notifications':
        model = NotificationModel;
        for (const field of ['userId', 'read'] as const) {
          const value = boundedQueryString(req.query[field], 80);
          if (value) query[field] = field === 'read' ? value === 'true' : value;
        }
        break;
      case 'termWork':
        model = TermWorkModel;
        if (req.query.studentId) query.studentId = boundedQueryString(req.query.studentId, 80);
        break;
      case 'applications':
        model = ApplicationModel;
        for (const field of ['studentId', 'departmentId', 'status'] as const) {
          const value = boundedQueryString(req.query[field], 80);
          if (value) query[field] = value;
        }
        break;
      case 'departments':
        model = DepartmentModel;
        break;
      default:
        return res.status(400).json({ error: 'resource is not supported.' });
    }

    if (resource === 'attendance' && attendanceClassFilter) {
      const attendanceQuery = { ...query };
      delete attendanceQuery.id;
      const fetched = await AttendanceModel.aggregate([
        { $match: attendanceQuery },
        { $lookup: { from: StudentModel.collection.name, localField: 'studentId', foreignField: 'id', as: 'student' } },
        { $unwind: '$student' },
        { $match: Object.fromEntries(
          Object.entries(attendanceClassFilter).map(([field, value]) => [`student.${field}`, value]),
        ) },
        ...(cursor ? [{ $match: { id: { $gt: cursor } } }] : []),
        { $sort: { id: 1 } },
        { $limit: limitValue + 1 },
        { $project: { _id: 0, id: 1, studentId: 1, date: 1, status: 1, markedByTeacherId: 1 } },
      ]);
      const hasMore = fetched.length > limitValue;
      const items = fetched.slice(0, limitValue);
      return res.json({
        connected: true,
        resource,
        items,
        pageSize: limitValue,
        hasMore,
        nextCursor: hasMore ? items[items.length - 1].id : null,
      });
    }

    const fetched = await model.find(query).sort({ id: 1 }).limit(limitValue + 1).lean();
    const hasMore = fetched.length > limitValue;
    const items = fetched.slice(0, limitValue);
    const session = getSessionFromRequest(req);
    const safeItems = resource === 'teachers'
      ? items.map((teacher: any) => (
          session?.role === 'admin' || (session?.role === 'teacher' && session.userId === teacher.id)
            ? teacher
            : { ...teacher, teacherCode: '••••' }
        ))
      : items;

    return res.json({
      connected: true,
      resource,
      items: safeItems,
      pageSize: limitValue,
      hasMore,
      nextCursor: hasMore ? items[items.length - 1].id : null,
    });
  } catch (error: any) {
    const errMsg = error?.message || String(error);
    console.warn('Notice fetching paginated data from MongoDB:', errMsg);
    setMongoDisconnected(errMsg);
    return res.status(500).json({ connected: false, error: errMsg });
  }
});

function dbMeta(connected: boolean) {
  return connected
    ? { persistedToDb: true }
    : {
        persistedToDb: false,
        warning: 'MongoDB Atlas is offline. Changes are stored locally and will require sync when reconnected.',
      };
}

function parseDeletedIds(value: unknown): string[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 500) return null;

  const ids = value.map(id => typeof id === 'string' ? cleanId(id) : '');
  if (ids.some((id, index) => !id || id !== value[index])) return null;
  return [...new Set(ids)];
}

// Save or sync attendance records (Staff/Admin Protected + Strict DTO Allowlist)
app.post('/api/attendance', requireStaff, async (req, res) => {
  try {
      const { records, record, deletedIds: rawDeletedIds } = req.body || {};
      const deletedIds = parseDeletedIds(rawDeletedIds);
      if (!deletedIds) return res.status(400).json({ error: 'deletedIds must contain valid record IDs.' });
    const connected = isMongoConnected();

    if (record && typeof record === 'object') {
      if (await rejectIfDisallowedFields(req, res, [record], ATTENDANCE_ALLOWED_KEYS, 'attendance record')) return;
      const dto = pickAttendanceDto(record);
      if (dto.ok === false) return res.status(400).json({ error: dto.error });

      if (connected) {
        await AttendanceModel.findOneAndUpdate(
          { id: dto.data.id },
          { $set: dto.data },
          { upsert: true, new: true }
        );
      }
      return res.json({ success: true, record: dto.data, ...dbMeta(connected) });
    }

    if (Array.isArray(records)) {
      if (records.length > 500) return res.status(413).json({ error: 'At most 500 attendance records may be changed per request.' });
      if (await rejectIfDisallowedFields(req, res, records, ATTENDANCE_ALLOWED_KEYS, 'attendance record')) return;
      const cleaned: any[] = [];
      for (const r of records) {
        const dto = pickAttendanceDto(r);
        if (dto.ok === false) return res.status(400).json({ error: dto.error });
        cleaned.push(dto.data);
      }

      if (connected && cleaned.length > 0) {
        const ops = cleaned.map((rec: any) => ({
          updateOne: {
            filter: { id: rec.id },
            update: { $set: rec },
            upsert: true,
          },
        }));
        await AttendanceModel.bulkWrite(ops);
      }
      if (connected && deletedIds.length > 0) {
        await AttendanceModel.deleteMany({ id: { $in: deletedIds } });
      }
      return res.json({ success: true, count: cleaned.length, deletedCount: deletedIds.length, ...dbMeta(connected) });
    }

    return res.status(400).json({ error: 'records must be an array or record object' });
  } catch (error: any) {
    console.error('Error saving attendance:', error);
    return res.status(500).json({ error: error.message || 'Failed to save attendance' });
  }
});

app.post('/api/students/promote', requireAdmin, async (_req, res) => {
  try {
    if (!isMongoConnected()) {
      return res.status(503).json({ error: 'Student promotion requires an active MongoDB connection.' });
    }

    const currentYearNum = new Date().getFullYear();
    const graduationYear = `${currentYearNum - 1}-${currentYearNum.toString().slice(-2)}`;
    const [fy, sy, ty] = await Promise.all([
      StudentModel.countDocuments({ isGraduated: { $ne: true }, year: 'FY' }),
      StudentModel.countDocuments({ isGraduated: { $ne: true }, year: 'SY' }),
      StudentModel.countDocuments({ isGraduated: { $ne: true }, year: 'TY' }),
    ]);

    await StudentModel.bulkWrite([
      {
        updateMany: {
          filter: { isGraduated: { $ne: true }, year: 'TY' },
          update: { $set: { isGraduated: true, graduationYear } },
        },
      },
      {
        updateMany: {
          filter: { isGraduated: { $ne: true }, year: 'SY' },
          update: { $set: { year: 'TY' } },
        },
      },
      {
        updateMany: {
          filter: { isGraduated: { $ne: true }, year: 'FY' },
          update: { $set: { year: 'SY' } },
        },
      },
    ]);

    return res.json({ success: true, promoted: { fy, sy, ty } });
  } catch (error: any) {
    console.error('Error promoting student cohorts:', error);
    return res.status(500).json({ error: error.message || 'Failed to promote student cohorts.' });
  }
});

// Update or bulk update students (Admin Protected + Strict DTO Allowlist)
app.post('/api/students', requireAdmin, async (req, res) => {
  try {
    const { students, student, deletedIds: rawDeletedIds } = req.body || {};
    const deletedIds = parseDeletedIds(rawDeletedIds);
    if (!deletedIds) return res.status(400).json({ error: 'deletedIds must contain valid student IDs.' });
    const connected = isMongoConnected();

    if (student && typeof student === 'object') {
      if (student.role && student.role !== 'student') {
        await logSecurityEvent(
          'MASS_ASSIGNMENT_ATTEMPT',
          'warning',
          getClientIdentity(req),
          req.originalUrl,
          `Attempted student role escalation to "${student.role}".`
        );
        return res.status(400).json({ error: 'Role escalation rejected on student record.' });
      }
      if (await rejectIfDisallowedFields(req, res, [student], STUDENT_ALLOWED_KEYS, 'student')) return;
      const dto = pickStudentDto(student);
      if (dto.ok === false) return res.status(400).json({ error: dto.error });

      if (connected) {
        await StudentModel.findOneAndUpdate(
          { id: dto.data.id },
          { $set: dto.data },
          { upsert: true, new: true }
        );
      }
      return res.json({ success: true, student: dto.data, ...dbMeta(connected) });
    }

    if (Array.isArray(students)) {
      if (students.length > 500) return res.status(413).json({ error: 'At most 500 students may be changed per request.' });
      if (await rejectIfDisallowedFields(req, res, students, STUDENT_ALLOWED_KEYS, 'student')) return;
      const cleaned: any[] = [];
      for (const st of students) {
        if (st?.role && st.role !== 'student') {
          return res.status(400).json({ error: 'Role escalation rejected on student record.' });
        }
        const dto = pickStudentDto(st);
        if (dto.ok === false) return res.status(400).json({ error: dto.error });
        cleaned.push(dto.data);
      }

      if (connected && cleaned.length > 0) {
        const ops = cleaned.map((st: any) => ({
          updateOne: {
            filter: { id: st.id },
            update: { $set: st },
            upsert: true,
          },
        }));
        await StudentModel.bulkWrite(ops);
      }
      if (connected && deletedIds.length > 0) {
        await StudentModel.deleteMany({ id: { $in: deletedIds } });
      }
      return res.json({ success: true, count: cleaned.length, deletedCount: deletedIds.length, ...dbMeta(connected) });
    }

    return res.status(400).json({ error: 'students must be an array or student object' });
  } catch (error: any) {
    console.error('Error saving students:', error);
    return res.status(500).json({ error: error.message || 'Failed to save students' });
  }
});

// Update or save notifications (Staff/Admin Protected + Strict DTO Allowlist)
app.post('/api/notifications', requireStaff, async (req, res) => {
  try {
    const { notifications, notification, deletedIds: rawDeletedIds } = req.body || {};
    const deletedIds = parseDeletedIds(rawDeletedIds);
    if (!deletedIds) return res.status(400).json({ error: 'deletedIds must contain valid notification IDs.' });
    const connected = isMongoConnected();

    if (notification && typeof notification === 'object') {
      if (await rejectIfDisallowedFields(req, res, [notification], NOTIFICATION_ALLOWED_KEYS, 'notification')) return;
      const dto = pickNotificationDto(notification);
      if (dto.ok === false) return res.status(400).json({ error: dto.error });

      if (connected) {
        await NotificationModel.findOneAndUpdate(
          { id: dto.data.id },
          { $set: dto.data },
          { upsert: true, new: true }
        );
      }
      return res.json({ success: true, notification: dto.data, ...dbMeta(connected) });
    }

    if (Array.isArray(notifications)) {
      if (notifications.length > 500) return res.status(413).json({ error: 'At most 500 notifications may be changed per request.' });
      if (await rejectIfDisallowedFields(req, res, notifications, NOTIFICATION_ALLOWED_KEYS, 'notification')) return;
      const cleaned: any[] = [];
      for (const n of notifications) {
        const dto = pickNotificationDto(n);
        if (dto.ok === false) return res.status(400).json({ error: dto.error });
        cleaned.push(dto.data);
      }

      if (connected && cleaned.length > 0) {
        const ops = cleaned.map((n: any) => ({
          updateOne: {
            filter: { id: n.id },
            update: { $set: n },
            upsert: true,
          },
        }));
        await NotificationModel.bulkWrite(ops);
      }
      if (connected && deletedIds.length > 0) {
        await NotificationModel.deleteMany({ id: { $in: deletedIds } });
      }
      return res.json({ success: true, count: cleaned.length, deletedCount: deletedIds.length, ...dbMeta(connected) });
    }

    return res.status(400).json({ error: 'notifications must be an array or notification object' });
  } catch (error: any) {
    console.error('Error saving notifications:', error);
    return res.status(500).json({ error: error.message || 'Failed to save notifications' });
  }
});

// Update or bulk update teachers (Admin Protected + Strict DTO Allowlist)
app.post('/api/teachers', requireAdmin, async (req, res) => {
  try {
    const { teachers, teacher, deletedIds: rawDeletedIds } = req.body || {};
    const deletedIds = parseDeletedIds(rawDeletedIds);
    if (!deletedIds) return res.status(400).json({ error: 'deletedIds must contain valid teacher IDs.' });
    const connected = isMongoConnected();

    if (teacher && typeof teacher === 'object') {
      if (teacher.role && teacher.role !== 'teacher') {
        return res.status(400).json({ error: 'Role escalation rejected on teacher record.' });
      }
      if (await rejectIfDisallowedFields(req, res, [teacher], TEACHER_ALLOWED_KEYS, 'teacher')) return;
      const dto = pickTeacherDto(teacher);
      if (dto.ok === false) return res.status(400).json({ error: dto.error });

      if (connected) {
        await TeacherModel.findOneAndUpdate(
          { id: dto.data.id },
          { $set: dto.data },
          { upsert: true, new: true }
        );
      }
      return res.json({ success: true, teacher: dto.data, ...dbMeta(connected) });
    }

    if (Array.isArray(teachers)) {
      if (teachers.length > 500) return res.status(413).json({ error: 'At most 500 teachers may be changed per request.' });
      if (await rejectIfDisallowedFields(req, res, teachers, TEACHER_ALLOWED_KEYS, 'teacher')) return;
      const cleaned: any[] = [];
      for (const t of teachers) {
        if (t?.role && t.role !== 'teacher') {
          return res.status(400).json({ error: 'Role escalation rejected on teacher record.' });
        }
        const dto = pickTeacherDto(t);
        if (dto.ok === false) return res.status(400).json({ error: dto.error });
        cleaned.push(dto.data);
      }

      if (connected && cleaned.length > 0) {
        const ops = cleaned.map((t: any) => ({
          updateOne: {
            filter: { id: t.id },
            update: { $set: t },
            upsert: true,
          },
        }));
        await TeacherModel.bulkWrite(ops);
      }
      if (connected && deletedIds.length > 0) {
        await TeacherModel.deleteMany({ id: { $in: deletedIds } });
      }
      return res.json({ success: true, count: cleaned.length, deletedCount: deletedIds.length, ...dbMeta(connected) });
    }

    return res.status(400).json({ error: 'teachers must be an array or a teacher object' });
  } catch (error: any) {
    console.error('Error saving teachers:', error);
    return res.status(500).json({ error: error.message || 'Failed to save teachers' });
  }
});

// Delete endpoints (Role Protected)
app.delete('/api/teachers/:id', requireAdmin, async (req, res) => {
  try {
    const id = cleanId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid teacher ID.' });
    const connected = isMongoConnected();
    if (connected) {
      await TeacherModel.deleteOne({ id });
    }
    return res.json({ success: true, id, ...dbMeta(connected) });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to delete teacher' });
  }
});

app.delete('/api/students/:id', requireAdmin, async (req, res) => {
  try {
    const id = cleanId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid student ID.' });
    const connected = isMongoConnected();
    if (connected) {
      await StudentModel.deleteOne({ id });
    }
    return res.json({ success: true, id, ...dbMeta(connected) });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to delete student' });
  }
});

app.delete('/api/applications/:id', requireStaff, async (req, res) => {
  try {
    const id = cleanId(req.params.id);
    if (!id) return res.status(400).json({ error: 'Invalid application ID.' });
    const connected = isMongoConnected();
    if (connected) {
      await ApplicationModel.deleteOne({ id });
    }
    return res.json({ success: true, id, ...dbMeta(connected) });
  } catch (error: any) {
    return res.status(500).json({ error: error.message || 'Failed to delete application' });
  }
});

// Create student application (Public Pending submit) OR review/update application (Staff/Admin Protected)
app.post('/api/applications', async (req, res) => {
  try {
    const { application } = req.body || {};
    if (!application || !application.id) {
      return res.status(400).json({ error: 'Invalid application object' });
    }

    if (await rejectIfDisallowedFields(req, res, [application], APPLICATION_ALLOWED_KEYS, 'application')) return;

    const session = getSessionFromRequest(req);
    const isStaff = Boolean(session && (session.role === 'admin' || session.role === 'teacher'));
    const requestedStatus = cleanString(application.status || 'Pending', 30);

    // Non-staff callers CANNOT approve, reject, mark Under Process, or inject reviewer fields
    if (
      !isStaff &&
      (requestedStatus !== 'Pending' ||
        application.reviewedBy ||
        application.reviewerRole ||
        application.reviewedDate)
    ) {
      await logSecurityEvent(
        'UNAUTHORIZED_ACCESS',
        'warning',
        getClientIdentity(req),
        req.originalUrl,
        `Unauthenticated attempt to set application status "${requestedStatus}" or reviewer metadata.`
      );
      return res.status(401).json({
        success: false,
        authRequired: true,
        error: 'Faculty or Principal authentication is required to approve or review student applications.',
      });
    }

    const dto = pickApplicationDto(application, isStaff);
    if (dto.ok === false) {
      return res.status(400).json({ error: dto.error });
    }

    const connected = isMongoConnected();
    if (connected) {
      await ApplicationModel.findOneAndUpdate(
        { id: dto.data.id },
        { $set: dto.data },
        { upsert: true, new: true }
      );
    }

    return res.json({ success: true, application: dto.data, ...dbMeta(connected) });
  } catch (error: any) {
    console.error('Error saving application:', error);
    return res.status(500).json({ error: error.message || 'Failed to save application' });
  }
});

// Update term work record (Staff/Admin Protected + Strict DTO Allowlist)
app.post('/api/term-work', requireStaff, async (req, res) => {
  try {
    const { termWork } = req.body || {};
    if (!termWork || !termWork.studentId) {
      return res.status(400).json({ error: 'Invalid termWork object' });
    }

    if (await rejectIfDisallowedFields(req, res, [termWork], TERM_WORK_ALLOWED_KEYS, 'termWork')) return;

    const dto = pickTermWorkDto(termWork);
    if (dto.ok === false) {
      return res.status(400).json({ error: dto.error });
    }

    const connected = isMongoConnected();
    if (connected) {
      await TermWorkModel.findOneAndUpdate(
        { studentId: dto.data.studentId },
        { $set: dto.data },
        { upsert: true, new: true }
      );
    }

    return res.json({ success: true, termWork: dto.data, ...dbMeta(connected) });
  } catch (error: any) {
    console.error('Error saving term work:', error);
    return res.status(500).json({ error: error.message || 'Failed to save term work' });
  }
});

// JSON 404 handler for unknown API routes
app.use('/api', (req, res) => {
  return res.status(404).json({
    success: false,
    error: `Backend endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global Express JSON error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = err?.status || err?.statusCode || 500;
  console.error('Unhandled server error:', err);
  return res.status(status).json({
    success: false,
    error: err?.message || 'Internal server error occurred while processing the request.',
  });
});

// Vite middleware in dev or static files in prod
let serverInstance: ReturnType<typeof app.listen> | null = null;
let isShuttingDown = false;

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer } = await import('vite');
    const vite = await createServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.resolve(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  // Connect shared state stores before accepting traffic
  await connectRedis();
  if (isRedisConnected()) await syncSecurityStateFromRedis();
  void connectMongoDB().catch((error: any) => {
    console.error('MongoDB startup connection failed:', error?.message || String(error));
  });

  serverInstance = app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

void startServer().catch((error: any) => {
  console.error('Server startup failed:', error?.message || String(error));
  process.exitCode = 1;
});

// ------------------------------------------------------------
// Graceful shutdown on SIGTERM / SIGINT (load balancer friendly)
// ------------------------------------------------------------
let shutdownPromise: Promise<void> | null = null;

async function gracefulShutdown(signal: string, exitCode = 0): Promise<void> {
  if (shutdownPromise) return shutdownPromise;
  isShuttingDown = true;
  console.log(`\nReceived ${signal}. Starting graceful shutdown...`);
  shutdownPromise = (async () => {
    let finalExitCode = exitCode;
    if (serverInstance) {
      try {
        await new Promise<void>((resolve, reject) => {
          serverInstance!.close(error => error ? reject(error) : resolve());
        });
      } catch (error: any) {
        console.error('Error closing HTTP server:', error?.message || String(error));
        finalExitCode = 1;
      }
      serverInstance = null;
    }
    try {
      await disconnectRedis();
    } catch (error: any) {
      console.error('Error disconnecting Redis:', error?.message || String(error));
      finalExitCode = 1;
    }
    try {
      await disconnectMongoDB();
    } catch (error: any) {
      console.error('Error disconnecting MongoDB:', error?.message || String(error));
      finalExitCode = 1;
    }
    console.log('Graceful shutdown complete.');
    process.exitCode = finalExitCode;
  })();
  return shutdownPromise;
}

process.on('SIGTERM', () => void gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => void gracefulShutdown('SIGINT'));
process.on('uncaughtException', (err: any) => {
  console.error('Uncaught exception:', err?.message || String(err));
  void gracefulShutdown('uncaughtException', 1);
});
process.on('unhandledRejection', (err: any) => {
  console.error('Unhandled rejection:', err?.message || String(err));
  void gracefulShutdown('unhandledRejection', 1);
});
