# --- Desarrollo: servidor de Vite con recarga en caliente ---
FROM node:24-alpine AS dev
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
EXPOSE 5177
# Etapa solo de desarrollo (no se despliega): necesita escribir en los volúmenes montados
# nosemgrep: dockerfile.security.missing-user.missing-user
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# --- Build de producción ---
FROM dev AS build
RUN npm run build

# --- Producción: nginx sirve el build y redirige /api al backend ---
FROM nginx:1.29-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
