FROM alpine:3.22 AS share-card
RUN apk add --no-cache rsvg-convert font-dejavu
COPY assets/share-card.svg /tmp/share-card.svg
RUN rsvg-convert /tmp/share-card.svg -o /tmp/share-card.png

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8080
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node public ./public
COPY --from=share-card --chown=node:node /tmp/share-card.png ./public/share-card.png
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s CMD node -e "fetch('http://127.0.0.1:8080/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "src/server.js"]
