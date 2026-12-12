const mockBlobUtilConfig = jest.fn();

jest.mock('react-native-blob-util', () => ({
  config: (...args: any[]) => mockBlobUtilConfig(...args),
  fs: { dirs: { DocumentDir: '/documents', DownloadDir: '/downloads' } },
  ios: { previewDocument: jest.fn() },
}));
jest.mock('react-native-toast-message', () => ({ show: jest.fn() }));
jest.mock('react-native-fs', () => ({
  DocumentDirectoryPath: '/documents',
  exists: jest.fn().mockResolvedValue(false),
  unlink: jest.fn().mockResolvedValue(undefined),
  copyFile: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('react-native', () => ({
  Platform: { OS: 'web', Version: 0 },
  PermissionsAndroid: {
    PERMISSIONS: { WRITE_EXTERNAL_STORAGE: 'storage' },
    RESULTS: { GRANTED: 'granted' },
  },
  Alert: { alert: jest.fn() },
}));

const { downloadFile } = require('../src/utils/downloadHelper');

describe('downloadFile', () => {
  it('downloads a named Blob on web', async () => {
    const blob = new Blob(['attachment']);
    const link = {
      href: '',
      download: '',
      style: { display: '' },
      click: jest.fn(),
      remove: jest.fn(),
    };
    const createObjectURL = jest.fn(() => 'blob:attachment');
    const revokeObjectURL = jest.fn();
    const appendChild = jest.fn();

    (globalThis as any).fetch = jest.fn().mockResolvedValue({
      ok: true,
      blob: jest.fn().mockResolvedValue(blob),
    });
    (globalThis as any).document = {
      createElement: jest.fn(() => link),
      body: { appendChild },
    };
    (globalThis as any).URL.createObjectURL = createObjectURL;
    (globalThis as any).URL.revokeObjectURL = revokeObjectURL;

    await expect(
      downloadFile('https://example.test/file.pdf', 'lecture notes.pdf'),
    ).resolves.toBe(true);

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(link.download).toBe('lecture notes.pdf');
    expect(appendChild).toHaveBeenCalledWith(link);
    expect(link.click).toHaveBeenCalled();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:attachment');
  });

  it('copies downloads to iOS Files and opens them', async () => {
    const { Platform } = require('react-native');
    const RNFS = require('react-native-fs');
    const BlobUtil = require('react-native-blob-util');
    Platform.OS = 'ios';
    mockBlobUtilConfig.mockReturnValue({
      fetch: jest.fn().mockResolvedValue({
        path: () => '/cache/course.pdf',
      }),
    });

    await expect(
      downloadFile('https://example.test/course.pdf', 'course.pdf'),
    ).resolves.toBe(true);

    expect(RNFS.copyFile).toHaveBeenCalledWith(
      '/cache/course.pdf',
      '/documents/course.pdf',
    );
    expect(BlobUtil.ios.previewDocument).toHaveBeenCalledWith(
      '/documents/course.pdf',
    );
  });

  it('adds a document extension from MIME type', async () => {
    const BlobUtil = require('react-native-blob-util');
    const { Platform } = require('react-native');
    Platform.OS = 'android';
    Platform.Version = 30;
    mockBlobUtilConfig.mockReturnValue({
      fetch: jest.fn().mockResolvedValue({
        path: () => '/cache/course',
        info: () => ({ status: 200 }),
      }),
    });

    await expect(
      downloadFile(
        'https://example.test/course',
        'Course Notes',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      ),
    ).resolves.toBe(true);

    expect(mockBlobUtilConfig).toHaveBeenCalledWith(
      expect.objectContaining({
        addAndroidDownloads: expect.objectContaining({
          title: 'Course Notes.docx',
          path: '/downloads/Course Notes.docx',
        }),
      }),
    );
  });
});
