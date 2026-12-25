# The API only. Its one npm dependency is graphql (graphql-js); everything else is Node's built-in
# http, crypto and sqlite modules. api/package.json pins it so the image does not install the app's
# React Native toolchain.
FROM node:24-slim
WORKDIR /app
COPY api/package.json api/package-lock.json ./api/
RUN cd api && npm ci --omit=dev && npm cache clean --force
COPY api ./api
ENV NODE_ENV=production PORT=4000 DB_PATH=/data/daymark.sqlite
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=3s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "--no-warnings", "api/start.mjs"]
