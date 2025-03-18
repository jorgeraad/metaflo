CREATE TABLE "workflows" (
	"id" text PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"modified_at" timestamp with time zone NOT NULL,
	"workflow" json NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workflow_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"workflow_id" text NOT NULL,
	"status" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"completed_at" timestamp with time zone,
	"output" json,
	"error" json,
	"additional_data" json
);
--> statement-breakpoint
CREATE TABLE "task_runs" (
	"id" text PRIMARY KEY NOT NULL,
	"workflow_run_id" text NOT NULL,
	"task_id" text NOT NULL,
	"parent_task_run_id" text,
	"status" text NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"output" json,
	"error" json,
	"additional_data" json
);
--> statement-breakpoint
ALTER TABLE "workflow_runs" ADD CONSTRAINT "workflow_runs_workflow_id_workflows_id_fk" FOREIGN KEY ("workflow_id") REFERENCES "public"."workflows"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "task_runs" ADD CONSTRAINT "task_runs_workflow_run_id_workflow_runs_id_fk" FOREIGN KEY ("workflow_run_id") REFERENCES "public"."workflow_runs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_workflow_runs_workflow_id" ON "workflow_runs" USING btree ("workflow_id");--> statement-breakpoint
CREATE INDEX "idx_workflow_runs_status" ON "workflow_runs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_workflow_runs_completed_at" ON "workflow_runs" USING btree ("completed_at");--> statement-breakpoint
CREATE INDEX "idx_task_runs_workflow_run_id" ON "task_runs" USING btree ("workflow_run_id");--> statement-breakpoint
CREATE INDEX "idx_task_runs_task_id" ON "task_runs" USING btree ("task_id");--> statement-breakpoint
CREATE INDEX "idx_task_runs_status" ON "task_runs" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_task_runs_parent_id" ON "task_runs" USING btree ("parent_task_run_id");