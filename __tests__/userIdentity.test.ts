import { formatUserIdentity } from '../src/utils/userIdentity';

describe('formatUserIdentity', () => {
  it('shows a full name with a distinct username', () => {
    expect(
      formatUserIdentity({
        firstname: 'Bob',
        lastname: 'Jones',
        username: 'bob_prof',
      }),
    ).toBe('Bob Jones@bob_prof');
  });

  it('does not repeat the same name and username', () => {
    expect(
      formatUserIdentity({
        firstname: 'iamalice',
        username: 'iamalice',
      }),
    ).toBe('iamalice');
  });

  it('supports guests and incomplete profiles', () => {
    expect(formatUserIdentity({ firstname: 'Ada' }, 'Guest')).toBe('Ada');
    expect(formatUserIdentity({}, 'Guest')).toBe('Guest');
  });
});
