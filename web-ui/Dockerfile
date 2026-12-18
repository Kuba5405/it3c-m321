# Stufe 1: bauen
# npm ci installiert die Pakete genau nach package-lock.json. Node und npm gibt es nur
# in dieser Stufe, ins fertige Image kommen nur die gebauten Dateien.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

# Stufe 2: testen
# Läuft nur mit "docker build --target test web-ui", nicht bei "docker compose up".
# Ein fehlgeschlagener Test würde sonst jeden Start verhindern und verlangsamen.
FROM build AS test
RUN npm test

# Stufe 3: ausliefern
# nginx liefert die gebauten Dateien auf Port 80 aus, ohne eigene Konfiguration.
FROM nginx:1.30-alpine
COPY --from=build /app/dist /usr/share/nginx/html
