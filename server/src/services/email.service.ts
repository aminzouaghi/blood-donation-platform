import nodemailer from 'nodemailer';
import { EmailOtpPurpose } from '@prisma/client';

export interface SendOtpEmailResult {
  deliveredVia: 'smtp' | 'console';
  previewCode?: string;
}

const isSmtpConfigured = (): boolean => {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
};

const getEmailSubjectAndCopy = (purpose: EmailOtpPurpose) => {
  switch (purpose) {
    case EmailOtpPurpose.REGISTER_DONOR:
      return {
        subject: 'رمز التحقق لتسجيل حساب متبرع - شبكة نبض للدم',
        title: 'تأكيد البريد الإلكتروني لحساب المتبرع',
        description:
          'شكراً لانضمامك إلى منصة نبض لتنسيق التبرع بالدم. استخدم رمز التحقق التالي لإكمال تسجيل حسابك:',
      };
    case EmailOtpPurpose.REGISTER_ORG:
      return {
        subject: 'رمز التحقق لتسجيل مؤسسة صحية - شبكة نبض للدم',
        title: 'تأكيد البريد الإلكتروني للمؤسسة الصحية',
        description:
          'شكراً لتسجيل مؤسستك الصحية في منصة نبض. استخدم رمز التحقق التالي لإكمال إنشاء حساب المدير:',
      };
    case EmailOtpPurpose.PASSWORD_RESET:
      return {
        subject: 'رمز استعادة كلمة المرور - شبكة نبض للدم',
        title: 'استعادة كلمة المرور',
        description:
          'تلقينا طلباً لإعادة تعيين كلمة المرور الخاصة بحسابك في منصة نبض. استخدم الرمز التالي للمتابعة:',
      };
  }
};

export const sendOtpEmail = async (
  to: string,
  code: string,
  purpose: EmailOtpPurpose
): Promise<SendOtpEmailResult> => {
  const { subject, title, description } = getEmailSubjectAndCopy(purpose);

  if (!isSmtpConfigured()) {
    if (process.env.NODE_ENV === 'production') {
      const err: any = new Error('Email delivery service is not configured.');
      err.status = 503;
      err.code = 'EMAIL_SERVICE_UNAVAILABLE';
      throw err;
    }

    console.log('\n==================================================');
    console.log(`[DEV EMAIL OTP] To: ${to}`);
    console.log(`[DEV EMAIL OTP] Purpose: ${purpose}`);
    console.log(`[DEV EMAIL OTP] Code: ${code} (expires in 15 minutes)`);
    console.log('==================================================\n');

    return {
      deliveredVia: 'console',
      previewCode: code,
    };
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  const html = `
    <div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; background-color: #f8fafc; padding: 24px; color: #0f172a;">
      <div style="max-width: 520px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 28px;">
        <h2 style="margin: 0 0 12px; color: #881337; font-size: 20px;">${title}</h2>
        <p style="margin: 0 0 20px; color: #475569; font-size: 14px; line-height: 1.7;">${description}</p>
        <div style="text-align: center; margin: 24px 0;">
          <span style="display: inline-block; letter-spacing: 8px; font-size: 28px; font-weight: 700; color: #0f172a; background: #f1f5f9; border: 1px dashed #cbd5e1; border-radius: 12px; padding: 14px 24px;" dir="ltr">${code}</span>
        </div>
        <p style="margin: 0 0 8px; color: #64748b; font-size: 13px;">هذا الرمز صالح لمدة <strong>15 دقيقة</strong> فقط.</p>
        <p style="margin: 0; color: #94a3b8; font-size: 12px;">إذا لم تطلب هذا الإجراء، يمكنك تجاهل هذه الرسالة بأمان.</p>
      </div>
    </div>
  `;

  const text = `${title}\n\n${description}\n\nرمز التحقق: ${code}\nصالح لمدة 15 دقيقة.`;

  try {
    await transporter.sendMail({
      from,
      to,
      subject,
      text,
      html,
    });
  } catch (smtpErr: any) {
    console.error('[EmailService] Failed to send email via SMTP:', smtpErr?.message || smtpErr);
    const err: any = new Error('Failed to send verification email via SMTP.');
    err.status = 502;
    err.code = 'EMAIL_SEND_FAILED';
    throw err;
  }

  return { deliveredVia: 'smtp' };
};
