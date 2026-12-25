import serverless from 'serverless-http';
import { app } from '../../server.ts';

const serverlessHandler = serverless(app, {
  binary: ['application/pdf', 'image/*', 'application/octet-stream'],
});

interface ServerlessEvent {
  path?: string;
  rawPath?: string;
  rawUrl?: string;
  [key: string]: unknown;
}

function normalizeApiPath(raw?: string): string | undefined {
  if (!raw) return raw;
  const stripped = raw.replace(/^\/\.netlify\/functions\/api(?=\/|$)/, '') || '/';
  if (stripped.startsWith('/api/') || stripped === '/api') {
    return stripped;
  }
  return stripped === '/' ? '/api' : `/api${stripped.startsWith('/') ? '' : '/'}${stripped}`;
}

export async function handler(event: ServerlessEvent, context: Record<string, unknown>) {
  const normalizedEvent: ServerlessEvent = {
    ...event,
    ...(typeof event.path === 'string' ? { path: normalizeApiPath(event.path) } : {}),
    ...(typeof event.rawPath === 'string' ? { rawPath: normalizeApiPath(event.rawPath) } : {}),
  };

  if (typeof event.rawUrl === 'string') {
    try {
      const url = new URL(event.rawUrl);
      url.pathname = normalizeApiPath(url.pathname) || url.pathname;
      normalizedEvent.rawUrl = url.toString();
    } catch {
      // Keep original rawUrl if parsing fails
    }
  }

  return serverlessHandler(normalizedEvent, context);
}
