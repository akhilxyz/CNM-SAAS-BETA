import { Storage } from '@google-cloud/storage';
import { v4 as uuidv4 } from 'uuid';

const projectId = process.env.GCS_PROJECT_ID;
const clientEmail = process.env.GCS_CLIENT_EMAIL;
const privateKey = process.env.GCS_PRIVATE_KEY?.replace(/\\n/g, '\n');
export const gcsBucketName = process.env.GCS_BUCKET_NAME || 'whatsaas-storage-bucket';

if (!projectId || !clientEmail || !privateKey) {
    console.warn('GCS credentials are not fully configured in environment variables.');
}

const storageOptions: any = {
    projectId,
};

if (clientEmail && privateKey) {
    storageOptions.credentials = {
        client_email: clientEmail,
        private_key: privateKey,
    };
} else {
    console.warn('GCS_PRIVATE_KEY is missing. Falling back to Application Default Credentials (ADC). Make sure your compute instance or Cloud Run has the correct permissions.');
}

export const storage = new Storage(storageOptions);

export const bucket = storage.bucket(gcsBucketName);

export async function uploadFileToGCS(
    fileBuffer: Buffer,
    originalFilename: string,
    mimeType: string,
    teamId: number
): Promise<{ gcsPath: string; fileName: string }> {
    const extension = originalFilename.split('.').pop() || '';
    const uniqueId = uuidv4();
    const rawFileName = originalFilename.replace(/\.[^/.]+$/, "");
    const safeFileName = rawFileName.replace(/[^a-zA-Z0-9-_\.]/g, '-');
    const fileName = `teams/${teamId}/${safeFileName}-${uniqueId}.${extension}`;

    const gcsFile = bucket.file(fileName);

    await new Promise((resolve, reject) => {
        const stream = gcsFile.createWriteStream({
            metadata: {
                contentType: mimeType,
            },
            resumable: false,
        });

        stream.on('error', (err) => reject(err));
        stream.on('finish', () => resolve(true));

        stream.end(fileBuffer);
    });

    try {
        await gcsFile.makePublic();
    } catch (error) {
        console.warn(`Failed to make ${fileName} public:`, error);
    }

    return { gcsPath: fileName, fileName: originalFilename };
}

export async function deleteFileFromGCS(gcsPath: string): Promise<void> {
    const gcsFile = bucket.file(gcsPath);
    try {
        await gcsFile.delete();
    } catch (error: any) {
        if (error.code === 404) {
            console.warn(`File not found in GCS for path: ${gcsPath}`);
        } else {
            throw error;
        }
    }
}

export async function getFileDownloadUrl(gcsPath: string, fileName?: string): Promise<string> {
    const gcsFile = bucket.file(gcsPath);
    const options: any = {
        version: 'v4',
        action: 'read',
        expires: Date.now() + 15 * 60 * 1000, // 15 minutes
    };

    if (fileName) {
        options.promptSaveAs = fileName;
    }

    const [url] = await gcsFile.getSignedUrl(options);
    return url;
}

export async function uploadBrandingToGCS(
    fileBuffer: Buffer,
    originalFilename: string,
    mimeType: string
): Promise<string> {
    const extension = originalFilename.split('.').pop() || '';
    const uniqueId = uuidv4();
    const rawFileName = originalFilename.replace(/\.[^/.]+$/, "");
    const safeFileName = rawFileName.replace(/[^a-zA-Z0-9-_\.]/g, '-');
    const fileName = `branding/${safeFileName}-${uniqueId}.${extension}`;

    const gcsFile = bucket.file(fileName);

    await new Promise((resolve, reject) => {
        const stream = gcsFile.createWriteStream({
            metadata: {
                contentType: mimeType,
            },
            resumable: false,
        });

        stream.on('error', (err) => reject(err));
        stream.on('finish', () => resolve(true));

        stream.end(fileBuffer);
    });

    try {
        await gcsFile.makePublic();
    } catch (error) {
        console.warn(`Failed to make ${fileName} public:`, error);
    }

    // Return the direct public URL
    return `https://storage.googleapis.com/${gcsBucketName}/${fileName}`;
}

