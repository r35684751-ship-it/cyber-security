import type { Request, Response, NextFunction } from 'express';
import type { SupabaseClient, User } from '@supabase/supabase-js';
import {
  createUserSupabaseClient,
  supabasePublic,
} from '../lib/supabase-server.ts';

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  role: 'user' | 'admin';
  awareness_score: number;
  quizzes_completed: number;
  created_at: string;
  updated_at: string;
}

export interface AuthRequest extends Request {
  user?: User;
  accessToken?: string;
  supabase?: SupabaseClient;
  profile?: ProfileRow;
}

const DEFAULT_ADMIN_EMAIL = 'r35684751@gmail.com';

export function isInitialAdminEmail(email: string | undefined): boolean {
  if (!email) return false;
  const configured = process.env['ADMIN_EMAIL']?.trim().toLowerCase();
  const normalized = email.trim().toLowerCase();
  if (configured) {
    return normalized === configured || normalized === DEFAULT_ADMIN_EMAIL;
  }
  return normalized === DEFAULT_ADMIN_EMAIL;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing authentication token.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty authentication token.' });
    return;
  }

  try {
    const { data, error } = await supabasePublic.auth.getUser(token);
    if (error || !data.user) {
      res.status(401).json({ error: 'Unauthorized: Invalid or expired Supabase session.' });
      return;
    }

    req.user = data.user;
    req.accessToken = token;
    req.supabase = createUserSupabaseClient(token);
    next();
  } catch (error) {
    console.error('Error verifying Supabase access token:', error);
    res.status(401).json({ error: 'Unauthorized: Session verification failed.' });
  }
};

export const optionalAuth = async (
  req: AuthRequest,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    if (token) {
      try {
        const { data, error } = await supabasePublic.auth.getUser(token);
        if (!error && data.user) {
          req.user = data.user;
          req.accessToken = token;
          req.supabase = createUserSupabaseClient(token);
        }
      } catch {
        // Proceed anonymously on optional public routes
      }
    }
  }
  next();
};

export const requireAdmin = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  if (!req.user || !req.supabase) {
    res.status(401).json({ error: 'Unauthorized: Sign in required.' });
    return;
  }

  try {
    const { data: profile, error } = await req.supabase
      .from('profiles')
      .select('*')
      .eq('id', req.user.id)
      .maybeSingle();

    if (error) {
      if (error.code === 'PGRST205' || error.code === '42P01') {
        res.status(503).json({
          error: 'Supabase tables are not initialized yet. Please run supabase_schema.sql in your Supabase SQL Editor.',
        });
        return;
      }
      throw error;
    }

    if (!profile || profile.role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Administrator access required.' });
      return;
    }

    req.profile = profile as ProfileRow;
    next();
  } catch (error) {
    console.error('Admin role verification failed:', error);
    res.status(500).json({ error: 'Unable to verify administrator permissions.' });
  }
};
