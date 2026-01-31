import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export type JobPriority = "low" | "normal" | "high" | "urgent";
export type JobStatus = "pending" | "in_queue" | "in_progress" | "on_hold" | "completed" | "cancelled";

export interface ProductionJob {
    id: string;
    job_number: string;
    job_name: string;
    customer_id: string | null;
    document_id: string | null;
    stock_item_id: string | null;
    stock_quantity_used: number;
    priority: JobPriority;
    status: JobStatus;
    machine_id: string | null;
    assigned_to: string | null;
    quantity: number;
    completed_qty: number;
    start_date: string | null;
    due_date: string | null;
    actual_start: string | null;
    actual_end: string | null;
    notes: string | null;
    specifications: Record<string, unknown> | null;
    created_by: string | null;
    created_at: string;
    updated_at: string;
    // Joined data
    customer?: {
        id: string;
        company_name: string;
    };
    machine?: {
        id: string;
        machine_name: string;
        machine_code: string;
    };
    assigned_user?: {
        id: string;
        first_name: string;
        last_name: string;
    };
}

export interface ProductionJobInput {
    job_name: string;
    customer_id?: string | null;
    document_id?: string | null;
    stock_item_id?: string | null;
    stock_quantity_used?: number;
    priority?: JobPriority;
    status?: JobStatus;
    machine_id?: string | null;
    assigned_to?: string | null;
    quantity?: number;
    start_date?: string | null;
    due_date?: string | null;
    notes?: string;
    specifications?: Record<string, unknown>;
}

interface ProductionJobsState {
    jobs: ProductionJob[];
    loading: boolean;
    error: string | null;
}

