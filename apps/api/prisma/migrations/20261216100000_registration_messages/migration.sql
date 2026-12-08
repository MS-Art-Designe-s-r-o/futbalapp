-- E-mailová komunikácia s rodičom pri registrácii
CREATE TABLE "RegistrationMessage" (
    "id" TEXT NOT NULL,
    "registrationId" TEXT NOT NULL,
    "direction" TEXT NOT NULL DEFAULT 'OUT',
    "subject" TEXT,
    "body" TEXT NOT NULL,
    "toEmail" TEXT,
    "sentById" TEXT,
    "sentByName" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "RegistrationMessage_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "RegistrationMessage_registrationId_createdAt_idx" ON "RegistrationMessage"("registrationId", "createdAt");
ALTER TABLE "RegistrationMessage" ADD CONSTRAINT "RegistrationMessage_registrationId_fkey" FOREIGN KEY ("registrationId") REFERENCES "RegistrationRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
