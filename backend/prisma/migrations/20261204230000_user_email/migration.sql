-- QA-039: collect an email at sign-up. Nullable so existing accounts stay valid.
ALTER TABLE "User" ADD COLUMN "email" TEXT;

-- One account per email address (stored lowercase by the API).
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");
