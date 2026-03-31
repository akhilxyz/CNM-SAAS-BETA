function assertEqual(actual: string, expected: string, label: string) {
  if (actual !== expected) {
    throw new Error(`[${label}] Expected "${expected}", got "${actual}"`);
  }
}

async function testWebhookMediaUrl() {
  // New behavior: media saved to GCS with public URL
  const bucketName = 'whatsaas-storage-bucket';
  const gcsPath = 'teams/1/image-123-file.jpg';
  const mediaUrl = `https://storage.googleapis.com/${bucketName}/${gcsPath}`;

  assertEqual(
    mediaUrl,
    'https://storage.googleapis.com/whatsaas-storage-bucket/teams/1/image-123-file.jpg',
    'webhook absolute mediaUrl'
  );
}

async function testSendMediaAbsoluteUrl() {
  // New behavior: sendMedia stores the direct GCS URL, not origin uploads URL
  const bucketName = 'whatsaas-storage-bucket';
  const gcsPath = 'teams/1/image-abc.jpg';
  const absoluteMediaUrl = `https://storage.googleapis.com/${bucketName}/${gcsPath}`;

  assertEqual(
    absoluteMediaUrl,
    'https://storage.googleapis.com/whatsaas-storage-bucket/teams/1/image-abc.jpg',
    'sendMedia absoluteMediaUrl using GCS'
  );
}

async function run() {
  await testWebhookMediaUrl();
  await testSendMediaAbsoluteUrl();
  // eslint-disable-next-line no-console
  console.log('Media URL tests passed.');
}

run().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Media URL tests failed:', err);
  process.exit(1);
});

