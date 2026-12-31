import { SECRET, SERVER_TYPE, SecretService } from './secret.service';

describe('SecretService', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      [SECRET.LOCAL_APIKEY_A]: 'local-key-a',
      [SECRET.LOCAL_APIKEY_B]: 'local-key-b',
      [SECRET.LAUNCHER_APIKEY]: 'launcher-key',
    };
    delete process.env.SERVER_APIKEY;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('getServerTypeByApiKey', () => {
    it('should return UNKNOWN for the retired server key even if still configured', () => {
      process.env.SERVER_APIKEY = 'retired-server-key';
      const service = new SecretService();

      expect(service.getServerTypeByApiKey('retired-server-key')).toBe(SERVER_TYPE.UNKNOWN);
    });

    it.each(['local-key-a', 'local-key-b'])('should return LOCAL for local key slot %s', (key) => {
      const service = new SecretService();

      expect(service.getServerTypeByApiKey(key)).toBe(SERVER_TYPE.LOCAL);
    });

    it('should return LAUNCHER for the launcher key', () => {
      const service = new SecretService();

      expect(service.getServerTypeByApiKey('launcher-key')).toBe(SERVER_TYPE.LAUNCHER);
    });

    it('should return UNKNOWN for the legacy dedicated server sentinel value', () => {
      const service = new SecretService();

      expect(service.getServerTypeByApiKey('Invalid_NotOnDedicatedServer')).toBe(
        SERVER_TYPE.UNKNOWN,
      );
    });

    it('should return UNKNOWN for an unrecognized key', () => {
      const service = new SecretService();

      expect(service.getServerTypeByApiKey('random-key')).toBe(SERVER_TYPE.UNKNOWN);
    });
  });
});
