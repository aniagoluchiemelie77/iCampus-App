export const formatUserIdentity = (
  person: {
    firstname?: string;
    firstName?: string;
    lastname?: string;
    lastName?: string;
    username?: string;
    displayName?: string;
    name?: string;
  },
  fallback = 'User',
) => {
  const firstName = person.firstname || person.firstName || '';
  const lastName = person.lastname || person.lastName || '';
  const username = person.username?.trim() || '';
  const fullName = `${firstName} ${lastName}`.trim();
  const name =
    fullName ||
    person.displayName?.trim() ||
    person.name?.trim() ||
    username ||
    fallback;

  return username && name.toLowerCase() !== username.toLowerCase()
    ? `${name}@${username}`
    : name;
};
