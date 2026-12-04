# My Trails as a container (used on goblin, see deploy/goblin/README.md).
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# next/font fetches the Google fonts at build time, so the build needs the internet.
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app ./
EXPOSE 3107
CMD ["npx", "next", "start", "-p", "3107", "-H", "0.0.0.0"]
