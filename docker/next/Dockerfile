FROM node:26.13.1-alpine

WORKDIR /var/www
COPY package.json package-lock.json ./
COPY apps/admin/package.json ./apps/admin/
COPY apps/mobile/package.json ./apps/mobile/
COPY apps/playground/package.json ./apps/playground/
COPY apps/starter/package.json ./apps/starter/
COPY packages/core/package.json ./packages/core/
COPY packages/tokens/package.json ./packages/tokens/
COPY packages/ui/package.json ./packages/ui/
COPY packages/ui-native/package.json ./packages/ui-native/
COPY packages/eslint-config/package.json ./packages/eslint-config/
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/cli/package.json ./packages/cli/
COPY apps/playground/scripts/patch-toast-ui.mjs ./apps/playground/scripts/
COPY scripts/prepare-husky.mjs ./scripts/
RUN HUSKY=0 npm ci
COPY . .

CMD ["npm", "run", "dev:playground"]
