FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci || npm install
COPY . .
ARG VITE_BASE=/Cohort-Generic/
ENV VITE_BASE=$VITE_BASE
RUN npm run build

FROM node:20-alpine
WORKDIR /app
COPY --from=build /app/dist ./dist
COPY --from=build /app/package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm install --no-save vite@5
ENV VITE_BASE=/Cohort-Generic/
EXPOSE 4173
CMD ["npx", "vite", "preview", "--host", "0.0.0.0", "--port", "4173", "--outDir", "dist"]
