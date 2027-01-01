import { S3Client, GetObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { R2_ENDPOINT, R2_BUCKET_NAME, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = process.env;
  if (!R2_ENDPOINT || !R2_BUCKET_NAME || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY) {
    return res.status(503).json({ error: 'R2 service is not configured' });
  }
  const objectKey = String(req.body?.objectKey || '');
  const validPrefix = /^(speaking\/(word|sentence|question)|resources\/grammar)\/[\w.-]+\/[\w.-]+$/;
  if (!validPrefix.test(objectKey) || objectKey.includes('..')) return res.status(400).json({ error: 'Invalid file key' });
  try {
    const s3 = new S3Client({ region: 'auto', endpoint: R2_ENDPOINT, credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY } });
    const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: R2_BUCKET_NAME, Key: objectKey }), { expiresIn: 300 });
    return res.status(200).json({ url, expiresIn: 300 });
  } catch (error) {
    console.error('R2 read URL error:', error?.code || error?.name || 'unknown');
    return res.status(500).json({ error: 'Could not create file URL' });
  }
}
