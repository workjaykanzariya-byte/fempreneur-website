import crypto from 'crypto';
import nodemailer from 'nodemailer';
import { query } from '../config/db.js';
import { generateToken } from '../utils/jwt.js';
import { successResponse, errorResponse } from '../utils/response.js';

const OTP_EXPIRY_MINUTES = 5;
const RESEND_COOLDOWN_SECONDS = 30;
const MAX_VERIFY_ATTEMPTS = 5;

const getOtpSecret = () => process.env.JWT_SECRET || 'fempreneur_otp_hmac_secret_2027';

const normalizeIdentifier = (raw = '') => String(raw || '').trim().toLowerCase();

const hashOtp = (identifier, otp) =>
  crypto.createHmac('sha256', getOtpSecret()).update(`${identifier}:${otp}`).digest('hex');

const ensureOtpTable = async () => {
  await query(`
    CREATE TABLE IF NOT EXISTS web_admin_otps (
      id SERIAL PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      otp_hash VARCHAR(128) NOT NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at TIMESTAMPTZ NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_web_admin_otps_email_created ON web_admin_otps (email, created_at DESC);
  `);
};

const createMailTransporter = () => {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || 587);
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  if (!host || !user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });
};

/**
 * POST /api/admin/otp/send
 * Generates a 4-digit OTP, stores its HMAC-SHA256 hash, and sends it to the registered admin email.
 */
