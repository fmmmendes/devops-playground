FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
RUN apk upgrade --no-cache
COPY package.json package-lock.json ./
# npm is only needed to install; remove it so the runtime image has no npm CVEs.
RUN npm ci --omit=dev \
 && npm cache clean --force \
 && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
COPY src ./src
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
