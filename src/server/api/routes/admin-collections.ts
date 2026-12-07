import { NO_STORE, fail, jsonResponse, readJsonBody } from '@/server/api/http';
import * as content from '@/server/content/content-service';
import type { ApiContext } from '../context';

/** Collection CRUD: `GET|POST /api/admin/:collection`, `PUT|DELETE /api/admin/:collection/:id`. */
export async function adminCollections({ request, segments }: ApiContext): Promise<Response> {
  const [, collectionName, id] = segments;
  const collection = content.assertCollection(collectionName);
  const method = request.method;
  if (!id && method === 'GET') return jsonResponse(200, await content.list(collection), NO_STORE);
  if (!id && method === 'POST') {
    return jsonResponse(
      201,
      await content.create(collection, await readJsonBody(request)),
      NO_STORE,
    );
  }
  if (id && method === 'PUT') {
    return jsonResponse(
      200,
      await content.update(collection, id, await readJsonBody(request)),
      NO_STORE,
    );
  }
  if (id && method === 'DELETE')
    return jsonResponse(200, await content.remove(collection, id), NO_STORE);
  throw fail(405, 'method_not_allowed', 'Method not allowed');
}