export const sendAdminOtp = async (req, res, next) => {
  try {
    const rawInput = req.body?.identifier || req.body?.email || '';
    const identifier = normalizeIdentifier(rawInput);
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);

    if (!identifier) {
      return errorResponse(res, 'Please enter your registered email address or mobile number.', 400);
    }

    if (!isEmail) {
      return errorResponse(
        res,
        'WhatsApp/SMS OTP delivery is not configured on this server. Please enter your registered admin email address.',
        400
      );
    }

    const adminResult = await query(
      'SELECT id, name, email, role FROM web_admin_users WHERE LOWER(email) = $1 LIMIT 1',
      [identifier]
    );
    if (adminResult.rows.length === 0) {
      return errorResponse(res, 'No registered administrator account found for this email.', 404);
    }

    const transporter = createMailTransporter();
    if (!transporter) {
      return errorResponse(
        res,
        'Email service is not configured on the server. Set SMTP_HOST, SMTP_USER, and SMTP_PASS in backend .env.',
        503
      );
    }

    await ensureOtpTable();

    const recentResult = await query(
      `SELECT id, created_at FROM web_admin_otps
       WHERE email = $1 AND used_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [identifier]
    );
    if (recentResult.rows.length > 0) {
      const elapsedSec = (Date.now() - new Date(recentResult.rows[0].created_at).getTime()) / 1000;
      if (elapsedSec < RESEND_COOLDOWN_SECONDS) {
        const waitSec = Math.ceil(RESEND_COOLDOWN_SECONDS - elapsedSec);
        return errorResponse(res, `Please wait ${waitSec}s before requesting another OTP.`, 429);
      }
    }

    const otp = String(crypto.randomInt(1000, 10000));
    const otpHash = hashOtp(identifier, otp);
    const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

    await query('UPDATE web_admin_otps SET used_at = NOW() WHERE email = $1 AND used_at IS NULL', [identifier]);
    await query(
      'INSERT INTO web_admin_otps (email, otp_hash, expires_at) VALUES ($1, $2, $3)',
      [identifier, otpHash, expiresAt.toISOString()]
    );

    const adminName = adminResult.rows[0].name || 'Admin';
    const fromAddr = process.env.SMTP_FROM?.trim() || process.env.SMTP_USER.trim();

    await transporter.sendMail({
      from: fromAddr,
      to: identifier,
      subject: 'Fempreneur Admin Login OTP',
      text: `Hello ${adminName},\n\nYour 4-digit Fempreneur Admin verification code is: ${otp}\n\nThis code expires in ${OTP_EXPIRY_MINUTES} minutes. Do not share it with anyone.`,
      html: `
        <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #E9D5FF;border-radius:16px;background:#FFFFFF;">
          <h2 style="margin:0 0 12px;color:#6A1B9A;">Fempreneur Admin Verification</h2>
          <p style="margin:0 0 16px;color:#374151;line-height:1.5;">Hello ${adminName}, use the 4-digit verification code below to authorize your admin login:</p>
          <div style="font-size:32px;font-weight:800;letter-spacing:10px;text-align:center;padding:14px 18px;border-radius:12px;background:#FAF5FF;color:#6A1B9A;border:1px solid #DDD6FE;margin-bottom:16px;">${otp}</div>
          <p style="margin:0;font-size:13px;color:#6B7280;">This code expires in ${OTP_EXPIRY_MINUTES} minutes. If you did not request this login, please ignore this email.</p>
        </div>
      `,
    });

    return successResponse(
      res,
      { email: identifier, expiresInSeconds: OTP_EXPIRY_MINUTES * 60, resendAfterSeconds: RESEND_COOLDOWN_SECONDS },
      '4-digit OTP sent to your registered admin email.'
    );
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/admin/otp/verify
 * Verifies the 4-digit OTP against the stored hash and returns a signed admin JWT.
 */
export const verifyAdminOtp = async (req, res, next) => {
  try {
    const identifier = normalizeIdentifier(req.body?.identifier || req.body?.email || '');
    const cleanOtp = String(req.body?.otp || '').replace(/\s+/g, '').trim();

    if (!identifier || !/^\d{4}$/.test(cleanOtp)) {
      return errorResponse(res, 'Valid email and 4-digit verification code are required.', 400);
    }

    await ensureOtpTable();

    const otpResult = await query(
      `SELECT id, otp_hash, attempts, expires_at
       FROM web_admin_otps
       WHERE email = $1 AND used_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
      [identifier]
    );

    if (otpResult.rows.length === 0) {
      return errorResponse(res, 'No active OTP found. Please request a new OTP.', 400);
    }

    const record = otpResult.rows[0];
    if (new Date(record.expires_at).getTime() < Date.now()) {
      await query('UPDATE web_admin_otps SET used_at = NOW() WHERE id = $1', [record.id]);
      return errorResponse(res, 'OTP has expired. Please request a new OTP.', 400);
    }

    if (record.attempts >= MAX_VERIFY_ATTEMPTS) {
      await query('UPDATE web_admin_otps SET used_at = NOW() WHERE id = $1', [record.id]);
      return errorResponse(res, 'Too many failed attempts. Please request a new OTP.', 429);
    }

    const expectedHash = hashOtp(identifier, cleanOtp);
    const matches = crypto.timingSafeEqual(
      Buffer.from(record.otp_hash, 'hex'),
      Buffer.from(expectedHash, 'hex')
    );

    if (!matches) {
      await query('UPDATE web_admin_otps SET attempts = attempts + 1 WHERE id = $1', [record.id]);
      const remaining = MAX_VERIFY_ATTEMPTS - (record.attempts + 1);
      return errorResponse(
        res,
        remaining > 0 ? `Invalid OTP. ${remaining} attempt(s) remaining.` : 'Too many failed attempts. Please request a new OTP.',
        401
      );
    }

    await query('UPDATE web_admin_otps SET used_at = NOW() WHERE id = $1', [record.id]);

    const adminResult = await query(
      'SELECT id, name, email, role, created_at FROM web_admin_users WHERE LOWER(email) = $1 LIMIT 1',
      [identifier]
    );
    if (adminResult.rows.length === 0) {
      return errorResponse(res, 'Administrator account not found.', 404);
    }

    const user = adminResult.rows[0];
    const token = generateToken({ id: user.id, email: user.email, role: user.role });

    return successResponse(res, { user, token }, 'OTP verified. Login authorized.');
  } catch (err) {
    next(err);
  }
};
