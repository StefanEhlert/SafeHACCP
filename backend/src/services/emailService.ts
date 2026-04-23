import nodemailer from 'nodemailer';

export interface SmtpParams {
  smtpHost?: string;
  smtpPort?: number;
  smtpEncryption?: 'none' | 'starttls' | 'tls';
  smtpUser?: string;
  smtpPass?: string;
}

function getTransporterOptions(params: SmtpParams): Record<string, unknown> {
  const host = params.smtpHost?.trim();
  const port = params.smtpPort ?? 587;
  const enc = params.smtpEncryption ?? 'starttls';
  const secure = enc === 'tls';
  const user = params.smtpUser?.trim();
  const pass = typeof params.smtpPass === 'string' ? params.smtpPass : '';
  const auth =
    user && pass
      ? { user, pass }
      : undefined;
  const opts: Record<string, unknown> = {
    host: host || 'localhost',
    port,
    secure,
    pool: false,
    ...(auth ? { auth } : {}),
  };
  if (enc === 'starttls') opts.requireTLS = true;
  if (enc === 'none') opts.ignoreTLS = true;
  return opts;
}

/** Versucht mehrere SMTP-Server nacheinander (Fallback). */
export async function sendTestEmailWithFallback(
  paramsList: SmtpParams[],
  to: string
): Promise<{ success: boolean; message?: string }> {
  let lastErr = '';
  for (const params of paramsList) {
    if (!params.smtpHost?.trim()) continue;
    const res = await sendTestEmail(params, to);
    if (res.success) return res;
    lastErr = res.message ?? 'Unbekannter Fehler';
  }
  return { success: false, message: lastErr || 'Kein gültiger SMTP-Server konfiguriert.' };
}

export async function sendAlarmEmail(
  paramsList: SmtpParams[],
  to: string,
  subject: string,
  text: string
): Promise<{ success: boolean; message?: string }> {
  const toList = to
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);
  if (toList.length === 0) {
    return { success: false, message: 'Keine Empfänger-Adresse angegeben.' };
  }
  let lastErr = '';
  for (const params of paramsList) {
    if (!params.smtpHost?.trim()) continue;
    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const transporter = nodemailer.createTransport(getTransporterOptions(params) as any);
      await transporter.sendMail({
        from: params.smtpUser ?? 'safehaccp@localhost',
        to: toList.join(', '),
        subject,
        text,
        html: text.replace(/\n/g, '<br>\n'),
      });
      return { success: true };
    } catch (err) {
      lastErr = err instanceof Error ? err.message : 'Unbekannter Fehler';
    }
  }
  return { success: false, message: lastErr || 'Kein gültiger SMTP-Server konfiguriert.' };
}

export async function sendTestEmail(
  params: SmtpParams,
  to: string
): Promise<{ success: boolean; message?: string }> {
  const toList = to
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);
  if (toList.length === 0) {
    return { success: false, message: 'Keine Empfänger-Adresse angegeben.' };
  }
  if (!params.smtpHost?.trim()) {
    return { success: false, message: 'SMTP-Host fehlt.' };
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const transporter = nodemailer.createTransport(getTransporterOptions(params) as any);
  try {
    await transporter.sendMail({
      from: params.smtpUser ?? 'safehaccp@localhost',
      to: toList.join(', '),
      subject: 'SafeHACCP – E-Mail-Test',
      text:
        'Dies ist eine Test-E-Mail von SafeHACCP.\n\nDie E-Mail-Konfiguration funktioniert korrekt.',
      html: '<p>Dies ist eine Test-E-Mail von SafeHACCP.</p><p>Die E-Mail-Konfiguration funktioniert korrekt.</p>',
    });
    return { success: true, message: `Test-E-Mail an ${toList.length} Empfänger gesendet.` };
  } catch (err) {
    let msg = err instanceof Error ? err.message : 'Unbekannter Fehler';
    if (msg.includes('535') && msg.toLowerCase().includes('auth')) {
      msg += ' (Hinweis: Bei Gmail/Outlook oft „App-Passwort“ statt Kontopasswort verwenden.)';
    }
    return { success: false, message: msg };
  }
}
