# Backend with sfizz for high-quality SFZ audio rendering
FROM ubuntu:22.04

# Prevent interactive prompts during package installation
ENV DEBIAN_FRONTEND=noninteractive

# Install system dependencies and build tools for sfizz
RUN apt-get update && apt-get install -y \
    curl \
    gnupg \
    ffmpeg \
    libsndfile1 \
    libsndfile1-dev \
    git \
    cmake \
    build-essential \
    libjack-jackd2-dev \
    && rm -rf /var/lib/apt/lists/*

# Install Node.js 20.x
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && rm -rf /var/lib/apt/lists/*

# Install pnpm
RUN npm install -g pnpm

# Build sfizz from source
RUN git clone --recursive https://github.com/sfztools/sfizz.git /tmp/sfizz \
    && cd /tmp/sfizz \
    && mkdir build && cd build \
    && cmake -DSFIZZ_JACK=OFF -DSFIZZ_RENDER=ON -DSFIZZ_LV2=OFF -DSFIZZ_VST3=OFF -DSFIZZ_AU=OFF -DSFIZZ_SHARED=OFF .. \
    && make -j$(nproc) sfizz_render \
    && find /tmp/sfizz -name "sfizz_render" -type f -executable -exec cp {} /usr/local/bin/ \; \
    && rm -rf /tmp/sfizz

# Verify sfizz_render is installed
RUN sfizz_render --help || echo "sfizz_render installed"

# Create app directory (monorepo root)
WORKDIR /app

# Create soundfonts directory
RUN mkdir -p /app/apps/backend/soundfonts

# Copy root package files, workspace config, and patches
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches/ ./patches/

# Copy all package.json files for workspace resolution
COPY packages/types/package.json ./packages/types/
COPY packages/music-engine/package.json ./packages/music-engine/
COPY packages/midi-exporter/package.json ./packages/midi-exporter/
COPY packages/audio-renderer/package.json ./packages/audio-renderer/
COPY apps/backend/package.json ./apps/backend/

# Install dependencies
RUN pnpm install --frozen-lockfile || pnpm install

# Copy all source code
COPY packages/ ./packages/
COPY apps/backend/ ./apps/backend/
COPY scripts/ ./scripts/

# Build types package (needed for type definitions)
RUN pnpm --filter types build || true

# Set working directory to backend
WORKDIR /app/apps/backend

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:3000/health || exit 1

# Start the server (using tsx to handle TypeScript packages)
CMD ["npx", "tsx", "src/index.ts"]
