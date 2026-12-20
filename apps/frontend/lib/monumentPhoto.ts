import { Platform } from "react-native";
import { File, Paths } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { ImagePickerAsset } from "expo-image-picker";

export function discardPhotoFile(uri: string) {
  if (Platform.OS === "web") {
    if (uri.startsWith("blob:")) URL.revokeObjectURL(uri);
    return;
  }
  // Delete only the scanner's temporary app-cache copies.
  try {
    if (uri.startsWith(Paths.cache.uri.replace(/\/$/, "") + "/")) new File(uri).delete();
  } catch {
    // The OS also reclaims these cache files.
  }
}

export async function prepareMonumentPhoto({ uri, width, height }: ImagePickerAsset) {
  const maxDimension = 1280;
  let output: string | undefined;
  try {
    if (!(width > 0 && height > 0)) throw new Error("Invalid photo dimensions");
    const context = ImageManipulator.manipulate(uri);
    try {
      if (Math.max(width, height) > maxDimension) {
        context.resize(width >= height ? { width: maxDimension, height: null } : { width: null, height: maxDimension });
      }
      const image = await context.renderAsync();
      try {
        // Encoding a new JPEG drops the original image metadata, including EXIF.
        const result = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8, base64: true });
        output = result.uri;
        if (!result.base64 || result.base64.length > 2_800_000) throw new Error("Invalid JPEG size");
        return result.base64;
      } finally {
        image.release();
      }
    } finally {
      context.release();
    }
  } finally {
    if (output) discardPhotoFile(output);
    discardPhotoFile(uri);
  }
}
