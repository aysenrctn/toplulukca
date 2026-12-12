import { generateToken, hashToken } from './token.util.js';

describe('token.util', () => {
  it('her çağrıda farklı, adrese yazılabilir bir token üretir', () => {
    const first = generateToken();
    const second = generateToken();

    expect(first.token).not.toBe(second.token);
    expect(first.token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it("hash token'ın kendisi değildir ve aynı token için hep aynıdır", () => {
    const { token, tokenHash } = generateToken();

    expect(tokenHash).not.toContain(token);
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).toBe(tokenHash);
  });
});
