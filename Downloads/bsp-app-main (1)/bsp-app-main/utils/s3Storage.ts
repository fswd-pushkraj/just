import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  GetObjectCommandOutput,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

let s3Client: S3Client | null = null;

function getS3Client(): S3Client | null {
  if (s3Client) return s3Client;
  const endpoint = (process.env.S3_ENDPOINT || '').trim();
  const accessKey = (process.env.S3_ACCESS_KEY_ID || '').trim();
  const secretKey = (process.env.S3_SECRET_ACCESS_KEY || '').trim();
  const region = (process.env.S3_REGION || 'us-east-1').trim();

  if (!accessKey || !secretKey) {
    console.warn('ℹ️ S3 credentials not configured. File uploads will be disabled.');
    return null;
  }

  s3Client = new S3Client({
    region,
    endpoint: endpoint || undefined,
    credentials: { accessKeyId: accessKey, secretAccessKey: secretKey },
    forcePathStyle: Boolean(endpoint), // required for MinIO / S3-compatible endpoints
  });
  return s3Client;
}

export function isS3Configured(): boolean {
  return getS3Client() !== null;
}

export interface S3UploadResult {
  key: string;
  bucket: string;
  url: string;
  etag?: string;
}

export async function uploadFile(
  fileName: string,
  fileBuffer: Buffer,
  contentType: string
): Promise<S3UploadResult | null> {
  const client = getS3Client();
  if (!client) return null;

  const bucket = (process.env.S3_BUCKET_NAME || '').trim();
  if (!bucket) {
    console.warn('S3_BUCKET_NAME not configured. Cannot upload file.');
    return null;
  }

  const key = `uploads/${Date.now()}-${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;

  try {
    const result = await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: key,
        Body: fileBuffer,
        ContentType: contentType,
      })
    );

    const baseEndpoint = (process.env.S3_ENDPOINT || '').trim();
    const url = baseEndpoint
      ? `${baseEndpoint.replace(/\/$/, '')}/${bucket}/${key}`
      : `https://${bucket}.s3.${process.env.S3_REGION || 'us-east-1'}.amazonaws.com/${key}`;

    return {
      key,
      bucket,
      url,
      etag: result.ETag?.replace(/"/g, ''),
    };
  } catch (err: any) {
    console.error('S3 upload error:', err?.message || String(err));
    return null;
  }
}

export async function deleteFile(key: string): Promise<boolean> {
  const client = getS3Client();
  if (!client) return false;

  const bucket = (process.env.S3_BUCKET_NAME || '').trim();
  if (!bucket) return false;

  try {
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch (err: any) {
    console.error('S3 delete error:', err?.message || String(err));
    return false;
  }
}

export async function getFileUrl(key: string, expiresInSeconds = 3600): Promise<string | null> {
  const client = getS3Client();
  if (!client) return null;

  const bucket = (process.env.S3_BUCKET_NAME || '').trim();
  if (!bucket) return null;

  try {
    const signedUrl = await getSignedUrl(
      client,
      new GetObjectCommand({ Bucket: bucket, Key: key }),
      { expiresIn: expiresInSeconds }
    );
    return signedUrl;
  } catch (err: any) {
    console.error('S3 signed URL error:', err?.message || String(err));
    return null;
  }
}

export async function getFile(key: string): Promise<GetObjectCommandOutput | null> {
  const client = getS3Client();
  if (!client) return null;

  const bucket = (process.env.S3_BUCKET_NAME || '').trim();
  if (!bucket) return null;

  try {
    return await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  } catch (err: any) {
    console.error('S3 get file error:', err?.message || String(err));
    return null;
  }
}
