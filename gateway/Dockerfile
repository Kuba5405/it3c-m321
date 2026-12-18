# Das Gateway ist nur Konfiguration: das fertige nginx-Image plus unsere nginx.conf.
FROM nginx:1.30-alpine
# Ersetzt die Standard-Seite von nginx durch unsere Weiterleitungen.
COPY nginx.conf /etc/nginx/conf.d/default.conf