export const useProductionJobsStore = defineStore("productionJobs", {
    state: (): ProductionJobsState => ({
        jobs: [],
        loading: false,
        error: null,
    }),

    getters: {
        getJobById: (state) => (id: string) => {
            return state.jobs.find((j) => j.id === id);
        },

        getJobByNumber: (state) => (jobNumber: string) => {
            return state.jobs.find((j) => j.job_number === jobNumber);
        },

        getJobsByStatus: (state) => (status: JobStatus) => {
            return state.jobs.filter((j) => j.status === status);
        },

        getJobsByMachine: (state) => (machineId: string) => {
            return state.jobs.filter((j) => j.machine_id === machineId);
        },

        pendingJobs: (state) => state.jobs.filter((j) => j.status === "pending"),
        inQueueJobs: (state) => state.jobs.filter((j) => j.status === "in_queue"),
        inProgressJobs: (state) => state.jobs.filter((j) => j.status === "in_progress"),
        completedJobs: (state) => state.jobs.filter((j) => j.status === "completed"),

        activeJobs: (state) => state.jobs.filter(
            (j) => !["completed", "cancelled"].includes(j.status)
        ),

        urgentJobs: (state) => {
            const now = new Date();
            const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);
            return state.jobs.filter((j) => {
                if (["completed", "cancelled"].includes(j.status)) return false;
                // Include if priority is urgent OR due within 24 hours
                if (j.priority === "urgent") return true;
                if (j.due_date) {
                    const dueDate = new Date(j.due_date);
                    return dueDate <= in24Hours;
                }
                return false;
            });
        },

        jobStats: (state) => ({
            total: state.jobs.length,
            pending: state.jobs.filter((j) => j.status === "pending").length,
            inQueue: state.jobs.filter((j) => j.status === "in_queue").length,
            inProgress: state.jobs.filter((j) => j.status === "in_progress").length,
            onHold: state.jobs.filter((j) => j.status === "on_hold").length,
            completed: state.jobs.filter((j) => j.status === "completed").length,
            cancelled: state.jobs.filter((j) => j.status === "cancelled").length,
        }),

        priorities: () => [
            { value: "low", label: "Low", color: "text-slate-500" },
            { value: "normal", label: "Normal", color: "text-blue-500" },
            { value: "high", label: "High", color: "text-orange-500" },
            { value: "urgent", label: "Urgent", color: "text-red-500" },
        ],

        statuses: () => [
            { value: "pending", label: "Pending", color: "bg-slate-100 text-slate-600" },
            { value: "in_queue", label: "In Queue", color: "bg-blue-100 text-blue-600" },
            { value: "in_progress", label: "In Progress", color: "bg-yellow-100 text-yellow-600" },
            { value: "on_hold", label: "On Hold", color: "bg-orange-100 text-orange-600" },
            { value: "completed", label: "Completed", color: "bg-green-100 text-green-600" },
            { value: "cancelled", label: "Cancelled", color: "bg-red-100 text-red-600" },
        ],
    },

    actions: {
        async fetchJobs(includeCompleted = false) {
            this.loading = true;
            this.error = null;

            try {
                let query = supabase
                    .from("production_jobs")
                    .select("*")
                    .order("created_at", { ascending: false });

                if (!includeCompleted) {
                    query = query.not("status", "in", '("completed","cancelled")');
                }

                const { data, error } = await query;

                if (error) throw error;
                this.jobs = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch jobs";
            } finally {
                this.loading = false;
            }
        },

        async generateJobNumber(): Promise<string> {
            try {
                const { data, error } = await supabase.rpc("generate_job_number");
                if (error) throw error;
                return data as string;
            } catch {
                // Fallback: generate locally
                const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");
                const count = this.jobs.filter(
                    (j) => j.job_number.startsWith(`JOB-${today}`)
                ).length + 1;
                return `JOB-${today}-${String(count).padStart(3, "0")}`;
            }
        },

        async createJob(input: ProductionJobInput) {
            this.loading = true;
            this.error = null;

            try {
                const job_number = await this.generateJobNumber();

                // Determine stock quantity to deduct (use quantity if stock_quantity_used not set)
                const stockQtyToDeduct = input.stock_quantity_used || input.quantity || 0;

                // Clean up input - remove empty strings and convert to null
                const cleanInput = {
                    job_name: input.job_name,
                    job_number,
                    customer_id: input.customer_id || null,
                    document_id: input.document_id || null,
                    stock_item_id: input.stock_item_id || null,
                    stock_quantity_used: stockQtyToDeduct,
                    priority: input.priority || "normal",
                    status: input.status || "pending",
                    machine_id: input.machine_id || null,
                    assigned_to: input.assigned_to || null,
                    quantity: input.quantity || 0,
                    start_date: input.start_date || null,
                    due_date: input.due_date || null,
                    notes: input.notes || null,
                    specifications: input.specifications || null,
                };

                console.log("Creating job with input:", cleanInput);

                const { data, error } = await supabase
                    .from("production_jobs")
                    .insert([cleanInput])
                    .select("*")
                    .single();

                if (error) {
                    console.error("Job insert error:", error);
                    throw error;
                }

                console.log("Job created:", data);

                // Deduct stock if stock_item_id is provided and quantity > 0
                if (data && input.stock_item_id && stockQtyToDeduct > 0) {
                    console.log("Deducting stock:", input.stock_item_id, "qty:", stockQtyToDeduct);

                    // Get current stock quantity
                    const { data: stockData, error: stockFetchError } = await supabase
                        .from("stock_items")
                        .select("quantity")
                        .eq("id", input.stock_item_id)
                        .single();

                    console.log("Current stock:", stockData, "Error:", stockFetchError);

                    if (!stockFetchError && stockData) {
                        const newQuantity = Math.max(0, stockData.quantity - stockQtyToDeduct);
                        console.log("New quantity will be:", newQuantity);

                        // Update stock quantity
                        const { data: updateData, error: updateError } = await supabase
                            .from("stock_items")
                            .update({ quantity: newQuantity })
                            .eq("id", input.stock_item_id)
                            .select("id, quantity");

                        console.log("Stock update result:", { updateData, updateError });

                        // Create stock transaction record
                        const { error: txError } = await supabase
                            .from("stock_transactions")
                            .insert([{
                                stock_item_id: input.stock_item_id,
                                transaction_type: "out",
                                quantity: stockQtyToDeduct,
                                previous_qty: stockData.quantity,
                                new_qty: newQuantity,
                                reference_type: "production_job",
                                reference_id: data.id,
                                notes: `Used for job ${job_number}: ${input.job_name}`,
                            }]);

                        if (txError) {
                            console.error("Transaction record error:", txError);
                        } else {
                            console.log("Transaction recorded successfully");
                        }
                    }
                } else {
                    console.log("No stock deduction needed. stock_item_id:", input.stock_item_id, "qty:", stockQtyToDeduct);
                }

                if (data) {
                    this.jobs.unshift(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                console.error("Create job error:", err);
                const errorMsg = err instanceof Error ? err.message : "Failed to create job";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateJob(id: string, input: Partial<ProductionJobInput>) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("production_jobs")
                    .update(input)
                    .eq("id", id)
                    .select("*")
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.jobs.findIndex((j) => j.id === id);
                    if (index !== -1) {
                        this.jobs[index] = data;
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

        async updateJobStatus(id: string, status: JobStatus) {
            const updates: Partial<ProductionJobInput & { actual_start?: string; actual_end?: string }> = { status };

            // Auto-set timestamps based on status
            if (status === "in_progress") {
                const job = this.jobs.find((j) => j.id === id);
                if (job && !job.actual_start) {
                    updates.actual_start = new Date().toISOString();
                }
            } else if (status === "completed") {
                updates.actual_end = new Date().toISOString();
            }

            return this.updateJob(id, updates);
        },

        async updateJobProgress(id: string, completedQty: number) {
            return this.updateJob(id, { completed_qty: completedQty } as unknown as Partial<ProductionJobInput>);
        },

        async deleteJob(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("production_jobs")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.jobs = this.jobs.filter((j) => j.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete job";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },
    },
});
