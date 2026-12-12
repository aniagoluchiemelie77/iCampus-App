import ReactNativeBlobUtil from 'react-native-blob-util';
import RNFS from 'react-native-fs';
import { Platform, PermissionsAndroid, Alert } from 'react-native';
import Toast from 'react-native-toast-message';

// react-native-web's Alert.alert does nothing, so the browser gets a toast.
const notify = (title: string, message: string, type: 'success' | 'error') =>
  Platform.OS === 'web'
    ? Toast.show({ type, text1: title, text2: message })
    : Alert.alert(title, message);

const safeFileName = (fileName: string) =>
  fileName.replace(/[<>:"/\\|?*\u0000-\u001F]/g, '-').trim() ||
  'icampus-attachment';

const ensureExtension = (
  fileName: string,
  url: string,
  mimeType?: string,
) => {
  if (/\.[a-z0-9]{2,5}$/i.test(fileName)) return fileName;
  const urlExtension = url.split('?')[0].match(/\.([a-z0-9]{2,5})$/i)?.[1];
  const mimeExtensions: Record<string, string> = {
    'application/pdf': 'pdf',
    'application/msword': 'doc',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      'docx',
    'application/vnd.ms-excel': 'xls',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':
      'xlsx',
    'application/vnd.ms-powerpoint': 'ppt',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation':
      'pptx',
    'text/plain': 'txt',
  };
  const extension =
    urlExtension || (mimeType ? mimeExtensions[mimeType.toLowerCase()] : null);
  return extension ? `${fileName}.${extension}` : fileName;
};

export const downloadFile = async (
  url: string,
  fileName: string,
  mimeType?: string,
): Promise<boolean> => {
  const name = safeFileName(ensureExtension(fileName, url, mimeType));
  try {
    if (Platform.OS === 'web') {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Attachment download failed.');
      const blob = await response.blob();
      const browserDocument = (globalThis as any).document;
      const browserUrl = (globalThis as any).URL;
      const objectUrl = browserUrl.createObjectURL(blob);
      const link = browserDocument.createElement('a');
      link.href = objectUrl;
      link.download = name;
      link.style.display = 'none';
      browserDocument.body.appendChild(link);
      link.click();
      link.remove();
      browserUrl.revokeObjectURL(objectUrl);
      notify('Download started', `${name} is downloading.`, 'success');
      return true;
    }

    if (Platform.OS === 'android' && Number(Platform.Version) < 29) {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        Alert.alert(
          'Permission Denied',
          'Allow storage access to download this attachment.',
        );
        return false;
      }
    }

    const { dirs } = ReactNativeBlobUtil.fs;
    const dirToSave =
      Platform.OS === 'ios' ? dirs.DocumentDir : dirs.DownloadDir;
    const configOptions = {
      fileCache: true,
      addAndroidDownloads:
        Platform.OS === 'android'
          ? {
              useDownloadManager: true,
              notification: true,
              title: name,
              path: `${dirToSave}/${name}`,
              description: 'Downloading iCampus attachment...',
            }
          : undefined,
    };

    const res = await ReactNativeBlobUtil.config(configOptions).fetch(
      'GET',
      url,
    );
    const status = res.info?.().status;
    if (typeof status === 'number' && (status < 200 || status >= 300)) {
      throw new Error(`Attachment download failed with status ${status}.`);
    }
    if (Platform.OS === 'ios') {
      const destination = `${RNFS.DocumentDirectoryPath}/${name}`;
      if (await RNFS.exists(destination)) {
        await RNFS.unlink(destination);
      }
      await RNFS.copyFile(res.path(), destination);
      ReactNativeBlobUtil.ios.previewDocument(destination);
      notify(
        'Saved to Files',
        `${name} was saved to iCampus Files.`,
        'success',
      );
    } else {
      notify('Success', 'File downloaded to your Downloads folder', 'success');
    }
    return true;
  } catch (error) {
    console.error('Download error:', error);
    notify('Error', 'Could not download file.', 'error');
    return false;
  }
};
