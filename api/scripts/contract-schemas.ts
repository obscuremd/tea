/**
 * Turns the TypeScript contract (contract/api-types.ts) into JSON Schemas for the API docs, so Swagger
 * shows exactly the shapes the app and website are typed against.
 *
 * Run it after changing the contract:   npm run docs:schemas
 * (npm test fails while src/docs/contract-schemas.generated.ts is out of date.)
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createGenerator } from 'ts-json-schema-generator';

const fromApi = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url));

/** The types the docs show. Page<T> is generic, so the docs build pages out of these instead. */
const TYPES = [
  'AuthResponse',
  'AuthTokens',
  'User',
  'UserSummary',
  'Post',
  'Comment',
  'Story',
  'StoryRing',
  'Media',
  'MediaUploadSignature',
  'Topic',
  'TrendingTopic',
  'SearchResults',
  'AppNotification',
  'Conversation',
  'Message',
  'RewardsSummary',
  'Badge',
  'Problem',
];

export function generateContractSchemas(): Record<string, object> {
  const generator = createGenerator({
    path: fromApi('contract/api-types.ts'),
    tsconfig: fromApi('tsconfig.json'),
    expose: 'export',
    topRef: false,
    skipTypeCheck: true,
    functions: 'hide',
    additionalProperties: true,
  });
  const all: Record<string, object> = {};
  for (const type of TYPES) {
    const { definitions = {}, ...schema } = generator.createSchema(type);
    delete schema.$schema;
    Object.assign(all, definitions, { [type]: schema });
  }
  const sorted = Object.fromEntries(
    Object.keys(all)
      .sort()
      .map((name) => [name, all[name]])
  );
  // OpenAPI keeps shared schemas under components/schemas
  return JSON.parse(JSON.stringify(sorted).replaceAll('#/definitions/', '#/components/schemas/'));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const schemas = generateContractSchemas();
  writeFileSync(
    fromApi('src/docs/contract-schemas.generated.ts'),
    '// Generated from contract/api-types.ts by `npm run docs:schemas`. Don’t edit by hand.\n\n' +
      `export const contractSchemas: Record<string, object> = ${JSON.stringify(schemas, null, 2)};\n`
  );
  console.log(
    `Wrote ${Object.keys(schemas).length} schemas to src/docs/contract-schemas.generated.ts`
  );
}
