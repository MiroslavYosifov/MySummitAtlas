CREATE TABLE `workspace_entries` (
	`owner` text NOT NULL,
	`entry_key` text NOT NULL,
	`version` integer NOT NULL,
	`data` text,
	`updated` integer NOT NULL,
	PRIMARY KEY(`owner`, `entry_key`)
);
