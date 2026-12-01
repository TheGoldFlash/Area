FROM node:22-alpine
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --ignore-scripts -w backend
COPY backend backend
ENV PORT=8080
EXPOSE 8080
CMD ["npm", "start", "-w", "backend"]