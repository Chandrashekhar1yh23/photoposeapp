# ── Stage 1: Build React Frontend ──────────────────────────────────────────
FROM node:18-alpine AS frontend-builder

WORKDIR /app/frontend

# Install dependencies and build
COPY frontend/package*.json ./
RUN npm install
COPY frontend/ ./
RUN npm run build

# ── Stage 2: Production Monolith Server ──────────────────────────────────
FROM python:3.11-slim

WORKDIR /app

# Install system dependencies (needed for some python packages like numpy)
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Install python dependencies
COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

# Copy backend application code
COPY backend/ ./

# Create necessary directories
RUN mkdir -p data/photos static

# Copy built frontend assets from Stage 1 into the backend's static directory
COPY --from=frontend-builder /app/frontend/dist /app/static

# Render injects the PORT environment variable dynamically (defaults to 10000 but we'll map to 8000 via envVar)
ENV PORT=8000
EXPOSE 8000

# Start University Uvicorn server
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT}"]
