CREATE TABLE `provider_settings` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`provider_key` text NOT NULL,
	`enabled` integer DEFAULT false NOT NULL,
	`display_name` text,
	`credentials` text NOT NULL,
	`threshold_yellow` real DEFAULT 25 NOT NULL,
	`threshold_red` real DEFAULT 10 NOT NULL,
	`poll_interval_seconds` integer DEFAULT 300 NOT NULL,
	`sort_order` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `provider_settings_provider_key_unique` ON `provider_settings` (`provider_key`);--> statement-breakpoint
CREATE TABLE `usage_snapshots` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`provider_key` text NOT NULL,
	`fetched_at` integer NOT NULL,
	`usage_percent` real NOT NULL,
	`reset_at` integer,
	`window_description` text,
	`raw_response` text,
	`error` text
);
--> statement-breakpoint
CREATE INDEX `provider_fetched_idx` ON `usage_snapshots` (`provider_key`,`fetched_at`);