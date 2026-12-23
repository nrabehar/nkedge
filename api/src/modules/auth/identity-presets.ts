export interface ClaimPaths {
  subject: string;
  email: string;
  emailVerified: string;
  name: string;
  avatar: string;
}

export interface IdentityPreset {
  key: string;
  name: string;
  icon: string;
  protocol: 'oidc' | 'oauth2';
  issuer: string | null;
  authorizationEndpoint: string | null;
  tokenEndpoint: string | null;
  userinfoEndpoint: string | null;
  emailsEndpoint: string | null;
  scopes: string[];
  claims: Partial<ClaimPaths>;
}

export const OIDC_CLAIMS: ClaimPaths = {
  subject: 'sub',
  email: 'email',
  emailVerified: 'email_verified',
  name: 'name',
  avatar: 'picture',
};

const oidc = (key: string, name: string, issuer: string): IdentityPreset => ({
  key,
  name,
  icon: key,
  protocol: 'oidc',
  issuer,
  authorizationEndpoint: null,
  tokenEndpoint: null,
  userinfoEndpoint: null,
  emailsEndpoint: null,
  scopes: ['openid', 'email', 'profile'],
  claims: {},
});

export const IDENTITY_PRESETS: IdentityPreset[] = [
  oidc('google', 'Google', 'https://accounts.google.com'),
  oidc(
    'microsoft',
    'Microsoft',
    'https://login.microsoftonline.com/9188040d-6c67-4c5b-b112-36a304b66dad/v2.0',
  ),
  oidc('gitlab', 'GitLab', 'https://gitlab.com'),
  {
    key: 'github',
    name: 'GitHub',
    icon: 'github',
    protocol: 'oauth2',
    issuer: null,
    authorizationEndpoint: 'https://github.com/login/oauth/authorize',
    tokenEndpoint: 'https://github.com/login/oauth/access_token',
    userinfoEndpoint: 'https://api.github.com/user',
    emailsEndpoint: 'https://api.github.com/user/emails',
    scopes: ['read:user', 'user:email'],
    claims: {
      subject: 'id',
      email: 'email',
      emailVerified: '',
      name: 'name',
      avatar: 'avatar_url',
    },
  },
  oidc('oidc', 'OpenID Connect', ''),
  {
    key: 'oauth2',
    name: 'OAuth 2.0',
    icon: 'oauth2',
    protocol: 'oauth2',
    issuer: null,
    authorizationEndpoint: '',
    tokenEndpoint: '',
    userinfoEndpoint: '',
    emailsEndpoint: null,
    scopes: [],
    claims: { subject: 'id', email: 'email', name: 'name', avatar: 'picture' },
  },
];
