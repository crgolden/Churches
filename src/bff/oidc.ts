import {
  discovery,
  type Configuration,
} from 'openid-client';
import { BFF_SETTING_KEYS, requiredSetting, requiredUrlSetting } from './settings';

let _config: Configuration | null = null;

export async function getOidcConfig(): Promise<Configuration> {
  if (_config !== null) {
    return _config;
  }

  const authority = requiredUrlSetting(BFF_SETTING_KEYS.OidcAuthority);
  const clientId = requiredSetting(BFF_SETTING_KEYS.ClientId);
  const clientSecret = requiredSetting(BFF_SETTING_KEYS.ClientSecret);

  _config = await discovery(authority, clientId, clientSecret);

  return _config;
}
