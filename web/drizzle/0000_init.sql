CREATE TABLE `appointments` (
	`id` text PRIMARY KEY NOT NULL,
	`patient_id` text NOT NULL,
	`clinician_id` text NOT NULL,
	`price_option_id` text NOT NULL,
	`start` text NOT NULL,
	`mode` text NOT NULL,
	`status` text NOT NULL,
	`reason` text NOT NULL,
	`ai_consent` integer DEFAULT false NOT NULL,
	`gp_share_consent` integer DEFAULT false NOT NULL,
	`language` text DEFAULT 'English' NOT NULL,
	`interpreter` integer DEFAULT false NOT NULL,
	`waiting_since` text,
	FOREIGN KEY (`patient_id`) REFERENCES `patients`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`clinician_id`) REFERENCES `clinicians`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`price_option_id`) REFERENCES `price_options`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `appointments_patient` ON `appointments` (`patient_id`);--> statement-breakpoint
CREATE INDEX `appointments_clinician` ON `appointments` (`clinician_id`);--> statement-breakpoint
CREATE TABLE `clinicians` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL,
	`council` text NOT NULL,
	`registration_number` text NOT NULL,
	`registration_status` text NOT NULL,
	`languages` text NOT NULL,
	`specialties` text NOT NULL,
	`interests` text NOT NULL,
	`suburb` text NOT NULL,
	`city` text NOT NULL,
	`region` text NOT NULL,
	`bio` text NOT NULL,
	`rating` real DEFAULT 0 NOT NULL,
	`reviews` integer DEFAULT 0 NOT NULL,
	`modes` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `intakes` (
	`appointment_id` text PRIMARY KEY NOT NULL,
	`for_whom` text NOT NULL,
	`symptoms` text NOT NULL,
	`duration` text NOT NULL,
	`medications` text NOT NULL,
	`allergies` text NOT NULL,
	`pregnant` integer DEFAULT false NOT NULL,
	`ai_draft_summary` text,
	FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `patients` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text,
	`date_of_birth` text,
	`enrolled_gp` text,
	`guardian_id` text
);
--> statement-breakpoint
CREATE TABLE `price_options` (
	`id` text PRIMARY KEY NOT NULL,
	`label` text NOT NULL,
	`description` text NOT NULL,
	`minutes` integer NOT NULL,
	`price_cents` integer NOT NULL,
	`clinician_role` text NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `slots` (
	`id` text PRIMARY KEY NOT NULL,
	`clinician_id` text NOT NULL,
	`start` text NOT NULL,
	`mode` text NOT NULL,
	`appointment_id` text,
	FOREIGN KEY (`clinician_id`) REFERENCES `clinicians`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `slots_appointment_id_unique` ON `slots` (`appointment_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `slots_clinician_start` ON `slots` (`clinician_id`,`start`);--> statement-breakpoint
CREATE INDEX `slots_start` ON `slots` (`start`);--> statement-breakpoint
CREATE TABLE `visit_summaries` (
	`appointment_id` text PRIMARY KEY NOT NULL,
	`plain_english` text NOT NULL,
	`next_steps` text NOT NULL,
	`prescription` text,
	`sent_to_gp` text,
	`approved_by_clinician` integer DEFAULT false NOT NULL,
	`approved_at` text,
	FOREIGN KEY (`appointment_id`) REFERENCES `appointments`(`id`) ON UPDATE no action ON DELETE no action
);
