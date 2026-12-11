# --- Desarrollo: servidor de Vite con recarga en caliente ---
FROM node:24-alpine AS dev
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY . .
EXPOSE 5174
# Etapa solo de desarrollo (no se despliega): necesita escribir en los volúmenes montados
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# --- Build de producción (prerender a HTML estático) ---
FROM dev AS build
RUN npm run build

# --- Producción: nginx sirve el HTML prerenderizado ---
# Sin root: escucha en el 8080
FROM nginxinc/nginx-unprivileged:1.29-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
