CREATE TABLE "workflows" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"modified_at" timestamp with time zone NOT NULL,
	"workflow" json NOT NULL
);
--> statement-breakpoint
CREATE TABLE "task_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"task_id" text NOT NULL,
	"task_type" text NOT NULL,
	"parent_task_run_id" text,
	"root_task_run_id" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"output" json,
	"error" json,
	"additional_data" json
);
--> statement-breakpoint
CREATE INDEX "idx_task_runs_task_id" ON "task_runs" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "idx_task_runs_status" ON "task_runs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_task_runs_parent_id" ON "task_runs" USING btree ("parent_task_run_id");--> statement-breakpoint
CREATE INDEX "idx_task_runs_root_id" ON "task_runs" USING btree ("root_task_run_id");