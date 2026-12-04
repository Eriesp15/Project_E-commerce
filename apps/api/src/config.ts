import "dotenv/config";

const isTest = process.env.NODE_ENV === "test";

export const config = {
  isTest,
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 4000),
  databaseUrl:
    (isTest ? process.env.TEST_DATABASE_URL : process.env.DATABASE_URL) ??
    "postgresql://postgres@localhost:5432/crm",
  jwtSecret: process.env.JWT_SECRET ?? "business-hub-local-secret",
  webOrigin: process.env.WEB_ORIGIN ?? "http://localhost:5173",
  uploadDir: process.env.UPLOAD_DIR ?? "./uploads",
  sessionHours: 8,
};
