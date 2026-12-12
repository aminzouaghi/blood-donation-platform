import nodemailer from 'nodemailer';
import { EmailOtpPurpose } from '@prisma/client';

export interface SendOtpEmailResult {
  deliveredVia: 'smtp' | 'console';
  previewCode?: string;
}

const isBrevoConfigured = (): boolean => {
  return Boolean(process.env.BREVO_API_KEY?.trim());
};

const isSmtpConfigured = (): boolean => {
  return Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS
  );
};

const isEmailConfigured = (): boolean => {
  return isBrevoConfigured() || isSmtpConfigured();
};

const parseSender = (): { name: string; email: string } => {
  const rawFrom =
    process.env.BREVO_SENDER_EMAIL?.trim() ||
    process.env.SMTP_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    'noreply@bloodnetwork.dz';

  const match = rawFrom.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return {
      name: process.env.BREVO_SENDER_NAME?.trim() || match[1].trim(),
      email: match[2].trim(),
    };
  }

  return {
    name: process.env.BREVO_SENDER_NAME?.trim() || 'منصة نبض',
    email: rawFrom,
  };
};

const createSmtpTransporter = () => {
  const port = Number(process.env.SMTP_PORT || 587);
  const secure = process.env.SMTP_SECURE === 'true' || port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
};

const sendViaBrevo = async (params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> => {
  const apiKey = process.env.BREVO_API_KEY!.trim();
  const sender = parseSender();

  const response = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: {
      accept: 'application/json',
      'content-type': 'application/json',
      'api-key': apiKey,
    },
    body: JSON.stringify({
      sender,
      to: [{ email: params.to }],
      subject: params.subject,
      htmlContent: params.html,
      textContent: params.text,
    }),
  });

  if (!response.ok) {
    const errorBody = await response.text().catch(() => '');
    throw new Error(`Brevo API error (${response.status}): ${errorBody}`);
  }
};

const deliverEmail = async (params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<void> => {
  if (isBrevoConfigured()) {
    await sendViaBrevo(params);
    return;
  }

  const transporter = createSmtpTransporter();
  const from = process.env.SMTP_FROM || process.env.SMTP_USER;
  await transporter.sendMail({
    from,
    to: params.to,
    subject: params.subject,
    text: params.text,
    html: params.html,
  });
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

  if (!isEmailConfigured()) {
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
    await deliverEmail({
      to,
      subject,
      text,
      html,
    });
  } catch (smtpErr: any) {
    console.error('[EmailService] Failed to send email:', smtpErr?.message || smtpErr);
    const err: any = new Error('Failed to send verification email.');
    err.status = 502;
    err.code = 'EMAIL_SEND_FAILED';
    throw err;
  }

  return { deliveredVia: 'smtp' };
};

export interface DonorBloodAlertEmailPayload {
  bloodTypeLabel: string;
  urgencyLabel: string;
  orgName: string;
  wilayaName: string;
  unitsNeeded: number;
  alertsUrl: string;
}

export const sendDonorBloodAlertEmail = async (
  to: string,
  payload: DonorBloodAlertEmailPayload
): Promise<void> => {
  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV !== 'production') {
      console.log(
        `[DEV EMAIL ALERT] To: ${to} | Blood: ${payload.bloodTypeLabel} | Urgency: ${payload.urgencyLabel} | Org: ${payload.orgName} (${payload.wilayaName})`
      );
    }
    return;
  }

  const subject = `نداء تبرع بالدم (${payload.bloodTypeLabel}) - ${payload.urgencyLabel} | شبكة نبض`;

  const html = `
    <div dir="rtl" style="font-family: Tahoma, Arial, sans-serif; background-color: #f8fafc; padding: 24px; color: #0f172a;">
      <div style="max-width: 540px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; padding: 28px;">
        <h2 style="margin: 0 0 12px; color: #881337; font-size: 20px;">نداء تبرع بالدم قريب منك</h2>
        <p style="margin: 0 0 18px; color: #475569; font-size: 14px; line-height: 1.7;">
          توجد حالة بحاجة إلى تبرع بالدم متوافقة مع فصيلتك وموقعك الجغرافي في منصة نبض:
        </p>
        <div style="background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 12px; padding: 16px; margin-bottom: 20px; font-size: 14px; line-height: 1.8;">
          <div><strong>المؤسسة الطالبة:</strong> ${payload.orgName} (${payload.wilayaName})</div>
          <div><strong>فصيلة الدم المطلوبة:</strong> <span dir="ltr" style="color: #881337; font-weight: 700;">${payload.bloodTypeLabel}</span></div>
          <div><strong>درجة الاستعجال:</strong> ${payload.urgencyLabel}</div>
          <div><strong>الكمية المطلوبة:</strong> ${payload.unitsNeeded} وحدة</div>
        </div>
        <div style="text-align: center; margin: 24px 0;">
          <a href="${payload.alertsUrl}" style="display: inline-block; background-color: #881337; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 24px; border-radius: 10px;">
            عرض التنبيه والاستجابة في المنصة
          </a>
        </div>
        <p style="margin: 0; color: #94a3b8; font-size: 12px; line-height: 1.6;">
          تصلك هذه الرسالة لأنك مفعّل لجاهزية التبرع وتنبيهات البريد الإلكتروني. يمكنك تعديل تفضيلات التنبيه في أي وقت من قسم «الملف والخصوصية».
        </p>
      </div>
    </div>
  `;

  const text = `نداء تبرع بالدم - شبكة نبض\nالمؤسسة: ${payload.orgName} (${payload.wilayaName})\nالفصيلة المطلوبة: ${payload.bloodTypeLabel}\nالاستعجال: ${payload.urgencyLabel}\nالكمية: ${payload.unitsNeeded} وحدة\n\nللاستجابة: ${payload.alertsUrl}`;

  await deliverEmail({
    to,
    subject,
    text,
    html,
  });
};
