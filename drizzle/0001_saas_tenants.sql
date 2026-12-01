-- Preflight: resolve duplicatas após LOWER(TRIM(email)) antes de executar.
-- Falha cedo, antes das demais DDLs, se ainda houver e-mails duplicados.
UPDATE `users` SET `email` = LOWER(TRIM(`email`)) WHERE `email` IS NOT NULL;
--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_email_unique` UNIQUE (`email`);
--> statement-breakpoint
CREATE TABLE `tenants` (
  `id` int AUTO_INCREMENT NOT NULL,
  `name` varchar(160) NOT NULL,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `tenants_id` PRIMARY KEY (`id`)
);
--> statement-breakpoint
INSERT INTO `tenants` (`id`, `name`) VALUES (1, 'Empresa legada Kevoxx');
--> statement-breakpoint
CREATE TABLE `subscriptions` (
  `id` int AUTO_INCREMENT NOT NULL,
  `tenantId` int NOT NULL,
  `planKey` enum('BASIC','INTERMEDIARIO','PRO','PRO_PLUS') NOT NULL,
  `status` enum('TRIALING','ACTIVE','PAST_DUE','CANCELED','SUSPENDED') NOT NULL,
  `trialEndsAt` timestamp NULL,
  `currentPeriodEndsAt` timestamp NULL,
  `graceEndsAt` timestamp NULL,
  `provider` varchar(40),
  `providerCustomerId` varchar(160),
  `providerSubscriptionId` varchar(160),
  `isInternal` boolean NOT NULL DEFAULT false,
  `createdAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT `subscriptions_id` PRIMARY KEY (`id`),
  CONSTRAINT `subscriptions_tenantId_unique` UNIQUE (`tenantId`),
  CONSTRAINT `subscriptions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
);
--> statement-breakpoint
ALTER TABLE `users` ADD `tenantId` int NULL;
--> statement-breakpoint
ALTER TABLE `categories` ADD `tenantId` int NULL;
--> statement-breakpoint
ALTER TABLE `products` ADD `tenantId` int NULL;
--> statement-breakpoint
ALTER TABLE `transactions` ADD `tenantId` int NULL;
--> statement-breakpoint
UPDATE `users` SET `tenantId` = 1 WHERE `tenantId` IS NULL;
--> statement-breakpoint
UPDATE `categories` SET `tenantId` = 1 WHERE `tenantId` IS NULL;
--> statement-breakpoint
UPDATE `products` SET `tenantId` = 1 WHERE `tenantId` IS NULL;
--> statement-breakpoint
UPDATE `transactions` SET `tenantId` = 1 WHERE `tenantId` IS NULL;
--> statement-breakpoint
INSERT INTO `subscriptions` (`tenantId`, `planKey`, `status`, `isInternal`) VALUES (1, 'PRO_PLUS', 'ACTIVE', true);
--> statement-breakpoint
ALTER TABLE `users` MODIFY `tenantId` int NOT NULL;
--> statement-breakpoint
ALTER TABLE `categories` MODIFY `tenantId` int NOT NULL;
--> statement-breakpoint
ALTER TABLE `products` MODIFY `tenantId` int NOT NULL;
--> statement-breakpoint
ALTER TABLE `transactions` MODIFY `tenantId` int NOT NULL;
--> statement-breakpoint
ALTER TABLE `users` ADD CONSTRAINT `users_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`) ON DELETE RESTRICT ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE `categories` ADD CONSTRAINT `categories_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION;
--> statement-breakpoint
ALTER TABLE `transactions` ADD CONSTRAINT `transactions_tenantId_tenants_id_fk` FOREIGN KEY (`tenantId`) REFERENCES `tenants` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION;
