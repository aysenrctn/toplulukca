import { NodeEnv } from './config/env.validation.js';
import { isSwaggerEnabled } from './swagger.js';

describe('isSwaggerEnabled', () => {
  it('geliştirmede ve testte yalnızca SWAGGER_ENABLED=true açar', () => {
    for (const env of [NodeEnv.Development, NodeEnv.Test]) {
      expect(
        isSwaggerEnabled({ NODE_ENV: env, SWAGGER_ENABLED: 'true' }),
      ).toEqual({ enabled: true });
      expect(
        isSwaggerEnabled({ NODE_ENV: env, SWAGGER_ENABLED: 'false' }),
      ).toEqual({ enabled: false });
    }
  });

  it('canlıda hiçbir durumda açılmaz', () => {
    expect(
      isSwaggerEnabled({
        NODE_ENV: NodeEnv.Production,
        SWAGGER_ENABLED: 'false',
      }),
    ).toEqual({ enabled: false });
  });

  it('canlıda true verilmişse kapalı kalır ve uyarı döner', () => {
    const decision = isSwaggerEnabled({
      NODE_ENV: NodeEnv.Production,
      SWAGGER_ENABLED: 'true',
    });
    expect(decision.enabled).toBe(false);
    expect(decision.warning).toContain('SWAGGER_ENABLED=true yok sayıldı');
  });
});
