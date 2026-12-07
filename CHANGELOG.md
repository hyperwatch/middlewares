# Changelog

Releases are also on [GitHub](https://github.com/hyperwatch/middlewares/releases).

## 1.0.1 (2026-12-07)

### Features

- Service limiter: a request whose user agent says it is a robot, without a verified identity, now gets `low` from the default policy and waits the longest during warm-up, instead of being served like a person. With Hyperwatch, the default `identify` reads it from the agent module (`agent.type`); a custom `identify` can return `robot`. `robot` is also in the `classify` context and in `limited`. Browsers, HTTP libraries and empty user agents are still never limited. ([#19](https://github.com/hyperwatch/middlewares/pull/19))

### Dependencies & tooling

- RELEASING.md: the placeholder as it was published. ([#17](https://github.com/hyperwatch/middlewares/pull/17))
- Dependabot bumps of `eslint-plugin-import-x` (4.19.0), `globals` (17.15.0), `eslint` (10.16.0), `lint-staged` (17.6.3), `@types/node` (26.6.11), `eslint-plugin-n` (18.6.0), `prettier` (3.10.2). ([#9](https://github.com/hyperwatch/middlewares/pull/9), [#10](https://github.com/hyperwatch/middlewares/pull/10), [#11](https://github.com/hyperwatch/middlewares/pull/11), [#12](https://github.com/hyperwatch/middlewares/pull/12), [#13](https://github.com/hyperwatch/middlewares/pull/13), [#14](https://github.com/hyperwatch/middlewares/pull/14), [#15](https://github.com/hyperwatch/middlewares/pull/15))

## 1.0.0 (2026-12-07)

The first release: two HTTP middlewares (Express, Connect or plain `http`) to protect a server from heavy traffic. Node.js 24 or later, TypeScript declarations included.

### Features

- **Duplicate handler** (`duplicateHandler()`): identical requests arriving while the first one is still being processed wait for it and get a copy of its response instead of being processed again. Only `GET` and `HEAD` requests without credentials are shared (`shareCredentials` to change it); never a response that sets a cookie; a response with `Vary` only to requests that match it, as an HTTP cache would. The default key is the method, the `Host` header and the URL; `key` replaces it. ([#1](https://github.com/hyperwatch/middlewares/pull/1), [#2](https://github.com/hyperwatch/middlewares/pull/2))
- **Service limiter** (`serviceLimiter()`): while a server warms up, turns verified robots away with a `503` and `Retry-After`, the least important the longest; people are never turned away. `limiter.warmUp([{ after, serve }])` sets the steps. The priority of a request comes from `classify`, a function of the identity and category Hyperwatch verified: the default (`defaultClassify`) serves early only the robots whose category says why (social previews, user-triggered fetches, AI assistants, webhooks and monitoring first, then search engines), and is meant to be used as it is, wrapped or copied. ([#5](https://github.com/hyperwatch/middlewares/pull/5), [#7](https://github.com/hyperwatch/middlewares/pull/7))
- Documentation: a page per middleware, under `docs/`, also in the package. ([#6](https://github.com/hyperwatch/middlewares/pull/6))

### Dependencies & tooling

- `@hyperwatch/hyperwatch` 5.11.0 or later is an optional peer dependency: the service limiter's default policy needs its robot categories. ([#7](https://github.com/hyperwatch/middlewares/pull/7))
- Published from GitHub Actions with npm trusted publishing, with provenance. ([#8](https://github.com/hyperwatch/middlewares/pull/8))
