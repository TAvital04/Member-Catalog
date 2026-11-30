FROM node:20-alpine

WORKDIR /app

# System compatibility for Next.js / Node native modules on Alpine
RUN apk add --no-cache libc6-compat

# Enable pnpm via Corepack (no local pnpm required on host)
RUN corepack enable && corepack prepare pnpm@latest --activate

# Install project dependencies first for layer caching
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* ./
RUN pnpm install

# Copy application source
COPY . .

ENV NODE_ENV=development
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3001

EXPOSE 3001

CMD ["pnpm", "dev"]
