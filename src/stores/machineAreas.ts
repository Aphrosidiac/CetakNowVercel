import { defineStore } from "pinia";
import { supabase } from "@/lib/supabase";

export interface MachineArea {
    id: string;
    area_code: string;
    area_name: string;
    description: string | null;
    capacity: number;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface MachineAreaInput {
    area_code: string;
    area_name: string;
    description?: string;
    capacity?: number;
    is_active?: boolean;
}

interface MachineAreasState {
    areas: MachineArea[];
    loading: boolean;
    error: string | null;
}

export const useMachineAreasStore = defineStore("machineAreas", {
    state: (): MachineAreasState => ({
        areas: [],
        loading: false,
        error: null,
    }),

    getters: {
        activeAreas: (state) => state.areas.filter((a) => a.is_active),

        getAreaById: (state) => (id: string) => {
            return state.areas.find((a) => a.id === id);
        },

        getAreaByCode: (state) => (code: string) => {
            return state.areas.find((a) => a.area_code === code);
        },
    },

    actions: {
        async fetchAreas() {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("machine_areas")
                    .select("*")
                    .order("area_code", { ascending: true });

                if (error) throw error;
                this.areas = data || [];
            } catch (err: unknown) {
                this.error = err instanceof Error ? err.message : "Failed to fetch areas";
            } finally {
                this.loading = false;
            }
        },

        async createArea(input: MachineAreaInput) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("machine_areas")
                    .insert([input])
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    this.areas.push(data);
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to create area";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async updateArea(id: string, input: Partial<MachineAreaInput>) {
            this.loading = true;
            this.error = null;

            try {
                const { data, error } = await supabase
                    .from("machine_areas")
                    .update(input)
                    .eq("id", id)
                    .select()
                    .single();

                if (error) throw error;
                if (data) {
                    const index = this.areas.findIndex((a) => a.id === id);
                    if (index !== -1) {
                        this.areas[index] = data;
                    }
                }
                return { data, error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to update area";
                this.error = errorMsg;
                return { data: null, error: errorMsg };
            } finally {
                this.loading = false;
            }
        },

        async deleteArea(id: string) {
            this.loading = true;
            this.error = null;

            try {
                const { error } = await supabase
                    .from("machine_areas")
                    .delete()
                    .eq("id", id);

                if (error) throw error;
                this.areas = this.areas.filter((a) => a.id !== id);
                return { error: null };
            } catch (err: unknown) {
                const errorMsg = err instanceof Error ? err.message : "Failed to delete area";
                this.error = errorMsg;
                return { error: errorMsg };
            } finally {
                this.loading = false;
            }
        },
    },
});
