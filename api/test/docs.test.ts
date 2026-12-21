import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { generateContractSchemas } from '../scripts/contract-schemas';
import { createApp, isAllowedOrigin, v1Routers } from '../src/app';
import { contractSchemas } from '../src/docs/contract-schemas.generated';
import { buildOpenApiDocument, documentedRoutes } from '../src/docs/openapi';

type RouteLayer = { route?: { path: string; methods: Record<string, boolean> } };

/** Every route Express actually serves under /api/v1, as "METHOD /path" */
function registeredRoutes() {
  return v1Routers.flatMap(([base, router]) =>
    (router.stack as unknown as RouteLayer[]).flatMap((layer) =>
      layer.route
        ? Object.keys(layer.route.methods).map(
            (method) => `${method.toUpperCase()} ${(base + layer.route!.path).replace(/\/$/, '')}`
          )
        : []
    )
  );
}

/** All "$ref" values anywhere in an object */
function refsIn(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(refsIn);
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, v]) =>
      key === '$ref' && typeof v === 'string' ? [v] : refsIn(v)
    );
  }
  return [];
}

describe('API docs', () => {
  it('documents every route, and only routes that exist', () => {
    expect([...documentedRoutes].sort()).toEqual(registeredRoutes().sort());
  });

  it('serves the OpenAPI file and the Swagger UI', async () => {
    const app = createApp();
    const spec = await request(app).get('/openapi.json').expect(200);
    expect(spec.body.openapi).toBe('3.1.0');
    expect(Object.keys(spec.body.paths).length).toBeGreaterThan(40);

    const ui = await request(app).get('/docs/').expect(200);
    expect(ui.text).toContain('swagger-ui');
  });

  it('only refers to schemas it defines', () => {
    const doc = buildOpenApiDocument() as { components: { schemas: Record<string, unknown> } };
    const missing = refsIn(doc)
      .map((ref) => ref.replace('#/components/schemas/', ''))
      .filter((name) => !(name in doc.components.schemas));
    expect(missing).toEqual([]);
  });

  it('has response schemas that match contract/api-types.ts (else run npm run docs:schemas)', () => {
    expect(contractSchemas).toEqual(generateContractSchemas());
  });
});

describe('CORS', () => {
  it('lets pages on this computer or the Wi-Fi call the API while developing', () => {
    expect(isAllowedOrigin(undefined)).toBe(true); // the phone app sends no Origin
    expect(isAllowedOrigin('http://localhost:5173')).toBe(true);
    expect(isAllowedOrigin('http://192.168.100.53:5173')).toBe(true);
    expect(isAllowedOrigin('http://10.0.0.7:5173')).toBe(true);
    expect(isAllowedOrigin('https://evil.example')).toBe(false);
    expect(isAllowedOrigin('http://192.168.1.5.evil.example')).toBe(false);
  });
});
