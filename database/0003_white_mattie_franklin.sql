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
