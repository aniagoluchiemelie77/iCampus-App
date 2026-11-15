/**
 * iCampus contact + social links, shared by Settings ("Contact Us") and the
 * desktop right-rail footer. Update the URLs here and both places follow.
 */
export type SocialLink = {
  key: string;
  label: string;
  /** @ant-design/icons-react-native outline icon name */
  icon: 'mail' | 'twitter' | 'linkedin' | 'instagram';
  url: string;
};

export const SOCIAL_LINKS: SocialLink[] = [
  { key: 'email', label: 'Email us', icon: 'mail', url: 'mailto:support@example.com' },
  { key: 'twitter', label: 'Twitter / X', icon: 'twitter', url: 'https://twitter.com/yourhandle' },
  { key: 'linkedin', label: 'LinkedIn', icon: 'linkedin', url: 'https://linkedin.com/company/yourcompany' },
  { key: 'instagram', label: 'Instagram', icon: 'instagram', url: 'https://instagram.com/yourhandle' },
];
