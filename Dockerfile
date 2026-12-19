FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
# وابستگی‌ها جدا نصب می‌شوند تا کش build حفظ شود
COPY backend/package.json backend/package-lock.json backend/
RUN cd backend && npm ci --omit=dev
COPY index.html platform.html sw.js ./
COPY css ./css
COPY js ./js
COPY backend/src ./backend/src
EXPOSE 3000
USER node
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:${PORT:-3000}/api/health || exit 1
CMD ["node", "backend/src/server.js"]
