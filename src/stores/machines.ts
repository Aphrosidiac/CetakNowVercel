import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export type MachineStatus = "running" | "idle" | "maintenance" | "breakdown";

export interface Machine {
    id: string;
    machine_code: string;
    machine_name: string;
    machine_type: string;
    area_id: string | null;
    status: MachineStatus;
    current_job_id: string | null;
    last_maintenance: string | null;
    next_maintenance: string | null;
    notes: string | null;
    specifications: Record<string, unknown> | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
    // Daily tracking fields
    daily_start_at: string | null;
    daily_start_by: string | null;
    daily_close_at: string | null;
    daily_close_by: string | null;
    last_status_change_at: string | null;
    last_status_change_by: string | null;
    // OT/Emergency tracking fields
    is_ot_mode: boolean;
    ot_start_at: string | null;
    ot_start_by: string | null;
    ot_close_at: string | null;
    ot_close_by: string | null;
    // Joined data
    area?: {
        id: string;
        area_name: string;
        area_code: string;
    };
    current_job?: {
        id: string;
        job_number: string;
        job_name: string;
    };
}

export interface MachineInput {
    machine_code: string;
    machine_name: string;
    machine_type: string;
    area_id?: string | null;
    status?: MachineStatus;
    last_maintenance?: string | null;
    next_maintenance?: string | null;
    notes?: string;
    specifications?: Record<string, unknown>;
    is_active?: boolean;
}

interface MachinesState {
    machines: Machine[];
    loading: boolean;
    error: string | null;
}

export const useMachinesStore = defineStore("machines", {
    state: (): MachinesState => ({
        machines: [],
        loading: false,
        error: null,
    }),

    getters: {
        activeMachines: (state) => state.machines.filter((m) => m.is_active),

        getMachineById: (state) => (id: string) => {
            return state.machines.find((m) => m.id === id);
        },

        getMachinesByArea: (state) => (areaId: string) => {
            return state.machines.filter((m) => m.area_id === areaId);
        },

        getMachinesByStatus: (state) => (status: MachineStatus) => {
            return state.machines.filter((m) => m.status === status);
        },

        runningMachines: (state) => state.machines.filter((m) => m.status === "running"),
        idleMachines: (state) => state.machines.filter((m) => m.status === "idle"),
        maintenanceMachines: (state) => state.machines.filter((m) => m.status === "maintenance"),
        breakdownMachines: (state) => state.machines.filter((m) => m.status === "breakdown"),

        machineStats: (state) => ({
            total: state.machines.length,
            running: state.machines.filter((m) => m.status === "running").length,
            idle: state.machines.filter((m) => m.status === "idle").length,
            maintenance: state.machines.filter((m) => m.status === "maintenance").length,
            breakdown: state.machines.filter((m) => m.status === "breakdown").length,
        }),
    },

    actions: {
        async fetchMachines() {
            this.loading = true;
            this.error = null;

            try {
                console.log("Fetching machines...");
                // Simplified query without joins first
                const { data, error } = await supabase
                    .from("machines")
                    .select("*")
                    .order("machine_code", { ascending: true });

                console.log("Machines fetch result:", { data, error });
                if (error) throw error;
                this.machines = (data || []) as Machine[];
                console.log("Machines loaded:", this.machines.length);
            } catch (err: unknown) {
                console.error("Fetch machines error:", err);
                this.error = err instanceof Error ? err.message : "Failed to fetch machines";
            } finally {
                this.loading = false;
            }
        },

        async createMachine(input: MachineInput) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("machines")
                    .insert([input])
                    .select(`
            *,
            area:machine_areas(id, area_name, area_code)
          `)
                    .single();

                if (error) throw error;
                if (data) {
                    this.machines.push(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create machine";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateMachine(id: string, input: Partial<MachineInput>, skipLoading = false) {
            if (!skipLoading) {
                this.loading = true;
            }
            this.error = null;

            try {
                console.log("Updating machine:", id, "with input:", input);
                const { data, error } = await supabase
                    .from("machines")
                    .update(input)
                    .eq("id", id)
                    .select(`
            *,
            area:machine_areas(id, area_name, area_code)
          `)
                    .single();

                console.log("Update result:", { data, error });
                if (error) throw error;
                if (data) {
                    const index = this.machines.findIndex((m) => m.id === id);
                    if (index !== -1) {
                        this.machines[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                console.error("Update machine error:", err);
                let errorMsg = "Failed to update machine";
                if (err instanceof Error) {
                    errorMsg = err.message;
                } else if (typeof err === "object" && err !== null && "message" in err) {
                    errorMsg = String((err as { message: unknown }).message);
                }
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                if (!skipLoading) {
                    this.loading = false;
                }
            }
        },

        async updateMachineStatus(id: string, status: MachineStatus, userId?: string) {
            const updateData: Record<string, unknown> = { 
                status,
                last_status_change_at: new Date().toISOString(),
            };
            if (userId) {
                updateData.last_status_change_by = userId;
            }
            // Skip loading state for quick status updates to prevent UI freezing
            return this.updateMachine(id, updateData as Partial<MachineInput>, true);
        },

        async startMachineDay(id: string, userId: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("machines")
                    .update({
                        daily_start_at: new Date().toISOString(),
                        daily_start_by: userId,
                        daily_close_at: null,
                        daily_close_by: null,
                        status: "idle" as MachineStatus,
                        last_status_change_at: new Date().toISOString(),
                        last_status_change_by: userId,
                    })
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.machines.findIndex((m) => m.id === id);
                    if (index !== -1) {
                        this.machines[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to start machine day";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async closeMachineDay(id: string, userId: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("machines")
                    .update({
                        daily_close_at: new Date().toISOString(),
                        daily_close_by: userId,
                        status: "idle" as MachineStatus,
                        last_status_change_at: new Date().toISOString(),
                        last_status_change_by: userId,
                    })
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.machines.findIndex((m) => m.id === id);
                    if (index !== -1) {
                        this.machines[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to close machine day";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async fetchMachineByCode(code: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("machines")
                    .select(`
                        *,
                        area:machine_areas(id, area_name, area_code)
                    `)
                    .eq("machine_code", code)
                    .single();

                if (error) throw error;
                return { data: data as Machine, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Machine not found";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async startOTMode(id: string, userId: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("machines")
                    .update({
                        is_ot_mode: true,
                        ot_start_at: new Date().toISOString(),
                        ot_start_by: userId,
                        ot_close_at: null,
                        ot_close_by: null,
                    })
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.machines.findIndex((m) => m.id === id);
                    if (index !== -1) {
                        this.machines[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to start OT mode";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async closeOTMode(id: string, userId: string) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("machines")
                    .update({
                        is_ot_mode: false,
                        ot_close_at: new Date().toISOString(),
                        ot_close_by: userId,
                    })
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.machines.findIndex((m) => m.id === id);
                    if (index !== -1) {
                        this.machines[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to close OT mode";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteMachine(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("machines")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.machines = this.machines.filter((m) => m.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete machine";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },
    },
});
