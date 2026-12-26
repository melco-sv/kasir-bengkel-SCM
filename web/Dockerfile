FROM node:24-bookworm-slim AS bangun
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# Alamat API tertanam di hasil bangunan karena dipakai `rewrites`.
ENV API_URL=http://api:8081 NEXT_STANDALONE=1
RUN npm run build && mkdir -p public

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 API_URL=http://api:8081 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=bangun --chown=node:node /app/.next/standalone ./
COPY --from=bangun --chown=node:node /app/.next/static ./.next/static
COPY --from=bangun --chown=node:node /app/public ./public
USER node
CMD ["node", "server.js"]
