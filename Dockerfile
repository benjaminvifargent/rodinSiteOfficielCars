# RODIN Cars — Site vitrine + Configurateur + Portail Presse & Admin (Coolify)
FROM node:22-bookworm-slim AS runner

WORKDIR /app

# Installation des dépendances de production uniquement (sharp inclus)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copie des fichiers du site et du serveur
COPY . .

# Répertoires persistants (à monter en Volumes dans Coolify)
RUN mkdir -p /app/data /app/uploads/originals /app/uploads/previews /app/uploads/files

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/healthz').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "server.js"]
