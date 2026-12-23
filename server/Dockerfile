# Build from the repository root: docker build -f server/Dockerfile -t shahgul/benchlog:local .
# The server imports ../../app/src/sync/protocol.ts, so the image keeps server/ and app/ side by side.

FROM node:24-bookworm-slim AS app
WORKDIR /build/app
COPY app/package.json app/package-lock.json ./
RUN npm ci
COPY app/ ./
RUN npm run build

FROM node:24-bookworm-slim AS deps
WORKDIR /srv/server
COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev

FROM node:24-bookworm-slim
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=8787 \
    BENCHLOG_DATA=/data \
    BENCHLOG_STATIC=/srv/static
WORKDIR /srv/server
COPY --from=deps /srv/server/node_modules ./node_modules
COPY server/package.json ./
COPY server/src ./src
COPY server/scripts ./scripts
COPY app/package.json /srv/app/
COPY app/src/sync/protocol.ts /srv/app/src/sync/
COPY --from=app /build/app/dist /srv/static
RUN mkdir /data /backups && chown node:node /data /backups
USER node
VOLUME ["/data", "/backups"]
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then((r)=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["node", "src/main.ts"]
