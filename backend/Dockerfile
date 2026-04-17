FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm ci --only=production

# Copy source
COPY . .

# Create uploads directories
RUN mkdir -p uploads/students uploads/attendance uploads/documents

EXPOSE 3001

CMD ["node", "server.js"]
