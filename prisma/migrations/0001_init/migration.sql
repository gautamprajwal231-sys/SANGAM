CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE "users" (
  "id" UUID NOT NULL,
  "email" TEXT,
  "displayName" TEXT,
  "timezone" TEXT NOT NULL DEFAULT 'Asia/Kathmandu',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "gmail_accounts" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "email" TEXT NOT NULL,
  "displayName" TEXT,
  "description" TEXT,
  "color" TEXT NOT NULL DEFAULT '#7c8cff',
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "notes" TEXT,
  "lastUsedAt" TIMESTAMPTZ(3),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "gmail_accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ai_tools" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "name" TEXT NOT NULL,
  "slug" TEXT NOT NULL,
  "websiteUrl" TEXT,
  "logoUrl" TEXT,
  "description" TEXT,
  "category" TEXT NOT NULL DEFAULT 'AI development',
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ai_tools_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "projects" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "externalId" TEXT,
  "name" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "category" TEXT NOT NULL DEFAULT 'Other',
  "source" TEXT NOT NULL DEFAULT 'manual',
  "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
  "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
  "tags" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "startDate" TIMESTAMPTZ(3),
  "expectedCompletionAt" TIMESTAMPTZ(3),
  "repositoryUrl" TEXT,
  "deploymentUrl" TEXT,
  "documentationUrl" TEXT,
  "lastActivityAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "projects_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "project_gmail_accounts" (
  "projectId" UUID NOT NULL,
  "gmailAccountId" UUID NOT NULL,
  CONSTRAINT "project_gmail_accounts_pkey" PRIMARY KEY ("projectId", "gmailAccountId")
);

CREATE TABLE "project_ai_tools" (
  "projectId" UUID NOT NULL,
  "aiToolId" UUID NOT NULL,
  CONSTRAINT "project_ai_tools_pkey" PRIMARY KEY ("projectId", "aiToolId")
);

CREATE TABLE "work_sessions" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "projectId" UUID NOT NULL,
  "gmailAccountId" UUID,
  "aiToolId" UUID,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL DEFAULT '',
  "completed" TEXT NOT NULL DEFAULT '',
  "incomplete" TEXT NOT NULL DEFAULT '',
  "problems" TEXT NOT NULL DEFAULT '',
  "decisions" TEXT NOT NULL DEFAULT '',
  "conversationUrl" TEXT,
  "repositoryUrl" TEXT,
  "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endedAt" TIMESTAMPTZ(3),
  "durationMinutes" INTEGER NOT NULL DEFAULT 0,
  "nextTask" TEXT NOT NULL DEFAULT '',
  "notes" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "work_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "credit_usages" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "projectId" UUID,
  "gmailAccountId" UUID,
  "aiToolId" UUID,
  "creditsUsed" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "estimatedCost" DOUBLE PRECISION NOT NULL DEFAULT 0,
  "usageDate" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "notes" TEXT NOT NULL DEFAULT '',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "credit_usages_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "activity_logs" (
  "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  "userId" UUID NOT NULL,
  "projectId" UUID,
  "action" TEXT NOT NULL,
  "detail" TEXT NOT NULL DEFAULT '',
  "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "activity_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "gmail_accounts_userId_email_key" ON "gmail_accounts"("userId", "email");
CREATE INDEX "gmail_accounts_userId_createdAt_idx" ON "gmail_accounts"("userId", "createdAt");
CREATE UNIQUE INDEX "ai_tools_userId_slug_key" ON "ai_tools"("userId", "slug");
CREATE INDEX "ai_tools_userId_name_idx" ON "ai_tools"("userId", "name");
CREATE UNIQUE INDEX "projects_userId_externalId_key" ON "projects"("userId", "externalId");
CREATE INDEX "projects_userId_source_status_idx" ON "projects"("userId", "source", "status");
CREATE INDEX "projects_userId_lastActivityAt_idx" ON "projects"("userId", "lastActivityAt");
CREATE INDEX "work_sessions_userId_projectId_startedAt_idx" ON "work_sessions"("userId", "projectId", "startedAt");
CREATE INDEX "credit_usages_userId_usageDate_idx" ON "credit_usages"("userId", "usageDate");
CREATE INDEX "activity_logs_userId_createdAt_idx" ON "activity_logs"("userId", "createdAt");

ALTER TABLE "gmail_accounts" ADD CONSTRAINT "gmail_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ai_tools" ADD CONSTRAINT "ai_tools_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "projects" ADD CONSTRAINT "projects_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_gmail_accounts" ADD CONSTRAINT "project_gmail_accounts_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_gmail_accounts" ADD CONSTRAINT "project_gmail_accounts_gmailAccountId_fkey" FOREIGN KEY ("gmailAccountId") REFERENCES "gmail_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_ai_tools" ADD CONSTRAINT "project_ai_tools_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_ai_tools" ADD CONSTRAINT "project_ai_tools_aiToolId_fkey" FOREIGN KEY ("aiToolId") REFERENCES "ai_tools"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_sessions" ADD CONSTRAINT "work_sessions_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_sessions" ADD CONSTRAINT "work_sessions_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "work_sessions" ADD CONSTRAINT "work_sessions_gmailAccountId_fkey" FOREIGN KEY ("gmailAccountId") REFERENCES "gmail_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "work_sessions" ADD CONSTRAINT "work_sessions_aiToolId_fkey" FOREIGN KEY ("aiToolId") REFERENCES "ai_tools"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "credit_usages" ADD CONSTRAINT "credit_usages_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "credit_usages" ADD CONSTRAINT "credit_usages_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "credit_usages" ADD CONSTRAINT "credit_usages_gmailAccountId_fkey" FOREIGN KEY ("gmailAccountId") REFERENCES "gmail_accounts"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "credit_usages" ADD CONSTRAINT "credit_usages_aiToolId_fkey" FOREIGN KEY ("aiToolId") REFERENCES "ai_tools"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Do not expose workspace tables through the Supabase Data API.
-- The Node API authenticates each access token and scopes every query by userId.
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "gmail_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_tools" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "projects" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_gmail_accounts" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "project_ai_tools" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "work_sessions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "credit_usages" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "activity_logs" ENABLE ROW LEVEL SECURITY;
