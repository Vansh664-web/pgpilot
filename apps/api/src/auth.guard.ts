import { CanActivate, ExecutionContext, Injectable, UnauthorizedException, ForbiddenException } from '@nestjs/common';
import { createClient } from '@supabase/supabase-js';

@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
    if (!token) throw new UnauthorizedException('Missing bearer token');
    const supabase = createClient(process.env.SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data?.user) throw new UnauthorizedException('Invalid session');
    req.user = { id: data.user.id, email: data.user.email };
    return true;
  }
}

export function requireRole(...roles: string[]) {
  return (req: any) => {
    const role = req.user?.role;
    if (!role || !roles.includes(role)) throw new ForbiddenException('Insufficient role');
  };
}
