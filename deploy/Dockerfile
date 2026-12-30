# Builds the images of compose.yaml in this folder. The build folder is the whole repository.

FROM node:26-alpine AS build
WORKDIR /repository
RUN npm install --global pnpm@12.31.0
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm build
RUN pnpm --filter @e-stock/api deploy --prod --legacy /api

# Updates the database before the new version of the API starts.
FROM build AS migrate
CMD ["pnpm", "db:migrate"]

FROM node:26-alpine AS api
ENV NODE_ENV=production
WORKDIR /api
COPY --from=build /api ./
USER node
CMD ["node", "dist/main.js"]

FROM caddy:2-alpine AS web
COPY deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=build /repository/apps/web/dist /srv
