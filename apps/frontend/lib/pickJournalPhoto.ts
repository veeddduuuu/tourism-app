import { launchImageLibraryAsync } from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import type { JournalPhoto } from './journal';

export async function pickJournalPhoto(): Promise<JournalPhoto | undefined> {
  const result = await launchImageLibraryAsync({ mediaTypes: ['images'], exif: false, selectionLimit: 1 });
  if (result.canceled) return;
  const photo = result.assets[0];
  if (!photo) return;
  const context = ImageManipulator.manipulate(photo.uri);
  if (Math.max(photo.width, photo.height) > 1200) {
    context.resize(photo.width >= photo.height ? { width: 1200 } : { height: 1200 });
  }
  const image = await context.renderAsync();
  try {
    for (const compress of [0.74, 0.56, 0.36]) {
      const output = await image.saveAsync({ base64: true, compress, format: SaveFormat.JPEG });
      const dataUrl = `data:image/jpeg;base64,${output.base64 ?? ''}`;
      if (output.base64 && dataUrl.length <= 400_000) return { dataUrl, caption: '' };
    }
    throw new Error('This photo is too large for the journal. Choose a smaller photo.');
  } finally {
    image.release();
    context.release();
  }
}
