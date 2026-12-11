import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { requireRole, SupabaseAuthGuard } from '../src/auth.guard';

function contextWith(headers: Record<string, string>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => ({ headers }) }),
  } as unknown as ExecutionContext;
}

describe('SupabaseAuthGuard', () => {
  const guard = new SupabaseAuthGuard();

  it('rejects a request without a bearer token', async () => {
    await expect(guard.canActivate(contextWith({}))).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects a non-bearer authorization header', async () => {
    await expect(guard.canActivate(contextWith({ authorization: 'Basic abc' }))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});

describe('requireRole', () => {
  it('allows a role in the list', () => {
    expect(() => requireRole('owner', 'manager')({ user: { role: 'owner' } })).not.toThrow();
  });

  it('forbids a role outside the list', () => {
    expect(() => requireRole('owner')({ user: { role: 'tenant' } })).toThrow(ForbiddenException);
  });

  it('forbids a request with no role', () => {
    expect(() => requireRole('owner')({})).toThrow(ForbiddenException);
  });
});
