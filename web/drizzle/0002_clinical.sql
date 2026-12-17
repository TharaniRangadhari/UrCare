CREATE TABLE `audit_log` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`at` text NOT NULL,
	`actor_type` text NOT NULL,
	`actor_id` text,
	`action` text NOT NULL,
	`entity_type` text NOT NULL,
	`entity_id` text,
	`detail` text
);
--> statement-breakpoint
CREATE INDEX `audit_entity` ON `audit_log` (`entity_type`,`entity_id`);--> statement-breakpoint
CREATE INDEX `audit_at` ON `audit_log` (`at`);--> statement-breakpoint
ALTER TABLE `appointments` ADD `cancelled_at` text;--> statement-breakpoint
ALTER TABLE `appointments` ADD `completed_at` text;--> statement-breakpoint
ALTER TABLE `appointments` ADD `clinical_notes` text;--> statement-breakpoint
ALTER TABLE `appointments` ADD `notes_updated_at` text;--> statement-breakpoint
ALTER TABLE `patients` ADD `ai_consent` integer DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `patients` ADD `gp_share_consent` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `patients` ADD `sms_reminders` integer DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE `visit_summaries` ADD `sent_at` text;--> statement-breakpoint
ALTER TABLE `visit_summaries` ADD `updated_at` text;