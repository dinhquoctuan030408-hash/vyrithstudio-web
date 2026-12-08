import 'server-only';
import nodemailer, { type Transporter } from 'nodemailer';

let pooledTransporter: Transporter | null = null;
let pooledTransporterIdentity = '';

export function getEmailTransporter(emailUser: string, emailPass: string): Transporter {
  const identity = `${emailUser}:${emailPass}`;
  if (!pooledTransporter || pooledTransporterIdentity !== identity) {
    pooledTransporter?.close();
    pooledTransporter = nodemailer.createTransport({
      service: 'gmail',
      pool: true,
      maxConnections: 2,
      maxMessages: 100,
      auth: { user: emailUser, pass: emailPass },
    });
    pooledTransporterIdentity = identity;
  }
  return pooledTransporter;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] || character);
}
