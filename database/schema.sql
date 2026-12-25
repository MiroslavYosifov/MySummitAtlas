-- Canonical schema assembled from the 4 committed migrations in order.
CREATE TABLE `plans` (
	`owner` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`data` text NOT NULL,
	`updated` integer NOT NULL
);
CREATE TABLE `workspace_entries` (
	`owner` text NOT NULL,
	`entry_key` text NOT NULL,
	`version` integer NOT NULL,
	`data` text,
	`updated` integer NOT NULL,
	PRIMARY KEY(`owner`, `entry_key`)
);
CREATE TABLE `lab_canvases` (
	`owner` text NOT NULL,
	`card` text NOT NULL,
	`canvas` text NOT NULL,
	`title` text NOT NULL,
	`revision` integer NOT NULL,
	`data` text NOT NULL,
	`updated` integer NOT NULL,
	PRIMARY KEY(`owner`, `card`, `canvas`)
);
--> statement-breakpoint
CREATE TABLE `lab_usage` (
	`owner` text NOT NULL,
	`month` text NOT NULL,
	`request` text NOT NULL,
	`started` integer NOT NULL,
	`state` text NOT NULL,
	`cost` integer NOT NULL,
	PRIMARY KEY(`owner`, `month`, `request`)
);
CREATE TABLE `workspace_recovery` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`ref` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`created` integer NOT NULL,
	`data` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
