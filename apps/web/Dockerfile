FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable && printf "allowBuilds:\n  esbuild: true\n" > pnpm-workspace.yaml
COPY package.json ./
RUN pnpm install
COPY tsconfig.json vite.config.ts index.html ./
COPY src ./src
ARG VITE_API_URL=http://localhost:8000
ENV VITE_API_URL=$VITE_API_URL
RUN pnpm run build

FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
