# syntax=docker/dockerfile:1
# flibat.com: the static Astro site, served by Elysia on Bun on $PORT.
FROM oven/bun:1.3.14 AS build
WORKDIR /app
ENV ASTRO_TELEMETRY_DISABLED=1 DO_NOT_TRACK=1
COPY package.json bun.lock bunfig.toml ./
RUN bun install --frozen-lockfile
COPY . .
# Optional: a read-only GitHub token, passed as a build secret named GITHUB_TOKEN, lets /projects show details of
# private repositories. It is only mounted for this step, so it never ends up in an image layer.
RUN --mount=type=secret,id=GITHUB_TOKEN,env=GITHUB_TOKEN bun run build
# The server and everything it imports, Elysia included, as one file, so the image needs no node_modules.
RUN bun build server.ts --target=bun --minify --outfile=server.js

FROM oven/bun:1.3.14
WORKDIR /app
ENV NODE_ENV=production PORT=5150 HOST=0.0.0.0
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
COPY --from=build /app/dist ./dist
COPY --from=build /app/server.js ./
USER bun
EXPOSE 5150
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD curl -fsS "http://127.0.0.1:$PORT/health" || exit 1
CMD ["bun", "server.js"]
