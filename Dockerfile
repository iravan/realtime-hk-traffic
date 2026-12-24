FROM oven/bun:1-slim AS bun

FROM node:22-bookworm-slim AS web-build
COPY --from=bun /usr/local/bin/bun /usr/local/bin/bun

WORKDIR /repo
COPY server/data ./server/data
COPY web/package.json web/bun.lock ./web/
RUN cd web && bun install --frozen-lockfile

COPY web ./web
ARG NEXT_PUBLIC_SITE_URL=https://kong-time.fly.dev
ENV NEXT_PUBLIC_SITE_URL=${NEXT_PUBLIC_SITE_URL}
RUN cd web && bun run build

FROM rust:1-slim-bookworm AS server-build

WORKDIR /app
COPY server/Cargo.toml server/Cargo.lock ./
COPY server/data ./data
COPY server/src ./src
RUN cargo build --release --bin server

FROM debian:bookworm-slim

RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --from=server-build /app/target/release/server /usr/local/bin/server
COPY --from=web-build /repo/web/out /app/public

ENV PORT=3000
ENV STATIC_DIR=/app/public
EXPOSE 3000

CMD ["/usr/local/bin/server"]
