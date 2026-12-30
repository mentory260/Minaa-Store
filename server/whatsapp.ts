export interface WhatsAppSendResult {
  ok: boolean;
  error?: string;
  notConfigured?: boolean;
}

const META_GRAPH_BASE = 'https://graph.facebook.com/v21.0';

export function isWhatsAppConfigured(): boolean {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  return Boolean(token && phoneNumberId && /^[0-9]+$/.test(phoneNumberId));
}

export async function sendWhatsAppOtp(toE164: string, otpCode: string): Promise<WhatsAppSendResult> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const templateName = process.env.WHATSAPP_OTP_TEMPLATE_NAME?.trim();
  const languageCode = process.env.WHATSAPP_OTP_LANGUAGE?.trim() || 'ar';

  if (!token || !phoneNumberId || !/^[0-9]+$/.test(phoneNumberId)) {
    return {
      ok: false,
      notConfigured: true,
      error:
        'لم يتم تفعيل خدمة إرسال رسائل واتساب على الخادم بعد. يرجى إضافة بيانات WhatsApp Business Cloud API في الإعدادات السرية.',
    };
  }

  // Meta Cloud API expects digits without leading '+'
  const recipientDigits = toE164.replace(/^\+/, '');
  if (!/^[1-9][0-9]{7,14}$/.test(recipientDigits)) {
    return { ok: false, error: 'صيغة رقم الهاتف غير صالحة للإرسال عبر واتساب.' };
  }

  const endpoint = `${META_GRAPH_BASE}/${phoneNumberId}/messages`;

  const payload = templateName
    ? {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipientDigits,
        type: 'template',
        template: {
          name: templateName,
          language: { code: languageCode },
          components: [
            {
              type: 'body',
              parameters: [{ type: 'text', text: otpCode }],
            },
            ...(process.env.WHATSAPP_OTP_COPY_BUTTON === 'true'
              ? [
                  {
                    type: 'button',
                    sub_type: 'url',
                    index: '0',
                    parameters: [{ type: 'text', text: otpCode }],
                  },
                ]
              : []),
          ],
        },
      }
    : {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipientDigits,
        type: 'text',
        text: {
          preview_url: false,
          body: `رمز التحقق الخاص بك في منصة ميزان التجارة هو: ${otpCode}\nصالح لمدة 5 دقائق. لا تشارك هذا الرمز مع أي شخص.`,
        },
      };

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (!res.ok) {
      let detail = '';
      try {
        const json = (await res.json()) as { error?: { message?: string } };
        detail = json?.error?.message ? String(json.error.message).slice(0, 140) : '';
      } catch {
        detail = '';
      }
      console.error('WhatsApp API error status:', res.status, detail);
      return {
        ok: false,
        error: 'تعذّر إرسال رمز التحقق عبر واتساب حالياً. تأكد من صحة رقم الهاتف وإعدادات حساب واتساب للأعمال.',
      };
    }

    return { ok: true };
  } catch (err) {
    console.error('WhatsApp API request failed:', err instanceof Error ? err.message : 'unknown');
    return {
      ok: false,
      error: 'تعذّر الاتصال بخدمة واتساب حالياً. يرجى المحاولة مرة أخرى بعد قليل.',
    };
  }
}
