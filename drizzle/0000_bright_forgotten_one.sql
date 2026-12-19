CREATE TABLE `api_cache` (
	`key` text PRIMARY KEY NOT NULL,
	`source` text NOT NULL,
	`body` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `entities` (
	`id` text PRIMARY KEY NOT NULL,
	`schema` text NOT NULL,
	`name` text NOT NULL,
	`aliases` text NOT NULL,
	`birth_dates` text NOT NULL,
	`countries` text NOT NULL,
	`datasets` text NOT NULL,
	`programs` text,
	`kind` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `name_keys` (
	`key` text NOT NULL,
	`entity_id` text NOT NULL,
	PRIMARY KEY(`key`, `entity_id`)
);
--> statement-breakpoint
CREATE INDEX `name_keys_key` ON `name_keys` (`key`);--> statement-breakpoint
CREATE TABLE `screenings` (
	`id` text PRIMARY KEY NOT NULL,
	`customer` text NOT NULL,
	`result` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `watches` (
	`id` text PRIMARY KEY NOT NULL,
	`customer_id` text NOT NULL,
	`crustdata_watch_id` text NOT NULL,
	`created_at` integer NOT NULL
);
