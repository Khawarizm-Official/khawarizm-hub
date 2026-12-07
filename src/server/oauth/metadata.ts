import { env } from '@/server/config/env';

/* OAuth discovery documents (RFC 9728 protected resource + RFC 8414 authorization server).
   MCP clients read these after the MCP endpoint answers 401 with `resource_metadata`. */

export const OAUTH_SCOPE = 'mcp';

/** Public origin of the request, also behind Vercel's proxy. */
export function originOf(request: Request): string {
  const protocol = request.headers.get('x-forwarded-proto') || (env.isVercel ? 'https' : 'http');
  return protocol + '://' + request.headers.get('host');
}

export function protectedResourceMetadata(request: Request) {
  const origin = originOf(request);
  return {
    resource: origin + '/api/mcp',
    authorization_servers: [origin],
    scopes_supported: [OAUTH_SCOPE],
    bearer_methods_supported: ['header'],
    resource_documentation: origin + '/admin',
  };
}

export function authorizationServerMetadata(request: Request) {
  const origin = originOf(request);
  return {
    issuer: origin,
    authorization_endpoint: origin + '/oauth/authorize',
    token_endpoint: origin + '/api/oauth/token',
    registration_endpoint: origin + '/api/oauth/register',
    scopes_supported: [OAUTH_SCOPE],
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    service_documentation: origin + '/admin',
  };
}
