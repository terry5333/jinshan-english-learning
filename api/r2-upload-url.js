import { randomUUID } from 'node:crypto';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { createRemoteJWKSet, jwtVerify } from 'jose';

const allowedTypes = new Set(['audio/mpeg', 'audio/mp4', 'audio/x-m4a', 'audio/wav', 'audio/x-wav', 'audio/ogg', 'audio/webm', 'application/pdf']);
const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const projectId = process.env.VITE_FIREBASE_PROJECT_ID;
  const { R2_ENDPOINT, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  if (!projectId || !R2_ENDPOINT || !R2_BUCKET_NAME || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    return res.status(503).json({ error: 'Upload service is not configured' });
  }

  try {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return res.status(401).json({ error: 'Google sign-in required' });
    const { payload } = await jwtVerify(token, jwks, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });

    // Confirm the caller's teacher/admin role using their Firebase ID token and Firestore rules.
    const profileUrl = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/users/${encodeURIComponent(payload.sub)}`;
    const profileResponse = await fetch(profileUrl, { headers: { Authorization: `Bearer ${token}` } });
    if (!profileResponse.ok) return res.status(403).json({ error: 'Staff profile not found or not readable' });
    const profileDoc = await profileResponse.json();
    const role = profileDoc.fields?.role?.stringValue;
    if (!['teacher', 'admin'].includes(role)) return res.status(403).json({ error: 'Staff permission required' });

    const { filename, contentType, category } = req.body || {};
    if (!allowedTypes.has(contentType)) return res.status(400).json({ error: 'Unsupported file type' });
    if (contentType === 'application/pdf' && category !== 'grammar') return res.status(400).json({ error: 'PDF files are only allowed for grammar materials' });
    if (contentType !== 'application/pdf' && !['word', 'sentence', 'question'].includes(category)) return res.status(400).json({ error: 'Unsupported audio category' });
    const safeName = String(filename || 'audio').normalize('NFKD').replace(/[^\w.-]+/g, '-').replace(/^-+|-+$/g, '').slice(-90) || 'audio';
    const objectKey = `${category === 'grammar' ? 'resources' : 'speaking'}/${category}/${payload.sub}/${randomUUID()}-${safeName}`;
    const s3 = new S3Client({
      region: 'auto',
      endpoint: R2_ENDPOINT,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    });
    const command = new PutObjectCommand({ Bucket: R2_BUCKET_NAME, Key: objectKey, ContentType: contentType });
    const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
    return res.status(200).json({ uploadUrl, objectKey, expiresIn: 300 });
  } catch (error) {
    console.error('R2 upload URL error:', error?.code || error?.name || 'unknown');
    return res.status(401).json({ error: 'Could not authorize audio upload' });
  }
}
