CREATE TABLE `stickers` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`kind` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`x` integer NOT NULL,
	`y` integer NOT NULL,
	`rot` integer DEFAULT 0 NOT NULL,
	`approved` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL
);
