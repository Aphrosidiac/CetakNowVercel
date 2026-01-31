import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export interface DesignJob {
    id: string;
    job_number: string;
    invoice_id: string | null;
    title: string;
    description: string | null;
    status: "pending" | "in_progress" | "completed" | "urgent";
    priority: number;
    deadline: string | null;
    assigned_to: string | null;
    assigned_at: string | null;
    completed_at: string | null;
    notes: string | null;
    created_at: string;
    updated_at: string;
    invoice?: {
        id: string;
        document_number: string;
        customer_id: string;
        total_amount: number;
        customer?: { id: string; company_name: string };
    };
    assigned_user?: { id: string; first_name: string; last_name: string };
}

export interface DesignJobInput {
    invoice_id?: string | null;
    title: string;
    description?: string | null;
    status?: "pending" | "in_progress" | "completed" | "urgent";
    priority?: number;
    deadline?: string | null;
    notes?: string | null;
}

interface DesignJobsState {
    jobs: DesignJob[];
    loading: boolean;
    error: string | null;
}

export const useDesignJobsStore = defineStore("designJobs", {
    state: (): DesignJobsState => ({
        jobs: [],
        loading: false,
        error: null,
    }),

    getters: {
        // Jobs in queue (pending + urgent), sorted: urgent first, then by created_at
        jobQueue: (state) => {
            return state.jobs
                .filter((j) => j.status === "pending" || j.status === "urgent")
                .sort((a, b) => {
                    // Urgent jobs first
                    if (a.status === "urgent" && b.status !== "urgent") return -1;
                    if (b.status === "urgent" && a.status !== "urgent") return 1;
                    // Then by created_at (earliest first)
                    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
                });
        },

        // Get the top job in queue (the only one that can be taken)
        topJob: (state): DesignJob | null => {
            const queue = state.jobs
                .filter((j) => j.status === "pending" || j.status === "urgent")
                .sort((a, b) => {
                    if (a.status === "urgent" && b.status !== "urgent") return -1;
                    if (b.status === "urgent" && a.status !== "urgent") return 1;
                    return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
                });
            return queue.length > 0 ? queue[0] : null;
        },

        // Jobs assigned to a specific user
        myJobs: (state) => (userId: string) => {
            return state.jobs.filter(
                (j) => j.assigned_to === userId && j.status === "in_progress"
            );
        },

        // Completed jobs
        completedJobs: (state) => state.jobs.filter((j) => j.status === "completed"),

        // Count stats
        pendingCount: (state) => state.jobs.filter((j) => j.status === "pending").length,
        urgentCount: (state) => state.jobs.filter((j) => j.status === "urgent").length,
        inProgressCount: (state) => state.jobs.filter((j) => j.status === "in_progress").length,
        completedCount: (state) => state.jobs.filter((j) => j.status === "completed").length,
    },

    actions: {
        async fetchJobs(filters?: { status?: string; assignedTo?: string }) {
            this.loading = true;
            this.error = null;

            try {
                let query = supabase
                    .from("design_jobs")
                    .select(`
                        *,
                        invoice:invoice_id(
                            id,
                            document_number,
                            customer_id,
                            total_amount,
                            notes,
                            customer:customer_id(id, company_name),
                            salesperson:salesperson_id(id, first_name, last_name),
                            items:document_items(
                                id,
                                description,
                                quantity,
                                unit,
                                product:product_id(id, name)
                            )
                        ),
                        assigned_user:assigned_to(id, first_name, last_name)
                    `)
                    .order("created_at", { ascending: true });

                if (filters?.status) {
                    query = query.eq("status", filters.status);
                }
                if (filters?.assignedTo) {
                    query = query.eq("assigned_to", filters.assignedTo);
                }

                const { data, error } = await query;

                if (error) throw error;
                this.jobs = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch design jobs";
            } finally {
                this.loading = false;
            }
        },

        async fetchMyJobs(userId: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("design_jobs")
                    .select(`
                        *,
                        invoice:invoice_id(
                            id,
                            document_number,
                            customer_id,
                            total_amount,
                            notes,
                            customer:customer_id(id, company_name),
                            salesperson:salesperson_id(id, first_name, last_name),
                            items:document_items(
                                id,
                                description,
                                quantity,
                                unit,
                                product:product_id(id, name)
                            )
                        )
                    `)
                    .eq("assigned_to", userId)
                    .in("status", ["in_progress"])
                    .order("deadline", { ascending: true, nullsFirst: false });

                if (error) throw error;
                this.jobs = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch my jobs";
            } finally {
                this.loading = false;
            }
        },

        async createJob(input: DesignJobInput) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("design_jobs")
                    .insert([input])
                    .select(`
                        *,
                        invoice:invoice_id(
                            id,
                            document_number,
                            customer_id,
                            total_amount,
                            customer:customer_id(id, company_name)
                        )
                    `)
                    .single();

                if (error) throw error;
                if (data) {
                    this.jobs.unshift(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create design job";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async takeJob(jobId: string, userId: string) {
            this.loading = true;
            this.error = null;

            try {
                // Verify this is the top job
                const topJob = this.topJob;
                if (!topJob || topJob.id !== jobId) {
                    throw new Error("You can only take the job at the top of the queue");
                }

                const { data, error } = await supabase
                    .from("design_jobs")
                    .update({
                        status: "in_progress",
                        assigned_to: userId,
                        assigned_at: new Date().toISOString(),
                    })
                    .eq("id", jobId)
                    .select(`
                        *,
                        invoice:invoice_id(
                            id,
                            document_number,
                            customer_id,
                            total_amount,
                            customer:customer_id(id, company_name)
                        ),
                        assigned_user:assigned_to(id, first_name, last_name)
                    `)
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.jobs.findIndex((j) => j.id === jobId);
                    if (index !== -1) {
                        this.jobs[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to take job";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async completeJob(jobId: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("design_jobs")
                    .update({
                        status: "completed",
                        completed_at: new Date().toISOString(),
                    })
                    .eq("id", jobId)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.jobs.findIndex((j) => j.id === jobId);
                    if (index !== -1) {
                        this.jobs[index] = { ...this.jobs[index], ...data };
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to complete job";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async markAsUrgent(jobId: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("design_jobs")
                    .update({
                        status: "urgent",
                        priority: 999,
                    })
                    .eq("id", jobId)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.jobs.findIndex((j) => j.id === jobId);
                    if (index !== -1) {
                        this.jobs[index] = { ...this.jobs[index], ...data };
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to mark as urgent";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateJob(jobId: string, input: Partial<DesignJobInput>) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("design_jobs")
                    .update(input)
                    .eq("id", jobId)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.jobs.findIndex((j) => j.id === jobId);
                    if (index !== -1) {
                        this.jobs[index] = { ...this.jobs[index], ...data };
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update job";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteJob(jobId: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("design_jobs")
                    .delete()
                    .eq("id", jobId);

                if (error) throw error;
                this.jobs = this.jobs.filter((j) => j.id !== jobId);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete job";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        // Helper to check if deadline is approaching (within 24 hours)
        isDeadlineApproaching(deadline: string | null): boolean {
            if (!deadline) return false;
            const deadlineDate = new Date(deadline);
            const now = new Date();
            const hoursUntilDeadline = (deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60);
            return hoursUntilDeadline <= 24 && hoursUntilDeadline > 0;
        },

        // Helper to check if deadline is passed
        isDeadlinePassed(deadline: string | null): boolean {
            if (!deadline) return false;
            return new Date(deadline) < new Date();
        },

        // Sync existing invoices to design jobs (for invoices that don't have jobs yet)
        async syncInvoicesToJobs() {
            this.loading = true;
            this.error = null;

            try {
                // Get all invoices
                const { data: invoices, error: invoicesError } = await supabase
                    .from("documents")
                    .select("id, document_number, customer_id, due_date, total_amount, customer:customer_id(id, company_name)")
                    .eq("document_type", "invoice");

                if (invoicesError) throw invoicesError;

                // Get existing design jobs with invoice_ids
                const { data: existingJobs, error: jobsError } = await supabase
                    .from("design_jobs")
                    .select("invoice_id");

                if (jobsError) throw jobsError;

                const existingInvoiceIds = new Set(existingJobs?.map((j) => j.invoice_id) || []);

                // Create jobs for invoices that don't have one
                let createdCount = 0;
                for (const invoice of invoices || []) {
                    if (!existingInvoiceIds.has(invoice.id)) {
                        const customerName = (invoice.customer as any)?.company_name || "Unknown Customer";
                        await this.createJob({
                            invoice_id: invoice.id,
                            title: `${invoice.document_number} - ${customerName}`,
                            status: "pending",
                            deadline: invoice.due_date || null,
                        });
                        createdCount++;
                    }
                }

                // Refresh jobs list
                await this.fetchJobs();

                return { createdCount, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to sync invoices";
                this.error = errorMsg;
                return { createdCount: 0, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },
    },
});
