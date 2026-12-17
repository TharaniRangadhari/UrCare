ALTER TABLE `appointments` ADD `price_cents` integer;--> statement-breakpoint
ALTER TABLE `appointments` ADD `pharmacy` text;--> statement-breakpoint
ALTER TABLE `appointments` ADD `booked_by_id` text;--> statement-breakpoint
ALTER TABLE `appointments` ADD `created_at` text;--> statement-breakpoint
CREATE INDEX `appointments_booked_by` ON `appointments` (`booked_by_id`);--> statement-breakpoint
ALTER TABLE `patients` ADD `phone` text;--> statement-breakpoint
CREATE INDEX `patients_email` ON `patients` (`email`);--> statement-breakpoint
CREATE INDEX `patients_guardian` ON `patients` (`guardian_id`);