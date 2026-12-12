import type { TestApp, TestAppOptions } from './test-app.js';

/**
 * İstek sınırı testleri için: verilen ortam değişkenleriyle yeni bir uygulama başlatır.
 * Ayarlar uygulama modülü yüklenirken okunduğu için modül, değişkenler yazıldıktan SONRA
 * içe aktarılır. Sayaçlar bellekte tutulduğundan her yeni uygulama sıfırdan sayar.
 */
export async function createAppWithEnv(
  env: Record<string, string>,
  options: TestAppOptions = {},
): Promise<TestApp> {
  Object.assign(process.env, env);
  const { createTestApp } = await import('./test-app.js');
  return createTestApp(options);
}
