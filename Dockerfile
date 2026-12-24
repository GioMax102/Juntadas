FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY server ./server
RUN ./node_modules/.bin/tsc --target ES2022 --module NodeNext --moduleResolution NodeNext --skipLibCheck --rootDir . --outDir build server/index.ts server/app.ts server/core.ts \
    && npm prune --omit=dev

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production SERVER_HOST=0.0.0.0 PORT=3001
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/build/server ./server
COPY data/municipios.geojson ./data/municipios.geojson
USER node
EXPOSE 3001
CMD ["node", "server/index.js"]
