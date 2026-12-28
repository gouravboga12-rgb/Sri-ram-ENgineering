import Constants from 'expo-constants';
import { File, UploadType } from 'expo-file-system';

const CLOUD_NAME = Constants.expoConfig?.extra?.cloudinaryCloudName || 'iktgftqh';
const UPLOAD_PRESET = Constants.expoConfig?.extra?.cloudinaryUploadPreset || 'sri_rama_products';
const UPLOAD_URL = `https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`;

export async function uploadImageToCloudinary(asset) {
  if (!asset?.uri && !asset?.base64) return '';

  const filename =
    asset.fileName || (asset.uri ? asset.uri.split('/').pop() : null) || `product_${Date.now()}.jpg`;
  const match = /\.(\w+)$/.exec(filename);
  const type = asset.mimeType || (match ? `image/${match[1].toLowerCase()}` : 'image/jpeg');

  // Primary: Data URI JSON upload (avoids React Native 0.88 FormDataPart error completely)
  if (asset.base64) {
    const dataUri = `data:${type};base64,${asset.base64}`;
    const res = await fetch(UPLOAD_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        file: dataUri,
        upload_preset: UPLOAD_PRESET,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.secure_url) {
      throw new Error(data.error?.message || 'Cloudinary upload failed');
    }
    return data.secure_url;
  }

  // Fallback: Expo SDK 58 native File.upload multipart API
  const file = new File(asset.uri);
  const uploadResult = await file.upload(UPLOAD_URL, {
    uploadType: UploadType.MULTIPART,
    fieldName: 'file',
    mimeType: type,
    parameters: {
      upload_preset: UPLOAD_PRESET,
    },
  });

  const data = JSON.parse(uploadResult.body || '{}');
  if (uploadResult.status < 200 || uploadResult.status >= 300 || !data.secure_url) {
    throw new Error(data.error?.message || `Cloudinary upload failed (${uploadResult.status})`);
  }
  return data.secure_url;
}
