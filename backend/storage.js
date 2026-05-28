const {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  ListObjectsV2Command,
} = require('@aws-sdk/client-s3')
require('dotenv').config()

function getR2Config() {
  const accountId = process.env.R2_ACCOUNT_ID
  const accessKeyId = process.env.R2_ACCESS_KEY_ID
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY
  const bucket = process.env.R2_BUCKET_NAME

  if (!accountId || !accessKeyId || !secretAccessKey || !bucket) {
    throw new Error(
      'Missing R2 configuration. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, and R2_BUCKET_NAME in .env'
    )
  }

  return { accountId, accessKeyId, secretAccessKey, bucket }
}

let s3Client

function getClient() {
  if (!s3Client) {
    const { accountId, accessKeyId, secretAccessKey } = getR2Config()
    s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      credentials: { accessKeyId, secretAccessKey },
    })
  }
  return s3Client
}

function resolveBucket(_bucketParam) {
  return getR2Config().bucket
}

/**
 * Public URL for an object. Enable public access on the bucket or use a custom domain.
 * Set R2_PUBLIC_URL to e.g. https://pub-xxxx.r2.dev (no trailing slash).
 */
function getPublicUrl(_bucket, path) {
  const base = (process.env.R2_PUBLIC_URL || '').replace(/\/$/, '')
  if (!base) {
    console.warn(
      'R2_PUBLIC_URL is not set — image URLs may not load in the browser. See backend/NEON_R2_SETUP.md'
    )
    return path
  }
  const key = path.replace(/^\//, '')
  return `${base}/${key}`
}

async function uploadFile(_bucket, path, file, options = {}) {
  const bucket = resolveBucket(_bucket)
  const key = path.replace(/^\//, '')

  await getClient().send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: file,
      ContentType: options.contentType || 'image/jpeg',
    })
  )

  return {
    url: getPublicUrl(bucket, key),
    path: key,
  }
}

async function deleteFile(_bucket, path) {
  const bucket = resolveBucket(_bucket)
  const key = path.replace(/^\//, '')

  await getClient().send(
    new DeleteObjectCommand({
      Bucket: bucket,
      Key: key,
    })
  )
}

async function listFiles(_bucket, folder = '') {
  const bucket = resolveBucket(_bucket)
  const prefix = folder ? `${folder.replace(/\/$/, '')}/` : ''

  const result = await getClient().send(
    new ListObjectsV2Command({
      Bucket: bucket,
      Prefix: prefix || undefined,
    })
  )

  return (result.Contents || [])
    .filter((obj) => obj.Key && !obj.Key.endsWith('/'))
    .map((obj) => ({
      name: obj.Key.slice(prefix.length),
      metadata: { size: obj.Size },
      updated_at: obj.LastModified,
    }))
}

module.exports = {
  uploadFile,
  deleteFile,
  getPublicUrl,
  listFiles,
}
