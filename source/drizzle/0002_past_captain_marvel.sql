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
