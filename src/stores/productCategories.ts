import { defineStore } from "pinia";
import { ref } from "vue";
import { supabase } from "@/lib/supabase";

export interface ProductCategory {
    id: string;
    name: string;
    description: string | null;
    color: string;
    sort_order: number;
    is_active: boolean;
    created_at: string;
    updated_at: string;
}

export interface ProductCategoryFormData {
    name: string;
    description?: string;
    color?: string;
    sort_order?: number;
    is_active?: boolean;
}

export const useProductCategoriesStore = defineStore("productCategories", () => {
    const categories = ref<ProductCategory[]>([]);
    const loading = ref(false);
    const error = ref<string | null>(null);
    const hasFetched = ref(false);

    async function fetchCategories(force = false) {
        if (hasFetched.value && !force && categories.value.length > 0) {
            return;
        }

        try {
            loading.value = true;
            error.value = null;

            const { data, error: fetchError } = await supabase
                .from("product_categories")
                .select("*")
                .order("sort_order", { ascending: true });

            if (fetchError) throw fetchError;
            categories.value = data || [];
            hasFetched.value = true;
        } catch (err) {
            error.value = err instanceof Error ? err.message : "Failed to fetch categories";
            console.error("Error fetching categories:", err);
        } finally {
            loading.value = false;
        }
    }

    async function createCategory(formData: ProductCategoryFormData) {
        try {
            loading.value = true;
            error.value = null;

            const { data, error: createError } = await supabase
                .from("product_categories")
                .insert([formData])
                .select()
                .single();

            if (createError) throw createError;
            if (data) {
                categories.value.push(data);
                // Re-sort by sort_order
                categories.value.sort((a, b) => a.sort_order - b.sort_order);
            }
            return { data, error: null };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : "Failed to create category";
            error.value = errorMsg;
            return { data: null, error: errorMsg };
        } finally {
            loading.value = false;
        }
    }

    async function updateCategory(id: string, formData: Partial<ProductCategoryFormData>) {
        try {
            loading.value = true;
            error.value = null;

            const { data, error: updateError } = await supabase
                .from("product_categories")
                .update(formData)
                .eq("id", id)
                .select()
                .single();

            if (updateError) throw updateError;
            if (data) {
                const index = categories.value.findIndex(c => c.id === id);
                if (index !== -1) {
                    categories.value[index] = data;
                }
                // Re-sort by sort_order
                categories.value.sort((a, b) => a.sort_order - b.sort_order);
            }
            return { data, error: null };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : "Failed to update category";
            error.value = errorMsg;
            return { data: null, error: errorMsg };
        } finally {
            loading.value = false;
        }
    }

    async function deleteCategory(id: string) {
        try {
            loading.value = true;
            error.value = null;

            const { error: deleteError } = await supabase
                .from("product_categories")
                .delete()
                .eq("id", id);

            if (deleteError) throw deleteError;
            categories.value = categories.value.filter(c => c.id !== id);
            return { error: null };
        } catch (err) {
            const errorMsg = err instanceof Error ? err.message : "Failed to delete category";
            error.value = errorMsg;
            return { error: errorMsg };
        } finally {
            loading.value = false;
        }
    }

    return {
        categories,
        loading,
        error,
        hasFetched,
        fetchCategories,
        createCategory,
        updateCategory,
        deleteCategory,
    };
});
