FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY setup-postgres.mjs progression.mjs city.mjs analytics.mjs index.html main.jsx style.css sportStats.mjs ./
COPY src ./src
COPY public ./public
RUN npm run build && npm prune --omit=dev

FROM node:24-bookworm-slim
WORKDIR /app
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY city.mjs analytics.mjs db.mjs sportStats.mjs players.mjs notifications.mjs rankings.mjs competitions.mjs challenges.mjs teams.mjs engine.mjs progression.mjs friendlies.mjs playra-api.mjs server.mjs ./
ENV NODE_ENV=production PORT=4173
EXPOSE 4173
USER node
CMD ["node","server.mjs"]
