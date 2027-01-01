# Engineering conventions

## Workspace and code

Use pnpm workspaces apps/* and packages/*. Pin supported Node and pnpm after checking native SQLite and Sharp builds on both image targets. Commit one lockfile and install frozen in CI. Review license, maintenance, vulnerabilities, bundle impact and simpler alternatives before adding dependencies. Record motivation and secure approval for significant changes.

Extend the root strict TypeScript configuration per runtime. Narrow unknown values at boundaries. Avoid unchecked assertions, implicit any and blanket suppressions. Use PascalCase for components and types, camelCase for values and functions, kebab-case for feature files, PascalCase.tsx for components, snake_case for SQL and UPPER_SNAKE_CASE for environment keys. Use English identifiers. Prefer small functions and explicit dependencies over generic base classes. Apply EditorConfig, Prettier and type-aware ESLint with import boundary checks once configured.

## Interfaces

Use /api/v1 JSON and schema-derived OpenAPI. Validate params, headers, body and responses. Follow SPEC.md §7 for methods, multipart staging and status semantics. Cursor lists default to 30 and cap at 100. Include a deterministic ID tie-breaker. Return version conflicts as 409. Bind idempotency to actor, key and payload hash. Reject malformed requests with 400, invalid fields with 422, excess size with 413 and unsupported types with 415. Use 429 with Retry-After or 503 for temporary failures.

Return application/problem+json with type, title, status, code, requestId and safe fieldErrors. Translate stable codes in the UI. Never pass through exception text. Keep denied resources indistinguishable as specified in [security](SECURITY.md).

## Persistence and UX

Commit ordered immutable SQL migrations with the schema change. Review generated SQL for drops, locks, FTS drift and nullability. Document data transformation, compatibility, backup and rollback. Test blank install and populated upgrade. Never auto-sync production schema.

Design from 360 px upward with semantic controls, visible keyboard focus, announced errors and reduced motion. Use Hungarian strings behind localization keys and locale-aware dates. Keep skipped weeks neutral. Test touch, keyboard, light and dark themes. Distinguish no data from no matching results.

## Change management

Use focused branches such as codex/mv-006-replay and Conventional Commits such as `feat(api): deduplicate memory creation`. Reference task IDs and verification in review notes. Update affected contracts, diagrams, decisions, test mapping and runbooks with behavior. Never commit secrets, personal memories, uploaded media, production databases or backups.
