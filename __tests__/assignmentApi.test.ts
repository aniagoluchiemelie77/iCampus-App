const mockFetchWithAuth = jest.fn();

jest.mock('../src/components/HomeScreenComponents', () => ({
  baseUrl: 'https://example.test/',
}));
jest.mock('../src/utils/userTokenAuth', () => ({
  fetchWithAuth: (...args: any[]) => mockFetchWithAuth(...args),
}));
jest.mock('../src/hooks/useSQLiteDb', () => ({ db: {} }));
jest.mock('react-native-toast-message', () => ({ show: jest.fn() }));
jest.mock('../src/utils/DeviceNetworkStrengthDetector', () => ({
  getAdaptiveTimeout: jest.fn(),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({}));

const { fetchAllAssignments } = require('../src/api/localGetApis');

describe('fetchAllAssignments', () => {
  beforeEach(() => {
    mockFetchWithAuth.mockReset();
  });

  it('accepts the assignment array returned by the backend', async () => {
    const assignments = [{ id: 'A1', title: 'Assignment 1' }];
    mockFetchWithAuth.mockResolvedValue({
      ok: true,
      json: async () => assignments,
    });

    await expect(fetchAllAssignments('C1')).resolves.toEqual({
      success: true,
      data: assignments,
    });
  });

  it('rejects an invalid response instead of storing undefined', async () => {
    mockFetchWithAuth.mockResolvedValue({
      ok: true,
      json: async () => ({ unexpected: true }),
    });

    await expect(fetchAllAssignments('C1')).resolves.toEqual({
      success: false,
      error: 'Invalid assignment response.',
    });
  });
});
